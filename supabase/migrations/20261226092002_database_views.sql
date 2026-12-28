-- Shared tabs belong to their source table. They store column references,
-- never rows, filter operands, personal settings or independent permissions.
alter table public.database_tables add column views jsonb not null default '[]'
  check (jsonb_typeof(views) = 'array');
grant select(views) on public.database_tables to authenticated;
create or replace view public.visible_database_tables with (security_invoker=true) as
  select t.id,t.database_id,t.name,t.columns,t.created_at,t.own_rows_only,t.editors_read_only,
    a.row_access,a.access_modes,t.views
  from public.database_tables t cross join lateral database_history.table_access(t.id) a;

-- The caller authorizes the workspace administrator and validates the column
-- bindings. Compare both inputs atomically without sending JSON in URL filters.
-- Lock in the same order as column edits. changed_database_table publishes the
-- revision without disturbing row leases or the table's access generation.
create function public.set_database_views(
  p_database_id uuid, p_table_id uuid, p_columns jsonb, p_expected_views jsonb, p_views jsonb
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform from public.workspace_databases where id = p_database_id for update;
  update public.database_tables set views = p_views
    where database_id = p_database_id and id = p_table_id
      and columns = p_columns and views = p_expected_views;
  if not found then raise exception 'DATABASE_CHANGED'; end if;
end $$;
revoke all on function public.set_database_views(uuid,uuid,jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.set_database_views(uuid,uuid,jsonb,jsonb,jsonb) to service_role;

-- Only the full database page renders saved tabs. Table-scoped SDK
-- subscribers should not receive refreshes for presentation-only edits.
create or replace function database_history.visible_revision(db uuid,tab uuid) returns text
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
      jsonb_agg(jsonb_build_array(t.id,t.name,t.columns,case when tab is null then t.views end,(
        select string_agg(encode(sha256(convert_to(jsonb_build_array(
          r.id,r.owner_id,r.owner_name,r.created_at,
          database_history.project_cells(t,r.values,actor,scope),
          case when tab is null and r.lock_user_id is not null then
            jsonb_build_array(r.lock_user_id,r.lock_name,r.lock_avatar_url,r.lock_token) end,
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

-- Keep the existing private snapshot grants and XRAG limits. Column IDs
-- survive a transfer, so view bindings travel unchanged with their table.
create or replace function database_history.xrag_database_snapshot(p_id uuid) returns jsonb
  language plpgsql stable security invoker set search_path = '' as $$
begin
  if not exists (
    select from public.workspace_databases d
      where d.id = p_id and public.authorize('workspace-admin',d.organization_id)
  ) then return null; end if;
  if (select coalesce(sum(bytes),0) from (
    select 72::bigint + octet_length(t.name) + octet_length(t.columns::text) + octet_length(t.views::text)
      + coalesce(octet_length(t.row_access::text),0) as bytes
      from public.database_tables t where t.database_id = p_id
    union all
    select 72::bigint + octet_length(r.values::text)
      from public.database_tables t join public.database_rows r on r.table_id = t.id
      where t.database_id = p_id
  ) sizes) > 128 * 1024 * 1024 then raise exception 'XRAG_ARCHIVE_LIMIT'; end if;
  return (
    select jsonb_build_object(
      'name',d.name,'description',d.description,'workspaceId',d.organization_id,
      'tables',coalesce((
        select jsonb_agg(jsonb_build_object(
          'id',t.id,'originId',coalesce(t.xrag_origin_id,t.id),'name',t.name,
          'ownRowsOnly',t.own_rows_only,'editorsReadOnly',t.editors_read_only,'columns',t.columns,'views',t.views,
          'rows',coalesce((
            select jsonb_agg(jsonb_build_object(
              'id',r.id,'originId',coalesce(r.xrag_origin_id,r.id),'values',r.values
            ) order by r.created_at,r.id)
            from public.database_rows r where r.table_id = t.id
          ),'[]'::jsonb)
        ) || case when t.row_access is null then '{}'::jsonb
                  else jsonb_build_object('rowAccess',t.row_access) end
          order by t.created_at,t.id)
        from public.database_tables t where t.database_id = d.id
      ),'[]'::jsonb)
    ) || case when d.color is null then '{}'::jsonb else jsonb_build_object('color',d.color) end
      || case when d.icon is null then '{}'::jsonb else jsonb_build_object('icon',d.icon) end
    from public.workspace_databases d
    where d.id = p_id and public.authorize('workspace-admin',d.organization_id)
  );
end $$;

-- The replace_tables wrapper still checks access links after all inserts.
create or replace function xrag_import.load_tables(p_database_id uuid, p_tables jsonb) returns void
  language plpgsql security invoker set search_path = '' as $$
declare
  item jsonb;
  attachment jsonb;
begin
  if jsonb_typeof(p_tables) is distinct from 'array' then raise exception 'XRAG_INVALID_RESOURCE'; end if;
  if exists (
    select from public.database_tables t join public.database_rows r on r.table_id = t.id
      where t.database_id = p_database_id and r.lock_expires_at > clock_timestamp()
  ) then raise exception 'DATABASE_ROW_LOCKED'; end if;
  if exists (
    select from jsonb_array_elements(p_tables) t
      where (t ? 'ownRowsOnly' and jsonb_typeof(t->'ownRowsOnly') is distinct from 'boolean')
         or (t ? 'views' and jsonb_typeof(t->'views') is distinct from 'array')
         or (t ? 'rowAccess' and jsonb_typeof(t->'rowAccess') is distinct from 'object')
         or (t ? 'editorsReadOnly' and jsonb_typeof(t->'editorsReadOnly') is distinct from 'boolean')
  ) then raise exception 'XRAG_INVALID_RESOURCE'; end if;
  delete from public.database_tables where database_id = p_database_id;

  insert into public.database_tables(id,database_id,xrag_origin_id,name,columns,views,own_rows_only,editors_read_only,row_access,created_at)
    select (t->>'id')::uuid,p_database_id,(t->>'originId')::uuid,t->>'name',t->'columns',coalesce(t->'views','[]'::jsonb),
      coalesce((t->>'ownRowsOnly')::boolean,false),coalesce((t->>'editorsReadOnly')::boolean,false),t->'rowAccess',
      statement_timestamp() + n * interval '1 microsecond'
      from jsonb_array_elements(p_tables) with ordinality as tables(t,n);
  for item in select value from jsonb_array_elements(p_tables) loop
    if jsonb_typeof(item->'rows') is distinct from 'array' then raise exception 'XRAG_INVALID_RESOURCE'; end if;
    -- Only freshly staged, private import drafts can be attached. Ordinary
    -- user drafts and retained objects are ineligible even with a known path.
    -- The normal row trigger checks table, column, metadata and expiry again
    -- while binding each object to one row and its history.
    for attachment in
      select file from jsonb_array_elements(item->'columns') c
        cross join lateral jsonb_array_elements(item->'rows') r
        cross join lateral jsonb_array_elements(r->'values'->(c->>'id')) file
        where c->>'type' = 'attachment'
    loop
      perform 1 from public.database_attachments a join storage.objects o
        on o.bucket_id = 'database_attachments' and o.name = a.path
        where a.path = attachment->>'path' and a.metadata = attachment
          and split_part(a.path,'/',1) = p_database_id::text
          and o.metadata->>'size' = attachment->>'size'
          and a.user_id is null and a.row_id is null and a.history_table_id is null
        for update of a;
      if not found then raise exception 'DATABASE_ATTACHMENT_INVALID'; end if;
    end loop;
    -- Account identities are installation-local. Imported rows have no owner,
    -- so ownership alone cannot grant access in the destination workspace.
    insert into public.database_rows(id,table_id,xrag_origin_id,values,owner_id,owner_name,created_at)
      select (r->>'id')::uuid,(item->>'id')::uuid,(r->>'originId')::uuid,r->'values',
        null,null,statement_timestamp() + n * interval '1 microsecond'
        from jsonb_array_elements(item->'rows') with ordinality as rows(r,n);
  end loop;
  -- Forward and cyclic links can only be checked after inserting every row.
  if exists (
    select from public.database_tables t cross join lateral jsonb_array_elements(t.columns) c
      left join public.database_tables dest
        on dest.id = (c->>'targetTableId')::uuid and dest.database_id = p_database_id
      where t.database_id = p_database_id and c->>'type' = 'link'
        and (dest.id is null or exists (
          select from public.database_rows r where r.table_id = t.id and r.values ? (c->>'id')
            and not exists (select from public.database_rows target
              where target.table_id = dest.id and target.id = (r.values->>(c->>'id'))::uuid)
        ))
  ) then raise exception 'DATABASE_INVALID_LINK'; end if;
end $$;
