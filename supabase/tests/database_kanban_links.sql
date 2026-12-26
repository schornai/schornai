begin;
insert into public.organizations(id,name,description) values ('linked-board','Kanban','');
do $$
declare
  db uuid := gen_random_uuid();
  other_db uuid := gen_random_uuid();
  cards uuid := gen_random_uuid();
  teams uuid := gen_random_uuid();
  foreign_teams uuid := gen_random_uuid();
  board uuid := gen_random_uuid();
  link uuid := gen_random_uuid();
  published uuid := gen_random_uuid();
  editor uuid := gen_random_uuid();
  first_team uuid := 'ab000000-0000-4000-8000-000000000001';
  second_team uuid := gen_random_uuid();
  private_team uuid := gen_random_uuid();
  other_team uuid := gen_random_uuid();
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  cols jsonb := jsonb_build_array(jsonb_build_object(
    'id',link,'type','link','name','Team','targetTableId',teams));
  views jsonb := jsonb_build_array(jsonb_build_object(
    'id',board,'name','Work','kind','kanban','groupColumnId',link));
  first_lane jsonb := jsonb_build_object(link,first_team);
  second_lane jsonb := jsonb_build_object(link,second_team);
  redacted jsonb := jsonb_build_object(link,private_team);
  cleared jsonb := jsonb_build_object(link,null);
  invalid jsonb;
  start_order uuid[];
begin
  insert into auth.users(id,email) values (editor,'linked-editor@example.test');
  insert into public.user_roles(user_id,role,organization_id) values (editor,'editor','linked-board');
  insert into public.workspace_databases(id,name,organization_id)
    values (db,'Tasks','linked-board'),(other_db,'Other','linked-board');
  insert into public.database_tables(id,database_id,name,columns,views)
    values (cards,db,'Work',cols,views),(foreign_teams,other_db,'Teams','[]','[]');
  -- The editor may read published teams but cannot edit any team.
  insert into public.database_tables(id,database_id,name,columns,row_access)
    values (teams,db,'Teams',jsonb_build_array(jsonb_build_object(
      'id',published,'name','Published','type','checkbox')),jsonb_build_object(
      'userRead','{"mode":"none"}'::jsonb,'editorWrite','{"mode":"none"}'::jsonb,
      'editorRead',jsonb_build_object('mode','filter','filters',jsonb_build_array(
        jsonb_build_object('columnId',published,'operator','equals','value',true)))));
  insert into public.database_rows(id,table_id,values) values
    (first_team,teams,jsonb_build_object(published,true)),
    (second_team,teams,jsonb_build_object(published,true)),
    (private_team,teams,jsonb_build_object(published,false)),(other_team,foreign_teams,'{}');
  insert into public.database_rows(id,table_id,values,created_at) values
    (a,cards,'{}','2026-01-01'),(b,cards,redacted,'2026-01-02'),(c,cards,first_lane,'2026-01-03');

  set local role authenticated;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',editor,
    'organization_roles','[{"organization_id":"linked-board","role":"editor"}]'::jsonb)::text,true);
  assert not exists(select from public.visible_database_rows where id=private_team);
  assert (select values='{}' from public.visible_database_rows where id=b);
  assert public.database_kanban_order(db,cards,board) = array[a,b,c];
  set local role service_role;
  -- Hidden targets, foreign tables, guessed IDs and malformed values are indistinguishable.
  foreach invalid in array array[redacted,jsonb_build_object(link,other_team),jsonb_build_object(link,c),
      jsonb_build_object(link,gen_random_uuid()),jsonb_build_object(link,upper(first_team::text)),
      jsonb_build_object(link,'invalid'),jsonb_build_object(link,true),'{}'::jsonb] loop
    begin
      perform public.move_database_kanban_card(db,cards,board,a,editor,false,cols,'{}',invalid);
      raise exception 'Accepted an invalid destination';
    exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  end loop;
  -- The editor sees both a and b as unassigned, whether used as source or anchor.
  perform public.move_database_kanban_card(db,cards,board,b,editor,false,cols,'{}',cleared,a);
  assert database_history.kanban_order((select t from public.database_tables t where t.id=cards),
    board,editor,'editor') = array[b,a,c];
  perform public.move_database_kanban_card(db,cards,board,a,editor,false,cols,'{}',cleared,b);
  assert (select values=redacted from public.database_rows where id=b);
  assert not exists(select from public.database_changes where table_id=cards);
  begin
    perform public.move_database_kanban_card(db,cards,board,a,editor,false,cols,'{}',first_lane,b);
    raise exception 'Accepted anchor outside destination';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;

  -- Assign to an empty lane, move to a populated one, reorder and then clear.
  perform public.move_database_kanban_card(db,cards,board,a,editor,false,cols,'{}',second_lane);
  assert (select values=second_lane from public.database_rows where id=a);
  perform public.move_database_kanban_card(db,cards,board,a,editor,false,cols,second_lane,first_lane,c);
  assert (select values=first_lane from public.database_rows where id=a);
  set local role authenticated;
  assert public.database_kanban_order(db,cards,board) = array[b,a,c];
  set local role service_role;
  perform public.move_database_kanban_card(db,cards,board,c,editor,false,cols,first_lane,first_lane,a);
  assert not exists(select from public.database_changes where row_id=c);
  perform public.move_database_kanban_card(db,cards,board,a,editor,false,cols,first_lane,cleared,b);
  assert (select values='{}' from public.database_rows where id=a);
  assert (select count(*)=3 from public.database_changes where row_id=a);
  set local role authenticated;
  start_order := public.database_kanban_order(db,cards,board);
  assert start_order = array[a,b,c];

  -- A post-image denial must roll back both the new link and the card's position.
  set local role service_role;
  update public.database_tables set row_access=jsonb_build_object(
    'userRead','{"mode":"all"}'::jsonb,'editorRead','{"mode":"all"}'::jsonb,
    'editorWrite',jsonb_build_object('mode','filter','filters',jsonb_build_array(
      jsonb_build_object('columnId',link,'operator','equals','value',first_team)))) where id=cards;
  begin
    perform public.move_database_kanban_card(db,cards,board,c,editor,false,cols,first_lane,cleared,a);
    raise exception 'Accepted forbidden post-image';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  assert (select values=first_lane from public.database_rows where id=c);
  set local role authenticated;
  assert public.database_kanban_order(db,cards,board) = start_order;

  -- Even an administrator cannot use a link configured for a different database.
  set local role service_role;
  cols := jsonb_set(cols,'{0,targetTableId}',to_jsonb(foreign_teams));
  update public.database_tables set columns=cols,row_access=null where id=cards;
  begin
    perform public.move_database_kanban_card(db,cards,board,a,editor,true,cols,'{}',jsonb_build_object(link,other_team));
    raise exception 'Accepted a foreign target table';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  -- A link to a different row in the source table is a valid lane.
  cols := jsonb_set(cols,'{0,targetTableId}',to_jsonb(cards));
  update public.database_tables set columns=cols where id=cards;
  perform public.move_database_kanban_card(db,cards,board,a,editor,false,cols,'{}',jsonb_build_object(link,c));
  assert (select values=jsonb_build_object(link,c) from public.database_rows where id=a);
end $$;
rollback;
