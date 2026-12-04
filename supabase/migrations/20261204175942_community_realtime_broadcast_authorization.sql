-- Re-authorize Community typing broadcasts against the same permissions as channel reads/writes.
-- Realtime caches channel authorization for an open connection; this closes the
-- unauthenticated-by-membership subscription gap for every new subscription.
-- Existing sockets must still be refreshed/closed when a member is restricted.

begin;

drop policy if exists community_chat_typing_broadcast_read on realtime.messages;
create policy community_chat_typing_broadcast_read
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) ~ '^community-messages-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_community_enabled()
    and exists (
      select 1
      from public.community_channels channel
      where channel.id::text = substring((select realtime.topic()) from 20)
        and channel.is_archived = false
        and private.has_space_permission(channel.space_id, 'view_channels')
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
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
    and private.is_community_enabled()
    and exists (
      select 1
      from public.community_channels channel
      where channel.id::text = substring((select realtime.topic()) from 20)
        and channel.is_archived = false
        and channel.is_read_only = false
        and private.has_space_permission(channel.space_id, 'view_channels')
        and private.has_space_permission(channel.space_id, 'send_messages')
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

comment on policy community_chat_typing_broadcast_read on realtime.messages is
  'Only authenticated members with current view_channels permission may receive Community typing broadcasts for that channel.';
comment on policy community_chat_typing_broadcast_send on realtime.messages is
  'Only authenticated members with current view_channels and send_messages permissions may send Community typing broadcasts.';

commit;
