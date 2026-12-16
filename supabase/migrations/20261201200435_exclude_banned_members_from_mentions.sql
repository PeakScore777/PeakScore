-- Ensure banned or kicked members are absent from mention search and
-- UUID-to-display-name resolution, independently of the profile-table RLS policy.

begin;

create or replace function public.resolve_community_mention_members(
  p_channel_id uuid,
  p_user_ids uuid[]
)
returns table(user_id uuid, full_name text)
language sql
stable
set search_path = ''
as $function$
  select
    member_profile.user_id,
    member_profile.display_name as full_name
  from public.community_channels channel
  join public.community_member_profiles member_profile
    on member_profile.user_id = any(p_user_ids)
  where auth.uid() is not null
    and channel.id = p_channel_id
    and channel.is_archived = false
    and private.can_access_community_space(channel.space_id)
    and private.has_space_permission(channel.space_id,'view_channels')
    and p_user_ids is not null
    and cardinality(p_user_ids) between 1 and 80
    and not private.is_community_member_blocked(member_profile.user_id)
    and (
      channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
      or exists (
        select 1 from public.community_space_members membership
        where membership.space_id = channel.space_id
          and membership.user_id = member_profile.user_id
      )
    )
    and (
      channel.is_private = false
      or private.can_view_private_community_channel(channel.space_id)
    )
  order by member_profile.display_name
  limit 80;
$function$;

create or replace function public.search_community_member_profiles(
  p_channel_id uuid,
  p_query text,
  p_limit integer default 8
)
returns table(user_id uuid, full_name text, avatar_url text, status_text text)
language sql
stable
set search_path = ''
as $function$
  select member_profile.user_id,
    member_profile.display_name as full_name,
    null::text as avatar_url,
    member_profile.status_text
  from public.community_member_profiles as member_profile
  join public.community_channels as channel
    on channel.id = p_channel_id and channel.is_archived = false
   and (
     channel.is_private = false
     or private.is_community_founder()
     or exists (
       select 1 from public.community_member_roles as assigned_role
       where assigned_role.user_id = auth.uid()
         and assigned_role.role_key in ('profesor', 'moderador', 'administrador')
     )
   )
  where auth.uid() is not null
    and not private.is_community_member_blocked(member_profile.user_id)
    and char_length(btrim(coalesce(p_query, ''))) between 0 and 40
    and (
      btrim(coalesce(p_query, '')) = ''
      or left(lower(member_profile.display_name), char_length(btrim(p_query))) = lower(btrim(p_query))
    )
  order by
    (lower(member_profile.display_name) = lower(btrim(coalesce(p_query, '')))) desc,
    member_profile.display_name asc
  limit greatest(1, least(coalesce(p_limit, 8), 8));
$function$;

create or replace function public.search_community_mention_members(
  p_channel_id uuid,
  p_query text,
  p_limit integer default 8
)
returns table(user_id uuid, full_name text, avatar_url text, level integer)
language sql
stable
set search_path = ''
as $function$
  select
    member_profile.user_id,
    member_profile.display_name as full_name,
    null::text as avatar_url,
    null::integer as level
  from public.community_channels as channel
  join public.community_member_profiles as member_profile on true
  where auth.uid() is not null
    and channel.id = p_channel_id
    and channel.is_archived = false
    and not private.is_community_member_blocked(member_profile.user_id)
    and char_length(btrim(coalesce(p_query, ''))) between 1 and 32
    and strpos(lower(member_profile.display_name), lower(btrim(p_query))) > 0
    and (
      channel.is_private = false
      or exists (
        select 1
        from public.community_member_roles as target_role
        where target_role.user_id = member_profile.user_id
          and target_role.role_key in ('profesor', 'moderador', 'administrador')
      )
    )
  order by
    (lower(member_profile.display_name) = lower(btrim(p_query))) desc,
    member_profile.display_name asc
  limit greatest(1, least(coalesce(p_limit, 8), 8));
$function$;

commit;
;
