-- Hocuspocus delivers committed changes. Only the server-side access check
-- needs these generation markers to recover missed writes.
alter publication supabase_realtime drop table public.database_notifications;
