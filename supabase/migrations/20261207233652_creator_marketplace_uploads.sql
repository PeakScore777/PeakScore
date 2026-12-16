
create schema if not exists private;

create table if not exists private.creator_storage_budget (
  id integer primary key check (id = 1),
  used_bytes bigint not null default 0 check (used_bytes >= 0),
  reserved_bytes bigint not null default 0 check (reserved_bytes >= 0),
  max_bytes bigint not null default 209715200 check (max_bytes > 0),
  updated_at timestamptz not null default pg_catalog.now()
);

insert into private.creator_storage_budget (id, used_bytes, reserved_bytes, max_bytes)
values (1, 0, 0, 209715200)
on conflict (id) do nothing;

revoke all on table private.creator_storage_budget from public, anon, authenticated;

create table if not exists public.creator_contents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  creator_name text,
  content_type text not null check (content_type in ('course', 'material')),
  title text not null check (char_length(btrim(title)) between 3 and 100),
  description text not null check (char_length(btrim(description)) between 3 and 5000),
  subject text not null check (subject in ('Matemáticas', 'Lectura Crítica', 'Ciencias Naturales', 'Sociales y Ciudadanas', 'Inglés')),
  course_name text,
  material_type text,
  material_topic text,
  access_type text not null default 'free' check (access_type in ('free', 'premium')),
  price_band text,
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published', 'pending_review', 'rejected')),
  commercial_approved boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint creator_contents_type_details check (
    (content_type = 'course' and course_name is not null and char_length(btrim(course_name)) between 3 and 120 and material_type is null and material_topic is null)
    or
    (content_type = 'material' and course_name is null and material_type in ('Guía de estudio', 'Taller de ejercicios', 'Simulacro ICFES', 'Resumen', 'Banco de preguntas', 'Otro') and material_topic is not null and char_length(btrim(material_topic)) between 2 and 160)
  ),
  constraint creator_contents_price_band check (
    (access_type = 'free' and price_band is null)
    or
    (access_type = 'premium' and price_band in ('Inicial', 'Básica', 'Intermedia', 'Avanzada', 'Especializada'))
  ),
  constraint creator_contents_premium_review check (
    publication_status <> 'published' or access_type = 'free' or commercial_approved = true
  )
);

create index if not exists creator_contents_public_feed_idx
  on public.creator_contents (subject, published_at desc)
  where publication_status = 'published' and access_type = 'free';

create index if not exists creator_contents_owner_created_idx
  on public.creator_contents (owner_id, created_at desc);

create table if not exists public.creator_content_assets (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.creator_contents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  asset_type text not null check (asset_type in ('course_video', 'material_file', 'thumbnail')),
  bucket_id text not null default 'creator-content' check (bucket_id = 'creator-content'),
  object_path text not null unique,
  original_filename text not null check (char_length(original_filename) between 1 and 180),
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  upload_status text not null default 'awaiting_upload' check (upload_status in ('awaiting_upload', 'reserved', 'uploaded', 'failed')),
  reservation_expires_at timestamptz,
  uploaded_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  constraint creator_assets_size_limit check (
    (asset_type = 'course_video' and file_size_bytes <= 47185920)
    or (asset_type = 'material_file' and file_size_bytes <= 15728640)
    or (asset_type = 'thumbnail' and file_size_bytes <= 2097152)
  ),
  constraint creator_assets_mime_type check (
    (asset_type = 'course_video' and mime_type in ('video/mp4', 'video/webm'))
    or (asset_type = 'material_file' and mime_type in (
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ))
    or (asset_type = 'thumbnail' and mime_type in ('image/png', 'image/jpeg', 'image/webp'))
  )
);

create index if not exists creator_content_assets_content_idx
  on public.creator_content_assets (content_id, asset_type);

create index if not exists creator_content_assets_owner_status_idx
  on public.creator_content_assets (owner_id, upload_status);

