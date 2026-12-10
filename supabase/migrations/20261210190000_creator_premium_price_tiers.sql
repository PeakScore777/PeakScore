alter table public.profiles
  drop constraint if exists profiles_creator_premium_monthly_price_cop_check;

alter table public.profiles
  drop constraint if exists profiles_creator_premium_monthly_price_cop_tier_check;

alter table public.profiles
  add constraint profiles_creator_premium_monthly_price_cop_tier_check
  check (
    creator_premium_monthly_price_cop is null
    or creator_premium_monthly_price_cop in (4900, 7900, 12900, 19900)
  ) not valid;

create or replace function private.update_my_creator_premium_monthly_price(
  p_monthly_price_cop integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if p_monthly_price_cop is not null
     and p_monthly_price_cop not in (4900, 7900, 12900, 19900) then
    raise exception 'creator_premium_price_not_allowed' using errcode = '22023';
  end if;

  update public.profiles
  set creator_premium_monthly_price_cop = p_monthly_price_cop
  where id = v_user;

  return found;
end;
$function$;

revoke all on function private.update_my_creator_premium_monthly_price(integer)
  from public, anon, authenticated;
grant execute on function private.update_my_creator_premium_monthly_price(integer)
  to authenticated;

comment on constraint profiles_creator_premium_monthly_price_cop_tier_check on public.profiles is
  'Teacher channel subscriptions use only the four published PeakScore COP price tiers.';
