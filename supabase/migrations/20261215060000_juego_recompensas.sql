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
create or replace function public.juego_registrar_acierto(p_user uuid, p_card text, p_tipo text)
returns table(monedas integer, saldo integer)
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_dia date := (pg_catalog.now() at time zone 'America/Bogota')::date;
  v_hoy integer;
  v_pago integer;
  v_saldo integer;
begin
  if p_tipo not in ('reconocer', 'definir', 'aplicar') or p_card !~ '^[a-z0-9-]{2,40}$' then
    raise exception 'Invalid card' using errcode = '22023';
  end if;

  -- Un acierto a la vez por usuario: el tope diario no se puede saltar en paralelo.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':juego', 0));

  select coalesce(sum(a.monedas), 0) into v_hoy
  from private.juego_aciertos a
  where a.user_id = p_user and a.dia = v_dia;

  v_pago := least(case when p_tipo = 'aplicar' then 5 else 2 end, greatest(0, 60 - v_hoy));

  insert into private.juego_aciertos (user_id, dia, card_id, tipo, monedas)
  values (p_user, v_dia, p_card, p_tipo, v_pago)
  on conflict (user_id, dia, card_id) do nothing;

  if not found then
    v_pago := 0;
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

-- Botín de jefe: accesorio + 50 PeakCoins, una vez en la vida, con aciertos de ese día.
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

revoke all on function public.juego_registrar_acierto(uuid, text, text) from public, anon, authenticated;
revoke all on function public.juego_reclamar_jefe(uuid, text) from public, anon, authenticated;
grant execute on function public.juego_registrar_acierto(uuid, text, text) to service_role;
grant execute on function public.juego_reclamar_jefe(uuid, text) to service_role;
