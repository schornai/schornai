-- The public.databases table stores document repositories. Structured data
-- has a separate XRAG kind and may be installed in multiple workspaces.
alter table public.xrag_resource_origins drop constraint xrag_resource_origins_kind_check,
  add constraint xrag_resource_origins_kind_check
  check (kind in ('agent','transcriber','documentRepository','automation','database'));
alter table public.xrag_package_items drop constraint xrag_package_items_kind_check,
  add constraint xrag_package_items_kind_check
  check (kind in ('agent','transcriber','documentRepository','automation','model','database'));

-- A native table or row has its own ID as its portable identity. Preserve
-- that identity across re-exports even though imported primary keys differ.
alter table public.database_tables add column xrag_origin_id uuid;
alter table public.database_rows add column xrag_origin_id uuid;
grant select(xrag_origin_id) on public.database_rows to authenticated;
create unique index database_tables_xrag_identity
  on public.database_tables(database_id, coalesce(xrag_origin_id,id));
create unique index database_rows_xrag_identity
  on public.database_rows(table_id, coalesce(xrag_origin_id,id));

-- One statement sees a consistent schema, all pages of rows and all links.
-- Private history, active leases and upload drafts are deliberately absent.
create function public.xrag_database_snapshot(p_id uuid) returns jsonb
  language sql stable security invoker set search_path = '' as $$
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
  where d.id = p_id and public.authorize('workspace-admin',d.organization_id);
$$;
revoke all on function public.xrag_database_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.xrag_database_snapshot(uuid) to authenticated;

create schema xrag_import;
revoke all on schema xrag_import from public, anon, authenticated;
grant usage on schema xrag_import to service_role;

-- The resource importer has locked the database and checked the confirmed
-- revision. A snapshot replaces its whole contents. Cascading table deletion
-- drops obsolete history and releases detached objects to scheduled cleanup.
-- No individual row edits are recorded, so this cannot fire automations.
create function xrag_import.replace_tables(p_database_id uuid, p_tables jsonb) returns void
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
  delete from public.database_tables where database_id = p_database_id;

  insert into public.database_tables(id,database_id,xrag_origin_id,name,columns,created_at)
    select (t->>'id')::uuid,p_database_id,(t->>'originId')::uuid,t->>'name',t->'columns',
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
    insert into public.database_rows(id,table_id,xrag_origin_id,values,created_at)
      select (r->>'id')::uuid,(item->>'id')::uuid,(r->>'originId')::uuid,r->'values',
        statement_timestamp() + n * interval '1 microsecond'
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

-- Recovery needs the transfer and file plan, never the imported cells.
-- The committed result already contains the resource identifiers for retries.
create function xrag_import.discard_snapshots() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  new.plan := jsonb_set(new.plan,'{entries}','[]');
  return new;
end $$;
revoke all on function xrag_import.discard_snapshots() from public, anon, authenticated;
create trigger discard_xrag_snapshots before update of state on public.xrag_import_transactions
  for each row when (new.state in ('committed','rolled_back') and old.state is distinct from new.state
    and new.plan @> '{"entries":[{"kind":"database"}]}')
  execute function xrag_import.discard_snapshots();

-- The opaque revision is used by import previews. Confirmation never silently
-- overwrites edits made since that preview. No row data or secrets are returned.
CREATE OR REPLACE FUNCTION public.xrag_resource_revision(p_kind text, p_id text, p_workspace_id text)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE table_name text; saved jsonb;
BEGIN
  IF p_kind = 'automation' THEN
    SELECT to_jsonb(a) INTO saved FROM public.automations a JOIN public.chatbots c ON c.id=a.agent_id WHERE a.id::text=p_id AND c.organization_id=p_workspace_id;
    IF saved IS NULL AND EXISTS(SELECT 1 FROM public.automations WHERE id::text=p_id) THEN RAISE EXCEPTION 'XRAG_WORKSPACE_MISMATCH'; END IF;
    RETURN CASE WHEN saved IS NULL THEN NULL ELSE pg_catalog.md5(saved::text) END;
  END IF;
  IF p_kind = 'database' THEN
    -- Its revision changes for row edits, leases and schema edits, so no
    -- separate scan of the data or attachments is needed for previews.
    SELECT to_jsonb(d) INTO saved FROM public.workspace_databases d WHERE d.id = p_id::uuid;
  ELSE
    table_name := CASE p_kind WHEN 'agent' THEN 'chatbots'
      WHEN 'transcriber' THEN 'transcribers' WHEN 'documentRepository' THEN 'databases' END;
    IF table_name IS NULL THEN RAISE EXCEPTION 'XRAG_INVALID_RESOURCE'; END IF;
    EXECUTE pg_catalog.format('SELECT to_jsonb(r) FROM public.%I r WHERE id = $1', table_name)
      INTO saved USING p_id;
  END IF;
  IF saved IS NULL THEN RETURN NULL; END IF;
  IF saved->>'organization_id' IS DISTINCT FROM p_workspace_id THEN
    RAISE EXCEPTION 'XRAG_WORKSPACE_MISMATCH';
  END IF;
  RETURN pg_catalog.md5(saved::text);
