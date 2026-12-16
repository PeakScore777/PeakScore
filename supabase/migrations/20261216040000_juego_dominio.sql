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
  created_at timestamptz not null default now()
);

create index if not exists juego_evidencias_user_concept_idx on public.juego_evidencias (user_id, concept_id, created_at desc);
create index if not exists juego_evidencias_user_time_idx on public.juego_evidencias (user_id, created_at desc);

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
