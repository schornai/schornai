-- A chat can outlive its automation. Remember its origin when the scheduler
-- starts the run, while begin_automation_run holds the approved revision
-- for share. Editing or deleting the definition cannot change that origin.
create table database_history.row_automation_chats (
  activity_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_id text not null references public.chatbots(id) on delete cascade
);
create index row_automation_chats_user on database_history.row_automation_chats(user_id);
create index row_automation_chats_agent on database_history.row_automation_chats(agent_id);
alter table database_history.row_automation_chats enable row level security;
revoke all on database_history.row_automation_chats from public, anon, authenticated, service_role;
grant select, insert on database_history.row_automation_chats to service_role;

create function database_history.record_row_automation_chat() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  insert into database_history.row_automation_chats(activity_id, user_id, agent_id)
    select new.activity_id, a.user_id, a.agent_id from public.automations a
    where a.id = new.automation_id and a.revision = new.revision;
  if not found then raise exception 'AUTOMATION_CHANGED'; end if;
  return null;
end $$;
revoke all on function database_history.record_row_automation_chat() from public, anon, authenticated;
create trigger record_row_automation_chat after update of state on public.automation_runs
  for each row when (new.state = 'started' and old.state = 'pending' and new.occurrence like 'database:%')
  execute function database_history.record_row_automation_chat();

-- Backfill runs that crossed the start fence. If the approved revision
-- is gone, accept only an unambiguous chat belonging to the owner.
with runs as (
  select r.activity_id, a.user_id, case when a.revision = r.revision then a.agent_id end as approved_agent,
    count(*) over (partition by r.activity_id) as origins
  from public.automation_runs r join public.automations a on a.id = r.automation_id
  where r.occurrence like 'database:%' and r.started_at is not null
), chats as (
  select substring(d.document_name from '^activity_chat___([^_]+)_') as activity_id, u.user_id, b.id as agent_id
  from public.realtime_documents d
  join public.realtime_document_access u on u.document_id = d.id
  join public.chatbots b on b.id = substring(d.document_name from '^activity_chat___[^_]+_(.+)$')
  where d.deleted_at is null
)
insert into database_history.row_automation_chats(activity_id, user_id, agent_id)
  select r.activity_id, r.user_id, coalesce(r.approved_agent, min(c.agent_id))
  from runs r left join chats c
    on r.approved_agent is null and c.activity_id = r.activity_id::text and c.user_id = r.user_id
  where r.origins = 1
  group by r.activity_id, r.user_id, r.approved_agent
  having r.approved_agent is not null or count(distinct c.agent_id) = 1;

-- Preserve the existing mutation, undo and lease checks. Only the lookup
-- of the originating chat changes. No chat ID enters the public history.
create or replace function database_history.change_owned_row(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_operation text,
  p_row_id uuid, p_token uuid default null, p_values jsonb default '{}', p_columns jsonb default null,
  p_agent_id text default null, p_undo_of uuid default null, p_activity_id uuid default null,
  p_workspace_admin boolean default false
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  previous public.database_rows;
  updated public.database_rows;
  source public.database_changes;
  current_columns jsonb;
  restricted boolean;
  result jsonb;
  change_id uuid;
begin
  -- Same ordering as ordinary edits. No commit can intervene between
  -- comparison, restoration and the new history entry.
  perform 1 from public.workspace_databases where id = p_database_id for update;
  select columns,own_rows_only into current_columns,restricted from public.database_tables
    where database_id = p_database_id and id = p_table_id;
  if not found or p_user_id is null then raise exception 'DATABASE_CHANGED'; end if;
  select * into previous from public.database_rows where id = p_row_id and table_id = p_table_id;

  if restricted and p_workspace_admin is not true and previous.id is not null
    and previous.owner_id is distinct from p_user_id then
    raise exception 'DATABASE_CHANGED';
  end if;
  if p_operation in ('lock','release') then
    return database_history.change_database_row(p_database_id,p_table_id,p_user_id,p_operation,
      p_row_id,p_token,p_values,p_columns);
  end if;

  if p_undo_of is not null then
    select * into source from public.database_changes
      where table_id = p_table_id and id = p_undo_of and row_id = p_row_id and undone_by is null;
    if not found or (restricted and p_workspace_admin is not true
        and source.row_owner_id is distinct from p_user_id)
      or p_columns is distinct from current_columns or p_token is not null then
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
        insert into public.database_rows(id,table_id,created_at,xrag_origin_id,owner_id)
          values(p_row_id,p_table_id,source.row_created_at,source.row_xrag_origin_id,source.row_owner_id);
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

  -- The underlying implementation already validates target existence and
  -- table membership. Use the same error for an inaccessible link target.
  if p_workspace_admin is not true and p_operation in ('add','update') and exists (
    select from jsonb_array_elements(current_columns) c
    join public.database_tables t on t.id = (c->>'targetTableId')::uuid
    join public.database_rows r on r.table_id = t.id and r.id::text = p_values->>(c->>'id')
    where c->>'type' = 'link' and t.own_rows_only and r.owner_id is distinct from p_user_id
  ) then raise exception 'DATABASE_INVALID_LINK'; end if;

  result := database_history.change_database_row(p_database_id,p_table_id,p_user_id,p_operation,
    p_row_id,p_token,p_values,p_columns);
  if previous.id is null then
    -- Undo of a deletion belongs to the original owner, even when performed
    -- by an administrator. A missing original owner stays unassigned.
    update public.database_rows set owner_id = case when p_undo_of is null
        then p_user_id else source.row_owner_id end,
      owner_name = (select nullif(trim(concat_ws(' ', first_name, last_name)), '')
        from public.user_profiles where id = case when p_undo_of is null
          then p_user_id else source.row_owner_id end)
    where table_id = p_table_id and id = p_row_id;
  end if;
  select * into updated from public.database_rows where id = p_row_id and table_id = p_table_id;
  if previous.values is not distinct from updated.values then return result; end if;
  insert into public.database_changes(table_id,user_id,agent_id,operation,row_id,row_created_at,row_xrag_origin_id,row_owner_id,
    row_label,cells,undo_of,from_row_automation)
  values (
    p_table_id,p_user_id,p_agent_id,
    case when previous.id is null then 'add' when updated.id is null then 'delete' else 'update' end,
    p_row_id,coalesce(previous.created_at,updated.created_at),
    case when updated.id is null then previous.xrag_origin_id end,
    coalesce(previous.owner_id,updated.owner_id),
    (select left(coalesce(updated.values,previous.values)->>(c->>'id'),100)
     from jsonb_array_elements(current_columns) c
     where c->>'type' in ('text','number','email') and
       nullif(coalesce(updated.values,previous.values)->>(c->>'id'),'') is not null limit 1),
    (select coalesce(jsonb_agg(jsonb_build_object(
      'columnId',c->>'id','name',c->>'name','type',c->>'type','targetTableId',c->>'targetTableId',
      'before',previous.values->(c->>'id'),'after',updated.values->(c->>'id')
    )),'[]') from jsonb_array_elements(current_columns) c
      where previous.values->(c->>'id') is distinct from updated.values->(c->>'id')),
    p_undo_of,
    -- Preserve the origin flag without storing chat IDs in table history.
    -- Browser and external MCP writes have no native agent session.
    case when p_agent_id is null or p_activity_id is null then false else exists (
      select from database_history.row_automation_chats c
      where c.activity_id = p_activity_id and c.user_id = p_user_id and c.agent_id = p_agent_id
    ) end
  ) returning id into change_id;
  return result || jsonb_build_object('changeId',change_id);
end $$;
