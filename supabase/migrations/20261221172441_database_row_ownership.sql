-- Ownership is not a user-defined cell. Track creators even on shared tables
-- so changing visibility never assigns existing work to the administrator.
alter table public.database_tables add column own_rows_only boolean not null default false;
alter table public.database_rows add column owner_id uuid, add column owner_name text;
alter table public.database_changes add column row_owner_id uuid;

-- The first recorded mutation must be a real creation. Edits to imported
-- rows, and restorations of older deletions, cannot establish ownership.
with first_change as (
  select distinct on (table_id, row_id) table_id, row_id, user_id, operation, undo_of
  from public.database_changes where row_id is not null
  order by table_id, row_id, ordinal
)
update public.database_changes c set row_owner_id = f.user_id
from first_change f
where c.table_id = f.table_id and c.row_id = f.row_id and f.operation = 'add' and f.undo_of is null;

update public.database_rows r set owner_id = c.row_owner_id,
  owner_name = nullif(nullif(trim(c.user_name),''),c.user_id::text)
from public.database_changes c
where c.table_id = r.table_id and c.row_id = r.id and c.row_owner_id is not null
  and c.operation = 'add' and c.undo_of is null;

create index database_rows_by_owner on public.database_rows(table_id,owner_id,created_at,id);
create index database_changes_by_owner on public.database_changes(table_id,row_owner_id,ordinal desc);
grant select(owner_id,owner_name) on public.database_rows to authenticated;

-- Workspace membership is required even for the creator. A null owner is
-- never treated as public when the table is restricted.
alter policy read_database_row on public.database_rows using (
  exists (
    select from public.database_tables t
    join public.workspace_databases d on d.id = t.database_id
    where t.id = database_rows.table_id
      and (not t.own_rows_only or database_rows.owner_id = (select auth.uid())
        or public.authorize('workspace-admin',d.organization_id))
  )
);

-- Clear leases when private access starts. A previously shared lease must
-- neither return another person's cells nor block the owner's edits.
create function database_history.clear_shared_leases() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  update public.database_rows set lock_user_id = null, lock_name = null,
    lock_avatar_url = null, lock_token = null, lock_expires_at = null
    where table_id = new.id and lock_token is not null;
  return new;
end $$;
revoke all on function database_history.clear_shared_leases() from public, anon, authenticated;
create trigger clear_shared_leases after update of own_rows_only on public.database_tables
  for each row when (new.own_rows_only and not old.own_rows_only)
  execute function database_history.clear_shared_leases();

