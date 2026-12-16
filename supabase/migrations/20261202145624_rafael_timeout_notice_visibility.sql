begin;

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
        (bot_key = 'rafael' and coalesce(command_key, '') <> 'automatic_timeout')
        or (
          bot_key = 'keruv'
          and left(coalesce(command_key, ''), 11) = 'protection_'
          and command_key <> 'automatic_timeout'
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

drop policy if exists community_bot_messages_read_own_keruv_timeout
  on public.community_bot_messages;
drop policy if exists community_bot_messages_read_own_rafael_timeout
  on public.community_bot_messages;
create policy community_bot_messages_read_own_rafael_timeout
  on public.community_bot_messages
  for select
  to authenticated
  using (
    bot_key = 'rafael'
    and command_key = 'automatic_timeout'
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
  );

comment on policy community_bot_messages_read_guardian_scoped
  on public.community_bot_messages is
  'Allows members to read channel-scoped Rafael notices and KÉRUV protection notices. Automatic timeout notices are excluded and readable only by their target and the platform admin.';
comment on policy community_bot_messages_read_own_rafael_timeout
  on public.community_bot_messages is
  'Lets only the sanctioned member read their own RAFAEL automatic timeout notice; moderation logs stay private.';

commit;
;
