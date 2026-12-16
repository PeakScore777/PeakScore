-- A global kick/ban applies to every Community space, including PreICFES.
-- Space-level kicks remain scoped to their own space through the existing predicate.

begin;

create or replace function private.can_access_community_space(p_space_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
    and p_space_id is not null
    and not private.is_community_kicked()
    and exists (
      select 1
      from public.community_spaces space
      where space.id = p_space_id
        and space.is_enabled = true
        and (
          space.visibility = 'public'
          or private.is_community_founder()
          or exists (
            select 1
            from public.community_space_members membership
            where membership.space_id = space.id
              and membership.user_id = auth.uid()
          )
        )
    )
    and not exists (
      select 1
      from private.community_space_restrictions restriction
      where restriction.space_id = p_space_id
        and restriction.user_id = auth.uid()
        and restriction.restriction_type = 'kick'
        and restriction.revoked_at is null
    );
$function$;

comment on function private.can_access_community_space(uuid) is
  'Checks global community restrictions before any space access, then applies membership/visibility and per-space kick rules.';

commit;;
