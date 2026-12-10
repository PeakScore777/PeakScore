-- Add nested folders to the teacher's private PDF Drive.
-- A folder can contain subfolders; each subfolder can contain more subfolders
-- and PDFs. Removing a folder cascades through its descendants and DB records.

alter table public.creator_drive_folders
  add column if not exists parent_id uuid;

alter table public.creator_drive_folders
  drop constraint if exists creator_drive_folders_parent_id_fkey;

alter table public.creator_drive_folders
  add constraint creator_drive_folders_parent_id_fkey
  foreign key (parent_id)
  references public.creator_drive_folders(id)
  on delete cascade;

create index if not exists creator_drive_folders_owner_parent_created_idx
  on public.creator_drive_folders (owner_id, parent_id, created_at);

-- Folder names need to be unique within their own parent, not globally.
drop index if exists public.creator_drive_folders_owner_name_idx;

create unique index if not exists creator_drive_folders_owner_parent_name_idx
  on public.creator_drive_folders (
    owner_id,
    (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid)),
    (lower(name))
  );

-- Protect ownership and prevent a folder from being moved into itself or one
-- of its descendants, even when requests are sent directly to the database.
create or replace function public.validate_creator_drive_folder_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_parent_owner uuid;
  v_would_create_cycle boolean := false;
begin
  if new.parent_id is null then
    return new;
  end if;

  if new.parent_id = new.id then
    raise exception 'creator_drive_folder_cannot_parent_itself'
      using errcode = '22023';
  end if;

  select f.owner_id
  into v_parent_owner
  from public.creator_drive_folders f
  where f.id = new.parent_id;

  if v_parent_owner is null or v_parent_owner <> new.owner_id then
    raise exception 'creator_drive_parent_folder_not_owned'
      using errcode = '42501';
  end if;

  with recursive parent_chain(id, parent_id) as (
    select f.id, f.parent_id
    from public.creator_drive_folders f
    where f.id = new.parent_id
      and f.owner_id = new.owner_id

    union all

    select parent.id, parent.parent_id
    from public.creator_drive_folders parent
    join parent_chain chain on parent.id = chain.parent_id
    where parent.owner_id = new.owner_id
  )
  select exists (
    select 1
    from parent_chain
    where id = new.id
  )
  into v_would_create_cycle;

  if v_would_create_cycle then
    raise exception 'creator_drive_folder_cycle_not_allowed'
      using errcode = '22023';
  end if;

  return new;
end;
$function$;

revoke all on function public.validate_creator_drive_folder_parent()
  from public, anon, authenticated;

drop trigger if exists creator_drive_folder_parent_guard
  on public.creator_drive_folders;

create trigger creator_drive_folder_parent_guard
before insert or update of parent_id, owner_id
on public.creator_drive_folders
for each row
execute function public.validate_creator_drive_folder_parent();

-- Delete PDF rows with their folder. The client removes the private Storage
-- objects first; this FK then cleans up records for all descendant folders.
alter table public.creator_drive_files
  drop constraint if exists creator_drive_files_folder_id_fkey;

alter table public.creator_drive_files
  add constraint creator_drive_files_folder_id_fkey
  foreign key (folder_id)
  references public.creator_drive_folders(id)
  on delete cascade;

comment on column public.creator_drive_folders.parent_id is
  'Parent folder for nested folders in the private teacher Drive.';

comment on table public.creator_drive_files is
  'Private PDF documents owned by a teacher; stored separately from published Creator videos.';
;
