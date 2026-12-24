begin;

-- Only an opaque primary key and a database-scoped pulse enter the server
-- publication. In particular there is no realtime feed of managed auth data.
do $$
declare
  reader text;
begin
  assert exists(select from pg_publication_tables where pubname='supabase_realtime'
    and schemaname='public' and tablename='database_notifications'
    and attnames::text[] = array['id','database_id','generation']);
  assert not exists(select from pg_publication_tables where pubname='supabase_realtime'
    and (schemaname='auth' or tablename in ('database_revisions','workspace_databases',
      'database_rows','database_tables','database_changes','database_attachments','user_roles')));
  assert (select relrowsecurity from pg_class where oid='public.database_notifications'::regclass);
  assert not exists(select from pg_policies where schemaname='public' and tablename='database_notifications');
  foreach reader in array array['anon','authenticated','service_role'] loop
    assert not has_table_privilege(reader,'public.database_notifications',
      'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER');
    assert not has_any_column_privilege(reader,'public.database_notifications','INSERT,UPDATE,REFERENCES');
    assert has_any_column_privilege(reader,'public.database_notifications','SELECT') = (reader='service_role');
    assert not has_function_privilege(reader,'database_history.notify_database_readers()','EXECUTE');
    assert has_function_privilege(reader,'public.database_session_deadline()','EXECUTE') = (reader='authenticated');
  end loop;
end $$;

insert into public.organizations(id,name,description) values
  ('db-notify','Notify',''), ('db-notify-other','Other','');
insert into auth.users(id,email) values
  ('dc710000-0000-4000-8000-000000000001','notify@example.test'),
  ('dc710000-0000-4000-8000-000000000002','notify-other@example.test');

-- Assert both signals and quiet operations against the previous generation.
create function pg_temp.check_acl_pulse(expected boolean default true) returns void
  language plpgsql as $$
declare
  current_generation uuid;
begin
  select generation into strict current_generation from public.database_notifications where database_id is null;
  assert (current_generation is distinct from current_setting('test.acl_generation',true)::uuid) = expected;
  perform set_config('test.acl_generation',current_generation::text,true);
end $$;
select pg_temp.check_acl_pulse();

do $$
declare
  actor uuid := 'dc710000-0000-4000-8000-000000000001';
  sso_user uuid := 'dc710000-0000-4000-8000-000000000003';
  session uuid := 'dc710000-0000-4000-8000-000000000004';
begin
  insert into public.user_roles(user_id,role,organization_id) values (actor,'user','db-notify');
  perform pg_temp.check_acl_pulse();
  update public.user_roles set role='workspace-admin' where user_id=actor;
  perform pg_temp.check_acl_pulse();
  delete from public.user_roles where user_id=actor;
  perform pg_temp.check_acl_pulse();
  insert into public.user_roles(user_id,role,organization_id) values (actor,'editor','db-notify');
  perform pg_temp.check_acl_pulse();
  update public.organizations set auto_join=true where id='db-notify';
  perform pg_temp.check_acl_pulse();
  update public.organizations set saml_mapping_editor='Review' where id='db-notify';
  perform pg_temp.check_acl_pulse();
  update public.organizations set description='New mapping' where id='db-notify';
  perform pg_temp.check_acl_pulse();
  update public.organizations set name='Renamed' where id='db-notify';
  perform pg_temp.check_acl_pulse(false);

  insert into auth.sessions(id,user_id,created_at,updated_at) values(session,actor,now(),now());
  perform pg_temp.check_acl_pulse();
  update auth.sessions set updated_at=clock_timestamp(),not_after=not_after where id=session;
  update auth.users set updated_at=clock_timestamp(),raw_app_meta_data='{"other":true}' where id=actor;
  perform pg_temp.check_acl_pulse(false);
  update auth.sessions set not_after='2099-01-01 00:00:00.123456+00' where id=session;
  perform pg_temp.check_acl_pulse();

  insert into auth.users(id,email,raw_app_meta_data,is_sso_user)
    values(sso_user,'notify-sso@example.test','{"provider":"sso:example"}',true);
  perform pg_temp.check_acl_pulse();
  insert into auth.identities(user_id,provider_id,provider,identity_data,created_at,updated_at)
    values(sso_user,'notify-sso','sso:example','{}',now(),now());
  perform pg_temp.check_acl_pulse();
  update auth.identities set identity_data='{"custom_claims":{"groups":["Review"]}}' where user_id=sso_user;
  perform pg_temp.check_acl_pulse();
  update auth.identities set updated_at=clock_timestamp() where user_id=sso_user;
  perform pg_temp.check_acl_pulse();
  update auth.users set raw_app_meta_data='{"provider":"sso:changed"}' where id=sso_user;
  perform pg_temp.check_acl_pulse();
  update auth.users set banned_until=now()+interval '1 hour' where id=sso_user;
  perform pg_temp.check_acl_pulse();
  update auth.users set deleted_at=now() where id=sso_user;
  perform pg_temp.check_acl_pulse();
  delete from auth.identities where user_id=sso_user;
  perform pg_temp.check_acl_pulse();
  delete from auth.users where id=sso_user;
  perform pg_temp.check_acl_pulse();
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"dc710000-0000-4000-8000-000000000001"}';
do $$ begin assert public.database_session_deadline() is null; end $$;
set local request.jwt.claims = '{"sub":"dc710000-0000-4000-8000-000000000002","session_id":"dc710000-0000-4000-8000-000000000004"}';
do $$ begin assert public.database_session_deadline() = 0; end $$;
set local request.jwt.claims = '{"sub":"dc710000-0000-4000-8000-000000000001","session_id":"dc710000-0000-4000-8000-000000000004"}';
do $$ begin assert public.database_session_deadline() = 4070908800123; end $$;
reset role;
update auth.sessions set not_after=null where id='dc710000-0000-4000-8000-000000000004';
select pg_temp.check_acl_pulse();
set local role authenticated;
do $$ begin assert public.database_session_deadline() is null; end $$;
reset role;
delete from auth.sessions where id='dc710000-0000-4000-8000-000000000004';
select pg_temp.check_acl_pulse();
set local role authenticated;
do $$ begin assert public.database_session_deadline() = 0; end $$;
reset role;

