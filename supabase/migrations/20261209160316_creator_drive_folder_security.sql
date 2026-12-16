-- Access and download policies for teacher-owned Drive folders.
-- Student and Premium entitlements are always derived from authenticated database records.

alter table public.creator_drive_folders
  add column if not exists access_policy text not null default 'professor_only',
  add column if not exists download_policy text not null default 'nobody';

do $$
begin
  alter table public.creator_drive_folders
    add constraint creator_drive_folders_access_policy_check
    check (access_policy in ('professor_only', 'paid_students', 'all_students'));
exception when duplicate_object then null;
end
$$;

do $$
begin
  alter table public.creator_drive_folders
    add constraint creator_drive_folders_download_policy_check
    check (download_policy in ('nobody', 'paid_students', 'all_students'));
exception when duplicate_object then null;
end
$$;

create or replace function private.creator_drive_user_is_student(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_user_id is not null
    and p_user_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = p_user_id and p.role = 'user'
    )
    and not exists (
      select 1 from public.community_member_roles mr
      where mr.user_id = p_user_id
        and mr.role_key in ('profesor','docente','administrador','moderador','fundador','colaborador')
    )
    and not exists (
      select 1 from public.institution_members im
      where im.user_id = p_user_id
        and im.role in ('teacher','coordinator','rector','admin')
    );
$function$;

create or replace function private.creator_drive_user_is_paid_student(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.creator_drive_user_is_student(p_user_id)
    and exists (
      select 1 from public.subscriptions s
      where s.user_id = p_user_id
        and s.plan = 'premium'
        and s.status = 'active'
        and s.started_at <= pg_catalog.now()
        and (s.expires_at is null or s.expires_at > pg_catalog.now())
    );
$function$;

create or replace function private.creator_drive_can_access_folder(p_folder_id uuid, p_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid;
begin
  if p_user_id is null or p_user_id <> (select auth.uid()) then return false; end if;

  select f.owner_id into v_owner_id
  from public.creator_drive_folders f
  where f.id = p_folder_id;

  if not found then return false; end if;
  if v_owner_id = p_user_id then return true; end if;
  if not private.creator_drive_user_is_student(p_user_id) then return false; end if;

  return not exists (
    with recursive folder_chain(id, parent_id, access_policy) as (
      select f.id, f.parent_id, f.access_policy
      from public.creator_drive_folders f
      where f.id = p_folder_id
      union all
      select parent.id, parent.parent_id, parent.access_policy
      from public.creator_drive_folders parent
      join folder_chain child on child.parent_id = parent.id
    )
    select 1 from folder_chain chain
    where case chain.access_policy
      when 'all_students' then false
      when 'paid_students' then not private.creator_drive_user_is_paid_student(p_user_id)
      else true
    end
  );
end;
$function$;

create or replace function private.creator_drive_can_download_file(p_file_id uuid, p_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid;
  v_folder_id uuid;
begin
  if p_user_id is null or p_user_id <> (select auth.uid()) then return false; end if;

  select f.owner_id, f.folder_id into v_owner_id, v_folder_id
  from public.creator_drive_files f
  where f.id = p_file_id and f.upload_status = 'uploaded';

  if not found then return false; end if;
  if v_owner_id = p_user_id then return true; end if;
  if v_folder_id is null
    or not private.creator_drive_user_is_student(p_user_id)
    or not private.creator_drive_can_access_folder(v_folder_id, p_user_id) then
    return false;
  end if;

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

create or replace function public.creator_drive_can_download(p_file_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.creator_drive_can_download_file(p_file_id, (select auth.uid()));
$function$;

create or replace function public.creator_drive_downloadable_files(p_file_ids uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $function$
  select f.id
  from public.creator_drive_files f
  where f.id = any(coalesce(p_file_ids, array[]::uuid[]))
    and private.creator_drive_can_download_file(f.id, (select auth.uid()));
$function$;

revoke all on function private.creator_drive_user_is_student(uuid) from public, anon, authenticated;
revoke all on function private.creator_drive_user_is_paid_student(uuid) from public, anon, authenticated;
revoke all on function private.creator_drive_can_access_folder(uuid, uuid) from public, anon, authenticated;
revoke all on function private.creator_drive_can_download_file(uuid, uuid) from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.creator_drive_user_is_student(uuid) to authenticated;
grant execute on function private.creator_drive_user_is_paid_student(uuid) to authenticated;
grant execute on function private.creator_drive_can_access_folder(uuid, uuid) to authenticated;
grant execute on function private.creator_drive_can_download_file(uuid, uuid) to authenticated;

revoke all on function public.creator_drive_can_download(uuid) from public, anon, authenticated;
revoke all on function public.creator_drive_downloadable_files(uuid[]) from public, anon, authenticated;
grant execute on function public.creator_drive_can_download(uuid) to authenticated;
grant execute on function public.creator_drive_downloadable_files(uuid[]) to authenticated;

drop policy if exists creator_drive_folders_read_accessible on public.creator_drive_folders;
create policy creator_drive_folders_read_accessible
on public.creator_drive_folders for select to authenticated
using (
  owner_id = (select auth.uid())
  or private.creator_drive_can_access_folder(id, (select auth.uid()))
);

drop policy if exists creator_drive_files_read_owner on public.creator_drive_files;
drop policy if exists creator_drive_files_read_accessible on public.creator_drive_files;
create policy creator_drive_files_read_accessible
on public.creator_drive_files for select to authenticated
using (
  owner_id = (select auth.uid())
  or (
    folder_id is not null
    and private.creator_drive_can_access_folder(folder_id, (select auth.uid()))
  )
);

comment on policy creator_drive_read_owner on storage.objects is
  'Keep private Storage reads owner-only. Student previews are streamed by the app after folder RLS authorization.';
;
