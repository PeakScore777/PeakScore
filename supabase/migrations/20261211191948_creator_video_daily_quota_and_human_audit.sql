-- Creator video policy:
-- - Up to two Chispas per creator per Bogotá calendar day.
-- - Up to two regular course videos per creator per day, shared by Free and Premium.
-- - Successful submissions publish immediately; a separate human-rights audit is queued after publication.
-- - Quota rows are retained even if content is later deleted, preventing delete-and-reupload bypasses.

create table if not exists private.creator_video_daily_quota (
  owner_id uuid not null references auth.users(id) on delete cascade,
  quota_date date not null,
  quota_scope text not null check (quota_scope in ('chispas', 'course_video')),
  content_id uuid not null,
  reserved_at timestamptz not null default pg_catalog.now(),
  primary key (owner_id, quota_date, quota_scope, content_id),
  unique (content_id)
);

create index if not exists creator_video_daily_quota_count_idx
  on private.creator_video_daily_quota (owner_id, quota_date, quota_scope);

revoke all on table private.creator_video_daily_quota from public, anon, authenticated, service_role;

create table if not exists public.creator_video_human_audits (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null unique references public.creator_contents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  video_kind text not null check (video_kind in ('chispas', 'course_video')),
  access_type text not null check (access_type in ('free', 'premium')),
  visibility text not null check (visibility in ('private', 'unlisted', 'public')),
  status text not null default 'pending' check (status in ('pending', 'cleared', 'taken_down')),
  submitted_at timestamptz not null default pg_catalog.now(),
  reviewed_at timestamptz,
  reviewer_id uuid references auth.users(id) on delete set null,
  reviewer_note text,
  constraint creator_video_human_audit_note_length
    check (reviewer_note is null or char_length(reviewer_note) <= 1000)
);

create index if not exists creator_video_human_audits_pending_idx
  on public.creator_video_human_audits (submitted_at asc)
  where status = 'pending';

create index if not exists creator_video_human_audits_owner_idx
  on public.creator_video_human_audits (owner_id, submitted_at desc);

alter table public.creator_video_human_audits enable row level security;
revoke all on table public.creator_video_human_audits from public, anon, authenticated;
grant select, insert, update on table public.creator_video_human_audits to service_role;

