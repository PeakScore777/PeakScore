create index if not exists community_meeting_messages_session_channel_idx
  on public.community_meeting_messages (session_id, channel_id);;
