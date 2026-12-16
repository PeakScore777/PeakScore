-- KÉRUV command output is private to the immutable PeakScore platform owner.
-- Community moderators and ordinary members must never receive bot command
-- output, moderation records, or Founder security notices.
-- Add structured metadata for Discord-like application embeds.

begin;

alter table public.community_bot_messages
  add column if not exists metadata jsonb not null default '{}'::jsonb;

do $constraints$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.community_bot_messages'::regclass
      and conname = 'community_bot_messages_metadata_object'
  ) then
    alter table public.community_bot_messages
      add constraint community_bot_messages_metadata_object
      check (
        jsonb_typeof(metadata) = 'object'
        and pg_column_size(metadata) <= 8192
      );
  end if;
end;
$constraints$;

comment on column public.community_bot_messages.metadata is
  'Structured first-party bot card payload. Readable only by the PeakScore platform admin via RLS.';

drop policy if exists community_bot_messages_read_scoped
  on public.community_bot_messages;
drop policy if exists community_bot_messages_read_platform_admin
  on public.community_bot_messages;

create policy community_bot_messages_read_platform_admin
  on public.community_bot_messages
  for select
  to authenticated
  using (private.is_platform_admin());

commit;
;
