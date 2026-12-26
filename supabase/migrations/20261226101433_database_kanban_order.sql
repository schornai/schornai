-- Positions are shared by all readers of one board. Never expose raw ranks,
-- gaps or IDs of hidden rows in table metadata, realtime or the order RPC.
create table database_history.kanban_positions (
  row_id uuid references public.database_rows(id) on delete cascade,
  view_id uuid not null,
  ordinal bigint not null check (ordinal > 0),
  primary key(row_id,view_id)
);
alter table database_history.kanban_positions enable row level security;
revoke all on database_history.kanban_positions from public, anon, authenticated, service_role;
grant select, insert, update, delete on database_history.kanban_positions to service_role;

create function database_history.prune_kanban_positions() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  delete from database_history.kanban_positions p using public.database_rows r
    where r.table_id = new.id and r.id = p.row_id and not exists (
      select from jsonb_array_elements(new.views) v
        where v->>'kind' = 'kanban' and (v->>'id')::uuid = p.view_id
    );
  return null;
end $$;
revoke all on function database_history.prune_kanban_positions() from public, anon, authenticated;
create trigger prune_kanban_positions after update of views on public.database_tables
  for each row when (new.views is distinct from old.views)
  execute function database_history.prune_kanban_positions();

-- A new row follows the ranked cards in source order. The caller provides
-- trusted projection inputs. Only the private reader below derives these
-- from a browser session. The service uses the complete order for insertion.
create function database_history.kanban_order(
  t public.database_tables, board uuid, actor uuid, scope text
) returns uuid[] language sql stable security invoker set search_path = '' as $$
  select array(
    select r.id from public.database_rows r
    left join database_history.kanban_positions p on p.row_id = r.id and p.view_id = board
    where r.table_id = t.id and (scope = 'admin' or database_access.matches(
      database_history.effective_rule(scope,t.row_access,t.own_rows_only),t.columns,r.values,r.owner_id,actor))
    order by p.ordinal nulls last,r.created_at,r.id
  )
