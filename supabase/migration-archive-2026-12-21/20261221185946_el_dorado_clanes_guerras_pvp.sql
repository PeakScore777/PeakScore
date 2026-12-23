-- El Dorado online: clanes, honor, fortalezas, exploración, guerras de 12 h,
-- PvP 1v1–5v5 y mundo compartido (sesiones de instancia + Realtime privado).
--
-- Reglas de seguridad (mismas que el resto del juego):
-- * Toda escritura pasa por funciones SECURITY DEFINER que solo ejecuta
--   service_role (las rutas /api/el-dorado/*). El usuario sale de la sesión del
--   servidor (p_user), nunca de un id enviado por el navegador.
-- * Las respuestas correctas viven en private.el_preguntas: el navegador nunca
--   las ve antes de responder. Cada asignación paga una sola vez.
-- * El honor es un libro mayor (private.el_honor) con clave idempotente única;
--   el gasto no borra el honor histórico.
-- * Las guerras duran exactamente 12 h desde que el servidor las acepta; se
--   cierran con la hora del servidor y su resultado queda inmutable.
-- * Las tablas públicas tienen RLS sin políticas de escritura; la lectura del
--   navegador también va por funciones (no se expone nada privado).
-- * Realtime: canales privados con políticas en realtime.messages (solo si el
--   esquema realtime existe, como en Supabase).

-- ---------------------------------------------------------------- Configuración central
create table if not exists private.el_reglas (
  clave text primary key check (clave ~ '^[a-z_]{3,40}$'),
  valor jsonb not null
);
alter table private.el_reglas enable row level security;
revoke all on table private.el_reglas from public, anon, authenticated;
grant all on table private.el_reglas to service_role;

insert into private.el_reglas (clave, valor) values
  -- Honor por respuesta correcta según dificultad (1 fácil, 2 media, 3 difícil).
  ('honor_por_dificultad', '{"1": 4, "2": 7, "3": 11}'),
  ('honor_diario_max', '160'),
  ('preguntas_honor_dia_max', '40'),
  ('pregunta_vigencia_seg', '120'),
  -- Guerras.
  ('guerra_horas', '12'),
  ('guerra_desafio_horas', '24'),
  ('guerra_puntos_por_dificultad', '{"1": 10, "2": 16, "3": 24}'),
  ('guerra_preguntas_por_jugador', '60'),
  ('guerra_honor_ganador', '400'),
  ('guerra_honor_perdedor', '80'),
  ('guerra_honor_empate', '200'),
  -- PvP.
  ('pvp_rondas', '7'),
  ('pvp_ronda_seg', '25'),
  ('pvp_honor_victoria', '30'),
  ('pvp_honor_participacion', '8'),
  -- Mundo compartido (Realtime Free: 200 conexiones, 100 mensajes/s por proyecto).
  ('mundo_capacidad_instancia', '8'),
  ('mundo_instancias', '4'),
  ('mundo_latido_seg', '60')
on conflict (clave) do nothing;

create or replace function private.el_regla(p_clave text)
returns jsonb language sql stable security definer set search_path to ''
as $$ select valor from private.el_reglas where clave = p_clave $$;
revoke all on function private.el_regla(text) from public, anon, authenticated;

-- Costos de mejora de cada estructura por nivel (honor y materiales).
create table if not exists private.el_costos (
  estructura text not null,
  nivel integer not null check (nivel between 1 and 40),
  honor integer not null check (honor >= 0),
  materiales jsonb not null default '{}'::jsonb,
  minutos integer not null default 0 check (minutos between 0 and 1440),
  requiere_nivel integer not null default 1 check (requiere_nivel between 1 and 40),
  primary key (estructura, nivel)
);
alter table private.el_costos enable row level security;
revoke all on table private.el_costos from public, anon, authenticated;
grant all on table private.el_costos to service_role;

-- 40 niveles por estructura. Un nivel de estructura nunca supera el nivel del clan.
insert into private.el_costos (estructura, nivel, honor, materiales, minutos, requiere_nivel)
select e.id, n,
       round(e.base * n * (1 + n / 5.0))::integer,
       case when n >= 5 then jsonb_build_object(e.material, least(20, (n + 1) / 2)) else '{}'::jsonb end,
       least(1440, n * n * 2),
       n
from (values
  ('murallas', 120, 'hierro-orco'), ('torres', 140, 'hierro-orco'), ('porton', 100, 'hierro-orco'),
  ('salon', 200, 'cristal-alma'), ('cuartel', 130, 'piel-gruesa'), ('herreria', 120, 'brasa-viva'),
  ('biblioteca', 150, 'cristal-alma'), ('establos', 110, 'piel-gruesa'), ('almacen', 90, 'hueso'),
  ('jardines', 80, 'polvo-niebla'), ('estandartes', 60, 'polvo-niebla'), ('vigia', 100, 'colmillo-lobo')
) as e(id, base, material)
cross join generate_series(1, 40) as n
on conflict do nothing;

-- Nivel del clan (1–40) por honor histórico: 50·(n−1)² → nivel 40 con 76 050 de honor.
create or replace function private.el_nivel_por_honor(p_honor bigint)
returns integer language sql immutable set search_path to ''
as $$ select least(40, 1 + floor(sqrt(greatest(p_honor, 0) / 50.0))::integer) $$;
revoke all on function private.el_nivel_por_honor(bigint) from public, anon, authenticated;
-- Etapa visual de la fortaleza (1–5) según el nivel: cada 8 niveles cambia de aspecto.
create or replace function private.el_etapa_por_nivel(p_nivel integer)
returns integer language sql immutable set search_path to ''
as $$ select least(5, 1 + (greatest(p_nivel, 1) - 1) / 8) $$;
revoke all on function private.el_etapa_por_nivel(integer) from public, anon, authenticated;

insert into private.el_reglas (clave, valor) values ('clan_costo_creacion', '250') on conflict (clave) do nothing;

-- ---------------------------------------------------------------- Clanes
create table if not exists public.el_clanes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(btrim(nombre)) between 3 and 32 and nombre !~ '[<>]'),
  etiqueta text not null check (etiqueta ~ '^[A-Z0-9]{2,5}$'),
  emblema text not null check (emblema ~ '^[a-z-]{2,24}$'),
  estandarte text not null check (estandarte ~ '^[a-z-]{2,24}$'),
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  descripcion text not null default '' check (char_length(descripcion) <= 280 and descripcion !~ '[<>]'),
  lider uuid not null,
  honor_total bigint not null default 0 check (honor_total >= 0),
  honor_disponible bigint not null default 0 check (honor_disponible >= 0 and honor_disponible <= honor_total),
  nivel integer not null default 1 check (nivel between 1 and 40),
  etapa integer not null default 1 check (etapa between 1 and 5),
  region text not null check (region ~ '^[a-z-]{2,24}$'),
  pos_x integer not null,
  pos_y integer not null,
  victorias integer not null default 0,
  derrotas integer not null default 0,
  creado_at timestamptz not null default now(),
  disuelto_at timestamptz
);
create unique index if not exists el_clanes_nombre_activo on public.el_clanes (lower(nombre)) where disuelto_at is null;
create unique index if not exists el_clanes_etiqueta_activa on public.el_clanes (etiqueta) where disuelto_at is null;

create table if not exists public.el_clan_miembros (
  user_id uuid primary key, -- un jugador, un solo clan activo
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  rol text not null check (rol in ('lider', 'colider', 'oficial', 'miembro')),
  honor_aportado bigint not null default 0 check (honor_aportado >= 0),
  unido_at timestamptz not null default now()
);
create index if not exists el_clan_miembros_clan on public.el_clan_miembros (clan_id);
-- Exactamente un líder por clan.
create unique index if not exists el_clan_un_lider on public.el_clan_miembros (clan_id) where rol = 'lider';

create table if not exists public.el_clan_solicitudes (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  user_id uuid not null,
  tipo text not null check (tipo in ('invitacion', 'solicitud')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada', 'cancelada')),
  creado_por uuid not null,
  creado_at timestamptz not null default now(),
  resuelto_at timestamptz
);
create unique index if not exists el_clan_solicitud_pendiente on public.el_clan_solicitudes (clan_id, user_id) where estado = 'pendiente';

create table if not exists public.el_clan_estructuras (
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  estructura text not null check (estructura in ('murallas','torres','porton','salon','cuartel','herreria','biblioteca','establos','almacen','jardines','estandartes','vigia')),
  nivel integer not null default 0 check (nivel between 0 and 40),
  mejora_hasta timestamptz,
  actualizado_at timestamptz not null default now(),
  primary key (clan_id, estructura)
);

create table if not exists public.el_clan_historial (
  id bigint generated always as identity primary key,
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  tipo text not null check (tipo ~ '^[a-z_]{3,40}$'),
  actor uuid,
  datos jsonb not null default '{}'::jsonb,
  creado_at timestamptz not null default now()
);
create index if not exists el_clan_historial_clan on public.el_clan_historial (clan_id, creado_at desc);

-- Libro mayor del honor: + ganado, - gastado. ref única = idempotencia.
create table if not exists private.el_honor (
  id bigint generated always as identity primary key,
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  user_id uuid,
  delta bigint not null check (delta <> 0),
  fuente text not null check (fuente in ('pregunta','guerra','guerra_participacion','pvp','mejora','evento')),
  ref text not null unique check (char_length(ref) between 3 and 160),
  creado_at timestamptz not null default now()
);
create index if not exists el_honor_user_dia on private.el_honor (user_id, creado_at) where delta > 0;

-- Exploración: qué clanes descubrió cada jugador (y por tanto su clan).
create table if not exists public.el_descubrimientos (
  user_id uuid not null,
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  descubierto_at timestamptz not null default now(),
  primary key (user_id, clan_id)
);
create table if not exists public.el_exploracion (
  user_id uuid not null,
  region text not null check (region ~ '^[a-z-]{2,24}$'),
  explorado_at timestamptz not null default now(),
  primary key (user_id, region)
);

-- ---------------------------------------------------------------- Preguntas asignadas (honor, guerra, PvP)
create table if not exists private.el_preguntas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  contexto text not null check (contexto in ('honor', 'guerra', 'pvp')),
  ref uuid, -- guerra o partida
  ronda integer,
  pregunta_id text not null check (pregunta_id ~ '^[a-z0-9:_-]{2,80}$'),
  opciones text[] not null check (cardinality(opciones) between 2 and 6),
  correcta text not null,
  materia text not null check (char_length(materia) between 2 and 40),
  dificultad integer not null check (dificultad between 1 and 3),
  creada_at timestamptz not null default now(),
  expira_at timestamptz not null,
  respondida_at timestamptz,
  respuesta text,
  acierto boolean,
  check (correcta = any (opciones))
);
-- Una misma pregunta no paga dos veces al mismo jugador en el mismo contexto/guerra/partida.
create unique index if not exists el_preguntas_honor_unica on private.el_preguntas (user_id, pregunta_id) where contexto = 'honor';
create unique index if not exists el_preguntas_guerra_unica on private.el_preguntas (user_id, ref, pregunta_id) where contexto = 'guerra';
create unique index if not exists el_preguntas_pvp_ronda on private.el_preguntas (user_id, ref, ronda) where contexto = 'pvp';
create index if not exists el_preguntas_user_dia on private.el_preguntas (user_id, contexto, creada_at);

-- ---------------------------------------------------------------- Guerras
create table if not exists public.el_guerras (
  id uuid primary key default gen_random_uuid(),
  atacante uuid not null references public.el_clanes(id) on delete cascade,
  defensor uuid not null references public.el_clanes(id) on delete cascade,
  estado text not null default 'desafio' check (estado in ('desafio', 'activa', 'cerrada', 'rechazada', 'expirada')),
  declarada_por uuid not null,
  declarada_at timestamptz not null default now(),
  desafio_vence_at timestamptz not null,
  inicia_at timestamptz,
  termina_at timestamptz,
  puntos_atacante integer not null default 0 check (puntos_atacante >= 0),
  puntos_defensor integer not null default 0 check (puntos_defensor >= 0),
  ganador uuid,
  cerrada_at timestamptz,
  check (atacante <> defensor),
  check (termina_at is null or termina_at = inicia_at + interval '12 hours')
);
-- Un clan solo puede estar en una guerra (desafío o activa) a la vez.
create unique index if not exists el_guerra_atacante_viva on public.el_guerras (atacante) where estado in ('desafio', 'activa');
create unique index if not exists el_guerra_defensor_viva on public.el_guerras (defensor) where estado in ('desafio', 'activa');

create table if not exists public.el_guerra_aportes (
  guerra_id uuid not null references public.el_guerras(id) on delete cascade,
  user_id uuid not null,
  clan_id uuid not null,
  puntos integer not null default 0,
  aciertos integer not null default 0,
  respuestas integer not null default 0,
  primary key (guerra_id, user_id)
);

-- Una guerra cerrada no cambia nunca más.
create or replace function private.el_guerra_inmutable()
returns trigger language plpgsql set search_path to ''
as $$
begin
  if old.estado in ('cerrada', 'rechazada', 'expirada') then
    raise exception 'War result is immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists el_guerra_inmutable on public.el_guerras;
create trigger el_guerra_inmutable before update or delete on public.el_guerras
  for each row execute function private.el_guerra_inmutable();

-- ---------------------------------------------------------------- PvP
create table if not exists public.el_pvp_jugadores (
  user_id uuid primary key,
  rating integer not null default 1000,
  partidas integer not null default 0,
  victorias integer not null default 0,
  derrotas integer not null default 0,
  empates integer not null default 0
);
create table if not exists public.el_pvp_grupos (
  id uuid primary key default gen_random_uuid(),
  lider uuid not null,
  modo integer not null check (modo between 1 and 5),
  creado_at timestamptz not null default now()
);
create table if not exists public.el_pvp_grupo_miembros (
  user_id uuid primary key,
  grupo_id uuid not null references public.el_pvp_grupos(id) on delete cascade,
  unido_at timestamptz not null default now()
);
create table if not exists public.el_pvp_cola (
  user_id uuid primary key,
  modo integer not null check (modo between 1 and 5),
  grupo_id uuid references public.el_pvp_grupos(id) on delete cascade,
  rating integer not null,
  desde timestamptz not null default now()
);
create index if not exists el_pvp_cola_modo on public.el_pvp_cola (modo, desde);
create table if not exists public.el_pvp_partidas (
  id uuid primary key default gen_random_uuid(),
  modo integer not null check (modo between 1 and 5),
  estado text not null default 'en_curso' check (estado in ('en_curso', 'terminada')),
  ronda integer not null default 0,
  rondas integer not null,
  ronda_inicia_at timestamptz,
  ronda_termina_at timestamptz,
  puntos_1 integer not null default 0,
  puntos_2 integer not null default 0,
  ganador integer check (ganador in (0, 1, 2)), -- 0 empate
  motivo text,
  creada_at timestamptz not null default now(),
  terminada_at timestamptz
);
create table if not exists public.el_pvp_participantes (
  partida_id uuid not null references public.el_pvp_partidas(id) on delete cascade,
  user_id uuid not null,
  equipo integer not null check (equipo in (1, 2)),
  puntos integer not null default 0,
  aciertos integer not null default 0,
  racha integer not null default 0,
  sin_responder integer not null default 0,
  abandono boolean not null default false,
  visto_at timestamptz not null default now(),
  primary key (partida_id, user_id)
);
-- Nadie juega dos partidas a la vez (una sola fila "viva" por usuario).
create table if not exists private.el_pvp_activo (
  user_id uuid primary key,
  partida_id uuid not null references public.el_pvp_partidas(id) on delete cascade
);
create table if not exists public.el_pvp_rondas (
  partida_id uuid not null references public.el_pvp_partidas(id) on delete cascade,
  n integer not null check (n >= 1),
  pregunta jsonb not null, -- enunciado y opciones (sin la correcta)
  pregunta_id text not null,
  correcta text not null, -- privada: la tabla no se expone; se lee por función tras cerrar la ronda
  materia text not null,
  dificultad integer not null,
  inicia_at timestamptz not null,
  termina_at timestamptz not null,
  cerrada boolean not null default false,
  primary key (partida_id, n)
);
create table if not exists private.el_pvp_respuestas (
  partida_id uuid not null,
  n integer not null,
  user_id uuid not null,
  opcion text,
  acierto boolean not null,
  ms integer not null,
  puntos integer not null,
  respondida_at timestamptz not null default now(),
  primary key (partida_id, n, user_id)
);

-- ---------------------------------------------------------------- Mundo compartido
create table if not exists private.el_mundo_sesiones (
  user_id uuid primary key,
  instancia integer not null check (instancia >= 1),
  desde timestamptz not null default now(),
  latido_at timestamptz not null default now()
);
create index if not exists el_mundo_sesiones_instancia on private.el_mundo_sesiones (instancia, latido_at);

-- ---------------------------------------------------------------- RLS y permisos
do $$
declare t text;
begin
  foreach t in array array[
    'public.el_clanes','public.el_clan_miembros','public.el_clan_solicitudes','public.el_clan_estructuras','public.el_clan_historial',
    'public.el_descubrimientos','public.el_exploracion','public.el_guerras','public.el_guerra_aportes','public.el_pvp_jugadores',
    'public.el_pvp_grupos','public.el_pvp_grupo_miembros','public.el_pvp_cola','public.el_pvp_partidas','public.el_pvp_participantes',
    'public.el_pvp_rondas','private.el_honor','private.el_preguntas','private.el_pvp_activo','private.el_pvp_respuestas','private.el_mundo_sesiones']
  loop
    execute format('alter table %s enable row level security', t);
    execute format('revoke all on table %s from public, anon, authenticated', t);
    execute format('grant all on table %s to service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- Ayudas
create or replace function private.el_historial(p_clan uuid, p_tipo text, p_actor uuid, p_datos jsonb)
returns void language sql security definer set search_path to ''
as $$ insert into public.el_clan_historial (clan_id, tipo, actor, datos) values (p_clan, p_tipo, p_actor, coalesce(p_datos, '{}'::jsonb)) $$;

create or replace function private.el_rol(p_user uuid, p_clan uuid)
returns text language sql stable security definer set search_path to ''
as $$ select rol from public.el_clan_miembros where user_id = p_user and clan_id = p_clan $$;

create or replace function private.el_puede(p_rol text, p_accion text)
returns boolean language sql immutable set search_path to ''
as $$
  select case p_accion
    when 'disolver' then p_rol = 'lider'
    when 'transferir' then p_rol = 'lider'
    when 'roles' then p_rol in ('lider', 'colider')
    when 'expulsar' then p_rol in ('lider', 'colider')
    when 'guerra' then p_rol in ('lider', 'colider')
    when 'mejorar' then p_rol in ('lider', 'colider')
    when 'editar' then p_rol in ('lider', 'colider')
    when 'invitar' then p_rol in ('lider', 'colider', 'oficial')
    when 'solicitudes' then p_rol in ('lider', 'colider', 'oficial')
    else false end
$$;

-- Suma honor al libro mayor (idempotente por ref). Devuelve el honor concedido (0 si ya estaba).
create or replace function private.el_dar_honor(p_clan uuid, p_user uuid, p_delta bigint, p_fuente text, p_ref text)
returns bigint language plpgsql security definer set search_path to ''
as $$
declare v_id bigint;
begin
  if p_delta <= 0 then return 0; end if;
  insert into private.el_honor (clan_id, user_id, delta, fuente, ref) values (p_clan, p_user, p_delta, p_fuente, p_ref)
  on conflict (ref) do nothing returning id into v_id;
  if v_id is null then return 0; end if;
  update public.el_clanes set honor_total = honor_total + p_delta, honor_disponible = honor_disponible + p_delta,
    nivel = greatest(nivel, private.el_nivel_por_honor(honor_total + p_delta)),
    etapa = greatest(etapa, private.el_etapa_por_nivel(private.el_nivel_por_honor(honor_total + p_delta)))
  where id = p_clan;
  if p_user is not null then
    update public.el_clan_miembros set honor_aportado = honor_aportado + p_delta where user_id = p_user and clan_id = p_clan;
  end if;
  return p_delta;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['private.el_historial(uuid,text,uuid,jsonb)','private.el_rol(uuid,uuid)','private.el_puede(text,text)','private.el_dar_honor(uuid,uuid,bigint,text,text)','private.el_guerra_inmutable()']
  loop execute format('revoke all on function %s from public, anon, authenticated', f); end loop;
end $$;

-- ---------------------------------------------------------------- Clanes: operaciones
create or replace function public.el_clan_crear(p_user uuid, p_nombre text, p_etiqueta text, p_emblema text, p_estandarte text, p_color text, p_descripcion text, p_region text, p_x integer, p_y integer)
returns uuid language plpgsql security definer set search_path to ''
as $$
declare v_id uuid; v_coins integer; v_costo integer;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':clan', 0));
  if exists (select 1 from public.el_clan_miembros where user_id = p_user) then
    raise exception 'Already in a clan' using errcode = 'P0001';
  end if;
  -- Fundar un clan cuesta PeakCoins (se cobra en la misma transacción; si algo falla, no se cobra).
  select coins into v_coins from public.profiles where id = p_user for update;
  v_costo := (private.el_regla('clan_costo_creacion'))::int;
  if coalesce(v_coins, 0) < v_costo then raise exception 'Not enough PeakCoins' using errcode = 'P0007'; end if;
  update public.profiles set coins = coins - v_costo where id = p_user;
  insert into public.el_clanes (nombre, etiqueta, emblema, estandarte, color, descripcion, lider, region, pos_x, pos_y)
  values (btrim(p_nombre), upper(p_etiqueta), p_emblema, p_estandarte, lower(p_color), coalesce(btrim(p_descripcion), ''), p_user, p_region, p_x, p_y)
  returning id into v_id;
  insert into public.el_clan_miembros (user_id, clan_id, rol) values (p_user, v_id, 'lider');
  insert into public.el_clan_estructuras (clan_id, estructura)
  select v_id, e from unnest(array['murallas','torres','porton','salon','cuartel','herreria','biblioteca','establos','almacen','jardines','estandartes','vigia']) e;
  -- Los propios fundadores conocen su fortaleza.
  insert into public.el_descubrimientos (user_id, clan_id) values (p_user, v_id) on conflict do nothing;
  perform private.el_historial(v_id, 'clan_creado', p_user, jsonb_build_object('nombre', btrim(p_nombre), 'peakcoins', v_costo));
  return v_id;
exception when unique_violation then
  raise exception 'Name or tag taken' using errcode = '23505';
end;
$$;

-- Invitar (miembros con permiso) o solicitar ingreso (el propio jugador).
create or replace function public.el_clan_solicitar(p_user uuid, p_clan uuid, p_tipo text, p_objetivo uuid)
returns uuid language plpgsql security definer set search_path to ''
as $$
declare v_id uuid; v_target uuid; v_rol text;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if not exists (select 1 from public.el_clanes where id = p_clan and disuelto_at is null) then raise exception 'Clan not found' using errcode = 'P0002'; end if;
  if p_tipo = 'invitacion' then
    v_rol := private.el_rol(p_user, p_clan);
    if v_rol is null or not private.el_puede(v_rol, 'invitar') then raise exception 'Not allowed' using errcode = '42501'; end if;
    v_target := p_objetivo;
  elsif p_tipo = 'solicitud' then
    v_target := p_user;
  else
    raise exception 'Invalid type' using errcode = '22023';
  end if;
  if v_target is null or exists (select 1 from public.el_clan_miembros where user_id = v_target) then
    raise exception 'Already in a clan' using errcode = 'P0001';
  end if;
  insert into public.el_clan_solicitudes (clan_id, user_id, tipo, creado_por) values (p_clan, v_target, p_tipo, p_user)
  on conflict (clan_id, user_id) where estado = 'pendiente' do nothing returning id into v_id;
  if v_id is null then raise exception 'Already pending' using errcode = '23505'; end if;
  return v_id;
end;
$$;

-- Resolver: una invitación la acepta el invitado; una solicitud, el clan (oficial o más).
create or replace function public.el_clan_resolver(p_user uuid, p_solicitud uuid, p_aceptar boolean)
returns text language plpgsql security definer set search_path to ''
as $$
declare s public.el_clan_solicitudes%rowtype; v_rol text;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into s from public.el_clan_solicitudes where id = p_solicitud for update;
  if not found or s.estado <> 'pendiente' then raise exception 'Not pending' using errcode = 'P0002'; end if;
  if s.tipo = 'invitacion' then
    if s.user_id <> p_user then raise exception 'Not allowed' using errcode = '42501'; end if;
  else
    v_rol := private.el_rol(p_user, s.clan_id);
    if v_rol is null or not private.el_puede(v_rol, 'solicitudes') then raise exception 'Not allowed' using errcode = '42501'; end if;
  end if;
  if not p_aceptar then
    update public.el_clan_solicitudes set estado = 'rechazada', resuelto_at = now() where id = s.id;
    return 'rechazada';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(s.user_id::text || ':clan', 0));
  if exists (select 1 from public.el_clan_miembros where user_id = s.user_id) then raise exception 'Already in a clan' using errcode = 'P0001'; end if;
  if (select count(*) from public.el_clan_miembros where clan_id = s.clan_id) >= 50 then raise exception 'Clan full' using errcode = 'P0003'; end if;
  insert into public.el_clan_miembros (user_id, clan_id, rol) values (s.user_id, s.clan_id, 'miembro');
  update public.el_clan_solicitudes set estado = 'aceptada', resuelto_at = now() where id = s.id;
  -- Las demás solicitudes del jugador quedan canceladas (un solo clan).
  update public.el_clan_solicitudes set estado = 'cancelada', resuelto_at = now() where user_id = s.user_id and estado = 'pendiente';
  insert into public.el_descubrimientos (user_id, clan_id) values (s.user_id, s.clan_id) on conflict do nothing;
  perform private.el_historial(s.clan_id, 'miembro_entro', p_user, jsonb_build_object('user', s.user_id));
  return 'aceptada';
end;
$$;

-- Cambiar rol, expulsar, transferir liderazgo, abandonar, disolver.
create or replace function public.el_clan_gestionar(p_user uuid, p_accion text, p_objetivo uuid, p_rol text)
returns text language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; t public.el_clan_miembros%rowtype; v_rank jsonb := '{"lider":4,"colider":3,"oficial":2,"miembro":1}';
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into me from public.el_clan_miembros where user_id = p_user for update;
  if not found then raise exception 'Not in a clan' using errcode = 'P0002'; end if;
  perform 1 from public.el_clanes where id = me.clan_id for update;

  if p_accion = 'abandonar' then
    if me.rol = 'lider' then raise exception 'Leader must transfer or dissolve' using errcode = 'P0001'; end if;
    delete from public.el_clan_miembros where user_id = p_user;
    perform private.el_historial(me.clan_id, 'miembro_salio', p_user, '{}');
    return 'ok';
  end if;

  if p_accion = 'disolver' then
    if not private.el_puede(me.rol, 'disolver') then raise exception 'Not allowed' using errcode = '42501'; end if;
    if exists (select 1 from public.el_guerras where (atacante = me.clan_id or defensor = me.clan_id) and estado = 'activa') then
      raise exception 'Clan at war' using errcode = 'P0001';
    end if;
    update public.el_guerras set estado = 'expirada', cerrada_at = now() where (atacante = me.clan_id or defensor = me.clan_id) and estado = 'desafio';
    update public.el_clanes set disuelto_at = now() where id = me.clan_id;
    perform private.el_historial(me.clan_id, 'clan_disuelto', p_user, '{}');
    delete from public.el_clan_miembros where clan_id = me.clan_id;
    return 'ok';
  end if;

  select * into t from public.el_clan_miembros where user_id = p_objetivo and clan_id = me.clan_id for update;
  if not found or t.user_id = p_user then raise exception 'Target not in clan' using errcode = 'P0002'; end if;

  if p_accion = 'expulsar' then
    if not private.el_puede(me.rol, 'expulsar') or (v_rank->>t.rol)::int >= (v_rank->>me.rol)::int then raise exception 'Not allowed' using errcode = '42501'; end if;
    delete from public.el_clan_miembros where user_id = t.user_id;
    perform private.el_historial(me.clan_id, 'miembro_expulsado', p_user, jsonb_build_object('user', t.user_id));
    return 'ok';
  elsif p_accion = 'rol' then
    if p_rol not in ('colider', 'oficial', 'miembro') then raise exception 'Invalid role' using errcode = '22023'; end if;
    if not private.el_puede(me.rol, 'roles') or (v_rank->>t.rol)::int >= (v_rank->>me.rol)::int or (v_rank->>p_rol)::int >= (v_rank->>me.rol)::int then
      raise exception 'Not allowed' using errcode = '42501';
    end if;
    update public.el_clan_miembros set rol = p_rol where user_id = t.user_id;
    perform private.el_historial(me.clan_id, 'rol_cambiado', p_user, jsonb_build_object('user', t.user_id, 'rol', p_rol));
    return 'ok';
  elsif p_accion = 'transferir' then
    if not private.el_puede(me.rol, 'transferir') then raise exception 'Not allowed' using errcode = '42501'; end if;
    -- Orden: primero el líder baja a colíder (el índice exige un solo líder).
    update public.el_clan_miembros set rol = 'colider' where user_id = p_user;
    update public.el_clan_miembros set rol = 'lider' where user_id = t.user_id;
    update public.el_clanes set lider = t.user_id where id = me.clan_id;
    perform private.el_historial(me.clan_id, 'liderazgo_transferido', p_user, jsonb_build_object('nuevo', t.user_id));
    return 'ok';
  end if;
  raise exception 'Invalid action' using errcode = '22023';
end;
$$;

-- Personalizar el clan (colores, emblema, estandarte, descripción).
create or replace function public.el_clan_editar(p_user uuid, p_emblema text, p_estandarte text, p_color text, p_descripcion text)
returns void language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype;
begin
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'editar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.el_clanes set emblema = coalesce(p_emblema, emblema), estandarte = coalesce(p_estandarte, estandarte),
    color = coalesce(lower(p_color), color), descripcion = coalesce(btrim(p_descripcion), descripcion)
  where id = me.clan_id;
  perform private.el_historial(me.clan_id, 'clan_editado', p_user, '{}');
end;
$$;

-- ---------------------------------------------------------------- Honor por preguntas
-- El servidor (Next) elige la pregunta del banco y registra aquí la asignación
-- con su respuesta correcta. El navegador solo recibe el id de asignación.
create or replace function public.el_asignar_pregunta(p_user uuid, p_contexto text, p_ref uuid, p_pregunta text, p_opciones text[], p_correcta text, p_materia text, p_dificultad integer)
returns uuid language plpgsql security definer set search_path to ''
as $$
declare v_id uuid; v_seg integer := (private.el_regla('pregunta_vigencia_seg'))::int; v_clan uuid; g public.el_guerras%rowtype; v_dia timestamptz;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_contexto = 'honor' then
    select clan_id into v_clan from public.el_clan_miembros where user_id = p_user;
    if v_clan is null then raise exception 'Not in a clan' using errcode = 'P0002'; end if;
    v_dia := (date_trunc('day', now() at time zone 'America/Bogota')) at time zone 'America/Bogota';
    if (select count(*) from private.el_preguntas where user_id = p_user and contexto = 'honor' and creada_at >= v_dia) >= (private.el_regla('preguntas_honor_dia_max'))::int then
      raise exception 'Daily limit' using errcode = 'P0004';
    end if;
  elsif p_contexto = 'guerra' then
    select * into g from public.el_guerras where id = p_ref;
    if not found or g.estado <> 'activa' or now() >= g.termina_at then raise exception 'War not active' using errcode = 'P0003'; end if;
    select clan_id into v_clan from public.el_clan_miembros where user_id = p_user;
    if v_clan is null or v_clan not in (g.atacante, g.defensor) then raise exception 'Not a participant' using errcode = '42501'; end if;
    if (select count(*) from private.el_preguntas where user_id = p_user and contexto = 'guerra' and ref = p_ref) >= (private.el_regla('guerra_preguntas_por_jugador'))::int then
      raise exception 'War question limit' using errcode = 'P0004';
    end if;
  else
    raise exception 'Invalid context' using errcode = '22023';
  end if;
  -- Una pregunta pendiente a la vez (no se acumulan para responder con ayuda).
  if exists (select 1 from private.el_preguntas where user_id = p_user and contexto = p_contexto and respondida_at is null and expira_at > now()) then
    raise exception 'Answer the pending question first' using errcode = 'P0005';
  end if;
  insert into private.el_preguntas (user_id, contexto, ref, pregunta_id, opciones, correcta, materia, dificultad, expira_at)
  values (p_user, p_contexto, p_ref, p_pregunta, p_opciones, p_correcta, p_materia, p_dificultad, now() + make_interval(secs => v_seg))
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Question already used' using errcode = '23505';
end;
$$;

-- ¿Qué preguntas ya vio este jugador en este contexto? (para que el servidor no repita)
create or replace function public.el_preguntas_vistas(p_user uuid, p_contexto text, p_ref uuid)
returns text[] language sql stable security definer set search_path to ''
as $$
  select coalesce(array_agg(pregunta_id), '{}') from private.el_preguntas
  where user_id = p_user and contexto = p_contexto and (p_ref is null or ref = p_ref)
$$;

-- Responder: una sola vez, dentro del plazo; paga honor (contexto honor) o puntos de guerra.
create or replace function public.el_responder(p_user uuid, p_asignacion uuid, p_opcion text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare q private.el_preguntas%rowtype; v_ok boolean; v_honor bigint := 0; v_puntos integer := 0; v_clan uuid; g public.el_guerras%rowtype;
        v_dia timestamptz; v_hoy bigint; v_max bigint;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into q from private.el_preguntas where id = p_asignacion and user_id = p_user for update;
  if not found then raise exception 'Question not found' using errcode = 'P0002'; end if;
  if q.respondida_at is not null then
    return jsonb_build_object('estado', 'repetida');
  end if;
  if p_opcion is null or not (p_opcion = any (q.opciones)) then raise exception 'Invalid option' using errcode = '22023'; end if;
  v_ok := p_opcion = q.correcta;
  if now() > q.expira_at then
    update private.el_preguntas set respondida_at = now(), respuesta = p_opcion, acierto = false where id = q.id;
    return jsonb_build_object('estado', 'vencida', 'correcta', q.correcta);
  end if;
  update private.el_preguntas set respondida_at = now(), respuesta = p_opcion, acierto = v_ok where id = q.id;
  select clan_id into v_clan from public.el_clan_miembros where user_id = p_user;

  if q.contexto = 'honor' and v_ok and v_clan is not null then
    v_dia := (date_trunc('day', now() at time zone 'America/Bogota')) at time zone 'America/Bogota';
    select coalesce(sum(delta), 0) into v_hoy from private.el_honor where user_id = p_user and delta > 0 and fuente = 'pregunta' and creado_at >= v_dia;
    v_max := (private.el_regla('honor_diario_max'))::bigint;
    v_honor := least((private.el_regla('honor_por_dificultad') ->> q.dificultad::text)::bigint, greatest(0, v_max - v_hoy));
    if v_honor > 0 then v_honor := private.el_dar_honor(v_clan, p_user, v_honor, 'pregunta', 'pregunta:' || q.id::text); end if;
  elsif q.contexto = 'guerra' then
    select * into g from public.el_guerras where id = q.ref for update;
    if g.estado <> 'activa' or now() >= g.termina_at then
      return jsonb_build_object('estado', 'guerra_cerrada', 'acierto', v_ok, 'correcta', q.correcta);
    end if;
    -- El jugador debe seguir en uno de los dos clanes.
    if v_clan is null or v_clan not in (g.atacante, g.defensor) then raise exception 'Not a participant' using errcode = '42501'; end if;
    v_puntos := case when v_ok then (private.el_regla('guerra_puntos_por_dificultad') ->> q.dificultad::text)::int else 0 end;
    insert into public.el_guerra_aportes (guerra_id, user_id, clan_id, puntos, aciertos, respuestas)
    values (g.id, p_user, v_clan, v_puntos, case when v_ok then 1 else 0 end, 1)
    on conflict (guerra_id, user_id) do update set puntos = public.el_guerra_aportes.puntos + excluded.puntos,
      aciertos = public.el_guerra_aportes.aciertos + excluded.aciertos, respuestas = public.el_guerra_aportes.respuestas + 1;
    if v_clan = g.atacante then
      update public.el_guerras set puntos_atacante = puntos_atacante + v_puntos where id = g.id;
    else
      update public.el_guerras set puntos_defensor = puntos_defensor + v_puntos where id = g.id;
    end if;
  end if;
  return jsonb_build_object('estado', case when v_ok then 'acierto' else 'fallo' end, 'correcta', q.correcta, 'honor', v_honor, 'puntos', v_puntos);
end;
$$;

-- ---------------------------------------------------------------- Fortaleza: mejoras
create or replace function public.el_mejorar(p_user uuid, p_estructura text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; c public.el_clanes%rowtype; e public.el_clan_estructuras%rowtype; k private.el_costos%rowtype;
begin
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  -- Candado del clan: dos mejoras a la vez no gastan el mismo honor.
  select * into c from public.el_clanes where id = me.clan_id for update;
  select * into e from public.el_clan_estructuras where clan_id = c.id and estructura = p_estructura for update;
  if not found then raise exception 'Unknown structure' using errcode = '22023'; end if;
  if e.mejora_hasta is not null and e.mejora_hasta > now() then raise exception 'Upgrade in progress' using errcode = 'P0005'; end if;
  if e.nivel >= 40 then raise exception 'Max level' using errcode = 'P0003'; end if;
  select * into k from private.el_costos where estructura = p_estructura and nivel = e.nivel + 1;
  if c.nivel < k.requiere_nivel then raise exception 'Clan level too low' using errcode = 'P0003'; end if;
  if c.honor_disponible < k.honor then raise exception 'Not enough honor' using errcode = 'P0001'; end if;
  -- Materiales: salen del inventario de El Dorado (partida en la nube) de quien hace la mejora.
  if k.materiales <> '{}'::jsonb then
    perform 1 from private.juego_partidas p where p.user_id = p_user for update;
    if exists (
      select 1 from jsonb_each_text(k.materiales) m
      where coalesce((select (p.inv ->> m.key)::int from private.juego_partidas p where p.user_id = p_user), 0) < m.value::int
    ) then
      raise exception 'Missing materials' using errcode = 'P0006';
    end if;
    update private.juego_partidas p set inv = (
      select coalesce(jsonb_object_agg(i.key, (i.value::int - coalesce((k.materiales ->> i.key)::int, 0))) filter (where i.value::int - coalesce((k.materiales ->> i.key)::int, 0) > 0), '{}'::jsonb)
      from jsonb_each_text(p.inv) i
    ), version = version + 1, updated_at = now() where p.user_id = p_user;
  end if;
  update public.el_clanes set honor_disponible = honor_disponible - k.honor where id = c.id;
  insert into private.el_honor (clan_id, user_id, delta, fuente, ref)
  values (c.id, p_user, -k.honor, 'mejora', 'mejora:' || c.id || ':' || p_estructura || ':' || (e.nivel + 1));
  update public.el_clan_estructuras set nivel = e.nivel + 1,
    mejora_hasta = case when k.minutos > 0 then now() + make_interval(mins => k.minutos) else null end, actualizado_at = now()
  where clan_id = c.id and estructura = p_estructura;
  perform private.el_historial(c.id, 'estructura_mejorada', p_user, jsonb_build_object('estructura', p_estructura, 'nivel', e.nivel + 1, 'honor', k.honor));
  return jsonb_build_object('nivel', e.nivel + 1, 'honor_disponible', c.honor_disponible - k.honor, 'lista_at', case when k.minutos > 0 then now() + make_interval(mins => k.minutos) else now() end);
end;
$$;

-- ---------------------------------------------------------------- Exploración
-- La fortaleza de un clan se descubre al llegar a su región en el mundo (el
-- servidor valida que la región existe; el cliente solo dice dónde está).
create or replace function public.el_explorar(p_user uuid, p_region text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare v_nuevos jsonb;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  insert into public.el_exploracion (user_id, region) values (p_user, p_region) on conflict do nothing;
  with nuevos as (
    insert into public.el_descubrimientos (user_id, clan_id)
    select p_user, c.id from public.el_clanes c
    where c.region = p_region and c.disuelto_at is null
    on conflict do nothing returning clan_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'etiqueta', c.etiqueta)), '[]'::jsonb) into v_nuevos
  from nuevos n join public.el_clanes c on c.id = n.clan_id;
  return jsonb_build_object('region', p_region, 'descubiertos', v_nuevos);
end;
$$;

-- ---------------------------------------------------------------- Guerras
-- Cierra las guerras vencidas con la hora del servidor (idempotente). Se llama
-- en cada lectura/acción; también puede programarse con pg_cron.
create or replace function public.el_guerras_cerrar_vencidas()
returns integer language plpgsql security definer set search_path to ''
as $$
declare g public.el_guerras%rowtype; n integer := 0; v_gan uuid; v_per uuid;
begin
  update public.el_guerras set estado = 'expirada', cerrada_at = now() where estado = 'desafio' and desafio_vence_at <= now();
  for g in select * from public.el_guerras where estado = 'activa' and termina_at <= now() for update skip locked loop
    v_gan := case when g.puntos_atacante > g.puntos_defensor then g.atacante when g.puntos_defensor > g.puntos_atacante then g.defensor else null end;
    v_per := case when v_gan = g.atacante then g.defensor when v_gan = g.defensor then g.atacante else null end;
    update public.el_guerras set estado = 'cerrada', ganador = v_gan, cerrada_at = now() where id = g.id;
    if v_gan is null then
      perform private.el_dar_honor(g.atacante, null, (private.el_regla('guerra_honor_empate'))::bigint, 'guerra', 'guerra:' || g.id || ':a');
      perform private.el_dar_honor(g.defensor, null, (private.el_regla('guerra_honor_empate'))::bigint, 'guerra', 'guerra:' || g.id || ':d');
    else
      -- Solo hay premio si alguien respondió bien: una guerra sin participación no reparte honor.
      if g.puntos_atacante + g.puntos_defensor > 0 then
        perform private.el_dar_honor(v_gan, null, (private.el_regla('guerra_honor_ganador'))::bigint, 'guerra', 'guerra:' || g.id || ':ganador');
        if (select coalesce(sum(puntos), 0) from public.el_guerra_aportes where guerra_id = g.id and clan_id = v_per) > 0 then
          perform private.el_dar_honor(v_per, null, (private.el_regla('guerra_honor_perdedor'))::bigint, 'guerra_participacion', 'guerra:' || g.id || ':perdedor');
        end if;
      end if;
      update public.el_clanes set victorias = victorias + 1 where id = v_gan;
      update public.el_clanes set derrotas = derrotas + 1 where id = v_per;
    end if;
    perform private.el_historial(g.atacante, 'guerra_cerrada', null, jsonb_build_object('guerra', g.id, 'ganador', v_gan));
    perform private.el_historial(g.defensor, 'guerra_cerrada', null, jsonb_build_object('guerra', g.id, 'ganador', v_gan));
    n := n + 1;
  end loop;
  return n;
end;
$$;

create or replace function public.el_guerra_declarar(p_user uuid, p_objetivo uuid)
returns uuid language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; v_id uuid;
begin
  perform public.el_guerras_cerrar_vencidas();
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'guerra') then raise exception 'Not allowed' using errcode = '42501'; end if;
  if me.clan_id = p_objetivo then raise exception 'Cannot attack yourself' using errcode = '22023'; end if;
  if not exists (select 1 from public.el_clanes where id = p_objetivo and disuelto_at is null) then raise exception 'Clan not found' using errcode = 'P0002'; end if;
  -- Hay que haberlo descubierto (algún miembro del clan llegó a su territorio).
  if not exists (select 1 from public.el_descubrimientos d join public.el_clan_miembros m on m.user_id = d.user_id where m.clan_id = me.clan_id and d.clan_id = p_objetivo) then
    raise exception 'Clan not discovered' using errcode = 'P0003';
  end if;
  insert into public.el_guerras (atacante, defensor, declarada_por, desafio_vence_at)
  values (me.clan_id, p_objetivo, p_user, now() + make_interval(hours => (private.el_regla('guerra_desafio_horas'))::int))
  returning id into v_id;
  perform private.el_historial(me.clan_id, 'guerra_declarada', p_user, jsonb_build_object('guerra', v_id, 'contra', p_objetivo));
  perform private.el_historial(p_objetivo, 'guerra_recibida', null, jsonb_build_object('guerra', v_id, 'de', me.clan_id));
  return v_id;
exception when unique_violation then
  raise exception 'A clan is already at war' using errcode = '23505';
end;
$$;

create or replace function public.el_guerra_responder_desafio(p_user uuid, p_guerra uuid, p_aceptar boolean)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; g public.el_guerras%rowtype;
begin
  perform public.el_guerras_cerrar_vencidas();
  select * into me from public.el_clan_miembros where user_id = p_user;
  select * into g from public.el_guerras where id = p_guerra for update;
  if not found or g.estado <> 'desafio' then raise exception 'Not pending' using errcode = 'P0002'; end if;
  if me.clan_id is distinct from g.defensor or not private.el_puede(me.rol, 'guerra') then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not p_aceptar then
    update public.el_guerras set estado = 'rechazada', cerrada_at = now() where id = g.id;
    return jsonb_build_object('estado', 'rechazada');
  end if;
  -- Exactamente 12 horas desde ahora (hora del servidor).
  update public.el_guerras set estado = 'activa', inicia_at = now(), termina_at = now() + interval '12 hours' where id = g.id;
  perform private.el_historial(g.atacante, 'guerra_iniciada', null, jsonb_build_object('guerra', g.id));
  perform private.el_historial(g.defensor, 'guerra_iniciada', p_user, jsonb_build_object('guerra', g.id));
  return jsonb_build_object('estado', 'activa', 'termina_at', now() + interval '12 hours');
end;
$$;

-- ---------------------------------------------------------------- Vistas para el panel (lectura por el servidor)
create or replace function public.el_panel(p_user uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; c public.el_clanes%rowtype; v jsonb;
begin
  perform public.el_guerras_cerrar_vencidas();
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found then
    return jsonb_build_object(
      'clan', null,
      'invitaciones', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'clan', jsonb_build_object('id', k.id, 'nombre', k.nombre, 'etiqueta', k.etiqueta, 'color', k.color, 'emblema', k.emblema)))
        from public.el_clan_solicitudes s join public.el_clanes k on k.id = s.clan_id where s.user_id = p_user and s.estado = 'pendiente' and s.tipo = 'invitacion'), '[]'::jsonb),
      'exploradas', coalesce((select jsonb_agg(region) from public.el_exploracion where user_id = p_user), '[]'::jsonb));
  end if;
  select * into c from public.el_clanes where id = me.clan_id;
  v := jsonb_build_object(
    'clan', jsonb_build_object('id', c.id, 'nombre', c.nombre, 'etiqueta', c.etiqueta, 'emblema', c.emblema, 'estandarte', c.estandarte, 'color', c.color,
      'descripcion', c.descripcion, 'honor_total', c.honor_total, 'honor_disponible', c.honor_disponible, 'nivel', c.nivel, 'etapa', c.etapa, 'region', c.region,
      'victorias', c.victorias, 'derrotas', c.derrotas, 'creado_at', c.creado_at),
    'yo', jsonb_build_object('rol', me.rol, 'honor_aportado', me.honor_aportado),
    'miembros', (select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nombre', coalesce(nullif(btrim(p.full_name), ''), 'Aventurero'), 'rol', m.rol, 'honor', m.honor_aportado, 'desde', m.unido_at) order by m.honor_aportado desc)
      from public.el_clan_miembros m left join public.profiles p on p.id = m.user_id where m.clan_id = c.id),
    'estructuras', (select jsonb_object_agg(e.estructura, jsonb_build_object('nivel', e.nivel, 'lista', e.mejora_hasta is null or e.mejora_hasta <= now(), 'mejora_hasta', e.mejora_hasta)) from public.el_clan_estructuras e where e.clan_id = c.id),
    'costos', (select jsonb_object_agg(k.estructura || ':' || k.nivel, jsonb_build_object('honor', k.honor, 'materiales', k.materiales, 'minutos', k.minutos, 'nivel', k.requiere_nivel)) from private.el_costos k),
    'solicitudes', case when private.el_puede(me.rol, 'solicitudes') then coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'user_id', s.user_id, 'nombre', coalesce(nullif(btrim(p.full_name), ''), 'Aventurero'), 'tipo', s.tipo))
      from public.el_clan_solicitudes s left join public.profiles p on p.id = s.user_id where s.clan_id = c.id and s.estado = 'pendiente'), '[]'::jsonb) else '[]'::jsonb end,
    'guerras', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'estado', g.estado, 'atacante', g.atacante, 'defensor', g.defensor,
      'rival', jsonb_build_object('id', r.id, 'nombre', r.nombre, 'etiqueta', r.etiqueta, 'color', r.color),
      'soy_atacante', g.atacante = c.id, 'puntos_mios', case when g.atacante = c.id then g.puntos_atacante else g.puntos_defensor end,
      'puntos_rival', case when g.atacante = c.id then g.puntos_defensor else g.puntos_atacante end,
      'inicia_at', g.inicia_at, 'termina_at', g.termina_at, 'desafio_vence_at', g.desafio_vence_at, 'ganador', g.ganador, 'cerrada_at', g.cerrada_at,
      'aportes', (select jsonb_agg(jsonb_build_object('nombre', coalesce(nullif(btrim(p.full_name), ''), 'Aventurero'), 'puntos', a.puntos, 'aciertos', a.aciertos, 'respuestas', a.respuestas) order by a.puntos desc)
        from public.el_guerra_aportes a left join public.profiles p on p.id = a.user_id where a.guerra_id = g.id and a.clan_id = c.id)) order by g.declarada_at desc)
      from public.el_guerras g join public.el_clanes r on r.id = case when g.atacante = c.id then g.defensor else g.atacante end
      where (g.atacante = c.id or g.defensor = c.id)), '[]'::jsonb),
    'historial', coalesce((select jsonb_agg(jsonb_build_object('tipo', h.tipo, 'datos', h.datos, 'at', h.creado_at) order by h.creado_at desc)
      from (select * from public.el_clan_historial where clan_id = c.id order by creado_at desc limit 40) h), '[]'::jsonb),
    'descubiertos', coalesce((select jsonb_agg(distinct jsonb_build_object('id', k.id, 'nombre', k.nombre, 'etiqueta', k.etiqueta, 'color', k.color, 'emblema', k.emblema, 'nivel', k.nivel, 'etapa', k.etapa, 'honor_total', k.honor_total, 'region', k.region, 'miembros', (select count(*) from public.el_clan_miembros x where x.clan_id = k.id)))
      from public.el_descubrimientos d join public.el_clan_miembros m on m.user_id = d.user_id join public.el_clanes k on k.id = d.clan_id
      where m.clan_id = c.id and k.id <> c.id and k.disuelto_at is null), '[]'::jsonb),
    'exploradas', coalesce((select jsonb_agg(region) from public.el_exploracion where user_id = p_user), '[]'::jsonb)
  );
  return v;
end;
$$;

-- Buscar clanes (información pública; la ubicación exacta no se revela).
create or replace function public.el_buscar(p_texto text)
returns jsonb language sql stable security definer set search_path to ''
as $$
  select coalesce(jsonb_agg(x order by x->>'honor_total' desc), '[]'::jsonb) from (
    select jsonb_build_object('id', c.id, 'nombre', c.nombre, 'etiqueta', c.etiqueta, 'color', c.color, 'emblema', c.emblema, 'descripcion', c.descripcion,
      'nivel', c.nivel, 'etapa', c.etapa, 'honor_total', c.honor_total, 'victorias', c.victorias, 'miembros', (select count(*) from public.el_clan_miembros m where m.clan_id = c.id)) x
    from public.el_clanes c
    where c.disuelto_at is null and (coalesce(btrim(p_texto), '') = '' or c.nombre ilike '%' || replace(replace(btrim(p_texto), '%', ''), '_', '') || '%' or c.etiqueta = upper(btrim(p_texto)))
    order by c.honor_total desc limit 30
  ) s
$$;

-- Clasificación de clanes (por honor histórico) y de jugadores PvP.
create or replace function public.el_clasificacion()
returns jsonb language sql stable security definer set search_path to ''
as $$
  select jsonb_build_object(
    'clanes', coalesce((select jsonb_agg(jsonb_build_object('nombre', c.nombre, 'etiqueta', c.etiqueta, 'color', c.color, 'honor', c.honor_total, 'nivel', c.nivel, 'etapa', c.etapa, 'victorias', c.victorias) order by c.honor_total desc)
      from (select * from public.el_clanes where disuelto_at is null order by honor_total desc limit 50) c), '[]'::jsonb),
    'pvp', coalesce((select jsonb_agg(jsonb_build_object('nombre', coalesce(nullif(btrim(p.full_name), ''), 'Aventurero'), 'rating', j.rating, 'victorias', j.victorias, 'partidas', j.partidas) order by j.rating desc)
      from (select * from public.el_pvp_jugadores where partidas > 0 order by rating desc limit 50) j left join public.profiles p on p.id = j.user_id), '[]'::jsonb))
$$;

-- Fortalezas que un jugador puede ver en el mapa: la suya y las descubiertas (nunca las demás).
create or replace function public.el_fortalezas_visibles(p_user uuid)
returns jsonb language sql stable security definer set search_path to ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'etiqueta', c.etiqueta, 'color', c.color, 'nivel', c.nivel, 'etapa', c.etapa, 'honor_total', c.honor_total, 'x', c.pos_x, 'y', c.pos_y, 'region', c.region)), '[]'::jsonb)
  from public.el_clanes c
  where c.disuelto_at is null and (
    exists (select 1 from public.el_clan_miembros m where m.user_id = p_user and m.clan_id = c.id)
    or exists (select 1 from public.el_descubrimientos d where d.user_id = p_user and d.clan_id = c.id)
    or exists (select 1 from public.el_descubrimientos d join public.el_clan_miembros a on a.user_id = d.user_id join public.el_clan_miembros b on b.clan_id = a.clan_id where b.user_id = p_user and d.clan_id = c.id)
  )
$$;

-- ---------------------------------------------------------------- PvP
create or replace function private.el_pvp_cerrar(p_partida uuid, p_motivo text)
returns void language plpgsql security definer set search_path to ''
as $$
declare p public.el_pvp_partidas%rowtype; v_gan integer; r record; v_r1 numeric; v_r2 numeric; v_exp numeric; v_k integer := 32; v_clan uuid;
begin
  select * into p from public.el_pvp_partidas where id = p_partida for update;
  if p.estado = 'terminada' then return; end if;
  -- Abandono total de un equipo: gana el otro.
  if p_motivo = 'abandono' then
    v_gan := case when not exists (select 1 from public.el_pvp_participantes where partida_id = p.id and equipo = 1 and not abandono) then 2 else 1 end;
  else
    v_gan := case when p.puntos_1 > p.puntos_2 then 1 when p.puntos_2 > p.puntos_1 then 2 else 0 end;
  end if;
  update public.el_pvp_partidas set estado = 'terminada', ganador = v_gan, motivo = p_motivo, terminada_at = now() where id = p.id;
  delete from private.el_pvp_activo where partida_id = p.id;
  -- Elo por equipos (promedio). El nivel, las monedas y los cosméticos no cuentan.
  select avg(j.rating) into v_r1 from public.el_pvp_participantes x join public.el_pvp_jugadores j on j.user_id = x.user_id where x.partida_id = p.id and x.equipo = 1;
  select avg(j.rating) into v_r2 from public.el_pvp_participantes x join public.el_pvp_jugadores j on j.user_id = x.user_id where x.partida_id = p.id and x.equipo = 2;
  for r in select x.* from public.el_pvp_participantes x where x.partida_id = p.id loop
    v_exp := 1 / (1 + power(10, ((case when r.equipo = 1 then v_r2 else v_r1 end) - (case when r.equipo = 1 then v_r1 else v_r2 end)) / 400.0));
    update public.el_pvp_jugadores set
      rating = greatest(100, rating + round(v_k * ((case when v_gan = 0 then 0.5 when v_gan = r.equipo then 1 else 0 end) - v_exp))::int),
      partidas = partidas + 1,
      victorias = victorias + case when v_gan = r.equipo then 1 else 0 end,
      derrotas = derrotas + case when v_gan <> 0 and v_gan <> r.equipo then 1 else 0 end,
      empates = empates + case when v_gan = 0 then 1 else 0 end
    where user_id = r.user_id;
    -- Honor de clan: por ganar o por participar respondiendo (no por abandonar).
    select clan_id into v_clan from public.el_clan_miembros where user_id = r.user_id;
    if v_clan is not null and not r.abandono and r.aciertos > 0 then
      perform private.el_dar_honor(v_clan, r.user_id,
        (private.el_regla(case when v_gan = r.equipo then 'pvp_honor_victoria' else 'pvp_honor_participacion' end))::bigint,
        'pvp', 'pvp:' || p.id || ':' || r.user_id);
    end if;
  end loop;
end;
$$;
revoke all on function private.el_pvp_cerrar(uuid, text) from public, anon, authenticated;

-- Entrar a la cola (solo o con grupo) y emparejar si ya hay 2×modo jugadores reales.
create or replace function public.el_pvp_cola_entrar(p_user uuid, p_modo integer)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare v_grupo uuid; v_rating integer; v_n integer; v_partida uuid; v_need integer := p_modo * 2; v_ids uuid[]; v_team integer; r record; t1 integer := 0; t2 integer := 0; s1 integer := 0; s2 integer := 0;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_modo not between 1 and 5 then raise exception 'Invalid mode' using errcode = '22023'; end if;
  perform public.el_pvp_cerrar_vencidas();
  if exists (select 1 from private.el_pvp_activo where user_id = p_user) then
    return jsonb_build_object('estado', 'en_partida', 'partida', (select partida_id from private.el_pvp_activo where user_id = p_user));
  end if;
  insert into public.el_pvp_jugadores (user_id) values (p_user) on conflict do nothing;
  select rating into v_rating from public.el_pvp_jugadores where user_id = p_user;
  select grupo_id into v_grupo from public.el_pvp_grupo_miembros where user_id = p_user;
  if v_grupo is not null then
    if (select lider from public.el_pvp_grupos where id = v_grupo) <> p_user then raise exception 'Only the group leader queues' using errcode = '42501'; end if;
    if (select count(*) from public.el_pvp_grupo_miembros where grupo_id = v_grupo) > p_modo then raise exception 'Group too large for this mode' using errcode = '22023'; end if;
    insert into public.el_pvp_cola (user_id, modo, grupo_id, rating)
    select m.user_id, p_modo, v_grupo, coalesce(j.rating, 1000) from public.el_pvp_grupo_miembros m left join public.el_pvp_jugadores j on j.user_id = m.user_id where m.grupo_id = v_grupo
    on conflict (user_id) do update set modo = excluded.modo, grupo_id = excluded.grupo_id, desde = now();
  else
    insert into public.el_pvp_cola (user_id, modo, rating) values (p_user, p_modo, v_rating)
    on conflict (user_id) do update set modo = excluded.modo, grupo_id = null, desde = now();
  end if;

  -- Emparejar: un candado por modalidad; solo jugadores reales de la cola de ESTA modalidad.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('pvp-cola:' || p_modo, 0));
  select count(*) into v_n from public.el_pvp_cola where modo = p_modo;
  if v_n < v_need then
    return jsonb_build_object('estado', 'buscando', 'en_cola', v_n, 'faltan', v_need - v_n);
  end if;
  insert into public.el_pvp_partidas (modo, rondas) values (p_modo, (private.el_regla('pvp_rondas'))::int) returning id into v_partida;
  -- Reparto: los grupos van juntos al equipo con más hueco; los solos se reparten en serpiente por rating.
  for r in
    select coalesce(grupo_id::text, user_id::text) as bloque, array_agg(user_id order by rating desc) as ids, max(rating) as top, sum(rating)::int as suma, count(*) as n
    from (select * from public.el_pvp_cola where modo = p_modo order by desde limit v_need for update) q
    group by coalesce(grupo_id::text, user_id::text)
    order by count(*) desc, max(rating) desc
  loop
    -- Al equipo con menos jugadores (a igualdad, al de menos rating); si no cabe, al otro.
    v_team := case when t1 < t2 or (t1 = t2 and s1 <= s2) then 1 else 2 end;
    if v_team = 1 and t1 + r.n > p_modo then v_team := 2; end if;
    if v_team = 2 and t2 + r.n > p_modo then v_team := 1; end if;
    insert into public.el_pvp_participantes (partida_id, user_id, equipo) select v_partida, u, v_team from unnest(r.ids) u;
    if v_team = 1 then t1 := t1 + r.n; s1 := s1 + r.suma; else t2 := t2 + r.n; s2 := s2 + r.suma; end if;
  end loop;
  if t1 <> p_modo or t2 <> p_modo then
    -- No se pudo armar sin partir grupos: se deshace y se sigue esperando.
    delete from public.el_pvp_partidas where id = v_partida;
    return jsonb_build_object('estado', 'buscando', 'en_cola', v_n, 'faltan', 0);
  end if;
  select array_agg(user_id) into v_ids from public.el_pvp_participantes where partida_id = v_partida;
  delete from public.el_pvp_cola where user_id = any (v_ids);
  insert into private.el_pvp_activo (user_id, partida_id) select u, v_partida from unnest(v_ids) u;
  insert into public.el_pvp_jugadores (user_id) select u from unnest(v_ids) u on conflict do nothing;
  delete from public.el_pvp_grupo_miembros where user_id = any (v_ids);
  return jsonb_build_object('estado', 'emparejado', 'partida', v_partida);
end;
$$;

create or replace function public.el_pvp_cola_salir(p_user uuid)
returns void language sql security definer set search_path to ''
as $$ delete from public.el_pvp_cola where user_id = p_user or grupo_id in (select grupo_id from public.el_pvp_grupo_miembros where user_id = p_user) $$;

-- Grupos: crear, invitar (directo a otro jugador conectado: entra si no tiene grupo), salir.
create or replace function public.el_pvp_grupo(p_user uuid, p_accion text, p_objetivo uuid, p_modo integer)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare v_grupo uuid;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select grupo_id into v_grupo from public.el_pvp_grupo_miembros where user_id = p_user;
  if p_accion = 'crear' then
    if v_grupo is not null then raise exception 'Already in a group' using errcode = 'P0001'; end if;
    if p_modo not between 2 and 5 then raise exception 'Invalid mode' using errcode = '22023'; end if;
    insert into public.el_pvp_grupos (lider, modo) values (p_user, p_modo) returning id into v_grupo;
    insert into public.el_pvp_grupo_miembros (user_id, grupo_id) values (p_user, v_grupo);
  elsif p_accion = 'unir' then
    -- Unirse al grupo de otro jugador (amigo o compañero de clan) que te lo pidió en el mundo.
    if v_grupo is not null then raise exception 'Already in a group' using errcode = 'P0001'; end if;
    select grupo_id into v_grupo from public.el_pvp_grupo_miembros where user_id = p_objetivo;
    if v_grupo is null then raise exception 'Group not found' using errcode = 'P0002'; end if;
    if (select count(*) from public.el_pvp_grupo_miembros where grupo_id = v_grupo) >= (select modo from public.el_pvp_grupos where id = v_grupo) then
      raise exception 'Group full' using errcode = 'P0003';
    end if;
    insert into public.el_pvp_grupo_miembros (user_id, grupo_id) values (p_user, v_grupo);
  elsif p_accion = 'salir' then
    if v_grupo is null then return jsonb_build_object('grupo', null); end if;
    delete from public.el_pvp_cola where grupo_id = v_grupo;
    delete from public.el_pvp_grupo_miembros where user_id = p_user;
    if (select lider from public.el_pvp_grupos where id = v_grupo) = p_user then delete from public.el_pvp_grupos where id = v_grupo; end if;
    return jsonb_build_object('grupo', null);
  else
    raise exception 'Invalid action' using errcode = '22023';
  end if;
  return jsonb_build_object('grupo', v_grupo, 'miembros', (select jsonb_agg(user_id) from public.el_pvp_grupo_miembros where grupo_id = v_grupo));
end;
$$;

-- El servidor publica la pregunta de la ronda siguiente (solo si la anterior cerró).
create or replace function public.el_pvp_abrir_ronda(p_partida uuid, p_n integer, p_pregunta jsonb, p_pregunta_id text, p_correcta text, p_materia text, p_dificultad integer)
returns boolean language plpgsql security definer set search_path to ''
as $$
declare p public.el_pvp_partidas%rowtype; v_seg integer := (private.el_regla('pvp_ronda_seg'))::int;
begin
  select * into p from public.el_pvp_partidas where id = p_partida for update;
  if not found or p.estado <> 'en_curso' or p_n <> p.ronda + 1 or p_n > p.rondas then return false; end if;
  if p.ronda > 0 and not exists (select 1 from public.el_pvp_rondas where partida_id = p.id and n = p.ronda and cerrada) then return false; end if;
  if not (p_correcta = any (array(select jsonb_array_elements_text(p_pregunta -> 'opciones')))) then raise exception 'Invalid question' using errcode = '22023'; end if;
  insert into public.el_pvp_rondas (partida_id, n, pregunta, pregunta_id, correcta, materia, dificultad, inicia_at, termina_at)
  values (p.id, p_n, p_pregunta, p_pregunta_id, p_correcta, p_materia, p_dificultad, now() + interval '2 seconds', now() + interval '2 seconds' + make_interval(secs => v_seg));
  update public.el_pvp_partidas set ronda = p_n, ronda_inicia_at = now() + interval '2 seconds', ronda_termina_at = now() + interval '2 seconds' + make_interval(secs => v_seg) where id = p.id;
  return true;
end;
$$;

-- Responder la ronda actual (una vez, dentro del tiempo del servidor).
create or replace function public.el_pvp_responder(p_user uuid, p_partida uuid, p_n integer, p_opcion text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare x public.el_pvp_participantes%rowtype; r public.el_pvp_rondas%rowtype; v_ok boolean; v_ms integer; v_pts integer := 0;
begin
  select * into x from public.el_pvp_participantes where partida_id = p_partida and user_id = p_user for update;
  if not found then raise exception 'Not a participant' using errcode = '42501'; end if;
  select * into r from public.el_pvp_rondas where partida_id = p_partida and n = p_n;
  if not found or r.cerrada or now() < r.inicia_at or now() > r.termina_at then raise exception 'Round not open' using errcode = 'P0003'; end if;
  if not (p_opcion = any (array(select jsonb_array_elements_text(r.pregunta -> 'opciones')))) then raise exception 'Invalid option' using errcode = '22023'; end if;
  v_ok := p_opcion = r.correcta;
  v_ms := greatest(0, (extract(epoch from (now() - r.inicia_at)) * 1000)::int);
  -- La precisión manda: 100 por acierto; la rapidez suma como mucho 30 y la racha 10 por acierto seguido (tope 40).
  if v_ok then
    v_pts := 100 + greatest(0, 30 - (v_ms / 1000)) + least(40, x.racha * 10);
  end if;
  insert into private.el_pvp_respuestas (partida_id, n, user_id, opcion, acierto, ms, puntos) values (p_partida, p_n, p_user, p_opcion, v_ok, v_ms, v_pts);
  update public.el_pvp_participantes set puntos = puntos + v_pts, aciertos = aciertos + case when v_ok then 1 else 0 end,
    racha = case when v_ok then racha + 1 else 0 end, sin_responder = 0, visto_at = now(), abandono = false
  where partida_id = p_partida and user_id = p_user;
  return jsonb_build_object('estado', 'registrada');
exception when unique_violation then
  return jsonb_build_object('estado', 'repetida');
end;
$$;

-- Avanza la partida con la hora del servidor: cierra la ronda vencida (o si todos respondieron) y termina la partida.
create or replace function public.el_pvp_avanzar(p_partida uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare p public.el_pvp_partidas%rowtype; r public.el_pvp_rondas%rowtype; v_vivos integer; v_resp integer;
begin
  select * into p from public.el_pvp_partidas where id = p_partida for update;
  if not found then raise exception 'Match not found' using errcode = 'P0002'; end if;
  if p.estado = 'terminada' then return jsonb_build_object('estado', 'terminada', 'necesita_ronda', false); end if;
  if p.ronda = 0 then return jsonb_build_object('estado', 'en_curso', 'necesita_ronda', true, 'siguiente', 1); end if;
  select * into r from public.el_pvp_rondas where partida_id = p.id and n = p.ronda for update;
  if not r.cerrada then
    select count(*) into v_vivos from public.el_pvp_participantes where partida_id = p.id and not abandono;
    select count(*) into v_resp from private.el_pvp_respuestas where partida_id = p.id and n = r.n;
    if now() <= r.termina_at and v_resp < v_vivos then
      return jsonb_build_object('estado', 'en_curso', 'necesita_ronda', false);
    end if;
    update public.el_pvp_rondas set cerrada = true where partida_id = p.id and n = r.n;
    -- Quien no respondió pierde la racha; tres rondas seguidas sin responder = abandono.
    update public.el_pvp_participantes x set sin_responder = sin_responder + 1, racha = 0,
      abandono = abandono or sin_responder + 1 >= 3
    where x.partida_id = p.id and not exists (select 1 from private.el_pvp_respuestas a where a.partida_id = p.id and a.n = r.n and a.user_id = x.user_id);
    update public.el_pvp_partidas set
      puntos_1 = (select coalesce(sum(puntos), 0) from public.el_pvp_participantes where partida_id = p.id and equipo = 1),
      puntos_2 = (select coalesce(sum(puntos), 0) from public.el_pvp_participantes where partida_id = p.id and equipo = 2)
    where id = p.id;
    if not exists (select 1 from public.el_pvp_participantes where partida_id = p.id and equipo = 1 and not abandono)
       or not exists (select 1 from public.el_pvp_participantes where partida_id = p.id and equipo = 2 and not abandono) then
      perform private.el_pvp_cerrar(p.id, 'abandono');
      return jsonb_build_object('estado', 'terminada', 'necesita_ronda', false);
    end if;
    if r.n >= p.rondas then
      perform private.el_pvp_cerrar(p.id, 'completa');
      return jsonb_build_object('estado', 'terminada', 'necesita_ronda', false);
    end if;
  end if;
  return jsonb_build_object('estado', 'en_curso', 'necesita_ronda', true, 'siguiente', p.ronda + 1);
end;
$$;

-- Partidas olvidadas (nadie volvió): se cierran igual, para que el resultado quede guardado.
create or replace function public.el_pvp_cerrar_vencidas()
returns integer language plpgsql security definer set search_path to ''
as $$
declare v_id uuid; n integer := 0;
begin
  for v_id in select id from public.el_pvp_partidas where estado = 'en_curso'
      and coalesce(ronda_termina_at, creada_at) < now() - interval '3 minutes' for update skip locked loop
    perform public.el_pvp_avanzar(v_id);
    if (select estado from public.el_pvp_partidas where id = v_id) = 'en_curso' then perform private.el_pvp_cerrar(v_id, 'vencida'); end if;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Estado para el jugador (sirve también para reconectarse): sin respuestas correctas de rondas abiertas.
create or replace function public.el_pvp_estado(p_user uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare v_partida uuid; p public.el_pvp_partidas%rowtype; me public.el_pvp_participantes%rowtype; r public.el_pvp_rondas%rowtype;
begin
  perform public.el_pvp_cerrar_vencidas();
  select partida_id into v_partida from private.el_pvp_activo where user_id = p_user;
  if v_partida is null then
    select x.partida_id into v_partida from public.el_pvp_participantes x join public.el_pvp_partidas pp on pp.id = x.partida_id
    where x.user_id = p_user order by pp.creada_at desc limit 1;
    if v_partida is null or (select terminada_at from public.el_pvp_partidas where id = v_partida) < now() - interval '10 minutes' then
      return jsonb_build_object('partida', null, 'cola', (select jsonb_build_object('modo', modo, 'desde', desde, 'en_cola', (select count(*) from public.el_pvp_cola c2 where c2.modo = c.modo)) from public.el_pvp_cola c where user_id = p_user),
        'grupo', (select jsonb_build_object('id', g.id, 'modo', g.modo, 'lider', g.lider, 'miembros', (select jsonb_agg(user_id) from public.el_pvp_grupo_miembros where grupo_id = g.id)) from public.el_pvp_grupos g join public.el_pvp_grupo_miembros m on m.grupo_id = g.id where m.user_id = p_user));
    end if;
  end if;
  update public.el_pvp_participantes set visto_at = now() where partida_id = v_partida and user_id = p_user returning * into me;
  select * into p from public.el_pvp_partidas where id = v_partida;
  select * into r from public.el_pvp_rondas where partida_id = p.id and n = p.ronda;
  return jsonb_build_object(
    'partida', jsonb_build_object('id', p.id, 'modo', p.modo, 'estado', p.estado, 'ronda', p.ronda, 'rondas', p.rondas, 'puntos_1', p.puntos_1, 'puntos_2', p.puntos_2,
      'ganador', p.ganador, 'motivo', p.motivo, 'mi_equipo', me.equipo, 'ahora', now()),
    'ronda', case when r.n is null then null else jsonb_build_object('n', r.n, 'pregunta', r.pregunta, 'materia', r.materia, 'inicia_at', r.inicia_at, 'termina_at', r.termina_at,
      'cerrada', r.cerrada, 'correcta', case when r.cerrada then r.correcta else null end,
      'mi_respuesta', (select jsonb_build_object('opcion', a.opcion, 'acierto', case when r.cerrada then a.acierto else null end, 'puntos', case when r.cerrada then a.puntos else null end) from private.el_pvp_respuestas a where a.partida_id = p.id and a.n = r.n and a.user_id = p_user)) end,
    'jugadores', (select jsonb_agg(jsonb_build_object('nombre', coalesce(nullif(btrim(pr.full_name), ''), 'Aventurero'), 'equipo', x.equipo, 'puntos', x.puntos, 'aciertos', x.aciertos, 'racha', x.racha, 'abandono', x.abandono, 'yo', x.user_id = p_user,
      'respondio', exists (select 1 from private.el_pvp_respuestas a where a.partida_id = p.id and a.n = p.ronda and a.user_id = x.user_id)) order by x.equipo, x.puntos desc)
      from public.el_pvp_participantes x left join public.profiles pr on pr.id = x.user_id where x.partida_id = p.id)
  );
end;
$$;

-- ---------------------------------------------------------------- Mundo compartido: instancias con cupo
create or replace function public.el_mundo_entrar(p_user uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare v_cap integer := (private.el_regla('mundo_capacidad_instancia'))::int; v_max integer := (private.el_regla('mundo_instancias'))::int;
        v_lat integer := (private.el_regla('mundo_latido_seg'))::int; v_inst integer;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('el-mundo', 0));
  delete from private.el_mundo_sesiones where latido_at < now() - make_interval(secs => v_lat * 2);
  select instancia into v_inst from private.el_mundo_sesiones where user_id = p_user;
  if v_inst is not null then
    update private.el_mundo_sesiones set latido_at = now() where user_id = p_user;
    return jsonb_build_object('estado', 'dentro', 'instancia', v_inst, 'canal', 'eldorado:' || v_inst, 'capacidad', v_cap);
  end if;
  -- La instancia más llena que todavía tenga cupo (así la gente se encuentra).
  select i into v_inst from generate_series(1, v_max) i
  where (select count(*) from private.el_mundo_sesiones s where s.instancia = i) < v_cap
  order by (select count(*) from private.el_mundo_sesiones s where s.instancia = i) desc, i limit 1;
  if v_inst is null then
    return jsonb_build_object('estado', 'lleno', 'capacidad_total', v_cap * v_max);
  end if;
  insert into private.el_mundo_sesiones (user_id, instancia) values (p_user, v_inst);
  return jsonb_build_object('estado', 'dentro', 'instancia', v_inst, 'canal', 'eldorado:' || v_inst, 'capacidad', v_cap,
    'conectados', (select count(*) from private.el_mundo_sesiones where instancia = v_inst));
end;
$$;

create or replace function public.el_mundo_latido(p_user uuid)
returns boolean language sql security definer set search_path to ''
as $$ update private.el_mundo_sesiones set latido_at = now() where user_id = p_user returning true $$;

create or replace function public.el_mundo_salir(p_user uuid)
returns void language sql security definer set search_path to ''
as $$ delete from private.el_mundo_sesiones where user_id = p_user $$;

-- ¿Puede este usuario (de su JWT) entrar a este canal de Realtime? Lo usan las políticas.
create or replace function private.el_canal_permitido(p_topic text)
returns boolean language sql stable security definer set search_path to ''
as $$
  select case
    when p_topic ~ '^eldorado:[0-9]{1,3}$' then exists (
      select 1 from private.el_mundo_sesiones s where s.user_id = auth.uid() and 'eldorado:' || s.instancia = p_topic
        and s.latido_at > now() - make_interval(secs => (private.el_regla('mundo_latido_seg'))::int * 2))
    when p_topic ~ '^pvp:[0-9a-f-]{36}$' then exists (
      select 1 from public.el_pvp_participantes x where x.user_id = auth.uid() and 'pvp:' || x.partida_id = p_topic)
    when p_topic ~ '^clan:[0-9a-f-]{36}$' then exists (
      select 1 from public.el_clan_miembros m where m.user_id = auth.uid() and 'clan:' || m.clan_id = p_topic)
    else false end
$$;
revoke all on function private.el_canal_permitido(text) from public, anon;
grant execute on function private.el_canal_permitido(text) to authenticated;
grant usage on schema private to authenticated;

-- Políticas de Realtime (solo existen en Supabase; en Postgres de pruebas se crea un esquema equivalente).
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists el_dorado_leer on realtime.messages';
    execute 'drop policy if exists el_dorado_enviar on realtime.messages';
    execute $p$create policy el_dorado_leer on realtime.messages for select to authenticated
      using (realtime.messages.extension in ('broadcast', 'presence') and private.el_canal_permitido(realtime.topic()))$p$;
    execute $p$create policy el_dorado_enviar on realtime.messages for insert to authenticated
      with check (realtime.messages.extension in ('broadcast', 'presence') and private.el_canal_permitido(realtime.topic()))$p$;
  end if;
end $$;

-- ---------------------------------------------------------------- Permisos de las funciones
do $$
declare f text;
begin
  foreach f in array array[
    'public.el_clan_crear(uuid,text,text,text,text,text,text,text,integer,integer)', 'public.el_clan_solicitar(uuid,uuid,text,uuid)',
    'public.el_clan_resolver(uuid,uuid,boolean)', 'public.el_clan_gestionar(uuid,text,uuid,text)', 'public.el_clan_editar(uuid,text,text,text,text)',
    'public.el_asignar_pregunta(uuid,text,uuid,text,text[],text,text,integer)', 'public.el_preguntas_vistas(uuid,text,uuid)', 'public.el_responder(uuid,uuid,text)',
    'public.el_mejorar(uuid,text)', 'public.el_explorar(uuid,text)', 'public.el_guerras_cerrar_vencidas()', 'public.el_guerra_declarar(uuid,uuid)',
    'public.el_guerra_responder_desafio(uuid,uuid,boolean)', 'public.el_panel(uuid)', 'public.el_buscar(text)', 'public.el_clasificacion()',
    'public.el_fortalezas_visibles(uuid)', 'public.el_pvp_cola_entrar(uuid,integer)', 'public.el_pvp_cola_salir(uuid)', 'public.el_pvp_grupo(uuid,text,uuid,integer)',
    'public.el_pvp_abrir_ronda(uuid,integer,jsonb,text,text,text,integer)', 'public.el_pvp_responder(uuid,uuid,integer,text)', 'public.el_pvp_avanzar(uuid)',
    'public.el_pvp_cerrar_vencidas()', 'public.el_pvp_estado(uuid)', 'public.el_mundo_entrar(uuid)', 'public.el_mundo_latido(uuid)', 'public.el_mundo_salir(uuid)']
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- Límites de uso de las rutas nuevas
create or replace function public.juego_consumir_limite(p_clave text, p_bucket text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_max integer;
  v_seg integer;
  v_cuenta integer;
  v_now timestamptz := pg_catalog.now();
begin
  if p_clave is null or char_length(p_clave) not between 3 and 90 or p_clave !~ '^(u|ip):[a-f0-9-]{8,80}$' then
    raise exception 'Invalid key' using errcode = '22023';
  end if;
  case p_bucket
    when 'responder' then v_max := 45; v_seg := 60;
    when 'pista' then v_max := 15; v_seg := 60;
    when 'cartas' then v_max := 30; v_seg := 60;
    when 'combate' then v_max := 40; v_seg := 60;
    when 'forja' then v_max := 20; v_seg := 60;
    when 'oro' then v_max := 30; v_seg := 60;
    when 'partida' then v_max := 30; v_seg := 60;
    when 'jefe' then v_max := 10; v_seg := 60;
    -- El Dorado online.
    when 'clanes' then v_max := 30; v_seg := 60;
    when 'honor' then v_max := 30; v_seg := 60;
    when 'guerra' then v_max := 40; v_seg := 60;
    when 'pvp' then v_max := 90; v_seg := 60;
    when 'mundo' then v_max := 20; v_seg := 60;
    else raise exception 'Invalid bucket' using errcode = '22023';
  end case;

  insert into private.juego_limites as l (clave, bucket, ventana, cuenta)
  values (p_clave, p_bucket, v_now, 1)
  on conflict (clave, bucket) do update
    set ventana = case when l.ventana <= v_now - pg_catalog.make_interval(secs => v_seg) then v_now else l.ventana end,
        cuenta = case when l.ventana <= v_now - pg_catalog.make_interval(secs => v_seg) then 1 else l.cuenta + 1 end
  returning cuenta into v_cuenta;
  return v_cuenta <= v_max;
end;
$$;

-- ---------------------------------------------------------------- Memoria persistente de los NPC
-- Lo que cada NPC recuerda del jugador (conversaciones, misiones, favores,
-- rumores). Es narrativa, no economía: no da recompensas. El servidor la
-- sanea (lib/game/npc/memoria.mjs) antes de guardarla; tamaño acotado.
create table if not exists private.el_npc_memoria (
  user_id uuid primary key,
  datos jsonb not null check (jsonb_typeof(datos) = 'object' and pg_column_size(datos) <= 65536),
  actualizado_at timestamptz not null default now()
);
alter table private.el_npc_memoria enable row level security;
revoke all on table private.el_npc_memoria from public, anon, authenticated;
grant all on table private.el_npc_memoria to service_role;

create or replace function public.el_memoria_leer(p_user uuid)
returns jsonb language sql stable security definer set search_path to ''
as $$ select datos from private.el_npc_memoria where user_id = p_user $$;

create or replace function public.el_memoria_guardar(p_user uuid, p_datos jsonb)
returns void language plpgsql security definer set search_path to ''
as $$
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  insert into private.el_npc_memoria (user_id, datos) values (p_user, p_datos)
  on conflict (user_id) do update set datos = excluded.datos, actualizado_at = now();
end;
$$;
revoke all on function public.el_memoria_leer(uuid) from public, anon, authenticated;
revoke all on function public.el_memoria_guardar(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.el_memoria_leer(uuid) to service_role;
grant execute on function public.el_memoria_guardar(uuid, jsonb) to service_role;
