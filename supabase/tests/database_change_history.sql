begin;
insert into auth.users(id,email) values
 ('eca00000-0000-4000-8000-000000000001','database-editor@example.test');
insert into public.user_profiles(id,first_name,last_name)
 values ('eca00000-0000-4000-8000-000000000001','Anja','Kern')
 on conflict(id) do update set first_name='Anja', last_name='Kern';
insert into public.organizations(id,name,description) values ('history-test','Test','');
insert into public.chatbots(id,name,description,organization_id,roles,config)
  values ('history-agent','Planner','','history-test','[]','{}');
set local role service_role;
do $$
declare
  db uuid := gen_random_uuid();
  film uuid := gen_random_uuid();
  editor uuid := 'eca00000-0000-4000-8000-000000000001';
  movie uuid := gen_random_uuid();
  title uuid := gen_random_uuid();
  score uuid := gen_random_uuid();
  file_col uuid := gen_random_uuid();
  link uuid := gen_random_uuid();
  normal jsonb := jsonb_build_array(
    jsonb_build_object('id',title,'type','text','name','Title'),
    jsonb_build_object('id',score,'type','number','name','Score'),
    jsonb_build_object('id',file_col,'type','attachment','name','Files'),
    jsonb_build_object('id',link,'type','link','name','See also','targetTableId',film));
  object_path text := db::text || '/' || film::text || '/' || file_col::text || '/' || gen_random_uuid()::text;
  file jsonb := jsonb_build_object('path',object_path,'name','doc.pdf','type','application/pdf','size',10);
  initial jsonb := jsonb_build_object(title,'A',score,0,file_col,jsonb_build_array(file));
  added uuid;
  changed uuid;
  inverse uuid;
  deleted uuid;
  altered uuid;
  newer uuid;
  repeated uuid;
  schema_change uuid;
  original_time timestamptz;
  lease uuid;
