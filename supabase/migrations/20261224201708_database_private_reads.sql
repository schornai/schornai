-- Authorization and projection are separate. Check the signed ceiling AND
-- current membership even on legacy tables, catalog queries and link targets.
create trigger invalidate_database_sso_mapping
  after update of saml_mapping_user,saml_mapping_editor,auto_join on public.organizations
  for each row when (new.saml_mapping_user is distinct from old.saml_mapping_user
    or new.saml_mapping_editor is distinct from old.saml_mapping_editor
    or new.auto_join is distinct from old.auto_join)
  execute function database_history.invalidate_admin_claims();

-- Private helpers in database_history are not exposed through PostgREST.
-- Only this caller's grants, identity and (if present) session are consulted.
create function database_history.actor_role(workspace text) returns text
  language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := (select auth.uid());
  jwt jsonb := (select auth.jwt());
  issued_at timestamptz := to_timestamp((jwt->>'iat')::double precision);
  signed_editor boolean := public.authorize('editor',workspace);
  live_editor boolean;
  live_user boolean;
  live_admin boolean;
  sso boolean;
  actor_provider text;
  login_time timestamptz;
begin
  if actor is null or not public.authorize('user',workspace) then return null; end if;
  select u.is_sso_user, u.raw_app_meta_data->>'provider' into sso,actor_provider
    from auth.users u where u.id=actor and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now());
  if not found then return null; end if;
  -- Worker tokens have no browser session. They use current delegated claims.
  if jwt->>'session_id' is not null then
    select s.created_at into login_time from auth.sessions s
      where s.user_id=actor and s.id::text=jwt->>'session_id'
        and (s.not_after is null or s.not_after>now());
    if not found then return null; end if;
  end if;
  -- A fallback user role or auto-join must never bypass stale SSO mappings.
  if sso and (issued_at is null or not exists (
    select from auth.identities i where i.user_id=actor and i.provider like 'sso:%'
      and i.provider=actor_provider and greatest(issued_at,login_time) >= coalesce(i.updated_at,i.created_at)
  ) or exists (
    select from database_history.admin_changes c
      where c.scope in ('workspace:'||workspace,'role:'||actor||':','role:'||actor||':'||workspace)
        and c.changed_at >= issued_at
  )) then return null; end if;

  select bool_or(role='editor'), bool_or(role='user'), bool_or(role in ('workspace-admin','admin'))
    into live_editor,live_user,live_admin from public.user_roles
    where user_id=actor and (organization_id=workspace or (organization_id is null and role='admin'));
  if public.authorize('workspace-admin',workspace) then
    if live_admin or sso then return 'admin'; end if;
    return null;
  end if;
  if signed_editor then
    if live_admin or live_editor or sso then return 'editor'; end if;
    return null;
  end if;
  if live_admin or live_user or live_editor or sso or exists (
    select from public.organizations where id=workspace and auto_join
  ) then
    if live_editor or (jwt->'database_editor_workspaces') ? workspace then return 'intersection'; end if;
    return 'user';
  end if;
  return null;
end $$;

create function database_history.effective_rule(actor_role text, rules jsonb, own boolean)
returns jsonb language sql immutable security invoker set search_path = ''
  return case
    when actor_role is null then '{"mode":"none"}'::jsonb
    when actor_role='admin' then '{"mode":"all"}'::jsonb
    when rules is null then case when own then '{"mode":"own"}'::jsonb else '{"mode":"all"}'::jsonb end
    when actor_role='intersection' then (rules - 'editorWrite') || '{"mode":"intersection"}'
    when actor_role='editor' then rules->'editorRead'
    when actor_role='user' then rules->'userRead'
    else '{"mode":"none"}'::jsonb end;

create function database_history.table_rule(tab uuid)
returns jsonb language sql stable security definer set search_path = ''
  return (select database_history.effective_rule(database_history.actor_role(d.organization_id),t.row_access,t.own_rows_only)
    from public.database_tables t join public.workspace_databases d on d.id=t.database_id where t.id=tab);

