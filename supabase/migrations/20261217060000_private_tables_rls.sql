-- Defensa en profundidad: RLS en las siete tablas de `private` que lo tenían
-- desactivado.
--
-- Revisado antes de escribir esto (16 de diciembre, solo lectura en producción):
-- * Ninguna tiene permisos para anon, authenticated ni service_role: el único
--   rol con permisos es su dueño, postgres.
-- * Se usan solo desde funciones SECURITY DEFINER cuyo dueño es postgres
--   (reserve/complete/delete/prune de creator content, view counts de drive,
--   cuota diaria de video, guard_new_auth_user_email_domain). El dueño de una
--   tabla no está sujeto a RLS mientras no se use FORCE, así que esas funciones
--   siguen funcionando igual.
-- * public.check_signup_email_policy (SECURITY INVOKER) lee
--   blocked_signup_email_domains como el rol que la llama; ese rol ya no tenía
--   permiso de SELECT, así que su comportamiento no cambia con esta migración.
-- Sin políticas: ningún cliente las puede leer ni escribir por el Data API.
alter table if exists private.creator_storage_budget enable row level security;
alter table if exists private.creator_drive_file_views enable row level security;
alter table if exists private.creator_video_daily_quota enable row level security;
alter table if exists private.blocked_signup_email_domains enable row level security;
alter table if exists private.backup_20261214_characters enable row level security;
alter table if exists private.backup_20261214_user_characters enable row level security;
alter table if exists private.backup_20261214_selected_character enable row level security;

-- Que ningún cliente pueda tocar las copias de respaldo, aunque alguien
-- conceda permisos por error en el futuro.
do $$
declare t text;
begin
  foreach t in array array['private.backup_20261214_characters', 'private.backup_20261214_user_characters', 'private.backup_20261214_selected_character'] loop
    if pg_catalog.to_regclass(t) is not null then
      execute format('revoke all on table %s from public, anon, authenticated', t);
    end if;
  end loop;
end;
$$;
