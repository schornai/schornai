-- A missing policy keeps the two original switches. A configured policy is
-- complete: only a table administrator can replace it, never a personal view.
alter table public.database_tables add column row_access jsonb;

-- These helpers have no table privileges. The only operands are typed cells
-- and validated constants. Filter text is never interpreted as SQL.
create schema database_access;
revoke all on schema database_access from public, anon, authenticated;
grant usage on schema database_access to authenticated, service_role;

-- Validate the complete expression at the write boundary, including column
-- edits and imports. Dropping an invalid AND term could expose more rows.
create function database_access.validate_rule(rule jsonb, cols jsonb) returns void
  language plpgsql immutable security invoker set search_path = '' as $$
declare
  f jsonb;
  col jsonb;
  kind text;
  op text;
  v jsonb;
  depth int := 0;
  first_term boolean := true;
begin
  if rule in ('{"mode":"all"}','{"mode":"own"}','{"mode":"none"}') then return; end if;
  if (rule->>'mode' = 'filter' and rule - 'mode' - 'filters' = '{}'
      and jsonb_typeof(rule->'filters') = 'array'
      and jsonb_array_length(rule->'filters') between 1 and 20) is not true then
    raise exception 'DATABASE_INVALID_ROW_ACCESS';
  end if;
  for f in select value from jsonb_array_elements(rule->'filters') loop
    if jsonb_typeof(f) <> 'object'
      or f - array['columnId','operator','value','join','open','close'] <> '{}'
      or (f ? 'join' and (first_term or (f->>'join' in ('or','and')) is not true))
      or (f ? 'open' and (jsonb_typeof(f->'open') = 'number' and f->>'open' ~ '^([1-9]|1[0-9]|20)$') is not true)
      or (f ? 'close' and (jsonb_typeof(f->'close') = 'number' and f->>'close' ~ '^([1-9]|1[0-9]|20)$') is not true)
    then raise exception 'DATABASE_INVALID_ROW_ACCESS'; end if;
    first_term := false;
    depth := depth + coalesce((f->>'open')::int,0);
    if depth > 20 then raise exception 'DATABASE_INVALID_ROW_ACCESS'; end if;
    depth := depth - coalesce((f->>'close')::int,0);
    if depth < 0 then raise exception 'DATABASE_INVALID_ROW_ACCESS'; end if;

    op := f->>'operator';
    v := f->'value';
    if f->>'columnId' = '$owner' then
      if op in ('isCurrentUser','isNotCurrentUser') and v is null then continue; end if;
      raise exception 'DATABASE_INVALID_ROW_ACCESS';
    end if;
    select value into col from jsonb_array_elements(cols) where value->>'id' = f->>'columnId';
    kind := col->>'type';
    if kind is null or op is null then raise exception 'DATABASE_INVALID_ROW_ACCESS'; end if;
    if op in ('isEmpty','isNotEmpty') or
       (op in ('isCurrentUser','isNotCurrentUser') and kind = 'text') then
      if v is not null then raise exception 'DATABASE_INVALID_ROW_ACCESS'; end if;
      continue;
    end if;
    if op not in ('equals','notEquals') and not (
      (op in ('gt','gte','lt','lte') and kind in ('number','currency','percent','duration','rating','date','time'))
      or (op in ('contains','notContains') and kind in ('text','email','phone','url','markdown','attachment'))
    ) then raise exception 'DATABASE_INVALID_ROW_ACCESS'; end if;
    if (case
      when kind = 'checkbox' then jsonb_typeof(v) = 'boolean'
      when kind in ('number','currency','percent') then jsonb_typeof(v) = 'number'
      when kind = 'duration' then jsonb_typeof(v) = 'number' and (v::text)::numeric between 0 and 9007199254740991
        and (v::text)::numeric % 1 = 0
      when kind = 'rating' then jsonb_typeof(v) = 'number' and (v::text)::numeric between 0 and 5
        and (v::text)::numeric % (case when col->'halfStars' = 'true' then 0.5 else 1 end) = 0
      else jsonb_typeof(v) = 'string' and length(f->>'value') between 1 and 500 and case kind
        when 'select' then col->'options' ? (f->>'value')
        when 'link' then (f->>'value')::uuid::text = f->>'value'
        when 'date' then to_char((f->>'value')::date,'YYYY-MM-DD') = f->>'value'
        when 'time' then f->>'value' ~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
        else kind in ('text','email','phone','url','markdown','attachment') end
    end) is not true then raise exception 'DATABASE_INVALID_ROW_ACCESS'; end if;
  end loop;
  if depth <> 0 then raise exception 'DATABASE_INVALID_ROW_ACCESS'; end if;
