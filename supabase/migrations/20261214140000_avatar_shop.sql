-- Tienda de avatares (/perfil/tienda).
--
-- * avatar_shop_offers: personajes completos y piezas sueltas con su precio.
--   Los precios se cargan desde 20261214140100_avatar_shop_seed.sql.
-- * user_avatar_unlocks: lo que cada estudiante tiene. Solo se escribe desde
--   funciones del servidor, nunca directamente desde el navegador.
-- * purchase_avatar_offer: compra con PeakCoins, atómica y con registro.
-- * private.grant_avatar_offer: para desbloqueos futuros por simulacros o logros
--   (unlock_method = 'achievement'); solo la puede llamar el servidor.

create table if not exists public.avatar_shop_offers (
  id text primary key check (id ~ '^(char|piece):[a-z0-9_-]{1,80}(~[a-z0-9_]{1,40})?$'),
  kind text not null check (kind in ('character', 'piece')),
  name text not null check (char_length(name) between 1 and 120),
  price_coins integer not null check (price_coins >= 0),
  rarity text not null check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic')),
  unlock_method text not null default 'coins' check (unlock_method in ('coins', 'achievement')),
  -- Regla de desbloqueo futura, p. ej. {"simulations_completed": 5}.
  unlock_rule jsonb,
  items text[] not null check (cardinality(items) between 1 and 40),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table public.avatar_shop_offers is
  'Catálogo del Mercado de avatares: personajes armados (char:*), piezas en todos sus colores (piece:<id>) y en un color (piece:<id>~<color>, items = <id>~<color>). Los personajes generados (char:gen-N) y los colores sueltos los registra el servidor con service_role al comprarlos, con el precio calculado en lib/avatar/market.mjs.';

create index if not exists avatar_shop_offers_kind_active_idx
  on public.avatar_shop_offers (kind, is_active, sort_order);

create table if not exists public.user_avatar_unlocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  offer_id text not null references public.avatar_shop_offers(id) on delete restrict,
  price_paid integer not null default 0 check (price_paid >= 0),
  source text not null default 'coins' check (source in ('coins', 'achievement', 'grant')),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, offer_id)
);

create index if not exists user_avatar_unlocks_offer_idx on public.user_avatar_unlocks (offer_id);

create table if not exists private.peakcoin_avatar_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  offer_id text not null,
  amount integer not null check (amount >= 0),
  balance_after integer not null,
  created_at timestamptz not null default now()
);

create index if not exists peakcoin_avatar_ledger_user_idx on private.peakcoin_avatar_ledger (user_id, created_at desc);

-- Permisos ---------------------------------------------------------------------
alter table public.avatar_shop_offers enable row level security;
alter table public.user_avatar_unlocks enable row level security;
alter table private.peakcoin_avatar_ledger enable row level security;

revoke all on table public.avatar_shop_offers from anon, authenticated;
revoke all on table public.user_avatar_unlocks from anon, authenticated;
revoke all on table private.peakcoin_avatar_ledger from anon, authenticated;
grant select on table public.avatar_shop_offers to authenticated;
grant select on table public.user_avatar_unlocks to authenticated;
grant all on table public.avatar_shop_offers, public.user_avatar_unlocks, private.peakcoin_avatar_ledger to service_role;

drop policy if exists avatar_shop_offers_select_active on public.avatar_shop_offers;
create policy avatar_shop_offers_select_active
  on public.avatar_shop_offers
  for select to authenticated
  using (is_active);

drop policy if exists user_avatar_unlocks_select_own on public.user_avatar_unlocks;
create policy user_avatar_unlocks_select_own
  on public.user_avatar_unlocks
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Piezas desbloqueadas del usuario actual (incluye ofertas ya retiradas) ----------
create or replace function public.get_my_avatar_unlocked_items()
returns text[]
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(array_agg(distinct item), '{}'::text[])
  from public.user_avatar_unlocks unlock
  join public.avatar_shop_offers offer on offer.id = unlock.offer_id
  cross join lateral unnest(offer.items) as item
  where unlock.user_id = (select auth.uid());
$$;

revoke all on function public.get_my_avatar_unlocked_items() from public, anon;
grant execute on function public.get_my_avatar_unlocked_items() to authenticated;

-- Compra con PeakCoins -----------------------------------------------------------
create or replace function public.purchase_avatar_offer(p_offer_id text)
returns table(success boolean, new_balance integer, purchased_offer_id text, already_owned boolean)
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_offer public.avatar_shop_offers%rowtype;
  v_balance integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_offer_id is null or char_length(p_offer_id) > 96 then
    raise exception 'Invalid offer id' using errcode = '22023';
  end if;

  select * into v_offer
  from public.avatar_shop_offers
  where id = p_offer_id and is_active = true
  for share;
  if not found then
    raise exception 'Offer not available' using errcode = 'P0002';
  end if;
  if v_offer.unlock_method <> 'coins' then
    raise exception 'Offer is not for sale' using errcode = '42501';
  end if;

  -- Una compra a la vez por cuenta: dos solicitudes simultáneas no cobran doble.
  select coins into v_balance
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.user_avatar_unlocks
    where user_id = v_user_id and offer_id = v_offer.id
  ) then
    return query select false, v_balance, v_offer.id, true;
    return;
  end if;

  if v_balance < v_offer.price_coins then
    raise exception 'Insufficient PeakCoins' using errcode = 'P0001';
  end if;

  perform set_config('peakscore.internal_operation', 'purchase_avatar_offer', true);

  update public.profiles
  set coins = coins - v_offer.price_coins
  where id = v_user_id
  returning coins into v_balance;

  insert into public.user_avatar_unlocks (user_id, offer_id, price_paid, source)
  values (v_user_id, v_offer.id, v_offer.price_coins, 'coins');

  insert into private.peakcoin_avatar_ledger (user_id, offer_id, amount, balance_after)
  values (v_user_id, v_offer.id, v_offer.price_coins, v_balance);

  insert into private.community_security_audit (actor_user_id, target_user_id, action_key, details)
  values (
    v_user_id,
    v_user_id,
    'avatar_offer_purchased',
    jsonb_build_object('offer_id', v_offer.id, 'amount', v_offer.price_coins, 'balance_after', v_balance)
  );

  return query select true, v_balance, v_offer.id, false;
end;
$$;

revoke all on function public.purchase_avatar_offer(text) from public, anon;
grant execute on function public.purchase_avatar_offer(text) to authenticated;

-- Desbloqueos sin monedas (simulacros, logros, regalos). Solo servidor. --------
create or replace function private.grant_avatar_offer(p_user_id uuid, p_offer_id text, p_source text default 'achievement')
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
begin
  if p_source not in ('achievement', 'grant') then
    raise exception 'Invalid unlock source' using errcode = '22023';
  end if;
  if not exists (select 1 from public.avatar_shop_offers where id = p_offer_id) then
    raise exception 'Offer not found' using errcode = 'P0002';
  end if;

  insert into public.user_avatar_unlocks (user_id, offer_id, price_paid, source)
  values (p_user_id, p_offer_id, 0, p_source)
  on conflict (user_id, offer_id) do nothing;

  return found;
end;
$$;

revoke all on function private.grant_avatar_offer(uuid, text, text) from public, anon, authenticated;
grant execute on function private.grant_avatar_offer(uuid, text, text) to service_role;
