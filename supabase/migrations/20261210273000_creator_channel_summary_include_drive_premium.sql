-- Include Premium PDFs from the professor Drive in the channel's Premium offer.
-- Only uploaded PDFs whose effective file + ancestor-folder policy is paid_students
-- count as Premium; any professor_only ancestor excludes the document.

create or replace function private.get_creator_channel_premium_summary(
  p_creator_id uuid
)
returns table (
  premium_video_count bigint,
  premium_material_count bigint,
  premium_material_breakdown jsonb,
  premium_subjects text[],
  monthly_price_cop integer
)
language sql
stable
security definer
set search_path = ''
as $function$
  with recursive premium_videos as (
    select c.id, c.subject
    from public.creator_contents c
    where c.owner_id = p_creator_id
      and c.content_type = 'course'
      and c.access_type = 'premium'
      and c.publication_status = 'published'
      and c.visibility = 'public'
  ),
  premium_creator_materials as (
    select c.id, coalesce(c.material_type, 'Material de apoyo') as material_type
    from public.creator_contents c
    where c.owner_id = p_creator_id
      and c.content_type = 'material'
      and c.access_type = 'premium'
      and c.publication_status = 'published'
      and c.visibility = 'public'
      and exists (
        select 1
        from public.creator_content_assets a
        where a.content_id = c.id
          and a.owner_id = c.owner_id
          and a.asset_type = 'material_file'
          and a.upload_status = 'uploaded'
      )
  ),
  drive_folder_access as (
    select
      f.id as file_id,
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

    union all

    select
      chain.file_id,
      parent.parent_id,
      least(
        chain.access_rank,
        case parent.access_policy
          when 'all_students' then 2
          when 'paid_students' then 1
          else 0
        end
      )::integer as access_rank,
      chain.visited_folder_ids || parent.id,
      chain.depth + 1
    from drive_folder_access chain
    join public.creator_drive_folders parent
      on parent.id = chain.folder_id
    where chain.folder_id is not null
      and chain.depth < 20
      and not (parent.id = any(chain.visited_folder_ids))
  ),
  resolved_drive_access as (
    select chain.file_id, min(chain.access_rank)::integer as access_rank
    from drive_folder_access chain
    where chain.folder_id is null
    group by chain.file_id
  ),
  premium_drive_materials as (
    select access.file_id as id, 'Documentos de la biblioteca'::text as material_type
    from resolved_drive_access access
    where access.access_rank = 1
  ),
  premium_materials as (
    select id, material_type from premium_creator_materials
    union all
    select id, material_type from premium_drive_materials
  )
  select
    (select count(*)::bigint from premium_videos),
    (select count(*)::bigint from premium_materials),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'type', grouped.material_type,
            'count', grouped.material_count
          )
          order by grouped.material_count desc, grouped.material_type asc
        )
        from (
          select pm.material_type, count(*)::bigint as material_count
          from premium_materials pm
          group by pm.material_type
        ) grouped
      ),
      '[]'::jsonb
    ),
    coalesce(
      (
        select array_agg(distinct pv.subject order by pv.subject)
        from premium_videos pv
      ),
      array[]::text[]
    ),
    (
      select p.creator_premium_monthly_price_cop
      from public.profiles p
      where p.id = p_creator_id
    )
  where auth.uid() is not null
    and exists (
      select 1 from premium_videos
      union all
      select 1 from premium_materials
    );
$function$;

revoke all on function private.get_creator_channel_premium_summary(uuid)
  from public, anon, authenticated;
grant execute on function private.get_creator_channel_premium_summary(uuid)
  to authenticated;
