-- MIGUEL: deterministic join-raid detection and temporary new-account containment.
-- This is a server-side safety layer, not an automatic ban system.
-- It stores no IP addresses, email addresses, message bodies or user-agent data.

begin;

alter table public.community_bot_messages
  drop constraint if exists community_bot_messages_bot_key_check;

alter table public.community_bot_messages
  add constraint community_bot_messages_bot_key_check
  check (bot_key in ('keruv', 'rafael', 'miguel'));

-- Only the platform owner can inspect MIGUEL's security incidents.
-- Rafael notices remain visible only to members who can read their channel.
drop policy if exists community_bot_messages_read_guardian_scoped
  on public.community_bot_messages;

create policy community_bot_messages_read_guardian_scoped
  on public.community_bot_messages
  for select
  to authenticated
  using (
    private.is_platform_admin()
    or (
      bot_key = 'rafael'
      and private.is_community_enabled()
      and not private.is_community_kicked()
      and exists (
        select 1
        from public.community_channels channel
        where channel.id = community_bot_messages.channel_id
          and not channel.is_archived
          and private.has_space_permission(channel.space_id, 'view_channels')
          and (
            not channel.is_private
            or private.can_view_private_community_channel(channel.space_id)
          )
      )
    )
    or (
      bot_key = 'miguel'
      and command_key in (
        'raid_protection',
        'admin_change_burst',
        'admin_change_burst_updated',
        'urgent_containment'
      )
      and private.is_community_enabled()
      and not private.is_community_kicked()
      and exists (
        select 1
        from public.community_channels channel
        where channel.id = community_bot_messages.channel_id
          and not channel.is_archived
          and not channel.is_private
          and (
            channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
            or channel.space_id is null
          )
      )
      and (
        (community_bot_messages.metadata ->> 'target_user_id') = (select auth.uid())::text
        or exists (
          select 1
          from public.community_member_roles member_role
          where member_role.user_id = (select auth.uid())
            and member_role.role_key in ('administrador', 'moderador')
        )
      )
    )
  );

create table if not exists private.community_miguel_join_events (
  user_id uuid primary key references auth.users(id) on delete cascade,
  joined_at timestamptz not null default clock_timestamp()
);

create index if not exists community_miguel_join_events_joined_idx
  on private.community_miguel_join_events (joined_at desc);

alter table private.community_miguel_join_events enable row level security;
revoke all on table private.community_miguel_join_events
  from public, anon, authenticated, service_role;

create table if not exists private.community_miguel_incidents (
  id uuid primary key default gen_random_uuid(),
  incident_key text not null check (incident_key in ('join_raid')),
  severity text not null check (severity in ('medium', 'high')),
  status text not null default 'active' check (status in ('active', 'resolved', 'expired')),
  observed_count integer not null check (observed_count >= 0),
  threshold_count integer not null check (threshold_count >= 1),
  window_seconds integer not null check (window_seconds between 30 and 3600),
  started_at timestamptz not null default clock_timestamp(),
  last_signal_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  resolution text,
  evidence jsonb not null default '{}'::jsonb
    check (jsonb_typeof(evidence) = 'object' and pg_column_size(evidence) <= 4096),
  created_at timestamptz not null default clock_timestamp(),
  constraint community_miguel_incidents_resolution_length
    check (resolution is null or char_length(resolution) between 3 and 500)
);

create unique index if not exists community_miguel_one_active_incident_per_key
  on private.community_miguel_incidents (incident_key)
  where status = 'active';

create index if not exists community_miguel_incidents_created_idx
  on private.community_miguel_incidents (created_at desc);

alter table private.community_miguel_incidents enable row level security;
revoke all on table private.community_miguel_incidents
  from public, anon, authenticated, service_role;

comment on table private.community_miguel_join_events is
  'Short-lived, minimal join activity window for deterministic raid detection. Contains account IDs and timestamps only.';
comment on table private.community_miguel_incidents is
  'Founder-private security incident log. MIGUEL contains suspected join raids without automatically banning accounts.';

create or replace function private.miguel_track_community_join()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := clock_timestamp();
  v_account_created_at timestamptz;
  v_join_count integer := 0;
  v_incident_already_active boolean := false;
  v_incident_id uuid;
  v_channel_id uuid;
