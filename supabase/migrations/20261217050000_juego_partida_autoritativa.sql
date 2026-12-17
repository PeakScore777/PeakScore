-- El Dorado: economía autoritativa en el servidor.
--
-- El oro del juego, los materiales, el equipo forjado, los jefes derrotados y
-- el bestiario dejan de ser autoridad en el navegador. Viven aquí, ligados a
-- la cuenta, y solo cambian con operaciones que el servidor valida:
--   * combates registrados al empezar y cerrados con aciertos revisados,
--   * forja con transacción (materiales, oro, nivel, requisitos),
--   * gastos con precios fijos del servidor,
--   * premios únicos (cofres, misiones, jefes) que no se pueden repetir.
-- Ninguna función es ejecutable por anon ni authenticated: solo por
-- service_role desde las rutas del servidor, que identifican al usuario por
-- su sesión. Todas toman el mismo candado por usuario que las recompensas.
--
-- Aditiva: no toca tablas ni políticas existentes.

create schema if not exists private;

-- --------------------------------------------------------------- Límites de uso
-- Límite distribuido por usuario o IP (hash), con ventanas fijas. Sustituye a
-- cualquier contador en memoria, que no sirve en serverless.
create table if not exists private.juego_limites (
  clave text not null check (char_length(clave) between 3 and 90),
  bucket text not null check (bucket ~ '^[a-z-]{2,20}$'),
  ventana timestamptz not null,
  cuenta integer not null default 0 check (cuenta >= 0),
  primary key (clave, bucket)
);
alter table private.juego_limites enable row level security;
revoke all on table private.juego_limites from public, anon, authenticated;
grant all on table private.juego_limites to service_role;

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
  -- Límites holgados para un estudiante real, cortos para un bot.
  case p_bucket
    when 'responder' then v_max := 45; v_seg := 60;
    when 'pista' then v_max := 15; v_seg := 60;
    when 'cartas' then v_max := 30; v_seg := 60;
    when 'combate' then v_max := 40; v_seg := 60;
    when 'forja' then v_max := 20; v_seg := 60;
    when 'oro' then v_max := 30; v_seg := 60;
    when 'partida' then v_max := 30; v_seg := 60;
    when 'jefe' then v_max := 10; v_seg := 60;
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

