create or replace function private.get_creator_chispas_engagement(p_content_ids uuid[])
returns table (
  content_id uuid,
  like_count bigint,
  dislike_count bigint,
  viewer_reaction text,
  follower_count bigint,
  is_following boolean,
  view_count bigint,
  comment_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  return query
  with requested as materialized (
    select distinct content.id, content.owner_id
    from public.creator_contents content
    where content.id = any(coalesce(p_content_ids, array[]::uuid[]))
      and content.is_short = true
      and content.content_type = 'course'
      and content.publication_status = 'published'
      and content.access_type = 'free'
      and content.visibility = 'public'
  ),
  reaction_stats as (
    select reaction.content_id,
      count(*) filter (where reaction.reaction = 'like')::bigint as like_count,
      count(*) filter (where reaction.reaction = 'dislike')::bigint as dislike_count
    from public.creator_content_reactions reaction
    join requested on requested.id = reaction.content_id
    group by reaction.content_id
  ),
  follow_stats as (
    select follow.creator_id, count(*)::bigint as follower_count
    from public.creator_creator_follows follow
    join (select distinct owner_id from requested) creator on creator.owner_id = follow.creator_id
    group by follow.creator_id
  ),
  view_stats as (
    select view.content_id, count(*)::bigint as view_count
    from public.creator_content_views view
    join requested on requested.id = view.content_id
    group by view.content_id
  ),
  comment_stats as (
    select comment.content_id, count(*)::bigint as comment_count
    from public.creator_content_comments comment
    join requested on requested.id = comment.content_id
    where comment.is_hidden = false
    group by comment.content_id
  )
  select
    requested.id,
    coalesce(reaction_stats.like_count, 0),
    coalesce(reaction_stats.dislike_count, 0),
    (select reaction.reaction
     from public.creator_content_reactions reaction
     where reaction.content_id = requested.id and reaction.user_id = v_user
     limit 1),
    coalesce(follow_stats.follower_count, 0),
    exists (
      select 1 from public.creator_creator_follows follow
      where follow.creator_id = requested.owner_id and follow.follower_id = v_user
    ),
    coalesce(view_stats.view_count, 0),
    coalesce(comment_stats.comment_count, 0)
  from requested
  left join reaction_stats on reaction_stats.content_id = requested.id
  left join follow_stats on follow_stats.creator_id = requested.owner_id
  left join view_stats on view_stats.content_id = requested.id
  left join comment_stats on comment_stats.content_id = requested.id;
end;
$function$;

revoke all on function private.get_creator_chispas_engagement(uuid[]) from public, anon, authenticated;
grant execute on function private.get_creator_chispas_engagement(uuid[]) to authenticated;

create or replace function public.get_creator_chispas_engagement(p_content_ids uuid[])
returns table (
  content_id uuid,
  like_count bigint,
  dislike_count bigint,
  viewer_reaction text,
  follower_count bigint,
  is_following boolean,
  view_count bigint,
  comment_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select * from private.get_creator_chispas_engagement(p_content_ids);
$function$;

revoke all on function public.get_creator_chispas_engagement(uuid[]) from public, anon;
grant execute on function public.get_creator_chispas_engagement(uuid[]) to authenticated;

comment on function public.get_creator_chispas_engagement(uuid[]) is
  'Returns aggregated engagement for supplied public Chispas IDs, scoped to published free public vertical videos and the authenticated viewer.';
