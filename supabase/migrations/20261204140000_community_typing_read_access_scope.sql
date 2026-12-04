-- Close read-only access to typing broadcasts for channels a member cannot view.
-- Existing send authorization is unchanged. Read access requires channel visibility
-- in the correct space and, for private channels, an explicit private-channel grant.
-- Legacy channels with a NULL space_id are treated as part of Global Community.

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
        and private.has_space_permission(
          coalesce(channel.space_id, '00000000-0000-4000-8000-000000000001'::uuid),
          'view_channels'
        )
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(
            coalesce(channel.space_id, '00000000-0000-4000-8000-000000000001'::uuid)
          )
        )
    )
  );

commit;