begin
  if not private.is_community_enabled() then
    return new;
  end if;

  -- Serialize the short rolling-window count so simultaneous sign-ups cannot
  -- all observe a pre-threshold snapshot and slip through together.
  perform pg_advisory_xact_lock(731204, 99177);

  select users.created_at
    into v_account_created_at
  from auth.users users
  where users.id = new.user_id;

  -- Only newly created accounts contribute to the join-raid signal.
  -- Existing accounts and normal returning members are not counted.
  if v_account_created_at is null
     or v_account_created_at < v_now - interval '24 hours' then
    return new;
  end if;

  insert into private.community_miguel_join_events (user_id, joined_at)
  values (new.user_id, v_now)
  on conflict (user_id) do update
    set joined_at = excluded.joined_at;

  -- Keep only a short rolling window; no permanent join-history is needed.
  delete from private.community_miguel_join_events
  where joined_at < v_now - interval '10 minutes';

  select count(*)::integer
    into v_join_count
  from private.community_miguel_join_events
  where joined_at >= v_now - interval '2 minutes';

  if v_join_count < 8 then
    return new;
  end if;

  update private.community_miguel_incidents
  set status = 'expired'
  where status = 'active'
    and expires_at <= v_now;

  select exists (
    select 1
    from private.community_miguel_incidents incident
    where incident.incident_key = 'join_raid'
      and incident.status = 'active'
      and incident.expires_at > v_now
  ) into v_incident_already_active;

  insert into private.community_miguel_incidents (
    incident_key, severity, status, observed_count, threshold_count,
    window_seconds, started_at, last_signal_at, expires_at, evidence
  )
  values (
    'join_raid', 'high', 'active', v_join_count, 8,
    120, v_now, v_now, v_now + interval '15 minutes',
    jsonb_build_object(
      'signal', 'new_account_join_burst',
      'observed_accounts', v_join_count,
      'window_seconds', 120,
      'account_age_max_hours', 24,
      'new_account_hold_minutes', 20
    )
  )
  on conflict (incident_key) where status = 'active'
  do update set
    observed_count = greatest(private.community_miguel_incidents.observed_count, excluded.observed_count),
    last_signal_at = excluded.last_signal_at,
    expires_at = greatest(private.community_miguel_incidents.expires_at, excluded.expires_at),
    evidence = excluded.evidence
  returning id into v_incident_id;

  -- Send a private system alert to the platform owner, not to the public chat.
  -- If the global General channel is unavailable, the incident remains in the
  -- private incident table and can still be retrieved through the status RPC.
  if not v_incident_already_active then
    select channel.id
      into v_channel_id
    from public.community_channels channel
    where channel.slug = 'general'
      and (
        channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
        or channel.space_id is null
      )
      and not channel.is_archived
    order by channel.created_at asc
    limit 1;

    if v_channel_id is not null then
      insert into public.community_bot_messages (
        channel_id, bot_key, command_key, body, metadata
      )
      values (
        v_channel_id,
        'miguel',
        'raid_protection',
        'MIGUEL detectó una concentración inusual de cuentas recién creadas. La protección temporal para cuentas nuevas está activa.',
        jsonb_build_object(
          'tone', 'security',
          'title', 'Posible ataque de incorporación',
          'description', 'Se detectó una llegada anormal de cuentas nuevas en un intervalo corto. PeakScore activó una contención temporal para cuentas recién creadas mientras el Founder revisa el incidente. Los miembros establecidos pueden seguir participando con normalidad.',
          'fields', jsonb_build_array(
            jsonb_build_object('label', 'Cuentas nuevas detectadas', 'value', v_join_count::text),
            jsonb_build_object('label', 'Ventana observada', 'value', '2 minutos'),
            jsonb_build_object('label', 'Contención', 'value', '15 minutos'),
            jsonb_build_object('label', 'Alcance', 'value', 'Solo cuentas creadas recientemente')
          ),
          'incident_id', v_incident_id,
          'footer', 'MIGUEL · Seguridad de PeakScore · Aviso privado para el Founder'
        )
      );
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function private.miguel_track_community_join()
  from public, anon, authenticated, service_role;

drop trigger if exists community_member_profiles_miguel_join_signal
  on public.community_member_profiles;
create trigger community_member_profiles_miguel_join_signal
after insert on public.community_member_profiles
for each row
execute function private.miguel_track_community_join();

create or replace function private.miguel_guard_new_member_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_account_created_at timestamptz;
  v_now timestamptz := clock_timestamp();
  v_is_trusted_staff boolean := false;
  v_raid_active boolean := false;