create or replace function private.get_creator_video_daily_quota(
  p_scope text,
  p_quota_date date default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_date date := coalesce(p_quota_date, (pg_catalog.now() at time zone 'America/Bogota')::date);
  v_used integer := 0;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_scope is null or p_scope not in ('chispas', 'course_video') then
    raise exception 'invalid_creator_video_quota_scope' using errcode = '22023';
  end if;

  select count(*)::integer
    into v_used
  from private.creator_video_daily_quota quota
  where quota.owner_id = v_user
    and quota.quota_date = v_date
    and quota.quota_scope = p_scope;

  return pg_catalog.jsonb_build_object(
    'scope', p_scope,
    'quota_date', v_date,
    'limit', 2,
    'used', v_used,
    'remaining', greatest(0, 2 - v_used)
  );
end;
$function$;

revoke all on function private.get_creator_video_daily_quota(text, date) from public, anon, authenticated;
grant execute on function private.get_creator_video_daily_quota(text, date) to authenticated;

create or replace function public.get_creator_video_daily_quota(
  p_scope text,
  p_quota_date date default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.get_creator_video_daily_quota(p_scope, p_quota_date);
$function$;

revoke all on function public.get_creator_video_daily_quota(text, date) from public, anon;
grant execute on function public.get_creator_video_daily_quota(text, date) to authenticated;

create or replace function private.reserve_creator_video_daily_quota(
  p_content_id uuid,
  p_scope text,
  p_quota_date date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_used integer := 0;
  v_key text;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_content_id is null or p_quota_date is null or p_scope is null or p_scope not in ('chispas', 'course_video') then
    raise exception 'invalid_creator_video_quota_reservation' using errcode = '22023';
  end if;

  -- Serialize submissions for the same account, date and video category.
  v_key := v_user::text || ':' || p_scope || ':' || p_quota_date::text;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_key, 0));

  if exists (
    select 1
    from private.creator_video_daily_quota quota
    where quota.content_id = p_content_id
      and quota.owner_id = v_user
  ) then
    select count(*)::integer
      into v_used
    from private.creator_video_daily_quota quota
    where quota.owner_id = v_user
      and quota.quota_date = p_quota_date
      and quota.quota_scope = p_scope;

    return pg_catalog.jsonb_build_object(
      'scope', p_scope,
      'quota_date', p_quota_date,
      'limit', 2,
      'used', v_used,
      'remaining', greatest(0, 2 - v_used),
      'already_reserved', true
    );
  end if;

  select count(*)::integer
    into v_used
  from private.creator_video_daily_quota quota
  where quota.owner_id = v_user
    and quota.quota_date = p_quota_date
    and quota.quota_scope = p_scope;

  if v_used >= 2 then
    raise exception using
      errcode = 'P0001',
      message = 'creator_daily_video_limit_reached',
      detail = pg_catalog.jsonb_build_object(
        'scope', p_scope,
        'quota_date', p_quota_date,
        'limit', 2,
        'used', v_used
      )::text;
  end if;

  insert into private.creator_video_daily_quota (owner_id, quota_date, quota_scope, content_id)
  values (v_user, p_quota_date, p_scope, p_content_id);

  return pg_catalog.jsonb_build_object(
    'scope', p_scope,
    'quota_date', p_quota_date,
    'limit', 2,
    'used', v_used + 1,
    'remaining', greatest(0, 1 - v_used),
    'already_reserved', false
  );
end;
$function$;

revoke all on function private.reserve_creator_video_daily_quota(uuid, text, date) from public, anon, authenticated, service_role;

create or replace function private.enqueue_creator_video_human_audit(
  p_content_id uuid,
  p_video_kind text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_content public.creator_contents%rowtype;
  v_audit_id uuid;
begin
  if p_video_kind not in ('chispas', 'course_video') then
    raise exception 'invalid_creator_video_audit_kind' using errcode = '22023';
  end if;

  select *
    into v_content
  from public.creator_contents content
  where content.id = p_content_id
  for update;

  if not found or v_content.content_type <> 'course' then
    raise exception 'creator_video_audit_content_not_found' using errcode = 'P0002';
  end if;

  insert into public.creator_video_human_audits (
    content_id, owner_id, video_kind, access_type, visibility
  )
  values (
    v_content.id, v_content.owner_id, p_video_kind, v_content.access_type, v_content.visibility
  )
  on conflict (content_id) do nothing
  returning id into v_audit_id;

  if v_audit_id is null then
    select audit.id into v_audit_id
    from public.creator_video_human_audits audit
    where audit.content_id = v_content.id;
  end if;

  return v_audit_id;
end;
$function$;

revoke all on function private.enqueue_creator_video_human_audit(uuid, text) from public, anon, authenticated, service_role;

-- Chispas publish immediately. Human rights checks happen in a separate queue after publication.
create or replace function private.submit_creator_short_video(p_content_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_content public.creator_contents%rowtype;
  v_creator_name text;
  v_quota_date date := (pg_catalog.now() at time zone 'America/Bogota')::date;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select *
    into v_content
  from public.creator_contents content
  where content.id = p_content_id
    and content.owner_id = v_user
    and content.is_short = true
    and content.content_type = 'course'
  for update;

  if not found or v_content.publication_status <> 'draft' then
    raise exception 'creator_short_not_draft' using errcode = 'P0002';
  end if;

  if v_content.access_type <> 'free' or v_content.visibility <> 'public' then
    raise exception 'creator_short_must_be_free_and_public' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.creator_content_assets asset
    where asset.content_id = v_content.id
      and asset.owner_id = v_user
      and asset.asset_type = 'course_video'
      and asset.upload_status = 'uploaded'
      and asset.mime_type in ('video/mp4', 'video/webm')
  ) then
    raise exception 'creator_short_video_not_uploaded' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.creator_content_assets asset
    where asset.content_id = v_content.id
      and asset.owner_id = v_user
      and asset.asset_type = 'thumbnail'
      and asset.upload_status = 'uploaded'
      and asset.mime_type in ('image/jpeg', 'image/png', 'image/webp')
  ) then
    raise exception 'creator_short_thumbnail_not_uploaded' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.creator_content_assets asset
    where asset.content_id = v_content.id
      and asset.owner_id = v_user
      and asset.upload_status <> 'uploaded'
  ) then
    raise exception 'creator_short_has_incomplete_uploads' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.creator_content_chapters chapter
    join public.creator_content_assets asset on asset.id = chapter.asset_id
    where chapter.content_id = v_content.id
      and chapter.owner_id = v_user
      and asset.owner_id = v_user
      and asset.asset_type = 'course_video'
      and asset.upload_status = 'uploaded'
  ) then
    raise exception 'creator_short_requires_video_chapter' using errcode = '22023';
  end if;

  select coalesce(nullif(pg_catalog.btrim(profile.full_name), ''), 'Profesor PeakScore')
    into v_creator_name
  from public.profiles profile
  where profile.id = v_user;

  perform private.reserve_creator_video_daily_quota(v_content.id, 'chispas', v_quota_date);

  update public.creator_contents
    set creator_name = coalesce(v_creator_name, 'Profesor PeakScore'),
        publication_status = 'published',
        published_at = pg_catalog.now(),
        updated_at = pg_catalog.now()
  where id = v_content.id;

  perform private.enqueue_creator_video_human_audit(v_content.id, 'chispas');

  return pg_catalog.jsonb_build_object(
    'content_id', v_content.id,
    'publication_status', 'published',
    'access_type', 'free',
    'visibility', 'public',
    'human_audit_status', 'pending'
  );
end;
$function$;

