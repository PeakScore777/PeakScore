-- Dedicated title field for Gamecode-style community meme publications.
-- Existing chat messages and posts remain valid with a NULL title.

alter table public.community_messages
  add column if not exists title text;

do $migration$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.community_messages'::regclass
      and conname = 'community_messages_title_length'
  ) then
    alter table public.community_messages
      add constraint community_messages_title_length
      check (
        title is null
        or char_length(btrim(title)) between 1 and 120
      );
  end if;
end;
$migration$;

comment on column public.community_messages.title is
  'Optional 1-120 character heading for publication-style posts in the #memes channel. NULL for ordinary chat messages and replies.';;
