-- Only server operations may read snapshots. An upload is write-once and private
-- until the server has locked the destination and saved the previous version.
insert into storage.buckets(id, name, public)
values ('repository-versions','repository-versions',false),
       ('repository-uploads','repository-uploads',false);

create policy "Stage repository uploads" on storage.objects for insert to authenticated
with check (bucket_id = 'repository-uploads'
  and public.authorize('editor'::public.user_role, split_part(storage.objects.name,'/',1))
  and exists (select 1 from public.databases d where d.id = split_part(storage.objects.name,'/',2)
    and d.organization_id = split_part(storage.objects.name,'/',1)));
create policy "Read own staged uploads" on storage.objects for select to authenticated
using (bucket_id = 'repository-uploads' and owner_id = (select auth.uid())::text);

-- A live row names the author of the current content. Archived rows point to
-- immutable copies. A trash ID separates independent lifetimes at the same path.
create table public.repository_file_versions (
  id uuid primary key default gen_random_uuid(),
  -- The handle exposed in the UI is invalidated on trash/restore. Retrying
  -- from a stale trash dialog must never overwrite a later live revision.
  entry_id uuid not null unique default gen_random_uuid(),
  repository_id text not null references public.databases(id) on delete cascade,
  path text not null check (path <> ''),
  created_at timestamptz not null default clock_timestamp(),
  user_id uuid,
  user_name text,
  agent_id text,
  agent_name text,
  size bigint not null check (size >= 0),
  parts text[],
  -- Hidden until publication. Keep the identity of the source objects so
  -- an interrupted replacement can be distinguished from an unchanged file.
  pending_source jsonb,
  pending_import_id uuid references public.xrag_import_transactions(id),
  trash_id uuid,
  is_trash_entry boolean generated always as (id = trash_id) stored,
  trashed_at timestamptz,
  removed_by uuid,
  removed_by_name text,
  removed_by_agent text,
  removed_by_agent_name text,
  check (parts is null or ('' = any(parts) and parts <@ array['','.__xrag_content.mdc','.__xrag_transcript.json'])),
  check ((trash_id is null) = (trashed_at is null))
);
alter table public.repository_file_versions enable row level security;
revoke all on public.repository_file_versions from public, anon, authenticated;
grant select,insert,update,delete on public.repository_file_versions to service_role;
create unique index repository_current_file on public.repository_file_versions(repository_id,path)
  where parts is null;
create index repository_versions_path on public.repository_file_versions(repository_id,path,created_at desc);
create index repository_trash_time on public.repository_file_versions(trashed_at,trash_id)
  where trash_id is not null;
create index repository_trash_entries on public.repository_file_versions(repository_id,trashed_at desc,id)
  where is_trash_entry;
create index repository_pending_writes on public.repository_file_versions(repository_id,path)
  where pending_source is not null;

