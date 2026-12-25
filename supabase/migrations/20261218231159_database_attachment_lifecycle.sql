-- Objects are private even from workspace members until the corresponding cell
-- is committed. Downloads are proxied after an RLS read of that exact cell.
-- No listing, signed URLs or direct uploads to the bucket are permitted.
drop policy read_database_attachment on storage.objects;
drop policy upload_database_attachment on storage.objects;

create table public.database_attachments (
  path text primary key,
  metadata jsonb not null check (metadata->>'path' = path),
  user_id uuid references auth.users(id) on delete set null,
  row_id uuid references public.database_rows(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '1 hour')
);
create index database_attachments_row on public.database_attachments(row_id);
create index database_attachments_owner on public.database_attachments(user_id);
create index database_attachments_expiry on public.database_attachments(expires_at) where row_id is null;
alter table public.database_attachments enable row level security;
revoke all on public.database_attachments from public, anon, authenticated;
grant all on public.database_attachments to service_role;

-- A committed object belongs to one row. Unlinking or a cascading delete
-- retires the path permanently; failed Storage cleanup can then be retried
-- without racing a subsequent reattachment. Detached drafts expire after 1 h.
create function public.bind_database_cells() returns trigger
  language plpgsql security invoker set search_path = '' as $$
declare
  column_spec jsonb;
  cell jsonb;
  file jsonb;
begin
  if tg_op = 'UPDATE' then
    update public.database_attachments a set row_id = null
      where a.row_id = new.id
        and not new.values @> jsonb_build_object(split_part(a.path,'/',3),jsonb_build_array(a.metadata));
  end if;
  for column_spec in
    select c from public.database_tables t cross join lateral jsonb_array_elements(t.columns) c
      where t.id = new.table_id and c->>'type' in ('attachment','link')
  loop
    cell := new.values->(column_spec->>'id');
    if cell is null then continue; end if;
    if column_spec->>'type' = 'link' then
      -- UUID casts accept mixed case, but JSON equality for incoming links
      -- must use the exact same representation as a record's ID.
      if cell <> to_jsonb((cell#>>'{}')::uuid) then raise exception 'DATABASE_INVALID_LINK'; end if;
      continue;
    end if;
    for file in select * from jsonb_array_elements(cell) loop
      update public.database_attachments set row_id = new.id, expires_at = '-infinity'
        where path = file->>'path' and metadata = file
          and split_part(path,'/',2) = new.table_id::text and split_part(path,'/',3) = column_spec->>'id'
          and (row_id = new.id or (row_id is null and expires_at > clock_timestamp()));
      if not found then raise exception 'DATABASE_ATTACHMENT_INVALID'; end if;
    end loop;
  end loop;
  return new;
end $$;
revoke all on function public.bind_database_cells() from public, anon, authenticated;
create trigger bind_database_row_attachments after insert or update of values on public.database_rows
  for each row execute function public.bind_database_cells();

create function public.check_database_targets() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  if exists(select from jsonb_array_elements(new.columns) c where c->>'type' = 'link'
            and c->>'targetTableId' is distinct from ((c->>'targetTableId')::uuid)::text)
    then raise exception 'DATABASE_INVALID_LINK';
  end if;
  return new;
end $$;
revoke all on function public.check_database_targets() from public, anon, authenticated;
create trigger check_database_table_targets before insert or update of columns on public.database_tables
  for each row execute function public.check_database_targets();