-- --------------------------------------------------------------- Partida
create table if not exists private.juego_partidas (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  oro integer not null default 0 check (oro between 0 and 999999),
  xp integer not null default 0 check (xp between 0 and 50000000),
  inv jsonb not null default '{}'::jsonb check (jsonb_typeof(inv) = 'object'),
  forjados text[] not null default '{}',
  gear jsonb not null default '{}'::jsonb check (jsonb_typeof(gear) = 'object'),
  jefes text[] not null default '{}',
  premios text[] not null default '{}',
  bestiario jsonb not null default '{}'::jsonb check (jsonb_typeof(bestiario) = 'object'),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table private.juego_partidas enable row level security;
revoke all on table private.juego_partidas from public, anon, authenticated;
grant all on table private.juego_partidas to service_role;

create table if not exists private.juego_combates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  especie text not null check (especie ~ '^[a-z0-9-]{2,40}$'),
  tipo text not null check (tipo in ('normal', 'elite', 'jefe')),
  nivel integer not null check (nivel between 1 and 60),
  requeridos integer not null check (requeridos between 1 and 12),
  aciertos integer not null default 0 check (aciertos >= 0),
  cartas text[] not null default '{}',
  jefe text check (jefe is null or jefe ~ '^[a-z0-9-]{2,40}$'),
  estado text not null default 'abierto' check (estado in ('abierto', 'ganado', 'perdido', 'vencido')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists juego_combates_user_idx on private.juego_combates (user_id, created_at desc);

-- Preguntas que el servidor asignó a cada combate, con sus cuatro opciones y la
-- respuesta (que nunca sale de la base hacia el navegador). Solo una pregunta
-- de esta tabla puede sumar un acierto a ese combate, y solo una vez.
create table if not exists private.juego_combate_preguntas (
  combate_id uuid not null references private.juego_combates(id) on delete cascade,
  card_id text not null check (card_id ~ '^[a-z0-9-]{2,40}$'),
  opciones text[] not null check (cardinality(opciones) = 4),
  correcta text not null check (correcta = any(opciones)),
  respondida boolean not null default false,
  acertada boolean not null default false,
  primary key (combate_id, card_id)
);
alter table private.juego_combate_preguntas enable row level security;
revoke all on table private.juego_combate_preguntas from public, anon, authenticated;
grant all on table private.juego_combate_preguntas to service_role;
create index if not exists juego_combates_abiertos_idx on private.juego_combates (user_id) where estado = 'abierto';
alter table private.juego_combates enable row level security;
revoke all on table private.juego_combates from public, anon, authenticated;
grant all on table private.juego_combates to service_role;

-- Nivel a partir de la experiencia (misma curva que lib/game/progression.mjs:
-- para pasar del nivel n al n+1 hacen falta 100 + 90·n puntos; tope 40).
create or replace function private.juego_nivel(p_xp integer)
returns integer
language plpgsql
immutable
set search_path to ''
as $$
declare
  v_nivel integer := 1;
  v_resto integer := greatest(0, coalesce(p_xp, 0));
begin
  while v_nivel < 40 and v_resto >= 100 + 90 * v_nivel loop
    v_resto := v_resto - (100 + 90 * v_nivel);
    v_nivel := v_nivel + 1;
  end loop;
  return v_nivel;
end;
$$;
revoke all on function private.juego_nivel(integer) from public, anon, authenticated;

create or replace function private.juego_partida_json(p private.juego_partidas)
returns jsonb
language sql
stable
set search_path to ''
as $$
  select jsonb_build_object(
    'oro', p.oro, 'xp', p.xp, 'nivel', private.juego_nivel(p.xp), 'inv', p.inv,
    'forjados', to_jsonb(p.forjados), 'gear', p.gear, 'jefes', to_jsonb(p.jefes),
    'premios', to_jsonb(p.premios), 'bestiario', p.bestiario, 'version', p.version
  );
$$;
revoke all on function private.juego_partida_json(private.juego_partidas) from public, anon, authenticated;

-- Crea la partida la primera vez. El progreso local no es confiable: solo se
-- reconoce una parte acotada (oro hasta 300 y experiencia hasta el nivel 8),
-- una única vez. Lo demás arranca vacío en el servidor.
create or replace function public.juego_partida_obtener(p_user uuid, p_oro_local integer, p_xp_local integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_row private.juego_partidas;
begin
  if p_user is null then
    raise exception 'Invalid user' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));
  select * into v_row from private.juego_partidas where user_id = p_user;
  if not found then
    insert into private.juego_partidas (user_id, oro, xp)
    values (p_user, least(greatest(coalesce(p_oro_local, 0), 0), 300), least(greatest(coalesce(p_xp_local, 0), 0), 3220))
    returning * into v_row;
  end if;
  return private.juego_partida_json(v_row);
end;
$$;

-- --------------------------------------------------------------- Combates
-- Firmas de borradores anteriores de esta migración (nunca aplicada en un
-- entorno compartido): si alguna base local las tiene, se quitan.
drop function if exists public.juego_combate_iniciar(uuid, text, text, integer, integer, text);
drop function if exists public.juego_combate_acierto(uuid, uuid, text);

-- Crea el combate con las preguntas que el servidor le asignó (p_preguntas:
-- arreglo de {id, opciones[4], correcta}). Después nadie puede añadir más.
create or replace function public.juego_combate_iniciar(p_user uuid, p_especie text, p_tipo text, p_nivel integer, p_requeridos integer, p_jefe text, p_preguntas jsonb)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_id uuid;
  v_abiertos integer;
  v_hoy integer;
  v_nivel_jugador integer;
  v_q jsonb;
  v_ops text[];
begin
  if p_user is null or p_especie !~ '^[a-z0-9-]{2,40}$' or p_tipo not in ('normal', 'elite', 'jefe')
     or p_nivel not between 1 and 60 or p_requeridos not between 1 and 12
     or (p_jefe is not null and p_jefe !~ '^[a-z0-9-]{2,40}$')
     or p_preguntas is null or jsonb_typeof(p_preguntas) <> 'array'
     or jsonb_array_length(p_preguntas) not between p_requeridos and 30 then
    raise exception 'Invalid combat' using errcode = '22023';
  end if;
  for v_q in select * from jsonb_array_elements(p_preguntas) loop
    if jsonb_typeof(v_q) <> 'object' or jsonb_typeof(v_q -> 'opciones') <> 'array' or jsonb_array_length(v_q -> 'opciones') <> 4
       or coalesce(v_q ->> 'id', '') !~ '^[a-z0-9-]{2,40}$' or jsonb_typeof(v_q -> 'correcta') <> 'string' then
      raise exception 'Invalid combat' using errcode = '22023';
    end if;
    select array_agg(x) into v_ops from jsonb_array_elements_text(v_q -> 'opciones') x;
    if (select count(distinct x) from unnest(v_ops) x where length(x) between 1 and 200) <> 4 or not ((v_q ->> 'correcta') = any(v_ops)) then
      raise exception 'Invalid combat' using errcode = '22023';
    end if;
  end loop;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));
  select private.juego_nivel(p.xp) into v_nivel_jugador from private.juego_partidas p where p.user_id = p_user;
  if not found then
    raise exception 'No game' using errcode = 'P0002';
  end if;
  -- Combates abandonados hace más de 30 minutos vencen.
  update private.juego_combates set estado = 'vencido', closed_at = now()
  where user_id = p_user and estado = 'abierto' and created_at < now() - interval '30 minutes';
  select count(*) into v_abiertos from private.juego_combates where user_id = p_user and estado = 'abierto';
  if v_abiertos >= 3 then
    update private.juego_combates set estado = 'vencido', closed_at = now()
    where id in (select id from private.juego_combates where user_id = p_user and estado = 'abierto' order by created_at limit v_abiertos - 2);
  end if;
  select count(*) into v_hoy from private.juego_combates
  where user_id = p_user and created_at >= ((pg_catalog.now() at time zone 'America/Bogota')::date::timestamp at time zone 'America/Bogota');
  if v_hoy >= 600 then
    raise exception 'Daily combat limit' using errcode = 'P0001';
  end if;
  -- El nivel de la criatura no puede pasar del nivel del jugador en el servidor + 2.
  insert into private.juego_combates (user_id, especie, tipo, nivel, requeridos, jefe)
  values (p_user, p_especie, p_tipo, least(p_nivel, v_nivel_jugador + 2), p_requeridos, p_jefe)
  returning id into v_id;
  insert into private.juego_combate_preguntas (combate_id, card_id, opciones, correcta)
  select v_id, q ->> 'id', array(select jsonb_array_elements_text(q -> 'opciones')), q ->> 'correcta'
  from jsonb_array_elements(p_preguntas) q
  on conflict (combate_id, card_id) do nothing;
  return v_id;
