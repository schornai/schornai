begin;
insert into public.organizations(id,name,description) values ('boards','Boards','');
do $$
declare
  db uuid := gen_random_uuid();
  tab uuid := gen_random_uuid();
  board uuid := gen_random_uuid();
  second_board uuid := gen_random_uuid();
  status_id uuid := gen_random_uuid();
  editor uuid := gen_random_uuid();
  manager uuid := gen_random_uuid();
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  hidden uuid := gen_random_uuid();
  done_card uuid := gen_random_uuid();
  added uuid := gen_random_uuid();
  cols jsonb := jsonb_build_array(jsonb_build_object('id',status_id,'type','select',
    'name','Status','options','["Open","Done"]'::jsonb));
  boards jsonb := jsonb_build_array(
    jsonb_build_object('kind','kanban','id',board,'name','Work','groupColumnId',status_id),
    jsonb_build_object('kind','kanban','id',second_board,'name','Backup','groupColumnId',status_id));
  todo jsonb := jsonb_build_object(status_id,'Open');
  done jsonb := jsonb_build_object(status_id,'Done');
  cleared jsonb := jsonb_build_object(status_id,null);
  writer text := 'public.move_database_kanban_card(uuid,uuid,uuid,uuid,uuid,boolean,jsonb,jsonb,jsonb,uuid,text,uuid)';
  revision text;
  sdk text;
  token uuid;
  pulse uuid;
  snapshot jsonb;
  original uuid[];
  invalid uuid;
