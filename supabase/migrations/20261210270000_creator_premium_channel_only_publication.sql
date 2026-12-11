-- Premium content no longer goes through commercial review.
-- Published Premium content is surfaced from the teacher channel only.
-- LearningCatalog remains Free-only; Premium course cards use their blurred
-- channel preview, while source assets stay in the private creator-content bucket.

alter table public.creator_contents
  drop constraint if exists creator_contents_premium_review;

drop policy if exists creator_contents_read_owner_or_free
  on public.creator_contents;

create policy creator_contents_read_owner_or_free
on public.creator_contents
for select
to authenticated
using (
  owner_id = (select auth.uid())
  or (
    publication_status = 'published'
    and visibility in ('public', 'unlisted')
  )
);

-- Release Premium content already waiting for the obsolete commercial review.
update public.creator_contents
set publication_status = 'published',
    commercial_approved = false,
    published_at = coalesce(published_at, pg_catalog.now()),
    updated_at = pg_catalog.now()
where access_type = 'premium'
  and publication_status = 'pending_review'
  and visibility in ('public', 'unlisted');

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

  if v_content.access_type = 'premium'
     and v_content.content_type = 'course'
     and (
       v_content.premium_preview_path is null
       or not exists (
         select 1
         from storage.objects o
         where o.bucket_id = 'creator-public-thumbnails'
           and o.name = v_content.premium_preview_path
       )
     )
  then
    raise exception 'premium_preview_required' using errcode = '22023';
  end if;

  if v_content.access_type = 'premium' and v_content.scheduled_at is not null then
    raise exception 'creator_premium_cannot_be_scheduled' using errcode = '22023';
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
    when v_content.scheduled_at is not null then 'scheduled'
    else 'published'
  end;

  update public.creator_contents
    set creator_name = v_creator_name,
        publication_status = v_status,
        commercial_approved = case
          when v_content.access_type = 'premium' then false
          else commercial_approved
        end,
        published_at = case when v_status = 'published' then pg_catalog.now() else null end,
        updated_at = pg_catalog.now()
  where id = v_content.id;

  return pg_catalog.jsonb_build_object(
    'content_id', v_content.id,
    'publication_status', v_status,
    'access_type', v_content.access_type,
    'visibility', v_content.visibility,
    'scheduled_at', v_content.scheduled_at,
    'premium_preview_path', v_content.premium_preview_path
  );
end;
$$;

revoke all on function private.submit_creator_content(uuid)
  from public, anon, authenticated;
grant execute on function private.submit_creator_content(uuid)
  to authenticated;
