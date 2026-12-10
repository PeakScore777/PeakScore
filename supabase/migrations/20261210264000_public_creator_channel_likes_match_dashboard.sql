create or replace function private.get_public_creator_channel_stats(p_creator_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_followers bigint;
  v_likes bigint;
  v_videos bigint;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if p_creator_id is null or not exists (
    select 1 from public.creator_contents c
    where c.owner_id = p_creator_id
      and c.publication_status = 'published'
      and c.visibility in ('public', 'unlisted')
  ) then
    return null;
  end if;

  select count(*)::bigint into v_followers
  from public.creator_creator_follows f
  where f.creator_id = p_creator_id;

  -- Match get_my_creator_likes_count exactly so public and owner dashboards agree.
  select count(*)::bigint into v_likes
  from public.creator_content_reactions r
  join public.creator_contents c on c.id = r.content_id
  where c.owner_id = p_creator_id
    and c.publication_status = 'published'
    and r.reaction = 'like';

  select count(*)::bigint into v_videos
  from public.creator_contents c
  where c.owner_id = p_creator_id
    and c.content_type = 'course'
    and c.publication_status = 'published';

  return pg_catalog.jsonb_build_object(
    'followers', coalesce(v_followers, 0),
    'likes', coalesce(v_likes, 0),
    'videos', coalesce(v_videos, 0)
  );
end;
$function$;

revoke all on function private.get_public_creator_channel_stats(uuid)
  from public, anon, authenticated;
grant execute on function private.get_public_creator_channel_stats(uuid)
  to authenticated;
