-- Public profiles may expose a blurred Premium course thumbnail and safe metadata,
-- but must never expose the original thumbnail, video, chapters, or playback URLs.

alter table public.creator_contents
  add column if not exists premium_preview_path text;

alter table public.creator_contents
  drop constraint if exists creator_contents_premium_review;

alter table public.creator_contents
  add constraint creator_contents_premium_review
  check (
    publication_status <> 'published'
    or access_type = 'free'
    or content_type = 'course'
    or commercial_approved = true
  );

drop policy if exists creator_contents_read_owner_or_free on public.creator_contents;
create policy creator_contents_read_owner_or_free
on public.creator_contents for select to authenticated
using (
  owner_id = (select auth.uid())
  or (
    publication_status = 'published'
    and visibility in ('public', 'unlisted')
    and (
      access_type = 'free'
      or (content_type = 'course' and access_type = 'premium')
    )
  )
);

-- Only the owner can upload a blurred raster preview into the public thumbnail
-- bucket. The source image and course video remain in private creator-content.
drop policy if exists creator_premium_preview_upload_owner on storage.objects;
create policy creator_premium_preview_upload_owner
on storage.objects for insert to authenticated
with check (
  bucket_id = 'creator-public-thumbnails'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (storage.foldername(name))[3] = 'premium-preview'
  and exists (
    select 1
    from public.creator_contents c
    where c.id::text = (storage.foldername(name))[2]
      and c.owner_id = (select auth.uid())
      and c.content_type = 'course'
  )
);

create or replace function private.set_creator_premium_preview_path(
  p_content_id uuid,
  p_preview_path text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_content public.creator_contents%rowtype;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select *
    into v_content
  from public.creator_contents c
  where c.id = p_content_id
    and c.owner_id = v_user
    and c.content_type = 'course'
  for update;

  if not found then
    raise exception 'creator_content_not_owned' using errcode = '42501';
  end if;

  if p_preview_path is not null then
    if p_preview_path !~ ('^' || v_user::text || '/' || p_content_id::text || '/premium-preview/[A-Za-z0-9-]+\.webp$') then
      raise exception 'invalid_premium_preview_path' using errcode = '22023';
    end if;

    if not exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'creator-public-thumbnails'
        and o.name = p_preview_path
    ) then
      raise exception 'premium_preview_file_not_uploaded' using errcode = '22023';
    end if;
  end if;

  update public.creator_contents
    set premium_preview_path = p_preview_path,
        updated_at = pg_catalog.now()
  where id = p_content_id
    and owner_id = v_user;

  return pg_catalog.jsonb_build_object(
    'content_id', p_content_id,
    'premium_preview_path', p_preview_path
  );
end;
$$;

revoke all on function private.set_creator_premium_preview_path(uuid, text)
  from public, anon, authenticated;
grant execute on function private.set_creator_premium_preview_path(uuid, text)
  to authenticated;

