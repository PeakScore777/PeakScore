-- El Dorado: evidencias de aprendizaje y diagnóstico (motor de dominio académico).
--
-- Cada respuesta que el servidor revisa deja una evidencia: concepto, modalidad
-- (reconocer, definir, aplicar, relacionar, error), contexto (combate, élite,
-- jefe, NPC…), competencia Saber 11 y si fue correcta. El dominio de cada
-- concepto se calcula a partir de estas filas (lib/game/mastery.mjs), así que
-- el navegador no puede otorgarse conceptos dominados: solo el servidor
-- escribe, y solo después de revisar la respuesta.
--
-- Es aditiva: no toca tablas ni políticas existentes.

create table if not exists public.juego_evidencias (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  concept_id text not null check (concept_id ~ '^[a-z0-9-]{2,40}$'),
  card_id text not null check (card_id ~ '^[a-z0-9-]{2,40}$'),
  modo text not null check (modo in ('reconocer', 'definir', 'aplicar', 'relacionar', 'error')),
  contexto text not null check (contexto in ('combate', 'elite', 'jefe', 'npc', 'repaso', 'diagnostico', 'simulador', 'exploracion')),
  competencia text check (competencia is null or competencia ~ '^[a-z]+\.[a-z0-9-]+$'),
  correcta boolean not null,
  -- Si se respondió con la pluma, cuenta como práctica, no como prueba de dominio.
  con_pista boolean not null default false,
  -- Identificador de la respuesta (lo genera el juego por pregunta mostrada):
  -- si la misma petición llega dos veces, no se duplica la evidencia.
  intento uuid,
  created_at timestamptz not null default now()
);

create index if not exists juego_evidencias_user_concept_idx on public.juego_evidencias (user_id, concept_id, created_at desc);
create index if not exists juego_evidencias_user_time_idx on public.juego_evidencias (user_id, created_at desc);
-- Para bases locales que ya tenían la tabla de un borrador anterior.
alter table public.juego_evidencias add column if not exists con_pista boolean not null default false;
alter table public.juego_evidencias add column if not exists intento uuid;
create unique index if not exists juego_evidencias_intento_idx on public.juego_evidencias (user_id, intento, concept_id) where intento is not null;

alter table public.juego_evidencias enable row level security;

-- El estudiante lee solo sus evidencias (para su perfil en cualquier dispositivo).
drop policy if exists "juego_evidencias_select_own" on public.juego_evidencias;
create policy "juego_evidencias_select_own" on public.juego_evidencias
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Nadie escribe desde el navegador: solo el servidor con service_role, después de revisar la respuesta.
revoke insert, update, delete on table public.juego_evidencias from public, anon, authenticated;
grant select on table public.juego_evidencias to authenticated;
grant all on table public.juego_evidencias to service_role;

-- Diagnóstico inicial (Prueba del Sabio): resultado por competencia, 0 a 1.
create table if not exists public.juego_diagnosticos (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  resultados jsonb not null check (jsonb_typeof(resultados) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists juego_diagnosticos_user_idx on public.juego_diagnosticos (user_id, created_at desc);
alter table public.juego_diagnosticos enable row level security;
drop policy if exists "juego_diagnosticos_select_own" on public.juego_diagnosticos;
create policy "juego_diagnosticos_select_own" on public.juego_diagnosticos
  for select to authenticated
  using ((select auth.uid()) = user_id);
revoke insert, update, delete on table public.juego_diagnosticos from public, anon, authenticated;
grant select on table public.juego_diagnosticos to authenticated;
grant all on table public.juego_diagnosticos to service_role;

-- Registro atómico de evidencias con tope diario (día de Bogotá). Toma el
-- mismo candado por usuario que las recompensas y las pistas, así que dos
-- solicitudes simultáneas no pueden pasar el tope: o entra el lote completo o
-- no entra nada. Lee de juego_intentos si se usó la pista en esa carta.
drop function if exists public.juego_registrar_evidencias(uuid, text, text[], text, text, text, boolean);
create or replace function public.juego_registrar_evidencias(
  p_user uuid, p_card text, p_conceptos text[], p_modo text, p_contexto text, p_competencia text, p_correcta boolean, p_intento uuid
)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_tope constant integer := 1500;
  v_dia date := (pg_catalog.now() at time zone 'America/Bogota')::date;
  v_desde timestamptz := (v_dia::timestamp at time zone 'America/Bogota');
  v_hoy integer;
  v_n integer;
  v_pista boolean;
  v_c text;
begin
  v_n := coalesce(cardinality(p_conceptos), 0);
  if p_user is null or p_card !~ '^[a-z0-9-]{2,40}$' or v_n < 1 or v_n > 5 or p_correcta is null
     or p_modo not in ('reconocer', 'definir', 'aplicar', 'relacionar', 'error')
     or p_contexto not in ('combate', 'elite', 'jefe', 'npc', 'repaso', 'diagnostico', 'simulador', 'exploracion')
     or (p_competencia is not null and p_competencia !~ '^[a-z]+\.[a-z0-9-]+$') then
    raise exception 'Invalid evidence' using errcode = '22023';
  end if;
  foreach v_c in array p_conceptos loop
    if v_c is null or v_c !~ '^[a-z0-9-]{2,40}$' then
      raise exception 'Invalid concept' using errcode = '22023';
    end if;
  end loop;
  if (select count(distinct x) from unnest(p_conceptos) x) <> v_n then
    raise exception 'Duplicated concept' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));

  -- Reintento de la misma respuesta: ya quedó registrada.
  if p_intento is not null and exists (select 1 from public.juego_evidencias e where e.user_id = p_user and e.intento = p_intento) then
    return 0;
  end if;

  select count(*) into v_hoy from public.juego_evidencias e where e.user_id = p_user and e.created_at >= v_desde;
  if v_hoy + v_n > v_tope then
    return 0;
  end if;

  select coalesce(i.pista, false) into v_pista from private.juego_intentos i
  where i.user_id = p_user and i.dia = v_dia and i.card_id = p_card;

  insert into public.juego_evidencias (user_id, concept_id, card_id, modo, contexto, competencia, correcta, con_pista, intento)
  select p_user, c, p_card, p_modo, p_contexto, p_competencia, p_correcta, coalesce(v_pista, false), p_intento
  from unnest(p_conceptos) c;
  return v_n;
end;
$$;

revoke all on function public.juego_registrar_evidencias(uuid, text, text[], text, text, text, boolean, uuid) from public, anon, authenticated;
grant execute on function public.juego_registrar_evidencias(uuid, text, text[], text, text, text, boolean, uuid) to service_role;
