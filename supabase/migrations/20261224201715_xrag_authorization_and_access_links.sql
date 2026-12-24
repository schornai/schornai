-- The coordinator narrows the signed claims to current roles before planning
-- and checks again after transferring files. Fence the privileged commit too:
-- a failure here rolls back the resources, publication jobs and snapshot.
-- Use OLD.plan because a second trigger discards the snapshot on success.
create function xrag_import.authorize_commit() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  workspace text := old.plan#>>'{target,workspaceId}';
  global_plan boolean := old.plan->'claims' = '"admin"'::jsonb;
  sso_provider text;
begin
  if global_plan is not true and (
    workspace is null or old.plan#>>'{target,newWorkspaceName}' is not null
    or jsonb_array_length(old.plan->'artifacts') > 0
    or (old.plan->'claims' @> jsonb_build_array(jsonb_build_object(
      'organization_id',workspace,'role','workspace-admin'))) is not true
  ) then raise exception 'NOT_AUTHORIZED'; end if;

  select case when u.is_sso_user then u.raw_app_meta_data->>'provider' end
    into sso_provider from auth.users u
    where u.id = old.user_id and u.deleted_at is null and (u.banned_until is null or u.banned_until <= clock_timestamp())
    for share;
  if not found then raise exception 'NOT_AUTHORIZED'; end if;
  perform from public.user_roles r where r.user_id = old.user_id and (
    (r.role = 'admin' and r.organization_id is null)
    or (not global_plan and r.organization_id = workspace and r.role in ('workspace-admin','admin'))
  ) for share;
  if found then return new; end if;

  -- The application evaluates SAML mappings against the managed identity.
  -- An identity, mapping or explicit grant changed after planning invalidates
  -- that decision. Lock its sources through the end of the transaction.
  if sso_provider like 'sso:%' then
    perform from auth.identities i where i.user_id = old.user_id and i.provider = sso_provider
      and coalesce(i.updated_at,i.created_at) <= old.created_at for share;
    if not found then raise exception 'NOT_AUTHORIZED'; end if;
    perform from public.organizations where id = workspace for share;
    if not exists (
      select from database_history.admin_changes c
      where c.scope in ('workspace:' || workspace,'role:' || old.user_id || ':','role:' || old.user_id || ':' || workspace)
        and c.changed_at >= old.created_at
    ) then return new; end if;
  end if;
  raise exception 'NOT_AUTHORIZED';
end $$;
revoke all on function xrag_import.authorize_commit() from public, anon, authenticated;
create trigger authorize_xrag_commit before update of state on public.xrag_import_transactions
  for each row when (new.state = 'committed' and old.state <> 'committed')
  execute function xrag_import.authorize_commit();

-- A comparison on a link is a reference to a particular row, not just
-- an arbitrary UUID. Check every branch, including negated comparisons.
create function database_access.link_targets(cols jsonb, rules jsonb)
returns table(target_table uuid, target_row uuid)
  language sql immutable strict security invoker set search_path = '' as $$
  select (c->>'targetTableId')::uuid, (f->>'value')::uuid
    from jsonb_each(rules) r
    cross join lateral jsonb_array_elements(r.value->'filters') f
    join jsonb_array_elements(cols) c on c->>'id' = f->>'columnId'
    where c->>'type' = 'link' and f ? 'value'
$$;
revoke all on function database_access.link_targets(jsonb,jsonb) from public, anon, authenticated;
grant execute on function database_access.link_targets(jsonb,jsonb) to service_role;

-- Report the reference for an administrator to repair. Never drop a term
-- or replace an existing policy as a side effect of this migration.
create function database_access.check_links(t public.database_tables) returns void
  language plpgsql security invoker set search_path = '' as $$
declare
  missing record;
begin
  select * into missing from database_access.link_targets(t.columns,t.row_access) l
    where not exists (
      select from public.database_tables dest
      join public.database_rows r on r.table_id = dest.id
      where dest.database_id = t.database_id and dest.id = l.target_table and r.id = l.target_row
    ) limit 1;
  if found then
    raise exception 'DATABASE_INVALID_ROW_ACCESS' using
      detail = format('Table %s references missing row %s in target table %s.',t.id,missing.target_row,missing.target_table),
      hint = 'Correct the link in the access rule before continuing.';
  end if;
end $$;
revoke all on function database_access.check_links(public.database_tables) from public, anon, authenticated;
grant execute on function database_access.check_links(public.database_tables) to service_role;

create function database_access.check_table_links() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  perform database_access.check_links(new);
  return null;
end $$;
revoke all on function database_access.check_table_links() from public, anon, authenticated;

-- The existing changed_database_table trigger takes the database revision
-- lock before this check, serializing it with row and schema mutations.
create constraint trigger database_table_access_links after insert or update on public.database_tables
  deferrable initially immediate for each row when (new.row_access is not null)
  execute function database_access.check_table_links();

create function database_access.protect_link_targets() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  if exists (
    select from removed_rows r
    join public.database_tables dest on dest.id = r.table_id
    join public.database_tables t on t.database_id = dest.database_id
    cross join lateral database_access.link_targets(t.columns,t.row_access) l
    where l.target_table = r.table_id and l.target_row = r.id
  ) then raise exception 'DATABASE_ROW_REFERENCED'; end if;
  return null;
end $$;
revoke all on function database_access.protect_link_targets() from public, anon, authenticated;
create trigger protect_access_link_targets after delete on public.database_rows
  referencing old table as removed_rows for each statement execute function database_access.protect_link_targets();

-- Forward, self and cyclic links can only be verified once the replacement
-- has inserted all target rows. Force validation before returning to the job.
alter function xrag_import.replace_tables(uuid,jsonb) rename to load_tables;
create function xrag_import.replace_tables(p_database_id uuid, p_tables jsonb) returns void
  language plpgsql security invoker set search_path = '' as $$
begin
  set constraints public.database_table_access_links deferred;
  perform xrag_import.load_tables(p_database_id,p_tables);
  set constraints public.database_table_access_links immediate;
end $$;
revoke all on function xrag_import.replace_tables(uuid,jsonb) from public, anon, authenticated;
grant execute on function xrag_import.replace_tables(uuid,jsonb) to service_role;

select database_access.check_links(t) from public.database_tables t where t.row_access is not null;
