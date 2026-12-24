begin;
insert into auth.users(id,email) values
 ('eca10000-0000-4000-8000-000000000001','own-rows-alice@example.test'),
 ('eca10000-0000-4000-8000-000000000002','own-rows-bob@example.test'),
 ('eca10000-0000-4000-8000-000000000003','own-rows-admin@example.test');
insert into public.organizations(id,name,description) values ('own-rows','Times',
  '{"version":"workspace-config-v1","description":"","samlMappingWorkspaceAdmin":"Leads"}');
insert into public.user_roles(user_id,role,organization_id)
 values ('eca10000-0000-4000-8000-000000000003','workspace-admin','own-rows'),
        ('eca10000-0000-4000-8000-000000000001','editor','own-rows'),
        ('eca10000-0000-4000-8000-000000000002','editor','own-rows');
insert into public.chatbots(id,organization_id,name,description,roles,config)
  values ('time-agent','own-rows','Time agent','','[]','{}');

set local role service_role;
do $$
declare
  alice uuid := 'eca10000-0000-4000-8000-000000000001';
  bob uuid := 'eca10000-0000-4000-8000-000000000002';
  manager uuid := 'eca10000-0000-4000-8000-000000000003';
  db uuid := 'eca10000-0000-4000-8000-000000000010';
  times uuid := 'eca10000-0000-4000-8000-000000000020';
  projects uuid := gen_random_uuid();
  task uuid := gen_random_uuid();
  hours uuid := gen_random_uuid();
  link uuid := gen_random_uuid();
  cols jsonb := jsonb_build_array(jsonb_build_object('id',hours,'name','Hours','type','number'));
  refs jsonb := jsonb_build_array(jsonb_build_object('id',link,'name','Time','type','link','targetTableId',times));
  lease uuid;
  deleted uuid;
  op text;
begin
  insert into public.workspace_databases(id,name,organization_id) values(db,'Entries','own-rows');
  insert into public.database_tables(id,database_id,name,columns) values
    (times,db,'Times',cols),(projects,db,'Projects',refs);
  assert not (select own_rows_only from public.database_tables where id=times);
  insert into public.database_rows(table_id) values(times);
  perform public.change_database_row(db,times,alice,'add',task,null,jsonb_build_object(hours,3),cols);
  lease := (public.change_database_row(db,times,bob,'lock',task)->>'lockToken')::uuid;
  update public.database_tables set own_rows_only = true where id=times;
  assert (select owner_id=alice and lock_token is null from public.database_rows where id=task);
  begin
    perform public.renew_database_row_lock(db,times,bob,task,lease);
    raise exception 'old lease exposed private values';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  foreach op in array array['lock','release','update','delete'] loop
    begin
      perform public.change_database_row(db,times,bob,op,task,null,jsonb_build_object(hours,9),cols);
      raise exception 'foreign edit succeeded';
    exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  end loop;
  begin
    perform public.change_database_row(db,projects,bob,'add',gen_random_uuid(),null,jsonb_build_object(link,task),refs);
    raise exception 'foreign link succeeded';
  exception when raise_exception then assert sqlerrm='DATABASE_INVALID_LINK'; end;

  insert into public.automations(user_id,agent_id,name,message,trigger,enabled)
    select who,'time-agent','Changes','Check',jsonb_build_object(
      'type','database','databaseId',db,'tableId',times,'events','["deleted"]'::jsonb),true
    from unnest(array[alice,bob,manager]) who;
  perform public.change_database_row(db,times,manager,'update',task,null,jsonb_build_object(hours,4),cols,
    p_workspace_admin => true);
  assert (select owner_id=alice from public.database_rows where id=task);
  deleted := (public.change_database_row(db,times,manager,'delete',task,p_workspace_admin => true)->>'changeId')::uuid;
  assert (select row_owner_id=alice from public.database_changes where id=deleted);
  assert (select count(*)=2 from public.automation_runs where event->>'changeId'=deleted::text);
  assert not exists(select from public.automation_runs r join public.automations a on a.id=r.automation_id
    where r.event->>'changeId'=deleted::text and a.user_id=bob);
  begin
    perform public.change_database_row(db,times,bob,'undo',task,null,'{}',cols,null,deleted);
    raise exception 'foreign deletion restored';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  perform public.change_database_row(db,times,manager,'undo',task,null,'{}',cols,null,deleted,
    p_workspace_admin => true);
  assert (select owner_id=alice and values->>hours::text='4' from public.database_rows where id=task);
  lease := (public.change_database_row(db,times,alice,'lock',task)->>'lockToken')::uuid;
  perform public.renew_database_row_lock(db,times,alice,task,lease);
  perform public.change_database_row(db,times,alice,'update',task,lease,jsonb_build_object(hours,5),cols);
  perform public.change_database_row(db,times,bob,'add',gen_random_uuid(),null,jsonb_build_object(hours,7),cols,'time-agent');
  assert (select count(*)=3 from public.database_rows where table_id=times);
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eca10000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"own-rows","role":"user"}]}',true);
do $$ begin
  assert (select count(id)=1 and bool_and(values::text like '%: 5}') from public.visible_database_rows where table_id='eca10000-0000-4000-8000-000000000020');
  assert not has_table_privilege('authenticated','public.database_rows','UPDATE');
  assert not has_table_privilege('authenticated','public.database_rows','INSERT');
  assert not has_table_privilege('authenticated','public.database_rows','DELETE');