END;
$$;

CREATE OR REPLACE FUNCTION public.import_xrag_resources(
  p_workspace_id text, p_entries jsonb, p_new_workspace_name text DEFAULT NULL
) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE entry jsonb; table_name text; saved jsonb; target_id text; resource_kind text;
  config jsonb; existing_origin text; binding jsonb;
BEGIN
  IF pg_catalog.jsonb_typeof(p_entries) IS DISTINCT FROM 'array'
    OR (pg_catalog.jsonb_array_length(p_entries) < 1 AND p_new_workspace_name IS NULL)
    OR pg_catalog.jsonb_array_length(p_entries) > 1000 THEN
    RAISE EXCEPTION 'XRAG_IMPORT_ENTRY_LIMIT';
  END IF;
  IF p_new_workspace_name IS NOT NULL THEN
    IF pg_catalog.length(pg_catalog.btrim(p_new_workspace_name)) = 0 THEN
      RAISE EXCEPTION 'XRAG_INVALID_WORKSPACE';
    END IF;
    INSERT INTO public.organizations(id, name, description, auto_join)
      VALUES(p_workspace_id, p_new_workspace_name, '', false);
  END IF;
  -- Serialize imports for this workspace, including first-time origins. Ordinary
  -- editor writes are protected by row locks and the preview revision below.
  PERFORM 1 FROM public.organizations WHERE id = p_workspace_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'XRAG_INVALID_WORKSPACE'; END IF;
  -- The archive may put an automation before its agent or database. Check
  -- their resolved, local table references against the just-installed state.
  FOR entry IN SELECT value FROM pg_catalog.jsonb_array_elements(p_entries)
    ORDER BY CASE value->>'kind' WHEN 'database' THEN 0 WHEN 'automation' THEN 2 ELSE 1 END
  LOOP
    resource_kind := entry->>'kind'; target_id := entry->>'localId'; config := entry->'config';
    table_name := CASE resource_kind WHEN 'agent' THEN 'chatbots' WHEN 'database' THEN 'workspace_databases'
      WHEN 'transcriber' THEN 'transcribers' WHEN 'documentRepository' THEN 'databases' WHEN 'automation' THEN 'automations' END;
    IF table_name IS NULL OR target_id IS NULL OR target_id = ''
      OR pg_catalog.jsonb_typeof(config) IS DISTINCT FROM 'object'
      OR entry->>'originId' IS NULL THEN RAISE EXCEPTION 'XRAG_INVALID_RESOURCE'; END IF;
    EXECUTE pg_catalog.format('SELECT to_jsonb(r) FROM public.%I r WHERE id::text = $1 FOR UPDATE', table_name)
      INTO saved USING target_id;
    IF saved IS NOT NULL AND resource_kind <> 'automation' AND saved->>'organization_id' IS DISTINCT FROM p_workspace_id THEN
      RAISE EXCEPTION 'XRAG_WORKSPACE_MISMATCH';
    END IF;
    IF (CASE WHEN saved IS NULL THEN NULL ELSE pg_catalog.md5(saved::text) END)
      IS DISTINCT FROM entry->>'expectedRevision' THEN
      RAISE EXCEPTION 'XRAG_IMPORT_CONFLICT';
    END IF;
    SELECT origin_id INTO existing_origin FROM public.xrag_resource_origins
      WHERE xrag_resource_origins.kind = resource_kind AND local_id = target_id;
    IF existing_origin IS NOT NULL AND existing_origin <> (entry->>'originId') THEN
      RAISE EXCEPTION 'XRAG_IDENTITY_CONFLICT';
    END IF;
    IF resource_kind = 'database' THEN
      IF saved IS NULL THEN
        INSERT INTO public.workspace_databases(id,organization_id,name,description,color,icon)
          VALUES(target_id::uuid,p_workspace_id,entry->>'name',coalesce(entry->>'description',''),
            config->'color',config->'icon');
      ELSE
        UPDATE public.workspace_databases SET name = entry->>'name', description = coalesce(entry->>'description',''),
          color = config->'color', icon = config->'icon', revision = gen_random_uuid() WHERE id = target_id::uuid;
      END IF;
      PERFORM xrag_import.replace_tables(target_id::uuid,config->'tables');
    ELSIF resource_kind = 'agent' THEN
      FOR binding IN
        SELECT m FROM jsonb_array_elements(config->'roles') r
          CROSS JOIN LATERAL jsonb_array_elements(r->'databaseMounts') m
      LOOP
        -- An administrator can rename the global ID after preparation.
        -- Lock the resolved identity until the binding is committed.
        PERFORM 1 FROM public.workspace_databases d
          JOIN public.xrag_resource_origins o ON o.workspace_id = d.organization_id
            AND o.kind = 'database' AND o.local_id = d.id::text
            AND o.origin_id = entry->'databaseOrigins'->>(d.id::text)
          WHERE d.id = (binding->>'databaseId')::uuid AND d.organization_id = p_workspace_id
            AND (NOT (binding ? 'tableId') OR EXISTS (
              SELECT FROM public.database_tables t
                WHERE t.database_id = d.id AND t.id = (binding->>'tableId')::uuid
            )) FOR SHARE OF d,o;
        IF NOT FOUND THEN RAISE EXCEPTION 'XRAG_REFERENCE_UNAVAILABLE'; END IF;
      END LOOP;
      PERFORM public.save_agent_with_mcp_credentials(target_id, p_workspace_id,
        entry->>'name', COALESCE(entry->>'description', ''), config,
        CASE WHEN saved IS NULL THEN NULL ELSE p_workspace_id END);
    ELSIF resource_kind = 'automation' THEN
      -- Personal definitions stay owned by the authenticated importer. An origin
      -- collision never permits taking over another user's automation.
      IF saved IS NOT NULL AND saved->>'user_id' IS DISTINCT FROM config->>'userId' THEN
        RAISE EXCEPTION 'NOT_AUTHORIZED';
      END IF;
      PERFORM 1 FROM public.chatbots WHERE id = entry->'config'->>'agentId' AND organization_id = p_workspace_id;
      IF NOT FOUND THEN RAISE EXCEPTION 'XRAG_REFERENCE_UNAVAILABLE'; END IF;
      IF config->'trigger'->>'type' = 'storage' THEN
        IF config->'trigger'->'storage'->>'type' <> 'documentRepository' THEN
          RAISE EXCEPTION 'XRAG_INSTALLATION_BOUND_CONFIGURATION';
        END IF;
        PERFORM 1 FROM public.databases WHERE id = entry->'config'->'trigger'->'storage'->>'documentRepositoryId' AND organization_id = p_workspace_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'XRAG_REFERENCE_UNAVAILABLE'; END IF;
      ELSIF config->'trigger'->>'type' = 'database' THEN
        PERFORM 1 FROM public.workspace_databases d JOIN public.database_tables t ON t.database_id = d.id
          JOIN public.xrag_resource_origins o ON o.workspace_id = d.organization_id
            AND o.kind = 'database' AND o.local_id = d.id::text
            AND o.origin_id = entry->'databaseOrigins'->>(d.id::text)
          WHERE d.id = (config->'trigger'->>'databaseId')::uuid AND d.organization_id = p_workspace_id
            AND t.id = (config->'trigger'->>'tableId')::uuid FOR SHARE OF d,o;
        IF NOT FOUND THEN RAISE EXCEPTION 'XRAG_REFERENCE_UNAVAILABLE'; END IF;
      END IF;
      INSERT INTO public.automations(id,user_id,agent_id,name,description,color,icon,message,enabled,trigger,next_run_at,storage_bucket,storage_prefix,access_level)
      VALUES(target_id::uuid,(config->>'userId')::uuid,config->>'agentId',entry->>'name',COALESCE(entry->>'description',''),
        config->'color',config->'icon',config->>'message',(config->>'enabled')::boolean,config->'trigger',(config->>'nextRunAt')::timestamptz,
        CASE WHEN config->'trigger'->>'type'='storage' THEN 'database_files' END,
        CASE WHEN config->'trigger'->>'type'='storage' THEN p_workspace_id || '/' || (config->'trigger'->'storage'->>'documentRepositoryId') || '/' END, COALESCE(config->>'accessLevel','workspace'))
      ON CONFLICT (id) DO UPDATE SET agent_id=EXCLUDED.agent_id,name=EXCLUDED.name,description=EXCLUDED.description,color=EXCLUDED.color,icon=EXCLUDED.icon,
        access_level=EXCLUDED.access_level,message=EXCLUDED.message,enabled=EXCLUDED.enabled,trigger=EXCLUDED.trigger,next_run_at=EXCLUDED.next_run_at,
        storage_bucket=EXCLUDED.storage_bucket,storage_prefix=EXCLUDED.storage_prefix,revision=gen_random_uuid(),updated_at=now();
    ELSIF resource_kind = 'transcriber' THEN
      IF saved IS NULL THEN
        INSERT INTO public.transcribers(id, organization_id, name, description, prompt, config)
          VALUES(target_id, p_workspace_id, entry->>'name', entry->>'description', entry->>'prompt', config);
      ELSE
        UPDATE public.transcribers SET name = entry->>'name', description = entry->>'description',
          prompt = entry->>'prompt', config = entry->'config', ai_model_id = NULL WHERE id = target_id;
      END IF;
    ELSE
      IF saved IS NULL THEN
        INSERT INTO public.databases(id, organization_id, name, description, config)
          VALUES(target_id, p_workspace_id, entry->>'name', COALESCE(entry->>'description', ''), config);
      ELSE
        UPDATE public.databases SET name = entry->>'name', description = COALESCE(entry->>'description', ''),
          config = entry->'config' WHERE id = target_id;
      END IF;
    END IF;
    INSERT INTO public.xrag_resource_origins(workspace_id, kind, origin_id, local_id)
      VALUES(p_workspace_id, resource_kind, (entry->>'originId'), target_id)
      ON CONFLICT (workspace_id, kind, origin_id) DO NOTHING;
    IF NOT EXISTS (SELECT 1 FROM public.xrag_resource_origins o WHERE
      o.workspace_id = p_workspace_id AND o.kind = resource_kind AND
      o.origin_id = (entry->>'originId') AND o.local_id = target_id) THEN
      RAISE EXCEPTION 'XRAG_IDENTITY_CONFLICT';
    END IF;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.xrag_resource_revision(text,text,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.import_xrag_resources(text,jsonb,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xrag_resource_revision(text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.import_xrag_resources(text,jsonb,text) TO service_role;

-- Undo recreates a deleted row from history. Preserve its portable identity
-- along with its local ID and creation order so a re-export keeps all three.
alter table public.database_changes add column row_xrag_origin_id uuid;

drop function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid);
create function public.change_database_row(
  p_database_id uuid, p_table_id uuid, p_user_id uuid, p_operation text,
  p_row_id uuid, p_token uuid default null, p_values jsonb default '{}', p_columns jsonb default null,
  p_agent_id text default null, p_undo_of uuid default null, p_activity_id uuid default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  previous public.database_rows;
  updated public.database_rows;
  source public.database_changes;
  current_columns jsonb;
  result jsonb;
  change_id uuid;
begin
  if p_operation in ('lock','release') then
    return database_history.change_database_row(p_database_id,p_table_id,p_user_id,p_operation,
      p_row_id,p_token,p_values,p_columns);
  end if;
  -- Same ordering as ordinary edits. No commit can intervene between
  -- comparison, restoration and the new history entry.
  perform 1 from public.workspace_databases where id = p_database_id for update;
  select columns into current_columns from public.database_tables
    where database_id = p_database_id and id = p_table_id;
  if not found then raise exception 'DATABASE_CHANGED'; end if;
  select * into previous from public.database_rows where id = p_row_id and table_id = p_table_id;

  if p_undo_of is not null then
    select * into source from public.database_changes
      where table_id = p_table_id and id = p_undo_of and row_id = p_row_id and undone_by is null;
    if not found or p_columns is distinct from current_columns or p_token is not null then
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
        insert into public.database_rows(id,table_id,created_at,xrag_origin_id)
          values(p_row_id,p_table_id,source.row_created_at,source.row_xrag_origin_id);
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

  result := database_history.change_database_row(p_database_id,p_table_id,p_user_id,p_operation,
    p_row_id,p_token,p_values,p_columns);
  select * into updated from public.database_rows where id = p_row_id and table_id = p_table_id;
  if previous.values is not distinct from updated.values then return result; end if;
  insert into public.database_changes(table_id,user_id,agent_id,operation,row_id,row_created_at,row_xrag_origin_id,
    row_label,cells,undo_of,from_row_automation)
  values (
    p_table_id,p_user_id,p_agent_id,
    case when previous.id is null then 'add' when updated.id is null then 'delete' else 'update' end,
    p_row_id,coalesce(previous.created_at,updated.created_at),
    case when updated.id is null then previous.xrag_origin_id end,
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
revoke all on function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid)
  from public, anon, authenticated;
grant execute on function public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid)
  to service_role;
