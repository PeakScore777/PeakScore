-- Extend the already-deployed public channel statistics RPC with verified views.
-- The public wrapper and grants remain unchanged; this replaces only its private implementation.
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
  v_views bigint;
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

  select count(*)::bigint into v_likes
  from public.creator_content_reactions r
  join public.creator_contents c on c.id = r.content_id
  where c.owner_id = p_creator_id
    and c.content_type = 'course'
    and c.publication_status = 'published'
    and r.reaction = 'like';

  select count(*)::bigint into v_videos
  from public.creator_contents c
  where c.owner_id = p_creator_id
    and c.content_type = 'course'
    and c.publication_status = 'published';

  select count(*)::bigint into v_views
  from public.creator_content_views v
  join public.creator_contents c on c.id = v.content_id
  where c.owner_id = p_creator_id
    and c.content_type = 'course'
    and c.publication_status = 'published'
    and c.visibility in ('public', 'unlisted');

  return pg_catalog.jsonb_build_object(
    'followers', coalesce(v_followers, 0),
    'likes', coalesce(v_likes, 0),
    'videos', coalesce(v_videos, 0),
    'views', coalesce(v_views, 0)
  );
end;
$function$;

-- Broadcast comment row changes separately from comment reactions.
-- This lets clients refresh the list for inserts/edits/deletes and only refresh
-- compact reaction aggregates when a heart changes.
create or replace function private.broadcast_creator_comment_reaction_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_comment_id uuid;
  v_content_id uuid;
begin
  v_comment_id := case when tg_op = 'DELETE' then old.comment_id else new.comment_id end;

  select c.content_id into v_content_id
  from public.creator_content_comments c
  where c.id = v_comment_id;

  if v_content_id is not null then
    perform realtime.send(
      jsonb_build_object('content_id', v_content_id),
      'comment_reactions_updated',
      'creator-content-comments:' || v_content_id::text,
      true
    );
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.broadcast_creator_comment_reaction_change()
  from public, anon, authenticated;
