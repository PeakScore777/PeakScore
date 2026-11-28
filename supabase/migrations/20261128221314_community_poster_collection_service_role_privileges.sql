-- The poster API uses the server-only service-role Supabase client for Storage
-- and catalogue writes. RLS bypass does not replace SQL table privileges.
grant usage on schema public to service_role;
grant select, insert, update, delete
  on table public.community_poster_collection
  to service_role;
