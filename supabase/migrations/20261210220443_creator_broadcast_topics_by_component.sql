
drop policy if exists creator_channel_realtime_read on realtime.messages;
create policy creator_channel_realtime_read
on realtime.messages
for select to authenticated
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
    (topic like 'creator-channel:%' and exists (
      select 1 from public.creator_contents c
      where c.owner_id::text = split_part(topic, ':', 2)
        and c.publication_status = 'published'
        and c.visibility in ('public', 'unlisted')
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

create or replace function private.broadcast_creator_content_change()
returns trigger language plpgsql security definer set search_path = ''
as $function$
declare
  v_content_id uuid;
  v_creator_id uuid;
  v_view_count bigint;
begin
  if tg_table_name = 'creator_creator_follows' then
    v_creator_id := case when tg_op = 'DELETE' then old.creator_id else new.creator_id end;
    perform realtime.send(jsonb_build_object('creator_id', v_creator_id), 'followers_updated', 'creator-channel:' || v_creator_id::text, true);
    perform realtime.send(jsonb_build_object('creator_id', v_creator_id), 'channel_stats_updated', 'creator-channel:' || v_creator_id::text, true);
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  v_content_id := case when tg_op = 'DELETE' then old.content_id else new.content_id end;
  select c.owner_id into v_creator_id from public.creator_contents c where c.id = v_content_id;

  if tg_table_name = 'creator_content_reactions' then
    perform realtime.send(jsonb_build_object('content_id', v_content_id), 'engagement_updated', 'creator-content:' || v_content_id::text, true);
    if v_creator_id is not null then
      perform realtime.send(jsonb_build_object('creator_id', v_creator_id), 'channel_stats_updated', 'creator-channel:' || v_creator_id::text, true);
    end if;
  elsif tg_table_name = 'creator_content_views' then
    select count(*)::bigint into v_view_count from public.creator_content_views v where v.content_id = v_content_id;
    perform realtime.send(jsonb_build_object('content_id', v_content_id, 'view_count', v_view_count), 'view_count_updated', 'creator-content:' || v_content_id::text, true);
    if v_creator_id is not null then
      perform realtime.send(jsonb_build_object('content_id', v_content_id, 'view_count', v_view_count), 'channel_content_view_updated', 'creator-channel-videos:' || v_creator_id::text, true);
      perform realtime.send(jsonb_build_object('creator_id', v_creator_id), 'channel_stats_updated', 'creator-channel:' || v_creator_id::text, true);
    end if;
  elsif tg_table_name = 'creator_content_comments' then
    perform realtime.send(jsonb_build_object('content_id', v_content_id), 'comments_updated', 'creator-content-comments:' || v_content_id::text, true);
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.broadcast_creator_content_change() from public, anon, authenticated;