-- Only the trusted server may supply the actor and the signed workspace role.
-- Recheck the target after acquiring the database lock, including for leases,
-- links, history inverses and restores of rows that no longer exist.
drop function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid);
create function public.change_database_row(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_operation text,
  p_row_id uuid, p_token uuid default null, p_values jsonb default '{}', p_columns jsonb default null,
  p_agent_id text default null, p_undo_of uuid default null, p_activity_id uuid default null,
  p_workspace_admin boolean default false
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  previous public.database_rows;
  updated public.database_rows;
  source public.database_changes;
  current_columns jsonb;
  restricted boolean;
  result jsonb;
  change_id uuid;
begin
  -- Same ordering as ordinary edits. No commit can intervene between
  -- comparison, restoration and the new history entry.
  perform 1 from public.workspace_databases where id = p_database_id for update;
  select columns,own_rows_only into current_columns,restricted from public.database_tables
    where database_id = p_database_id and id = p_table_id;
  if not found or p_user_id is null then raise exception 'DATABASE_CHANGED'; end if;
  select * into previous from public.database_rows where id = p_row_id and table_id = p_table_id;

  if restricted and p_workspace_admin is not true and previous.id is not null
    and previous.owner_id is distinct from p_user_id then
    raise exception 'DATABASE_CHANGED';
  end if;
  if p_operation in ('lock','release') then
    return database_history.change_database_row(p_database_id,p_table_id,p_user_id,p_operation,
      p_row_id,p_token,p_values,p_columns);
  end if;

  if p_undo_of is not null then
    select * into source from public.database_changes
      where table_id = p_table_id and id = p_undo_of and row_id = p_row_id and undone_by is null;
    if not found or (restricted and p_workspace_admin is not true
        and source.row_owner_id is distinct from p_user_id)
      or p_columns is distinct from current_columns or p_token is not null then
      raise exception 'DATABASE_CHANGED';
    end if;
    -- The server has validated the old typed values against p_columns.
    -- Derive the inverse here so the history entry is its only data source.
    select coalesce(jsonb_object_agg(c->>'columnId',c->'before'),'{}') into p_values
      from jsonb_array_elements(source.cells) c;
    case source.operation
      when 'add' then
        p_operation := 'delete';
        -- Undoing creation must not discard a later edit or an extra cell.
        if previous.values is distinct from (
          select coalesce(jsonb_object_agg(c->>'columnId',c->'after'),'{}') from jsonb_array_elements(source.cells) c
        ) then raise exception 'DATABASE_CHANGED'; end if;
      when 'delete' then
        if previous.id is not null then raise exception 'DATABASE_CHANGED'; end if;
        -- Recreate the identity and original ordering before applying the
        -- values, including a possible self-link.
        insert into public.database_rows(id,table_id,created_at,xrag_origin_id,owner_id)
          values(p_row_id,p_table_id,source.row_created_at,source.row_xrag_origin_id,source.row_owner_id);
        p_operation := 'update';
      when 'update' then
        p_operation := 'update';
        if previous.id is null or exists(
          select from jsonb_array_elements(source.cells) c
          where coalesce(previous.values->(c->>'columnId'),'null') is distinct from c->'after'
        ) then raise exception 'DATABASE_CHANGED'; end if;
    end case;
    perform database_history.reopen_attachments(p_table_id,p_values);
  end if;

  -- The underlying implementation already validates target existence and
  -- table membership. Use the same error for an inaccessible link target.
  if p_workspace_admin is not true and p_operation in ('add','update') and exists (
    select from jsonb_array_elements(current_columns) c
    join public.database_tables t on t.id = (c->>'targetTableId')::uuid
    join public.database_rows r on r.table_id = t.id and r.id::text = p_values->>(c->>'id')
    where c->>'type' = 'link' and t.own_rows_only and r.owner_id is distinct from p_user_id
  ) then raise exception 'DATABASE_INVALID_LINK'; end if;

  result := database_history.change_database_row(p_database_id,p_table_id,p_user_id,p_operation,
    p_row_id,p_token,p_values,p_columns);
  if previous.id is null then
    -- Undo of a deletion belongs to the original owner, even when performed
    -- by an administrator. A missing original owner stays unassigned.
    update public.database_rows set owner_id = case when p_undo_of is null
        then p_user_id else source.row_owner_id end,
      owner_name = (select nullif(trim(concat_ws(' ', first_name, last_name)), '')
        from public.user_profiles where id = case when p_undo_of is null
          then p_user_id else source.row_owner_id end)
    where table_id = p_table_id and id = p_row_id;
  end if;
  select * into updated from public.database_rows where id = p_row_id and table_id = p_table_id;
  if previous.values is not distinct from updated.values then return result; end if;
  insert into public.database_changes(table_id,user_id,agent_id,operation,row_id,row_created_at,row_xrag_origin_id,row_owner_id,
    row_label,cells,undo_of,from_row_automation)
  values (
    p_table_id,p_user_id,p_agent_id,
    case when previous.id is null then 'add' when updated.id is null then 'delete' else 'update' end,
    p_row_id,coalesce(previous.created_at,updated.created_at),
    case when updated.id is null then previous.xrag_origin_id end,
    coalesce(previous.owner_id,updated.owner_id),
    (select left(coalesce(updated.values,previous.values)->>(c->>'id'),100)
     from jsonb_array_elements(current_columns) c
     where c->>'type' in ('text','number','email') and
       nullif(coalesce(updated.values,previous.values)->>(c->>'id'),'') is not null limit 1),
    (select coalesce(jsonb_agg(jsonb_build_object(
      'columnId',c->>'id','name',c->>'name','type',c->>'type','targetTableId',c->>'targetTableId',
      'before',previous.values->(c->>'id'),'after',updated.values->(c->>'id')
    )),'[]') from jsonb_array_elements(current_columns) c
      where previous.values->(c->>'id') is distinct from updated.values->(c->>'id')),
    p_undo_of,
    -- Preserve the origin flag without storing chat IDs in table history.
    -- Browser and external MCP writes have no native agent session.
    case when p_agent_id is null or p_activity_id is null then false else exists (
      select from public.automation_runs r join public.automations a on a.id = r.automation_id
      where r.activity_id = p_activity_id and r.occurrence like 'database:%'
        and a.user_id = p_user_id and a.agent_id = p_agent_id
    ) end
  ) returning id into change_id;
  return result || jsonb_build_object('changeId',change_id);
end $$;
revoke all on function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid,boolean)
  from public, anon, authenticated;
