-- Run as postgres against the disposable migration database. The same row IDs
-- are queried again under each caller's RLS identity, including via a direct ID.
begin;
insert into public.organizations(id,name,description) values ('review-test','Reviews','');
insert into auth.users(id,email) values
  ('d8300000-0000-4000-8000-000000000001','author@example.test'),
  ('d8300000-0000-4000-8000-000000000002','reviewer@example.test'),
  ('d8300000-0000-4000-8000-000000000003','manager@example.test'),
  ('d8300000-0000-4000-8000-000000000004','reader@example.test');
insert into public.user_roles(user_id,role,organization_id) values
  ('d8300000-0000-4000-8000-000000000001','editor','review-test'),
  ('d8300000-0000-4000-8000-000000000002','editor','review-test'),
  ('d8300000-0000-4000-8000-000000000003','workspace-admin','review-test'),
  ('d8300000-0000-4000-8000-000000000004','user','review-test');
insert into public.chatbots(id,organization_id,name,description,roles,config)
  values ('review-bot','review-test','Reviews','','[]','{}');
set local role service_role;

-- Cross-check SQL precedence against both forms, including every truth
-- assignment. The editor uses the same cases in database-row-filters.test.ts.
do $$
declare
  person uuid := gen_random_uuid();
  cols jsonb := '[{"id":"x","type":"checkbox"},{"id":"y","type":"checkbox"},{"id":"z","type":"checkbox"},{"id":"a","type":"checkbox"}]';
  plain jsonb := '{"mode":"filter","filters":[
    {"columnId":"x","operator":"equals","value":true},
    {"columnId":"y","operator":"equals","value":true},
    {"columnId":"z","operator":"equals","join":"or","value":true},
    {"columnId":"a","operator":"equals","value":true}]}';
  grouped jsonb := jsonb_set(jsonb_set(plain,'{filters,1,open}','1'),'{filters,2,close}','1');
  nested jsonb := jsonb_set(jsonb_set(grouped,'{filters,1,open}','2'),'{filters,3,close}','1');
  x boolean;
  y boolean;
  z boolean;
  a boolean;
  cells jsonb;
begin
  perform database_access.validate_rule(nested,cols);
  for i in 0..15 loop
    x := i & 8 <> 0;
    y := i & 4 <> 0;
    z := i & 2 <> 0;
    a := i & 1 <> 0;
    cells := jsonb_build_object('x',x,'y',y,'z',z,'a',a);
    assert database_access.matches(plain,cols,cells,null,person) = ((x and y) or (z and a));
    assert database_access.matches(grouped,cols,cells,null,person) = (x and (y or z) and a);
    assert database_access.matches(nested,cols,cells,null,person) = (x and ((y or z) and a));
  end loop;
  assert database_access.matches_cell('text',to_jsonb(upper(person::text)),'{"operator":"isCurrentUser"}',person);
  assert not database_access.matches_cell('text',null,'{"operator":"isNotCurrentUser"}',person);
  assert database_access.matches_cell('text','"Äpfel"','{"operator":"contains","value":"äP"}',person);
  assert database_access.matches_cell('select','["Action","Drama"]','{"operator":"equals","value":"Drama"}',person);
  assert not database_access.matches_cell('select','["Drama"]','{"operator":"equals","value":"drama"}',person);
  assert database_access.matches_cell('time','"15:00"','{"operator":"equals","value":"15:00:00"}',person);
  assert database_access.matches_cell('rating','4.5','{"operator":"gte","value":4}',person);
  assert database_access.matches_cell('date','"2026-03-01"','{"operator":"lt","value":"2026-04-01"}',person);
  assert not database_access.matches_cell('attachment','[{"name":"a.pdf"},{"name":"B.PNG"}]',
    '{"operator":"notContains","value":".png"}',person);
  assert not database_access.matches_cell('select','[]','{"operator":"notEquals","value":"Drama"}',person);
end $$;

