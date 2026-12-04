-- Realtime's send() function is owned by Supabase's internal
-- supabase_realtime_admin role. The project's postgres role cannot remove the
-- extension-owned PUBLIC EXECUTE ACL; client authorization is enforced by the
-- strict realtime.messages RLS policy created in the preceding migration:
-- only event='typing', the caller's own auth.uid(), and the exact payload shape
-- can be inserted by authenticated clients. Server-owned deletion triggers run
-- as postgres (BYPASSRLS) and use this function to publish private events.
begin;
grant execute on function realtime.send(jsonb, text, text, boolean) to postgres;
commit;
