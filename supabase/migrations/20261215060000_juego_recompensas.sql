-- El Dorado (juego de /juego): recompensas que el servidor valida.
--
-- Cada acierto lo registra el servidor (service_role) después de revisar la
-- respuesta: una carta paga una sola vez por día y hay un tope diario de
-- PeakCoins. Los jefes dan un accesorio del Mercado una sola vez, y solo si ese
-- día hubo suficientes aciertos registrados. Nada de esto se puede llamar
-- desde el navegador: las funciones son solo para service_role.

create schema if not exists private;

create table if not exists private.juego_aciertos (
  user_id uuid not null references public.profiles(id) on delete cascade,
  dia date not null,
  card_id text not null check (card_id ~ '^[a-z0-9-]{2,40}$'),
  tipo text not null check (tipo in ('reconocer', 'definir', 'aplicar')),
  monedas integer not null default 0 check (monedas >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, dia, card_id)
);

create table if not exists private.juego_jefes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  jefe text not null check (jefe in ('cueva', 'templo')),
  offer_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, jefe)
);

alter table private.juego_aciertos enable row level security;
alter table private.juego_jefes enable row level security;
revoke all on table private.juego_aciertos, private.juego_jefes from public, anon, authenticated;
grant all on table private.juego_aciertos, private.juego_jefes to service_role;

-- Tope diario y pago por acierto.
-- Cada carta se puede responder muchas veces, pero solo el PRIMER intento del
-- día cuenta para PeakCoins. Así no sirve responder mal para ver la respuesta
-- y luego responder bien, ni probar las cuatro opciones. Si se usó la pluma
-- (pista) en esa carta, tampoco paga.
create table if not exists private.juego_intentos (
  user_id uuid not null references public.profiles(id) on delete cascade,
  dia date not null,
  card_id text not null check (card_id ~ '^[a-z0-9-]{2,40}$'),
  correcta boolean,
  pista boolean not null default false,
  -- Las dos opciones que descartó la pista, para devolver siempre las mismas.
  descartar text[] check (descartar is null or cardinality(descartar) = 2),
  created_at timestamptz not null default now(),
  primary key (user_id, dia, card_id)
);
alter table private.juego_intentos enable row level security;
revoke all on table private.juego_intentos from public, anon, authenticated;
grant all on table private.juego_intentos to service_role;

create or replace function public.juego_registrar_respuesta(p_user uuid, p_card text, p_tipo text, p_correcta boolean)
returns table(monedas integer, saldo integer)
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_dia date := (pg_catalog.now() at time zone 'America/Bogota')::date;
  v_hoy integer;
  v_intentos integer;
  v_pago integer := 0;
  v_saldo integer;
  v_primero boolean;
begin
  if p_user is null or p_tipo not in ('reconocer', 'definir', 'aplicar') or p_card !~ '^[a-z0-9-]{2,40}$' or p_correcta is null then
    raise exception 'Invalid card' using errcode = '22023';
  end if;

  -- Una respuesta a la vez por usuario: los topes no se saltan en paralelo.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));

  -- Tope anti-bot: más de 800 cartas distintas en un día no paga nada.
  select count(*) into v_intentos from private.juego_intentos i where i.user_id = p_user and i.dia = v_dia;

  insert into private.juego_intentos (user_id, dia, card_id, correcta)
  values (p_user, v_dia, p_card, p_correcta)
  on conflict (user_id, dia, card_id) do nothing;
  v_primero := found;

  if not v_primero then
    -- Ya había intento (o solo se pidió pista): se registra el resultado si faltaba, sin pagar.
    update private.juego_intentos i set correcta = p_correcta
    where i.user_id = p_user and i.dia = v_dia and i.card_id = p_card and i.correcta is null;
  end if;

  if v_primero and p_correcta and v_intentos < 800 then
    select coalesce(sum(a.monedas), 0) into v_hoy
    from private.juego_aciertos a
    where a.user_id = p_user and a.dia = v_dia;
    v_pago := least(case when p_tipo = 'aplicar' then 5 else 2 end, greatest(0, 60 - v_hoy));
    insert into private.juego_aciertos (user_id, dia, card_id, tipo, monedas)
    values (p_user, v_dia, p_card, p_tipo, v_pago)
    on conflict (user_id, dia, card_id) do nothing;
    if not found then v_pago := 0; end if;
  end if;

  if v_pago > 0 then
    perform pg_catalog.set_config('peakscore.internal_operation', 'grant_gamification_reward', true);
    update public.profiles set coins = coins + v_pago where id = p_user returning coins into v_saldo;
  else
    select p.coins into v_saldo from public.profiles p where p.id = p_user;
  end if;

  return query select v_pago, coalesce(v_saldo, 0);