do $$
declare
  author uuid := 'd8300000-0000-4000-8000-000000000001';
  reviewer uuid := 'd8300000-0000-4000-8000-000000000002';
  manager uuid := 'd8300000-0000-4000-8000-000000000003';
  reader uuid := 'd8300000-0000-4000-8000-000000000004';
  db uuid := 'd8300000-0000-4000-8000-000000000010';
  tab uuid := 'd8300000-0000-4000-8000-000000000011';
  draft uuid := 'd8300000-0000-4000-8000-000000000012';
  other uuid := 'd8300000-0000-4000-8000-000000000013';
  published uuid := 'd8300000-0000-4000-8000-000000000014';
  links uuid := gen_random_uuid();
  link uuid := gen_random_uuid();
  state uuid := gen_random_uuid();
  body uuid := gen_random_uuid();
  cols jsonb := jsonb_build_array(
    jsonb_build_object('id',state,'type','checkbox','name','Published'),
    jsonb_build_object('id',body,'type','text','name','Title'));
  refs jsonb := jsonb_build_array(jsonb_build_object('id',link,'type','link','name','Review','targetTableId',tab));
  own jsonb := '{"columnId":"$owner","operator":"isCurrentUser"}';
  live jsonb := jsonb_build_object('columnId',state,'operator','equals','value',true);
  rules jsonb := jsonb_build_object(
    'userRead',jsonb_build_object('mode','filter','filters',jsonb_build_array(live)),
    'editorRead',jsonb_build_object('mode','filter','filters',jsonb_build_array(live,own || '{"join":"or"}')),
    'editorWrite',jsonb_build_object('mode','filter','filters',jsonb_build_array(own,live || '{"value":false}')));
  hidden jsonb := jsonb_build_object(state,false,body,'Draft');
  bad jsonb;
  token uuid;
  edit uuid;
  op text;
begin
  insert into public.workspace_databases(id,name,organization_id) values(db,'Entries','review-test');
  insert into public.database_tables(id,database_id,name,columns,row_access)
    values(tab,db,'Reviews',cols,rules),(links,db,'Links',refs,null);
  insert into public.automations(user_id,agent_id,name,message,trigger,enabled)
    values(reader,'review-bot','Review','Check',jsonb_build_object(
        'type','database','databaseId',db,'tableId',tab,'events','["created"]'::jsonb),true);

  perform public.change_database_row(db,tab,author,'add',draft,null,hidden,cols);
  perform public.change_database_row(db,tab,reviewer,'add',other,null,hidden,cols);
  perform public.change_database_row(db,tab,manager,'add',published,null,jsonb_build_object(state,true),cols,
    p_workspace_admin=>true);
  token := (public.change_database_row(db,tab,author,'lock',draft)->>'lockToken')::uuid;
  perform public.renew_database_row_lock(db,tab,author,draft,token);
  begin
    perform public.change_database_row(db,tab,author,'update',draft,token,jsonb_build_object(state,true),cols);
    raise exception 'editor could self-publish';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  assert (select values=hidden and lock_token=token from public.database_rows where id=draft);
  assert (select count(*)=3 from public.database_changes where table_id=tab);
  edit := (public.change_database_row(db,tab,author,'update',draft,token,jsonb_build_object(body,'New'),cols)->>'changeId')::uuid;
  assert (select values->>body::text='New' from public.database_rows where id=draft);

  foreach op in array array['lock','delete','update'] loop
    begin
      perform public.change_database_row(db,tab,author,op,other,null,hidden,cols);
      raise exception 'foreign write succeeded';
    exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
    begin
      perform public.change_database_row(db,tab,author,op,published,null,hidden,cols);
      raise exception 'readable row was writable';
    exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  end loop;
  begin
    perform public.change_database_row(db,tab,author,'add',gen_random_uuid(),null,jsonb_build_object(state,true),cols);
    raise exception 'unauthorized insert succeeded';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  begin
    perform public.change_database_row(db,tab,author,'undo',draft,null,'{}',cols,p_undo_of=>edit);
    raise exception 'filtered editor used history';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  begin
    perform public.change_database_row(db,links,author,'add',gen_random_uuid(),null,jsonb_build_object(link,other),refs);
    raise exception 'invisible link succeeded';
  exception when raise_exception then assert sqlerrm='DATABASE_INVALID_LINK'; end;
  perform public.change_database_row(db,links,author,'add',gen_random_uuid(),null,jsonb_build_object(link,published),refs);

  foreach bad in array array[
    rules - 'editorRead',rules || '{"userRead":{"mode":"invalid"}}',
    jsonb_set(rules,'{editorRead,filters}','[]'),
    jsonb_set(rules,'{editorRead,filters,0,open}','1'),
    jsonb_set(rules,'{editorRead,filters,0,value}','"true"'),
    jsonb_set(rules,'{editorRead,filters,1,join}','"xor"'),
    jsonb_set(rules,'{editorRead,filters,1,columnId}','"missing"')
  ] loop
    begin
      update public.database_tables set row_access=bad where id=tab;
      raise exception 'invalid rule saved';
    exception when raise_exception then assert sqlerrm='DATABASE_INVALID_ROW_ACCESS'; end;
  end loop;
  begin
    update public.database_tables set columns=cols - 0 where id=tab;
    raise exception 'column in access rule disappeared';
  exception when raise_exception then assert sqlerrm='DATABASE_INVALID_ROW_ACCESS'; end;
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d8300000-0000-4000-8000-000000000004","organization_roles":[{"organization_id":"review-test","role":"user"},{"organization_id":"other","role":"editor"}]}';
do $$ begin
  assert (select count(id)=1 and bool_and(id='d8300000-0000-4000-8000-000000000014')
    from public.database_rows where table_id='d8300000-0000-4000-8000-000000000011');
  assert not exists (select from public.database_rows where id='d8300000-0000-4000-8000-000000000012');
  assert (select count(id)=1 from public.automation_runs where event->>'tableId'='d8300000-0000-4000-8000-000000000011');
  assert not has_column_privilege('authenticated','public.database_tables','row_access','update');
