-- Corrige la compra de cosméticos de perfil sin debilitar el trigger de perfiles.
--
-- Problema (confirmado en producción, solo lectura, 17-12-2026):
-- public.purchase_profile_cosmetic descuenta profiles.coins sin marcar
-- peakscore.internal_operation. El trigger prevent_profile_privilege_changes
-- ve que el dueño (auth.uid() = id) cambia coins y lanza la excepción: la
-- compra siempre falla y se revierte entera (nadie pierde monedas).
--
-- Corrección mínima y aditiva:
-- 1. El trigger reconoce UN valor más: 'purchase_profile_cosmetic'. Todo lo
--    demás queda idéntico a la definición de producción (mismas columnas
--    protegidas, mismo orden, mismos valores ya permitidos).
-- 2. La función marca la operación justo antes del UPDATE (local a la
--    transacción) y la limpia justo después, así la marca no sirve para nada
--    más dentro de la misma transacción. Sigue identificando al usuario con
--    auth.uid(), cobra con la fila bloqueada (FOR UPDATE), no cobra dos veces
--    (PK user_id+cosmetic_id y UNIQUE del ledger) y conserva propiedad,
--    ledger y auditoría en la misma transacción.
--
-- Un usuario no puede usar la marca por su cuenta: no tiene UPDATE sobre
-- profiles (RLS sin política de UPDATE) y set_config no está expuesto por la
-- API. La marca solo la pone esta función SECURITY DEFINER.

create or replace function public.prevent_profile_privilege_changes()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if new.id <> old.id
     or new.role is distinct from old.role
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at
     or new.average_score is distinct from old.average_score
     or new.streak is distinct from old.streak
     or new.simulations is distinct from old.simulations
     or new.target_score is distinct from old.target_score
     or new.xp is distinct from old.xp
     or new.coins is distinct from old.coins
     or new.level is distinct from old.level
     or new.selected_character is distinct from old.selected_character then

    if auth.uid() = old.id
       and coalesce(current_setting('peakscore.internal_operation', true), '') in (
         'update_user_streak',
         'grant_gamification_reward',
         'purchase_character',
         'equip_character',
         'purchase_avatar_offer',
         'purchase_profile_cosmetic'
       ) then
      return new;
    end if;

    if auth.uid() = old.id then
      raise exception 'No tienes permiso para modificar campos protegidos del perfil';
    end if;
  end if;

  return new;
end;
$function$;

create or replace function public.purchase_profile_cosmetic(p_cosmetic_id text)
returns table(success boolean, new_balance integer, owned_cosmetic_id text)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_cosmetic public.community_profile_cosmetics%rowtype;
  v_balance integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_cosmetic_id is null or char_length(p_cosmetic_id) > 64 then
    raise exception 'Invalid cosmetic id' using errcode = '22023';
  end if;

  select * into v_cosmetic
  from public.community_profile_cosmetics
  where id = p_cosmetic_id and is_active = true
  for share;
  if not found then
    raise exception 'Cosmetic not available' using errcode = 'P0002';
  end if;

  -- Serialize purchases per account so concurrent requests cannot charge twice.
  select coins into v_balance
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.user_profile_cosmetics
    where user_id = v_user_id and cosmetic_id = v_cosmetic.id
  ) then
    return query select false, v_balance, v_cosmetic.id;
    return;
  end if;

  if v_balance < v_cosmetic.price_coins then
    raise exception 'Insufficient PeakCoins' using errcode = 'P0001';
  end if;

  -- Operación interna reconocida por prevent_profile_privilege_changes,
  -- solo para este UPDATE.
  perform pg_catalog.set_config('peakscore.internal_operation', 'purchase_profile_cosmetic', true);
  update public.profiles
  set coins = coins - v_cosmetic.price_coins
  where id = v_user_id
  returning coins into v_balance;
  perform pg_catalog.set_config('peakscore.internal_operation', '', true);

  insert into public.user_profile_cosmetics (user_id, cosmetic_id, price_paid)
  values (v_user_id, v_cosmetic.id, v_cosmetic.price_coins);

  insert into private.peakcoin_cosmetic_ledger
    (user_id, cosmetic_id, amount, balance_after)
  values
    (v_user_id, v_cosmetic.id, v_cosmetic.price_coins, v_balance);

  insert into private.community_security_audit
    (actor_user_id, target_user_id, action_key, details)
  values (
    v_user_id,
    v_user_id,
    'profile_cosmetic_purchased',
    jsonb_build_object('cosmetic_id', v_cosmetic.id, 'amount', v_cosmetic.price_coins, 'balance_after', v_balance)
  );

  return query select true, v_balance, v_cosmetic.id;
end;
$function$;