-- The original tables stay server-writable only. RLS still filters even an
-- id-only selection. Raw rules, unprojected cells and the global revision
-- must not be selectable, including through other PostgREST relationships.
alter policy read_workspace_database on public.workspace_databases using (
  database_history.actor_role(organization_id) is not null
);
alter policy read_database_row on public.database_rows using (
  exists (select from public.database_tables t where t.id=database_rows.table_id
    and database_access.matches(database_history.table_rule(t.id),
      t.columns,database_rows.values,database_rows.owner_id,(select auth.uid())))
);
alter policy read_automation_database_events on public.automation_runs using (
  event->>'databaseId' is null or exists (
    select from public.database_tables t
    where t.id=(event->>'tableId')::uuid and t.database_id=(event->>'databaseId')::uuid
      and case database_history.table_rule(t.id)->>'mode'
        when 'all' then true
        when 'own' then database_history.owns_change(t.id,(event->>'changeId')::uuid)
        when 'none' then false
        else exists (select from public.database_rows r
          where r.table_id=t.id and r.id=(event->>'rowId')::uuid)
        end
  )
);
drop function database_history.read_rule(text,jsonb);
alter publication supabase_realtime drop table public.database_revisions;
revoke select on public.workspace_databases, public.database_tables from authenticated;
revoke select("values") on public.database_rows from authenticated;
grant select(id,organization_id,name,description,color,icon) on public.workspace_databases to authenticated;
grant select(id,database_id,name,columns,created_at,xrag_origin_id,own_rows_only,editors_read_only)
  on public.database_tables to authenticated;

-- Cache keys must not encode secret comparison values. A random generation
-- changes when access is edited, never for a hidden row or its lease.
alter table public.database_tables add column access_generation uuid not null default gen_random_uuid();
create function database_history.rotate_access_generation() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  new.access_generation := gen_random_uuid();
  return new;
end $$;
create trigger rotate_access_generation before update on public.database_tables
  for each row when (new.row_access is distinct from old.row_access
    or new.own_rows_only is distinct from old.own_rows_only or new.editors_read_only is distinct from old.editors_read_only)
  execute function database_history.rotate_access_generation();

-- The optimistic schema fence is needed only for administrator operations.
create function database_history.admin_revision(db uuid) returns uuid
  language sql stable security definer set search_path = ''
  return (select revision from public.workspace_databases where id=db
    and database_history.actor_role(organization_id)='admin');
create view public.visible_workspace_databases with (security_invoker=true) as
  select d.id,d.organization_id,d.name,d.description,d.color,d.icon,
    database_history.admin_revision(d.id) as revision from public.workspace_databases d;

create function database_history.table_access(tab uuid)
returns table(row_access jsonb,access_modes jsonb)
language sql stable security definer set search_path = '' as $$
  select case when a.role='admin' then t.row_access end,
    case when t.row_access is not null then jsonb_build_object(
      'userRead',t.row_access#>>'{userRead,mode}',
      'editorRead',t.row_access#>>'{editorRead,mode}',
      'editorWrite',t.row_access#>>'{editorWrite,mode}',
      'showOwner',exists(select from jsonb_each(t.row_access) x
        where x.value->>'mode'='own' or x.value->'filters' @> '[{"columnId":"$owner"}]')
    ) end
  from public.database_tables t join public.workspace_databases d on d.id=t.database_id
    cross join lateral (select database_history.actor_role(d.organization_id) as role) a
    where t.id=tab and a.role is not null
$$;
create view public.visible_database_tables with (security_invoker=true) as
  select t.id,t.database_id,t.name,t.columns,t.created_at,t.own_rows_only,t.editors_read_only,
    a.row_access,a.access_modes
  from public.database_tables t cross join lateral database_history.table_access(t.id) a;

-- Link values are foreign row identities. Project them only if the caller
-- can read the target in this very snapshot, including on self-links.
create function database_history.project_cells(t public.database_tables,cells jsonb,actor uuid,actor_role text)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  c jsonb;
begin
  if actor_role is null then return '{}'; end if;
  if actor_role='admin' or not t.columns @> '[{"type":"link"}]' then return cells; end if;
  for c in select value from jsonb_array_elements(t.columns)
    where value->>'type'='link' and cells ? (value->>'id')
  loop
    if not exists (
      select from public.database_tables target join public.database_rows r on r.table_id=target.id
      where target.database_id=t.database_id and target.id=(c->>'targetTableId')::uuid
        and r.id=(cells->>(c->>'id'))::uuid
        and database_access.matches(database_history.effective_rule(actor_role,target.row_access,target.own_rows_only),
          target.columns,r.values,r.owner_id,actor)
    ) then cells := cells - (c->>'id'); end if;
  end loop;
  return cells;
end $$;

create function database_history.row_data(row_id uuid)
returns table(cells jsonb,can_write boolean) language sql stable security definer set search_path = '' as $$
  select database_history.project_cells(t,r.values,auth.uid(),a.role),
    a.role='admin' or (a.role='editor' and database_access.writable(t,r,auth.uid()))
    from public.database_rows r join public.database_tables t on t.id=r.table_id
      join public.workspace_databases d on d.id=t.database_id
      cross join lateral (select database_history.actor_role(d.organization_id) as role offset 0) a
    where r.id=row_id and database_access.matches(
      database_history.effective_rule(a.role,t.row_access,t.own_rows_only),
      t.columns,r.values,r.owner_id,auth.uid())
