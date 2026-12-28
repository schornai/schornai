-- Capture dependencies that have no foreign key before their parents disappear.
-- Both Auth and PostgREST commit the deletion and its cleanup jobs together.
create schema resource_deletion;
revoke all on schema resource_deletion from public, anon, authenticated;
grant usage on schema resource_deletion to service_role;
-- Do not allow old admin JWTs to issue a direct DELETE outside the live role check.
create policy delete_workspace_via_server on public.organizations as restrictive for delete to anon, authenticated using (false);
-- A member's existing token may still mention the workspace during cleanup.
create policy hide_deleted_workspace_files on storage.objects as restrictive for select to authenticated
  using (bucket_id not in ('database_files','repository-uploads') or exists (
    select from public.organizations w where w.id = split_part(storage.objects.name,'/',1)
  ));

-- One exact first path segment per job. The scheduler removes the bytes through
-- the Storage API, including nested files, and retries interrupted batches.
create function public.list_storage_cleanup_batch(p_bucket text, p_root text)
returns table(name text) language sql stable security invoker set search_path = '' as $$
  select o.name from storage.objects o
    where o.bucket_id = p_bucket and p_root <> '' and strpos(p_root, '/') = 0
      and starts_with(o.name, p_root || '/')
    order by o.name limit 500;
$$;
revoke all on function public.list_storage_cleanup_batch(text,text) from public, anon, authenticated;
grant execute on function public.list_storage_cleanup_batch(text,text) to service_role;

create function resource_deletion.purge_folder(bucket text, root text)
returns void language plpgsql security invoker set search_path = '' as $$
declare job_id text := 'storage.purge:' || bucket || ':' || root;
begin
  if root in ('', '.', '..') or root ~ '[/\\]' then raise exception 'INVALID_STORAGE_ROOT'; end if;
  perform pg_advisory_xact_lock(hashtextextended(job_id, 0));
  insert into public.scheduled_jobs(id,kind,payload,max_attempts)
    values (job_id,'storage.purge',jsonb_build_object('bucket',bucket,'root',root),100)
    on conflict (id) do nothing;
end $$;

-- Fence late uploads by workers and signed upload URLs. The lock makes an
-- already started write visible to cleanup. Completed jobs remain as markers.
create function resource_deletion.guard_upload() returns trigger
language plpgsql security definer set search_path = '' as $$
declare job_id text := 'storage.purge:' || new.bucket_id || ':' || split_part(new.name,'/',1);
begin
  perform pg_advisory_xact_lock_shared(hashtextextended(job_id, 0));
  if exists (select from public.scheduled_jobs where id = job_id) then
    raise exception 'STORAGE_PARENT_DELETED' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_deleted_folder before insert or update on storage.objects
  for each row when (new.bucket_id in ('database_files','repository-uploads','activity_files','user_avatars','xrag-exports'))
  execute function resource_deletion.guard_upload();

