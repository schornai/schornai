begin;
insert into auth.users(id,email) values
 ('eca00000-0000-4000-8000-000000000001','database-editor@example.test'),
 ('eca00000-0000-4000-8000-000000000002','database-other@example.test');
insert into public.organizations(id,name,description) values ('database-test','Test','');
insert into public.user_roles(user_id,role,organization_id)
 values ('eca00000-0000-4000-8000-000000000001','user','database-test');
insert into public.workspace_databases(id,name,organization_id)
 values ('eca00000-0000-4000-8000-000000000010','Test','database-test');
insert into public.database_tables(id,database_id,name,columns) values
 ('eca00000-0000-4000-8000-000000000020','eca00000-0000-4000-8000-000000000010','Film',
  '[{"id":"eca00000-0000-4000-8000-000000000030","name":"Title","type":"text"}]'),
 ('eca00000-0000-4000-8000-000000000021','eca00000-0000-4000-8000-000000000010','Review',
  '[{"id":"eca00000-0000-4000-8000-000000000031","name":"Film","type":"link","targetTableId":"eca00000-0000-4000-8000-000000000020"}]');
set local role service_role;
do $$
declare
  db uuid := 'eca00000-0000-4000-8000-000000000010';
  film uuid := 'eca00000-0000-4000-8000-000000000020';
  review uuid := 'eca00000-0000-4000-8000-000000000021';
  editor uuid := 'eca00000-0000-4000-8000-000000000001';
  other_user uuid := 'eca00000-0000-4000-8000-000000000002';
  movie uuid := 'eca00000-0000-4000-8000-000000000022';
  critique uuid := gen_random_uuid();
  title uuid := 'eca00000-0000-4000-8000-000000000030';
  link uuid := 'eca00000-0000-4000-8000-000000000031';
  initial_revision uuid;
  film_columns jsonb;
  review_columns jsonb;
  lease jsonb;
  token uuid;
  locked_revision uuid;
begin
  select revision into initial_revision from public.workspace_databases where id = db;
  select columns into film_columns from public.database_tables where id = film;
  select columns into review_columns from public.database_tables where id = review;
  perform public.change_database_row(db,film,editor,'add',movie,null,jsonb_build_object(title,'A'),film_columns);
  assert (select revision <> initial_revision from public.workspace_databases where id = db);
  assert (select r.revision = d.revision from public.database_revisions r
            join public.workspace_databases d using(id) where d.id = db);
  lease := public.change_database_row(db,film,editor,'lock',movie);
  assert lease->'values'->>title::text = 'A';
  token := (lease->>'lockToken')::uuid;
  select revision into locked_revision from public.workspace_databases where id = db;
  update public.database_rows set lock_expires_at = now() + interval '10 seconds' where id = movie;
  assert public.renew_database_row_lock(db,film,editor,movie,token) = lease;
  assert (select lock_expires_at > now() + interval '50 seconds' from public.database_rows where id = movie);
  assert (select revision = locked_revision from public.database_revisions where id = db);
  begin
    perform public.renew_database_row_lock(db,film,other_user,movie,token);
    raise exception 'Another user renewed the lease';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  begin
    perform public.renew_database_row_lock(db,film,editor,movie,gen_random_uuid());
    raise exception 'Another tab renewed the lease';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  begin
    perform public.renew_database_row_lock(gen_random_uuid(),film,editor,movie,token);
    raise exception 'Wrong database accepted';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  perform public.change_database_row(db,film,other_user,'release',movie,token);
  begin
    perform public.change_database_row(db,film,other_user,'update',movie,token,'{}',film_columns);
    raise exception 'Wrong owner accepted';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  begin
    perform public.change_database_row(db,film,editor,'delete',movie);
    raise exception 'Unleased write accepted';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  begin
    perform public.change_database_row(db,film,editor,'lock',movie);
    raise exception 'Second tab acquired lock';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  begin
    perform public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),'[]',editor,title);
    raise exception 'Column removed despite active lease';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  update public.database_rows set lock_expires_at = now() - interval '1 minute' where id = movie;
  begin
    perform public.renew_database_row_lock(db,film,editor,movie,token);
    raise exception 'Expired lease revived';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  begin
    perform public.change_database_row(db,film,editor,'update',movie,token,'{}',film_columns);
    raise exception 'Stale token accepted';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_LOCKED'; end;
  token := (public.change_database_row(db,film,other_user,'lock',movie)->>'lockToken')::uuid;
  perform public.change_database_row(db,film,other_user,'update',movie,token,jsonb_build_object(title,'B'),film_columns);
  assert (select lock_token is null and values->>title::text='B' from public.database_rows where id=movie);
  begin
    perform public.change_database_row(db,review,editor,'add',critique,null,jsonb_build_object(link,gen_random_uuid()),review_columns);
    raise exception 'Invalid link accepted';
  exception when raise_exception then assert sqlerrm='DATABASE_INVALID_LINK'; end;
  perform public.change_database_row(db,review,editor,'add',critique,null,jsonb_build_object(link,movie),review_columns);
  begin
    perform public.change_database_row(db,review,editor,'update',critique,null,jsonb_build_object(link,upper(movie::text)),review_columns);
    raise exception 'Unexpected mixed-case link';
  exception when raise_exception then assert sqlerrm='DATABASE_INVALID_LINK'; end;
  begin
    perform public.replace_database_columns(db,review,(select revision from public.workspace_databases where id=db),
      jsonb_set(review_columns,'{0,targetTableId}',to_jsonb(upper(film::text))),editor);
    raise exception 'Unexpected mixed-case target table';
  exception when raise_exception then assert sqlerrm='DATABASE_INVALID_LINK'; end;
  begin
    perform public.change_database_row(db,film,editor,'delete',movie);
    raise exception 'Dangling reference accepted';
  exception when raise_exception then assert sqlerrm='DATABASE_ROW_REFERENCED'; end;
  begin
    perform public.replace_database_columns(db,film,initial_revision,'[]',editor,title);
    raise exception 'Stale schema accepted';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  perform public.replace_database_columns(db,film,(select revision from public.workspace_databases where id=db),'[]',editor,title);
  assert (select values='{}' from public.database_rows where id=movie);
  begin
    perform public.change_database_row(db,film,editor,'update',movie,null,'{}',film_columns);
    raise exception 'Write to a removed column accepted';
  exception when raise_exception then assert sqlerrm='DATABASE_CHANGED'; end;
  perform public.change_database_row(db,review,editor,'delete',critique);