create function public.repository_source_objects(p_path text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_object_agg(s.suffix, jsonb_build_array(o.metadata->>'size',
    coalesce(o.metadata->>'eTag',o.version,o.id::text||o.updated_at::text)))
  from unnest(array['','.__xrag_content.mdc','.__xrag_transcript.json']) s(suffix)
  join storage.objects o on o.bucket_id='database_files' and o.name=p_path||s.suffix;
$$;

-- Archive the previous author's content before touching the live objects. Never
-- attribute a legacy version to the person who first happens to overwrite it.
create function public.capture_repository_version(p_repository text,p_path text,p_id uuid,p_parts text[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  previous public.repository_file_versions;
  original storage.objects;
  source_objects jsonb;
begin
  select o.* into strict original from storage.objects o join public.databases d
    on d.id=p_repository and o.name=d.organization_id||'/'||d.id||'/'||p_path
    where o.bucket_id='database_files';
  if exists (select 1 from unnest(p_parts) s where not exists (
    select 1 from storage.objects o where o.bucket_id='repository-versions' and o.name=p_id::text||'/file'||s
  )) then raise exception 'INCOMPLETE_FILE_VERSION'; end if;
  select * into previous from public.repository_file_versions
    where repository_id=p_repository and path=p_path and parts is null;
  source_objects := public.repository_source_objects(original.name);
  -- A retry under the lease can replace an identical, unpublished snapshot.
  delete from public.repository_file_versions where repository_id=p_repository and path=p_path
    and pending_import_id is null and pending_source=source_objects;
  insert into public.repository_file_versions(id,repository_id,path,created_at,user_id,user_name,agent_id,agent_name,size,parts,pending_source)
    values(p_id,p_repository,p_path,coalesce(previous.created_at,original.updated_at,now()),
      previous.user_id,previous.user_name,previous.agent_id,previous.agent_name,
      coalesce((original.metadata->>'size')::bigint,0),p_parts,source_objects);
end;
$$;

-- Publish a write, move a complete timeline, or hide/restore the entire group
-- atomically. Service callers supply only a verified user and native agent.
create function public.publish_repository_change(p_repository text,p_path text,p_user uuid,
  p_agent text default null,p_trash uuid default null,p_restore uuid default null,p_move_from text default null)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  author text;
  agent text;
  bytes bigint;
  deleted timestamptz := clock_timestamp();
begin
  select coalesce((select nullif(trim(concat_ws(' ',u.first_name,u.last_name)),'')
    from public.user_profiles u where u.id=p_user),p_user::text) into author;
  if p_agent is not null then
    select coalesce(nullif(c.name,''),p_agent) into agent from public.chatbots c where c.id=p_agent;
    agent := coalesce(agent,p_agent);
  end if;
  if p_trash is not null then
    perform 1 from public.repository_file_versions where repository_id=p_repository and path=p_path
      and id=p_trash and parts is not null and trash_id is null for update;
    if not found then raise exception 'INVALID_TRASH_VERSION'; end if;
    delete from public.repository_file_versions where repository_id=p_repository and path=p_path and parts is null;
    update public.repository_file_versions set trash_id=p_trash,trashed_at=deleted,entry_id=gen_random_uuid(),pending_source=null,
      removed_by=p_user,removed_by_name=author,removed_by_agent=p_agent,removed_by_agent_name=agent
      where repository_id=p_repository and path=p_path and trash_id is null;
    return;
  end if;
  if p_move_from is not null then
    update public.repository_file_versions set path=p_path
      where repository_id=p_repository and path=p_move_from and trash_id is null;
  end if;
  update public.repository_file_versions set pending_source=null
    where repository_id=p_repository and path=p_path and pending_source is not null and pending_import_id is null;
  if p_restore is not null then
    update public.repository_file_versions set trash_id=null,trashed_at=null,entry_id=gen_random_uuid(),
      removed_by=null,removed_by_name=null,removed_by_agent=null,removed_by_agent_name=null
      where repository_id=p_repository and path=p_path and trash_id=p_restore
      and trashed_at > clock_timestamp()-interval '720 hours';
    if not found then raise exception 'TRASH_EXPIRED'; end if;
  end if;
  select coalesce((o.metadata->>'size')::bigint,0) into strict bytes
    from storage.objects o join public.databases d on d.id=p_repository
      and o.name=d.organization_id||'/'||d.id||'/'||p_path where o.bucket_id='database_files';
  insert into public.repository_file_versions(repository_id,path,user_id,user_name,agent_id,agent_name,size)
    values(p_repository,p_path,p_user,author,p_agent,agent,bytes)
    on conflict (repository_id,path) where parts is null do update set
      created_at=clock_timestamp(), user_id=p_user,user_name=author,agent_id=p_agent,agent_name=agent,size=bytes;
  delete from public.repository_file_versions where id in (
    select id from public.repository_file_versions where repository_id=p_repository and path=p_path
      and trash_id is null and parts is not null order by created_at desc,id desc offset 20
  );
end;
$$;

-- A failed physical deletion is not an edit by the deleting person. Put the
-- old author and timestamp back, and let cleanup reclaim the redundant copy.
create function public.cancel_repository_trash(p_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  -- Storage may have removed just one part. In this case leave the complete
  -- recovery copy in the trash instead of dropping the only surviving part.
  if not exists (
    select from public.repository_file_versions v join public.databases d on d.id=v.repository_id
    where v.id=p_id and v.is_trash_entry
      and public.repository_source_objects(d.organization_id||'/'||d.id||'/'||v.path) ?& v.parts
  ) then return; end if;
  update public.repository_file_versions set
    id=case when id=p_id then gen_random_uuid() else id end,
    parts=case when id=p_id then null else parts end,
    trash_id=null,trashed_at=null,entry_id=gen_random_uuid(),
    removed_by=null,removed_by_name=null,removed_by_agent=null,removed_by_agent_name=null
    where trash_id=p_id;
end $$;

-- Expire metadata first. Storage deletion is retried until all objects are
-- gone, including abandoned uploads, pruned versions and removed repositories.
create function public.expire_repository_versions()
returns table(bucket text, object_path text) language plpgsql security invoker set search_path = '' as $$
declare
  pending record;
begin
  -- A crash or error can leave an unpublished backup. Discard it only when
  -- all original parts are unchanged. Keep a recoverable version otherwise.
  for pending in
    select v.id,v.pending_source,d.organization_id||'/'||d.id||'/'||v.path as original
    from public.repository_file_versions v join public.databases d on d.id=v.repository_id
    where v.pending_source is not null and v.pending_import_id is null
      and not exists(select 1 from public.storage_file_locks l where l.bucket='database_files'
        and l.path=d.organization_id||'/'||d.id||'/'||v.path and l.expires_at>now())
    for update of v skip locked
  loop
    if pending.pending_source=public.repository_source_objects(pending.original) then
      delete from public.repository_file_versions where id=pending.id;
    else
      update public.repository_file_versions set pending_source=null where id=pending.id;
    end if;
  end loop;
  delete from public.repository_file_versions v where v.trashed_at <= now()-interval '720 hours';
  return query select o.bucket_id,o.name from storage.objects o
    where (o.bucket_id='repository-uploads' and o.created_at < now()-interval '24 hours')
       or (o.bucket_id='repository-versions' and o.created_at < now()-interval '1 hour'
         and not exists (select 1 from public.xrag_import_transactions t where t.state='preparing'
           and t.plan->'processing' @> jsonb_build_array(jsonb_build_object('versionId',split_part(o.name,'/',1))))
         and not exists (select 1 from public.repository_file_versions v where v.id=case when o.bucket_id='repository-versions' then split_part(o.name,'/',1)::uuid end))
    order by o.created_at limit 500;
end;
$$;

revoke all on function public.capture_repository_version(text,text,uuid,text[]),
  public.repository_source_objects(text),public.cancel_repository_trash(uuid),
  public.publish_repository_change(text,text,uuid,text,uuid,uuid,text),
  public.expire_repository_versions() from public,anon,authenticated;
grant execute on function public.capture_repository_version(text,text,uuid,text[]),
  public.repository_source_objects(text),public.cancel_repository_trash(uuid),
  public.publish_repository_change(text,text,uuid,text,uuid,uuid,text),
  public.expire_repository_versions() to service_role;
