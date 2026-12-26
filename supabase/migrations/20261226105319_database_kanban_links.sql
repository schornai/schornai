-- The server verifies the editor and workspace first. Hold the database
-- lock across validation, any cell change and the final board placement.
create or replace function public.move_database_kanban_card(
  p_database_id uuid, p_table_id uuid, p_view_id uuid, p_row_id uuid,
  p_user_id uuid, p_workspace_admin boolean, p_columns jsonb, p_expected_values jsonb,
  p_values jsonb, p_before_row_id uuid default null, p_agent_id text default null,
  p_activity_id uuid default null
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  t public.database_tables;
  card public.database_rows;
  scope text := case when p_workspace_admin then 'admin' else 'editor' end;
  lane_column jsonb;
  group_id text;
  target_id uuid;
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
  select c into lane_column
    from jsonb_array_elements(t.views) v join jsonb_array_elements(t.columns) c
      on c->>'id' = v->>'groupColumnId'
    where (v->>'id')::uuid = p_view_id and v->>'kind' = 'kanban'
      and (not (v ? 'titleColumnId') or exists (
        select from jsonb_array_elements(t.columns) title where title->>'id' = v->>'titleColumnId'));
  if not found then raise exception 'DATABASE_CHANGED'; end if;

  group_id := lane_column->>'id';
  lane := p_values->>group_id;
  -- Require exactly the grouping column with one string or explicit null.
  if p_values is distinct from jsonb_build_object(group_id,lane) then
    raise exception 'DATABASE_CHANGED';
  end if;
  case lane_column->>'type'
    when 'select' then
      if (lane_column->'multiple' is distinct from 'true'::jsonb
          and jsonb_array_length(lane_column->'options') > 0
          and (lane is null or (lane_column->'options') ? lane)) is not true then
        raise exception 'DATABASE_CHANGED';
      end if;
    when 'link' then
      -- A linked lane is identified by its canonical row ID, never by its
      -- displayed label. Only read permission is required on the target.
      begin
        target_id := lane::uuid;
      exception when invalid_text_representation then raise exception 'DATABASE_CHANGED'; end;
      if not exists (
        select from public.database_tables dest
        left join public.database_rows r on r.table_id = dest.id and r.id = target_id
        where dest.database_id = t.database_id and dest.id = (lane_column->>'targetTableId')::uuid
          and (lane is null or (r.id::text = lane and database_access.matches(
            database_history.effective_rule(scope,dest.row_access,dest.own_rows_only),
            dest.columns,r.values,r.owner_id,p_user_id)))
      ) then raise exception 'DATABASE_CHANGED'; end if;
    else raise exception 'DATABASE_CHANGED';
  end case;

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
      and r.id <> p_row_id
      and database_history.project_cells(t,r.values,p_user_id,scope)->>group_id is not distinct from lane
      and database_access.matches(database_history.effective_rule(scope,t.row_access,t.own_rows_only),
        t.columns,r.values,r.owner_id,p_user_id)
  ) then raise exception 'DATABASE_CHANGED'; end if;

  -- Remove just this card and splice before the visible anchor. All other
  -- cards, including those the editor cannot see, retain their relative order.
  current_ids := database_history.kanban_order(t,p_view_id,p_user_id,'admin');
  other_ids := array_remove(current_ids,p_row_id);
  slot := coalesce(array_position(other_ids,p_before_row_id),cardinality(other_ids) + 1);
  next_ids := other_ids[:slot-1] || array[p_row_id] || other_ids[slot:];

  -- Compare the verified projection, as for the anchor. An unreadable link
  -- appears unassigned. Reordering it there must preserve the stored link.
  if p_expected_values->>group_id is distinct from lane then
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
