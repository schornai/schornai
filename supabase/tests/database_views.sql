begin;
insert into public.organizations(id,name,description) values ('saved-views','Views','');
insert into auth.users(id,email) values ('f1700000-0000-4000-8000-000000000001','views@example.test');
insert into public.user_roles(user_id,role,organization_id)
  values ('f1700000-0000-4000-8000-000000000001','user','saved-views');
insert into public.workspace_databases(id,name,organization_id)
  values ('f1700000-0000-4000-8000-000000000002','Schedule','saved-views');
insert into public.database_tables(id,database_id,name,columns,own_rows_only) values
  ('f1700000-0000-4000-8000-000000000003','f1700000-0000-4000-8000-000000000002','Tasks',
   '[{"id":"f1700000-0000-4000-8000-000000000004","type":"date","name":"Date"}]',true);
insert into public.database_rows(table_id,values)
  values ('f1700000-0000-4000-8000-000000000003','{"f1700000-0000-4000-8000-000000000004":"2026-10-10"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"f1700000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"saved-views","role":"user"}]}';
do $$
declare
  db uuid := 'f1700000-0000-4000-8000-000000000002';
  tab uuid := 'f1700000-0000-4000-8000-000000000003';
  writer text := 'public.set_database_views(uuid,uuid,jsonb,jsonb,jsonb)';
begin
  assert not has_function_privilege('authenticated',writer,'execute');
  assert not has_function_privilege('anon',writer,'execute');
  assert not has_column_privilege('authenticated','public.database_tables','views','update');
  assert not has_column_privilege('anon','public.visible_database_tables','views','select');
  assert (select views = '[]' from public.visible_database_tables where id = tab);
  perform set_config('test.web',public.database_visible_revision(db),true);
  perform set_config('test.sdk',public.database_visible_revision(db,tab),true);
end $$;

set local role service_role;
do $$
declare
  db uuid := 'f1700000-0000-4000-8000-000000000002';
  tab uuid := 'f1700000-0000-4000-8000-000000000003';
  cols jsonb := (select columns from public.database_tables where id = tab);
  original uuid := (select generation from public.database_notifications where database_id = db);
  saved jsonb := '[{"id":"f1700000-0000-4000-8000-000000000005","name":"Events","kind":"calendar",
    "dateColumnId":"f1700000-0000-4000-8000-000000000004"}]';
begin
  perform public.set_database_views(db,tab,cols,'[]',saved);
  assert (select generation <> original from public.database_notifications where database_id = db);
  begin
    perform public.set_database_views(db,tab,cols,'[]','[]');
    raise exception 'Lost another view edit';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  begin
    perform public.set_database_views(db,tab,'[]',saved,'[]');
    raise exception 'Accepted obsolete column definitions';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  begin
    perform public.set_database_views(gen_random_uuid(),tab,cols,saved,'[]');
    raise exception 'Accepted wrong database';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  assert (select views = saved and own_rows_only from public.database_tables where id = tab);
end $$;

set local role authenticated;
do $$
declare
  db uuid := 'f1700000-0000-4000-8000-000000000002';
  tab uuid := 'f1700000-0000-4000-8000-000000000003';
  current_web text := public.database_visible_revision(db);
begin
  assert (select views#>>'{0,name}' = 'Events' from public.visible_database_tables where id = tab);
  assert not exists (select from public.visible_database_rows where table_id = tab);
  assert split_part(current_web,'.',1) = split_part(current_setting('test.web'),'.',1);
  assert current_web <> current_setting('test.web');
  assert public.database_visible_revision(db,tab) = current_setting('test.sdk');
  assert public.xrag_database_snapshot(db) is null;
end $$;
reset role;
delete from public.user_roles where organization_id = 'saved-views';
set local role authenticated;
do $$ begin
  assert not exists(select views from public.visible_database_tables where id = 'f1700000-0000-4000-8000-000000000003');
end $$;
rollback;
