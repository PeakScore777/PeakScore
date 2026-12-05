begin;

-- Bot command outputs, security records, and moderation feedback are private.
-- The platform Founder can inspect all bot messages. A member can read only
-- the warning/block notices whose target_user_id matches their own auth.uid().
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
        (bot_key = 'rafael' and left(coalesce(command_key, ''), 8) = 'warning_')
        or (bot_key = 'keruv' and left(coalesce(command_key, ''), 11) = 'protection_')
      )
      and metadata ->> 'target_user_id' = auth.uid()::text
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
  'Founder can read all bot messages. Other members can read only their own RAFAEL warning_* and KÉRUV protection_* messages when they retain channel access. Founder commands and other members moderation notices remain private.';

commit;
