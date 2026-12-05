begin;

-- Founder can inspect every bot record. Other members receive only their own
-- Rafael conduct warnings and KÉRUV protection notices. Preserve MIGUEL's
-- existing target/admin/moderator security-alert visibility unchanged.
drop policy if exists community_bot_messages_read_guardian_scoped
  on public.community_bot_messages;

create policy community_bot_messages_read_guardian_scoped
  on public.community_bot_messages
  for select
  to authenticated
  using (
    private.is_platform_admin()

    or (
      bot_key = 'rafael'
      and left(coalesce(command_key, ''), 8) = 'warning_'
      and metadata ->> 'target_user_id' = (select auth.uid())::text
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

    or (
      bot_key = 'keruv'
      and left(coalesce(command_key, ''), 11) = 'protection_'
      and metadata ->> 'target_user_id' = (select auth.uid())::text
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

    or (
      bot_key = 'miguel'
      and command_key = any(array[
        'raid_protection',
        'admin_change_burst',
        'admin_change_burst_updated',
        'urgent_containment'
      ]::text[])
      and private.is_community_enabled()
      and not private.is_community_kicked()
      and exists (
        select 1
        from public.community_channels channel
        where channel.id = community_bot_messages.channel_id
          and not channel.is_archived
          and not channel.is_private
          and (
            channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
            or channel.space_id is null
          )
      )
      and (
        metadata ->> 'target_user_id' = (select auth.uid())::text
        or exists (
          select 1
          from public.community_member_roles member_role
          where member_role.user_id = (select auth.uid())
            and member_role.role_key = any(array['administrador', 'moderador']::text[])
        )
      )
    )
  );

comment on policy community_bot_messages_read_guardian_scoped
  on public.community_bot_messages is
  'Founder can read all bot messages. Members can read only their own RAFAEL warning_* and KÉRUV protection_* notices. MIGUEL security alerts retain their existing target/admin/moderator visibility.';

commit;
