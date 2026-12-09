create or replace function private.get_my_creator_likes_count()
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_likes bigint;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select count(*)::bigint
  into v_likes
  from public.creator_content_reactions r
  join public.creator_contents c on c.id = r.content_id
  where c.owner_id = v_user
    and c.publication_status = 'published'
    and r.reaction = 'like';

  return coalesce(v_likes, 0);
end;
$function$;

revoke all on function private.get_my_creator_likes_count() from public, anon, authenticated;
grant execute on function private.get_my_creator_likes_count() to authenticated;

create or replace function public.get_my_creator_likes_count()
returns bigint
language sql
stable
security invoker
set search_path = ''
as $function$
  select private.get_my_creator_likes_count();
$function$;

revoke all on function public.get_my_creator_likes_count() from public, anon;
grant execute on function public.get_my_creator_likes_count() to authenticated;
