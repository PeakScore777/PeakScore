-- Rebaja por piezas repetidas.
--
-- Si un personaje del Mercado trae piezas que el estudiante ya tiene (compradas
-- sueltas o ganadas en el Pase Estelar), esas piezas no se le cobran otra vez.
-- La cuenta la hace la base de datos con el precio de cada pieza guardado en la
-- oferta, así que el precio que se muestra es exactamente el que se cobra y
-- nadie puede pedir una rebaja que no le toca.

alter table public.avatar_shop_offers
  add column if not exists item_prices integer[];

comment on column public.avatar_shop_offers.item_prices is
  'Precio suelto de cada pieza de items (mismo orden). Lo escribe el servidor desde lib/avatar/market.mjs y sirve para la rebaja por piezas repetidas.';

-- La función gana una columna de salida (price_paid), así que hay que soltarla
-- antes: Postgres no deja cambiar el tipo de retorno con create or replace.
drop function if exists public.purchase_avatar_offer(text);

create function public.purchase_avatar_offer(p_offer_id text)
returns table(success boolean, new_balance integer, purchased_offer_id text, already_owned boolean, price_paid integer)
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_offer public.avatar_shop_offers%rowtype;
  v_balance integer;
  v_owned text[];
  v_full integer := 0;
  v_owed integer := 0;
  v_price integer;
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
    return query select false, v_balance, v_offer.id, true, 0;
    return;
  end if;

  v_price := v_offer.price_coins;

  -- Rebaja: las piezas que ya son suyas no se vuelven a cobrar.
  if v_offer.kind = 'character'
     and v_offer.item_prices is not null
     and array_length(v_offer.item_prices, 1) = array_length(v_offer.items, 1) then

    select coalesce(array_agg(distinct item), '{}'::text[]) into v_owned
    from public.user_avatar_unlocks unlock
    join public.avatar_shop_offers offer on offer.id = unlock.offer_id
    cross join lateral unnest(offer.items) as item
    where unlock.user_id = v_user_id;

    select coalesce(sum(price), 0),
           coalesce(sum(price) filter (
             where not (item = any(v_owned))
               and not exists (select 1 from unnest(v_owned) o where o like item || '~%')
           ), 0)
      into v_full, v_owed
    from unnest(v_offer.items, v_offer.item_prices) as t(item, price);

    if v_full > 0 and v_owed < v_full then
      if v_owed = 0 then
        raise exception 'Already owns every piece' using errcode = 'P0005';
      end if;
      v_price := least(v_price, greatest(50, round(v_owed * 0.6 / 10.0) * 10));
    end if;
  end if;

  if v_balance < v_price then
    raise exception 'Insufficient PeakCoins' using errcode = 'P0001';
  end if;

  perform set_config('peakscore.internal_operation', 'purchase_avatar_offer', true);

  update public.profiles
  set coins = coins - v_price
  where id = v_user_id
  returning coins into v_balance;

  insert into public.user_avatar_unlocks (user_id, offer_id, price_paid, source)
  values (v_user_id, v_offer.id, v_price, 'coins');

  insert into private.peakcoin_avatar_ledger (user_id, offer_id, amount, balance_after)
  values (v_user_id, v_offer.id, v_price, v_balance);

  insert into private.community_security_audit (actor_user_id, target_user_id, action_key, details)
  values (
    v_user_id,
    v_user_id,
    'avatar_offer_purchased',
    jsonb_build_object('offer_id', v_offer.id, 'amount', v_price, 'list_price', v_offer.price_coins, 'balance_after', v_balance)
  );

  return query select true, v_balance, v_offer.id, false, v_price;
end;
$$;

revoke all on function public.purchase_avatar_offer(text) from public, anon;
grant execute on function public.purchase_avatar_offer(text) to authenticated;