revoke all on function private.submit_creator_short_video(uuid) from public, anon, authenticated;
grant execute on function private.submit_creator_short_video(uuid) to authenticated;

create or replace function public.submit_creator_short_video(p_content_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.submit_creator_short_video(p_content_id);
$function$;

revoke all on function public.submit_creator_short_video(uuid) from public, anon;
grant execute on function public.submit_creator_short_video(uuid) to authenticated;

-- A normal Creator course video counts toward the shared Free + Premium course-video allowance.
-- Chispas have their own independent allowance; materials never consume a video slot.
create or replace function private.submit_creator_content(p_content_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_content public.creator_contents%rowtype;
  v_creator_name text;
  v_status text;
  v_expected_asset_type text;
  v_quota_date date;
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

  if v_content.is_short then
    raise exception 'creator_short_requires_review_flow' using errcode = '42501';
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

  if v_content.content_type = 'course' then
    v_quota_date := case
      when v_content.scheduled_at is not null
        then (v_content.scheduled_at at time zone 'America/Bogota')::date
      else (pg_catalog.now() at time zone 'America/Bogota')::date
    end;
    perform private.reserve_creator_video_daily_quota(v_content.id, 'course_video', v_quota_date);
  end if;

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

  if v_content.content_type = 'course' then
    perform private.enqueue_creator_video_human_audit(v_content.id, 'course_video');
  end if;

  return pg_catalog.jsonb_build_object(
    'content_id', v_content.id,
    'publication_status', v_status,
    'access_type', v_content.access_type,
    'visibility', v_content.visibility,
    'scheduled_at', v_content.scheduled_at,
    'premium_preview_path', v_content.premium_preview_path,
    'human_audit_status', case when v_content.content_type = 'course' then 'pending' else null end
  );
end;
$function$;

revoke all on function private.submit_creator_content(uuid) from public, anon, authenticated;
grant execute on function private.submit_creator_content(uuid) to authenticated;

create or replace function public.submit_creator_content(p_content_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.submit_creator_content(p_content_id);
$function$;

revoke all on function public.submit_creator_content(uuid) from public, anon;
grant execute on function public.submit_creator_content(uuid) to authenticated;

create or replace function private.review_creator_video_human_audit(
  p_audit_id uuid,
  p_admin_id uuid,
  p_action text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_audit public.creator_video_human_audits%rowtype;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_admin_id is null or not exists (
    select 1 from public.profiles profile
    where profile.id = p_admin_id and profile.role = 'admin'
  ) then
    raise exception 'admin_required' using errcode = '42501';
  end if;

  if p_action not in ('clear', 'takedown') then
    raise exception 'invalid_creator_video_audit_action' using errcode = '22023';
  end if;

  if p_note is not null and char_length(p_note) > 1000 then
    raise exception 'creator_video_audit_note_too_long' using errcode = '22023';
  end if;

  if p_action = 'takedown' and char_length(pg_catalog.btrim(coalesce(p_note, ''))) < 10 then
    raise exception 'creator_video_audit_note_required' using errcode = '22023';
  end if;

  select *
    into v_audit
  from public.creator_video_human_audits audit
  where audit.id = p_audit_id
  for update;

  if not found or v_audit.status <> 'pending' then
    raise exception 'creator_video_audit_not_pending' using errcode = 'P0002';
  end if;

  update public.creator_video_human_audits
    set status = case when p_action = 'clear' then 'cleared' else 'taken_down' end,
        reviewed_at = pg_catalog.now(),
        reviewer_id = p_admin_id,
        reviewer_note = nullif(pg_catalog.btrim(coalesce(p_note, '')), '')
  where id = p_audit_id;

  if p_action = 'takedown' then
    update public.creator_contents
      set publication_status = 'rejected',
          visibility = 'private',
          published_at = null,
          updated_at = pg_catalog.now()
    where id = v_audit.content_id;
  end if;

  return pg_catalog.jsonb_build_object(
    'audit_id', p_audit_id,
    'content_id', v_audit.content_id,
    'status', case when p_action = 'clear' then 'cleared' else 'taken_down' end
  );
end;
$function$;

revoke all on function private.review_creator_video_human_audit(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function private.review_creator_video_human_audit(uuid, uuid, text, text) to service_role;

create or replace function public.review_creator_video_human_audit(
  p_audit_id uuid,
  p_admin_id uuid,
  p_action text,
  p_note text default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.review_creator_video_human_audit(p_audit_id, p_admin_id, p_action, p_note);
$function$;

revoke all on function public.review_creator_video_human_audit(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_creator_video_human_audit(uuid, uuid, text, text) to service_role;

comment on table public.creator_video_human_audits is
  'Post-publication human rights audit queue for Chispas and Creator course videos. Pending audit never blocks publication.';
comment on table private.creator_video_daily_quota is
  'Persistent per-user daily publication quota ledger, in America/Bogota. Chispas and normal course videos have separate two-per-day allowances.';
