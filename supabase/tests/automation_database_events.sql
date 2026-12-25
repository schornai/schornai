begin;
insert into auth.users(id,email)
  values ('abe00000-0000-4000-8000-000000000001','row-automation@example.test');
insert into public.organizations(id,name,description) values
  ('row-automation-test','Agents',''), ('row-automation-data','Records','');
insert into public.user_roles(user_id,role,organization_id)
 values ('abe00000-0000-4000-8000-000000000001','user','row-automation-data');
insert into public.chatbots(id,organization_id,name,description,roles,config)
  values ('row-automation-agent','row-automation-test','Agent','','[]','{}'),
    ('row-automation-replacement','row-automation-test','Replacement','','[]','{}');
set local role service_role;
do $$
declare
  owner_id uuid := 'abe00000-0000-4000-8000-000000000001';
  db uuid := gen_random_uuid();
  films uuid := gen_random_uuid();
  reviews uuid := gen_random_uuid();
  movie uuid := gen_random_uuid();
  title uuid := gen_random_uuid();
  columns_json jsonb := jsonb_build_array(jsonb_build_object('id',title,'type','text','name','Title'));
  definition jsonb := jsonb_build_object('type','database','databaseId',db,'tableId',films,
    'events',jsonb_build_array('created','updated','deleted'));
  all_events uuid := gen_random_uuid();
  updates uuid := gen_random_uuid();
  paused uuid := gen_random_uuid();
  mismatch uuid := gen_random_uuid();
  lease uuid;
  deleted uuid;
  row_chat uuid;
  row_run uuid;
  job_token uuid := gen_random_uuid();
  manual_run uuid;
  other_chat uuid;
begin
  insert into public.workspace_databases(id,name,organization_id) values(db,'History','row-automation-data');
  insert into public.database_tables(id,database_id,name,columns) values
    (films,db,'Films',columns_json), (reviews,db,'Reviews',columns_json);
  insert into public.automations(id,user_id,agent_id,name,message,trigger,enabled) values
    (all_events,owner_id,'row-automation-agent','All','Read',definition,true),
    (updates,owner_id,'row-automation-agent','Updates','Read',jsonb_set(definition,'{events}','["updated"]'),true),
    (paused,owner_id,'row-automation-agent','Paused','Read',definition,false),
    (mismatch,owner_id,'row-automation-agent','Other database','Read',jsonb_set(definition,'{databaseId}',to_jsonb(gen_random_uuid())),true);

  -- Import writes row snapshots, not interactive changes.
  insert into public.database_rows(id,table_id) values(gen_random_uuid(),films);
  perform public.change_database_row(db,reviews,owner_id,'add',gen_random_uuid(),null,'{}',columns_json);
  perform public.change_database_row(db,films,owner_id,'add',movie,null,jsonb_build_object(title,'A'),columns_json);
  lease := (public.change_database_row(db,films,owner_id,'lock',movie)->>'lockToken')::uuid;
  perform public.change_database_row(db,films,owner_id,'release',movie,lease);
  perform public.change_database_row(db,films,owner_id,'update',movie,null,jsonb_build_object(title,'A'),columns_json);
  select id,activity_id into strict row_run,row_chat from public.automation_runs
    where automation_id=all_events and event->>'type'='created';
  update public.scheduled_jobs set state='running', lease_token=job_token, lease_until=now()+interval '1 minute'
    where id='automation.run:'||row_run;
  assert (select count(*)=1 from public.begin_automation_run(row_run,job_token));
  perform public.change_database_row(db,films,owner_id,'update',movie,null,
    jsonb_build_object(title,'Agent edit'),columns_json,'row-automation-agent',null,row_chat);
  assert exists(select from public.database_changes where row_id=movie and from_row_automation
    and agent_id='row-automation-agent'), 'Keep the history of the agent response';
  assert (select count(*)=1 from public.automation_runs where automation_id in (all_events,updates,paused,mismatch)),
    'A response in a row-triggered chat must not start another row automation';

  perform public.change_database_row(db,films,owner_id,'update',movie,null,
    jsonb_build_object(title,'B'),columns_json,'row-automation-agent',null,gen_random_uuid());
  assert (select count(*)=2 from public.automation_runs where automation_id in (all_events,updates)
    and event->>'type'='updated'), 'An ordinary chat with the same agent must trigger both automations';
  deleted := (public.change_database_row(db,films,owner_id,'delete',movie)->>'changeId')::uuid;
  assert exists(select from public.automation_runs r join public.database_changes c on c.id=deleted
    where r.automation_id=all_events and r.occurrence='database:'||deleted
      and r.event=jsonb_build_object('type','deleted','databaseId',db,'tableId',films,
        'rowId',movie,'changeId',deleted,'changedAt',c.created_at)), 'Deletion must never expose old cell values';
  assert (select count(*)=1 from public.automation_runs where automation_id=updates and event->>'type'='updated');
  assert not exists(select from public.automation_runs where automation_id in (paused,mismatch));
  assert (select count(*)=4 from public.automation_runs r join public.scheduled_jobs j
    on j.id='automation.run:'||r.id and j.payload->>'runId'=r.id::text
    where r.automation_id in (all_events,updates) and j.kind='automation.run');

  perform public.change_database_row(db,films,owner_id,'undo',movie,null,'{}',columns_json,null,deleted);
  assert (select count(*)=2 from public.automation_runs where automation_id=all_events and event->>'type'='created');

  -- Explicit manual runs use their own occurrence even on a row automation.
  manual_run := public.enqueue_automation_manual(all_events,owner_id,
    (select revision from public.automations where id=all_events),gen_random_uuid(),
    '{"type":"manual","path":"","accessLevel":"editor"}');
  job_token := gen_random_uuid();
  update public.scheduled_jobs set state='running', lease_token=job_token, lease_until=now()+interval '1 minute'
    where id='automation.run:'||manual_run;
  select activity_id into strict other_chat from public.begin_automation_run(manual_run,job_token);
  perform public.change_database_row(db,films,owner_id,'update',movie,null,
    jsonb_build_object(title,'Manual run'),columns_json,'row-automation-agent',null,other_chat);
  assert (select count(*)=4 from public.automation_runs where automation_id in (all_events,updates)
    and event->>'type'='updated'), 'Non-row automation chats can trigger row automations';

  -- The original chat can still be active while the owner changes or
  -- removes the saved definition. A second automation watches all updates.
  update public.automations set agent_id='row-automation-replacement', revision=gen_random_uuid()
    where id=all_events;
  perform public.change_database_row(db,films,owner_id,'update',movie,null,
    jsonb_build_object(title,'After edit'),columns_json,'row-automation-agent',null,row_chat);
  assert (select count(*)=2 from public.automation_runs where automation_id=updates),
    'Changing agents must preserve suppression in the original chat';
  assert not has_table_privilege('authenticated','database_history.row_automation_chats','SELECT');
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"abe00000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"row-automation-test","role":"editor"},{"organization_id":"row-automation-data","role":"user"}]}',true);
do $$ begin
  assert (select count(*)=8 from public.automation_runs);