create table if not exists public.creator_content_chapters (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.creator_contents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  asset_id uuid not null unique references public.creator_content_assets(id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  sort_order integer not null default 1 check (sort_order > 0),
  created_at timestamptz not null default pg_catalog.now(),
  unique (content_id, sort_order)
);

create index if not exists creator_content_chapters_content_idx
  on public.creator_content_chapters (content_id, sort_order);

alter table public.creator_contents enable row level security;
alter table public.creator_content_assets enable row level security;
alter table public.creator_content_chapters enable row level security;

revoke all on public.creator_contents from public, anon, authenticated;
revoke all on public.creator_content_assets from public, anon, authenticated;
revoke all on public.creator_content_chapters from public, anon, authenticated;

grant select on public.creator_contents to authenticated;
grant insert (id, owner_id, content_type, title, description, subject, course_name, material_type, material_topic, access_type, price_band) on public.creator_contents to authenticated;
grant update (title, description, subject, course_name, material_type, material_topic, price_band) on public.creator_contents to authenticated;
grant delete on public.creator_contents to authenticated;

grant select on public.creator_content_assets to authenticated;
grant insert (id, content_id, owner_id, asset_type, bucket_id, object_path, original_filename, mime_type, file_size_bytes) on public.creator_content_assets to authenticated;

grant select on public.creator_content_chapters to authenticated;
grant insert (id, content_id, owner_id, asset_id, title, sort_order) on public.creator_content_chapters to authenticated;

drop policy if exists creator_contents_read_owner_or_free on public.creator_contents;
create policy creator_contents_read_owner_or_free
on public.creator_contents for select to authenticated
using (
  owner_id = (select auth.uid())
  or (publication_status = 'published' and access_type = 'free')
);

drop policy if exists creator_contents_insert_draft on public.creator_contents;
create policy creator_contents_insert_draft
on public.creator_contents for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and publication_status = 'draft'
  and commercial_approved = false
);

drop policy if exists creator_contents_update_draft on public.creator_contents;
create policy creator_contents_update_draft
on public.creator_contents for update to authenticated
using (owner_id = (select auth.uid()) and publication_status = 'draft')
with check (owner_id = (select auth.uid()) and publication_status = 'draft');

drop policy if exists creator_contents_delete_draft on public.creator_contents;
create policy creator_contents_delete_draft
on public.creator_contents for delete to authenticated
using (owner_id = (select auth.uid()) and publication_status = 'draft');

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
  )
);

drop policy if exists creator_assets_insert_draft on public.creator_content_assets;
create policy creator_assets_insert_draft
on public.creator_content_assets for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and upload_status = 'awaiting_upload'
  and reservation_expires_at is null
  and uploaded_at is null
  and exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_assets.content_id
      and c.owner_id = (select auth.uid())
      and c.publication_status = 'draft'
      and (
        (c.content_type = 'course' and asset_type in ('course_video', 'thumbnail'))
        or (c.content_type = 'material' and asset_type in ('material_file', 'thumbnail'))
      )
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
  )
);

drop policy if exists creator_chapters_insert_draft on public.creator_content_chapters;
create policy creator_chapters_insert_draft
on public.creator_content_chapters for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_chapters.content_id
      and c.owner_id = (select auth.uid())
      and c.content_type = 'course'
      and c.publication_status = 'draft'
  )
  and exists (
    select 1
    from public.creator_content_assets a
    where a.id = creator_content_chapters.asset_id
      and a.content_id = creator_content_chapters.content_id
      and a.owner_id = (select auth.uid())
      and a.asset_type = 'course_video'
  )
);