end $$;

create function database_access.validate_table() returns trigger
  language plpgsql security invoker set search_path = '' as $$
declare
  rules jsonb := new.row_access;
begin
  if rules is null then return new; end if;
  if jsonb_typeof(rules) <> 'object' or rules - array['userRead','editorRead','editorWrite'] <> '{}' then
    raise exception 'DATABASE_INVALID_ROW_ACCESS';
  end if;
  perform database_access.validate_rule(rules->'userRead',new.columns);
  perform database_access.validate_rule(rules->'editorRead',new.columns);
  perform database_access.validate_rule(rules->'editorWrite',new.columns);
  -- Mirror only restrictions that are true for the entire table.
  new.own_rows_only := rules#>>'{userRead,mode}' = 'own' and rules#>>'{editorRead,mode}' = 'own';
  new.editors_read_only := rules#>>'{editorRead,mode}' = 'none' or rules#>>'{editorWrite,mode}' = 'none';
  return new;
end $$;
create trigger validate_table_access before insert or update on public.database_tables
  for each row execute function database_access.validate_table();

drop trigger clear_shared_leases on public.database_tables;
create trigger clear_shared_leases after update on public.database_tables
  for each row when (new.row_access is distinct from old.row_access
    or (new.own_rows_only and not old.own_rows_only)
    or (new.editors_read_only and not old.editors_read_only))
  execute function database_history.clear_shared_leases();

-- Match the same cell semantics as database/rowFilters.ts. Empty cells
-- never satisfy negative comparisons. Files compare by name, not path.
create function database_access.matches_cell(kind text, cell jsonb, f jsonb, actor uuid) returns boolean
  language plpgsql immutable security invoker set search_path = '' as $$
declare
  op text := f->>'operator';
  expected jsonb := f->'value';
  item jsonb;
  actual_text text;
  expected_text text := f->>'value';
  matched boolean := false;