begin
  insert into auth.users(id,email) values
    (editor,'board-editor@example.test'),(manager,'board-manager@example.test');
  insert into public.user_roles(user_id,role,organization_id)
    values (editor,'editor','boards'),(manager,'workspace-admin','boards');
  insert into public.workspace_databases(id,name,organization_id) values (db,'Tasks','boards');
  insert into public.database_tables(id,database_id,name,columns,views,own_rows_only)
    values (tab,db,'Work',cols,boards,true);
  insert into public.database_rows(id,table_id,owner_id,values,created_at) values
    (a,tab,editor,todo,'2026-01-01'),(b,tab,editor,todo,'2026-01-02'),
    (hidden,tab,manager,todo,'2026-01-03'),(done_card,tab,editor,done,'2026-01-04');
  assert not has_function_privilege('authenticated',writer,'execute');
  assert not has_function_privilege('anon',writer,'execute');
  assert not has_function_privilege('anon','public.database_kanban_order(uuid,uuid,uuid)','execute');
  assert not has_function_privilege('authenticated',
    'database_history.kanban_order(public.database_tables,uuid,uuid,text)','execute');
  assert not has_table_privilege('authenticated','database_history.kanban_positions','select');

  set local role authenticated;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',editor,
    'organization_roles','[{"organization_id":"boards","role":"editor"}]'::jsonb)::text,true);
  assert public.database_kanban_order(db,tab,board) = array[a,b,done_card];
  assert public.database_kanban_order(db,tab,gen_random_uuid()) is null;
  assert public.database_kanban_order(gen_random_uuid(),tab,board) is null;
  revision := public.database_visible_revision(db);
  sdk := public.database_visible_revision(db,tab);

  -- The first ranking changes only a hidden card, never the editor's projection.
  set local role service_role;
  perform public.move_database_kanban_card(db,tab,board,hidden,manager,true,cols,todo,todo,b);
  set local role authenticated;
  assert public.database_kanban_order(db,tab,board) = array[a,b,done_card];
  assert public.database_visible_revision(db) = revision;

  set local role service_role;
  pulse := (select generation from public.database_notifications where database_id = db);
  perform public.move_database_kanban_card(db,tab,board,b,editor,false,cols,todo,todo,a);
  assert (select generation <> pulse from public.database_notifications where database_id = db);
  assert not exists(select from public.database_changes where table_id = tab);
  set local role authenticated;
  assert public.database_kanban_order(db,tab,board) = array[b,a,done_card];
  assert public.database_kanban_order(db,tab,second_board) = array[a,b,done_card];
  assert public.database_visible_revision(db) <> revision;
  assert split_part(public.database_visible_revision(db),'.',1) = split_part(revision,'.',1);
  assert public.database_visible_revision(db,tab) = sdk;

  set local role service_role;
  -- Hidden anchors, another lane, self and unknown IDs must fail identically.
  foreach invalid in array array[hidden,done_card,b,gen_random_uuid()] loop
    begin
      perform public.move_database_kanban_card(db,tab,board,b,editor,false,cols,todo,todo,invalid);
      raise exception 'Accepted an invalid anchor';
    exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  end loop;
  begin
    perform public.move_database_kanban_card(db,tab,board,hidden,editor,false,cols,todo,todo);
    raise exception 'Moved inaccessible card';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  begin
    perform public.move_database_kanban_card(db,tab,board,b,editor,false,cols,done,todo);
    raise exception 'Accepted stale values';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  begin
    perform public.move_database_kanban_card(db,tab,board,b,editor,false,'[]',todo,todo);
    raise exception 'Accepted stale columns';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  begin
    perform public.move_database_kanban_card(db,tab,gen_random_uuid(),b,editor,false,cols,todo,todo);
    raise exception 'Accepted unknown board';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  begin
    perform public.move_database_kanban_card(db,tab,board,b,editor,false,cols,todo,
      todo || jsonb_build_object(gen_random_uuid(),'Extra'));
    raise exception 'Accepted another column';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  begin
    perform public.move_database_kanban_card(db,tab,board,b,editor,false,cols,todo,
      jsonb_build_object(status_id,'Unknown'));
    raise exception 'Accepted unknown status';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  token := (public.change_database_row(db,tab,editor,'lock',b)->>'lockToken')::uuid;
  begin
    perform public.move_database_kanban_card(db,tab,board,b,editor,false,cols,todo,todo);
    raise exception 'Moved locked card';
  exception when raise_exception then assert sqlerrm = 'DATABASE_ROW_LOCKED'; end;
  perform public.change_database_row(db,tab,editor,'release',b,token);
  update public.database_tables set row_access = jsonb_build_object(
    'userRead','{"mode":"own"}'::jsonb,'editorRead','{"mode":"own"}'::jsonb,
    'editorWrite',jsonb_build_object('mode','filter','filters',jsonb_build_array(
      jsonb_build_object('columnId',status_id,'operator','equals','value','Open'))))
    where id = tab;
  begin
    perform public.move_database_kanban_card(db,tab,board,done_card,editor,false,cols,done,done);
    raise exception 'Moved visible read-only card';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  begin
    perform public.move_database_kanban_card(db,tab,board,b,editor,false,cols,todo,done,done_card);
    raise exception 'Moved into forbidden lane';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  assert not exists(select from public.database_changes where table_id = tab);
  assert (select values = todo from public.database_rows where id = b);
  set local role authenticated;
  assert public.database_kanban_order(db,tab,board) = array[b,a,done_card];

  set local role service_role;
  update public.database_tables set row_access = null where id = tab;
  perform public.move_database_kanban_card(db,tab,board,b,editor,false,cols,todo,done,done_card,'test-agent');
  assert (select values = done from public.database_rows where id = b);
  assert (select count(*) = 1 and bool_and(agent_id = 'test-agent') from public.database_changes where row_id = b);
  perform public.move_database_kanban_card(db,tab,board,a,editor,false,cols,todo,cleared);
  assert (select values = '{}' from public.database_rows where id = a);
  insert into public.database_rows(id,table_id,owner_id,values) values (added,tab,editor,'{}');

  -- XRAG exports only custom boards, with a complete order including new rows.
  set local role authenticated;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',manager,
    'organization_roles','[{"organization_id":"boards","role":"workspace-admin"}]'::jsonb)::text,true);
  original := array[hidden,b,done_card,a,added];
  assert public.database_kanban_order(db,tab,board) = original;
  assert public.database_kanban_order(db,tab,second_board) = array[a,b,hidden,done_card,added];
  snapshot := public.xrag_database_snapshot(db)->'tables';
  assert snapshot#>'{0,kanbanOrders}' = jsonb_build_object(board,original);
  set local role service_role;
  begin
    perform xrag_import.replace_tables(db,jsonb_set(snapshot,array['0','kanbanOrders',board::text],'[]'));
    raise exception 'Accepted partial board';
  exception when raise_exception then assert sqlerrm = 'XRAG_INVALID_RESOURCE'; end;
  perform xrag_import.replace_tables(db,snapshot);
  set local role authenticated;
  assert public.database_kanban_order(db,tab,board) = original;
  set local role service_role;
  delete from public.database_rows where id = a;
  assert not exists(select from database_history.kanban_positions where row_id = a);
  perform public.set_database_views(db,tab,cols,boards,boards - 0);
  assert not exists(select from database_history.kanban_positions where view_id = board);
  reset role;
  delete from public.user_roles where user_id = manager;
  set local role authenticated;
  assert public.database_kanban_order(db,tab,second_board) is null;
end $$;
rollback;