$$;
create view public.visible_database_rows with (security_invoker=true) as
  select r.id,r.table_id,t.database_id,r.created_at,r.lock_user_id,r.lock_name,r.lock_avatar_url,
    r.lock_expires_at,r.owner_id,r.owner_name,p.cells as "values",p.can_write
    from public.database_rows r join public.database_tables t on t.id=r.table_id
    cross join lateral database_history.row_data(r.id) p;

-- Hash only the authorized projection. Never hash a secret predicate or an
-- unprojected target id. Hidden edits and locks leave both keys unchanged.
-- Resolve the role once per polling request, not once per cell.
create function database_history.visible_revision(db uuid,tab uuid) returns text
  language plpgsql stable security definer set search_path = '' as $$
declare
  d public.workspace_databases;
  actor uuid := (select auth.uid());
  scope text;
  access_key text;
  data_key text;
begin
  select * into d from public.workspace_databases where id=db;
  if not found then return null; end if;
  scope := database_history.actor_role(d.organization_id);
  if scope is null or (tab is not null and not exists(
    select from public.database_tables where id=tab and database_id=db
  )) then return null; end if;
  select jsonb_build_array(actor,scope,d.organization_id,
      jsonb_agg(jsonb_build_array(t.id,t.access_generation) order by t.id))::text,
    jsonb_build_array(d.name,d.description,d.color,d.icon,
      jsonb_agg(jsonb_build_array(t.id,t.name,t.columns,(
        select string_agg(encode(sha256(convert_to(jsonb_build_array(
          r.id,r.owner_id,r.owner_name,r.created_at,
          database_history.project_cells(t,r.values,actor,scope),
          case when r.lock_expires_at>now() then jsonb_build_array(r.lock_user_id,r.lock_name,r.lock_avatar_url) end,
          scope='admin' or (scope='editor' and database_access.writable(t,r,actor))
        )::text,'UTF8')),'hex'),'' order by r.created_at,r.id)
        from public.database_rows r where r.table_id=t.id and database_access.matches(
          database_history.effective_rule(scope,t.row_access,t.own_rows_only),t.columns,r.values,r.owner_id,actor)
      )) order by t.created_at,t.id))::text
    into access_key,data_key
    from public.database_tables t where t.database_id=db and (tab is null or t.id=tab);
  return encode(sha256(convert_to(access_key,'UTF8')),'hex') || '.' ||
    encode(sha256(convert_to(data_key,'UTF8')),'hex');
end $$;
create function public.database_visible_revision(p_database_id uuid,p_table_id uuid default null)
returns text language sql stable security invoker set search_path = ''
  return database_history.visible_revision(p_database_id,p_table_id);

-- Administrator exports must still contain the original foreign keys and
-- full predicates. Never enable the raw export routine for ordinary callers.
revoke execute on function database_history.xrag_database_snapshot(uuid) from authenticated;
create function database_history.admin_snapshot(db uuid) returns jsonb
language sql stable security definer set search_path = ''
  return (select database_history.xrag_database_snapshot(db)
    from public.workspace_databases d where d.id=db and database_history.actor_role(d.organization_id)='admin');
create or replace function public.xrag_database_snapshot(p_id uuid) returns jsonb
language sql stable security invoker set search_path = ''
  return database_history.admin_snapshot(p_id);

revoke all on function database_history.project_cells(public.database_tables,jsonb,uuid,text),
  database_history.effective_rule(text,jsonb,boolean), database_history.rotate_access_generation(),
  database_history.actor_role(text), database_history.table_rule(uuid), database_history.admin_revision(uuid),
  database_history.table_access(uuid), database_history.row_data(uuid), database_history.visible_revision(uuid,uuid),
  database_history.admin_snapshot(uuid), public.database_visible_revision(uuid,uuid)
  from public,anon,authenticated;
grant execute on function database_history.actor_role(text), database_history.table_rule(uuid),
  database_history.admin_revision(uuid), database_history.table_access(uuid),
  database_history.row_data(uuid), database_history.visible_revision(uuid,uuid),
  database_history.admin_snapshot(uuid), public.database_visible_revision(uuid,uuid) to authenticated;
revoke all on public.visible_workspace_databases,public.visible_database_tables,public.visible_database_rows
  from public,anon,authenticated;
grant select on public.visible_workspace_databases,public.visible_database_tables,public.visible_database_rows to authenticated;
