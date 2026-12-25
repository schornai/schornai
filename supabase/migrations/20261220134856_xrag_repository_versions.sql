-- An XRAG backup becomes a user-visible version only at metadata commit.
-- The hidden reference also protects long-running imports from orphan cleanup.
create index repository_versions_pending on public.repository_file_versions(pending_import_id)
  where pending_import_id is not null;

-- No ordinary rename, trash operation or retention pass may consume an
-- uncommitted import's rollback copy. Only a terminal transition can free it.
create function public.guard_pending_repository_version() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (
    select from public.xrag_import_transactions t where t.id = old.pending_import_id
      and t.state = case when tg_op = 'DELETE' then 'rolled_back' else 'committed' end
  ) then raise exception 'XRAG_IMPORT_IN_PROGRESS'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke all on function public.guard_pending_repository_version() from public, anon, authenticated;
create trigger guard_pending_repository_version before update or delete on public.repository_file_versions
  for each row when (old.pending_import_id is not null)
  execute function public.guard_pending_repository_version();

-- The coordinator has copied every original and both extant sidecars under
-- the reservation before entering 'applying'. Capture old sizes, dates and
-- authors while the originals are still at their live paths. A missing part
-- aborts this transition before the first overwrite.
create function public.record_xrag_repository_versions() returns trigger
  language plpgsql security invoker set search_path = '' as $$
declare
  item record;
begin
  if new.state = 'applying' then
    for item in
      with originals as (
        select f->>'basePath' as base_path,
          array_agg(substr(f->>'path', length(f->>'basePath')+1) order by f->>'path') as parts
        from jsonb_array_elements(new.plan->'files') f
        where (f->>'hadOriginal')::boolean
        group by f->>'basePath' having bool_or(f->>'path' = f->>'basePath')
      )
      select (p->>'versionId')::uuid as version_id, p->'storage'->>'documentRepositoryId' as repository,
        p->>'path' as path, o.parts
      from jsonb_array_elements(new.plan->'processing') p
      join originals o on o.base_path = concat_ws('/',p->'storage'->>'workspaceId',
        p->'storage'->>'documentRepositoryId',p->>'path')
      where p ? 'versionId'
    loop
      perform public.capture_repository_version(item.repository,item.path,item.version_id,item.parts);
      update public.repository_file_versions set pending_import_id = new.id where id = item.version_id;
    end loop;
  elsif new.state = 'committed' then
    -- This runs in commit_xrag_import after publishing the repositories and
    -- before releasing their reservations. A retried commit is a no-op.
    update public.repository_file_versions set pending_import_id = null where pending_import_id = new.id;
    for item in
      select p->'storage'->>'documentRepositoryId' as repository, p->>'path' as path
      from jsonb_array_elements(new.plan->'processing') p where p ? 'versionId'
    loop
      perform public.publish_repository_change(item.repository,item.path,new.user_id,new.plan->>'agentId');
    end loop;
  elsif new.state = 'rolled_back' then
    delete from public.repository_file_versions where pending_import_id = new.id;
  end if;
  return new;
end $$;
revoke all on function public.record_xrag_repository_versions() from public, anon, authenticated;
create trigger record_xrag_repository_versions after update of state on public.xrag_import_transactions
  for each row when (old.state is distinct from new.state)
  execute function public.record_xrag_repository_versions();
