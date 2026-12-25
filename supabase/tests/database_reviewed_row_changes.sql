begin;
insert into auth.users(id,email) values
 ('caa00000-0000-4000-8000-000000000001','database-review@example.test');
insert into public.organizations(id,name,description) values ('review-test','Review','');
set local role service_role;
do $$
declare
  db uuid := gen_random_uuid();
  films uuid := gen_random_uuid();
  reviews uuid := gen_random_uuid();
  movie uuid := gen_random_uuid();
  critique uuid := gen_random_uuid();
  editor uuid := 'caa00000-0000-4000-8000-000000000001';
  title uuid := gen_random_uuid();
  link uuid := gen_random_uuid();
  columns_json jsonb := jsonb_build_array(jsonb_build_object('id',title,'type','text','name','Title'));
  review_columns jsonb := jsonb_build_array(jsonb_build_object('id',link,'type','link','name','Film','targetTableId',films));
  seen jsonb := jsonb_build_object(title,'A');
  edited jsonb := jsonb_build_object(title,'B');
  op text;
  signature text := 'public.change_reviewed_database_row(uuid,uuid,uuid,text,uuid,boolean,jsonb,jsonb,jsonb)';
begin
  assert not has_function_privilege('authenticated',signature,'execute');
  assert not has_function_privilege('anon',signature,'execute');
  insert into public.workspace_databases(id,name,organization_id) values(db,'Library','review-test');
  insert into public.database_tables(id,database_id,name,columns) values
    (films,db,'Films',columns_json),(reviews,db,'Reviews',review_columns);
  perform public.change_reviewed_database_row(db,films,editor,'add',movie,false,columns_json,'{}',seen);
  -- Another editor commits after the host has checked the confirmation.
  perform public.change_database_row(db,films,editor,'update',movie,null,edited,columns_json);
  foreach op in array array['update','delete'] loop
    begin
      perform public.change_reviewed_database_row(db,films,editor,op,movie,false,columns_json,seen,seen);
      raise exception 'Accepted a stale row';
    exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  end loop;
  assert (select r.values = edited from public.database_rows r where r.id=movie);
  assert (select count(*)=2 from public.database_changes where row_id=movie);
  begin
    perform public.change_reviewed_database_row(db,films,editor,'add',gen_random_uuid(),false,'[]','{}');
    raise exception 'Accepted a stale schema';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  perform public.change_reviewed_database_row(db,films,editor,'update',movie,false,columns_json,edited,seen);
  perform public.change_database_row(db,reviews,editor,'add',critique,null,jsonb_build_object(link,movie),review_columns);
  -- A linked row hidden from this editor never crossed the review boundary.
  update public.database_tables set own_rows_only=true where id=films;
  update public.database_rows set owner_id=null where id=movie;
  perform public.change_reviewed_database_row(db,reviews,editor,'delete',critique,false,review_columns,'{}');
  assert not exists(select from public.database_rows where id=critique);
  begin
    perform public.change_reviewed_database_row(db,films,editor,'delete',movie,false,columns_json,seen);
    raise exception 'Review bypassed row access';
  exception when raise_exception then assert sqlerrm = 'DATABASE_CHANGED'; end;
  perform public.change_reviewed_database_row(db,films,editor,'delete',movie,true,columns_json,seen);
  assert not exists(select from public.database_rows where id=movie);
end $$;
rollback;
