begin;
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.community_poster_collection to service_role;
commit;;
