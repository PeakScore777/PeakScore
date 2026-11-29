-- Store a small static JPEG preview next to each poster video.
-- The thumbnail is generated once by the browser on upload or on-demand for legacy items.
alter table public.community_poster_collection
  add column if not exists thumbnail_path text;

do $migration$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.community_poster_collection'::regclass
      and conname = 'community_poster_collection_thumbnail_path_format'
  ) then
    alter table public.community_poster_collection
      add constraint community_poster_collection_thumbnail_path_format
      check (
        thumbnail_path is null
        or thumbnail_path ~* '^[0-9a-f-]{36}\.jpg$'
      );
  end if;
end;
$migration$;

comment on column public.community_poster_collection.thumbnail_path is
  'Cached static JPEG preview used in the poster collection so grid scrolling never decodes the source video.';
