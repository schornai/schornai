begin;
insert into public.organizations(id,name,description) values
  ('access-import','Import',''),('other-import','Other','');
insert into auth.users(id) values ('fc7a0000-0000-4000-8000-000000000003');
insert into public.user_roles(user_id,role,organization_id) values
  ('fc7a0000-0000-4000-8000-000000000003','workspace-admin','access-import'),
  ('fc7a0000-0000-4000-8000-000000000003','workspace-admin','other-import');

-- A trusted worker may outlive the caller's workspace grant. A failed
-- metadata commit must also roll back creation of the target database.
do $$
declare
  actor uuid := 'fc7a0000-0000-4000-8000-000000000003';
  job uuid := gen_random_uuid();
  lease uuid := gen_random_uuid();
  db uuid := gen_random_uuid();
  entry jsonb := jsonb_build_object('kind','database','localId',db,'originId','access-db',
    'name','Access','config','{"tables":[]}'::jsonb);
  plan jsonb := jsonb_build_object(
    'target','{"workspaceId":"access-import"}'::jsonb,
    'claims','[{"role":"workspace-admin","organization_id":"access-import"}]'::jsonb,
    'entries',jsonb_build_array(entry),'files','[]'::jsonb,
    'processing','[]'::jsonb,'artifacts','[]'::jsonb);
begin
  perform public.begin_xrag_import(job,lease,actor,plan);
  update public.xrag_import_transactions set state = 'applying' where id = job;
  update public.user_roles set role = 'editor' where user_id = actor and organization_id = 'access-import';
  begin
    perform public.commit_xrag_import(job,lease);
    raise exception 'Lost target role still authorized the import';
  exception when raise_exception then assert sqlerrm = 'NOT_AUTHORIZED'; end;
  assert not exists(select from public.workspace_databases where id = db);
  assert (select state = 'applying' from public.xrag_import_transactions where id = job);
  update public.user_roles set role = 'workspace-admin' where user_id = actor and organization_id = 'access-import';
  update auth.users set deleted_at=clock_timestamp() where id=actor;
  begin
    perform public.commit_xrag_import(job,lease);
    raise exception 'Deleted account was accepted';
  exception when raise_exception then assert sqlerrm = 'NOT_AUTHORIZED'; end;
  update auth.users set deleted_at=null where id=actor;
  update public.xrag_import_transactions j set plan = jsonb_set(j.plan,'{claims}','"admin"') where id = job;
  begin
    perform public.commit_xrag_import(job,lease);
    raise exception 'Global plan was accepted after downgrade';
  exception when raise_exception then assert sqlerrm = 'NOT_AUTHORIZED'; end;
  update public.xrag_import_transactions j set plan = jsonb_set(j.plan,'{claims}',
    '[{"role":"workspace-admin","organization_id":"other-import"}]') where id = job;
  begin
    perform public.commit_xrag_import(job,lease);
    raise exception 'Other workspace grant was accepted';
  exception when raise_exception then assert sqlerrm = 'NOT_AUTHORIZED'; end;
  assert not exists(select from public.workspace_databases where id = db);
end $$;

set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
do $$
declare
  actor uuid := 'fc7a0000-0000-4000-8000-000000000003';
  db uuid := gen_random_uuid();
  reviews uuid := gen_random_uuid();
  films uuid := gen_random_uuid();
  film uuid := gen_random_uuid();
  link uuid := gen_random_uuid();
  columns_json jsonb := jsonb_build_array(jsonb_build_object('id',link,'name','Film','type','link','targetTableId',films));
  rules jsonb := jsonb_build_object('userRead','{"mode":"all"}'::jsonb,'editorRead','{"mode":"own"}'::jsonb,
    'editorWrite',jsonb_build_object('mode','filter','filters',jsonb_build_array(
      '{"columnId":"$owner","operator":"isCurrentUser"}'::jsonb,
      jsonb_build_object('join','or','columnId',link,'operator','notEquals','value',film))));
  snapshot jsonb := jsonb_build_array(
    jsonb_build_object('id',reviews,'originId',reviews,'name','Reviews','columns',columns_json,
      'rowAccess',rules,'rows','[]'::jsonb),
    jsonb_build_object('id',films,'originId',films,'name','Films','columns','[]'::jsonb,
      'rows',jsonb_build_array(jsonb_build_object('id',film,'originId',film,'values','{}'::jsonb))));
begin
  insert into public.workspace_databases(id,name,organization_id) values (db,'Films','access-import');
  -- The rule precedes its target. Replacing the complete graph twice must
  -- not mistake the old graph's cascading removal for a single row delete.
  perform xrag_import.replace_tables(db,snapshot);
  perform xrag_import.replace_tables(db,snapshot);
  begin
    perform xrag_import.replace_tables(db,jsonb_set(snapshot,'{1,rows}','[]'));
    raise exception 'Imported a dangling rule';
  exception when raise_exception then assert sqlerrm = 'DATABASE_INVALID_ROW_ACCESS'; end;
  assert (select row_access = rules from public.database_tables where id = reviews);
  assert exists(select from public.database_rows where id = film);
  begin
    update public.database_tables set row_access = jsonb_set(rules,'{editorWrite,filters,1,value}',to_jsonb(gen_random_uuid()))
      where id = reviews;
    raise exception 'Missing target accepted on access save';
  exception when raise_exception then assert sqlerrm = 'DATABASE_INVALID_ROW_ACCESS'; end;
  begin
    update public.database_tables set columns = jsonb_set(columns_json,'{0,targetTableId}',to_jsonb(reviews))
      where id = reviews;
    raise exception 'Retargeting an empty link column orphaned its rule';
  exception when raise_exception then assert sqlerrm = 'DATABASE_INVALID_ROW_ACCESS'; end;
  begin
    perform public.change_database_row(db,films,actor,'delete',film,p_workspace_admin => true);
    raise exception 'A rule still needs this target';
  exception when raise_exception then assert sqlerrm = 'DATABASE_ROW_REFERENCED'; end;
  update public.database_tables set row_access = jsonb_set(rules,'{editorWrite}','{"mode":"none"}')
    where id = reviews;
  perform public.change_database_row(db,films,actor,'delete',film,p_workspace_admin => true);
  assert not exists(select from public.database_rows where id = film);
end $$;
rollback;
