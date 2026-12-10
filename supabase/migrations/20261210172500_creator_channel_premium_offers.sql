alter table public.profiles
  add column if not exists creator_premium_monthly_price_cop integer;

alter table public.profiles
  drop constraint if exists profiles_creator_premium_monthly_price_cop_check;

alter table public.profiles
  add constraint profiles_creator_premium_monthly_price_cop_check
  check (
    creator_premium_monthly_price_cop is null
    or creator_premium_monthly_price_cop between 1000 and 500000
  );

comment on column public.profiles.creator_premium_monthly_price_cop is
  'Precio mensual en COP de la suscripción Premium al canal del profesor. NULL significa que aún no está configurado.';

create or replace function private.update_my_creator_premium_monthly_price(
  p_monthly_price_cop integer
)
returns boolean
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

  if p_monthly_price_cop is not null
     and p_monthly_price_cop not between 1000 and 500000 then
    raise exception 'creator_premium_price_out_of_range' using errcode = '22023';
  end if;

  update public.profiles
  set creator_premium_monthly_price_cop = p_monthly_price_cop
  where id = v_user;

  return found;
end;
$function$;

revoke all on function private.update_my_creator_premium_monthly_price(integer)
  from public, anon, authenticated;
grant execute on function private.update_my_creator_premium_monthly_price(integer)
  to authenticated;

create or replace function public.update_my_creator_premium_monthly_price(
  p_monthly_price_cop integer
)
returns boolean
language sql
security invoker
set search_path = ''
as $function$
  select private.update_my_creator_premium_monthly_price(p_monthly_price_cop);
$function$;

revoke all on function public.update_my_creator_premium_monthly_price(integer)
  from public, anon;
grant execute on function public.update_my_creator_premium_monthly_price(integer)
  to authenticated;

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
  with premium_videos as (
    select c.id, c.subject
    from public.creator_contents c
    where c.owner_id = p_creator_id
      and c.content_type = 'course'
      and c.access_type = 'premium'
      and c.publication_status = 'published'
      and c.visibility = 'public'
  ),
  premium_materials as (
    select c.id, c.material_type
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
      select 1
      from premium_videos
      union all
      select 1
      from premium_materials
    );
$function$;

revoke all on function private.get_creator_channel_premium_summary(uuid)
  from public, anon, authenticated;
grant execute on function private.get_creator_channel_premium_summary(uuid)
  to authenticated;

create or replace function public.get_creator_channel_premium_summary(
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
security invoker
set search_path = ''
as $function$
  select *
  from private.get_creator_channel_premium_summary(p_creator_id);
$function$;

revoke all on function public.get_creator_channel_premium_summary(uuid)
  from public, anon;
grant execute on function public.get_creator_channel_premium_summary(uuid)
  to authenticated;
