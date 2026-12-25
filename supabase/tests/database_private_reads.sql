-- Test both the raw PostgREST grants and the user-scoped projections.
begin;
insert into public.organizations(id,name,description) values ('projection','Projection','');
insert into auth.users(id,email) values
 ('d7300000-0000-4000-8000-000000000001','projection-user@example.test'),
 ('d7300000-0000-4000-8000-000000000002','projection-editor@example.test'),
 ('d7300000-0000-4000-8000-000000000003','projection-manager@example.test');
insert into public.user_roles(user_id,role,organization_id) values
 ('d7300000-0000-4000-8000-000000000001','user','projection'),
 ('d7300000-0000-4000-8000-000000000002','editor','projection'),
 ('d7300000-0000-4000-8000-000000000003','workspace-admin','projection');
insert into public.workspace_databases(id,name,organization_id) values
 ('d7300000-0000-4000-8000-000000000010','Posts','projection');
insert into public.database_tables(id,database_id,name,columns,row_access) values
 ('d7300000-0000-4000-8000-000000000011','d7300000-0000-4000-8000-000000000010','Private',
 '[{"id":"d7300000-0000-4000-8000-000000000031","name":"State","type":"text"}]',
 '{"editorRead":{"mode":"all"},"editorWrite":{"mode":"own"},"userRead":{"mode":"filter",
   "filters":[{"columnId":"d7300000-0000-4000-8000-000000000031","operator":"notEquals","value":"internal"}]}}'),
 ('d7300000-0000-4000-8000-000000000012','d7300000-0000-4000-8000-000000000010','Legacy',
 '[{"id":"d7300000-0000-4000-8000-000000000032","name":"Link","type":"link","targetTableId":"d7300000-0000-4000-8000-000000000011"}]',null);
