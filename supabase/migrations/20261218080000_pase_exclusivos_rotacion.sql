-- Rotación del Mercado y accesorios exclusivos de los Pases de Batalla.
--
-- Nada se borra: los personajes retirados siguen existiendo (el número N da
-- siempre el mismo personaje) y quien ya los tiene los conserva. Las piezas
-- reservadas siguen en los inventarios de quienes las compraron.
--
-- 1. private.market_rotation: bitset de los 150 000 personajes generados;
--    bit N = 1 → retirado del Mercado (guardado para eventos y pases).
-- 2. private.pass_reserved_items: piezas que ya no se venden con PeakCoins;
--    solo llegan por los Pases.
-- 3. Guardia en user_avatar_unlocks: dentro de una compra con PeakCoins
--    (purchase_avatar_offer) rechaza piezas reservadas (P0006), personajes
--    retirados (P0007) y piezas que el jugador ya tiene (P0005). Corre en el
--    servidor, así que una petición manipulada tampoco pasa; si falla, la
--    compra entera se deshace (no se descuentan PeakCoins).
-- 4. Historial de ofertas por temporada + guardia: una oferta que salió en un
--    pase no puede salir en otro salvo autorización expresa registrada.
-- 5. Alternativas por casilla y premio efectivo por jugador: si ya tiene el
--    premio, recibe la primera alternativa que no tenga (misma categoría o
--    rareza); si las tiene todas, PeakCoins de compensación. Nunca un
--    duplicado.
--
-- Datos (bitset, piezas, historial y alternativas):
-- 20261218090000_pase_exclusivos_rotacion_datos.sql (generado).

-- ---------------------------------------------------------------- Rotación
create table if not exists private.market_rotation (
  id smallint primary key check (id = 1),
  version integer not null check (version >= 1),
  generated_count integer not null check (generated_count > 0),
  retired_count integer not null check (retired_count >= 0),
  retired bytea not null,
  updated_at timestamptz not null default now(),
  check (octet_length(retired) * 8 >= generated_count)
);

create table if not exists private.pass_reserved_items (
  item_id text primary key check (item_id ~ '^[a-z0-9_-]{1,80}$'),
  category text not null check (char_length(category) between 2 and 40),
  reserved_at timestamptz not null default now()
);

alter table private.market_rotation enable row level security;
alter table private.pass_reserved_items enable row level security;
revoke all on table private.market_rotation, private.pass_reserved_items from public, anon, authenticated;
grant all on table private.market_rotation, private.pass_reserved_items to service_role;

-- ¿El personaje generado N está retirado?
create or replace function private.market_character_retired(p_offer_id text)
returns boolean
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_index integer;
  v_row private.market_rotation%rowtype;
begin
  if p_offer_id is null or p_offer_id !~ '^char:gen-[0-9]{1,6}$' then
    return false;
  end if;
  v_index := substring(p_offer_id from 10)::integer;
  select * into v_row from private.market_rotation where id = 1;
  if not found or v_index >= v_row.generated_count then
    return false;
  end if;
  return pg_catalog.get_bit(v_row.retired, v_index) = 1;
end;
$$;
revoke all on function private.market_character_retired(text) from public, anon, authenticated;

