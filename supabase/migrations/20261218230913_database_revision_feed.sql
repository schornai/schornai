-- Postgres Changes cannot apply per-row RLS to DELETE events. Publish only
-- revision IDs in a server-only feed; browsers have no SELECT grant at all,
-- including on its replica identity. Hocuspocus authorizes each room via RLS.
alter publication supabase_realtime drop table public.workspace_databases;

create table public.database_revisions (
  id uuid primary key references public.workspace_databases(id) on delete cascade,
  revision uuid not null
);
alter table public.database_revisions enable row level security;
revoke all on public.database_revisions from public, anon, authenticated;
grant all on public.database_revisions to service_role;
insert into public.database_revisions select id, revision from public.workspace_databases;

create function public.publish_database_revision() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.database_revisions(id,revision) values(new.id,new.revision)
    on conflict(id) do update set revision = excluded.revision;
  return new;
end $$;
revoke all on function public.publish_database_revision() from public, anon, authenticated;
create trigger changed_database_revision after insert or update of revision on public.workspace_databases
  for each row execute function public.publish_database_revision();

alter publication supabase_realtime add table public.database_revisions;
