begin;
insert into public.organizations(id,name,description) values ('write-test','Test','');
insert into auth.users(id,email) values
  ('eca20000-0000-4000-8000-000000000001','write-test-editor@example.test'),
  ('eca20000-0000-4000-8000-000000000002','write-test-admin@example.test');
insert into public.user_roles(user_id,role,organization_id)
 values ('eca20000-0000-4000-8000-000000000001','editor','write-test');
set local role service_role;

do $$
declare
  editor uuid := 'eca20000-0000-4000-8000-000000000001';
  manager uuid := 'eca20000-0000-4000-8000-000000000002';
  db uuid := gen_random_uuid();
  tab uuid := 'eca20000-0000-4000-8000-000000000003';
  other_tab uuid := gen_random_uuid();
  row_id uuid := gen_random_uuid();
  admin_row uuid := gen_random_uuid();
  field uuid := gen_random_uuid();
  cols jsonb := jsonb_build_array(jsonb_build_object('id',field,'name','Name','type','text'));
  initial jsonb := jsonb_build_object(field,'Original');
  modified jsonb := jsonb_build_object(field,'Changed');
  creation uuid;
  token uuid;
  change uuid;
  op text;
  rev uuid;
begin
  insert into public.workspace_databases(id,name,organization_id) values(db,'Entries','write-test');
  insert into public.database_tables(id,database_id,name,columns) values
    (tab,db,'Protected',cols),(other_tab,db,'Other',cols);
  assert not (select editors_read_only from public.database_tables where id=tab);
  creation := (public.change_database_row(db,tab,editor,'add',row_id,null,initial,cols)->>'changeId')::uuid;
  token := (public.change_database_row(db,tab,editor,'lock',row_id)->>'lockToken')::uuid;
  select revision into rev from public.workspace_databases where id=db;
  update public.database_tables set editors_read_only=true where id=tab;
  assert (select revision<>rev from public.workspace_databases where id=db);
  assert (select lock_token is null from public.database_rows where id=row_id);
  select revision into rev from public.workspace_databases where id=db;
  foreach op in array array['add','update','delete','lock','release','undo'] loop
    begin
      perform public.change_database_row(db,tab,editor,op,
        case when op='add' then gen_random_uuid() else row_id end,null,modified,cols,
        p_undo_of => case when op='undo' then creation end);
      raise exception 'editor could % on a protected table',op;
    exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  end loop;
  assert (select revision=rev from public.workspace_databases where id=db);
  assert (select count(*)=1 from public.database_changes where table_id=tab);
  assert (select values=initial from public.database_rows where id=row_id);
  perform public.change_database_row(db,other_tab,editor,'add',gen_random_uuid(),null,initial,cols);

  -- Even an otherwise valid lease cannot be renewed after loss of admin access.
  token := (public.change_database_row(db,tab,manager,'lock',row_id,p_workspace_admin=>true)->>'lockToken')::uuid;
  begin
    perform public.renew_database_row_lock(db,tab,manager,row_id,token);
    raise exception 'non-admin renewed lease';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  perform public.renew_database_row_lock(db,tab,manager,row_id,token,true);
  change := (public.change_database_row(db,tab,manager,'update',row_id,token,modified,cols,
    p_workspace_admin=>true)->>'changeId')::uuid;
  perform public.change_database_row(db,tab,manager,'undo',row_id,null,'{}',cols,
    p_undo_of=>change,p_workspace_admin=>true);
  assert (select values=initial and owner_id=editor from public.database_rows where id=row_id);
  perform public.change_database_row(db,tab,manager,'add',admin_row,null,modified,cols,p_workspace_admin=>true);
  perform public.change_database_row(db,tab,manager,'delete',admin_row,p_workspace_admin=>true);
  perform public.change_database_row(db,tab,manager,'add',gen_random_uuid(),null,modified,cols,p_workspace_admin=>true);
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"eca20000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"write-test","role":"editor"}]}';
do $$ begin
  assert (select count(id)=2 from public.database_rows where table_id='eca20000-0000-4000-8000-000000000003');
  assert not has_column_privilege('authenticated','public.database_tables','editors_read_only','update');
  assert not has_function_privilege('authenticated',
    'public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid,boolean)','execute');
end $$;

set local role service_role;
update public.database_tables set own_rows_only=true where id='eca20000-0000-4000-8000-000000000003';
set local role authenticated;
do $$ begin
  assert (select count(id)=1 and bool_and(owner_id=auth.uid()) from public.database_rows
    where table_id='eca20000-0000-4000-8000-000000000003');
end $$;
set local role service_role;
do $$
declare
  tab public.database_tables;
  owned public.database_rows;
begin
  select * into strict tab from public.database_tables where id='eca20000-0000-4000-8000-000000000003';
  select * into strict owned from public.database_rows where table_id=tab.id and owner_id=auth.uid();
  assert tab.own_rows_only and tab.editors_read_only;
  begin
    perform public.change_database_row(tab.database_id,tab.id,owned.owner_id,'delete',owned.id);
    raise exception 'owner bypassed editor protection';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  update public.database_tables set editors_read_only=false where id=tab.id;
  perform public.change_database_row(tab.database_id,tab.id,owned.owner_id,'delete',owned.id);
  assert (select own_rows_only from public.database_tables where id=tab.id);
end $$;
rollback;