insert into public.workspace_databases(id,name,organization_id) values
  ('dc710000-0000-4000-8000-000000000010','First','db-notify'),
  ('dc710000-0000-4000-8000-000000000011','Second','db-notify');
set local request.jwt.claims = '{"sub":"dc710000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"db-notify","role":"editor"}]}';
do $$
declare
  db uuid := 'dc710000-0000-4000-8000-000000000010';
  other uuid := 'dc710000-0000-4000-8000-000000000011';
  actor uuid := 'dc710000-0000-4000-8000-000000000001';
  tab uuid := gen_random_uuid();
  item uuid := gen_random_uuid();
  hidden uuid := gen_random_uuid();
  original public.database_notifications;
  untouched public.database_notifications;
  pulse uuid;
  grid text;
  sdk text;
  token uuid;
begin
  select * into strict original from public.database_notifications where database_id=db;
  select * into strict untouched from public.database_notifications where database_id=other;
  update public.workspace_databases set name='New name' where id=db;
  select generation into strict pulse from public.database_notifications where database_id=db;
  assert pulse <> original.generation;
  update public.workspace_databases set organization_id='db-notify-other' where id=db;
  assert (select generation<>pulse from public.database_notifications where database_id=db);
  update public.workspace_databases set organization_id='db-notify' where id=db;
  select generation into strict pulse from public.database_notifications where database_id=db;
  update public.workspace_databases set revision=gen_random_uuid() where id=db;
  assert (select generation<>pulse from public.database_notifications where database_id=db);
  insert into public.database_tables(id,database_id,name,own_rows_only) values(tab,db,'Private',true);
  insert into public.database_rows(id,table_id,owner_id) values(item,tab,actor),(hidden,tab,null);
  grid := public.database_visible_revision(db);
  sdk := public.database_visible_revision(db,tab);
  token := (public.change_database_row(db,tab,actor,'lock',item)->>'lockToken')::uuid;
  assert public.database_visible_revision(db) <> grid;
  assert public.database_visible_revision(db,tab) = sdk;
  grid := public.database_visible_revision(db);
  select generation into strict pulse from public.database_notifications where database_id=db;
  perform public.renew_database_row_lock(db,tab,actor,item,token);
  assert (select generation=pulse from public.database_notifications where database_id=db);
  assert public.database_visible_revision(db) = grid;
  -- The grid has its own expiry timer. Rechecking on an unrelated hidden
  -- edit must not expose the time of that edit.
  update public.database_rows set lock_expires_at=now()-interval '1 minute' where id=item;
  perform public.change_database_row(db,tab,actor,'lock',hidden,p_workspace_admin=>true);
  assert public.database_visible_revision(db) = grid;
  assert public.database_visible_revision(db,tab) = sdk;
  perform public.change_database_row(db,tab,actor,'lock',item);
  assert public.database_visible_revision(db) <> grid;
  assert public.database_visible_revision(db,tab) = sdk;
  select generation into strict pulse from public.database_notifications where database_id=db;
  set constraints public.notify_database_lease immediate;
  assert (select generation=pulse from public.database_notifications where database_id=db),
    'a lease RPC must not generate a second pulse';
  delete from public.workspace_databases where id=db;
  assert (select generation<>pulse and id=original.id from public.database_notifications where database_id=db);
  assert (select n=untouched from public.database_notifications n where database_id=other);
  perform pg_temp.check_acl_pulse(false);
  begin
    delete from public.database_notifications where database_id=db;
    raise exception 'notification deleted';
  exception when raise_exception then assert sqlerrm='DATABASE_NOTIFICATION_RETAINED'; end;
end $$;
set local role service_role;
do $$ begin assert exists(select from public.database_notifications where database_id is null); end $$;
rollback;
