-- Bind every community attachment object to the author of the message that
-- references it. This protects both direct PostgREST inserts and Storage reads.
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
        and objects.name ~ (
          '^' || message.author_id::text
          || '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|webp)$'
        )
        and channel.is_archived = false
        and private.has_space_permission(channel.space_id, 'view_channels')
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

drop policy if exists community_message_attachment_path_owner_guard on public.community_messages;
create policy community_message_attachment_path_owner_guard
  on public.community_messages
  as restrictive
  for insert
  to authenticated
  with check (
    attachment_path is null
    or attachment_path ~ (
      '^' || (select auth.uid())::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|webp)$'
    )
  );

comment on policy community_attachments_read_visible_messages on storage.objects is
  'Only active members with channel visibility may download an attachment whose exact UUID object path is owned by the author of the referencing message.';
comment on policy community_message_attachment_path_owner_guard on public.community_messages is
  'Restrictive guard: a new message may reference only an attachment path under the authenticated author UUID with a server-generated UUID filename and sanitized raster extension.';

commit;;
