-- Creator Studio visibility, separate free/premium access, and scheduled release.
-- Existing published content stays public; existing drafts remain private.

alter table public.creator_contents
  add column if not exists visibility text not null default 'public';

update public.creator_contents
set visibility = 'private'
where publication_status = 'draft';

alter table public.creator_contents
  add column if not exists scheduled_at timestamptz;

alter table public.creator_contents
  drop constraint if exists creator_contents_visibility_check;
alter table public.creator_contents
  add constraint creator_contents_visibility_check
  check (visibility in ('private', 'unlisted', 'public'));

alter table public.creator_contents
  drop constraint if exists creator_contents_publication_status_check;
alter table public.creator_contents
  add constraint creator_contents_publication_status_check
  check (publication_status in ('draft', 'private', 'scheduled', 'published', 'pending_review', 'rejected'));

alter table public.creator_contents
  drop constraint if exists creator_contents_schedule_options_check;
alter table public.creator_contents
  add constraint creator_contents_schedule_options_check
  check (
    scheduled_at is null
    or (visibility in ('public', 'unlisted') and access_type = 'free')
  );

create index if not exists creator_contents_scheduled_due_idx
  on public.creator_contents (scheduled_at asc)
  where publication_status = 'scheduled';

create index if not exists creator_contents_public_visibility_idx
  on public.creator_contents (subject, published_at desc)
  where publication_status = 'published'
    and access_type = 'free'
    and visibility = 'public';

grant insert (visibility, scheduled_at) on public.creator_contents to authenticated;
grant update (visibility, scheduled_at) on public.creator_contents to authenticated;

-- Private content is visible only to its owner. Unlisted content can be opened
-- by an authenticated student who has its direct link, but is omitted from the
-- public Explorer query. Public content is eligible for the Explorer.
drop policy if exists creator_contents_read_owner_or_free on public.creator_contents;
create policy creator_contents_read_owner_or_free
on public.creator_contents for select to authenticated
using (
  owner_id = (select auth.uid())
  or (
    publication_status = 'published'
    and access_type = 'free'
    and visibility in ('public', 'unlisted')
  )
);

drop policy if exists creator_assets_read_owner_or_free on public.creator_content_assets;
create policy creator_assets_read_owner_or_free
on public.creator_content_assets for select to authenticated
using (
  owner_id = (select auth.uid())
  or exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_assets.content_id
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility in ('public', 'unlisted')
  )
);

drop policy if exists creator_chapters_read_owner_or_free on public.creator_content_chapters;
create policy creator_chapters_read_owner_or_free
on public.creator_content_chapters for select to authenticated
using (
  owner_id = (select auth.uid())
  or exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_chapters.content_id
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility in ('public', 'unlisted')
  )
);

drop policy if exists creator_content_read_owner_or_free on storage.objects;
create policy creator_content_read_owner_or_free
on storage.objects for select to authenticated
using (
  bucket_id = 'creator-content'
  and exists (
    select 1
    from public.creator_content_assets a
    join public.creator_contents c on c.id = a.content_id
    where a.object_path = name
      and (
        a.owner_id = (select auth.uid())
        or (
          c.publication_status = 'published'
          and c.access_type = 'free'
          and c.visibility in ('public', 'unlisted')
        )
      )
  )
);

-- Reapply the submission function with visibility and scheduled publication.
create or replace function private.submit_creator_content(p_content_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_content public.creator_contents%rowtype;
  v_creator_name text;
  v_status text;
  v_expected_asset_type text;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select *
    into v_content
  from public.creator_contents c
  where c.id = p_content_id
    and c.owner_id = v_user
  for update;

  if not found or v_content.publication_status <> 'draft' then
    raise exception 'creator_content_not_draft' using errcode = 'P0002';
  end if;

  v_expected_asset_type := case
    when v_content.content_type = 'course' then 'course_video'
    else 'material_file'
  end;

  if not exists (
    select 1 from public.creator_content_assets a
    where a.content_id = v_content.id
      and a.owner_id = v_user
      and a.asset_type = v_expected_asset_type
      and a.upload_status = 'uploaded'
  ) then
    raise exception 'creator_content_file_not_uploaded' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.creator_content_assets a
    where a.content_id = v_content.id
      and a.owner_id = v_user
      and a.upload_status <> 'uploaded'
  ) then
    raise exception 'creator_content_has_incomplete_uploads' using errcode = '22023';
  end if;

  if v_content.content_type = 'course' and not exists (
    select 1
    from public.creator_content_chapters ch
    join public.creator_content_assets a on a.id = ch.asset_id
    where ch.content_id = v_content.id
      and ch.owner_id = v_user
      and a.upload_status = 'uploaded'
      and a.asset_type = 'course_video'
  ) then
    raise exception 'creator_course_requires_uploaded_chapter' using errcode = '22023';
  end if;

  if v_content.scheduled_at is not null and v_content.scheduled_at <= pg_catalog.now() then
    raise exception 'creator_schedule_must_be_in_future' using errcode = '22023';
  end if;

  if v_content.access_type = 'premium' and v_content.scheduled_at is not null then
    raise exception 'creator_premium_requires_review_before_scheduling' using errcode = '22023';
  end if;

  if v_content.visibility = 'private' and v_content.scheduled_at is not null then
    raise exception 'creator_private_content_cannot_be_scheduled' using errcode = '22023';
  end if;

  select coalesce(nullif(pg_catalog.btrim(p.full_name), ''), 'Profesor PeakScore')
    into v_creator_name
  from public.profiles p
  where p.id = v_user;

  v_creator_name := coalesce(v_creator_name, 'Profesor PeakScore');

  v_status := case
    when v_content.visibility = 'private' then 'private'
    when v_content.access_type = 'premium' then 'pending_review'
    when v_content.scheduled_at is not null then 'scheduled'
    else 'published'
  end;

  update public.creator_contents
    set creator_name = v_creator_name,
        publication_status = v_status,
        published_at = case when v_status = 'published' then pg_catalog.now() else null end,
        updated_at = pg_catalog.now()
  where id = v_content.id;

  return pg_catalog.jsonb_build_object(
    'content_id', v_content.id,
    'publication_status', v_status,
    'access_type', v_content.access_type,
    'visibility', v_content.visibility,
    'scheduled_at', v_content.scheduled_at
  );
end;
$$;

-- Vercel Cron invokes this service-role-only function every 15 minutes.
-- It publishes only free content, which has already passed file and metadata
-- validation; Premium still waits for commercial review.
create or replace function public.publish_due_creator_contents()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_published_count integer := 0;
begin
  with due as (
    select c.id
    from public.creator_contents c
    where c.publication_status = 'scheduled'
      and c.access_type = 'free'
      and c.visibility in ('public', 'unlisted')
      and c.scheduled_at <= pg_catalog.now()
    order by c.scheduled_at asc
    limit 50
    for update skip locked
  )
  update public.creator_contents c
    set publication_status = 'published',
        published_at = pg_catalog.now(),
        scheduled_at = null,
        updated_at = pg_catalog.now()
  from due
  where c.id = due.id;

  get diagnostics v_published_count = row_count;
  return v_published_count;
end;
$$;

revoke all on function public.publish_due_creator_contents() from public, anon, authenticated;
grant execute on function public.publish_due_creator_contents() to service_role;

comment on column public.creator_contents.visibility is
  'PeakScore visibility: private (owner only), unlisted (direct authenticated link), or public (Explorer).';
comment on column public.creator_contents.scheduled_at is
  'Scheduled publish time in UTC. The Creator scheduler publishes due free content on the next 15-minute cron tick.';
;
