-- Track real, rendered PDF views and keep each learner's annotations private.
-- A view is recorded only after PDF.js successfully renders page one.

create table if not exists private.creator_drive_file_views (
  file_id uuid not null references public.creator_drive_files(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  first_viewed_at timestamptz not null default pg_catalog.now(),
  last_viewed_at timestamptz not null default pg_catalog.now(),
  view_count bigint not null default 1 check (view_count > 0),
  primary key (file_id, viewer_id)
);

create index if not exists creator_drive_file_views_file_idx
  on private.creator_drive_file_views (file_id, last_viewed_at desc);

revoke all on table private.creator_drive_file_views from public, anon, authenticated;

create table if not exists public.creator_drive_file_annotations (
  file_id uuid not null references public.creator_drive_files(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  annotations jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default pg_catalog.now(),
  primary key (file_id, viewer_id),
  constraint creator_drive_file_annotations_array check (
    pg_catalog.jsonb_typeof(annotations) = 'array'
    and pg_catalog.pg_column_size(annotations) <= 524288
  )
);

create index if not exists creator_drive_file_annotations_updated_idx
  on public.creator_drive_file_annotations (viewer_id, updated_at desc);

alter table public.creator_drive_file_annotations enable row level security;

revoke all on public.creator_drive_file_annotations from public, anon, authenticated;
grant select, insert, update, delete on public.creator_drive_file_annotations to authenticated;

drop policy if exists creator_drive_file_annotations_read_own_accessible on public.creator_drive_file_annotations;
create policy creator_drive_file_annotations_read_own_accessible
on public.creator_drive_file_annotations for select to authenticated
using (
  viewer_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_drive_files f
    where f.id = creator_drive_file_annotations.file_id
      and f.upload_status = 'uploaded'
      and f.mime_type = 'application/pdf'
      and (
        f.owner_id = (select auth.uid())
        or (
          f.folder_id is not null
          and private.creator_drive_can_access_folder(f.folder_id, (select auth.uid()))
        )
      )
  )
);

drop policy if exists creator_drive_file_annotations_insert_own_accessible on public.creator_drive_file_annotations;
create policy creator_drive_file_annotations_insert_own_accessible
on public.creator_drive_file_annotations for insert to authenticated
with check (
  viewer_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_drive_files f
    where f.id = creator_drive_file_annotations.file_id
      and f.upload_status = 'uploaded'
      and f.mime_type = 'application/pdf'
      and (
        f.owner_id = (select auth.uid())
        or (
          f.folder_id is not null
          and private.creator_drive_can_access_folder(f.folder_id, (select auth.uid()))
        )
      )
  )
);

drop policy if exists creator_drive_file_annotations_update_own_accessible on public.creator_drive_file_annotations;
create policy creator_drive_file_annotations_update_own_accessible
on public.creator_drive_file_annotations for update to authenticated
using (
  viewer_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_drive_files f
    where f.id = creator_drive_file_annotations.file_id
      and f.upload_status = 'uploaded'
      and f.mime_type = 'application/pdf'
      and (
        f.owner_id = (select auth.uid())
        or (
          f.folder_id is not null
          and private.creator_drive_can_access_folder(f.folder_id, (select auth.uid()))
        )
      )
  )
)
with check (
  viewer_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_drive_files f
    where f.id = creator_drive_file_annotations.file_id
      and f.upload_status = 'uploaded'
      and f.mime_type = 'application/pdf'
      and (
        f.owner_id = (select auth.uid())
        or (
          f.folder_id is not null
          and private.creator_drive_can_access_folder(f.folder_id, (select auth.uid()))
        )
      )
  )
);

drop policy if exists creator_drive_file_annotations_delete_own_accessible on public.creator_drive_file_annotations;
create policy creator_drive_file_annotations_delete_own_accessible
on public.creator_drive_file_annotations for delete to authenticated
using (
  viewer_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_drive_files f
    where f.id = creator_drive_file_annotations.file_id
      and f.upload_status = 'uploaded'
      and f.mime_type = 'application/pdf'
      and (
        f.owner_id = (select auth.uid())
        or (
          f.folder_id is not null
          and private.creator_drive_can_access_folder(f.folder_id, (select auth.uid()))
        )
      )
  )
);

create or replace function public.record_creator_drive_file_view(p_file_id uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_owner uuid;
  v_folder uuid;
  v_count bigint := 0;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if p_file_id is null then
    raise exception 'drive_file_not_found' using errcode = 'P0002';
  end if;

  select f.owner_id, f.folder_id
    into v_owner, v_folder
  from public.creator_drive_files f
  where f.id = p_file_id
    and f.upload_status = 'uploaded'
    and f.mime_type = 'application/pdf';

  if not found then
    raise exception 'drive_file_not_found' using errcode = 'P0002';
  end if;

  if v_owner <> v_user then
    if v_folder is null
      or not private.creator_drive_can_access_folder(v_folder, v_user) then
      raise exception 'drive_file_access_denied' using errcode = '42501';
    end if;

    insert into private.creator_drive_file_views (
      file_id, viewer_id, first_viewed_at, last_viewed_at, view_count
    )
    values (p_file_id, v_user, pg_catalog.now(), pg_catalog.now(), 1)
    on conflict (file_id, viewer_id) do update
    set view_count = private.creator_drive_file_views.view_count
          + case
              when private.creator_drive_file_views.last_viewed_at
                < pg_catalog.now() - interval '30 minutes'
              then 1
              else 0
            end,
        last_viewed_at = pg_catalog.now();
  end if;

  select coalesce(pg_catalog.sum(v.view_count), 0)::bigint
    into v_count
  from private.creator_drive_file_views v
  where v.file_id = p_file_id;

  return v_count;
end;
$function$;

create or replace function public.get_creator_drive_file_view_counts(p_file_ids uuid[])
returns table(file_id uuid, view_count bigint, unique_viewers bigint)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if pg_catalog.cardinality(coalesce(p_file_ids, array[]::uuid[])) > 1000 then
    raise exception 'drive_view_count_batch_too_large' using errcode = '22023';
  end if;

  return query
  select
    f.id,
    coalesce(pg_catalog.sum(v.view_count), 0)::bigint,
    pg_catalog.count(v.viewer_id)::bigint
  from public.creator_drive_files f
  left join private.creator_drive_file_views v on v.file_id = f.id
  where f.id = any(coalesce(p_file_ids, array[]::uuid[]))
    and f.owner_id = v_user
    and f.upload_status = 'uploaded'
  group by f.id;
end;
$function$;

revoke all on function public.record_creator_drive_file_view(uuid) from public, anon, authenticated;
revoke all on function public.get_creator_drive_file_view_counts(uuid[]) from public, anon, authenticated;
grant execute on function public.record_creator_drive_file_view(uuid) to authenticated;
grant execute on function public.get_creator_drive_file_view_counts(uuid[]) to authenticated;
;