insert into public.database_rows(id,table_id,owner_id,values) values
 ('d7300000-0000-4000-8000-000000000021','d7300000-0000-4000-8000-000000000011','d7300000-0000-4000-8000-000000000002',
 '{"d7300000-0000-4000-8000-000000000031":"internal"}'),
 ('d7300000-0000-4000-8000-000000000022','d7300000-0000-4000-8000-000000000012',null,
 '{"d7300000-0000-4000-8000-000000000032":"d7300000-0000-4000-8000-000000000021"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"d7300000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"projection","role":"user"}]}';
do $$
declare
  db uuid := 'd7300000-0000-4000-8000-000000000010';
  tab uuid := 'd7300000-0000-4000-8000-000000000011';
begin
  assert not has_column_privilege('authenticated','public.database_tables','row_access','SELECT');
  assert not has_column_privilege('authenticated','public.database_rows','values','SELECT');
  assert not has_column_privilege('authenticated','public.workspace_databases','revision','SELECT');
  assert not has_any_column_privilege('anon','public.visible_database_rows','SELECT');
  assert not has_function_privilege('anon','public.database_visible_revision(uuid,uuid)','EXECUTE');
  assert not exists(select from pg_publication_tables where pubname='supabase_realtime' and tablename='database_revisions');
  assert (select revision is null from public.visible_workspace_databases where id=db);
  assert (select row_access is null and access_modes->>'userRead'='filter' and access_modes->>'showOwner'='true'
    from public.visible_database_tables where id=tab);
  assert (select count(*)=1 and bool_and(values='{}' and not can_write)
    from public.visible_database_rows where database_id=db);
  assert public.database_visible_revision(db,gen_random_uuid()) is null;
  assert public.database_visible_revision(db) ~ '^[0-9a-f]{64}\.[0-9a-f]{64}$';
  perform set_config('test.previous',public.database_visible_revision(db),true);
  perform set_config('test.tab',public.database_visible_revision(db,tab),true);
end $$;
reset role;
update public.database_rows set lock_user_id=owner_id,lock_expires_at=now()+interval '60 seconds'
 where id='d7300000-0000-4000-8000-000000000021';
update public.workspace_databases set revision=gen_random_uuid() where organization_id='projection';
set local role authenticated;
do $$ begin
  assert public.database_visible_revision('d7300000-0000-4000-8000-000000000010')=current_setting('test.previous');
  assert public.database_visible_revision('d7300000-0000-4000-8000-000000000010',
    'd7300000-0000-4000-8000-000000000011')=current_setting('test.tab');
end $$;
set local request.jwt.claims = '{"sub":"d7300000-0000-4000-8000-000000000002","organization_roles":[{"organization_id":"projection","role":"editor"}]}';
do $$ begin
  assert (select row_access is null from public.visible_database_tables where id='d7300000-0000-4000-8000-000000000011');
  assert (select can_write from public.visible_database_rows where id='d7300000-0000-4000-8000-000000000021');
  assert (select values->>'d7300000-0000-4000-8000-000000000032'='d7300000-0000-4000-8000-000000000021'
    from public.visible_database_rows where id='d7300000-0000-4000-8000-000000000022');
end $$;
set local request.jwt.claims = '{"sub":"d7300000-0000-4000-8000-000000000003","organization_roles":[{"organization_id":"projection","role":"workspace-admin"}]}';
do $$ begin
  assert (select revision is not null from public.visible_workspace_databases where organization_id='projection');
  assert (select row_access#>>'{userRead,filters,0,value}'='internal'
    from public.visible_database_tables where id='d7300000-0000-4000-8000-000000000011');
end $$;

reset role;
update public.database_rows set values='{"d7300000-0000-4000-8000-000000000031":"public"}'
 where id='d7300000-0000-4000-8000-000000000021';
set local role authenticated;
set local request.jwt.claims = '{"sub":"d7300000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"projection","role":"user"}]}';
do $$ declare revision text := public.database_visible_revision('d7300000-0000-4000-8000-000000000010'); begin
  assert split_part(revision,'.',1)=split_part(current_setting('test.previous'),'.',1);
  assert split_part(revision,'.',2)<>split_part(current_setting('test.previous'),'.',2);
  assert (select count(*)=2 from public.visible_database_rows where database_id='d7300000-0000-4000-8000-000000000010');
end $$;
reset role;
update public.database_tables set row_access=jsonb_set(row_access,'{userRead}','{"mode":"none"}')
 where id='d7300000-0000-4000-8000-000000000011';
set local role authenticated;
do $$ begin
  assert split_part(public.database_visible_revision('d7300000-0000-4000-8000-000000000010'),'.',1)
    <>split_part(current_setting('test.previous'),'.',1);
end $$;
reset role;
delete from public.user_roles where organization_id='projection' and role='user';
set local role authenticated;
do $$ begin
  assert public.authorize('user','projection'), 'the token still includes the revoked role';
  assert public.database_visible_revision('d7300000-0000-4000-8000-000000000010') is null;
  assert not exists(select from public.workspace_databases where organization_id='projection');
  assert not exists(select from public.database_tables where database_id='d7300000-0000-4000-8000-000000000010');
  assert not exists(select id from public.database_rows where id='d7300000-0000-4000-8000-000000000022');
  assert not exists(select from public.visible_database_rows where database_id='d7300000-0000-4000-8000-000000000010');
end $$;

-- Existing membership through auto-join must not hide a changed SSO mapping.
reset role;
insert into auth.users(id,email,raw_app_meta_data,is_sso_user)
 values ('d7300000-0000-4000-8000-000000000004','projection-sso@example.test','{"provider":"sso:example"}',true);
insert into auth.identities(user_id,provider_id,provider,identity_data,created_at,updated_at)
 values ('d7300000-0000-4000-8000-000000000004','projection-sso','sso:example',
   '{"custom_claims":{"groups":["Review"]}}',now()-interval '1 hour',now()-interval '1 hour');
update public.organizations set auto_join=true where id='projection';
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object(
 'sub','d7300000-0000-4000-8000-000000000004','iat',extract(epoch from clock_timestamp()),
 'organization_roles','[{"organization_id":"projection","role":"user"}]'::jsonb)::text,true);
do $$ begin
  assert exists(select from public.workspace_databases where organization_id='projection');
end $$;
reset role;
update public.organizations set saml_mapping_editor='Review' where id='projection';
set local role authenticated;
do $$ begin
  assert not exists(select from public.workspace_databases where organization_id='projection');
end $$;
rollback;
