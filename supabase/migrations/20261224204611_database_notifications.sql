-- A server-only wake-up, never an authorization decision. Each subscriber
-- must compare database_visible_revision under the listener's own claims.
-- Keep an independent row per database: unrelated edits must not contend on
-- a global counter. NULL is reserved for rechecking all live permissions.
create table public.database_notifications (
  id uuid primary key default gen_random_uuid(),
  database_id uuid unique nulls not distinct,
  generation uuid not null default gen_random_uuid()
);
alter table public.database_notifications enable row level security;
revoke all on public.database_notifications from public, anon, authenticated, service_role;
grant select on public.database_notifications to service_role;

-- Realtime cannot apply RLS to DELETE. There is intentionally no foreign key
-- or cascade, even after a database is removed. The replica identity is an
-- opaque, stable key, unrelated to either a database or an account.
create function database_history.retain_notification() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  raise exception 'DATABASE_NOTIFICATION_RETAINED';
end $$;
revoke all on function database_history.retain_notification() from public, anon, authenticated, service_role;
create trigger retain_database_notification before delete or truncate on public.database_notifications
  for each statement execute function database_history.retain_notification();

-- Auth and application writers have no privileges on the feed. Keep this
-- function private and never copy any row data or claims from the source.
create function database_history.notify_database_readers() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  if tg_table_schema = 'public' and tg_table_name in ('database_revisions','workspace_databases') then
    target := case when tg_op = 'DELETE' then old.id else new.id end;
  elsif tg_table_schema = 'public' and tg_table_name = 'database_rows' then
    -- Normal lease RPCs rotate the revision before commit. Only direct
    -- repairs without a pulse in this transaction need the fallback.
    select t.database_id into target from public.database_tables t where t.id = new.table_id;
    if target is null or exists (
      select from public.database_notifications n
      where n.database_id = target and n.xmin = pg_current_xact_id()::xid
    ) then return null; end if;
  end if;
  insert into public.database_notifications(database_id) values (target)
    on conflict (database_id) do update set generation = excluded.generation;
  return null;
end $$;
revoke all on function database_history.notify_database_readers() from public, anon, authenticated, service_role;

create trigger notify_database_revision after insert or update or delete on public.database_revisions
  for each row execute function database_history.notify_database_readers();
-- Defer only actual changes to the lock identity. Renewals update the
-- expiration timestamp alone and must never wake subscribers.
create constraint trigger notify_database_lease after update of lock_user_id,lock_name,lock_avatar_url,lock_token
  on public.database_rows deferrable initially deferred for each row
  when ((old.lock_user_id,old.lock_name,old.lock_avatar_url,old.lock_token) is distinct from
        (new.lock_user_id,new.lock_name,new.lock_avatar_url,new.lock_token))
  execute function database_history.notify_database_readers();
-- Normal saves rotate revision and have already signalled through the trigger
-- above. Include metadata-only changes even if the revision was left alone.
create trigger notify_database_metadata after update of organization_id,name,description,color,icon
  on public.workspace_databases for each row
  when (old.revision = new.revision and
    (old.organization_id,old.name,old.description,old.color,old.icon) is distinct from
    (new.organization_id,new.name,new.description,new.color,new.icon))
  execute function database_history.notify_database_readers();

-- Existing invalidation triggers already write admin_changes for every
-- user_roles update/removal and every workspace mapping or auto_join change,
-- including SAML admin mappings in description. Observe those once, plus
-- newly assigned roles and workspace creation/removal.
create trigger notify_database_membership after insert or update or delete on database_history.admin_changes
  for each row execute function database_history.notify_database_readers();
create trigger notify_database_grant after insert on public.user_roles
  for each row execute function database_history.notify_database_readers();
create trigger notify_database_workspace after insert or delete or update of id on public.organizations
  for each row execute function database_history.notify_database_readers();

-- Match database_history.actor_role. In particular, refreshing an existing
-- session or rotating a token does not change any of these inputs.
create trigger notify_database_account after insert or delete on auth.users
  for each row execute function database_history.notify_database_readers();
create trigger notify_database_account_change
  after update of id,deleted_at,banned_until,is_sso_user,raw_app_meta_data on auth.users
  for each row when (
    (old.id,old.deleted_at,old.banned_until,old.is_sso_user,old.raw_app_meta_data->>'provider') is distinct from
    (new.id,new.deleted_at,new.banned_until,new.is_sso_user,new.raw_app_meta_data->>'provider'))
  execute function database_history.notify_database_readers();
