begin;

comment on table public.community_bot_messages is
  'First-party system guardian messages. KÉRUV administrative commands remain Founder-private; RAFAEL conduct warnings are readable only by members authorized for the corresponding channel under RLS.';

comment on column public.community_bot_messages.metadata is
  'Structured first-party guardian card payload. Visibility follows bot_key-specific row-level security: Founder-private for KÉRUV and channel-scoped for RAFAEL.';

commit;
;
