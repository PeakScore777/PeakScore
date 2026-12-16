-- Prevent authenticated members from downloading attachments belonging to channels
-- they cannot currently read. Bucket is private; the message reference alone is
-- not an authorization grant.

begin;

drop policy if exists community_attachments_read_visible_messages on storage.objects;
create policy community_attachments_read_visible_messages
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'community-attachments'
    and private.is_community_enabled()
    and not private.is_community_kicked()
    and exists (
      select 1
      from public.community_messages message
      join public.community_channels channel on channel.id = message.channel_id
      where message.attachment_path = objects.name
        and channel.is_archived = false
        and private.has_space_permission(channel.space_id, 'view_channels')
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

comment on policy community_attachments_read_visible_messages on storage.objects is
  'Only active members with view_channels and private-channel visibility may download a community attachment referenced by a visible, non-archived message.';

commit;;