begin
  if cell is null or cell in ('null','""','[]') then return op = 'isEmpty'; end if;
  if op in ('isEmpty','isNotEmpty') then return op = 'isNotEmpty'; end if;
  if op in ('isCurrentUser','isNotCurrentUser') then
    return (lower(cell#>>'{}') = actor::text) = (op = 'isCurrentUser');
  end if;
  if kind = 'time' then
    if length(expected_text) = 5 then expected := to_jsonb(expected_text || ':00'); end if;
    if length(cell#>>'{}') = 5 then cell := to_jsonb((cell#>>'{}') || ':00'); end if;
  end if;
  if op = 'gt' then return cell > expected; end if;
  if op = 'gte' then return cell >= expected; end if;
  if op = 'lt' then return cell < expected; end if;
  if op = 'lte' then return cell <= expected; end if;

  if kind = 'select' and jsonb_typeof(cell) = 'array' then
    matched := cell ? expected_text;
  elsif kind in ('text','markdown','phone','email','url','attachment') then
    expected_text := lower(expected_text);
    for item in select value from jsonb_array_elements(
        case when kind = 'attachment' then cell else jsonb_build_array(cell) end) loop
      actual_text := lower(case when kind = 'attachment' then item->>'name' else item#>>'{}' end);
      matched := case when op in ('contains','notContains') then
        strpos(actual_text,expected_text) > 0 else actual_text = expected_text end;
      exit when matched;
    end loop;
  else
    matched := cell = expected;
  end if;
  return matched = (op in ('equals','contains'));
end $$;

-- Each level collects a conjunction and the result of earlier alternatives.
-- Opening a group starts a new level after its join. Closing it contributes
-- one term to the parent. The trigger bounds both length and depth to 20.
create function database_access.matches(rule jsonb, cols jsonb, cells jsonb, owner_id uuid, actor uuid)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare
  f jsonb;
  depth int := 1;
  conjunction boolean[] := array[true];
  alternatives boolean[] := array[false];
  kind text;
  term boolean;
begin
  if actor is null then return false; end if;
  case rule->>'mode'
    when 'all' then return true;
    when 'none' then return false;
    when 'own' then return owner_id is not distinct from actor;
    -- Only read_rule can construct this internal mode for a limited token.
    when 'intersection' then
      return database_access.matches(rule->'userRead',cols,cells,owner_id,actor)
        and database_access.matches(rule->'editorRead',cols,cells,owner_id,actor);
    when 'filter' then null;
    else return false;
  end case;
  for f in select value from jsonb_array_elements(rule->'filters') loop
    if f->>'join' = 'or' then
      alternatives[depth] := alternatives[depth] or conjunction[depth];
      conjunction[depth] := true;
    end if;
    for i in 1..coalesce((f->>'open')::int,0) loop
      depth := depth + 1;
      conjunction[depth] := true;
      alternatives[depth] := false;
    end loop;
    if f->>'columnId' = '$owner' then
      term := database_access.matches_cell('text', to_jsonb(owner_id), f, actor);
    else
      select value->>'type' into kind from jsonb_array_elements(cols) where value->>'id' = f->>'columnId';
      if kind is null then return false; end if;
      term := database_access.matches_cell(kind,cells->(f->>'columnId'),f,actor);
    end if;
    for i in 1..coalesce((f->>'close')::int,0) loop
      term := alternatives[depth] or (conjunction[depth] and term);
      depth := depth - 1;
    end loop;
    conjunction[depth] := conjunction[depth] and term;
  end loop;
  return depth = 1 and (alternatives[1] or conjunction[1]);
end $$;

revoke all on all functions in schema database_access from public, anon, authenticated;
grant execute on all functions in schema database_access to service_role;
grant execute on function database_access.matches_cell(text,jsonb,jsonb,uuid),
  database_access.matches(jsonb,jsonb,jsonb,uuid,uuid) to authenticated;


-- A role downgrade must not leave the old rule usable for the remainder of
-- a token's lifetime. Preserve auto-join users and signed SSO mappings.
create trigger invalidate_database_member_role after delete or update of role,user_id,organization_id
  on public.user_roles for each row when (old.role in ('user','editor'))
  execute function database_history.invalidate_admin_claims();

-- Resolve the effective rule for a table. This private lookup reads only
-- membership and identity freshness for auth.uid(), never another account.
create function database_history.read_rule(workspace text, rules jsonb) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := (select auth.uid());
  issued_at timestamptz := to_timestamp((auth.jwt()->>'iat')::double precision);
  editor boolean := public.authorize('editor',workspace);
  limited_editor boolean := not editor and (
    coalesce((auth.jwt()->'database_editor_workspaces') ? workspace,false)
    or exists (select from public.user_roles where user_id = actor and organization_id = workspace and role = 'editor')
  );
begin
  if public.authorize('workspace-admin',workspace) then
    if database_history.current_admin(workspace) then return '{"mode":"all"}'; end if;
    return '{"mode":"none"}';
  end if;
  if not public.authorize('user',workspace) or not exists (
    select from auth.users u where u.id = actor and (u.banned_until is null or u.banned_until <= now())
    and (
      exists (select from public.user_roles r where r.user_id = actor and
        ((r.organization_id is null and r.role = 'admin') or
         (r.organization_id = workspace and (r.role in ('workspace-admin','admin')
            or r.role = case when editor or limited_editor then 'editor' else 'user' end::public.user_role))))
      or (not editor and exists (select from public.organizations where id = workspace and auto_join))
      or (u.is_sso_user and issued_at is not null and exists (
        select from auth.identities i where i.user_id = actor and i.provider like 'sso:%'
          and i.provider = u.raw_app_meta_data->>'provider'
          and greatest(issued_at, (select s.created_at from auth.sessions s
            where s.user_id = actor and s.id::text = auth.jwt()->>'session_id')) >= coalesce(i.updated_at,i.created_at)
        ) and not exists (select from database_history.admin_changes c
          where c.scope in ('workspace:' || workspace,'role:' || actor || ':','role:' || actor || ':' || workspace)
          and c.changed_at >= issued_at))
    )
  ) then return '{"mode":"none"}'; end if;
  -- User and editor rules are independent. Downgrading an editor's token
  -- for a tool must never reveal rows hidden from that editor in the grid.
  if limited_editor then return (rules - 'editorWrite') || '{"mode":"intersection"}'; end if;
  return rules->(case when editor then 'editorRead' else 'userRead' end);
end $$;
revoke all on function database_history.read_rule(text,jsonb) from public, anon, authenticated;
grant execute on function database_history.read_rule(text,jsonb) to authenticated;

alter policy read_database_row on public.database_rows using (
  exists (
    select from public.database_tables t
    join public.workspace_databases d on d.id = t.database_id
    where t.id = database_rows.table_id
      and case when t.row_access is null then
        not t.own_rows_only or database_rows.owner_id = (select auth.uid())
          or database_history.current_admin(d.organization_id)
      else database_access.matches(database_history.read_rule(d.organization_id,t.row_access),
        t.columns,database_rows.values,database_rows.owner_id,(select auth.uid())) end
  )
);

-- Events contain row IDs. Filtered readers may see an event only while the
-- live record is visible to them. For own rows the existing history owner
-- also proves access after deletion.
alter policy read_automation_database_events on public.automation_runs using (
  event->>'databaseId' is null or exists (
    select from public.database_tables t
    join public.workspace_databases d on d.id = t.database_id
    where t.id = (event->>'tableId')::uuid and d.id = (event->>'databaseId')::uuid
      and case when t.row_access is null then
        not t.own_rows_only or database_history.current_admin(d.organization_id)
          or database_history.owns_change(t.id,(event->>'changeId')::uuid)
      else case database_history.read_rule(d.organization_id,t.row_access)->>'mode'
        when 'all' then true
        when 'own' then database_history.owns_change(t.id,(event->>'changeId')::uuid)
        when 'none' then false
        else exists (select from public.database_rows r
          where r.table_id = t.id and r.id = (event->>'rowId')::uuid)
        end end
  )
);

-- Service-only row operations already require an authenticated editor or
-- administrator. Apply the same conjunction to locks and both versions of
-- the row. The original implementation keeps its schema, link, lease,
-- attachment, ownership, change recording and undo checks.
create function database_access.writable(t public.database_tables, r public.database_rows, actor uuid)
returns boolean language sql immutable security invoker set search_path = ''
  return not t.editors_read_only and case when t.row_access is null
    then not t.own_rows_only or r.owner_id is not distinct from actor
    else database_access.matches(t.row_access->'editorRead',t.columns,r.values,r.owner_id,actor)
      and database_access.matches(t.row_access->'editorWrite',t.columns,r.values,r.owner_id,actor) end;
revoke all on function database_access.writable(public.database_tables,public.database_rows,uuid)
  from public, anon, authenticated;
grant execute on function database_access.writable(public.database_tables,public.database_rows,uuid)
  to service_role;

create or replace function public.change_database_row(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_operation text,
  p_row_id uuid, p_token uuid default null, p_values jsonb default '{}', p_columns jsonb default null,
  p_agent_id text default null, p_undo_of uuid default null, p_activity_id uuid default null,
  p_workspace_admin boolean default false
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  t public.database_tables;
  previous public.database_rows;
  updated public.database_rows;
  result jsonb;
begin
  perform 1 from public.workspace_databases where id = p_database_id for update;
  select * into t from public.database_tables where database_id = p_database_id and id = p_table_id;
  if not found then raise exception 'DATABASE_CHANGED'; end if;
  if p_workspace_admin is not true then
    if t.editors_read_only or (p_undo_of is not null and t.row_access#>>'{editorRead,mode}' = 'filter')
      then raise exception 'DATABASE_CHANGED'; end if;
    select * into previous from public.database_rows where id = p_row_id and table_id = p_table_id;
    if found and database_access.writable(t,previous,p_user_id) is not true then
      raise exception 'DATABASE_CHANGED';
    end if;
  end if;

  result := database_history.change_owned_row(
    p_database_id,p_table_id,p_user_id,p_operation,p_row_id,p_token,p_values,
    p_columns,p_agent_id,p_undo_of,p_activity_id,p_workspace_admin
  );

  if p_workspace_admin is not true and (p_operation in ('add','update') or p_undo_of is not null) then
    -- Inspect the actual post-image, including partial edits, restored cells
    -- and the original owner. Any denial rolls back the entire transaction.
    select * into updated from public.database_rows where id = p_row_id and table_id = p_table_id;
    if found then
      if database_access.writable(t,updated,p_user_id) is not true then
        raise exception 'DATABASE_CHANGED';
      end if;
      if exists (
        select from jsonb_array_elements(t.columns) c
        join public.database_tables target on target.id = (c->>'targetTableId')::uuid
        join public.database_rows r on r.table_id = target.id and r.id::text = updated.values->>(c->>'id')
        where c->>'type' = 'link' and target.row_access is not null
          and updated.values->(c->>'id') is distinct from previous.values->(c->>'id')
          and database_access.matches(target.row_access->'editorRead',target.columns,r.values,r.owner_id,p_user_id) is not true
      ) then raise exception 'DATABASE_INVALID_LINK'; end if;
    end if;
  end if;
  return result;
end $$;

create or replace function public.renew_database_row_lock(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_row_id uuid, p_token uuid,
  p_workspace_admin boolean default false
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  lease jsonb;
begin
  perform 1 from public.workspace_databases d where d.id = p_database_id for update;
  update public.database_rows r set lock_expires_at = clock_timestamp() + interval '60 seconds'
    from public.database_tables t
    where r.id = p_row_id and r.table_id = p_table_id
      and t.id = r.table_id and t.database_id = p_database_id
      and (p_workspace_admin is true or database_access.writable(t,r,p_user_id))
      and r.lock_user_id = p_user_id and r.lock_token = p_token
      and r.lock_expires_at > clock_timestamp()
    returning jsonb_build_object('lockToken',r.lock_token,'values',r.values) into lease;
  if not found then raise exception 'DATABASE_ROW_LOCKED'; end if;
  return lease;
end $$;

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
    select 72::bigint + octet_length(t.name) + octet_length(t.columns::text)
      + coalesce(octet_length(t.row_access::text),0) as bytes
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
        ) || case when t.row_access is null then '{}'::jsonb
                  else jsonb_build_object('rowAccess',t.row_access) end
          order by t.created_at,t.id)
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
         or (t ? 'rowAccess' and jsonb_typeof(t->'rowAccess') is distinct from 'object')
         or (t ? 'editorsReadOnly' and jsonb_typeof(t->'editorsReadOnly') is distinct from 'boolean')
  ) then raise exception 'XRAG_INVALID_RESOURCE'; end if;
  delete from public.database_tables where database_id = p_database_id;

  insert into public.database_tables(id,database_id,xrag_origin_id,name,columns,own_rows_only,editors_read_only,row_access,created_at)
    select (t->>'id')::uuid,p_database_id,(t->>'originId')::uuid,t->>'name',t->'columns',
      coalesce((t->>'ownRowsOnly')::boolean,false),coalesce((t->>'editorsReadOnly')::boolean,false),t->'rowAccess',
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
    -- Account identities are installation-local. Imported rows have no owner,
    -- so ownership alone cannot grant access in the destination workspace.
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
