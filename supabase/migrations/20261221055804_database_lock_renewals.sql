-- Renew only a live lease. Ownership and the visible lock remain unchanged,
-- so no revision needs to be broadcast. Acquisition, release and writes still
-- go through change_database_row. Use the same lock order as those writes.
create function public.renew_database_row_lock(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_row_id uuid, p_token uuid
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
      and r.lock_user_id = p_user_id and r.lock_token = p_token
      and r.lock_expires_at > clock_timestamp()
    returning jsonb_build_object('lockToken',r.lock_token,'values',r.values) into lease;
  if not found then raise exception 'DATABASE_ROW_LOCKED'; end if;
  return lease;
end $$;
revoke all on function public.renew_database_row_lock(uuid,uuid,uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.renew_database_row_lock(uuid,uuid,uuid,uuid,uuid) to service_role;
