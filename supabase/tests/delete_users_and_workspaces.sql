begin;
insert into auth.users(id,email) values
  ('babb0000-0000-4000-8000-000000000001','delete@example.test'),
  ('babb0000-0000-4000-8000-000000000002','retain@example.test');
insert into public.organizations(id,name,description) values
  ('delete-w','Delete',''), ('delete-w2','Retain','');
insert into public.user_roles(user_id,role,organization_id) values
  ('babb0000-0000-4000-8000-000000000002','workspace-admin','delete-w'),
  ('babb0000-0000-4000-8000-000000000001','user','delete-w2');
insert into public.chatbots(id,organization_id,name,description,roles,config) values
  ('agent-delete','delete-w','Agent','','[]','{}'), ('agent-keep','delete-w2','Other','','[]','{}');
insert into public.databases(id,name,description,organization_id,config,user_id) values
  ('repo-delete','Repo','','delete-w','{}',null),
  ('repo-keep','Other','','delete-w2','{}','babb0000-0000-4000-8000-000000000001');
insert into public.transcribers(id,organization_id) values ('trans-delete','delete-w');
insert into public.repository_file_versions(repository_id,path,size) values ('repo-delete','old',20);
insert into public.workspace_databases(id,name,organization_id) values
  ('babb0000-0000-4000-8000-000000000012','Delete','delete-w'),
  ('babb0000-0000-4000-8000-000000000013','Retain','delete-w2');
insert into public.database_tables(id,database_id,name,columns) values
  ('babb0000-0000-4000-8000-000000000014','babb0000-0000-4000-8000-000000000012','Tasks','[]'),
  ('babb0000-0000-4000-8000-000000000015','babb0000-0000-4000-8000-000000000013','Other','[]');
insert into public.database_rows(table_id,lock_user_id,lock_token,lock_name) values
  ('babb0000-0000-4000-8000-000000000014',null,null,null),
  ('babb0000-0000-4000-8000-000000000015','babb0000-0000-4000-8000-000000000001',gen_random_uuid(),'Editor');
insert into public.automations(user_id,agent_id,name,message,trigger) values
  ('babb0000-0000-4000-8000-000000000002','agent-delete','Remove','Test','{"type":"time"}'),
  ('babb0000-0000-4000-8000-000000000002','agent-keep','Monitor','Test','{"type":"database","databaseId":"babb0000-0000-4000-8000-000000000012"}'),
  ('babb0000-0000-4000-8000-000000000002','agent-keep','Preserve','Test','{"type":"time"}');
insert into storage.objects(bucket_id,name) values
  ('database_files','delete-w/repo-delete/folder/doc.txt'),
  ('database_files','delete-w2/repo-keep/shared.txt'),
  ('repository-uploads','delete-w/repo-delete/upload/doc.txt');
insert into storage.objects(bucket_id,name,owner,owner_id) values
  ('user_avatars','babb0000-0000-4000-8000-000000000001/avatar.png',
    'babb0000-0000-4000-8000-000000000001','babb0000-0000-4000-8000-000000000001'),
  ('database_files','delete-w2/repo-keep/owned.txt',
    'babb0000-0000-4000-8000-000000000001','babb0000-0000-4000-8000-000000000001');
insert into public.database_attachments(path,metadata,user_id)
  values ('babb0000-0000-4000-8000-000000000012/table/column/file',
    '{"path":"babb0000-0000-4000-8000-000000000012/table/column/file"}',
    'babb0000-0000-4000-8000-000000000002');
insert into public.chats(id,chatbot_id,label) values ('legacy-chat','agent-delete','old');
insert into public.transcriptions(id,transcriber_id,user_id)
  values ('legacy-trans','trans-delete','babb0000-0000-4000-8000-000000000002');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"babb0000-0000-4000-8000-000000000002","role":"authenticated","organization_roles":"admin"}',true);
do $$
begin
  assert not has_function_privilege('authenticated','public.list_storage_cleanup_batch(text,text)','execute');
  assert not has_schema_privilege('anon','resource_deletion','usage');
  delete from public.organizations where id = 'delete-w';
  assert not found, 'a stale JWT could bypass server authorization';
end $$;

reset role;
set local role service_role;
do $$
declare
  alice uuid := 'babb0000-0000-4000-8000-000000000001';
  bob uuid := 'babb0000-0000-4000-8000-000000000002';
  chat text := 'activity_chat___babb0000-0000-4000-8000-000000000021_agent-delete';
  draft text := replace(chat,'activity_chat___','activity_chat_currentMessage___');
  transcript text := 'activity_transcription__babb0000-0000-4000-8000-000000000022_trans-delete';
  shared text := 'activity_chat___babb0000-0000-4000-8000-000000000023_agent-keep';
  personal text := 'activity_chat___babb0000-0000-4000-8000-000000000024_agent-keep';
  job public.scheduled_jobs;
