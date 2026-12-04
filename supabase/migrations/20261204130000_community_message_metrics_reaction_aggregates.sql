-- Return aggregate emoji reactions and the signed-in viewer's own selections.
-- SECURITY INVOKER preserves RLS for messages, reactions and comments.
-- The previous RETURNS TABLE signature is dropped before being extended.

begin;

drop function if exists public.get_community_message_metrics(uuid[]);

create function public.get_community_message_metrics(
  p_message_ids uuid[]
)
returns table (
  message_id uuid,
  reaction_count bigint,
  reply_count bigint,
  reaction_counts jsonb,
  viewer_reactions text[],
  comment_count bigint,
  viewer_liked boolean
)
language plpgsql
stable
security invoker
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_message_ids is null or cardinality(p_message_ids) > 60 then
    raise exception 'Invalid message id batch' using errcode = '22023';
  end if;

  return query
  with requested_messages as (
    select distinct requested.id
    from unnest(p_message_ids) as requested(id)
  ),
  visible_messages as (
    select message.id
    from public.community_messages message
    join requested_messages requested on requested.id = message.id
  ),
  reaction_by_type as (
    select reaction.message_id, reaction.reaction, count(*)::bigint as reaction_total
    from public.community_reactions reaction
    join visible_messages visible on visible.id = reaction.message_id
    group by reaction.message_id, reaction.reaction
  ),
  reaction_summary as (
    select
      by_type.message_id,
      sum(by_type.reaction_total)::bigint as reaction_count,
      jsonb_object_agg(by_type.reaction, by_type.reaction_total order by by_type.reaction) as reaction_counts
    from reaction_by_type by_type
    group by by_type.message_id
  ),
  viewer_summary as (
    select
      reaction.message_id,
      array_agg(reaction.reaction order by reaction.reaction)::text[] as viewer_reactions
    from public.community_reactions reaction
    join visible_messages visible on visible.id = reaction.message_id
    where reaction.user_id = auth.uid()
    group by reaction.message_id
  ),
  reply_summary as (
    select reply.reply_to_message_id as message_id, count(*)::bigint as reply_count
    from public.community_messages reply
    join visible_messages visible on visible.id = reply.reply_to_message_id
    where reply.reply_to_message_id is not null
    group by reply.reply_to_message_id
  ),
  comment_summary as (
    select comment.message_id, count(*)::bigint as comment_count
    from public.community_message_comments comment
    join visible_messages visible on visible.id = comment.message_id
    group by comment.message_id
  )
  select
    visible.id as message_id,
    coalesce(reactions.reaction_count, 0)::bigint as reaction_count,
    coalesce(replies.reply_count, 0)::bigint as reply_count,
    coalesce(reactions.reaction_counts, '{}'::jsonb) as reaction_counts,
    coalesce(viewer.viewer_reactions, array[]::text[]) as viewer_reactions,
    coalesce(comments.comment_count, 0)::bigint as comment_count,
    coalesce('👍' = any(viewer.viewer_reactions), false) as viewer_liked
  from visible_messages visible
  left join reaction_summary reactions on reactions.message_id = visible.id
  left join viewer_summary viewer on viewer.message_id = visible.id
  left join reply_summary replies on replies.message_id = visible.id
  left join comment_summary comments on comments.message_id = visible.id
  order by visible.id;
end;
$function$;

revoke all on function public.get_community_message_metrics(uuid[])
  from public, anon, authenticated;
grant execute on function public.get_community_message_metrics(uuid[])
  to authenticated;

comment on function public.get_community_message_metrics(uuid[]) is
  'Returns RLS-filtered emoji reaction aggregates, only the caller''s reactions and reply totals for at most 60 visible messages; never returns other users'' reaction identifiers.';

commit;
