-- Creator teacher profile editing and a private document-only Drive.
-- Documents are isolated from course videos and public Explorer assets.

create table if not exists public.creator_drive_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  color text not null default '#f28b4b'
    check (color in ('#8b929b', '#f28b4b', '#e4b83e', '#56a36a', '#3fa6a0', '#4c9fd6', '#8068d8', '#d86cae', '#df6b6b')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists creator_drive_folders_owner_name_idx
  on public.creator_drive_folders (owner_id, lower(name));

create index if not exists creator_drive_folders_owner_created_idx
  on public.creator_drive_folders (owner_id, created_at desc);

create table if not exists public.creator_drive_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid references public.creator_drive_folders(id) on delete set null,
  bucket_id text not null default 'creator-drive' check (bucket_id = 'creator-drive'),
  object_path text not null unique,
  original_filename text not null check (char_length(original_filename) between 1 and 180),
  mime_type text not null check (mime_type in (
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'text/csv'
  )),
  file_size_bytes bigint not null check (file_size_bytes between 1 and 15728640),
  upload_status text not null default 'awaiting_upload'
    check (upload_status in ('awaiting_upload', 'reserved', 'uploaded', 'failed')),
  reservation_expires_at timestamptz,
  uploaded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint creator_drive_object_path_owner_check
    check (object_path like owner_id::text || '/' || id::text || '/%')
);

create index if not exists creator_drive_files_owner_created_idx
  on public.creator_drive_files (owner_id, created_at desc);

create index if not exists creator_drive_files_folder_created_idx
  on public.creator_drive_files (folder_id, created_at desc);

create index if not exists creator_drive_files_owner_status_idx
  on public.creator_drive_files (owner_id, upload_status);

alter table public.creator_drive_folders enable row level security;
alter table public.creator_drive_files enable row level security;

revoke all on public.creator_drive_folders from public, anon;
revoke all on public.creator_drive_files from public, anon;

grant select, insert, update, delete on public.creator_drive_folders to authenticated;
grant select, insert, delete on public.creator_drive_files to authenticated;
grant update (folder_id) on public.creator_drive_files to authenticated;

drop policy if exists creator_drive_folders_owner_all on public.creator_drive_folders;
create policy creator_drive_folders_owner_all
on public.creator_drive_folders for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

drop policy if exists creator_drive_files_read_owner on public.creator_drive_files;
create policy creator_drive_files_read_owner
on public.creator_drive_files for select to authenticated
using (owner_id = (select auth.uid()));

drop policy if exists creator_drive_files_insert_owner on public.creator_drive_files;
create policy creator_drive_files_insert_owner
on public.creator_drive_files for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and upload_status = 'awaiting_upload'
  and reservation_expires_at is null
  and uploaded_at is null
  and (folder_id is null or exists (
    select 1 from public.creator_drive_folders f
    where f.id = creator_drive_files.folder_id
      and f.owner_id = (select auth.uid())
  ))
);

drop policy if exists creator_drive_files_update_folder_owner on public.creator_drive_files;
create policy creator_drive_files_update_folder_owner
on public.creator_drive_files for update to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and (folder_id is null or exists (
    select 1 from public.creator_drive_folders f
    where f.id = creator_drive_files.folder_id
      and f.owner_id = (select auth.uid())
  ))
);

drop policy if exists creator_drive_files_delete_owner on public.creator_drive_files;
create policy creator_drive_files_delete_owner
on public.creator_drive_files for delete to authenticated
using (owner_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'creator-drive',
  'creator-drive',
  false,
  15728640,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'text/csv'
  ]::text[]
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists creator_drive_upload_reserved_owner on storage.objects;
create policy creator_drive_upload_reserved_owner
on storage.objects for insert to authenticated
with check (
  bucket_id = 'creator-drive'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.creator_drive_files f
    where f.object_path = name
      and f.owner_id = (select auth.uid())
      and f.upload_status = 'reserved'
      and f.bucket_id = 'creator-drive'
  )
);

drop policy if exists creator_drive_read_owner on storage.objects;
create policy creator_drive_read_owner
on storage.objects for select to authenticated
using (
  bucket_id = 'creator-drive'
  and exists (
    select 1 from public.creator_drive_files f
    where f.object_path = name
      and f.owner_id = (select auth.uid())
      and f.upload_status = 'uploaded'
  )
);

drop policy if exists creator_drive_delete_owner on storage.objects;
create policy creator_drive_delete_owner
on storage.objects for delete to authenticated
using (
  bucket_id = 'creator-drive'
  and exists (
    select 1 from public.creator_drive_files f
    where f.object_path = name
      and f.owner_id = (select auth.uid())
  )
);

create or replace function public.touch_creator_drive_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$function$;

revoke all on function public.touch_creator_drive_updated_at() from public, anon, authenticated;

drop trigger if exists creator_drive_folders_touch_updated_at on public.creator_drive_folders;
create trigger creator_drive_folders_touch_updated_at
before update on public.creator_drive_folders
for each row execute function public.touch_creator_drive_updated_at();

drop trigger if exists creator_drive_files_touch_updated_at on public.creator_drive_files;
create trigger creator_drive_files_touch_updated_at
before update on public.creator_drive_files
for each row execute function public.touch_creator_drive_updated_at();

