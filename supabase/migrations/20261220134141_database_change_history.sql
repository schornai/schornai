-- Only server operations that have checked workspace membership and the exact
-- table may inspect old data. Keep it out of the public revision feed.
create table public.database_changes (
  id uuid primary key default gen_random_uuid(),
  ordinal bigint generated always as identity,
  original_change_id uuid not null,
  table_id uuid not null references public.database_tables(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  user_id uuid not null,
  user_name text not null,
  agent_id text,
  agent_name text,
  operation text not null check (operation in ('add','update','delete','columns')),
  row_id uuid,
  row_created_at timestamptz,
  row_label text,
  cells jsonb not null default '[]',
  affected_columns text[],
  columns_before jsonb not null default '[]',
  columns_after jsonb not null default '[]',
  undo_of uuid unique,
  undone_by uuid,
  check ((operation = 'columns') = (row_id is null))
);
create index database_changes_recent on public.database_changes(table_id,ordinal desc);
create index database_changes_row_history on public.database_changes(table_id,row_id,ordinal);

-- A column removal can affect many records. Keep these out of history page
-- responses and avoid aggregating a whole column into one large JSON value.
create table public.database_removed_cells (
  change_id uuid not null references public.database_changes(id) on delete cascade,
  row_id uuid not null,
  column_id uuid not null,
  value jsonb not null,
  primary key (change_id,row_id,column_id)
);
alter table public.database_changes enable row level security;
alter table public.database_removed_cells enable row level security;
revoke all on public.database_changes, public.database_removed_cells from public, anon, authenticated;
grant select,insert,update on public.database_changes to service_role;
grant select,insert on public.database_removed_cells to service_role;

-- Preserve the existing lease, revision, attachment and link checks in one
-- place. Only expose the recording wrappers to the application's RPC client.
create schema database_history;
revoke all on schema database_history from public, anon, authenticated;
grant usage on schema database_history to service_role;
alter function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb) set schema database_history;
alter function public.replace_database_columns(uuid,uuid,uuid,jsonb,uuid) set schema database_history;

-- Snapshot display names while retaining immutable IDs even after a rename
-- or account removal. Actor IDs come from the trusted server session.
create function database_history.describe_change() returns trigger
  language plpgsql security invoker set search_path = '' as $$
declare
  source public.database_changes;
begin
  new.user_name := coalesce((
    select nullif(trim(concat_ws(' ', first_name, last_name)), '')
    from public.user_profiles where id = new.user_id
  ),new.user_id::text);
  if new.agent_id is not null then
    new.agent_name := coalesce((select name from public.chatbots where id = new.agent_id),new.agent_id);
  end if;
  -- A row insertion or deletion touches the whole row. Other changes touch
  -- only the cell or column definitions that actually differ.
  if new.operation = 'update' then
    new.affected_columns := array(select c->>'columnId' from jsonb_array_elements(new.cells) c);
  elsif new.operation = 'columns' then
    new.affected_columns := array(
      select coalesce(b.c,a.c)->>'id'
      from jsonb_array_elements(new.columns_before) b(c)
      full join jsonb_array_elements(new.columns_after) a(c) on b.c->>'id' = a.c->>'id'
      where b.c is distinct from a.c
    );
  end if;
  new.original_change_id := new.id;
  if new.undo_of is not null then
    update public.database_changes set undone_by = new.id
      where id = new.undo_of and table_id = new.table_id and undone_by is null
      returning * into source;
    if not found then raise exception 'DATABASE_CHANGED'; end if;
    new.original_change_id := source.original_change_id;
    -- Matching values alone would allow A → B → C → B to erase the last
    -- deliberate B. A later change and its explicit inverse cancel in pairs.
    -- Undoing that inverse makes the later change effective again.
    if exists (
      select from public.database_changes later
      where later.table_id = source.table_id and later.ordinal > source.ordinal
        and (later.row_id = source.row_id or (source.row_id is null and later.row_id is null))
        and (source.affected_columns is null or later.affected_columns is null
          or source.affected_columns && later.affected_columns)
      group by later.original_change_id having count(*) % 2 = 1
    ) then raise exception 'DATABASE_CHANGED'; end if;
  end if;
  return new;
end $$;
create trigger describe_database_change before insert on public.database_changes
  for each row execute function database_history.describe_change();

-- A detached file stays private and cannot be attached as an ordinary draft.
-- Hold the immutable object for as long as the table (and its history) exists.
alter table public.database_attachments add column history_table_id uuid
  references public.database_tables(id) on delete set null;
create index database_attachments_history on public.database_attachments(history_table_id)
  where history_table_id is not null;
drop index public.database_attachments_expiry;
create index database_attachments_expiry on public.database_attachments(expires_at)
  where row_id is null and history_table_id is null;