end $$;
select set_config('request.jwt.claims','{"sub":"abe00000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"row-automation-test","role":"editor"}]}',true);
do $$ begin
  assert (select count(*)=4 from public.automations);
  assert (select count(*)=1 and bool_and(event->>'type'='manual') from public.automation_runs),
    'Losing access must hide row event metadata but preserve unrelated manual runs';
end $$;
reset role;
set local role service_role;
do $$
declare
  started public.automation_runs;
  t public.database_tables;
  actor uuid := 'abe00000-0000-4000-8000-000000000001';
  row_id uuid;
  watched uuid;
begin
  select r.* into strict started from public.automation_runs r join public.automations a on a.id=r.automation_id
    where a.user_id=actor and a.agent_id='row-automation-replacement' and r.state='started'
      and r.occurrence like 'database:%';
  select * into strict t from public.database_tables where id=(started.event->>'tableId')::uuid;
  row_id := (started.event->>'rowId')::uuid;
  select id into strict watched from public.automations where user_id=actor and name='Updates';
  delete from public.automations where id=started.automation_id;
  assert not exists(select from public.automation_runs where id=started.id);
  perform public.change_database_row(t.database_id,t.id,actor,'update',row_id,null,
    jsonb_build_object(t.columns->0->>'id','After deletion'),t.columns,'row-automation-agent',null,started.activity_id);
  assert (select count(*)=2 from public.automation_runs where automation_id=watched),
    'Deleting a definition must preserve suppression in the original chat';
  perform public.change_database_row(t.database_id,t.id,actor,'update',row_id,null,
    jsonb_build_object(t.columns->0->>'id','Different agent'),t.columns,'row-automation-replacement',null,started.activity_id);
  assert (select count(*)=3 from public.automation_runs where automation_id=watched),
    'Only the actual originating agent is suppressed';
end $$;
rollback;
