begin;
insert into auth.users(id,email) values ('91f4b35a-f714-49f4-949f-88b005224980','versions@example.test');
insert into public.user_profiles(id,first_name,last_name) values ('91f4b35a-f714-49f4-949f-88b005224980','Nora','Fischer')
  on conflict (id) do update set first_name='Nora',last_name='Fischer';
insert into public.organizations(id,name,description) values('file-ws','History','');
insert into public.databases(id,name,description,organization_id,config) values ('file-repo','Files','','file-ws','{}');
insert into public.chatbots(id,name,description,organization_id,roles,config) values('file-agent','Research','','file-ws','[]','{}');
insert into storage.objects(bucket_id,name,metadata) values
 ('database_files','file-ws/file-repo/note.md','{"size":12}'),
 ('database_files','file-ws/file-repo/new.md','{"size":18}');
set local role service_role;
do $$
declare
  editor uuid := '91f4b35a-f714-49f4-949f-88b005224980';
  version_id uuid;
  deleted uuid;
  deleted_handle uuid;
begin
  perform public.publish_repository_change('file-repo','note.md',editor);
  -- Aborted edits and unsuccessful physical deletes do not consume history
  -- or transfer authorship to the person who attempted the operation.
  version_id:=gen_random_uuid();
  insert into storage.objects(bucket_id,name,metadata) values
    ('repository-versions',version_id::text||'/file','{"size":12}');
  perform public.capture_repository_version('file-repo','note.md',version_id,array['']);
  assert (select pending_source is not null from public.repository_file_versions where id=version_id);
  perform public.expire_repository_versions();
  assert not exists(select from public.repository_file_versions where id=version_id);
  perform public.capture_repository_version('file-repo','note.md',version_id,array['']);
  perform public.publish_repository_change('file-repo','note.md',editor,'file-agent',p_trash=>version_id);
  update storage.objects set name='file-ws/file-repo/absent.md' where bucket_id='database_files' and name='file-ws/file-repo/note.md';
  perform public.cancel_repository_trash(version_id);
  assert (select is_trash_entry from public.repository_file_versions where id=version_id);
  update storage.objects set name='file-ws/file-repo/note.md' where bucket_id='database_files' and name='file-ws/file-repo/absent.md';
  perform public.cancel_repository_trash(version_id);
  assert (select count(*)=1 from public.repository_file_versions where repository_id='file-repo');
  assert (select user_name='Nora Fischer' and agent_name is null and parts is null and trash_id is null
    from public.repository_file_versions where repository_id='file-repo');
  perform public.capture_repository_version('file-repo','note.md',version_id,array['']);
  update storage.objects set metadata='{"size":13}' where bucket_id='database_files' and name='file-ws/file-repo/note.md';
  perform public.expire_repository_versions();
  assert (select pending_source is null and size=12 from public.repository_file_versions where id=version_id);
  for seq in 1..22 loop
    version_id:=gen_random_uuid();
    insert into storage.objects(bucket_id,name,metadata,created_at) values
      ('repository-versions',version_id::text||'/file','{"size":12}',now()-interval '2 hours');
    perform public.capture_repository_version('file-repo','note.md',version_id,array['']);
    perform public.publish_repository_change('file-repo','note.md',editor,'file-agent');
    if seq=1 then
      assert (select user_name='Nora Fischer' and agent_name is null from public.repository_file_versions where id=version_id);
    end if;
  end loop;
  assert (select count(*)=21 from public.repository_file_versions where repository_id='file-repo');
  assert (select user_name='Nora Fischer' and agent_name='Research' from public.repository_file_versions where id=version_id);
  perform public.publish_repository_change('file-repo','new.md',editor,p_move_from=>'note.md');
  assert not exists(select 1 from public.repository_file_versions where path='note.md' and repository_id='file-repo');
  deleted:=gen_random_uuid();
  insert into storage.objects(bucket_id,name,metadata,created_at) values
    ('repository-versions',deleted::text||'/file','{"size":18}',now()-interval '2 hours');
  begin
    perform public.capture_repository_version('file-repo','new.md',deleted,array['','.__xrag_content.mdc']);
    raise exception 'Missing sidecar accepted';
  exception when raise_exception then if sqlerrm<>'INCOMPLETE_FILE_VERSION' then raise; end if;
  end;
  perform public.capture_repository_version('file-repo','new.md',deleted,array['']);
  perform public.publish_repository_change('file-repo','new.md',editor,'file-agent',p_trash=>deleted);
  assert (select count(*)=21 from public.repository_file_versions where trash_id=deleted and removed_by_agent_name='Research');
  select entry_id into strict deleted_handle from public.repository_file_versions where is_trash_entry;
  update public.repository_file_versions set trashed_at=now()-interval '719 hours' where trash_id=deleted;
  assert not exists(select 1 from public.expire_repository_versions() where object_path=deleted::text||'/file');
  perform public.publish_repository_change('file-repo','new.md',editor,p_restore=>deleted);
  assert not exists(select 1 from public.repository_file_versions where trash_id=deleted);
  assert not exists(select 1 from public.repository_file_versions where entry_id=deleted_handle);
  assert (select count(*)=21 from public.repository_file_versions where repository_id='file-repo');
  perform public.publish_repository_change('file-repo','new.md',editor,p_trash=>deleted);
  perform public.publish_repository_change('file-repo','new.md',editor,'file-agent');
  update public.repository_file_versions set trashed_at=now()-interval '720 hours' where trash_id=deleted;
  begin
    perform public.publish_repository_change('file-repo','new.md',editor,p_restore=>deleted);
    raise exception 'Expired trash restored';
  exception when raise_exception then if sqlerrm<>'TRASH_EXPIRED' then raise; end if;
  end;
  assert exists(select 1 from public.expire_repository_versions() where object_path=deleted::text||'/file');
  assert (select count(*)=1 from public.repository_file_versions where repository_id='file-repo' and agent_name='Research');
end $$;
reset role;
set local role authenticated;
do $$
begin
  perform set_config('request.jwt.claims','{"sub":"91f4b35a-f714-49f4-949f-88b005224980","organization_roles":[{"organization_id":"file-ws","role":"editor"}]}',true);
  insert into storage.objects(bucket_id,name,owner_id)
    values('repository-uploads','file-ws/file-repo/attempt/file.txt',auth.uid()::text);
  assert exists(select 1 from storage.objects where bucket_id='repository-uploads');
  perform set_config('request.jwt.claims','{"sub":"91f4b35a-f714-49f4-949f-88b005224981","organization_roles":[{"organization_id":"file-ws","role":"editor"}]}',true);
  assert not exists(select 1 from storage.objects where bucket_id='repository-uploads');
  begin
    insert into storage.objects(bucket_id,name,owner_id) values('repository-uploads','file-ws/wrong-repo/attempt/file.txt',auth.uid()::text);
    raise exception 'staging against another repository was allowed';
  exception when insufficient_privilege then null;
  end;
  assert not exists(select 1 from storage.objects where bucket_id='repository-versions');
  assert not has_table_privilege('authenticated','public.repository_file_versions','SELECT');
  assert not has_function_privilege('authenticated','public.publish_repository_change(text,text,uuid,text,uuid,uuid,text)','execute');
  assert not has_function_privilege('authenticated','public.expire_repository_versions()','execute');
  assert not has_function_privilege('authenticated','public.cancel_repository_trash(uuid)','execute');
  assert not has_function_privilege('authenticated','public.repository_source_objects(text)','execute');
end $$;
rollback;
