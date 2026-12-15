-- PeakScore Founder-only infinite PeakCoins for the avatar market.
-- The privilege is tied to the immutable founder identity, never to client metadata.
begin;

create or replace function public.is_my_avatar_shop_founder()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null and exists (
    select 1
    from private.community_founder_control founder
    where founder.singleton = true
      and founder.founder_user_id = auth.uid()
  );
$function$;

revoke all on function public.is_my_avatar_shop_founder() from public, anon, authenticated, service_role;
grant execute on function public.is_my_avatar_shop_founder() to authenticated;

create or replace function public.purchase_avatar_offer(p_offer_id text)
returns table(success boolean, new_balance integer, purchased_offer_id text, already_owned boolean)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_offer public.avatar_shop_offers%rowtype;
  v_balance integer;
  v_is_founder boolean := false;
  v_paid integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_offer_id is null or char_length(p_offer_id) > 96 then
    raise exception 'Invalid offer id' using errcode = '22023';
  end if;

  select exists (
    select 1
    from private.community_founder_control founder
    where founder.singleton = true
      and founder.founder_user_id = v_user_id
  ) into v_is_founder;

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

  if not v_is_founder and v_balance < v_offer.price_coins then
    raise exception 'Insufficient PeakCoins' using errcode = 'P0001';
  end if;

  perform set_config('peakscore.internal_operation', 'purchase_avatar_offer', true);

  if v_is_founder then
    -- El fundador conserva su saldo y no tiene límite de compra.
    v_paid := 0;
  else
    v_paid := v_offer.price_coins;
    update public.profiles
    set coins = coins - v_offer.price_coins
    where id = v_user_id
    returning coins into v_balance;
  end if;

  insert into public.user_avatar_unlocks (user_id, offer_id, price_paid, source)
  values (
    v_user_id,
    v_offer.id,
    v_paid,
    case when v_is_founder then 'grant' else 'coins' end
  );

  insert into private.peakcoin_avatar_ledger (user_id, offer_id, amount, balance_after)
  values (v_user_id, v_offer.id, v_paid, v_balance);

  insert into private.community_security_audit (actor_user_id, target_user_id, action_key, details)
  values (
    v_user_id,
    v_user_id,
    'avatar_offer_purchased',
    jsonb_build_object(
      'offer_id', v_offer.id,
      'listed_price', v_offer.price_coins,
      'amount', v_paid,
      'balance_after', v_balance,
      'founder_infinite_coins', v_is_founder
    )
  );

  return query select true, v_balance, v_offer.id, false;
end;
$function$;

revoke all on function public.purchase_avatar_offer(text) from public, anon;
grant execute on function public.purchase_avatar_offer(text) to authenticated;

commit;
