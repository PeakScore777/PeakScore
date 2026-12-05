begin;

-- Prevent self-recursive RLS when a member sends a reply in community_messages.
-- The helper is SECURITY DEFINER and validates parent + channel without
-- re-entering the caller's row policy.
drop policy if exists community_messages_insert_as_self
  on public.community_messages;

create policy community_messages_insert_as_self
  on public.community_messages
  as permissive
  for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and private.can_write_community_channel(channel_id)
    and (
      attachment_path is null
      or exists (
        select 1
        from public.community_channels channel
        where channel.id = community_messages.channel_id
          and private.has_space_permission(channel.space_id, 'attach_files')
      )
    )
    and exists (
      select 1
      from public.community_channels channel
      where channel.id = community_messages.channel_id
        and private.can_access_community_space(channel.space_id)
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
    and (
      reply_to_message_id is null
      or private.can_reply_to_community_message(reply_to_message_id, channel_id)
    )
  );

comment on policy community_messages_insert_as_self
  on public.community_messages is
  'Allows authenticated members to create messages only as themselves, in channels/spaces they can access and write to; validates quoted parent messages through a SECURITY DEFINER helper to avoid recursive RLS.';

commit;