create or replace function public.set_creator_premium_preview_path(
  p_content_id uuid,
  p_preview_path text
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.set_creator_premium_preview_path(p_content_id, p_preview_path);
$$;

revoke all on function public.set_creator_premium_preview_path(uuid, text)
  from public, anon;
grant execute on function public.set_creator_premium_preview_path(uuid, text)
  to authenticated;

create or replace function private.update_creator_publication_details(
  p_content_id uuid,
  p_title text,
  p_description text,
  p_visibility text,
  p_access_type text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_content public.creator_contents%rowtype;
  v_next_status text;
  v_next_visibility text := p_visibility;
  v_next_published_at timestamptz;
  v_next_scheduled_at timestamptz;
  v_next_commercial_approved boolean;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if p_access_type is null or p_access_type not in ('free', 'premium') then
    raise exception 'invalid_creator_access_type' using errcode = '22023';
  end if;

  if p_visibility is null or p_visibility not in ('private', 'unlisted', 'public') then
    raise exception 'invalid_creator_visibility' using errcode = '22023';
  end if;

  if p_title is null or char_length(pg_catalog.btrim(p_title)) not between 3 and 100 then
    raise exception 'invalid_creator_title' using errcode = '22023';
  end if;

  if p_description is null or char_length(pg_catalog.btrim(p_description)) not between 3 and 5000 then
    raise exception 'invalid_creator_description' using errcode = '22023';
  end if;

  select *
    into v_content
  from public.creator_contents c
  where c.id = p_content_id
    and c.owner_id = v_user
  for update;

  if not found then
    raise exception 'creator_content_not_owned' using errcode = '42501';
  end if;

  if v_content.publication_status in ('pending_review', 'private')
     and p_visibility is distinct from v_content.visibility then
    raise exception 'creator_visibility_locked' using errcode = '22023';
  end if;

  v_next_status := v_content.publication_status;
  v_next_published_at := v_content.published_at;
  v_next_scheduled_at := v_content.scheduled_at;
  v_next_commercial_approved := v_content.commercial_approved;

  if p_access_type is distinct from v_content.access_type then
    if p_access_type = 'premium' then
      v_next_commercial_approved := false;
      v_next_scheduled_at := null;

      if v_content.content_type = 'course' then
        if p_visibility = 'private' then
          if v_content.publication_status in ('published', 'scheduled', 'pending_review') then
            v_next_status := 'private';
          end if;
          v_next_visibility := 'private';
          v_next_published_at := null;
        else
          if v_content.premium_preview_path is null or not exists (
            select 1
            from storage.objects o
            where o.bucket_id = 'creator-public-thumbnails'
              and o.name = v_content.premium_preview_path
          ) then
            raise exception 'premium_preview_required' using errcode = '22023';
          end if;

          if v_content.publication_status in ('published', 'scheduled', 'pending_review') then
            v_next_status := 'published';
            v_next_visibility := 'public';
            v_next_published_at := coalesce(v_content.published_at, pg_catalog.now());
          end if;
        end if;
      else
        if p_visibility = 'private' then
          if v_content.publication_status in ('published', 'scheduled') then
            v_next_status := 'private';
          end if;
          v_next_visibility := 'private';
          v_next_published_at := null;
        elsif v_content.publication_status in ('published', 'scheduled', 'pending_review') then
          v_next_status := 'pending_review';
          v_next_visibility := 'public';
          v_next_published_at := null;
        end if;
      end if;
    else
      v_next_commercial_approved := false;
      if v_content.publication_status = 'pending_review' then
        if v_next_visibility in ('public', 'unlisted') then
          v_next_status := 'published';
          v_next_published_at := pg_catalog.now();
        else
          v_next_status := 'private';
          v_next_published_at := null;
        end if;
        v_next_scheduled_at := null;
      end if;
    end if;
  elsif p_access_type = 'premium'
    and v_content.content_type = 'course'
    and p_visibility in ('public', 'unlisted')
    and v_content.publication_status in ('pending_review', 'published')
  then
    if v_content.premium_preview_path is null or not exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'creator-public-thumbnails'
        and o.name = v_content.premium_preview_path
    ) then
      raise exception 'premium_preview_required' using errcode = '22023';
    end if;
    v_next_status := 'published';
    v_next_published_at := coalesce(v_content.published_at, pg_catalog.now());
    v_next_commercial_approved := false;
  end if;

  update public.creator_contents
    set title = pg_catalog.btrim(p_title),
        description = pg_catalog.btrim(p_description),
        visibility = v_next_visibility,
        access_type = p_access_type,
        price_band = case when p_access_type = 'free' then null else price_band end,
        premium_preview_path = case when p_access_type = 'free' then null else premium_preview_path end,
        publication_status = v_next_status,
        commercial_approved = v_next_commercial_approved,
        published_at = v_next_published_at,
        scheduled_at = v_next_scheduled_at,
        updated_at = pg_catalog.now()
  where id = v_content.id
    and owner_id = v_user;

  return pg_catalog.jsonb_build_object(
    'content_id', v_content.id,
    'access_type', p_access_type,
    'visibility', v_next_visibility,
    'publication_status', v_next_status,
    'published_at', v_next_published_at,
    'scheduled_at', v_next_scheduled_at,
    'premium_preview_path', case when p_access_type = 'free' then null else v_content.premium_preview_path end
  );
end;
$$;

revoke all on function private.update_creator_publication_details(uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function private.update_creator_publication_details(uuid, text, text, text, text)
  to authenticated;

create or replace function public.update_creator_publication_details(
  p_content_id uuid,
  p_title text,
  p_description text,
  p_visibility text,
  p_access_type text
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.update_creator_publication_details(
    p_content_id,
    p_title,
    p_description,
    p_visibility,
    p_access_type
  );
$$;

revoke all on function public.update_creator_publication_details(uuid, text, text, text, text)
  from public, anon;
grant execute on function public.update_creator_publication_details(uuid, text, text, text, text)
  to authenticated;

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
    when v_content.content_type = 'course' and v_content.access_type = 'premium' then 'published'
    when v_content.access_type = 'premium' then 'pending_review'
    when v_content.scheduled_at is not null then 'scheduled'
    else 'published'
  end;

  update public.creator_contents
    set creator_name = v_creator_name,
        publication_status = v_status,
        commercial_approved = case
          when v_content.content_type = 'course' and v_content.access_type = 'premium' then false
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

revoke all on function private.submit_creator_content(uuid) from public, anon, authenticated;
grant execute on function private.submit_creator_content(uuid) to authenticated;

create or replace function public.submit_creator_content(p_content_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.submit_creator_content(p_content_id);
$$;

revoke all on function public.submit_creator_content(uuid) from public, anon;
grant execute on function public.submit_creator_content(uuid) to authenticated;

comment on column public.creator_contents.premium_preview_path is
  'Publicly readable blurred derivative for Premium course discovery only; never the source thumbnail or video.';
