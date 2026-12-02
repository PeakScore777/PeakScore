-- Prevent authenticated members from deleting other members' messages,
-- comments or reactions through overly broad permissive FOR ALL policies.
-- Keep ordinary self-delete and explicit Founder moderation as separate,
-- action-scoped DELETE policies so permissive-policy OR semantics cannot
-- widen the delete surface.

begin;

-- Remove the legacy broad policies. Their predicates were not Founder-only
-- and they also applied to DELETE because they used FOR ALL.
drop policy if exists community_founder_guard_messages
  on public.community_messages;
drop policy if exists community_space_guard_messages
  on public.community_messages;
drop policy if exists community_founder_guard_comments
  on public.community_message_comments;
drop policy if exists community_space_guard_comments
  on public.community_message_comments;
drop policy if exists community_founder_guard_reactions
  on public.community_reactions;
drop policy if exists community_space_guard_reactions
  on public.community_reactions;

-- Members may delete only their own messages, and only where they currently
-- have permission to view the channel. Private channels still require the
-- private-channel role gate.
drop policy if exists community_messages_delete_own
  on public.community_messages;
create policy community_messages_delete_own
  on public.community_messages
  for delete
  to authenticated
  using (
    author_id = (select auth.uid())
    and exists (
      select 1
      from public.community_channels channel
      where channel.id = community_messages.channel_id
        and not channel.is_archived
        and private.has_space_permission(channel.space_id, 'view_channels')
        and (
          not channel.is_private
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

-- A commenter may delete only their own comment, in a channel they can view.
drop policy if exists community_comments_delete_own
  on public.community_message_comments;
create policy community_comments_delete_own
  on public.community_message_comments
  for delete
  to authenticated
  using (
    author_id = (select auth.uid())
    and exists (
      select 1
      from public.community_messages message
      join public.community_channels channel
        on channel.id = message.channel_id
      where message.id = community_message_comments.message_id
        and not channel.is_archived
        and private.has_space_permission(channel.space_id, 'view_channels')
        and (
          not channel.is_private
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

-- A member may remove only their own reaction, in a channel they can view.
drop policy if exists community_reactions_delete_own
  on public.community_reactions;
create policy community_reactions_delete_own
  on public.community_reactions
  for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.community_messages message
      join public.community_channels channel
        on channel.id = message.channel_id
      where message.id = community_reactions.message_id
        and not channel.is_archived
        and private.has_space_permission(channel.space_id, 'view_channels')
        and (
          not channel.is_private
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

-- Founder retains explicit moderation control over community content, but
-- this authority is now bound to the actual Founder identity.
drop policy if exists community_founder_delete_messages
  on public.community_messages;
create policy community_founder_delete_messages
  on public.community_messages
  for delete
  to authenticated
  using (
    private.is_community_founder()
    and private.is_community_enabled()
  );

drop policy if exists community_founder_delete_comments
  on public.community_message_comments;
create policy community_founder_delete_comments
  on public.community_message_comments
  for delete
  to authenticated
  using (
    private.is_community_founder()
    and private.is_community_enabled()
  );

drop policy if exists community_founder_delete_reactions
  on public.community_reactions;
create policy community_founder_delete_reactions
  on public.community_reactions
  for delete
  to authenticated
  using (
    private.is_community_founder()
    and private.is_community_enabled()
  );

comment on policy community_messages_delete_own on public.community_messages is
  'A member can delete only their own message in a channel they can currently view; Founder moderation is a separate DELETE policy.';
comment on policy community_comments_delete_own on public.community_message_comments is
  'A member can delete only their own comment in a channel they can currently view; Founder moderation is a separate DELETE policy.';
comment on policy community_reactions_delete_own on public.community_reactions is
  'A member can delete only their own reaction in a channel they can currently view; Founder moderation is a separate DELETE policy.';

commit;
