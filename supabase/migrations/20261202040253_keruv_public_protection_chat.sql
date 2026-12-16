begin;

-- Let members with access to a channel see public KÉRUV protection notices
-- in the same chat timeline as RAFAEL. Private moderation actions remain private.
drop policy if exists community_bot_messages_read_guardian_scoped
  on public.community_bot_messages;

create policy community_bot_messages_read_guardian_scoped
  on public.community_bot_messages
  for select
  to authenticated
  using (
    private.is_platform_admin()
    or (
      (
        bot_key = 'rafael'
        or (
          bot_key = 'keruv'
          and left(coalesce(command_key, ''), 11) = 'protection_'
        )
      )
      and private.is_community_enabled()
      and not private.is_community_kicked()
      and exists (
        select 1
        from public.community_channels channel
        where channel.id = community_bot_messages.channel_id
          and not channel.is_archived
          and private.has_space_permission(channel.space_id, 'view_channels')
          and (
            not channel.is_private
            or private.can_view_private_community_channel(channel.space_id)
          )
      )
    )
  );

comment on policy community_bot_messages_read_guardian_scoped
  on public.community_bot_messages is
  'Members with channel access can read Rafael warnings and public KÉRUV protection notices; private moderation records remain restricted.';

commit;
;
