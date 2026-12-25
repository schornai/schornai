-- public.databases stores legacy document repositories. Keep the two resource
-- kinds independent, including their permissions and private file namespaces.
create table public.workspace_databases (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  description text not null default '' check (length(description) <= 10000),
  color jsonb,
  icon jsonb,
  revision uuid not null default gen_random_uuid()
);
create index workspace_databases_workspace on public.workspace_databases(organization_id);
create table public.database_tables (
  id uuid primary key default gen_random_uuid(),
  database_id uuid not null references public.workspace_databases(id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  columns jsonb not null default '[]' check (jsonb_typeof(columns) = 'array'),
  created_at timestamptz not null default clock_timestamp(),
  unique(database_id, name)
);
create table public.database_rows (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.database_tables(id) on delete cascade,
  values jsonb not null default '{}' check (jsonb_typeof(values) = 'object'),
  created_at timestamptz not null default clock_timestamp(),
  lock_user_id uuid references auth.users(id) on delete set null,
  lock_name text,
  lock_avatar_url text,
  lock_expires_at timestamptz,
  lock_token uuid
);
create index database_rows_in_order on public.database_rows(table_id, created_at, id);
create index database_rows_owner on public.database_rows(lock_user_id) where lock_user_id is not null;

alter table public.workspace_databases enable row level security;
alter table public.database_tables enable row level security;
alter table public.database_rows enable row level security;
revoke all on public.workspace_databases, public.database_tables, public.database_rows from public, anon, authenticated;
grant select on public.workspace_databases, public.database_tables to authenticated;
-- Never expose the lease token to readers, including the owner's second tab.
grant select(id,table_id,values,created_at,lock_user_id,lock_name,lock_avatar_url,lock_expires_at)
  on public.database_rows to authenticated;
grant all on public.workspace_databases, public.database_tables, public.database_rows to service_role;
create policy read_workspace_database on public.workspace_databases for select to authenticated
  using (public.authorize('user', organization_id));
create policy read_database_table on public.database_tables for select to authenticated
  using (exists(select from public.workspace_databases d where d.id = database_id));
create policy read_database_row on public.database_rows for select to authenticated
  using (exists(select from public.database_tables t where t.id = table_id));

-- Only the revision crosses the Hocuspocus connection. The application always
-- reloads content through the user's RLS policies after a revision change.
alter publication supabase_realtime add table public.workspace_databases;

create function public.mark_database_table_change() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  update public.workspace_databases set revision = gen_random_uuid() where id = new.database_id;
  return new;
end $$;
revoke all on function public.mark_database_table_change() from public, anon, authenticated;
create trigger changed_database_table after insert or update on public.database_tables
  for each row execute function public.mark_database_table_change();

-- A column edit was validated against one snapshot of all existing values.
-- Fence edits against concurrent row changes, and remove deleted cells atomically.
create function public.replace_database_columns(
  p_database_id uuid, p_table_id uuid, p_revision uuid, p_columns jsonb, p_removed_id uuid default null
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.workspace_databases where id = p_database_id and revision = p_revision for update;
  if not found then raise exception 'DATABASE_CHANGED'; end if;
  if exists(select from public.database_rows where table_id = p_table_id and lock_expires_at > clock_timestamp()) then
    raise exception 'DATABASE_ROW_LOCKED';
  end if;
  if exists(
    select from jsonb_array_elements(p_columns) c where c->>'type' = 'link'
    and not exists(select from public.database_tables where database_id = p_database_id and id = (c->>'targetTableId')::uuid)
  ) then raise exception 'DATABASE_INVALID_LINK'; end if;
  update public.database_tables set columns = p_columns where id = p_table_id and database_id = p_database_id;
  if not found then raise exception 'DATABASE_CHANGED'; end if;
  if p_removed_id is not null then
    update public.database_rows set values = values - p_removed_id::text
      where table_id = p_table_id and values ? p_removed_id::text;
  end if;
end $$;
revoke all on function public.replace_database_columns(uuid,uuid,uuid,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.replace_database_columns(uuid,uuid,uuid,jsonb,uuid) to service_role;

-- Server operations authorize workspace access and validate every typed cell.
-- Serialize the short commit phase per database: links, the validated schema,
-- row lease and revision must describe the same state when committing.
create function public.change_database_row(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_operation text,
  p_row_id uuid, p_token uuid default null, p_values jsonb default '{}', p_columns jsonb default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  r public.database_rows;
  current_columns jsonb;
  owns_lease boolean;
  locked boolean;
  result jsonb := '{}'::jsonb;
begin
  perform 1 from public.workspace_databases where id = p_database_id for update;
  if not found then raise exception 'DATABASE_CHANGED'; end if;
  select columns into current_columns from public.database_tables
    where id = p_table_id and database_id = p_database_id;
  if not found or p_user_id is null then raise exception 'DATABASE_CHANGED'; end if;

  if p_operation <> 'add' then
    select * into r from public.database_rows where id = p_row_id and table_id = p_table_id for update;
    if not found then raise exception 'DATABASE_CHANGED'; end if;
    locked := r.lock_user_id is not null and r.lock_expires_at > clock_timestamp();
    owns_lease := locked and r.lock_user_id = p_user_id and r.lock_token is not distinct from p_token;
    if p_operation = 'release' and not owns_lease then return result; end if;
    if not owns_lease and (locked or p_token is not null) then raise exception 'DATABASE_ROW_LOCKED'; end if;
  end if;

  if p_operation in ('add','update') then
    if current_columns is distinct from p_columns then raise exception 'DATABASE_CHANGED'; end if;
    if exists(
      select from jsonb_array_elements(current_columns) c where c->>'type' = 'link'
        and p_values->>(c->>'id') is not null
        and not exists(
          select from public.database_rows target join public.database_tables t on t.id = target.table_id
          where target.id = (p_values->>(c->>'id'))::uuid and t.id = (c->>'targetTableId')::uuid
            and t.database_id = p_database_id
        )
    ) then raise exception 'DATABASE_INVALID_LINK'; end if;
  end if;

  case p_operation
    when 'lock' then
      update public.database_rows set
        lock_user_id = p_user_id,
        lock_name = (select concat_ws(' ', first_name, last_name) from public.user_profiles where id = p_user_id),
        lock_avatar_url = (select avatar_url from public.user_profiles where id = p_user_id),
        lock_expires_at = clock_timestamp() + interval '60 seconds',
        lock_token = coalesce(p_token, gen_random_uuid())
      where id = r.id returning jsonb_build_object('lockToken',lock_token,'values',values) into result;
    when 'add' then
      insert into public.database_rows(id,table_id,values) values(p_row_id,p_table_id,jsonb_strip_nulls(p_values));
    when 'release','update' then
      update public.database_rows set
        values = case when p_operation = 'update' then jsonb_strip_nulls(r.values || p_values) else r.values end,
        lock_user_id = null, lock_name = null, lock_avatar_url = null, lock_token = null, lock_expires_at = null
      where id = r.id;
    when 'delete' then
      -- A reader may still rely on a linked record. Require unlinking first,
      -- rather than implicitly changing another table outside the caller's grant.
      if exists(
        select from public.database_tables t
          cross join lateral jsonb_array_elements(t.columns) c
          join public.database_rows source on source.table_id = t.id
        where t.database_id = p_database_id and c->>'type' = 'link' and c->>'targetTableId' = p_table_id::text
          and source.id <> p_row_id and source.values->>(c->>'id') = p_row_id::text
      ) then raise exception 'DATABASE_ROW_REFERENCED'; end if;
      delete from public.database_rows where id = r.id;
    else raise exception 'DATABASE_OPERATION_INVALID';
  end case;
  update public.workspace_databases set revision = gen_random_uuid() where id = p_database_id;
  return result;
end $$;
revoke all on function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb) to service_role;

insert into storage.buckets(id,name,public,file_size_limit)
  values ('database_attachments','database_attachments',false,20971520);
-- Immutable objects, scoped to a single database/table/column. The application
-- generates the final UUID; the user-supplied filename is metadata only.
create policy read_database_attachment on storage.objects for select to authenticated
  using (bucket_id = 'database_attachments' and exists(
    select from public.database_tables t
    where t.id::text = split_part(objects.name,'/',2) and t.database_id::text = split_part(objects.name,'/',1)
      and t.columns @> jsonb_build_array(jsonb_build_object('id',split_part(objects.name,'/',3),'type','attachment'))
  ));
create policy upload_database_attachment on storage.objects for insert to authenticated
  with check (bucket_id = 'database_attachments' and exists(
    select from public.database_tables t join public.workspace_databases d on d.id = t.database_id
    where t.id::text = split_part(objects.name,'/',2) and d.id::text = split_part(objects.name,'/',1)
      and public.authorize('editor',d.organization_id)
      and t.columns @> jsonb_build_array(jsonb_build_object('id',split_part(objects.name,'/',3),'type','attachment'))
  ));