end;
$$;

-- Respuesta explícita del estudiante dentro de un combate. En una sola
-- transacción y con el candado del usuario: comprueba que el combate es suyo,
-- está abierto y no venció; que la pregunta fue asignada a ESE combate; que la
-- opción es una de las cuatro asignadas; y la revisa contra la respuesta
-- guardada. SOLO LA PRIMERA respuesta a cada pregunta del combate decide: si
-- falló (o se le agotó el tiempo) y después vuelve a mandar la correcta, ya
-- no suma. Así adivinar opción por opción no sirve. p_opcion null (tiempo
-- agotado) nunca suma y deja la pregunta respondida.
create or replace function public.juego_combate_responder(p_user uuid, p_combate uuid, p_card text, p_opcion text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_c private.juego_combates;
  v_q private.juego_combate_preguntas;
  v_ok boolean;
begin
  if p_user is null or p_combate is null or coalesce(p_card, '') !~ '^[a-z0-9-]{2,40}$' or length(p_opcion) > 200 then
    raise exception 'Invalid answer' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));
  select * into v_c from private.juego_combates where id = p_combate and user_id = p_user for update;
  if not found then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'combate');
  end if;
  if v_c.estado <> 'abierto' or v_c.created_at < now() - interval '30 minutes' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'cerrado');
  end if;
  select * into v_q from private.juego_combate_preguntas where combate_id = p_combate and card_id = p_card for update;
  if not found then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'pregunta');
  end if;
  if p_opcion is not null and not (p_opcion = any(v_q.opciones)) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'opcion');
  end if;
  if v_q.respondida then
    return jsonb_build_object('estado', 'repetido', 'aciertos', v_c.aciertos);
  end if;
  if p_opcion is null then
    update private.juego_combate_preguntas set respondida = true where combate_id = p_combate and card_id = p_card;
    return jsonb_build_object('estado', 'agotado', 'aciertos', v_c.aciertos);
  end if;
  v_ok := p_opcion = v_q.correcta;
  if v_ok then
    update private.juego_combate_preguntas set respondida = true, acertada = true where combate_id = p_combate and card_id = p_card;
    update private.juego_combates set aciertos = aciertos + 1, cartas = array_append(cartas, p_card) where id = p_combate
    returning * into v_c;
    return jsonb_build_object('estado', 'acierto', 'aciertos', v_c.aciertos);
  end if;
  update private.juego_combate_preguntas set respondida = true where combate_id = p_combate and card_id = p_card;
  return jsonb_build_object('estado', 'fallo', 'aciertos', v_c.aciertos);
