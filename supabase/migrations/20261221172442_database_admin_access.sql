-- A signed admin claim may outlive its grant. Check persisted roles directly.
-- SAML roles are resolved by buildAccessToken, so only invalidate old claims
-- when the source changes. Keep no identities, groups or claims in this table.
create table database_history.admin_changes (
  scope text primary key,
  changed_at timestamptz not null default clock_timestamp()
);
revoke all on database_history.admin_changes from public, anon, authenticated;

-- Neither user_roles nor organizations has an updated_at column. There is
-- deliberately no foreign key to an account or workspace being deleted.
create function database_history.invalidate_admin_claims() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  target text;
begin
  if tg_table_name = 'organizations' then
    target := 'workspace:' || old.id;
  else
    target := concat('role:',old.user_id,':',old.organization_id);
  end if;
  insert into database_history.admin_changes(scope) values (target)
    on conflict(scope) do update set changed_at = clock_timestamp();
  return null;
end $$;
revoke all on function database_history.invalidate_admin_claims() from public, anon, authenticated;

-- An SSO account can also have explicit roles. A removed explicit grant
-- must never be mistaken for an administrator grant from its identity.
create trigger invalidate_database_admin_role after delete or update of role,user_id,organization_id
  on public.user_roles for each row when (old.role in ('workspace-admin','admin'))
  execute function database_history.invalidate_admin_claims();
-- The workspace config including its SAML admin mapping lives in description.
create trigger invalidate_database_admin_mapping after update of description
  on public.organizations for each row when (old.description is distinct from new.description)
  execute function database_history.invalidate_admin_claims();

create function database_history.current_admin(p_workspace_id text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select public.authorize('workspace-admin',p_workspace_id) and exists (
    select from auth.users u where u.id = (select auth.uid())
      and (u.banned_until is null or u.banned_until <= now())
      and (exists (
        select from public.user_roles r where r.user_id = u.id
          and ((r.role = 'admin' and r.organization_id is null)
            or (r.role in ('workspace-admin','admin') and r.organization_id = p_workspace_id))
      ) or (u.is_sso_user and exists (
        select from auth.identities i
        where i.user_id = u.id and i.provider like 'sso:%'
          and i.provider = u.raw_app_meta_data->>'provider'
          and auth.jwt()->>'iat' is not null
          -- JWT iat is rounded to seconds. For a fresh SSO login in the
          -- same second, the session itself proves the later sign-in.
          and greatest(to_timestamp((auth.jwt()->>'iat')::double precision), (
            select s.created_at from auth.sessions s
            where s.user_id = u.id and s.id::text = auth.jwt()->>'session_id'
          )) >= coalesce(i.updated_at,i.created_at)
          and not exists (
            select from database_history.admin_changes c
            where c.scope in ('workspace:' || p_workspace_id, 'role:' || u.id || ':',
                              'role:' || u.id || ':' || p_workspace_id)
              and c.changed_at >= to_timestamp((auth.jwt()->>'iat')::double precision)
          )
      )))
  );
$$;
revoke all on function database_history.current_admin(text) from public, anon, authenticated;
grant execute on function database_history.current_admin(text) to authenticated;

alter policy read_database_row on public.database_rows using (
  exists (
    select from public.database_tables t
    join public.workspace_databases d on d.id = t.database_id
    where t.id = database_rows.table_id
      and (not t.own_rows_only or database_rows.owner_id = (select auth.uid())
        or database_history.current_admin(d.organization_id))
  )
);
alter policy read_automation_database_events on public.automation_runs using (
  event->>'databaseId' is null or exists (
    select from public.database_tables t
    join public.workspace_databases d on d.id = t.database_id
    where t.id = (event->>'tableId')::uuid and d.id = (event->>'databaseId')::uuid
      and (not t.own_rows_only or database_history.current_admin(d.organization_id)
        or database_history.owns_change(t.id, (event->>'changeId')::uuid))
  )
);

-- A partial XRAG snapshot would silently drop other people's rows. Resolve
-- the private helper at definition time without exposing its schema or
-- granting the wrapper any privileges beyond the caller's row policies.
alter function public.xrag_database_snapshot(uuid) set schema database_history;
create function public.xrag_database_snapshot(p_id uuid) returns jsonb
  language sql stable security invoker set search_path = ''
  return (select database_history.xrag_database_snapshot(p_id)
          from public.workspace_databases d
          where d.id = p_id and database_history.current_admin(d.organization_id));
revoke all on function public.xrag_database_snapshot(uuid) from public, anon;
grant execute on function public.xrag_database_snapshot(uuid) to authenticated;
