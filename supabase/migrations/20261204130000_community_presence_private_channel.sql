-- PeakScore Sentinel: protect the shared community presence topic.
-- Presence is global online/voice-roster state; it is not a public lobby.
-- Both join/read and track/write require an authenticated, active community member.

begin;

drop policy if exists community_presence_read on realtime.messages;
create policy community_presence_read
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'presence'
    and (select realtime.topic()) = 'community-presence'
    and (select auth.uid()) is not null
    and (select private.is_community_enabled())
    and not (select private.is_community_kicked())
    and (select private.has_community_permission('view_channels'))
  );

drop policy if exists community_presence_send on realtime.messages;
create policy community_presence_send
  on realtime.messages
  for insert
  to authenticated
  with check (
    extension = 'presence'
    and (select realtime.topic()) = 'community-presence'
    and (select auth.uid()) is not null
    and (select private.is_community_enabled())
    and not (select private.is_community_kicked())
    and (select private.has_community_permission('view_channels'))
  );

commit;