end;
$$;

-- Lee un combate abierto propio (para que el servidor calcule el premio).
create or replace function public.juego_combate_leer(p_user uuid, p_combate uuid)
returns table(especie text, tipo text, nivel integer, requeridos integer, aciertos integer, jefe text, estado text, segundos integer)
language sql
security definer
stable
set search_path to ''
as $$
  select c.especie, c.tipo, c.nivel, c.requeridos, c.aciertos, c.jefe, c.estado, extract(epoch from now() - c.created_at)::integer
  from private.juego_combates c where c.id = p_combate and c.user_id = p_user;
$$;

-- Cierra un combate ganado y entrega el premio calculado por el servidor.
-- Exige aciertos suficientes y un tiempo mínimo; solo se cierra una vez.
-- p_bono: premio único por derrotar un jefe por primera vez.
create or replace function public.juego_combate_cerrar(p_user uuid, p_combate uuid, p_xp integer, p_oro integer, p_materiales jsonb, p_bono integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_c private.juego_combates;
  v_p private.juego_partidas;
  v_k text;
  v_v jsonb;
  v_inv jsonb;
  v_bono integer := 0;
  v_primero boolean := false;
begin
  if p_user is null or p_combate is null or p_xp not between 0 and 5000 or p_oro not between 0 and 2000
     or p_bono not between 0 and 2000 or p_materiales is null or jsonb_typeof(p_materiales) <> 'object' then
    raise exception 'Invalid reward' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_object_keys(p_materiales)) > 6 then
    raise exception 'Invalid reward' using errcode = '22023';
  end if;
  for v_k, v_v in select * from jsonb_each(p_materiales) loop
    if v_k !~ '^[a-z0-9-]{2,40}$' or jsonb_typeof(v_v) <> 'number' or (v_v)::text::integer not between 1 and 10 then
      raise exception 'Invalid reward' using errcode = '22023';
    end if;
  end loop;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));
  select * into v_c from private.juego_combates where id = p_combate and user_id = p_user for update;
  if not found or v_c.estado <> 'abierto' then
    return jsonb_build_object('estado', 'cerrado');
  end if;
  if v_c.aciertos < v_c.requeridos or now() - v_c.created_at < pg_catalog.make_interval(secs => 2 * v_c.requeridos) then
    update private.juego_combates set estado = 'perdido', closed_at = now() where id = v_c.id;
    return jsonb_build_object('estado', 'sin-premio');
  end if;

  select * into v_p from private.juego_partidas where user_id = p_user for update;
  if not found then
    raise exception 'No game' using errcode = 'P0002';
  end if;

  v_inv := v_p.inv;
  for v_k, v_v in select * from jsonb_each(p_materiales) loop
    v_inv := jsonb_set(v_inv, array[v_k], to_jsonb(least(99, coalesce((v_inv ->> v_k)::integer, 0) + (v_v)::text::integer)));
  end loop;
  if v_c.jefe is not null and not (v_c.jefe = any(v_p.jefes)) then
    v_primero := true;
    v_bono := p_bono;
  end if;

  update private.juego_partidas set
    oro = least(999999, oro + p_oro + v_bono),
    xp = least(50000000, xp + p_xp),
    inv = v_inv,
    bestiario = jsonb_set(bestiario, array[v_c.especie], to_jsonb(coalesce((bestiario ->> v_c.especie)::integer, 0) + 1)),
    jefes = case when v_primero then array_append(jefes, v_c.jefe) else jefes end,
    version = version + 1,
    updated_at = now()
  where user_id = p_user
  returning * into v_p;
  update private.juego_combates set estado = 'ganado', closed_at = now() where id = v_c.id;

  return jsonb_build_object('estado', 'ganado', 'bono', v_bono, 'partida', private.juego_partida_json(v_p));
