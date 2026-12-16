-- Publish only aggregate poll updates to the chat timeline.
-- Individual vote rows intentionally stay out of Realtime so voter identities
-- are never broadcast to other community members.
alter publication supabase_realtime add table public.community_message_polls;
;
