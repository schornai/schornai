alter table public.automations drop constraint automations_trigger_check;
alter table public.automations add constraint automations_trigger_check
  check (trigger->>'type' in ('time', 'storage', 'database'));
create index automations_database_table on public.automations ((trigger->>'tableId'))
  where enabled and trigger->>'type' = 'database';
create index automation_runs_database_activity on public.automation_runs (activity_id)
  where occurrence like 'database:%';
alter table public.database_changes add column from_row_automation boolean not null default false;

-- A saved automation can outlive access to its table. Hide even the event
-- metadata from its owner when the table is no longer visible through RLS.
create policy read_automation_database_events on public.automation_runs
  as restrictive for select to authenticated using (
    event->>'databaseId' is null or exists (
      select from public.database_tables t
      where t.id = (event->>'tableId')::uuid and t.database_id = (event->>'databaseId')::uuid
    )
  );

-- History records real row changes (including undo) once, within the write
-- transaction. Locks, unchanged values and bulk column edits aren't row events.
-- XRAG restores database_rows directly, outside this history feed. Only writes
-- from a row-triggered chat are excluded, so other agent edits still count.
create function database_history.capture_automation_event() returns trigger
  language plpgsql security invoker set search_path = '' as $$
declare
  event_type text := case new.operation
    when 'add' then 'created' when 'update' then 'updated' when 'delete' then 'deleted' end;
begin
  with runs as (
    insert into public.automation_runs(automation_id, revision, occurrence, event)
      select a.id, a.revision, 'database:' || new.id,
        jsonb_build_object('type',event_type,'databaseId',t.database_id,
          'tableId',t.id,'rowId',new.row_id,'changeId',new.id,'changedAt',new.created_at)
      from public.automations a
      join public.database_tables t on t.id = new.table_id
        and a.trigger->>'databaseId' = t.database_id::text
      where a.enabled and a.trigger->>'type' = 'database'
        and a.trigger->>'tableId' = new.table_id::text
        and a.trigger->'events' ? event_type
      returning id
  )
  insert into public.scheduled_jobs(id, kind, payload, run_at, max_attempts)
    select 'automation.run:' || id, 'automation.run', jsonb_build_object('runId',id), now(), 100
    from runs;
  return null;
end $$;
revoke all on function database_history.capture_automation_event() from public, anon, authenticated;
create trigger capture_automation_database_event after insert on public.database_changes
  for each row when (not new.from_row_automation and new.row_id is not null)
  execute function database_history.capture_automation_event();