begin
  insert into public.workspace_databases(id,name,organization_id) values(db,'History','history-test');
  insert into public.database_tables(id,database_id,name,columns) values(film,db,'Films',normal);
  insert into public.database_attachments(path,user_id,metadata) values(object_path,editor,file);

  added := (public.change_database_row(db,film,editor,'add',movie,null,initial,normal)->>'changeId')::uuid;
  select created_at into original_time from public.database_rows where id=movie;
  assert (select user_id=editor and user_name='Anja Kern' and agent_id is null and row_label='A'
          from public.database_changes where id=added);
  lease := (public.change_database_row(db,film,editor,'lock',movie)->>'lockToken')::uuid;
  perform public.change_database_row(db,film,editor,'release',movie,lease);
  perform public.change_database_row(db,film,editor,'update',movie,null,initial,normal);
  assert (select count(*)=1 from public.database_changes where table_id=film);
  changed := (public.change_database_row(db,film,editor,'update',movie,null,
    jsonb_build_object(title,'B'),normal,'history-agent')->>'changeId')::uuid;
  assert (select user_id=editor and user_name='Anja Kern' and agent_id='history-agent' and agent_name='Planner'
          and jsonb_array_length(cells)=1 and cells->0->>'before'='A' and cells->0->>'after'='B'
          from public.database_changes where id=changed);
  perform public.change_database_row(db,film,editor,'update',movie,null,jsonb_build_object(score,4),normal);
  -- A later independent write of the same value still wins. Undoing those
  -- writes via history, rather than retyping, allows the earlier undo.
  newer := (public.change_database_row(db,film,editor,'update',movie,null,jsonb_build_object(title,'C'),normal)->>'changeId')::uuid;
  repeated := (public.change_database_row(db,film,editor,'update',movie,null,jsonb_build_object(title,'B'),normal)->>'changeId')::uuid;
  begin
    perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,changed);
    raise exception 'A later write was overwritten when the value matched';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,repeated);
  perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,newer);
  begin
    perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,added);
    raise exception 'Deleted a row with subsequent edits';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  lease := (public.change_database_row(db,film,editor,'lock',movie)->>'lockToken')::uuid;
  begin
    perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,changed);
    raise exception 'Edited a locked row';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  perform public.change_database_row(db,film,editor,'release',movie,lease);
  inverse := (public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,changed)->>'changeId')::uuid;
  assert (select values->>title::text='A' and values->>score::text='4' from public.database_rows where id=movie);
  assert (select undone_by=inverse from public.database_changes where id=changed);
  assert (select undo_of=changed and agent_id is null from public.database_changes where id=inverse);
  begin
    perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,changed);
    raise exception 'Double undo accepted';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  perform public.change_database_row(db,film,editor,'update',movie,null,jsonb_build_object(title,'C'),normal);
  begin
    perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,inverse);
    raise exception 'Overwrote a later value';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;

  altered := (public.change_database_row(db,film,editor,'update',movie,null,
    jsonb_build_object(score,null,file_col,null),normal)->>'changeId')::uuid;
  assert (select row_id is null and history_table_id=film and expires_at<now()
          from public.database_attachments where path=object_path);
  perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,altered);
  assert (select row_id=movie from public.database_attachments where path=object_path);
  assert (select values->>score::text='4' from public.database_rows where id=movie);

  perform public.change_database_row(db,film,editor,'update',movie,null,jsonb_build_object(link,movie),normal);
  deleted := (public.change_database_row(db,film,editor,'delete',movie)->>'changeId')::uuid;
  assert not exists(select from public.database_rows where id=movie);
  perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,deleted);
  assert (select created_at=original_time and values->>link::text=movie::text from public.database_rows where id=movie);
  assert (select row_id=movie from public.database_attachments where path=object_path);

  -- Reversing a restored column must respect a later edit even when the
  -- editor typed the restored value again. Explicit inverses cancel the edits.
  schema_change := public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),
    normal-0,editor,title);
  inverse := public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),
    normal,editor,null,null,schema_change);
  newer := (public.change_database_row(db,film,editor,'update',movie,null,jsonb_build_object(title,'X'),normal)->>'changeId')::uuid;
  repeated := (public.change_database_row(db,film,editor,'update',movie,null,jsonb_build_object(title,'C'),normal)->>'changeId')::uuid;
  begin
    perform public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),
      normal-0,editor,null,null,inverse);
    raise exception 'Removed a restored column with a later matching value';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  assert (select values->>title::text='C' from public.database_rows where id=movie);
  assert (select undone_by is null from public.database_changes where id=inverse);
  perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,repeated);
  perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal,null,newer);
  perform public.change_database_row(db,film,editor,'update',movie,null,jsonb_build_object(score,5),normal);
  schema_change := public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),
    normal-0,editor,null,null,inverse);
  assert (select not values ? title::text and values->>score::text='5' from public.database_rows where id=movie);
  perform public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),
    normal,editor,null,null,schema_change);

  schema_change := public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),
    normal-2,editor,file_col,'history-agent');
  assert (select not values ? file_col::text from public.database_rows where id=movie);
  assert (select value=jsonb_build_array(file) from public.database_removed_cells where change_id=schema_change);
  perform public.change_database_row(db,film,editor,'update',movie,null,jsonb_build_object(title,'D'),normal-2);
  begin
    perform public.change_database_row(db,film,editor,'undo',movie,null,'{}',normal-2,null,schema_change);
    raise exception 'Used row grant to undo a column';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  inverse := public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),
    normal,editor,null,null,schema_change);
  assert (select values->file_col::text=jsonb_build_array(file) and values->>title::text='D'
          from public.database_rows where id=movie);
  assert (select row_id=movie from public.database_attachments where path=object_path);
  perform public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),
    normal-2,editor,null,null,inverse);
  assert (select row_id is null and history_table_id=film from public.database_attachments where path=object_path);

  schema_change := public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),
    normal,editor);
  -- New data in an added column prevents undoing that column.
  object_path := db::text || '/' || film::text || '/' || file_col::text || '/' || gen_random_uuid()::text;
  file := file || jsonb_build_object('path',object_path);
  insert into public.database_attachments(path,user_id,metadata) values(object_path,editor,file);
  perform public.change_database_row(db,film,editor,'update',movie,null,jsonb_build_object(file_col,jsonb_build_array(file)),normal);
  begin
    perform public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),
      normal-2,editor,null,null,schema_change);
    raise exception 'Removed a newly populated column';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  assert (select undone_by is null from public.database_changes where id=schema_change);
  delete from public.workspace_databases where id=db;
  assert not exists(select from public.database_changes where table_id=film);
  assert (select row_id is null and history_table_id is null and expires_at<now()
          from public.database_attachments where path=object_path);
end $$;
reset role;
do $$ begin
  assert not has_table_privilege('authenticated','public.database_changes','SELECT');
  assert not has_table_privilege('authenticated','public.database_changes','UPDATE');
  assert not has_table_privilege('authenticated','public.database_removed_cells','SELECT');
  assert not has_schema_privilege('authenticated','database_history','USAGE');
  assert not has_table_privilege('anon','public.database_changes','SELECT');
end $$;
rollback;
