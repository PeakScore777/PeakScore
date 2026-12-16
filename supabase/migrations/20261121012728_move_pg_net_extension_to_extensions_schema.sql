-- Recreate pg_net in the non-exposed extensions namespace as recommended by Supabase.
-- The existing Orby pg_cron job calls net.http_post and remains unchanged.
-- The queue was verified empty before this migration; pg_net's temporary response
-- history (default six-hour retention) is reset when extension-owned objects are recreated.
create schema if not exists extensions;
drop extension if exists pg_net;
create extension pg_net with schema extensions;;