-- Activity ownership is recorded on the parent. Database access to a shared
-- chat must survive deletion of just one participant. For workspace deletion
-- all participants lose the activity, regardless of who originally started it.
create function resource_deletion.expire_activities(workspace text, account uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  with expired as (
    update public.realtime_documents d set deleted_at = now(), expires_at = now(), document_data = null
    where d.deleted_at is null and d.document_name ~ '^(activity_chat___|activity_transcription__)'
    and (
      (workspace is not null and (
        substring(d.document_name from '^activity_chat___[^_]+_(.+)$') in
          (select id from public.chatbots where organization_id = workspace)
        or substring(d.document_name from '^activity_transcription__[^_]+_(.+)$') in
          (select id from public.transcribers where organization_id = workspace)
      ))
      or (account is not null
        and exists (select from public.realtime_document_access a where a.document_id = d.id and a.user_id = account)
        and not exists (select from public.realtime_document_access a where a.document_id = d.id and a.user_id <> account))
    )
    returning document_name
  ), stopped as (
    -- Removing activity files must not start a new automation on deletion.
    delete from public.automations where storage_bucket = 'realtime_files'
      and storage_prefix in (select document_name || '/' from expired)
  )
  insert into public.scheduled_jobs(id,kind,payload,run_at,max_attempts)
    select 'chat.expire:' || document_name, 'chat.expire', jsonb_build_object('documentName',document_name), now(), 100
    from expired
    on conflict (id) do update set run_at = now(), state = 'pending', attempts = 0,
      lease_token = null, lease_until = null, updated_at = now();

  -- Hide existing drafts immediately, even if the worker has not run yet.
  update public.realtime_documents d set deleted_at = now(), document_data = null
    where d.deleted_at is null and starts_with(d.document_name,'activity_chat_currentMessage___')
      and exists (select from public.realtime_documents p where p.deleted_at is not null
        and p.document_name = replace(d.document_name,'activity_chat_currentMessage___','activity_chat___'));
end $$;

-- A package stores a copy of the automation name, without a foreign key.
-- This also covers cascades from an account or the agent's workspace.
create function resource_deletion.forget_automation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.xrag_package_items where kind = 'automation' and resource_id = old.id::text;
  delete from public.xrag_resource_origins where kind = 'automation' and local_id = old.id::text;
  return null;
end $$;
create trigger forget_deleted_automation after delete on public.automations
  for each row execute function resource_deletion.forget_automation();

-- Existing chat expiry also fences storage rooms and removes activities from
-- live histories. Transcriptions use the same parent-to-activity mapping.
create or replace function public.is_chat_deleted(p_document_name text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (
    select from public.realtime_documents where deleted_at is not null and
      document_name = replace(p_document_name,'activity_chat_currentMessage___','activity_chat___')
  ) or (starts_with(p_document_name,'storage___activity_') and exists (
    select from public.realtime_documents where deleted_at is not null and
      substring(document_name from '^(?:activity_chat___|activity_transcription__)([^_]+)_') = substring(p_document_name from 20)
  )) or (starts_with(p_document_name,'storage___repo_') and exists (
    select from public.scheduled_jobs where id = 'storage.purge:database_files:' ||
      substring(p_document_name from '^storage___repo_([^_]+)_')
  ));
$$;

create function resource_deletion.before_workspace_delete() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare activity record;
begin
  -- Keep the resource list stable while collecting content without FKs.
  perform 1 from public.chatbots where organization_id = old.id for update;
  perform 1 from public.transcribers where organization_id = old.id for update;
  perform 1 from public.databases where organization_id = old.id for update;
  perform 1 from public.workspace_databases where organization_id = old.id for update;
  if exists (select from public.xrag_import_transactions
    where plan->'target'->>'workspaceId' = old.id and state in ('preparing','applying','rolling_back'))
    then raise exception 'XRAG_IMPORT_BUSY'; end if;

  perform resource_deletion.expire_activities(old.id, null);
  perform resource_deletion.purge_folder('database_files',old.id);
  perform resource_deletion.purge_folder('repository-uploads',old.id);
  delete from public.storage_file_locks where bucket = 'database_files' and starts_with(path,old.id || '/');
  -- Existing attachment and version maintenance removes object bytes once
  -- the table and repository cascades release their history references.
  update public.database_attachments set expires_at = '-infinity'
    where split_part(path,'/',1) in (select id::text from public.workspace_databases where organization_id = old.id);

  -- Legacy activities and chats use SET NULL instead of ownership cascades.
  for activity in
    delete from public.activities where content->>'chatbotId' in (select id from public.chatbots where organization_id = old.id)
      or content->>'transcriberId' in (select id from public.transcribers where organization_id = old.id)
      returning id
  loop
    perform resource_deletion.purge_folder('activity_files', activity.id);
  end loop;
  delete from public.chats where chatbot_id in (select id from public.chatbots where organization_id = old.id);
  delete from public.transcriptions where transcriber_id in (select id from public.transcribers where organization_id = old.id);

  delete from public.xrag_package_items where
    (kind = 'agent' and resource_id in (select id from public.chatbots where organization_id = old.id))
    or (kind = 'transcriber' and resource_id in (select id from public.transcribers where organization_id = old.id))
    or (kind = 'documentRepository' and resource_id in (select id from public.databases where organization_id = old.id))
    or (kind = 'database' and resource_id in (select id::text from public.workspace_databases where organization_id = old.id));

  -- A personal automation can monitor another workspace's table or folder.
  delete from public.automations where
    (storage_bucket = 'database_files' and starts_with(storage_prefix,old.id || '/'))
    or (trigger->>'databaseId') in (select id::text from public.workspace_databases where organization_id = old.id);
  return old;
end $$;
create trigger delete_workspace_contents before delete on public.organizations
  for each row execute function resource_deletion.before_workspace_delete();

-- Auth's database role cannot write the application tables directly. This
-- trigger only runs for the exact account being removed by Auth.
create function resource_deletion.before_user_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
declare activity record;
begin
  -- Older shared repositories can still carry a creator FK with ON DELETE CASCADE.
  update public.databases set user_id = null where user_id = old.id and organization_id is not null;
  update public.database_rows set lock_user_id = null, lock_name = null,
    lock_avatar_url = null, lock_token = null, lock_expires_at = null where lock_user_id = old.id;
  perform resource_deletion.expire_activities(null, old.id);
  insert into public.realtime_documents(document_name, deleted_at)
    values ('activity___' || old.id, now())
    on conflict (document_name) do update set deleted_at = now(), document_data = null;
  for activity in select id from public.activities where user_id = old.id loop
    perform resource_deletion.purge_folder('activity_files',activity.id);
  end loop;
  perform resource_deletion.purge_folder('user_avatars',old.id::text);
  perform resource_deletion.purge_folder('xrag-exports',old.id::text);
  -- Reuse transfer cleanup so a published original or an active import is retained.
  update public.xrag_prepared_uploads set discarding = true where user_id = old.id;
  return old;
end $$;
create trigger delete_user_contents before delete on auth.users
  for each row execute function resource_deletion.before_user_delete();

revoke all on all functions in schema resource_deletion from public, anon, authenticated;
grant execute on function resource_deletion.expire_activities(text,uuid),
  resource_deletion.purge_folder(text,text) to service_role;
