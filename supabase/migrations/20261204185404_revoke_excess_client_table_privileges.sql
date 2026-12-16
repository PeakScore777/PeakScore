-- RLS does not govern TRUNCATE, and browser clients do not need table DDL privileges.
-- Remove excess table privileges from public API roles without changing SELECT/INSERT/UPDATE/DELETE.
-- Also stop granting these privileges to future tables created by postgres in public.

begin;

revoke truncate, references, trigger, maintain
  on all tables in schema public
  from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain
  on tables
  from anon, authenticated;

commit;
;