create or replace function private.reserve_creator_drive_upload(p_file_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_file public.creator_drive_files%rowtype;
  v_used_bytes bigint;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text, 0));

  update public.creator_drive_files
  set upload_status = 'awaiting_upload',
      reservation_expires_at = null
  where owner_id = v_user
    and upload_status = 'reserved'
    and reservation_expires_at < pg_catalog.now();

  select *
  into v_file
  from public.creator_drive_files
  where id = p_file_id
    and owner_id = v_user
    and upload_status = 'awaiting_upload'
  for update;

  if not found then
    raise exception 'drive_file_not_available' using errcode = 'P0002';
  end if;

  if v_file.folder_id is not null and not exists (
    select 1 from public.creator_drive_folders f
    where f.id = v_file.folder_id and f.owner_id = v_user
  ) then
    raise exception 'drive_folder_not_owned' using errcode = '42501';
  end if;

  select coalesce(sum(file_size_bytes), 0)
  into v_used_bytes
  from public.creator_drive_files
  where owner_id = v_user
    and upload_status in ('reserved', 'uploaded');

  if v_used_bytes + v_file.file_size_bytes > 104857600 then
    raise exception 'creator_drive_storage_quota_exceeded' using errcode = '54000';
  end if;

  update public.creator_drive_files
  set upload_status = 'reserved',
      reservation_expires_at = pg_catalog.now() + interval '2 hours'
  where id = v_file.id;

  return pg_catalog.jsonb_build_object(
    'file_id', v_file.id,
    'reserved_bytes', v_used_bytes + v_file.file_size_bytes,
    'file_size_bytes', v_file.file_size_bytes
  );
end;
$function$;

create or replace function private.complete_creator_drive_upload(p_file_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_file public.creator_drive_files%rowtype;
  v_actual_size bigint;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select *
  into v_file
  from public.creator_drive_files
  where id = p_file_id
    and owner_id = v_user
  for update;

  if not found then
    raise exception 'drive_file_not_found' using errcode = 'P0002';
  end if;

  if v_file.upload_status = 'uploaded' then
    return pg_catalog.jsonb_build_object('file_id', v_file.id, 'status', 'uploaded');
  end if;

  if v_file.upload_status <> 'reserved' then
    raise exception 'drive_upload_not_reserved' using errcode = '22023';
  end if;

  select nullif(o.metadata->>'size', '')::bigint
  into v_actual_size
  from storage.objects o
  where o.bucket_id = 'creator-drive'
    and o.name = v_file.object_path;

  if v_actual_size is null or v_actual_size <> v_file.file_size_bytes then
    raise exception 'drive_upload_size_mismatch' using errcode = '22000';
  end if;

  update public.creator_drive_files
  set upload_status = 'uploaded',
      uploaded_at = pg_catalog.now(),
      reservation_expires_at = null
  where id = v_file.id;

  return pg_catalog.jsonb_build_object(
    'file_id', v_file.id,
    'status', 'uploaded',
    'file_size_bytes', v_actual_size
  );
end;
$function$;

revoke all on function private.reserve_creator_drive_upload(uuid) from public, anon, authenticated;
revoke all on function private.complete_creator_drive_upload(uuid) from public, anon, authenticated;
grant execute on function private.reserve_creator_drive_upload(uuid) to authenticated;
grant execute on function private.complete_creator_drive_upload(uuid) to authenticated;

create or replace function public.reserve_creator_drive_upload(p_file_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.reserve_creator_drive_upload(p_file_id);
$function$;

create or replace function public.complete_creator_drive_upload(p_file_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.complete_creator_drive_upload(p_file_id);
$function$;

revoke all on function public.reserve_creator_drive_upload(uuid) from public, anon;
revoke all on function public.complete_creator_drive_upload(uuid) from public, anon;
grant execute on function public.reserve_creator_drive_upload(uuid) to authenticated;
grant execute on function public.complete_creator_drive_upload(uuid) to authenticated;

create or replace function public.update_my_creator_profile(
  p_full_name text,
  p_profile_bio text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_name text := pg_catalog.btrim(coalesce(p_full_name, ''));
  v_bio text := pg_catalog.btrim(coalesce(p_profile_bio, ''));
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if pg_catalog.char_length(v_name) not between 2 and 60 then
    raise exception 'creator_name_length_invalid' using errcode = '22023';
  end if;

  if pg_catalog.char_length(v_bio) > 280 then
    raise exception 'creator_bio_too_long' using errcode = '22023';
  end if;

  update public.profiles
  set full_name = v_name,
      profile_bio = v_bio
  where id = v_user;

  return found;
end;
$function$;

revoke all on function public.update_my_creator_profile(text, text) from public, anon;
grant execute on function public.update_my_creator_profile(text, text) to authenticated;

create or replace function public.get_my_creator_dashboard_stats()
returns table (
  published_courses bigint,
  published_materials bigint,
  total_views bigint,
  followers bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  return query
  select
    count(*) filter (where c.publication_status = 'published' and c.content_type = 'course'),
    count(*) filter (where c.publication_status = 'published' and c.content_type = 'material'),
    coalesce((
      select count(*)
      from public.creator_content_views v
      join public.creator_contents vc on vc.id = v.content_id
      where vc.owner_id = v_user
    ), 0)::bigint,
    (select count(*) from public.creator_creator_follows f where f.creator_id = v_user)::bigint
  from public.creator_contents c
  where c.owner_id = v_user;
end;
$function$;

revoke all on function public.get_my_creator_dashboard_stats() from public, anon;
grant execute on function public.get_my_creator_dashboard_stats() to authenticated;

comment on table public.creator_drive_folders is
  'Private folders for a teacher personal document library; separate from published creator content.';
comment on table public.creator_drive_files is
  'Private PDF and office documents owned by a teacher. No media/video assets are allowed.';
;
