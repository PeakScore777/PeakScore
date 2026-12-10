-- Add per-document access and download policies to the private teacher Drive.
-- The effective permission is the most restrictive combination of the document
-- policy and every ancestor folder policy.

alter table public.creator_drive_files
  add column if not exists access_policy text not null default 'professor_only',
  add column if not exists download_policy text not null default 'nobody';

do $migration$
begin
  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'public.creator_drive_files'::regclass
      and conname = 'creator_drive_files_access_policy_check'
  ) then
    alter table public.creator_drive_files
      add constraint creator_drive_files_access_policy_check
      check (access_policy in ('professor_only', 'paid_students', 'all_students'));
  end if;

  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'public.creator_drive_files'::regclass
      and conname = 'creator_drive_files_download_policy_check'
  ) then
    alter table public.creator_drive_files
      add constraint creator_drive_files_download_policy_check
      check (download_policy in ('nobody', 'paid_students', 'all_students'));
  end if;
end;
$migration$;

grant update (access_policy, download_policy)
  on public.creator_drive_files to authenticated;

create or replace function private.creator_drive_can_access_file(
  p_file_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid;
  v_folder_id uuid;
  v_access_policy text;
begin
  if p_user_id is null or p_user_id <> (select auth.uid()) then
    return false;
  end if;

  select f.owner_id, f.folder_id, f.access_policy
    into v_owner_id, v_folder_id, v_access_policy
  from public.creator_drive_files f
  where f.id = p_file_id
    and f.upload_status = 'uploaded';

  if not found then return false; end if;
  if v_owner_id = p_user_id then return true; end if;
  if not private.creator_drive_user_is_student(p_user_id) then return false; end if;

  if v_access_policy = 'paid_students' then
    if not private.creator_drive_user_is_paid_student(p_user_id) then return false; end if;
  elsif v_access_policy <> 'all_students' then
    return false;
  end if;

  if v_folder_id is not null
     and not private.creator_drive_can_access_folder(v_folder_id, p_user_id) then
    return false;
  end if;

  return true;
end;
$function$;

revoke all on function private.creator_drive_can_access_file(uuid, uuid)
  from public, anon, authenticated;
grant execute on function private.creator_drive_can_access_file(uuid, uuid)
  to authenticated;

drop policy if exists creator_drive_files_read_owner on public.creator_drive_files;
drop policy if exists creator_drive_files_read_accessible on public.creator_drive_files;

create policy creator_drive_files_read_accessible
on public.creator_drive_files for select to authenticated
using (
  owner_id = (select auth.uid())
  or private.creator_drive_can_access_file(id, (select auth.uid()))
);

create or replace function private.creator_drive_can_download_file(
  p_file_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid;
  v_folder_id uuid;
  v_download_policy text;
begin
  if p_user_id is null or p_user_id <> (select auth.uid()) then
    return false;
  end if;

  select f.owner_id, f.folder_id, f.download_policy
    into v_owner_id, v_folder_id, v_download_policy
  from public.creator_drive_files f
  where f.id = p_file_id
    and f.upload_status = 'uploaded';

  if not found then return false; end if;
  if v_owner_id = p_user_id then return true; end if;

  -- A download is never allowed to bypass the document or parent-folder
  -- visibility policy.
  if not private.creator_drive_can_access_file(p_file_id, p_user_id) then
    return false;
  end if;

  if v_download_policy = 'paid_students' then
    if not private.creator_drive_user_is_paid_student(p_user_id) then return false; end if;
  elsif v_download_policy <> 'all_students' then
    return false;
  end if;

  if v_folder_id is null then return true; end if;

  return not exists (
    with recursive folder_chain(id, parent_id, download_policy) as (
      select f.id, f.parent_id, f.download_policy
      from public.creator_drive_folders f
      where f.id = v_folder_id
      union all
      select parent.id, parent.parent_id, parent.download_policy
      from public.creator_drive_folders parent
      join folder_chain child on child.parent_id = parent.id
    )
    select 1 from folder_chain chain
    where case chain.download_policy
      when 'all_students' then false
      when 'paid_students' then not private.creator_drive_user_is_paid_student(p_user_id)
      else true
    end
  );
end;
$function$;

revoke all on function private.creator_drive_can_download_file(uuid, uuid)
  from public, anon, authenticated;
grant execute on function private.creator_drive_can_download_file(uuid, uuid)
  to authenticated;

comment on column public.creator_drive_files.access_policy is
  'Who may view this document: professor_only, paid_students, or all_students. Parent folder restrictions still apply.';
comment on column public.creator_drive_files.download_policy is
  'Who may download this document: nobody, paid_students, or all_students. Parent folder restrictions still apply.';