create trigger notify_database_session after insert or delete on auth.sessions
  for each row execute function database_history.notify_database_readers();
create trigger notify_database_session_change after update of id,user_id,created_at,not_after on auth.sessions
  for each row when ((old.id,old.user_id,old.created_at,old.not_after) is distinct from
                    (new.id,new.user_id,new.created_at,new.not_after))
  execute function database_history.notify_database_readers();
create trigger notify_database_sso_identity after insert on auth.identities
  for each row when (new.provider like 'sso:%')
  execute function database_history.notify_database_readers();
create trigger notify_database_sso_revocation after delete on auth.identities
  for each row when (old.provider like 'sso:%')
  execute function database_history.notify_database_readers();
create trigger notify_database_sso_change
  after update of user_id,provider,created_at,updated_at,identity_data on auth.identities
  for each row when ((old.provider like 'sso:%' or new.provider like 'sso:%') and
    (old.user_id,old.provider,old.created_at,old.updated_at,old.identity_data->'custom_claims') is distinct from
    (new.user_id,new.provider,new.created_at,new.updated_at,new.identity_data->'custom_claims'))
  execute function database_history.notify_database_readers();

alter publication supabase_realtime add table public.database_notifications;

-- A session can expire without any write. Clients need only their own hard
-- deadline, never a session lookup by an arbitrary user-supplied identifier.
-- Workers have no session. A missing or foreign browser session has expired.
create function database_history.session_deadline() returns bigint
  language sql stable security definer set search_path = '' as $$
  select case
    when auth.jwt()->>'session_id' is null then null
    when s.id is null then 0
    when s.not_after is not null then floor(extract(epoch from s.not_after)*1000)::bigint
  end
  from (select auth.uid() as actor) a left join auth.sessions s
    on s.user_id = a.actor and s.id::text = auth.jwt()->>'session_id'
$$;
create function public.database_session_deadline() returns bigint
  language sql stable security invoker set search_path = ''
  return database_history.session_deadline();
revoke all on function database_history.session_deadline(), public.database_session_deadline()
  from public, anon, authenticated, service_role;
grant execute on function database_history.session_deadline(), public.database_session_deadline() to authenticated;

-- An expiry is a local timer in the grid. A later invisible change must not
-- disclose its timing by being the first check after that timer elapsed.
-- A newly acquired lease by the same actor still needs a refresh. Its token
-- stays inside the private row digest and cannot be read from either feed.
-- SDK subscriptions are scoped to one table and do not display locks.
create or replace function database_history.visible_revision(db uuid,tab uuid) returns text
  language plpgsql stable security definer set search_path = '' as $$
declare
  d public.workspace_databases;
  actor uuid := (select auth.uid());
  scope text;
  access_key text;
  data_key text;
begin
  select * into d from public.workspace_databases where id=db;
  if not found then return null; end if;
  scope := database_history.actor_role(d.organization_id);
  if scope is null or (tab is not null and not exists(
    select from public.database_tables where id=tab and database_id=db
  )) then return null; end if;
  select jsonb_build_array(actor,scope,d.organization_id,
      jsonb_agg(jsonb_build_array(t.id,t.access_generation) order by t.id))::text,
    jsonb_build_array(d.name,d.description,d.color,d.icon,
      jsonb_agg(jsonb_build_array(t.id,t.name,t.columns,(
        select string_agg(encode(sha256(convert_to(jsonb_build_array(
          r.id,r.owner_id,r.owner_name,r.created_at,
          database_history.project_cells(t,r.values,actor,scope),
          case when tab is null and r.lock_user_id is not null then
            jsonb_build_array(r.lock_user_id,r.lock_name,r.lock_avatar_url,r.lock_token) end,
          scope='admin' or (scope='editor' and database_access.writable(t,r,actor))
        )::text,'UTF8')),'hex'),'' order by r.created_at,r.id)
        from public.database_rows r where r.table_id=t.id and database_access.matches(
          database_history.effective_rule(scope,t.row_access,t.own_rows_only),t.columns,r.values,r.owner_id,actor)
      )) order by t.created_at,t.id))::text
    into access_key,data_key
    from public.database_tables t where t.database_id=db and (tab is null or t.id=tab);
  return encode(sha256(convert_to(access_key,'UTF8')),'hex') || '.' ||
    encode(sha256(convert_to(data_key,'UTF8')),'hex');
end $$;
