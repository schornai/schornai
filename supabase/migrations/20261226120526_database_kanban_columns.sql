-- A linked board's column identifiers are row IDs. Keep them out of the
-- table definition and expose only a dense sequence visible to this reader.
-- A JSON null denotes the unassigned column, distinct from any option text.
create table database_history.kanban_column_orders (
  table_id uuid references public.database_tables(id) on delete cascade,
  view_id uuid not null,
  lanes jsonb not null check (jsonb_typeof(lanes) = 'array'),
  primary key (table_id,view_id)
);
alter table database_history.kanban_column_orders enable row level security;
revoke all on database_history.kanban_column_orders from public, anon, authenticated, service_role;
grant select,insert,update,delete on database_history.kanban_column_orders to service_role;

create function database_history.kanban_group(t public.database_tables, board uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select c from jsonb_array_elements(t.views) v join jsonb_array_elements(t.columns) c
    on c->>'id' = v->>'groupColumnId'
  where v->>'kind' = 'kanban' and (v->>'id')::uuid = board and (
    (c->>'type' = 'select' and c->'multiple' is distinct from 'true'::jsonb
      and jsonb_array_length(c->'options') > 0) or
    (c->>'type' = 'link' and exists (
      select from public.database_tables target
        where target.database_id = t.database_id and target.id = (c->>'targetTableId')::uuid
    ))
  )
$$;

-- Renaming the board or editing its title preserves its layout. A new
-- grouping, even with identically named options, starts in source order.
create function database_history.prune_kanban_columns() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  delete from database_history.kanban_column_orders o where o.table_id = new.id
    and not exists (
      select from database_history.kanban_group(new,o.view_id) c,
                  database_history.kanban_group(old,o.view_id) previous
      where c->'id' = previous->'id' and c->'type' = previous->'type'
        and c->'targetTableId' is not distinct from previous->'targetTableId'
    );
  return null;
end $$;
revoke all on function database_history.prune_kanban_columns() from public, anon, authenticated;
create trigger prune_kanban_columns after update of columns,views on public.database_tables
  for each row when (new.views is distinct from old.views or new.columns is distinct from old.columns)
  execute function database_history.prune_kanban_columns();

-- Resolve against today's choices before ordering. Removed or hidden rows
-- never produce a gap. New choices use source order after the ranked ones,
-- keeping an unassigned column in last place if the user left it there.
create function database_history.kanban_columns(
  t public.database_tables, board uuid, actor uuid, scope text
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  grouping jsonb := database_history.kanban_group(t,board);
  available jsonb;
  saved jsonb;
begin
  if grouping is null then return null; end if;
  if grouping->>'type' = 'select' then
    available := grouping->'options';
  else
    select coalesce(jsonb_agg(r.id order by r.created_at,r.id),'[]'::jsonb) into available
      from public.database_tables target join public.database_rows r on r.table_id = target.id
      where target.id = (grouping->>'targetTableId')::uuid and target.database_id = t.database_id
        and (scope = 'admin' or database_access.matches(
          database_history.effective_rule(scope,target.row_access,target.own_rows_only),
          target.columns,r.values,r.owner_id,actor));
  end if;
  available := available || '[null]'::jsonb;
  select lanes into saved from database_history.kanban_column_orders
    where table_id = t.id and view_id = board;
  if not found then return available; end if;
  if saved->-1 = 'null'::jsonb then saved := saved - (-1); end if;
  return (
    select jsonb_agg(a.lane order by s.pos nulls last,a.pos)
      from jsonb_array_elements(available) with ordinality a(lane,pos)
      left join jsonb_array_elements(saved) with ordinality s(lane,pos) on a.lane = s.lane
  );
end $$;

-- Compare sorted multisets to reject duplicates, missing identifiers and
-- unexpected JSON types in both live writes and imported board layouts.
create function database_history.valid_kanban_columns(available jsonb, proposed jsonb)
returns boolean language sql immutable security invoker set search_path = '' as $$
  select case when available is null or jsonb_typeof(proposed) is distinct from 'array' then false
    else (select jsonb_agg(v order by v) from jsonb_array_elements(available) v) =
         (select jsonb_agg(v order by v) from jsonb_array_elements(proposed) v) end
$$;
revoke all on function database_history.kanban_group(public.database_tables,uuid),
  database_history.kanban_columns(public.database_tables,uuid,uuid,text),
  database_history.valid_kanban_columns(jsonb,jsonb) from public, anon, authenticated;
grant execute on function database_history.kanban_group(public.database_tables,uuid),
  database_history.kanban_columns(public.database_tables,uuid,uuid,text),
  database_history.valid_kanban_columns(jsonb,jsonb) to service_role;

-- A broken grouping must still allow the administrator to open and repair
-- the view. An unknown view or unauthorized caller receives no projection.
create function database_history.read_kanban_columns(db uuid, tab uuid, board uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(database_history.kanban_columns(t,board,auth.uid(),a.scope),'[null]'::jsonb)
    from public.database_tables t join public.workspace_databases d on d.id = t.database_id
    cross join lateral (select database_history.actor_role(d.organization_id) as scope offset 0) a
    where d.id = db and t.id = tab and a.scope is not null and exists (
      select from jsonb_array_elements(t.views) v
        where v->>'kind' = 'kanban' and (v->>'id')::uuid = board
    )
$$;
create function public.database_kanban_columns(p_database_id uuid, p_table_id uuid, p_view_id uuid)
returns jsonb language sql stable security invoker set search_path = ''
  return database_history.read_kanban_columns(p_database_id,p_table_id,p_view_id);
revoke all on function database_history.read_kanban_columns(uuid,uuid,uuid),public.database_kanban_columns(uuid,uuid,uuid)
  from public, anon, authenticated, service_role;
grant execute on function database_history.read_kanban_columns(uuid,uuid,uuid),public.database_kanban_columns(uuid,uuid,uuid)
  to authenticated;

-- The server first authorizes the workspace administrator. Lock in the
-- same order as schema and row edits so a concurrent regroup, move or new
-- target row cannot be overwritten by a stale drag.
create function public.set_database_kanban_columns(
  p_database_id uuid, p_table_id uuid, p_view_id uuid, p_group_column_id uuid,
  p_expected_order jsonb, p_order jsonb
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  t public.database_tables;
  current_order jsonb;
begin
  perform from public.workspace_databases where id = p_database_id for update;
  select * into t from public.database_tables where id = p_table_id and database_id = p_database_id;
  if not found or p_group_column_id is null or
     (database_history.kanban_group(t,p_view_id)->>'id')::uuid is distinct from p_group_column_id
  then raise exception 'DATABASE_CHANGED'; end if;
  current_order := database_history.kanban_columns(t,p_view_id,null,'admin');
  if current_order is distinct from p_expected_order or
     database_history.valid_kanban_columns(current_order,p_order) is not true
  then raise exception 'DATABASE_CHANGED'; end if;
  if current_order = p_order then return; end if;
  insert into database_history.kanban_column_orders(table_id,view_id,lanes)
    values (p_table_id,p_view_id,p_order)
    on conflict (table_id,view_id) do update set lanes = excluded.lanes;
  update public.workspace_databases set revision = gen_random_uuid() where id = p_database_id;
end $$;
revoke all on function public.set_database_kanban_columns(uuid,uuid,uuid,uuid,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.set_database_kanban_columns(uuid,uuid,uuid,uuid,jsonb,jsonb)
  to service_role;

-- Hash only the reader's visible sequences, including the default order.
-- Moving just a hidden column leaves that reader's revision unchanged.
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
      jsonb_agg(jsonb_build_array(t.id,t.name,t.columns,case when tab is null then t.views end,
        case when tab is null then (
          select jsonb_object_agg(v->>'id',jsonb_build_array(
            database_history.kanban_order(t,(v->>'id')::uuid,actor,scope),
            database_history.kanban_columns(t,(v->>'id')::uuid,actor,scope)
          ))
          from jsonb_array_elements(t.views) v where v->>'kind' = 'kanban'
        ) end,(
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

-- Archive only customized boards, using current membership so dropped or
-- newly created lanes round-trip as the administrator sees them.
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
    select count(*) * 40 * (select count(*) from database_history.stored_boards(t.id))
      from public.database_tables t join public.database_rows r on r.table_id = t.id
      where t.database_id = p_id group by t.id
    union all
    select 40::bigint + octet_length(database_history.kanban_columns(t,o.view_id,null,'admin')::text)
      from public.database_tables t join database_history.kanban_column_orders o on o.table_id = t.id
      where t.database_id = p_id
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
          'kanbanOrders',coalesce((
            select jsonb_object_agg(board,database_history.kanban_order(t,board,null,'admin'))
            from database_history.stored_boards(t.id) board
          ),'{}'::jsonb),
          'kanbanColumnOrders',coalesce((
            select jsonb_object_agg(o.view_id,database_history.kanban_columns(t,o.view_id,null,'admin'))
            from database_history.kanban_column_orders o where o.table_id = t.id
              and database_history.kanban_group(t,o.view_id) is not null
          ),'{}'::jsonb),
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

-- The importer has already remapped local row IDs. Check each order against
-- the destination table before allowing the transaction to commit.
create or replace function xrag_import.replace_tables(p_database_id uuid, p_tables jsonb) returns void
  language plpgsql security invoker set search_path = '' as $$
declare
  board record;
  inserted bigint;
begin
  set constraints public.database_table_access_links deferred;
  perform xrag_import.load_tables(p_database_id,p_tables);
  set constraints public.database_table_access_links immediate;
  for board in
    select t.id as tab,t.views as views,o.key::uuid as id,o.value as cards
      from jsonb_array_elements(p_tables) item
      join public.database_tables t on t.id = (item->>'id')::uuid and t.database_id = p_database_id
      cross join lateral jsonb_each(item->'kanbanOrders') o
  loop
    if not exists (
      select from jsonb_array_elements(board.views) v
        where v->>'kind' = 'kanban' and (v->>'id')::uuid = board.id
    ) then raise exception 'XRAG_INVALID_RESOURCE'; end if;
    insert into database_history.kanban_positions(row_id,view_id,ordinal)
      select r.id,board.id,card.pos from jsonb_array_elements_text(board.cards) with ordinality card(id,pos)
        join public.database_rows r on r.table_id = board.tab and r.id = card.id::uuid
      on conflict do nothing;
    get diagnostics inserted = row_count;
    if inserted <> jsonb_array_length(board.cards) or
       inserted <> (select count(*) from public.database_rows where table_id = board.tab)
    then raise exception 'XRAG_INVALID_RESOURCE'; end if;
  end loop;
  for board in
    select t as source,o.key::uuid as id,o.value as lanes
      from jsonb_array_elements(p_tables) item
      join public.database_tables t on t.id = (item->>'id')::uuid and t.database_id = p_database_id
      cross join lateral jsonb_each(item->'kanbanColumnOrders') o
  loop
    if database_history.valid_kanban_columns(
      database_history.kanban_columns(board.source,board.id,null,'admin'),board.lanes
    ) is not true then raise exception 'XRAG_INVALID_RESOURCE'; end if;
    insert into database_history.kanban_column_orders(table_id,view_id,lanes)
      values ((board.source).id,board.id,board.lanes);
  end loop;
end $$;
