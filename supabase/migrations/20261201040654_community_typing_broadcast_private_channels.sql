-- Authorize short-lived typing Broadcasts only for members who can access
-- the corresponding community channel. Presence remains a separate global
-- online-status channel and is not used for per-keystroke activity.

begin;

drop policy if exists community_chat_typing_broadcast_read on realtime.messages;
create policy community_chat_typing_broadcast_read
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) ~ '^community-messages-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and exists (
      select 1
      from public.community_channels channel
      where channel.id::text = substring((select realtime.topic()) from 20)
        and channel.is_archived = false
    )
  );

drop policy if exists community_chat_typing_broadcast_send on realtime.messages;
create policy community_chat_typing_broadcast_send
  on realtime.messages
  for insert
  to authenticated
  with check (
    extension = 'broadcast'
    and (select realtime.topic()) ~ '^community-messages-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and exists (
      select 1
      from public.community_channels channel
      where channel.id::text = substring((select realtime.topic()) from 20)
        and channel.is_archived = false
        and channel.is_read_only = false
        and private.has_space_permission(channel.space_id, 'send_messages')
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

commit;
;
