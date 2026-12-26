begin;
insert into public.organizations(id,name,description) values ('board-layout','Columns','');
do $$
declare
  db uuid := gen_random_uuid();
  tab uuid := gen_random_uuid();
  teams uuid := gen_random_uuid();
  status_id uuid := gen_random_uuid();
  link_id uuid := gen_random_uuid();
  board uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  linked uuid := gen_random_uuid();
  manager uuid := gen_random_uuid();
  editor uuid := gen_random_uuid();
  first_team uuid := gen_random_uuid();
  second_team uuid := gen_random_uuid();
  private_team uuid := gen_random_uuid();
  new_team uuid := gen_random_uuid();
  cols jsonb := jsonb_build_array(
    jsonb_build_object('id',status_id,'type','select','name','Status','options','["Open","Done","null"]'::jsonb),
    jsonb_build_object('id',link_id,'type','link','name','Team','targetTableId',teams));
  boards jsonb := jsonb_build_array(
    jsonb_build_object('kind','kanban','id',board,'name','Work','groupColumnId',status_id),
    jsonb_build_object('kind','kanban','id',other,'name','Backup','groupColumnId',status_id),
    jsonb_build_object('kind','kanban','id',linked,'name','Team','groupColumnId',link_id));
  initial jsonb := '["Open","Done","null",null]';
  reordered jsonb := '["Done",null,"Open","null"]';
  writer text := 'public.set_database_kanban_columns(uuid,uuid,uuid,uuid,jsonb,jsonb)';
  invalid jsonb;
  snapshot jsonb;
  revision text;
  sdk text;
  pulse uuid;