create or replace function public.reserve_creator_content_upload(p_asset_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_asset public.creator_content_assets%rowtype;
  v_reserved bigint;
  v_expired record;
  v_actual_size bigint;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  for v_expired in
    select a.id, a.file_size_bytes, a.object_path
    from public.creator_content_assets a
    where a.upload_status = 'reserved'
      and a.reservation_expires_at < pg_catalog.now()
    for update skip locked
  loop
    select nullif(o.metadata->>'size', '')::bigint
      into v_actual_size
    from storage.objects o
    where o.bucket_id = 'creator-content'
      and o.name = v_expired.object_path;

    if v_actual_size is not null then
      update private.creator_storage_budget
        set reserved_bytes = pg_catalog.greatest(0, reserved_bytes - v_expired.file_size_bytes),
            used_bytes = used_bytes + v_actual_size,
            updated_at = pg_catalog.now()
        where id = 1;
      update public.creator_content_assets
        set upload_status = 'uploaded',
            uploaded_at = pg_catalog.now(),
            reservation_expires_at = null
        where id = v_expired.id;
    else
      update private.creator_storage_budget
        set reserved_bytes = pg_catalog.greatest(0, reserved_bytes - v_expired.file_size_bytes),
            updated_at = pg_catalog.now()
        where id = 1;
      update public.creator_content_assets
        set upload_status = 'awaiting_upload',
            reservation_expires_at = null
        where id = v_expired.id;
    end if;
  end loop;

  select *
    into v_asset
  from public.creator_content_assets a
  where a.id = p_asset_id
    and a.owner_id = v_user
    and a.upload_status = 'awaiting_upload'
  for update;

  if not found then
    raise exception 'upload_asset_not_available' using errcode = 'P0002';
  end if;

  update private.creator_storage_budget
    set reserved_bytes = reserved_bytes + v_asset.file_size_bytes,
        updated_at = pg_catalog.now()
  where id = 1
    and used_bytes + reserved_bytes + v_asset.file_size_bytes <= max_bytes
  returning reserved_bytes into v_reserved;

  if not found then
    raise exception 'creator_storage_budget_exceeded' using errcode = '54000';
  end if;

  update public.creator_content_assets
    set upload_status = 'reserved',
        reservation_expires_at = pg_catalog.now() + interval '2 hours'
    where id = v_asset.id;

  return pg_catalog.jsonb_build_object(
    'asset_id', v_asset.id,
    'reserved_bytes', v_reserved,
    'file_size_bytes', v_asset.file_size_bytes
  );
end;
$$;

create or replace function public.complete_creator_content_upload(p_asset_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_asset public.creator_content_assets%rowtype;
  v_actual_size bigint;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select *
    into v_asset
  from public.creator_content_assets a
  where a.id = p_asset_id
    and a.owner_id = v_user
  for update;

  if not found then
    raise exception 'upload_asset_not_found' using errcode = 'P0002';
  end if;

  if v_asset.upload_status = 'uploaded' then
    return pg_catalog.jsonb_build_object('asset_id', v_asset.id, 'status', 'uploaded');
  end if;

  if v_asset.upload_status <> 'reserved' then
    raise exception 'upload_not_reserved' using errcode = '22023';
  end if;

  select nullif(o.metadata->>'size', '')::bigint
    into v_actual_size
  from storage.objects o
  where o.bucket_id = 'creator-content'
    and o.name = v_asset.object_path;

  if v_actual_size is null or v_actual_size <> v_asset.file_size_bytes then
    raise exception 'uploaded_file_size_mismatch' using errcode = '22000';
  end if;

  update private.creator_storage_budget
    set reserved_bytes = pg_catalog.greatest(0, reserved_bytes - v_asset.file_size_bytes),
        used_bytes = used_bytes + v_actual_size,
        updated_at = pg_catalog.now()
  where id = 1;

  update public.creator_content_assets
    set upload_status = 'uploaded',
        uploaded_at = pg_catalog.now(),
        reservation_expires_at = null
  where id = v_asset.id;

  return pg_catalog.jsonb_build_object(
    'asset_id', v_asset.id,
    'status', 'uploaded',
    'file_size_bytes', v_actual_size
  );
end;
$$;

create or replace function public.submit_creator_content(p_content_id uuid)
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

  select pg_catalog.coalesce(nullif(pg_catalog.btrim(p.full_name), ''), 'Profesor PeakScore')
    into v_creator_name
  from public.profiles p
  where p.id = v_user;

  v_creator_name := pg_catalog.coalesce(v_creator_name, 'Profesor PeakScore');
  v_status := case when v_content.access_type = 'free' then 'published' else 'pending_review' end;

  update public.creator_contents
    set creator_name = v_creator_name,
        publication_status = v_status,
        published_at = case when v_status = 'published' then pg_catalog.now() else null end,
        updated_at = pg_catalog.now()
  where id = v_content.id;

  return pg_catalog.jsonb_build_object(
    'content_id', v_content.id,
    'publication_status', v_status,
    'access_type', v_content.access_type
  );
end;
$$;

revoke all on function public.reserve_creator_content_upload(uuid) from public, anon;
revoke all on function public.complete_creator_content_upload(uuid) from public, anon;
revoke all on function public.submit_creator_content(uuid) from public, anon;
grant execute on function public.reserve_creator_content_upload(uuid) to authenticated;
grant execute on function public.complete_creator_content_upload(uuid) to authenticated;
grant execute on function public.submit_creator_content(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'creator-content',
  'creator-content',
  false,
  47185920,
  array[
    'video/mp4',
    'video/webm',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]::text[]
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists creator_content_upload_reserved_owner on storage.objects;
create policy creator_content_upload_reserved_owner
on storage.objects for insert to authenticated
with check (
  bucket_id = 'creator-content'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.creator_content_assets a
    where a.object_path = name
      and a.owner_id = (select auth.uid())
      and a.upload_status = 'reserved'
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
        or (c.publication_status = 'published' and c.access_type = 'free')
      )
  )
);
;
