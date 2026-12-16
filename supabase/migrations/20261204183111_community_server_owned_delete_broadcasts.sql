-- Server-owned deletion broadcasts. Clients may publish only their own typing state;
-- they cannot forge message_deleted events or impersonate another member.
begin;

drop policy if exists community_chat_typing_broadcast_send on realtime.messages;
create policy community_chat_typing_broadcast_send
  on realtime.messages
  for insert
  to authenticated
  with check (
    extension = 'broadcast'
    and event = 'typing'
    and jsonb_typeof(payload) = 'object'
    and payload ->> 'user_id' = (select auth.uid())::text
    and jsonb_typeof(payload -> 'typing') = 'boolean'
    and (payload - 'user_id' - 'typing') = '{}'::jsonb
    and (select realtime.topic()) ~ '^community-messages-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_community_enabled()
    and exists (
      select 1
      from public.community_channels channel
      where channel.id::text = substring((select realtime.topic()) from 20)
        and channel.is_archived = false
        and channel.is_read_only = false
        and private.has_space_permission(channel.space_id, 'view_channels')
        and private.has_space_permission(channel.space_id, 'send_messages')
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

comment on policy community_chat_typing_broadcast_send on realtime.messages is
  'Only the authenticated sender may publish a strict typing payload to a channel they can currently view and write.';

-- The Realtime send RPC is public by default in this project. Restrict it to the
-- database owner so browser users cannot forge server-owned deletion broadcasts.
revoke execute on function realtime.send(jsonb, text, text, boolean) from public, anon, authenticated;
grant execute on function realtime.send(jsonb, text, text, boolean) to postgres;

create or replace function private.broadcast_community_message_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform realtime.send(
    jsonb_build_object(
      'message_id', old.id::text,
      'channel_id', old.channel_id::text
    ),
    'message_deleted',
    'community-messages-' || old.channel_id::text,
    true
  );
  return old;
end;
$function$;

revoke all on function private.broadcast_community_message_deleted() from public, anon, authenticated;
drop trigger if exists community_messages_private_delete_broadcast on public.community_messages;
create trigger community_messages_private_delete_broadcast
  after delete on public.community_messages
  for each row execute function private.broadcast_community_message_deleted();

create or replace function private.broadcast_community_meeting_message_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform realtime.send(
    jsonb_build_object(
      'message_id', old.id::text,
      'session_id', old.session_id::text
    ),
    'message_deleted',
    'peakscore-meeting-chat-' || old.session_id::text,
    true
  );
  return old;
end;
$function$;

revoke all on function private.broadcast_community_meeting_message_deleted() from public, anon, authenticated;
drop trigger if exists community_meeting_messages_private_delete_broadcast on public.community_meeting_messages;
create trigger community_meeting_messages_private_delete_broadcast
  after delete on public.community_meeting_messages
  for each row execute function private.broadcast_community_meeting_message_deleted();

comment on function private.broadcast_community_message_deleted() is
  'Sends message deletion events only to the private topic for the deleted message channel.';
comment on function private.broadcast_community_meeting_message_deleted() is
  'Sends meeting chat deletion events only to the private topic for the deleted message session.';

commit;;
