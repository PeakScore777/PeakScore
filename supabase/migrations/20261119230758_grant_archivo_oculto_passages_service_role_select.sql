-- The cached Archivo Oculto shelf catalog is read server-side with supabaseAdmin.
-- Keep the grant explicit: newly created tables may not inherit API privileges.
grant select on table public.game_reading_passages to service_role;
;
