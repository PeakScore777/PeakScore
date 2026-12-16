-- Require an authorized private topic for every Community Postgres Changes channel.
-- These policies only grant SELECT authorization on the private topic; no INSERT
-- policy is created, so clients cannot publish Broadcast or Presence to these topics.
begin;

drop policy if exists community_roster_events_private_topic_read on realtime.messages;
create policy community_roster_events_private_topic_read
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) ~ '^community-roster-events-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_community_enabled()
    and exists (
      select 1
      from public.community_spaces space
      where space.id::text = substring((select realtime.topic()) from length('community-roster-events-') + 1)
        and private.has_space_permission(space.id, 'view_channels')
    )
  );

drop policy if exists community_access_status_events_private_topic_read on realtime.messages;
create policy community_access_status_events_private_topic_read
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and auth.uid() is not null
    and (select realtime.topic()) = 'community-access-status-' || (select auth.uid())::text
  );

drop policy if exists community_space_access_events_private_topic_read on realtime.messages;
create policy community_space_access_events_private_topic_read
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and auth.uid() is not null
    and (select realtime.topic()) ~ (
      '^community-space-access-' || (select auth.uid())::text
      || '-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    )
    and exists (
      select 1
      from public.community_spaces space
      where space.id::text = substring(
        (select realtime.topic())
        from length('community-space-access-' || (select auth.uid())::text || '-') + 1
      )
    )
  );

drop policy if exists community_unread_private_topic_read on realtime.messages;
create policy community_unread_private_topic_read
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) ~ '^community-unread-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_community_enabled()
    and exists (
      select 1
      from public.community_spaces space
      where space.id::text = substring((select realtime.topic()) from length('community-unread-') + 1)
        and private.has_space_permission(space.id, 'view_channels')
    )
  );

drop policy if exists community_meeting_chat_private_topic_read on realtime.messages;
create policy community_meeting_chat_private_topic_read
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) ~ '^peakscore-meeting-chat-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_community_enabled()
    and exists (
      select 1
      from public.community_meeting_sessions meeting
      join public.community_channels channel on channel.id = meeting.channel_id
      where meeting.id::text = substring((select realtime.topic()) from length('peakscore-meeting-chat-') + 1)
        and meeting.ended_at is null
        and channel.is_archived = false
        and not private.is_community_kicked()
        and private.has_space_permission(channel.space_id, 'view_channels')
        and (not channel.is_private or private.can_view_private_community_channel(channel.space_id))
    )
  );

comment on policy community_roster_events_private_topic_read on realtime.messages is
  'Private roster subscription: only active members with view_channels access to the named space may join.';
comment on policy community_access_status_events_private_topic_read on realtime.messages is
  'Private global access event subscription: a member can join only their own revocation topic, including after a kick.';
comment on policy community_space_access_events_private_topic_read on realtime.messages is
  'Private space access event subscription: a member can join only their own event topic to receive membership/restriction revocations.';
comment on policy community_unread_private_topic_read on realtime.messages is
  'Private unread subscription: only active members with view_channels permission for the named space may join.';
comment on policy community_meeting_chat_private_topic_read on realtime.messages is
  'Private meeting chat subscription: only members authorized to view the active meeting channel may join.';

commit;;
