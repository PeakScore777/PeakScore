-- Avoid re-evaluating auth.uid() for every row in Rafael's self-only timeout notice read policy.
-- The authorization predicate is unchanged; only the init-plan shape is optimized.

begin;

drop policy if exists community_bot_messages_read_own_rafael_timeout
  on public.community_bot_messages;

create policy community_bot_messages_read_own_rafael_timeout
  on public.community_bot_messages
  for select
  to authenticated
  using (
    bot_key = 'rafael'
    and command_key = 'automatic_timeout'
    and (metadata ->> 'target_user_id') = (select auth.uid())::text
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

comment on policy community_bot_messages_read_own_rafael_timeout
  on public.community_bot_messages is
  'Only the targeted member can read their Rafael automatic-timeout notice in a currently visible channel; auth.uid is evaluated once per statement.';

commit;
;