begin
  insert into auth.users(id,email) values
    (editor,'editor@board.example.test'),(manager,'manager@board.example.test');
  insert into public.user_roles(user_id,role,organization_id)
    values (editor,'editor','board-layout'),(manager,'workspace-admin','board-layout');
  insert into public.workspace_databases(id,name,organization_id) values (db,'Tasks','board-layout');
  insert into public.database_tables(id,database_id,name,columns,views,own_rows_only,created_at) values
    (tab,db,'Work',cols,boards,false,'2026-01-01'),(teams,db,'Teams','[]','[]',true,'2026-01-02');
  insert into public.database_rows(id,table_id,owner_id,values,created_at) values
    (first_team,teams,editor,'{}','2026-01-01'),(private_team,teams,manager,'{}','2026-01-02'),
    (second_team,teams,editor,'{}','2026-01-03');
  assert not has_function_privilege('authenticated',writer,'execute');
  assert not has_function_privilege('anon',writer,'execute');
  assert not has_function_privilege('anon','public.database_kanban_columns(uuid,uuid,uuid)','execute');
  assert not has_function_privilege('authenticated',
    'database_history.kanban_columns(public.database_tables,uuid,uuid,text)','execute');
  assert not has_table_privilege('authenticated','database_history.kanban_column_orders','select');

  set local role authenticated;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',editor,
    'organization_roles','[{"organization_id":"board-layout","role":"editor"}]'::jsonb)::text,true);
  assert public.database_kanban_columns(db,tab,board) = initial;
  assert public.database_kanban_columns(db,tab,linked) = jsonb_build_array(first_team,second_team,null);
  assert public.database_kanban_columns(db,tab,gen_random_uuid()) is null;
  assert public.database_kanban_columns(gen_random_uuid(),tab,linked) is null;
  assert public.database_kanban_columns(db,teams,linked) is null;
  revision := public.database_visible_revision(db);
  sdk := public.database_visible_revision(db,tab);

  -- Reordering a hidden lane cannot leak its existence through the revision.
  set local role service_role;
  perform public.set_database_kanban_columns(db,tab,linked,link_id,
    jsonb_build_array(first_team,private_team,second_team,null),
    jsonb_build_array(private_team,first_team,second_team,null));
  set local role authenticated;
  assert public.database_visible_revision(db) = revision;
  assert public.database_kanban_columns(db,tab,linked) = jsonb_build_array(first_team,second_team,null);

  set local role service_role;
  pulse := (select generation from public.database_notifications where database_id = db);
  perform public.set_database_kanban_columns(db,tab,board,status_id,initial,reordered);
  assert (select generation <> pulse from public.database_notifications where database_id = db);
  assert not exists(select from public.database_changes where table_id = tab);
  assert (select columns = cols and views = boards from public.database_tables where id = tab);
  set local role authenticated;
  assert public.database_kanban_columns(db,tab,board) = reordered;
  assert public.database_kanban_columns(db,tab,other) = initial;
  assert public.database_visible_revision(db) <> revision;
  assert split_part(public.database_visible_revision(db),'.',1) = split_part(revision,'.',1);
  assert public.database_visible_revision(db,tab) = sdk;

  set local role service_role;
  foreach invalid in array array['[]'::jsonb,'{}','null',null,'["Done",null,"Open"]',
      '["Done",null,"Open",null]','["Done",null,"Open","Else"]','["Done",null,"Open",1]'] loop
    begin
      perform public.set_database_kanban_columns(db,tab,board,status_id,reordered,invalid);
      raise exception 'Accepted invalid column order';
    exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  end loop;
  begin
    perform public.set_database_kanban_columns(db,tab,board,status_id,initial,reordered);
    raise exception 'Accepted stale order';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  begin
    perform public.set_database_kanban_columns(db,tab,board,link_id,reordered,initial);
    raise exception 'Accepted wrong grouping';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  begin
    perform public.set_database_kanban_columns(db,tab,linked,link_id,
      jsonb_build_array(private_team,first_team,second_team,null),
      jsonb_build_array(first_team,gen_random_uuid(),private_team,null));
    raise exception 'Accepted unknown target';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;

  -- Added options follow the last ranked option. Unassigned stays in the
  -- chosen position, including when it was explicitly placed in the middle.
  update public.database_tables set views = jsonb_set(views,'{0,name}','"Renamed"'),
    columns = jsonb_set(columns,'{0,options}','["New","Open","Done"]') where id = tab;
  insert into public.database_rows(id,table_id,owner_id,values) values (new_team,teams,editor,'{}');
  delete from public.database_rows where id = first_team;
  set local role authenticated;
  assert public.database_kanban_columns(db,tab,board) = '["Done",null,"Open","New"]'::jsonb;
  assert public.database_kanban_columns(db,tab,other) = '["New","Open","Done",null]'::jsonb;
  assert public.database_kanban_columns(db,tab,linked) = jsonb_build_array(second_team,new_team,null);
  set local role service_role;
  perform public.set_database_kanban_columns(db,tab,linked,link_id,
    jsonb_build_array(private_team,second_team,new_team,null),
    jsonb_build_array(null,new_team,private_team,second_team));
  set local role authenticated;
  assert public.database_kanban_columns(db,tab,linked) = jsonb_build_array(null,new_team,second_team);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',manager,
    'organization_roles','[{"organization_id":"board-layout","role":"workspace-admin"}]'::jsonb)::text,true);
  assert public.database_kanban_columns(db,tab,linked) = jsonb_build_array(null,new_team,private_team,second_team);

  snapshot := public.xrag_database_snapshot(db)->'tables';
  assert snapshot#>'{0,kanbanColumnOrders}' = jsonb_build_object(
    board,'["Done",null,"Open","New"]'::jsonb,linked,jsonb_build_array(null,new_team,private_team,second_team));
  set local role service_role;
  begin
    perform xrag_import.replace_tables(db,jsonb_set(snapshot,array['0','kanbanColumnOrders',linked::text],'[null]'));
    raise exception 'Accepted incomplete imported order';
  exception when raise_exception then assert sqlerrm = 'XRAG_INVALID_RESOURCE'; end;
  perform xrag_import.replace_tables(db,snapshot);
  set local role authenticated;
  assert public.database_kanban_columns(db,tab,board) = '["Done",null,"Open","New"]'::jsonb;
  assert public.database_kanban_columns(db,tab,linked) = jsonb_build_array(null,new_team,private_team,second_team);

  -- Changing the grouping clears only that layout. Invalid configurations
  -- remain readable so the administrator can repair them.
  set local role service_role;
  update public.database_tables set views=jsonb_set(views,'{0,groupColumnId}',to_jsonb(link_id)) where id=tab;
  assert (select count(*)=1 and bool_and(view_id=linked) from database_history.kanban_column_orders where table_id=tab);
  update public.database_tables set views=views-2,columns=columns-1 where id=tab;
  assert not exists (select from database_history.kanban_column_orders where table_id=tab);
  set local role authenticated;
  assert public.database_kanban_columns(db,tab,board) = '[null]'::jsonb;
  assert public.database_kanban_columns(db,tab,linked) is null;
  reset role;
  delete from public.user_roles where user_id=manager;
  set local role authenticated;
  assert public.database_kanban_columns(db,tab,other) is null;
end $$;
rollback;