end;
$$;

-- La pluma (pista) deja marcada la carta: ese día ya no paga. Usa el mismo
-- candado por usuario que juego_registrar_respuesta, así que una pista y una
-- respuesta de la misma persona nunca se cruzan. Es idempotente: la primera
-- pista del día en una carta queda guardada y las siguientes devuelven las
-- mismas dos opciones, aunque el navegador mande otra lista.
create or replace function public.juego_marcar_pista(p_user uuid, p_card text, p_descartar text[])
returns text[]
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_dia date := (pg_catalog.now() at time zone 'America/Bogota')::date;
  v_guardado text[];
begin
  if p_user is null or p_card !~ '^[a-z0-9-]{2,40}$' or p_descartar is null or cardinality(p_descartar) <> 2
     or p_descartar[1] is null or p_descartar[2] is null or p_descartar[1] = p_descartar[2]
     or char_length(p_descartar[1]) > 200 or char_length(p_descartar[2]) > 200 then
    raise exception 'Invalid hint' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));

  insert into private.juego_intentos (user_id, dia, card_id, correcta, pista, descartar)
  values (p_user, v_dia, p_card, null, true, p_descartar)
  on conflict (user_id, dia, card_id) do update
    set pista = true,
        descartar = coalesce(private.juego_intentos.descartar, excluded.descartar)
  returning descartar into v_guardado;

  return v_guardado;
end;
$$;

create or replace function public.juego_reclamar_jefe(p_user uuid, p_jefe text)
returns table(otorgado boolean, offer_id text, monedas integer, saldo integer, faltan integer)
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_dia date := (pg_catalog.now() at time zone 'America/Bogota')::date;
  v_offer text;
  v_req integer;
  v_req_aplicar integer;
  v_total integer;
  v_aplicar integer;
  v_saldo integer;
begin
  case p_jefe
    when 'cueva' then v_offer := 'piece:neck_amulet_dangle'; v_req := 6; v_req_aplicar := 0;
    when 'templo' then v_offer := 'piece:hat_formal_crown'; v_req := 10; v_req_aplicar := 2;
    else raise exception 'Invalid boss' using errcode = '22023';
  end case;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));

  select count(*), count(*) filter (where a.tipo = 'aplicar')
  into v_total, v_aplicar
  from private.juego_aciertos a
  where a.user_id = p_user and a.dia = v_dia;

  select p.coins into v_saldo from public.profiles p where p.id = p_user;

  if v_total < v_req or v_aplicar < v_req_aplicar then
    return query select false, v_offer, 0, coalesce(v_saldo, 0), greatest(v_req - v_total, v_req_aplicar - v_aplicar);
    return;
  end if;

  insert into private.juego_jefes (user_id, jefe, offer_id) values (p_user, p_jefe, v_offer)
  on conflict (user_id, jefe) do nothing;
  if not found then
    return query select false, v_offer, 0, coalesce(v_saldo, 0), 0;
    return;
  end if;

  perform private.grant_avatar_offer(p_user, v_offer, 'achievement');
  perform pg_catalog.set_config('peakscore.internal_operation', 'grant_gamification_reward', true);
  update public.profiles set coins = coins + 50 where id = p_user returning coins into v_saldo;

  return query select true, v_offer, 50, coalesce(v_saldo, 0), 0;
end;
$$;

revoke all on function public.juego_registrar_respuesta(uuid, text, text, boolean) from public, anon, authenticated;
revoke all on function public.juego_marcar_pista(uuid, text, text[]) from public, anon, authenticated;
revoke all on function public.juego_reclamar_jefe(uuid, text) from public, anon, authenticated;
grant execute on function public.juego_registrar_respuesta(uuid, text, text, boolean) to service_role;
grant execute on function public.juego_marcar_pista(uuid, text, text[]) to service_role;
grant execute on function public.juego_reclamar_jefe(uuid, text) to service_role;
