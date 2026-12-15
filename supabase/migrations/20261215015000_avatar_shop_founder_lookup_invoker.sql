-- Keep the founder lookup as an invoker wrapper over the private, authenticated predicate.
begin;

create or replace function public.is_my_avatar_shop_founder()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $function$
  select private.is_community_founder();
$function$;

revoke all on function public.is_my_avatar_shop_founder() from public, anon, authenticated, service_role;
grant execute on function public.is_my_avatar_shop_founder() to authenticated;

commit;