begin
  perform public.ensure_realtime_document(chat,array[alice,bob]);
  perform public.ensure_realtime_document(draft,array[alice,bob]);
  perform public.ensure_realtime_document(transcript,array[bob]);
  perform public.ensure_realtime_document(shared,array[alice,bob]);
  perform public.ensure_realtime_document(personal,array[alice]);
  perform public.set_chat_expiration(chat,bob,43200);
  insert into public.automations(user_id,agent_id,name,message,trigger,storage_bucket,storage_prefix)
    values(bob,'agent-keep','Chat files','Test','{"type":"storage"}','realtime_files',chat||'/');
  insert into public.xrag_packages(id,owner_id,name)
    values ('babb0000-0000-4000-8000-000000000099',bob,'Selection');
  insert into public.xrag_package_items(package_id,kind,resource_id,name)
    select 'babb0000-0000-4000-8000-000000000099','automation',id::text,name
      from public.automations where user_id=bob;
  update public.realtime_documents set document_data = '\x1234' where document_name in (chat,draft,transcript,shared,personal);
  begin
    insert into public.xrag_import_transactions(id,user_id,token,plan)
      values (gen_random_uuid(),bob,gen_random_uuid(),'{"target":{"workspaceId":"delete-w"}}');
    delete from public.organizations where id = 'delete-w';
    raise exception 'workspace deleted during import';
  exception when raise_exception then
    assert sqlerrm = 'XRAG_IMPORT_BUSY';
  end;
  assert not public.is_chat_deleted(chat);
  assert not exists(select from public.scheduled_jobs where kind='storage.purge' and payload->>'root'='delete-w');
  delete from public.organizations where id = 'delete-w';
  assert found;
  assert not exists (select from public.chatbots where id = 'agent-delete');
  assert not exists (select from public.chats where id = 'legacy-chat');
  assert not exists (select from public.transcriptions where id = 'legacy-trans');
  assert not exists (select from public.user_roles where organization_id = 'delete-w');
  assert not exists (select from public.repository_file_versions where repository_id = 'repo-delete');
  assert not exists (select from public.database_rows where table_id = 'babb0000-0000-4000-8000-000000000014');
  assert (select expires_at < now() from public.database_attachments
    where path='babb0000-0000-4000-8000-000000000012/table/column/file');
  assert (select count(*)=1 from public.automations where user_id=bob and name='Preserve');
  assert not exists(select from public.automations where user_id=bob and name in ('Remove','Monitor','Chat files'));
  assert (select array_agg(name)=array['Preserve'] from public.xrag_package_items
    where package_id='babb0000-0000-4000-8000-000000000099');
  assert public.is_chat_deleted(chat) and public.is_chat_deleted(draft) and public.is_chat_deleted(transcript);
  assert public.is_chat_deleted('storage___activity_babb0000-0000-4000-8000-000000000022');
  assert public.is_chat_deleted('storage___repo_delete-w_repo-delete');
  assert not public.is_chat_deleted('storage___repo_delete-w2_repo-keep');
  assert not public.is_chat_deleted(shared) and not public.is_chat_deleted(personal);
  assert (select count(*) = 3 from public.realtime_documents
    where document_name in (chat,draft,transcript) and document_data is null);
  assert (select count(*) = 2 from public.scheduled_jobs
    where id in ('chat.expire:'||chat,'chat.expire:'||transcript) and state = 'pending' and run_at <= now());
  update public.scheduled_jobs set run_at = now() + interval '1 minute' where id = 'chat.expire:'||chat;
  select * into job from public.claim_scheduled_job(array['chat.expire']);
  assert job.id = 'chat.expire:' || transcript;
  assert exists(select from public.begin_chat_expiration(transcript,job.lease_token));
  assert (select count(*)=2 from public.scheduled_jobs where kind='storage.purge' and payload->>'root'='delete-w');
  assert (select array_agg(name) = array['delete-w/repo-delete/folder/doc.txt']
    from public.list_storage_cleanup_batch('database_files','delete-w'));
  begin
    insert into storage.objects(bucket_id,name) values ('database_files','delete-w/repo-delete/late.txt');
    raise exception 'late upload accepted';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
set local role authenticated;
do $$
begin
  assert not exists (select from storage.objects where name='delete-w/repo-delete/folder/doc.txt');
  assert exists (select from storage.objects where name='delete-w2/repo-keep/shared.txt');
end $$;
reset role;
do $$
begin
  assert (select count(*)=2 from auth.users where email in ('delete@example.test','retain@example.test'));
  delete from auth.users where id='babb0000-0000-4000-8000-000000000001';
  assert found;
end $$;
reset role;
do $$
declare
  shared text := 'activity_chat___babb0000-0000-4000-8000-000000000023_agent-keep';
  personal text := 'activity_chat___babb0000-0000-4000-8000-000000000024_agent-keep';
begin
  assert exists (select from auth.users where id = 'babb0000-0000-4000-8000-000000000002');
  assert not exists (select from public.user_roles where user_id='babb0000-0000-4000-8000-000000000001');
  assert exists (select from public.databases where id = 'repo-keep' and user_id is null);
  assert exists (select from storage.objects where name='delete-w2/repo-keep/owned.txt');
  assert exists (select from public.database_rows where table_id = 'babb0000-0000-4000-8000-000000000015'
    and lock_token is null and lock_name is null);
  assert public.is_chat_deleted('activity___babb0000-0000-4000-8000-000000000001');
  assert public.is_chat_deleted(personal);
  assert not public.is_chat_deleted(shared);
  assert (select count(*)=1 from public.realtime_documents d join public.realtime_document_access a on a.document_id=d.id
    where d.document_name=shared and d.document_data is not null and a.user_id='babb0000-0000-4000-8000-000000000002');
  assert exists(select from public.scheduled_jobs where id='storage.purge:user_avatars:babb0000-0000-4000-8000-000000000001');
end $$;
rollback;