$$;
revoke all on function database_history.kanban_order(public.database_tables,uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function database_history.kanban_order(public.database_tables,uuid,uuid,text) to service_role;

create function database_history.read_kanban_order(db uuid, tab uuid, board uuid)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select database_history.kanban_order(t,board,auth.uid(),a.scope)
    from public.database_tables t join public.workspace_databases d on d.id = t.database_id
    cross join lateral (select database_history.actor_role(d.organization_id) as scope offset 0) a
    where d.id = db and t.id = tab and a.scope is not null and exists (
      select from jsonb_array_elements(t.views) v
        where v->>'kind' = 'kanban' and (v->>'id')::uuid = board
    )
$$;
create function public.database_kanban_order(p_database_id uuid, p_table_id uuid, p_view_id uuid)
returns uuid[] language sql stable security invoker set search_path = ''
  return database_history.read_kanban_order(p_database_id,p_table_id,p_view_id);
revoke all on function database_history.read_kanban_order(uuid,uuid,uuid),public.database_kanban_order(uuid,uuid,uuid)
  from public, anon, authenticated, service_role;
grant execute on function database_history.read_kanban_order(uuid,uuid,uuid),public.database_kanban_order(uuid,uuid,uuid)
  to authenticated;

-- The server verifies the editor and workspace first. Hold the database
-- lock across validation, any status change and the final board placement.
create function public.move_database_kanban_card(
  p_database_id uuid, p_table_id uuid, p_view_id uuid, p_row_id uuid,
  p_user_id uuid, p_workspace_admin boolean, p_columns jsonb, p_expected_values jsonb,
  p_values jsonb, p_before_row_id uuid default null, p_agent_id text default null,
  p_activity_id uuid default null
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  t public.database_tables;
  card public.database_rows;
  scope text := case when p_workspace_admin then 'admin' else 'editor' end;
  group_id text;
  lane text;
  current_ids uuid[];
  other_ids uuid[];
  next_ids uuid[];
  slot int;
begin
  perform from public.workspace_databases where id = p_database_id for update;
  select * into t from public.database_tables where id = p_table_id and database_id = p_database_id;
  if not found or p_user_id is null or t.columns is distinct from p_columns then
    raise exception 'DATABASE_CHANGED';
  end if;
  select c->>'id' into group_id
    from jsonb_array_elements(t.views) v join jsonb_array_elements(t.columns) c
      on c->>'id' = v->>'groupColumnId'
    where (v->>'id')::uuid = p_view_id and v->>'kind' = 'kanban'
      and c->>'type' = 'select' and c->'multiple' is distinct from 'true'::jsonb
      and jsonb_array_length(c->'options') > 0
      and (not (v ? 'titleColumnId') or exists (
        select from jsonb_array_elements(t.columns) title where title->>'id' = v->>'titleColumnId'))
      and (p_values->(c->>'id') = 'null'::jsonb or (
        jsonb_typeof(p_values->(c->>'id')) = 'string' and (c->'options') ? (p_values->>(c->>'id'))
      ));
  if not found or p_values - group_id <> '{}'::jsonb then raise exception 'DATABASE_CHANGED'; end if;
  lane := p_values->>group_id;

  -- Compare the projected row just as in change_reviewed_database_row. Even a
  -- pure reorder must require write access and respect another session's lock.
  select * into card from public.database_rows where id = p_row_id and table_id = t.id for update;
  if not found or (scope = 'editor' and database_access.writable(t,card,p_user_id) is not true)
     or database_history.project_cells(t,card.values,p_user_id,scope) is distinct from p_expected_values
  then raise exception 'DATABASE_CHANGED'; end if;
  if card.lock_user_id is not null and card.lock_expires_at > clock_timestamp() then
    raise exception 'DATABASE_ROW_LOCKED';
  end if;
  if p_before_row_id is not null and not exists (
    select from public.database_rows r where r.table_id = t.id and r.id = p_before_row_id
      and r.id <> p_row_id and r.values->>group_id is not distinct from lane
      and database_access.matches(database_history.effective_rule(scope,t.row_access,t.own_rows_only),
        t.columns,r.values,r.owner_id,p_user_id)
  ) then raise exception 'DATABASE_CHANGED'; end if;

  -- Remove just this card and splice before the visible anchor. All other
  -- cards, including those the editor cannot see, retain their relative order.
  current_ids := database_history.kanban_order(t,p_view_id,p_user_id,'admin');
  other_ids := array_remove(current_ids,p_row_id);
  slot := coalesce(array_position(other_ids,p_before_row_id),cardinality(other_ids) + 1);
  next_ids := other_ids[:slot-1] || array[p_row_id] || other_ids[slot:];

  if card.values->>group_id is distinct from lane then
    -- The ordinary row mutation enforces the post-image rule, preserves
    -- history and agent attribution, runs automations and rotates revision.
    perform public.change_database_row(p_database_id,p_table_id,p_user_id,'update',p_row_id,
      p_values => p_values, p_columns => p_columns, p_agent_id => p_agent_id,
      p_activity_id => p_activity_id, p_workspace_admin => p_workspace_admin);
  elsif next_ids <> current_ids then
    update public.workspace_databases set revision = gen_random_uuid() where id = p_database_id;
  end if;
  if next_ids <> current_ids then
    insert into database_history.kanban_positions(row_id,view_id,ordinal)
      select item.id,p_view_id,item.pos from unnest(next_ids) with ordinality item(id,pos)
      left join database_history.kanban_positions p on p.row_id = item.id and p.view_id = p_view_id
      where p.ordinal is distinct from item.pos
      on conflict (row_id,view_id) do update set ordinal = excluded.ordinal;
  end if;
end $$;
revoke all on function public.move_database_kanban_card(uuid,uuid,uuid,uuid,uuid,boolean,jsonb,jsonb,jsonb,uuid,text,uuid)
  from public, anon, authenticated;
grant execute on function public.move_database_kanban_card(uuid,uuid,uuid,uuid,uuid,boolean,jsonb,jsonb,jsonb,uuid,text,uuid)
  to service_role;

-- Hash visible row sequences, not stored positions. Ranking a hidden card
-- for the first time must not even change an unaffected reader's data key.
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
          select jsonb_object_agg(v->>'id',database_history.kanban_order(t,(v->>'id')::uuid,actor,scope))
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

-- Only boards with custom positions need a portable order. Export a full
-- sequence for those boards so newly added cards also survive the transfer.
create function database_history.stored_boards(tab uuid) returns setof uuid
  language sql stable security invoker set search_path = '' as $$
  select distinct p.view_id from database_history.kanban_positions p
    join public.database_rows r on r.id = p.row_id where r.table_id = tab
$$;
revoke all on function database_history.stored_boards(uuid) from public, anon, authenticated, service_role;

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
end $$;
