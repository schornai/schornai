begin;
insert into auth.users(id) values ('fc7a0000-0000-4000-8000-000000000002');
insert into public.user_roles(user_id,role) values ('fc7a0000-0000-4000-8000-000000000002','admin');
insert into public.organizations(id,name,description) values ('revision-test','Test','');
insert into public.databases(id,name,description,organization_id,config) values ('revision-files','Files','','revision-test','{}');
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
do $$
declare
  job uuid := gen_random_uuid();
  lease uuid := gen_random_uuid();
  author uuid := gen_random_uuid();
  editor uuid := 'fc7a0000-0000-4000-8000-000000000002';
  version_id uuid := gen_random_uuid();
  base text := 'revision-test/revision-files/file.txt';
  sidecar text := '.__xrag_content.mdc';
  plan jsonb;
  initial_time timestamptz;
begin
  insert into storage.objects(bucket_id,name,metadata) values
    ('database_files',base,'{"size":12}'),
    ('database_files',base||sidecar,'{"size":24}');
  perform public.publish_repository_change('revision-files','file.txt',author);
  select created_at into initial_time from public.repository_file_versions where repository_id='revision-files';
  plan := jsonb_build_object(
    'claims','admin','agentId','agent-in-import',
    'entries','[]'::jsonb,'artifacts','[]'::jsonb,'target',jsonb_build_object('workspaceId','revision-test'),
    'files',jsonb_build_array(
      jsonb_build_object('path',base,'basePath',base,'remove',false),
      jsonb_build_object('path',base||sidecar,'basePath',base,'remove',true)
    ),
    'processing',jsonb_build_array(jsonb_build_object('versionId',version_id,'path','file.txt',
      'storage',jsonb_build_object('workspaceId','revision-test','documentRepositoryId','revision-files')))
  );
  perform public.begin_xrag_import(job,lease,editor,plan);
  insert into storage.objects(bucket_id,name,created_at)
    values ('repository-versions',version_id::text||'/file',now()-interval '2 hours');
  assert not exists(select from public.expire_repository_versions() where object_path=version_id::text||'/file');
  begin
    update public.xrag_import_transactions set state='applying', files_applied=true where id=job;
    raise exception 'Missing backup accepted';
  exception when raise_exception then assert sqlerrm='INCOMPLETE_FILE_VERSION'; end;
  assert (select state='preparing' from public.xrag_import_transactions where id=job);
  insert into storage.objects(bucket_id,name) values ('repository-versions',version_id::text||'/file'||sidecar);
  update public.xrag_import_transactions set state='applying', files_applied=true where id=job;
  assert (select pending_import_id=job and user_id=author and created_at=initial_time and size=12
          and parts=array['',sidecar] from public.repository_file_versions where id=version_id);
  assert (select count(*)=1 from public.repository_file_versions where repository_id='revision-files' and pending_import_id is null);
  begin
    perform public.publish_repository_change('revision-files','file.txt',editor,null,version_id);
    raise exception 'Pending rollback data trashed';
  exception when raise_exception then assert sqlerrm='XRAG_IMPORT_IN_PROGRESS'; end;
  update public.xrag_import_transactions set state='rolling_back' where id=job;
  assert not exists(select from public.expire_repository_versions() where object_path=version_id::text||'/file');
  perform public.finish_xrag_import_rollback(job,lease);
  assert not exists(select from public.repository_file_versions where id=version_id);
  assert (select user_id=author and created_at=initial_time from public.repository_file_versions where repository_id='revision-files');

  job := gen_random_uuid();
  lease := gen_random_uuid();
  version_id := gen_random_uuid();
  plan := jsonb_set(plan,'{processing,0,versionId}',to_jsonb(version_id));
  perform public.begin_xrag_import(job,lease,editor,plan);
  insert into storage.objects(bucket_id,name) values
    ('repository-versions',version_id::text||'/file'),('repository-versions',version_id::text||'/file'||sidecar);
  update public.xrag_import_transactions set state='applying', files_applied=true where id=job;
  update storage.objects set owner_id=lease::text,metadata='{"size":30}' where bucket_id='database_files' and name=base;
  perform public.commit_xrag_import(job,lease);
  perform public.commit_xrag_import(job,lease);
  assert (select count(*)=2 from public.repository_file_versions where repository_id='revision-files');
  assert (select pending_import_id is null and user_id=author and created_at=initial_time and size=12
          and parts=array['',sidecar] from public.repository_file_versions where id=version_id);
  assert (select user_id=editor and agent_id='agent-in-import' and size=30
          from public.repository_file_versions where repository_id='revision-files' and parts is null);
end $$;
rollback;