grant execute on function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid,boolean)
  to service_role;

drop function public.renew_database_row_lock(uuid,uuid,uuid,uuid,uuid);
-- Renew only a live lease. Ownership and the visible lock remain unchanged,
-- so no revision needs to be broadcast. Acquisition, release and writes still
-- go through change_database_row. Use the same lock order as those writes.
create function public.renew_database_row_lock(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_row_id uuid, p_token uuid,
  p_workspace_admin boolean default false
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  lease jsonb;
begin
  perform 1 from public.workspace_databases d
    where d.id = p_database_id for update;
  update public.database_rows r set lock_expires_at = clock_timestamp() + interval '60 seconds'
    from public.database_tables t
    where r.id = p_row_id and r.table_id = p_table_id
      and t.id = r.table_id and t.database_id = p_database_id
      and (not t.own_rows_only or p_workspace_admin is true or r.owner_id = p_user_id)
      and r.lock_user_id = p_user_id and r.lock_token = p_token
      and r.lock_expires_at > clock_timestamp()
    returning jsonb_build_object('lockToken',r.lock_token,'values',r.values) into lease;
  if not found then raise exception 'DATABASE_ROW_LOCKED'; end if;
  return lease;
end $$;
revoke all on function public.renew_database_row_lock(uuid,uuid,uuid,uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.renew_database_row_lock(uuid,uuid,uuid,uuid,uuid,boolean) to service_role;

-- A deletion no longer has a row to check. Bind event visibility to the
-- original owner held in private history. This helper returns no cell data
-- and only tests the caller's own identity, never an arbitrary user ID.
create function database_history.owns_change(p_table_id uuid, p_change_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.database_changes
    where table_id = p_table_id and id = p_change_id and row_owner_id = (select auth.uid())
  );
$$;
revoke all on function database_history.owns_change(uuid,uuid) from public, anon, authenticated;
grant execute on function database_history.owns_change(uuid,uuid) to authenticated;

alter policy read_automation_database_events on public.automation_runs using (
  event->>'databaseId' is null or exists (
    select from public.database_tables t
    join public.workspace_databases d on d.id = t.database_id
    where t.id = (event->>'tableId')::uuid and d.id = (event->>'databaseId')::uuid
      and (not t.own_rows_only or public.authorize('workspace-admin',d.organization_id)
        or database_history.owns_change(t.id, (event->>'changeId')::uuid))
  )
);

-- Avoid queuing unrelated people's events. For SSO accounts the definitive
-- role comes from signed claims, so the worker must still recheck the run
-- through the owner's RLS client before including anything in a chat.
create function database_history.may_administer(p_user_id uuid, p_workspace_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.user_roles where user_id = p_user_id
      and ((role = 'admin' and organization_id is null)
        or (role in ('workspace-admin','admin') and organization_id = p_workspace_id))
  ) or exists (select from auth.users where id = p_user_id and is_sso_user);
$$;
revoke all on function database_history.may_administer(uuid,text) from public, anon, authenticated;
grant execute on function database_history.may_administer(uuid,text) to service_role;

create or replace function database_history.capture_automation_event() returns trigger
  language plpgsql security invoker set search_path = '' as $$
declare
  event_type text := case new.operation
    when 'add' then 'created' when 'update' then 'updated' when 'delete' then 'deleted' end;
begin
  with runs as (
    insert into public.automation_runs(automation_id, revision, occurrence, event)
      select a.id, a.revision, 'database:' || new.id,
        jsonb_build_object('type',event_type,'databaseId',t.database_id,
          'tableId',t.id,'rowId',new.row_id,'changeId',new.id,'changedAt',new.created_at)
      from public.automations a
      join public.database_tables t on t.id = new.table_id
        and a.trigger->>'databaseId' = t.database_id::text
      join public.workspace_databases d on d.id = t.database_id
      where a.enabled and a.trigger->>'type' = 'database'
        and a.trigger->>'tableId' = new.table_id::text
        and a.trigger->'events' ? event_type
        and (not t.own_rows_only or a.user_id = new.row_owner_id or (
          a.access_level in ('workspace','admin') and database_history.may_administer(a.user_id,d.organization_id)
        ))
      returning id
  )
  insert into public.scheduled_jobs(id, kind, payload, run_at, max_attempts)
    select 'automation.run:' || id, 'automation.run', jsonb_build_object('runId',id), now(), 100
    from runs;
  return null;
end $$;
revoke all on function database_history.capture_automation_event() from public, anon, authenticated;

-- Bound the amount accumulated by jsonb_agg before building a snapshot.
-- Count each JSON value separately plus the two UUIDs per record. Allow
-- headroom for PostgreSQL whitespace and longer private attachment paths.
-- The exporter checks the exact 64 MiB limit on the portable JSON. Both
-- passes use the same STABLE snapshot and the caller's row policies.
create or replace function public.xrag_database_snapshot(p_id uuid) returns jsonb
  language plpgsql stable security invoker set search_path = '' as $$
begin
  if not exists (
    select from public.workspace_databases d
      where d.id = p_id and public.authorize('workspace-admin',d.organization_id)
  ) then return null; end if;
  if (select coalesce(sum(bytes),0) from (
    select 72::bigint + octet_length(t.name) + octet_length(t.columns::text) as bytes
      from public.database_tables t where t.database_id = p_id
    union all
    select 72::bigint + octet_length(r.values::text)
      from public.database_tables t join public.database_rows r on r.table_id = t.id
      where t.database_id = p_id
  ) sizes) > 128 * 1024 * 1024 then raise exception 'XRAG_ARCHIVE_LIMIT'; end if;
  return (
    select jsonb_build_object(
      'name',d.name,'description',d.description,'workspaceId',d.organization_id,
      'tables',coalesce((
        select jsonb_agg(jsonb_build_object(
          'id',t.id,'originId',coalesce(t.xrag_origin_id,t.id),'name',t.name,
          'ownRowsOnly',t.own_rows_only,'columns',t.columns,
          'rows',coalesce((
            select jsonb_agg(jsonb_build_object(
              'id',r.id,'originId',coalesce(r.xrag_origin_id,r.id),'values',r.values
            ) order by r.created_at,r.id)
            from public.database_rows r where r.table_id = t.id
          ),'[]'::jsonb)
        ) order by t.created_at,t.id)
        from public.database_tables t where t.database_id = d.id
      ),'[]'::jsonb)
    ) || case when d.color is null then '{}'::jsonb else jsonb_build_object('color',d.color) end
      || case when d.icon is null then '{}'::jsonb else jsonb_build_object('icon',d.icon) end
    from public.workspace_databases d
    where d.id = p_id and public.authorize('workspace-admin',d.organization_id)
  );
end $$;
revoke all on function public.xrag_database_snapshot(uuid) from public, anon;
grant execute on function public.xrag_database_snapshot(uuid) to authenticated;

-- No individual row edits are recorded, so this cannot fire automations.
create or replace function xrag_import.replace_tables(p_database_id uuid, p_tables jsonb) returns void
  language plpgsql security invoker set search_path = '' as $$
declare
  item jsonb;
  attachment jsonb;
begin
  if jsonb_typeof(p_tables) is distinct from 'array' then raise exception 'XRAG_INVALID_RESOURCE'; end if;
  if exists (
    select from public.database_tables t join public.database_rows r on r.table_id = t.id
      where t.database_id = p_database_id and r.lock_expires_at > clock_timestamp()
  ) then raise exception 'DATABASE_ROW_LOCKED'; end if;
  if exists (
    select from jsonb_array_elements(p_tables) t
      where t ? 'ownRowsOnly' and jsonb_typeof(t->'ownRowsOnly') is distinct from 'boolean'
  ) then raise exception 'XRAG_INVALID_RESOURCE'; end if;
  delete from public.database_tables where database_id = p_database_id;

  insert into public.database_tables(id,database_id,xrag_origin_id,name,columns,own_rows_only,created_at)
    select (t->>'id')::uuid,p_database_id,(t->>'originId')::uuid,t->>'name',t->'columns',
      coalesce((t->>'ownRowsOnly')::boolean,false),
      statement_timestamp() + n * interval '1 microsecond'
      from jsonb_array_elements(p_tables) with ordinality as tables(t,n);
  for item in select value from jsonb_array_elements(p_tables) loop
    if jsonb_typeof(item->'rows') is distinct from 'array' then raise exception 'XRAG_INVALID_RESOURCE'; end if;
    -- Only freshly staged, private import drafts can be attached. Ordinary
    -- user drafts and retained objects are ineligible even with a known path.
    -- The normal row trigger checks table, column, metadata and expiry again
    -- while binding each object to one row and its history.
    for attachment in
      select file from jsonb_array_elements(item->'columns') c
        cross join lateral jsonb_array_elements(item->'rows') r
        cross join lateral jsonb_array_elements(r->'values'->(c->>'id')) file
        where c->>'type' = 'attachment'
    loop
      perform 1 from public.database_attachments a join storage.objects o
        on o.bucket_id = 'database_attachments' and o.name = a.path
        where a.path = attachment->>'path' and a.metadata = attachment
          and split_part(a.path,'/',1) = p_database_id::text
          and o.metadata->>'size' = attachment->>'size'
          and a.user_id is null and a.row_id is null and a.history_table_id is null
        for update of a;
      if not found then raise exception 'DATABASE_ATTACHMENT_INVALID'; end if;
    end loop;
    -- Account identities are installation-local. A private imported row
    -- stays unowned and can only be accessed with administrator rights.
    insert into public.database_rows(id,table_id,xrag_origin_id,values,owner_id,owner_name,created_at)
      select (r->>'id')::uuid,(item->>'id')::uuid,(r->>'originId')::uuid,r->'values',
        null,null,statement_timestamp() + n * interval '1 microsecond'
        from jsonb_array_elements(item->'rows') with ordinality as rows(r,n);
  end loop;
  -- Forward and cyclic links can only be checked after inserting every row.
  if exists (
    select from public.database_tables t cross join lateral jsonb_array_elements(t.columns) c
      left join public.database_tables dest
        on dest.id = (c->>'targetTableId')::uuid and dest.database_id = p_database_id
      where t.database_id = p_database_id and c->>'type' = 'link'
        and (dest.id is null or exists (
          select from public.database_rows r where r.table_id = t.id and r.values ? (c->>'id')
            and not exists (select from public.database_rows target
              where target.table_id = dest.id and target.id = (r.values->>(c->>'id'))::uuid)
        ))
  ) then raise exception 'DATABASE_INVALID_LINK'; end if;
end $$;
revoke all on function xrag_import.replace_tables(uuid,jsonb) from public, anon, authenticated;
grant execute on function xrag_import.replace_tables(uuid,jsonb) to service_role;