end $$;
do $$
declare
  db uuid := 'eca00000-0000-4000-8000-000000000010';
  editor uuid := 'eca00000-0000-4000-8000-000000000001';
  files uuid := gen_random_uuid();
  col uuid := gen_random_uuid();
  record_id uuid := gen_random_uuid();
  object_path text := db::text || '/' || files::text || '/' || col::text || '/' || gen_random_uuid()::text;
  file jsonb := jsonb_build_object('path',object_path,'name','doc.pdf','type','application/pdf','size',10);
  file_columns jsonb := jsonb_build_array(jsonb_build_object('id',col,'type','attachment','name','File'));
  cells jsonb := jsonb_build_object(col,jsonb_build_array(file));
begin
  insert into public.database_tables(id,database_id,name,columns) values(files,db,'Files',file_columns);
  insert into public.database_attachments(path,user_id,metadata) values(object_path,editor,file);
  assert (select row_id is null and expires_at > now() from public.database_attachments where path=object_path);
  perform public.change_database_row(db,files,editor,'add',record_id,null,cells,file_columns);
  assert (select row_id = record_id from public.database_attachments where path=object_path);
  begin
    perform public.change_database_row(db,files,editor,'add',gen_random_uuid(),null,cells,file_columns);
    raise exception 'File reused outside its owning row';
  exception when raise_exception then assert sqlerrm='DATABASE_ATTACHMENT_INVALID'; end;
  perform public.change_database_row(db,files,editor,'update',record_id,null,jsonb_build_object(col,null),file_columns);
  assert (select row_id is null and expires_at <= now() from public.database_attachments where path=object_path);
  begin
    perform public.change_database_row(db,files,editor,'update',record_id,null,cells,file_columns);
    raise exception 'Removed file reattached';
  exception when raise_exception then assert sqlerrm='DATABASE_ATTACHMENT_INVALID'; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eca00000-0000-4000-8000-000000000001","organization_roles":[{"organization_id":"database-test","role":"user"}]}',true);
do $$ begin
  assert (select count(id) = 1 from public.workspace_databases where organization_id = 'database-test');
  assert (select count(id) = 1 from public.database_rows where table_id = 'eca00000-0000-4000-8000-000000000020');
  assert not has_table_privilege('authenticated','public.database_tables','UPDATE');
  assert not has_column_privilege('authenticated','public.database_revisions','id','SELECT');
  assert not has_column_privilege('authenticated','public.database_attachments','metadata','SELECT');
  assert not has_column_privilege('anon','public.database_revisions','id','SELECT');
  assert not exists(select from pg_publication_tables where pubname='supabase_realtime'
                        and tablename in ('workspace_databases','database_tables','database_rows'));
  assert not has_column_privilege('authenticated','public.database_rows','lock_token','SELECT');
  assert not has_function_privilege('authenticated','public.renew_database_row_lock(uuid,uuid,uuid,uuid,uuid,boolean)','EXECUTE');
  assert not has_column_privilege('authenticated','public.database_rows','values','UPDATE');
  assert to_regprocedure('public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid)') is null;
  assert not has_function_privilege('authenticated','public.change_database_row(uuid,uuid,uuid,text,uuid,uuid,jsonb,jsonb,text,uuid,uuid,boolean)','EXECUTE');
  assert not has_function_privilege('authenticated','public.replace_database_columns(uuid,uuid,uuid,jsonb,uuid,uuid,text,uuid)','EXECUTE');
end $$;
select set_config('request.jwt.claims','{"sub":"eca00000-0000-4000-8000-000000000002","organization_roles":[{"organization_id":"other","role":"workspace-admin"}]}',true);
do $$ begin
  assert not exists(select id from public.workspace_databases where organization_id = 'database-test');
  assert not exists(select id from public.database_tables where database_id = 'eca00000-0000-4000-8000-000000000010');
  assert not exists(select id from public.database_rows where table_id = 'eca00000-0000-4000-8000-000000000020');
end $$;
rollback;
