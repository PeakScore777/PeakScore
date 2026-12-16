-- Private, self-only read of MIGUEL's current new-account containment.
-- Does not expose raid thresholds, incident identifiers or other members' data.

begin;

create or replace function public.get_my_miguel_raid_hold()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_created_at timestamptz;
  v_expires_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if not private.is_community_enabled() then
    return jsonb_build_object('active', false, 'expires_at', null);
  end if;

  select users.created_at
    into v_created_at
  from auth.users users
  where users.id = v_user_id;

  if v_created_at is null or v_created_at < now() - interval '20 minutes'
     or exists (
       select 1
       from public.community_member_roles member_role
       where member_role.user_id = v_user_id
         and member_role.role_key in ('fundador', 'administrador', 'moderador', 'profesor', 'docente')
     ) then
    return jsonb_build_object('active', false, 'expires_at', null);
  end if;

  select incident.expires_at
    into v_expires_at
  from private.community_miguel_incidents incident
  where incident.incident_key = 'join_raid'
    and incident.status = 'active'
    and incident.expires_at > now()
  order by incident.started_at desc
  limit 1;

  return jsonb_build_object(
    'active', v_expires_at is not null,
    'expires_at', v_expires_at
  );
end;
$function$;

revoke all on function public.get_my_miguel_raid_hold()
  from public, anon;
grant execute on function public.get_my_miguel_raid_hold()
  to authenticated;

commit;
;
