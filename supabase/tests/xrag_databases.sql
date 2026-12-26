begin;
insert into public.organizations(id,name,description) values
  ('db-import','Import',''), ('db-other','Other','');
insert into auth.users(id) values ('cafa0000-0000-4000-8000-000000000001');
insert into public.user_roles(user_id,role,organization_id)
  values ('cafa0000-0000-4000-8000-000000000001','workspace-admin','db-import');
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';

do $$
declare
  owner_id uuid := 'cafa0000-0000-4000-8000-000000000001';
  db uuid := 'cafa0000-0000-4000-8000-000000000002';
  photos uuid := 'cafa0000-0000-4000-8000-000000000003';
  photo uuid := 'cafa0000-0000-4000-8000-000000000004';
  places uuid := gen_random_uuid();
  place uuid := gen_random_uuid();
  notes uuid := gen_random_uuid();
  rules jsonb := '{"userRead":{"mode":"none"},"editorRead":{"mode":"filter",
    "filters":[{"columnId":"$owner","operator":"isCurrentUser"}]},"editorWrite":{"mode":"own"}}';
  attachment uuid := gen_random_uuid();
  link uuid := gen_random_uuid();
  object_path text := concat_ws('/',db,photos,attachment,gen_random_uuid());
  file jsonb := jsonb_build_object('path',object_path,'name','doc.pdf','type','application/pdf','size',10);
  photo_columns jsonb := jsonb_build_array(
    jsonb_build_object('id','cafa0000-0000-4000-8000-000000000020','type','date','name','Date'),
    jsonb_build_object('id',attachment,'type','attachment','name','File'),
    jsonb_build_object('id',link,'type','link','name','Place','targetTableId',places));
  tables jsonb := jsonb_build_array(
    jsonb_build_object('id',photos,'originId','cafa0000-0000-4000-8000-000000000010','name','Photos',
      'views','[{"id":"cafa0000-0000-4000-8000-000000000021","kind":"calendar","name":"Calendar",
        "dateColumnId":"cafa0000-0000-4000-8000-000000000020"}]'::jsonb,
      'columns',photo_columns,'rows',jsonb_build_array(jsonb_build_object(
        'id',photo,'originId','cafa0000-0000-4000-8000-000000000011',
        'values',jsonb_build_object(attachment,jsonb_build_array(file),link,place)))),
    jsonb_build_object('id',places,'originId',places,'name','Places','ownRowsOnly',true,'editorsReadOnly',true,'columns','[]'::jsonb,
      'rows',jsonb_build_array(jsonb_build_object('id',place,'originId',place,'values','{}'::jsonb,
        'owner',jsonb_build_object('userId',owner_id,'name','Forged owner'),'owner_id',owner_id,'owner_name','Forged owner'))),
    jsonb_build_object('id',notes,'originId',notes,'name','Notes','rowAccess',rules,
      'columns','[]'::jsonb,'rows','[]'::jsonb));
  entry jsonb := jsonb_build_object('kind','database','localId',db,'originId','trip','name','Trip',
    'config',jsonb_build_object('tables',tables,'color','{"type":"color-oklch-hue","oklchHue":20}'::jsonb));
  agent jsonb := jsonb_build_object('kind','agent','localId','db-import-agent','originId','db-agent','name','Agent',
    'databaseOrigins',jsonb_build_object(db,'trip'),
    'config',jsonb_build_object('roles',jsonb_build_array(jsonb_build_object('databaseMounts',
      jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'databaseId',db,'tableId',photos,'permission','confirm-write'))))));
  auto_id uuid := gen_random_uuid();
  automation jsonb := jsonb_build_object('kind','automation','localId',auto_id,'originId','trip-notify','name','Notify',
    'databaseOrigins',jsonb_build_object(db,'trip'),
    'config',jsonb_build_object('userId',owner_id,'agentId','db-import-agent','message','Notify','enabled',true,
      'trigger',jsonb_build_object('type','database','databaseId',db,'tableId',photos,'events','["created","updated","deleted"]'::jsonb)));
  job uuid := gen_random_uuid();
  lease uuid := gen_random_uuid();
  plan jsonb := jsonb_build_object('claims','[{"role":"workspace-admin","organization_id":"db-import"}]'::jsonb,
    'entries',jsonb_build_array(automation,agent,entry),'files','[]'::jsonb,
    'artifacts','[]'::jsonb,'processing','[]'::jsonb,'target',jsonb_build_object('workspaceId','db-import'));
  result jsonb;
  revision text;
  token uuid;
  invalid jsonb;
