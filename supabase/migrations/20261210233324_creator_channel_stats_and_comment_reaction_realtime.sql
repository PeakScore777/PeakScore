-- Safe public channel statistics, private Realtime access, channel video count updates,
-- and comment reaction broadcasts.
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

create or replace function public.get_public_creator_channel_stats(p_creator_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  select private.get_public_creator_channel_stats(p_creator_id);
$function$;

revoke all on function public.get_public_creator_channel_stats(uuid)
  from public, anon;
grant execute on function public.get_public_creator_channel_stats(uuid)
  to authenticated;

drop policy if exists creator_channel_realtime_read on realtime.messages;
create policy creator_channel_realtime_read
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and topic = (select realtime.topic())
  and (
    (topic like 'creator-content:%' and exists (
      select 1 from public.creator_contents c
      where c.id::text = split_part(topic, ':', 2)
        and c.publication_status = 'published'
        and c.visibility in ('public', 'unlisted')
    ))
    or
    (topic like 'creator-content-comments:%' and exists (
      select 1 from public.creator_contents c
      where c.id::text = split_part(topic, ':', 2)
        and c.publication_status = 'published'
        and c.visibility in ('public', 'unlisted')
    ))
    or
    (topic like 'creator-channel:%' and (
      auth.uid()::text = split_part(topic, ':', 2)
      or exists (
        select 1 from public.creator_contents c
        where c.owner_id::text = split_part(topic, ':', 2)
          and c.publication_status = 'published'
          and c.visibility in ('public', 'unlisted')
      )
    ))
    or
    (topic like 'creator-channel-videos:%' and exists (
      select 1 from public.creator_contents c
      where c.owner_id::text = split_part(topic, ':', 2)
        and c.publication_status = 'published'
        and c.visibility in ('public', 'unlisted')
    ))
  )
);

create or replace function private.broadcast_creator_channel_content_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_old_owner uuid;
  v_new_owner uuid;
begin
  if tg_op <> 'INSERT' then v_old_owner := old.owner_id; end if;
  if tg_op <> 'DELETE' then v_new_owner := new.owner_id; end if;

  if v_old_owner is not null then
    perform realtime.send(
      jsonb_build_object('creator_id', v_old_owner),
      'channel_stats_updated',
      'creator-channel:' || v_old_owner::text,
      true
    );
  end if;

  if v_new_owner is not null and v_new_owner is distinct from v_old_owner then
    perform realtime.send(
      jsonb_build_object('creator_id', v_new_owner),
      'channel_stats_updated',
      'creator-channel:' || v_new_owner::text,
      true
    );
  elsif v_new_owner is not null and tg_op = 'INSERT' then
    perform realtime.send(
      jsonb_build_object('creator_id', v_new_owner),
      'channel_stats_updated',
      'creator-channel:' || v_new_owner::text,
      true
    );
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.broadcast_creator_channel_content_stats()
  from public, anon, authenticated;

drop trigger if exists creator_contents_stats_broadcast_insert_delete
  on public.creator_contents;
create trigger creator_contents_stats_broadcast_insert_delete
after insert or delete on public.creator_contents
for each row execute function private.broadcast_creator_channel_content_stats();

drop trigger if exists creator_contents_stats_broadcast_update
  on public.creator_contents;
create trigger creator_contents_stats_broadcast_update
after update of owner_id, content_type, publication_status on public.creator_contents
for each row execute function private.broadcast_creator_channel_content_stats();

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
      'comments_updated',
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

drop trigger if exists creator_content_comment_reactions_broadcast
  on public.creator_content_comment_reactions;
create trigger creator_content_comment_reactions_broadcast
after insert or update or delete on public.creator_content_comment_reactions
for each row execute function private.broadcast_creator_comment_reaction_change();