end;
$$;

-- --------------------------------------------------------------- Forja y equipo
-- Fabricar en una transacción: nivel, requisito de historia, oro, materiales y
-- que no lo tenga ya. Dos solicitudes simultáneas se serializan con el candado
-- y la segunda encuentra el objeto ya forjado.
create or replace function public.juego_forjar(p_user uuid, p_item text, p_ranura text, p_materiales jsonb, p_oro integer, p_nivel integer, p_requiere text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_p private.juego_partidas;
  v_k text;
  v_v jsonb;
  v_inv jsonb;
  v_falta text[] := '{}';
begin
  if p_user is null or p_item !~ '^[a-z0-9-]{2,40}$' or p_ranura not in ('arma', 'armadura', 'accesorio')
     or p_oro not between 0 and 100000 or p_nivel not between 1 and 40 or p_materiales is null
     or jsonb_typeof(p_materiales) <> 'object' or (p_requiere is not null and p_requiere !~ '^[a-z0-9-]{2,40}$') then
    raise exception 'Invalid recipe' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));
  select * into v_p from private.juego_partidas where user_id = p_user for update;
  if not found then
    raise exception 'No game' using errcode = 'P0002';
  end if;
  if p_item = any(v_p.forjados) then
    return jsonb_build_object('estado', 'ya-lo-tienes', 'partida', private.juego_partida_json(v_p));
  end if;
  if private.juego_nivel(v_p.xp) < p_nivel then v_falta := array_append(v_falta, 'nivel'); end if;
  if p_requiere is not null and not (p_requiere = any(v_p.jefes)) then v_falta := array_append(v_falta, 'requisito'); end if;
  if v_p.oro < p_oro then v_falta := array_append(v_falta, 'oro'); end if;
  for v_k, v_v in select * from jsonb_each(p_materiales) loop
    if v_k !~ '^[a-z0-9-]{2,40}$' or jsonb_typeof(v_v) <> 'number' or (v_v)::text::integer not between 1 and 99 then
      raise exception 'Invalid recipe' using errcode = '22023';
    end if;
    if coalesce((v_p.inv ->> v_k)::integer, 0) < (v_v)::text::integer then v_falta := array_append(v_falta, v_k); end if;
  end loop;
  if cardinality(v_falta) > 0 then
    return jsonb_build_object('estado', 'faltan', 'faltan', to_jsonb(v_falta), 'partida', private.juego_partida_json(v_p));
  end if;

  v_inv := v_p.inv;
  for v_k, v_v in select * from jsonb_each(p_materiales) loop
    if (v_inv ->> v_k)::integer - (v_v)::text::integer <= 0 then
      v_inv := v_inv - v_k;
    else
      v_inv := jsonb_set(v_inv, array[v_k], to_jsonb((v_inv ->> v_k)::integer - (v_v)::text::integer));
    end if;
  end loop;
  update private.juego_partidas set
    oro = oro - p_oro, inv = v_inv,
    forjados = array_append(forjados, p_item),
    gear = jsonb_set(gear, array[p_ranura], to_jsonb(p_item)),
    version = version + 1, updated_at = now()
  where user_id = p_user
  returning * into v_p;
  return jsonb_build_object('estado', 'forjado', 'partida', private.juego_partida_json(v_p));