-- ¿El jugador ya tiene esta oferta (la misma, o todas sus piezas en ese color o en todos)?
create or replace function private.avatar_owns_offer(p_user uuid, p_offer_id text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  with owned as (
    select distinct item
    from public.user_avatar_unlocks u
    join public.avatar_shop_offers o on o.id = u.offer_id
    cross join lateral unnest(o.items) as item
    where u.user_id = p_user
  ),
  wanted as (
    select o.items from public.avatar_shop_offers o where o.id = p_offer_id
  )
  select exists (select 1 from public.user_avatar_unlocks where user_id = p_user and offer_id = p_offer_id)
      or coalesce((
        select bool_and(it in (select item from owned) or split_part(it, '~', 1) in (select item from owned))
        from wanted, unnest(wanted.items) as it
      ), false);
$$;
revoke all on function private.avatar_owns_offer(uuid, text) from public, anon, authenticated;

-- Guardia de compras con PeakCoins.
create or replace function private.avatar_unlock_guard()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_items text[];
  v_kind text;
begin
  -- Solo vigila las compras (los pases, logros y regalos entran por otras vías).
  if coalesce(current_setting('peakscore.internal_operation', true), '') <> 'purchase_avatar_offer' then
    return new;
  end if;
  select items, kind into v_items, v_kind from public.avatar_shop_offers where id = new.offer_id;
  if exists (
    select 1 from unnest(coalesce(v_items, '{}'::text[])) as it
    join private.pass_reserved_items r on r.item_id = split_part(it, '~', 1)
  ) then
    raise exception 'Reserved for battle pass' using errcode = 'P0006';
  end if;
  if private.market_character_retired(new.offer_id) then
    raise exception 'Character archived' using errcode = 'P0007';
  end if;
  if v_kind = 'piece' and private.avatar_owns_offer(new.user_id, new.offer_id) then
    raise exception 'Already owns every piece' using errcode = 'P0005';
  end if;
  return new;
end;
$$;
revoke all on function private.avatar_unlock_guard() from public, anon, authenticated;

drop trigger if exists avatar_unlock_guard on public.user_avatar_unlocks;
create trigger avatar_unlock_guard
  before insert on public.user_avatar_unlocks
  for each row execute function private.avatar_unlock_guard();

-- ---------------------------------------------------------------- Historial de temporadas
create table if not exists public.battle_pass_offer_history (
  offer_id text not null references public.avatar_shop_offers(id) on delete restrict,
  season_id text not null references public.battle_pass_seasons(id) on delete restrict,
  level integer not null check (level between 1 and 100),
  track text not null check (track in ('free', 'premium')),
  role text not null check (role in ('premio', 'alternativa')),
  recorded_at timestamptz not null default now(),
  primary key (offer_id, season_id, level, track, role)
);
create index if not exists battle_pass_offer_history_offer_idx on public.battle_pass_offer_history (offer_id, season_id);

create table if not exists private.battle_pass_repeat_authorizations (
  offer_id text not null,
  season_id text not null,
  reason text not null check (char_length(reason) between 5 and 300),
  authorized_by uuid,
  created_at timestamptz not null default now(),
  primary key (offer_id, season_id)
);

create table if not exists public.battle_pass_reward_alternatives (
  season_id text not null,
  level integer not null,
  track text not null,
  offer_id text not null references public.avatar_shop_offers(id) on delete restrict,
  priority integer not null check (priority between 1 and 10),
  primary key (season_id, level, track, offer_id),
  foreign key (season_id, level, track) references public.battle_pass_rewards(season_id, level, track) on delete cascade
);
-- Una alternativa sirve a una sola casilla de la temporada.
create unique index if not exists battle_pass_reward_alternatives_once on public.battle_pass_reward_alternatives (season_id, offer_id);

alter table public.battle_pass_claims add column if not exists granted_offer_id text references public.avatar_shop_offers(id) on delete restrict;
alter table public.battle_pass_claims add column if not exists compensation_coins integer not null default 0 check (compensation_coins >= 0);

alter table public.battle_pass_offer_history enable row level security;
alter table public.battle_pass_reward_alternatives enable row level security;
alter table private.battle_pass_repeat_authorizations enable row level security;
revoke all on table public.battle_pass_offer_history, public.battle_pass_reward_alternatives from anon, authenticated;
revoke all on table private.battle_pass_repeat_authorizations from public, anon, authenticated;
grant select on table public.battle_pass_offer_history, public.battle_pass_reward_alternatives to authenticated;
grant all on table public.battle_pass_offer_history, public.battle_pass_reward_alternatives, private.battle_pass_repeat_authorizations to service_role;
drop policy if exists battle_pass_offer_history_read on public.battle_pass_offer_history;
create policy battle_pass_offer_history_read on public.battle_pass_offer_history for select to authenticated using (true);
drop policy if exists battle_pass_reward_alternatives_read on public.battle_pass_reward_alternatives;
create policy battle_pass_reward_alternatives_read on public.battle_pass_reward_alternatives for select to authenticated using (true);

-- Guardia: ninguna oferta se repite entre pases sin autorización; todo queda en el historial.
create or replace function private.battle_pass_offer_guard()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_role text := case when tg_table_name = 'battle_pass_reward_alternatives' then 'alternativa' else 'premio' end;
begin
  if new.offer_id is null then
    return new;
  end if;
  if exists (
    select 1 from public.battle_pass_offer_history h
    where h.offer_id = new.offer_id and h.season_id <> new.season_id
  ) and not exists (
    select 1 from private.battle_pass_repeat_authorizations a
    where a.offer_id = new.offer_id and a.season_id = new.season_id
  ) then
    raise exception 'Offer already used in another battle pass' using errcode = 'P0010';
  end if;
  insert into public.battle_pass_offer_history (offer_id, season_id, level, track, role)
  values (new.offer_id, new.season_id, new.level, new.track, v_role)
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function private.battle_pass_offer_guard() from public, anon, authenticated;

drop trigger if exists battle_pass_rewards_offer_guard on public.battle_pass_rewards;
create trigger battle_pass_rewards_offer_guard
  before insert or update of offer_id on public.battle_pass_rewards
  for each row execute function private.battle_pass_offer_guard();
drop trigger if exists battle_pass_alternatives_offer_guard on public.battle_pass_reward_alternatives;
create trigger battle_pass_alternatives_offer_guard
  before insert or update of offer_id on public.battle_pass_reward_alternatives
  for each row execute function private.battle_pass_offer_guard();

-- ---------------------------------------------------------------- Premio efectivo por jugador
create or replace function private.battle_pass_effective_offer(p_user uuid, p_season_id text, p_level integer, p_track text)
returns text
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_primary text;
  v_alt text;
begin
  select offer_id into v_primary from public.battle_pass_rewards
  where season_id = p_season_id and level = p_level and track = p_track;
  if v_primary is null then
    return null;
  end if;
  if not private.avatar_owns_offer(p_user, v_primary) then
    return v_primary;
  end if;
  for v_alt in
    select a.offer_id from public.battle_pass_reward_alternatives a
    where a.season_id = p_season_id and a.level = p_level and a.track = p_track
    order by a.priority, a.offer_id
  loop
    if not private.avatar_owns_offer(p_user, v_alt) then
      return v_alt;
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function private.battle_pass_effective_offer(uuid, text, integer, text) from public, anon, authenticated;

-- Para la pantalla del pase: qué casillas cambian para este jugador.
create or replace function public.get_my_battle_pass_swaps(p_season_id text)
returns table(level integer, track text, offer_id text, compensation_coins integer)
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  return query
    with slots as (
      select r.level, r.track, r.offer_id as primary_offer,
             private.battle_pass_effective_offer(v_user, r.season_id, r.level, r.track) as effective,
             o.price_coins
      from public.battle_pass_rewards r
      join public.avatar_shop_offers o on o.id = r.offer_id
      where r.season_id = p_season_id and r.reward_kind = 'offer'
        and not exists (
          select 1 from public.battle_pass_claims c
          where c.user_id = v_user and c.season_id = r.season_id and c.level = r.level and c.track = r.track
        )
    )
    select s.level, s.track, s.effective,
           case when s.effective is null then greatest(25, least(300, (round(s.price_coins * 0.5 / 5.0) * 5)::integer)) else 0 end
    from slots s
    where s.effective is distinct from s.primary_offer;
end;
$$;
revoke all on function public.get_my_battle_pass_swaps(text) from public, anon;
grant execute on function public.get_my_battle_pass_swaps(text) to authenticated;

-- Reclamar: igual que antes, pero entrega el premio efectivo (nunca un duplicado).
create or replace function public.claim_battle_pass_reward(p_season_id text, p_level integer, p_track text)
returns table(success boolean, coins_granted integer, offer_id text, already_owned boolean, new_balance integer)
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
  v_season public.battle_pass_seasons%rowtype;
  v_reward public.battle_pass_rewards%rowtype;
  v_effective text;
  v_compensation integer := 0;
  v_coins integer := 0;
  v_balance integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_track not in ('free', 'premium') then
    raise exception 'Invalid track' using errcode = '22023';
  end if;

  select * into v_season from public.battle_pass_seasons where id = p_season_id;
  if not found then
    raise exception 'Season not found' using errcode = 'P0002';
  end if;
  if now() < v_season.starts_at or now() >= v_season.ends_at then
    raise exception 'Season is not active' using errcode = 'P0003';
  end if;

  select * into v_reward from public.battle_pass_rewards
  where season_id = p_season_id and level = p_level and track = p_track;
  if not found then
    raise exception 'Reward not found' using errcode = 'P0002';
  end if;

  if p_track = 'premium' and not private.has_active_premium(v_user) then
    raise exception 'Premium required' using errcode = '42501';
  end if;
  if private.battle_pass_stars(v_user, p_season_id) < v_reward.stars_required then
    raise exception 'Not enough stars' using errcode = 'P0001';
  end if;
  if p_level > 1 and not exists (
    select 1 from public.battle_pass_claims
    where user_id = v_user and season_id = p_season_id and track = p_track and level = p_level - 1
  ) then
    raise exception 'Previous level not claimed' using errcode = 'P0004';
  end if;

  -- Candado por estudiante: dos clics no entregan dos veces.
  select coins into v_balance from public.profiles where id = v_user for update;
  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.battle_pass_claims c
    where c.user_id = v_user and c.season_id = p_season_id and c.level = p_level and c.track = p_track
  ) then
    return query select false, 0, v_reward.offer_id, true, v_balance;
    return;
  end if;

  if v_reward.reward_kind = 'coins' then
    v_coins := v_reward.coins;
  else
    v_effective := private.battle_pass_effective_offer(v_user, p_season_id, p_level, p_track);
    if v_effective is null then
      -- Ya tiene el premio y todas sus alternativas: PeakCoins en vez de un duplicado.
      select greatest(25, least(300, (round(o.price_coins * 0.5 / 5.0) * 5)::integer)) into v_compensation
      from public.avatar_shop_offers o where o.id = v_reward.offer_id;
      v_coins := coalesce(v_compensation, 25);
    else
      insert into public.user_avatar_unlocks (user_id, offer_id, price_paid, source)
      values (v_user, v_effective, 0, 'achievement')
      -- Por nombre de restricción: "offer_id" también es columna de salida de esta función.
      on conflict on constraint user_avatar_unlocks_pkey do nothing;
    end if;
  end if;

  if v_coins > 0 then
    perform set_config('peakscore.internal_operation', 'grant_gamification_reward', true);
    update public.profiles set coins = coins + v_coins where id = v_user returning coins into v_balance;
    perform set_config('peakscore.internal_operation', '', true);
  end if;

  insert into public.battle_pass_claims (user_id, season_id, level, track, already_owned, granted_offer_id, compensation_coins)
  values (v_user, p_season_id, p_level, p_track, v_reward.reward_kind = 'offer' and v_effective is null, v_effective, v_compensation);

  insert into private.community_security_audit (actor_user_id, target_user_id, action_key, details)
  values (v_user, v_user, 'battle_pass_reward_claimed',
    jsonb_build_object('season', p_season_id, 'level', p_level, 'track', p_track, 'coins', v_coins,
                       'offer_id', v_reward.offer_id, 'granted_offer_id', v_effective, 'compensation', v_compensation));

  return query select true, v_coins, coalesce(v_effective, v_reward.offer_id), v_reward.reward_kind = 'offer' and v_effective is null, v_balance;
end;
$$;
revoke all on function public.claim_battle_pass_reward(text, integer, text) from public, anon;
grant execute on function public.claim_battle_pass_reward(text, integer, text) to authenticated;