begin
  assert public.xrag_resource_revision('database',db::text,'db-import') is null;
  perform public.begin_xrag_import(job,lease,owner_id,plan);
  insert into public.database_attachments(path,metadata,pending_import_id)
    values (object_path,file,job);
  assert (select expires_at > now() + interval '2 hours'
    from public.database_attachments where path = object_path), 'A long import must keep its drafts';
  update public.xrag_import_transactions set state = 'applying' where id = job;
  begin
    perform public.commit_xrag_import(job,lease);
    raise exception 'Missing object accepted';
  exception when raise_exception then assert sqlerrm = 'DATABASE_ATTACHMENT_INVALID'; end;
  insert into storage.objects(bucket_id,name,metadata) values ('database_attachments',object_path,'{"size":12}');
  begin
    perform public.commit_xrag_import(job,lease);
    raise exception 'Unexpected attachment size accepted';
  exception when raise_exception then assert sqlerrm = 'DATABASE_ATTACHMENT_INVALID'; end;
  update storage.objects set metadata = '{"size":10}' where name = object_path and bucket_id = 'database_attachments';
  update public.database_attachments set user_id = owner_id where path = object_path;
  begin
    perform public.commit_xrag_import(job,lease);
    raise exception 'User draft consumed';
  exception when raise_exception then assert sqlerrm = 'DATABASE_ATTACHMENT_INVALID'; end;
  update public.database_attachments set user_id = null where path = object_path;
  invalid := jsonb_set(entry,'{config,tables,0,views}','{}'::jsonb);
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(invalid));
    raise exception 'Invalid view list accepted';
  exception when raise_exception then assert sqlerrm = 'XRAG_INVALID_RESOURCE'; end;
  invalid := jsonb_set(entry,'{config,tables,1,editorsReadOnly}','"false"'::jsonb);
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(invalid));
    raise exception 'Malformed write protection accepted';
  exception when raise_exception then assert sqlerrm = 'XRAG_INVALID_RESOURCE'; end;
  invalid := jsonb_set(entry,'{config,tables,2,rowAccess}','null'::jsonb);
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(invalid));
    raise exception 'Invalid access rules accepted';
  exception when raise_exception then assert sqlerrm = 'XRAG_INVALID_RESOURCE'; end;
  invalid := jsonb_set(entry,array['config','tables','0','rows','0','values',link::text],to_jsonb(gen_random_uuid()));
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(invalid));
    raise exception 'Dangling link accepted';
  exception when raise_exception then assert sqlerrm = 'DATABASE_INVALID_LINK'; end;
  invalid := jsonb_set(agent,'{config,roles,0,databaseMounts,0,tableId}',to_jsonb(gen_random_uuid()));
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(invalid,entry));
    raise exception 'Unknown agent table accepted';
  exception when raise_exception then assert sqlerrm = 'XRAG_REFERENCE_UNAVAILABLE'; end;
  invalid := jsonb_set(automation,'{config,trigger,tableId}',to_jsonb(gen_random_uuid()));
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(invalid,agent,entry));
    raise exception 'Unknown automation table accepted';
  exception when raise_exception then assert sqlerrm = 'XRAG_REFERENCE_UNAVAILABLE'; end;
  assert not exists (select from public.workspace_databases where id = db);
  assert not exists (select from public.chatbots where id = 'db-import-agent');
  assert not exists (select from public.xrag_resource_origins where workspace_id = 'db-import');
  assert (select row_id is null and history_table_id is null from public.database_attachments where path = object_path);

  result := public.commit_xrag_import(job,lease);
  assert jsonb_array_length(result->'imported') = 3 and result = public.commit_xrag_import(job,lease);
  assert (select t.plan->'entries' = '[]'::jsonb from public.xrag_import_transactions t where t.id = job);
  assert (select row_id = photo and history_table_id = photos and pending_import_id is null
    from public.database_attachments where path = object_path);
  assert (select values->>link::text = place::text from public.database_rows where id = photo);
  assert (select not own_rows_only from public.database_tables where id = photos), 'Legacy tables stay shared';
  assert (select not editors_read_only from public.database_tables where id = photos);
  assert (select own_rows_only and editors_read_only from public.database_tables where id = places);
  assert (select row_access = rules from public.database_tables where id = notes);
  assert (select r.owner_id is null and r.owner_name is null from public.database_rows r where r.id = place),
    'Imported row owners must never be assigned to local accounts';
  assert (select config#>>'{roles,0,databaseMounts,0,permission}' = 'confirm-write'
            from public.chatbots where id = 'db-import-agent');
  assert (select trigger = automation#>'{config,trigger}' and storage_bucket is null
            from public.automations where id = auto_id);
  -- The local UUID still exists after an identity rename. A delayed agent
  -- or automation must not silently reconnect via the old identifier.
  update public.xrag_resource_origins set origin_id = 'renamed-trip'
    where kind = 'database' and local_id = db::text;
  invalid := agent || jsonb_build_object('localId','late-agent','originId','late-agent');
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(invalid));
    raise exception 'Agent connected to a renamed database';
  exception when raise_exception then assert sqlerrm = 'XRAG_REFERENCE_UNAVAILABLE'; end;
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(
      automation || jsonb_build_object('localId',gen_random_uuid(),'originId','late-automation')));
    raise exception 'Automation connected to a renamed database';
  exception when raise_exception then assert sqlerrm = 'XRAG_REFERENCE_UNAVAILABLE'; end;
  update public.xrag_resource_origins set origin_id = 'trip'
    where kind = 'database' and local_id = db::text;
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(invalid - 'databaseOrigins'));
    raise exception 'Missing identity accepted';
  exception when raise_exception then assert sqlerrm = 'XRAG_REFERENCE_UNAVAILABLE'; end;
  begin
    perform public.xrag_resource_revision('database',db::text,'db-other');
    raise exception 'Cross-workspace preview accepted';
  exception when raise_exception then assert sqlerrm = 'XRAG_WORKSPACE_MISMATCH'; end;
  begin
    perform public.import_xrag_resources('db-other',jsonb_build_array(entry));
    raise exception 'Cross-workspace replacement accepted';
  exception when raise_exception then assert sqlerrm = 'XRAG_WORKSPACE_MISMATCH'; end;
  begin
    perform public.import_xrag_resources('db-other',jsonb_build_array(
      jsonb_set(agent,'{localId}','"db-other-agent"') #- '{config,roles,0,databaseMounts,0,tableId}'));
    raise exception 'Cross-workspace database grant accepted';
  exception when raise_exception then assert sqlerrm = 'XRAG_REFERENCE_UNAVAILABLE'; end;

  -- Pending user edits must survive stale or conflicting confirmations.
  revision := public.xrag_resource_revision('database',db::text,'db-import');
  assert length(revision) = 32;
  entry := jsonb_set(entry,'{config,tables,0,rows}','[]') || jsonb_build_object('expectedRevision',revision);
  token := (public.change_database_row(db,photos,owner_id,'lock',photo)->>'lockToken')::uuid;
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(entry));
    raise exception 'Stale preview accepted';
  exception when raise_exception then assert sqlerrm = 'XRAG_IMPORT_CONFLICT'; end;
  entry := entry || jsonb_build_object('expectedRevision',public.xrag_resource_revision('database',db::text,'db-import'));
  begin
    perform public.import_xrag_resources('db-import',jsonb_build_array(entry));
    raise exception 'Active lease ignored';
  exception when raise_exception then assert sqlerrm = 'DATABASE_ROW_LOCKED'; end;
  assert (select lock_token = token from public.database_rows where id = photo);
  assert not exists (select from public.automation_runs where automation_id = auto_id);
end $$;

do $$
declare
  job uuid := gen_random_uuid();
  lease uuid := gen_random_uuid();
  owner_id uuid := 'cafa0000-0000-4000-8000-000000000001';
  object_path text := gen_random_uuid()::text;
  file jsonb := jsonb_build_object('path',object_path);
begin
  perform public.begin_xrag_import(job,lease,owner_id,'{"files":[],"processing":[],"entries":[]}');
  begin
    insert into public.database_attachments(path,metadata,pending_import_id,user_id)
      values (object_path,file,job,owner_id);
    raise exception 'An ordinary draft cannot claim an import reservation';
  exception when raise_exception then assert sqlerrm = 'XRAG_IMPORT_LEASE_LOST'; end;
  insert into public.database_attachments(path,metadata,pending_import_id)
    values (object_path,file,job);
  update public.xrag_import_transactions set expires_at = now() - interval '1 minute' where id = job;
  begin
    insert into public.database_attachments(path,metadata,pending_import_id)
      values ('late','{"path":"late"}',job);
    raise exception 'Expired import accepted a draft';
  exception when raise_exception then assert sqlerrm = 'XRAG_IMPORT_LEASE_LOST'; end;
  update public.xrag_import_transactions set state = 'rolling_back' where id = job;
  perform public.finish_xrag_import_rollback(job,lease);
  assert (select row_id is null and history_table_id is null and pending_import_id is null
    and expires_at < now() from public.database_attachments where path = object_path),
    'Rollback must leave the abandoned draft available for cleanup';
  begin
    insert into public.database_attachments(path,metadata,pending_import_id)
      values ('late','{"path":"late"}',job);
    raise exception 'Completed import accepted a draft';
  exception when raise_exception then assert sqlerrm = 'XRAG_IMPORT_LEASE_LOST'; end;
  insert into public.database_attachments(path,metadata,user_id)
    values ('ordinary','{"path":"ordinary"}',owner_id);
  assert (select expires_at = now() + interval '1 hour' from public.database_attachments where path = 'ordinary');
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"cafa0000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"db-import","role":"editor"},{"organization_id":"db-other","role":"workspace-admin"}]}';
do $$ begin
  assert public.xrag_database_snapshot('cafa0000-0000-4000-8000-000000000002') is null;
  assert not exists (
    select from public.database_rows r join public.database_tables t on t.id = r.table_id
      where t.database_id = 'cafa0000-0000-4000-8000-000000000002' and t.name = 'Places'
  ), 'A matching user UUID grants no access to imported private rows';
  assert not has_function_privilege('anon','public.xrag_database_snapshot(uuid)','execute');
  assert not has_schema_privilege('authenticated','xrag_import','usage');
end $$;
set local request.jwt.claims = '{"sub":"cafa0000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"db-import","role":"workspace-admin"}]}';
do $$
declare
  package uuid := gen_random_uuid();
  db uuid := 'cafa0000-0000-4000-8000-000000000002';
  snapshot jsonb := public.xrag_database_snapshot(db);
begin
  insert into public.xrag_packages(id,owner_id,name) values (package,auth.uid(),'My database');
  insert into public.xrag_package_items(package_id,kind,resource_id,name) values (package,'database',db,'Trip');
  assert snapshot->>'workspaceId' = 'db-import' and not (snapshot ? 'icon');
  assert snapshot#>>'{color,oklchHue}' = '20';
  assert snapshot#>>'{tables,0,originId}' = 'cafa0000-0000-4000-8000-000000000010';
  assert snapshot#>>'{tables,0,views,0,dateColumnId}' = 'cafa0000-0000-4000-8000-000000000020';
  assert snapshot#>'{tables,1,views}' = '[]'::jsonb;
  assert snapshot#>>'{tables,0,rows,0,originId}' = 'cafa0000-0000-4000-8000-000000000011';
  assert snapshot#>>'{tables,0,rows,0,id}' = 'cafa0000-0000-4000-8000-000000000004';
  assert snapshot#>>'{tables,1,name}' = 'Places';
  assert snapshot#>'{tables,0,ownRowsOnly}' = 'false'::jsonb;
  assert snapshot#>'{tables,1,ownRowsOnly}' = 'true'::jsonb;
  assert snapshot#>'{tables,0,editorsReadOnly}' = 'false'::jsonb;
  assert snapshot#>'{tables,1,editorsReadOnly}' = 'true'::jsonb;
  assert snapshot#>>'{tables,2,rowAccess,userRead,mode}' = 'none';
  assert snapshot#>>'{tables,2,rowAccess,editorRead,filters,0,operator}' = 'isCurrentUser';
  assert snapshot#>>'{tables,2,rowAccess,editorWrite,mode}' = 'own';
  assert jsonb_array_length(snapshot#>'{tables,1,rows}') = 1;
  assert not ((snapshot#>'{tables,1,rows,0}') ?| array['owner','owner_id','owner_name']);
  assert snapshot::text not like '%lock%' and snapshot::text not like '%cafa0000-0000-4000-8000-000000000001%';
end $$;

set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
do $$
declare
  db uuid := 'cafa0000-0000-4000-8000-000000000002';
  photos uuid := 'cafa0000-0000-4000-8000-000000000003';
  photo uuid := 'cafa0000-0000-4000-8000-000000000004';
  owner_id uuid := 'cafa0000-0000-4000-8000-000000000001';
  job uuid := gen_random_uuid();
  lease uuid := gen_random_uuid();
  entry jsonb;
  plan jsonb;
  object_path text := (select path from public.database_attachments where row_id = photo);
  deleted uuid;
begin
  perform public.change_database_row(db,photos,owner_id,'release',photo,
    (select lock_token from public.database_rows where id = photo));
  deleted := (public.change_database_row(db,photos,owner_id,'delete',photo)->>'changeId')::uuid;
  -- Restoring this shared photo also recreates its link into the private
  -- Places table. An editor cannot restore the link to an unowned row.
  begin
    perform public.change_database_row(db,photos,owner_id,'undo',photo,null,'{}',
      (select columns from public.database_tables where id = photos),null,deleted);
    raise exception 'An editor restored a private link';
  exception when raise_exception then assert sqlerrm = 'DATABASE_INVALID_LINK'; end;
  assert not exists (select from public.database_rows where id = photo);
  perform public.change_database_row(db,photos,owner_id,'undo',photo,null,'{}',
    (select columns from public.database_tables where id = photos),null,deleted,p_workspace_admin => true);
  assert (select xrag_origin_id = 'cafa0000-0000-4000-8000-000000000011'
            from public.database_rows where id = photo);
  assert (select count(*) = 2 from public.database_changes where table_id = photos);
  assert (select count(*) = 2 from public.automation_runs where event->>'tableId' = photos::text);
  entry := jsonb_build_object('kind','database','localId',db,'originId','trip','name','Replaced',
    'config',jsonb_build_object('tables',jsonb_build_array(jsonb_build_object('id',photos,'originId',photos,
      'name','Photos','columns','[]'::jsonb,'rows','[]'::jsonb))),
    'expectedRevision',public.xrag_resource_revision('database',db::text,'db-import'));
  plan := jsonb_build_object('entries',jsonb_build_array(entry),'files','[]'::jsonb,'artifacts','[]'::jsonb,
    'processing','[]'::jsonb,'target',jsonb_build_object('workspaceId','db-import'));
  perform public.begin_xrag_import(job,lease,owner_id,plan);
  update public.xrag_import_transactions set state = 'rolling_back' where id = job;
  perform public.finish_xrag_import_rollback(job,lease);
  assert (select t.plan->'entries' = '[]'::jsonb from public.xrag_import_transactions t where t.id = job);
  assert (select row_id = photo from public.database_attachments where path = object_path);
  perform public.import_xrag_resources('db-import',jsonb_build_array(entry));
  assert (select name = 'Replaced' from public.workspace_databases where id = db);
  assert (select count(*) = 1 from public.database_tables where database_id = db);
  assert not exists (select from public.database_rows where table_id = photos);
  assert not exists (select from public.database_changes where table_id = photos);
  assert (select row_id is null and history_table_id is null and expires_at < now()
            from public.database_attachments where path = object_path);
  assert (select count(*) = 2 from public.automation_runs where event->>'tableId' = photos::text);
end $$;
rollback;