update public.database_attachments a set history_table_id = r.table_id
  from public.database_rows r where r.id = a.row_id;
create function database_history.retain_attachment() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  new.history_table_id := (select table_id from public.database_rows where id = new.row_id);
  return new;
end $$;
create trigger retain_database_attachment before update of row_id on public.database_attachments
  for each row when (new.row_id is not null and old.row_id is null)
  execute function database_history.retain_attachment();

-- Reopen only the exact retired objects in the inverse patch, inside the
-- transaction which immediately binds them again. A failure rolls both back.
create function database_history.reopen_attachments(p_table_id uuid, p_values jsonb) returns void
  language sql security invoker set search_path = '' as $$
  update public.database_attachments a set expires_at = 'infinity'
    from public.database_tables t
    cross join lateral jsonb_array_elements(t.columns) c
    cross join lateral jsonb_array_elements(
      case when c->>'type' = 'attachment' and jsonb_typeof(p_values->(c->>'id')) = 'array'
        then p_values->(c->>'id') else '[]'::jsonb end
    ) f
    where t.id = p_table_id and a.history_table_id = p_table_id and a.row_id is null
      and a.path = f->>'path' and a.metadata = f;
$$;

create function public.change_database_row(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_operation text,
  p_row_id uuid, p_token uuid default null, p_values jsonb default '{}', p_columns jsonb default null,
  p_agent_id text default null, p_undo_of uuid default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  previous public.database_rows;
  updated public.database_rows;
  source public.database_changes;
  current_columns jsonb;
  result jsonb;
  change_id uuid;
begin
  if p_operation in ('lock','release') then
    return database_history.change_database_row(p_database_id,p_table_id,p_user_id,p_operation,
      p_row_id,p_token,p_values,p_columns);
  end if;
  -- Same ordering as ordinary edits. No commit can intervene between
  -- comparison, restoration and the new history entry.
  perform 1 from public.workspace_databases where id = p_database_id for update;
  select columns into current_columns from public.database_tables
    where database_id = p_database_id and id = p_table_id;
  if not found then raise exception 'DATABASE_CHANGED'; end if;
  select * into previous from public.database_rows where id = p_row_id and table_id = p_table_id;

  if p_undo_of is not null then
    select * into source from public.database_changes
      where table_id = p_table_id and id = p_undo_of and row_id = p_row_id and undone_by is null;
    if not found or p_columns is distinct from current_columns or p_token is not null then
      raise exception 'DATABASE_CHANGED';
    end if;
    -- The server has validated the old typed values against p_columns.
    -- Derive the inverse here so the history entry is its only data source.
    select coalesce(jsonb_object_agg(c->>'columnId',c->'before'),'{}') into p_values
      from jsonb_array_elements(source.cells) c;
    case source.operation
      when 'add' then
        p_operation := 'delete';
        -- Undoing creation must not discard a later edit or an extra cell.
        if previous.values is distinct from (
          select coalesce(jsonb_object_agg(c->>'columnId',c->'after'),'{}') from jsonb_array_elements(source.cells) c
        ) then raise exception 'DATABASE_CHANGED'; end if;
      when 'delete' then
        if previous.id is not null then raise exception 'DATABASE_CHANGED'; end if;
        -- Recreate the identity and original ordering before applying the
        -- values, including a possible self-link.
        insert into public.database_rows(id,table_id,created_at) values(p_row_id,p_table_id,source.row_created_at);
        p_operation := 'update';
      when 'update' then
        p_operation := 'update';
        if previous.id is null or exists(
          select from jsonb_array_elements(source.cells) c
          where coalesce(previous.values->(c->>'columnId'),'null') is distinct from c->'after'
        ) then raise exception 'DATABASE_CHANGED'; end if;
    end case;
    perform database_history.reopen_attachments(p_table_id,p_values);
  end if;

  result := database_history.change_database_row(p_database_id,p_table_id,p_user_id,p_operation,
    p_row_id,p_token,p_values,p_columns);
  select * into updated from public.database_rows where id = p_row_id and table_id = p_table_id;
  if previous.values is not distinct from updated.values then return result; end if;
  insert into public.database_changes(table_id,user_id,agent_id,operation,row_id,row_created_at,
    row_label,cells,undo_of)
  values (
    p_table_id,p_user_id,p_agent_id,
    case when previous.id is null then 'add' when updated.id is null then 'delete' else 'update' end,
    p_row_id,coalesce(previous.created_at,updated.created_at),
    (select left(coalesce(updated.values,previous.values)->>(c->>'id'),100)
     from jsonb_array_elements(current_columns) c
     where c->>'type' in ('text','number','email') and
       nullif(coalesce(updated.values,previous.values)->>(c->>'id'),'') is not null limit 1),
    (select coalesce(jsonb_agg(jsonb_build_object(
      'columnId',c->>'id','name',c->>'name','type',c->>'type','targetTableId',c->>'targetTableId',
      'before',previous.values->(c->>'id'),'after',updated.values->(c->>'id')
    )),'[]') from jsonb_array_elements(current_columns) c
      where previous.values->(c->>'id') is distinct from updated.values->(c->>'id')),
    p_undo_of
  ) returning id into change_id;
  return result || jsonb_build_object('changeId',change_id);
end $$;

create function public.replace_database_columns(
  p_database_id uuid, p_table_id uuid, p_revision uuid, p_columns jsonb, p_user_id uuid,
  p_removed_id uuid default null, p_agent_id text default null, p_undo_of uuid default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  previous jsonb;
  source public.database_changes;
  removed text[];
  new_change uuid;
  restore record;
begin
  -- The server validates the merged schema and surviving cell values
  -- against this revision. A stale validation must never be committed.
  select t.columns into previous from public.workspace_databases d
    join public.database_tables t on t.database_id = d.id
    where d.id = p_database_id and t.id = p_table_id and d.revision = p_revision for update of d;
  if not found then raise exception 'DATABASE_CHANGED'; end if;
  if p_undo_of is not null then
    select * into source from public.database_changes
      where id = p_undo_of and table_id = p_table_id and operation = 'columns' and undone_by is null;
    if not found then raise exception 'DATABASE_CHANGED'; end if;
  end if;
  if previous = p_columns then return null; end if;
  if p_undo_of is null then
    removed := array_remove(array[p_removed_id::text],null);
  else
    -- A date and its automatically created time column form one edit.
    removed := array(select c->>'id' from jsonb_array_elements(previous) c
      where not p_columns @> jsonb_build_array(jsonb_build_object('id',c->>'id')));
  end if;
  insert into public.database_changes(table_id,user_id,agent_id,operation,columns_before,columns_after,undo_of)
    values(p_table_id,p_user_id,p_agent_id,'columns',previous,p_columns,p_undo_of)
    returning id into new_change;
  if cardinality(removed) > 0 then
    insert into public.database_removed_cells(change_id,row_id,column_id,value)
      select new_change,r.id,k::uuid,r.values->k from public.database_rows r
        cross join unnest(removed) k where r.table_id = p_table_id and r.values ? k;

    -- Reversing a new column cannot erase later input. Reversing a restore
    -- can remove only values that the restore itself wrote.
    if p_undo_of is not null and exists(
      select from public.database_removed_cells cell where cell.change_id = new_change
        and not exists(select from public.database_removed_cells restored
          where restored.change_id = source.undo_of and restored.row_id = cell.row_id
            and restored.column_id = cell.column_id and restored.value = cell.value)
    ) then raise exception 'DATABASE_CHANGED'; end if;
    -- A restored value may have been deliberately re-entered. Check only
    -- the cells being removed, cancelling explicit inverses as for row undo.
    if p_undo_of is not null and exists(
      select from public.database_changes later
        join public.database_removed_cells cell on cell.change_id = new_change
          and cell.row_id = later.row_id and cell.column_id::text = any(later.affected_columns)
        where later.table_id = p_table_id and later.ordinal > source.ordinal and later.operation = 'update'
        group by later.original_change_id,cell.column_id having count(*) % 2 = 1
    ) then raise exception 'DATABASE_CHANGED'; end if;
  end if;
  perform database_history.replace_database_columns(p_database_id,p_table_id,p_revision,p_columns);
  update public.database_rows set values = values - removed
    where table_id = p_table_id and values ?| removed;
  if p_undo_of is not null then
    for restore in select row_id, jsonb_object_agg(column_id,value) as patch
        from public.database_removed_cells where change_id = p_undo_of group by row_id
    loop
      -- Reuse the normal target checks. Missing rows, links or attachments
      -- fail the entire restoration, including the schema and undo marker.
      perform database_history.reopen_attachments(p_table_id,restore.patch);
      perform database_history.change_database_row(p_database_id,p_table_id,p_user_id,'update',
        restore.row_id,null,restore.patch,p_columns);
    end loop;
  end if;
  return new_change;
end $$;

revoke all on all functions in schema database_history from public, anon, authenticated;
grant execute on all functions in schema database_history to service_role;
revoke all on function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid)
  from public, anon, authenticated;
grant execute on function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid) to service_role;
revoke all on function public.replace_database_columns(uuid,uuid,uuid,jsonb,uuid,uuid,text,uuid)
  from public, anon, authenticated;
grant execute on function public.replace_database_columns(uuid,uuid,uuid,jsonb,uuid,uuid,text,uuid) to service_role;