end $$;
select set_config('request.jwt.claims','{"sub":"eca10000-0000-4000-8000-000000000002","organization_roles":[{"organization_id":"own-rows","role":"editor"},{"organization_id":"elsewhere","role":"workspace-admin"}]}',true);
do $$ begin
  assert (select count(id)=1 and bool_and(owner_id=auth.uid()) from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
  assert not exists(select from public.automation_runs where event->>'tableId'='eca10000-0000-4000-8000-000000000020');
end $$;
select set_config('request.jwt.claims','{"sub":"eca10000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"own-rows","role":"editor"}]}',true);
do $$ begin
  assert (select count(*)=1 from public.automation_runs where event->>'tableId'='eca10000-0000-4000-8000-000000000020');
end $$;
select set_config('request.jwt.claims','{"sub":"eca10000-0000-4000-8000-000000000003","organization_roles":[{"organization_id":"own-rows","role":"workspace-admin"}]}',true);
do $$ begin
  assert (select count(id)=3 from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
  assert (select count(*)=1 from public.automation_runs where event->>'tableId'='eca10000-0000-4000-8000-000000000020');
end $$;
-- Leave request.jwt.claims unchanged while removing the real grant. An
-- expired admin exception must not produce an incomplete XRAG export.
reset role;
update public.user_roles set role='editor'
  where user_id='eca10000-0000-4000-8000-000000000003' and organization_id='own-rows';
set local role authenticated;
do $$ begin
  assert public.authorize('workspace-admin','own-rows'), 'fixture must retain the old signed role';
  assert not exists(select id from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
  assert not exists(select from public.automation_runs where event->>'tableId'='eca10000-0000-4000-8000-000000000020');
  assert public.xrag_database_snapshot('eca10000-0000-4000-8000-000000000010') is null;
end $$;

reset role;
insert into public.user_roles(user_id,role) values ('eca10000-0000-4000-8000-000000000003','admin');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eca10000-0000-4000-8000-000000000003","organization_roles":"admin"}',true);
do $$ begin
  assert (select count(id)=3 from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
  assert (select count(*)=1 from public.automation_runs where event->>'tableId'='eca10000-0000-4000-8000-000000000020');
  assert public.xrag_database_snapshot('eca10000-0000-4000-8000-000000000010') is not null;
end $$;
reset role;
delete from public.user_roles where user_id='eca10000-0000-4000-8000-000000000003' and role='admin';
set local role authenticated;
do $$ begin
  assert public.authorize('admin'), 'fixture must retain the old global claim';
  assert not exists(select id from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
  assert not exists(select from public.automation_runs where event->>'tableId'='eca10000-0000-4000-8000-000000000020');
  assert public.xrag_database_snapshot('eca10000-0000-4000-8000-000000000010') is null;
end $$;

-- A demoted administrator can no longer read the already queued event.
select set_config('request.jwt.claims','{"sub":"eca10000-0000-4000-8000-000000000003","organization_roles":[{"organization_id":"own-rows","role":"editor"}]}',true);
do $$ begin
  assert not exists(select id from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
  assert not exists(select from public.automation_runs where event->>'tableId'='eca10000-0000-4000-8000-000000000020');
end $$;
select set_config('request.jwt.claims','{"sub":"eca10000-0000-4000-8000-000000000001","organization_roles":[]}',true);
do $$ begin
  assert not exists(select id from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
end $$;

-- SSO grants come from signed claims, without a matching user_roles row.
reset role;
insert into auth.users(id,email,raw_app_meta_data,is_sso_user)
  values ('eca10000-0000-4000-8000-000000000004','own-sso@example.test','{"provider":"sso:example"}',true);
insert into auth.identities(user_id,provider_id,provider,identity_data,created_at,updated_at)
  values ('eca10000-0000-4000-8000-000000000004','own-sso','sso:example',
    '{"custom_claims":{"groups":["Leads"]}}',now()-interval '1 hour',now()-interval '1 hour');
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object(
  'sub','eca10000-0000-4000-8000-000000000004','iat',floor(extract(epoch from now()))-10,
  'organization_roles','[{"organization_id":"own-rows","role":"workspace-admin"}]'::jsonb)::text,true);
do $$ begin
  assert (select count(id)=3 from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
  assert not has_schema_privilege('authenticated','database_history','usage');
end $$;
reset role;
update auth.identities set identity_data='{"custom_claims":{"groups":["Other"]}}',updated_at=clock_timestamp()
  where user_id='eca10000-0000-4000-8000-000000000004';
set local role authenticated;
do $$ begin
  assert not exists(select id from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
end $$;
reset role;
update auth.identities set identity_data='{"custom_claims":{"groups":["Leads"]}}',updated_at=clock_timestamp()
  where user_id='eca10000-0000-4000-8000-000000000004';
set local role authenticated;
select set_config('request.jwt.claims',(auth.jwt() || jsonb_build_object(
  'iat',extract(epoch from clock_timestamp())))::text,true);
do $$ begin
  assert (select count(id)=3 from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
end $$;
reset role;
update public.organizations set description='' where id='own-rows';
set local role authenticated;
do $$ begin
  assert not exists(select id from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
  assert public.xrag_database_snapshot('eca10000-0000-4000-8000-000000000010') is null;
end $$;
reset role;
delete from auth.users where id='eca10000-0000-4000-8000-000000000004';
set local role authenticated;
do $$ begin
  assert not exists(select id from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
end $$;
reset role;
update public.database_tables set own_rows_only=false where id='eca10000-0000-4000-8000-000000000020';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eca10000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"own-rows","role":"user"}]}',true);
do $$ begin
  assert (select count(id)=3 from public.database_rows where table_id='eca10000-0000-4000-8000-000000000020');
end $$;
rollback;