end $$;
set local request.jwt.claims = '{"sub":"d8300000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"review-test","role":"editor"}]}';
do $$ begin
  assert (select count(id)=2 and bool_and(id<>'d8300000-0000-4000-8000-000000000013')
    from public.database_rows where table_id='d8300000-0000-4000-8000-000000000011');
end $$;
set local request.jwt.claims = '{"sub":"d8300000-0000-4000-8000-000000000003","organization_roles":[{"organization_id":"review-test","role":"workspace-admin"}]}';
do $$ begin
  assert (select count(id)=3 from public.database_rows where table_id='d8300000-0000-4000-8000-000000000011');
end $$;
reset role;
delete from public.user_roles where organization_id='review-test' and role='workspace-admin';
set local role authenticated;
do $$ begin
  assert not exists (select from public.database_rows where table_id='d8300000-0000-4000-8000-000000000011');
end $$;

set local role service_role;
do $$
declare
  author uuid := 'd8300000-0000-4000-8000-000000000001';
  db uuid := 'd8300000-0000-4000-8000-000000000010';
  tab uuid := 'd8300000-0000-4000-8000-000000000011';
  draft uuid := 'd8300000-0000-4000-8000-000000000012';
  token uuid;
begin
  token := (public.change_database_row(db,tab,author,'lock',draft)->>'lockToken')::uuid;
  update public.database_tables set row_access='{"editorRead":{"mode":"none"},"editorWrite":{"mode":"all"},"userRead":{"mode":"own"}}' where id=tab;
  assert (select lock_token is null from public.database_rows where id=draft);
  begin
    perform public.renew_database_row_lock(db,tab,author,draft,token);
    raise exception 'lease renewed after revocation';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  begin
    perform public.change_database_row(db,tab,author,'delete',draft);
    raise exception 'write bypassed read rule';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  update public.database_tables set row_access='{"editorRead":{"mode":"all"},"editorWrite":{"mode":"own"},"userRead":{"mode":"none"}}' where id=tab;
  perform public.change_database_row(db,tab,author,'delete',draft);
  begin
    perform public.change_database_row(db,tab,author,'delete','d8300000-0000-4000-8000-000000000013');
    raise exception 'editor deleted another creator’s row';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
end $$;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d8300000-0000-4000-8000-000000000004","organization_roles":[{"organization_id":"review-test","role":"user"},{"organization_id":"other","role":"editor"}]}';
do $$ begin
  assert not exists (select from public.database_rows where table_id='d8300000-0000-4000-8000-000000000011');
  assert not exists (select from public.automation_runs where event->>'tableId'='d8300000-0000-4000-8000-000000000011');
end $$;
set local role service_role;
update public.database_tables set row_access='{"editorRead":{"mode":"own"},"editorWrite":{"mode":"all"},"userRead":{"mode":"all"}}'
  where id='d8300000-0000-4000-8000-000000000011';
set local role authenticated;
set local request.jwt.claims = '{"sub":"d8300000-0000-4000-8000-000000000002","organization_roles":[{"organization_id":"review-test","role":"user"}]}';
do $$ begin
  assert (select count(id)=1 and bool_and(owner_id=auth.uid()) from public.database_rows
    where table_id='d8300000-0000-4000-8000-000000000011');
end $$;
reset role;
update public.user_roles set role='user' where user_id='d8300000-0000-4000-8000-000000000002';
set local role authenticated;
set local request.jwt.claims = '{"sub":"d8300000-0000-4000-8000-000000000002","organization_roles":[{"organization_id":"review-test","role":"editor"}]}';
do $$ begin
  assert not exists(select from public.database_rows where table_id='d8300000-0000-4000-8000-000000000011');
end $$;
rollback;
