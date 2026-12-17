-- PROPUESTA (no está en supabase/migrations: no se aplica con el resto).
-- Requiere revisión del módulo de simulacros y autorización antes de moverla
-- a supabase/migrations y aplicarla.
--
-- Riesgo confirmado (lectura de producción, 17-12-2026):
-- public.finish_simulation_atomic(p_simulation_id, null, answers) crea un
-- intento nuevo y lo cierra en la misma llamada; grant_simulation_rewards solo
-- deduplica por intento, así que repetir la llamada da XP (y monedas en
-- icfes_simulation) sin límite, aunque todas las respuestas sean null. Infla
-- el XP, el nivel y cualquier ranking por XP.
--
-- Corrección propuesta, sin cambiar el flujo legítimo (la página del simulacro
-- abre el intento al cargar el progreso):
-- 1. Solo hay recompensa si el intento existía ANTES de finalizar y duró al
--    menos 5 s por pregunta (máx. 10 min) — el camino "crear y cerrar en la
--    misma llamada" se sigue permitiendo, pero sin recompensa.
-- 2. Al menos una pregunta respondida.
-- 3. Una recompensa por simulacro y usuario (repetir el mismo simulacro no
--    vuelve a pagar) y como máximo 30 simulacros recompensados por día de Bogotá.
--
-- Implementación: un wrapper que decide si se llama a grant_simulation_rewards.
-- Se cambia la llamada dentro de finish_simulation_atomic por:
--
--   if private.simulation_reward_allowed(v_user_id, p_simulation_id, v_attempt_id, v_started_at, v_completed_at, v_total, v_unanswered) then
--     v_rewards := public.grant_simulation_rewards(v_user_id, p_simulation_id, v_attempt_id, v_percentage);
--   else
--     v_rewards := jsonb_build_object('xpAwarded', 0, 'coinsAwarded', 0, 'alreadyRewarded', true,
--       'level', (select level from public.profiles where id = v_user_id));
--   end if;
--
-- y en el camino p_attempt_id null con intento abierto existente, leer también
-- su started_at (hoy queda null): `select id, started_at into v_attempt_id, v_started_at`.

create or replace function private.simulation_reward_allowed(
  p_user uuid, p_simulation uuid, p_attempt uuid, p_started timestamptz, p_completed timestamptz, p_total integer, p_unanswered integer
) returns boolean
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_dia_desde timestamptz := (((now() at time zone 'America/Bogota')::date)::timestamp at time zone 'America/Bogota');
begin
  if p_started is null or p_completed - p_started < least(interval '10 minutes', make_interval(secs => 5 * greatest(p_total, 1))) then
    return false;
  end if;
  if p_unanswered >= p_total then
    return false;
  end if;
  if exists (
    select 1 from public.gamification_events e
    where e.user_id = p_user and e.event_type = 'simulation'
      and e.metadata ->> 'simulation_id' = p_simulation::text
      and e.reference_id <> p_attempt::text
  ) then
    return false;
  end if;
  if (select count(*) from public.gamification_events e
      where e.user_id = p_user and e.event_type = 'simulation' and e.created_at >= v_dia_desde) >= 30 then
    return false;
  end if;
  return true;
end;
$$;
revoke all on function private.simulation_reward_allowed(uuid, uuid, uuid, timestamptz, timestamptz, integer, integer) from public, anon, authenticated;
