-- A database import can spend hours transferring unrelated repository files
-- between staging an attachment and binding it at commit. Own these drafts
-- until the durable import finishes, including recovery of abandoned leases.
alter table public.database_attachments add column pending_import_id uuid
  references public.xrag_import_transactions(id);
create index database_attachments_pending_import on public.database_attachments(pending_import_id)
  where pending_import_id is not null;

create function xrag_import.reserve_attachment() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  -- Serialize registration with lease takeover and completion. A late
  -- registration after rollback would otherwise remain protected forever.
  perform 1 from public.xrag_import_transactions t where t.id = new.pending_import_id
    and t.state = 'preparing' and t.expires_at > clock_timestamp() for share;
  if not found or new.user_id is not null or new.row_id is not null
    or new.history_table_id is not null then raise exception 'XRAG_IMPORT_LEASE_LOST'; end if;
  new.expires_at := 'infinity';
  return new;
end $$;
revoke all on function xrag_import.reserve_attachment() from public, anon, authenticated;
create trigger reserve_xrag_attachment before insert on public.database_attachments
  for each row when (new.pending_import_id is not null)
  execute function xrag_import.reserve_attachment();

create function xrag_import.release_attachments() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  -- Bound rows retain their ordinary row/history references. Unbound drafts
  -- are immediately eligible for the existing retryable Storage cleanup.
  update public.database_attachments set pending_import_id = null, expires_at = '-infinity'
    where pending_import_id = new.id;
  return new;
end $$;
revoke all on function xrag_import.release_attachments() from public, anon, authenticated;
create trigger release_xrag_attachments after update of state on public.xrag_import_transactions
  for each row when (old.state is distinct from new.state and new.state in ('committed','rolled_back'))
  execute function xrag_import.release_attachments();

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
          'id',t.id,'originId',coalesce(t.xrag_origin_id,t.id),'name',t.name,'columns',t.columns,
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
