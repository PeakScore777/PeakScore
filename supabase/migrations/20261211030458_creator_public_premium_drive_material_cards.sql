-- Expose only safe metadata for public creator-channel Drive cards.
-- Original PDF objects remain private and continue to use creator_drive_can_access_file.

create or replace function private.get_creator_channel_drive_materials(
  p_creator_id uuid,
  p_limit integer default 5,
  p_offset integer default 0
)
returns table (
  id uuid,
  folder_id uuid,
  original_filename text,
  mime_type text,
  created_at timestamptz,
  effective_access_policy text,
  total_count bigint
)
language sql
stable
security definer
set search_path = ''
as $function$
  with recursive drive_folder_access as (
    select
      f.id as file_id,
      f.owner_id,
      f.folder_id,
      case f.access_policy
        when 'all_students' then 2
        when 'paid_students' then 1
        else 0
      end::integer as access_rank,
      array[]::uuid[] as visited_folder_ids,
      0::integer as depth
    from public.creator_drive_files f
    where f.owner_id = p_creator_id
      and f.upload_status = 'uploaded'
      and f.mime_type = 'application/pdf'
      and f.access_policy in ('all_students', 'paid_students')

    union all

    select
      chain.file_id,
      chain.owner_id,
      parent.parent_id,
      least(
        chain.access_rank,
        case parent.access_policy
          when 'all_students' then 2
          when 'paid_students' then 1
          else 0
        end
      )::integer,
      chain.visited_folder_ids || parent.id,
      chain.depth + 1
    from drive_folder_access chain
    join public.creator_drive_folders parent
      on parent.id = chain.folder_id
     and parent.owner_id = chain.owner_id
    where chain.folder_id is not null
      and chain.depth < 20
      and not (parent.id = any(chain.visited_folder_ids))
  ),
  resolved_access as (
    select chain.file_id, min(chain.access_rank)::integer as access_rank
    from drive_folder_access chain
    where chain.folder_id is null
    group by chain.file_id
  ),
  channel_documents as (
    select
      f.id,
      f.folder_id,
      f.original_filename,
      f.mime_type,
      f.created_at,
      case access.access_rank
        when 1 then 'paid_students'
        else 'all_students'
      end::text as effective_access_policy
    from public.creator_drive_files f
    join resolved_access access on access.file_id = f.id
    where f.owner_id = p_creator_id
      and f.upload_status = 'uploaded'
      and f.mime_type = 'application/pdf'
      and access.access_rank in (1, 2)
  )
  select
    document.id,
    document.folder_id,
    document.original_filename,
    document.mime_type,
    document.created_at,
    document.effective_access_policy,
    count(*) over()::bigint
  from channel_documents document
  where auth.uid() is not null
  order by document.created_at desc, document.id asc
  limit greatest(1, least(coalesce(p_limit, 5), 20))
  offset greatest(coalesce(p_offset, 0), 0);
$function$;

revoke all on function private.get_creator_channel_drive_materials(uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function private.get_creator_channel_drive_materials(uuid, integer, integer)
  to authenticated;

create or replace function public.get_creator_channel_drive_materials(
  p_creator_id uuid,
  p_limit integer default 5,
  p_offset integer default 0
)
returns table (
  id uuid,
  folder_id uuid,
  original_filename text,
  mime_type text,
  created_at timestamptz,
  effective_access_policy text,
  total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select *
  from private.get_creator_channel_drive_materials(p_creator_id, p_limit, p_offset);
$function$;

revoke all on function public.get_creator_channel_drive_materials(uuid, integer, integer)
  from public, anon;
grant execute on function public.get_creator_channel_drive_materials(uuid, integer, integer)
  to authenticated;

create or replace function private.get_creator_channel_drive_material(
  p_file_id uuid
)
returns table (
  id uuid,
  owner_id uuid,
  original_filename text,
  mime_type text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  with recursive drive_folder_access as (
    select
      f.id as file_id,
      f.owner_id,
      f.folder_id,
      case f.access_policy
        when 'all_students' then 2
        when 'paid_students' then 1
        else 0
      end::integer as access_rank,
      array[]::uuid[] as visited_folder_ids,
      0::integer as depth
    from public.creator_drive_files f
    where f.id = p_file_id
      and f.upload_status = 'uploaded'
      and f.mime_type = 'application/pdf'
      and f.access_policy in ('all_students', 'paid_students')

    union all

    select
      chain.file_id,
      chain.owner_id,
      parent.parent_id,
      least(
        chain.access_rank,
        case parent.access_policy
          when 'all_students' then 2
          when 'paid_students' then 1
          else 0
        end
      )::integer,
      chain.visited_folder_ids || parent.id,
      chain.depth + 1
    from drive_folder_access chain
    join public.creator_drive_folders parent
      on parent.id = chain.folder_id
     and parent.owner_id = chain.owner_id
    where chain.folder_id is not null
      and chain.depth < 20
      and not (parent.id = any(chain.visited_folder_ids))
  ),
  resolved_access as (
    select chain.file_id, min(chain.access_rank)::integer as access_rank
    from drive_folder_access chain
    where chain.folder_id is null
    group by chain.file_id
  )
  select f.id, f.owner_id, f.original_filename, f.mime_type, f.created_at
  from public.creator_drive_files f
  join resolved_access access on access.file_id = f.id
  where f.id = p_file_id
    and f.upload_status = 'uploaded'
    and f.mime_type = 'application/pdf'
    and access.access_rank = 1
    and auth.uid() is not null;
$function$;

revoke all on function private.get_creator_channel_drive_material(uuid)
  from public, anon, authenticated;
grant execute on function private.get_creator_channel_drive_material(uuid)
  to authenticated;

create or replace function public.get_creator_channel_drive_material(
  p_file_id uuid
)
returns table (
  id uuid,
  owner_id uuid,
  original_filename text,
  mime_type text,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select *
  from private.get_creator_channel_drive_material(p_file_id);
$function$;

revoke all on function public.get_creator_channel_drive_material(uuid)
  from public, anon;
grant execute on function public.get_creator_channel_drive_material(uuid)
  to authenticated;

comment on function public.get_creator_channel_drive_materials(uuid, integer, integer) is
  'Returns channel-visible PDF metadata only. It never exposes object_path or any Storage URL; source access remains governed by Drive RLS.';
comment on function public.get_creator_channel_drive_material(uuid) is
  'Returns safe metadata for one Premium Drive PDF. The PDF source remains private and must be accessed through Drive authorization.';