end;
$$;

create or replace function public.juego_equipar(p_user uuid, p_ranura text, p_item text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_p private.juego_partidas;
begin
  if p_user is null or p_ranura not in ('arma', 'armadura', 'accesorio') or (p_item is not null and p_item !~ '^[a-z0-9-]{2,40}$') then
    raise exception 'Invalid gear' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));
  select * into v_p from private.juego_partidas where user_id = p_user for update;
  if not found then
    raise exception 'No game' using errcode = 'P0002';
  end if;
  if p_item is not null and not (p_item = any(v_p.forjados)) then
    return jsonb_build_object('estado', 'no-lo-tienes', 'partida', private.juego_partida_json(v_p));
  end if;
  update private.juego_partidas set
    gear = case when p_item is null then gear - p_ranura else jsonb_set(gear, array[p_ranura], to_jsonb(p_item)) end,
    version = version + 1, updated_at = now()
  where user_id = p_user returning * into v_p;
  return jsonb_build_object('estado', 'ok', 'partida', private.juego_partida_json(v_p));
end;
$$;

-- --------------------------------------------------------------- Oro: gastos y premios únicos
-- p_monto lo decide el servidor (tabla de precios en lib/game/server/economia.ts).
-- Gastos: se rechazan si no alcanza. Premios únicos (p_unico): una sola vez por
-- clave y cuenta, aunque se repita la solicitud.
create or replace function public.juego_oro(p_user uuid, p_monto integer, p_unico text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_p private.juego_partidas;
begin
  if p_user is null or p_monto not between -100000 and 2000 or p_monto = 0
     or (p_unico is not null and p_unico !~ '^[a-z0-9:-]{3,60}$') then
    raise exception 'Invalid gold' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));
  select * into v_p from private.juego_partidas where user_id = p_user for update;
  if not found then
    raise exception 'No game' using errcode = 'P0002';
  end if;
  if p_unico is not null and p_unico = any(v_p.premios) then
    return jsonb_build_object('estado', 'ya-reclamado', 'partida', private.juego_partida_json(v_p));
  end if;
  if p_monto < 0 and v_p.oro + p_monto < 0 then
    return jsonb_build_object('estado', 'no-alcanza', 'partida', private.juego_partida_json(v_p));
  end if;
  update private.juego_partidas set
    oro = least(999999, oro + p_monto),
    premios = case when p_unico is null then premios else array_append(premios, p_unico) end,
    version = version + 1, updated_at = now()
  where user_id = p_user returning * into v_p;
  return jsonb_build_object('estado', 'ok', 'partida', private.juego_partida_json(v_p));
end;
$$;

-- Solo el servidor (service_role) puede ejecutar todo esto.
do $$
declare f text;
begin
  foreach f in array array[
    'public.juego_consumir_limite(text, text)',
    'public.juego_partida_obtener(uuid, integer, integer)',
    'public.juego_combate_iniciar(uuid, text, text, integer, integer, text, jsonb)',
    'public.juego_combate_responder(uuid, uuid, text, text)',
    'public.juego_combate_leer(uuid, uuid)',
    'public.juego_combate_cerrar(uuid, uuid, integer, integer, jsonb, integer)',
    'public.juego_forjar(uuid, text, text, jsonb, integer, integer, text)',
    'public.juego_equipar(uuid, text, text)',
    'public.juego_oro(uuid, integer, text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;
