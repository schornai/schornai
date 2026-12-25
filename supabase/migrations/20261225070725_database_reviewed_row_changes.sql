-- Use the same database lock as change_database_row. A second read in the
-- SDK alone cannot prevent an intervening edit after the user confirms.
-- Compare only the cells the viewer could see, including projected links.
grant execute on function database_history.project_cells(public.database_tables,jsonb,uuid,text),
  database_history.effective_rule(text,jsonb,boolean) to service_role;

create function public.change_reviewed_database_row(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_operation text,
  p_row_id uuid, p_workspace_admin boolean, p_columns jsonb,
  p_expected_values jsonb, p_values jsonb default '{}'
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  t public.database_tables;
  visible jsonb;
begin
  perform 1 from public.workspace_databases where id = p_database_id for update;
  select * into t from public.database_tables
    where database_id = p_database_id and id = p_table_id;
  if not found or t.columns is distinct from p_columns
    or p_operation not in ('add','update','delete') then
    raise exception 'DATABASE_CHANGED';
  end if;
  if p_operation <> 'add' then
    select database_history.project_cells(t,r.values,p_user_id,
      case when p_workspace_admin then 'admin' else 'editor' end)
      into visible from public.database_rows r
      where r.table_id = p_table_id and r.id = p_row_id;
    if not found or visible is distinct from p_expected_values then
      raise exception 'DATABASE_CHANGED';
    end if;
  end if;
  return public.change_database_row(
    p_database_id,p_table_id,p_user_id,p_operation,p_row_id,
    p_values => p_values, p_columns => p_columns, p_workspace_admin => p_workspace_admin
  );
end $$;
revoke all on function public.change_reviewed_database_row(uuid,uuid,uuid,text,uuid,boolean,jsonb,jsonb,jsonb)
  from public,anon,authenticated;
grant execute on function public.change_reviewed_database_row(uuid,uuid,uuid,text,uuid,boolean,jsonb,jsonb,jsonb)
  to service_role;