begin
  if v_actor is null then
    return new;
  end if;

  if tg_table_name in ('community_reactions', 'community_message_poll_votes') then
    v_actor := new.user_id;
  else
    v_actor := new.author_id;
  end if;

  if v_actor is null or v_actor is distinct from auth.uid() then
    raise exception using
      errcode = '42501',
      message = 'MIGUEL_INVALID_ACTIVITY_ACTOR';
  end if;

  select exists (
    select 1
    from public.community_member_roles member_role
    where member_role.user_id = v_actor
      and member_role.role_key in ('fundador', 'administrador', 'moderador', 'profesor', 'docente')
  ) into v_is_trusted_staff;

  if v_is_trusted_staff then
    return new;
  end if;

  -- The hold is limited to the global community. Private school/class spaces
  -- keep their own membership and access policies.
  if tg_table_name = 'community_messages' then
    if not exists (
      select 1 from public.community_channels channel
      where channel.id = new.channel_id
        and (
        channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
        or channel.space_id is null
      )
        and not channel.is_archived
    ) then
      return new;
    end if;
  else
    if tg_table_name in ('community_message_comments', 'community_reactions') then
      if not exists (
        select 1
        from public.community_messages message
        join public.community_channels channel on channel.id = message.channel_id
        where message.id = new.message_id
          and (
        channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
        or channel.space_id is null
      )
          and not channel.is_archived
      ) then
        return new;
      end if;
    elsif tg_table_name = 'community_message_poll_votes' then
      if not exists (
        select 1
        from public.community_message_polls poll
        join public.community_channels channel on channel.id = poll.channel_id
        where poll.id = new.poll_id
          and (
        channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
        or channel.space_id is null
      )
          and not channel.is_archived
      ) then
        return new;
      end if;
    end if;
  end if;

  select users.created_at
    into v_account_created_at
  from auth.users users
  where users.id = v_actor;

  if v_account_created_at is null
     or v_account_created_at < v_now - interval '20 minutes' then
    return new;
  end if;

  select exists (
    select 1
    from private.community_miguel_incidents incident
    where incident.incident_key = 'join_raid'
      and incident.status = 'active'
      and incident.expires_at > v_now
  ) into v_raid_active;

  if v_raid_active then
    raise exception using
      errcode = 'P0001',
      message = 'MIGUEL_RAID_NEW_MEMBER_HOLD';
  end if;

  return new;
end;
$function$;

revoke all on function private.miguel_guard_new_member_activity()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_00_miguel_raid_guard
  on public.community_messages;
create trigger community_messages_00_miguel_raid_guard
before insert or update of body on public.community_messages
for each row
execute function private.miguel_guard_new_member_activity();

drop trigger if exists community_comments_00_miguel_raid_guard
  on public.community_message_comments;
create trigger community_comments_00_miguel_raid_guard
before insert or update of body on public.community_message_comments
for each row
execute function private.miguel_guard_new_member_activity();

drop trigger if exists community_reactions_00_miguel_raid_guard
  on public.community_reactions;
create trigger community_reactions_00_miguel_raid_guard
before insert on public.community_reactions
for each row
execute function private.miguel_guard_new_member_activity();

drop trigger if exists community_poll_votes_00_miguel_raid_guard
  on public.community_message_poll_votes;
create trigger community_poll_votes_00_miguel_raid_guard
before insert on public.community_message_poll_votes
for each row
execute function private.miguel_guard_new_member_activity();

create or replace function public.get_miguel_security_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_incident jsonb;
  v_new_members integer := 0;
  v_active boolean := false;
begin
  if not private.is_platform_admin() then
    raise exception 'Only the platform owner can inspect MIGUEL security status'
      using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', incident.id,
    'severity', incident.severity,
    'status', incident.status,
    'observed_count', incident.observed_count,
    'threshold_count', incident.threshold_count,
    'window_seconds', incident.window_seconds,
    'started_at', incident.started_at,
    'last_signal_at', incident.last_signal_at,
    'expires_at', incident.expires_at,
    'evidence', incident.evidence
  )
  into v_incident
  from private.community_miguel_incidents incident
  where incident.incident_key = 'join_raid'
    and incident.status = 'active'
    and incident.expires_at > clock_timestamp()
  order by incident.started_at desc
  limit 1;

  v_active := v_incident is not null;

  select count(*)::integer
    into v_new_members
  from private.community_miguel_join_events
  where joined_at >= clock_timestamp() - interval '10 minutes';

  return jsonb_build_object(
    'guardian', 'miguel',
    'raid_protection_active', v_active,
    'active_incident', v_incident,
    'new_accounts_last_10_minutes', v_new_members,
    'join_raid_threshold', 8,
    'join_raid_window_seconds', 120,
    'containment_minutes', 15,
    'new_account_age_minutes', 20,
    'automatically_bans_members', false
  );
end;
$function$;

revoke all on function public.get_miguel_security_status() from public, anon;
grant execute on function public.get_miguel_security_status() to authenticated;

create or replace function public.resolve_miguel_security_incident(
  p_incident_id uuid,
  p_resolution text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_resolution text := btrim(coalesce(p_resolution, ''));
begin
  if not private.is_platform_admin() then
    raise exception 'Only the platform owner can resolve MIGUEL incidents'
      using errcode = '42501';
  end if;

  if p_incident_id is null or char_length(v_resolution) < 3 or char_length(v_resolution) > 500 then
    raise exception 'Invalid MIGUEL incident or resolution'
      using errcode = '22023';
  end if;

  update private.community_miguel_incidents
  set status = 'resolved',
      resolved_at = clock_timestamp(),
      resolved_by = auth.uid(),
      resolution = v_resolution
  where id = p_incident_id
    and status = 'active';

  return found;
end;
$function$;

revoke all on function public.resolve_miguel_security_incident(uuid, text)
  from public, anon;
grant execute on function public.resolve_miguel_security_incident(uuid, text)
  to authenticated;

commit;
;
