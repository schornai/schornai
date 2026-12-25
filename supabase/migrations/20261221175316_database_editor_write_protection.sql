-- The two switches are independent. Changing write access must not broaden
-- visibility or remove the ownership of a row.
alter table public.database_tables
  add column editors_read_only boolean not null default false;

-- A lease acquired before protection was enabled cannot block later writes.
drop trigger clear_shared_leases on public.database_tables;
create trigger clear_shared_leases after update of own_rows_only, editors_read_only on public.database_tables
  for each row when ((new.own_rows_only and not old.own_rows_only)
                  or (new.editors_read_only and not old.editors_read_only))
  execute function database_history.clear_shared_leases();

-- Keep the existing checks for ownership, links and history behind the same
-- service-only RPC. Check the write restriction under the database revision
-- lock, including for restores, undo and lease acquisition. This also covers
-- a change of access between a confirmation dialog and the actual write.
alter function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid,boolean)
  rename to change_owned_row;
alter function public.change_owned_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid,boolean)
  set schema database_history;
create function public.change_database_row(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_operation text,
  p_row_id uuid, p_token uuid default null, p_values jsonb default '{}', p_columns jsonb default null,
  p_agent_id text default null, p_undo_of uuid default null, p_activity_id uuid default null,
  p_workspace_admin boolean default false
) returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.workspace_databases where id = p_database_id for update;
  if p_workspace_admin is not true and exists (
    select from public.database_tables
      where database_id = p_database_id and id = p_table_id and editors_read_only
  ) then raise exception 'DATABASE_CHANGED'; end if;

  return database_history.change_owned_row(
    p_database_id,p_table_id,p_user_id,p_operation,p_row_id,p_token,p_values,
    p_columns,p_agent_id,p_undo_of,p_activity_id,p_workspace_admin
  );
end $$;
revoke all on function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid,boolean)
  from public, anon, authenticated;
grant execute on function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid,boolean)
  to service_role;

create or replace function public.renew_database_row_lock(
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
      and (not t.editors_read_only or p_workspace_admin is true)
      and (not t.own_rows_only or p_workspace_admin is true or r.owner_id = p_user_id)
      and r.lock_user_id = p_user_id and r.lock_token = p_token
      and r.lock_expires_at > clock_timestamp()
    returning jsonb_build_object('lockToken',r.lock_token,'values',r.values) into lease;
  if not found then raise exception 'DATABASE_ROW_LOCKED'; end if;
  return lease;
end $$;
revoke all on function public.renew_database_row_lock(uuid,uuid,uuid,uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.renew_database_row_lock(uuid,uuid,uuid,uuid,uuid,boolean) to service_role;

-- Bound the amount accumulated by jsonb_agg before building a snapshot.
-- Count each JSON value separately plus the two UUIDs per record. Allow
-- headroom for PostgreSQL whitespace and longer private attachment paths.
-- The exporter checks the exact 64 MiB limit on the portable JSON. Both
-- passes use the same STABLE snapshot and the caller's row policies.
create or replace function database_history.xrag_database_snapshot(p_id uuid) returns jsonb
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
          'ownRowsOnly',t.own_rows_only,'editorsReadOnly',t.editors_read_only,'columns',t.columns,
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
revoke all on function database_history.xrag_database_snapshot(uuid) from public, anon;
grant execute on function database_history.xrag_database_snapshot(uuid) to authenticated;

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
      where (t ? 'ownRowsOnly' and jsonb_typeof(t->'ownRowsOnly') is distinct from 'boolean')
         or (t ? 'editorsReadOnly' and jsonb_typeof(t->'editorsReadOnly') is distinct from 'boolean')
  ) then raise exception 'XRAG_INVALID_RESOURCE'; end if;
  delete from public.database_tables where database_id = p_database_id;

  insert into public.database_tables(id,database_id,xrag_origin_id,name,columns,own_rows_only,editors_read_only,created_at)
    select (t->>'id')::uuid,p_database_id,(t->>'originId')::uuid,t->>'name',t->'columns',
      coalesce((t->>'ownRowsOnly')::boolean,false),coalesce((t->>'editorsReadOnly')::boolean,false),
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
