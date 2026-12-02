-- MIGUEL phase 2: configurable channel slowmode and suspicious admin-change detection.
-- This migration intentionally does not pause PreICFES invitations or DMs:
-- current membership invitations are scoped to PreICFES spaces, and no DM schema exists.

begin;

-- Preserve the existing audit vocabulary. Earlier phase-1 drafts used a short
-- allow-list that would reject legitimate historical actions in this table.
alter table private.community_security_audit
  drop constraint if exists community_security_audit_action_key_check;
alter table private.community_security_audit
  add constraint community_security_audit_action_key_check
  check (action_key ~ '^[a-z][a-z0-9_]{2,63}$');

alter table private.community_miguel_incidents
  drop constraint if exists community_miguel_incidents_incident_key_check;
alter table private.community_miguel_incidents
  add constraint community_miguel_incidents_incident_key_check
  check (incident_key in ('join_raid', 'admin_change_burst'));

create index if not exists community_security_audit_actor_created_idx
  on private.community_security_audit (actor_user_id, created_at desc);

-- Discord-style slowmode is opt-in per channel. 0 means disabled.
alter table public.community_channels
  add column if not exists slowmode_seconds integer not null default 0;

do $block$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint constraint_row
    where constraint_row.conrelid = 'public.community_channels'::regclass
      and constraint_row.conname = 'community_channels_slowmode_seconds_check'
  ) then
    alter table public.community_channels
      add constraint community_channels_slowmode_seconds_check
      check (slowmode_seconds between 0 and 21600);
  end if;
end;
$block$;

create index if not exists community_messages_channel_author_created_idx
  on public.community_messages (channel_id, author_id, created_at desc);

create or replace function public.set_community_channel_slowmode(
  p_channel_id uuid,
  p_slowmode_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_previous_seconds integer;
begin
  if auth.uid() is null or not private.is_community_founder() then
    raise exception 'Only the Founder can configure channel slowmode'
      using errcode = '42501';
  end if;

  if p_channel_id is null
     or p_slowmode_seconds is null
     or p_slowmode_seconds not between 0 and 21600 then
    raise exception 'Slowmode must be between 0 and 21600 seconds'
      using errcode = '22023';
  end if;

  select channel.slowmode_seconds
    into v_previous_seconds
  from public.community_channels channel
  where channel.id = p_channel_id
    and channel.is_archived = false
  for update;

  if not found then
    raise exception 'Channel not found or archived'
      using errcode = '22023';
  end if;

  if v_previous_seconds is distinct from p_slowmode_seconds then
    update public.community_channels
    set slowmode_seconds = p_slowmode_seconds
    where id = p_channel_id;

    insert into private.community_security_audit (
      actor_user_id, action_key, details
    )
    values (
      auth.uid(),
      'channel_slowmode_updated',
      jsonb_build_object(
        'channel_id', p_channel_id,
        'previous_seconds', v_previous_seconds,
        'slowmode_seconds', p_slowmode_seconds
      )
    );
  end if;

  return true;
end;
$function$;

revoke all on function public.set_community_channel_slowmode(uuid, integer)
  from public, anon;
grant execute on function public.set_community_channel_slowmode(uuid, integer)
  to authenticated;

comment on function public.set_community_channel_slowmode(uuid, integer) is
  'Founder-only per-channel slowmode setting. Uses the private security audit and does not change message permissions.';

create or replace function private.enforce_community_channel_slowmode()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_slowmode_seconds integer := 0;
  v_last_message_at timestamptz;
  v_retry_after integer := 0;
  v_now timestamptz;
begin
  -- Trusted system messages without a user JWT are not subject to member slowmode.
  if v_actor is null then
    return new;
  end if;

  if new.author_id is distinct from v_actor then
    raise exception 'COMMUNITY_INVALID_MESSAGE_ACTOR'
      using errcode = '42501';
  end if;

  select channel.slowmode_seconds
    into v_slowmode_seconds
  from public.community_channels channel
  where channel.id = new.channel_id
    and channel.is_archived = false;

  if coalesce(v_slowmode_seconds, 0) <= 0 then
    return new;
  end if;

  -- Staff can moderate and respond without being slowed down.
  if exists (
    select 1
    from public.community_member_roles member_role
    where member_role.user_id = v_actor
      and member_role.role_key in ('fundador', 'administrador', 'moderador', 'profesor', 'docente')
  ) then
    return new;
  end if;

  -- Serialize sends from the same account in the same channel to close races
  -- where simultaneous requests could otherwise pass the time check together.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'peakscore-community-slowmode:' || new.channel_id::text || ':' || v_actor::text,
      0
    )
  );

  v_now := clock_timestamp();

  select max(message.created_at)
    into v_last_message_at
  from public.community_messages message
  where message.channel_id = new.channel_id
    and message.author_id = v_actor;

  if v_last_message_at is not null then
    v_retry_after := pg_catalog.ceil(
      extract(epoch from (
        v_last_message_at
        + pg_catalog.make_interval(secs => v_slowmode_seconds::double precision)
        - v_now
      ))
    )::integer;

    if v_retry_after > 0 then
      raise exception using
        errcode = 'P0001',
        message = 'COMMUNITY_CHANNEL_SLOWMODE:' || v_retry_after::text;
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function private.enforce_community_channel_slowmode()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_09_miguel_slowmode_guard
  on public.community_messages;
create trigger community_messages_09_miguel_slowmode_guard
before insert on public.community_messages
for each row
execute function private.enforce_community_channel_slowmode();

comment on function private.enforce_community_channel_slowmode() is
  'Enforces per-channel slowmode in PostgreSQL with an advisory lock per member/channel. Trusted staff and trusted system messages are exempt.';

-- Watch only high-impact administrative operations. Rafael's automated actions
-- are excluded so normal moderation escalations do not look like admin abuse.
create or replace function private.miguel_watch_admin_change_burst()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_change_count integer := 0;
  v_active_incident boolean := false;
  v_incident_id uuid;
  v_channel_id uuid;
  v_action_keys jsonb;
  v_now timestamptz := clock_timestamp();
begin
  if new.actor_user_id is null
     or coalesce(new.details ->> 'automated', 'false') = 'true'
     or new.action_key not in (
       'founder_role_assigned',
       'founder_role_revoked',
       'member_banned',
       'member_kicked',
       'member_timed_out',
       'member_restriction_cleared',
       'role_grant',
       'role_revoke',
       'role_catalog_deleted',
       'role_catalog_create',
       'role_catalog_update',
       'channel_archived',
       'channel_create',
       'channel_update',
       'channel_slowmode_updated',
       'preicfes_channel_archived',
       'preicfes_channel_create',
       'preicfes_channel_update',
       'community_space_archived'
     ) then
    return new;
  end if;

  -- One short global lock prevents two administrators opening duplicate alerts
  -- at the same instant. This trigger runs only for rare admin writes.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('peakscore-community-miguel-admin-change-burst', 0)
  );

  select count(*)::integer
    into v_change_count
  from private.community_security_audit audit_event
  where audit_event.actor_user_id = new.actor_user_id
    and audit_event.created_at >= v_now - interval '2 minutes'
    and audit_event.action_key in (
      'founder_role_assigned',
      'founder_role_revoked',
      'member_banned',
      'member_kicked',
      'member_timed_out',
      'member_restriction_cleared',
      'role_grant',
      'role_revoke',
      'role_catalog_deleted',
      'role_catalog_create',
      'role_catalog_update',
      'channel_archived',
      'channel_create',
      'channel_update',
      'channel_slowmode_updated',
      'preicfes_channel_archived',
      'preicfes_channel_create',
      'preicfes_channel_update',
      'community_space_archived'
    );

  if v_change_count < 6 then
    return new;
  end if;

  update private.community_miguel_incidents
  set status = 'expired'
  where status = 'active'
    and expires_at <= v_now;

  select exists (
    select 1
    from private.community_miguel_incidents incident
    where incident.incident_key = 'admin_change_burst'
      and incident.status = 'active'
      and incident.expires_at > v_now
  ) into v_active_incident;

  if v_active_incident then
    return new;
  end if;

  select coalesce(jsonb_agg(audit_event.action_key order by audit_event.created_at), '[]'::jsonb)
    into v_action_keys
  from private.community_security_audit audit_event
  where audit_event.actor_user_id = new.actor_user_id
    and audit_event.created_at >= v_now - interval '2 minutes'
    and audit_event.action_key in (
      'founder_role_assigned',
      'founder_role_revoked',
      'member_banned',
      'member_kicked',
      'member_timed_out',
      'member_restriction_cleared',
      'role_grant',
      'role_revoke',
      'role_catalog_deleted',
      'role_catalog_create',
      'role_catalog_update',
      'channel_archived',
      'channel_create',
      'channel_update',
      'channel_slowmode_updated',
      'preicfes_channel_archived',
      'preicfes_channel_create',
      'preicfes_channel_update',
      'community_space_archived'
    );

  insert into private.community_miguel_incidents (
    incident_key, severity, status, observed_count, threshold_count,
    window_seconds, started_at, last_signal_at, expires_at, evidence
  )
  values (
    'admin_change_burst',
    'medium',
    'active',
    v_change_count,
    6,
    120,
    v_now,
    v_now,
    v_now + interval '15 minutes',
    jsonb_build_object(
      'signal', 'admin_change_burst',
      'actor_user_id', new.actor_user_id,
      'action_keys', v_action_keys,
      'observed_count', v_change_count,
      'window_seconds', 120
    )
  )
  returning id into v_incident_id;

  -- Use the global General channel when available; the audit and dashboard
  -- remain authoritative if the channel has been renamed or archived.
  select channel.id
    into v_channel_id
  from public.community_channels channel
  where channel.slug = 'general'
    and channel.is_archived = false
    and (
      channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
      or channel.space_id is null
    )
  order by channel.created_at asc
  limit 1;

  if v_channel_id is not null then
    insert into public.community_bot_messages (
      channel_id, bot_key, command_key, body, metadata
    )
    values (
      v_channel_id,
      'miguel',
      'admin_change_burst',
      'MIGUEL detectó una ráfaga inusual de cambios administrativos. El Founder debe revisar la auditoría privada.',
      jsonb_build_object(
        'tone', 'security',
        'title', 'Actividad administrativa inusual',
        'description', 'Se registraron seis o más operaciones administrativas sensibles en una ventana de dos minutos. No se bloqueó ni revirtió ninguna acción automáticamente.',
        'fields', jsonb_build_array(
          jsonb_build_object('label', 'Cambios detectados', 'value', v_change_count::text),
          jsonb_build_object('label', 'Ventana observada', 'value', '2 minutos'),
          jsonb_build_object('label', 'Revisión', 'value', 'Requiere al Founder')
        ),
        'incident_id', v_incident_id,
        'footer', 'MIGUEL · Seguridad de PeakScore · Aviso privado para el Founder'
      )
    );
  end if;

  return new;
end;
$function$;

revoke all on function private.miguel_watch_admin_change_burst()
  from public, anon, authenticated, service_role;

drop trigger if exists community_security_audit_miguel_admin_burst
  on private.community_security_audit;
create trigger community_security_audit_miguel_admin_burst
after insert on private.community_security_audit
for each row
execute function private.miguel_watch_admin_change_burst();

-- Keep the central incident audit generic, so join-raid and admin-change
-- incidents produce the same append-only Founder evidence.
create or replace function private.audit_miguel_incident_detection()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_founder_id uuid;
  v_reason text;
begin
  select founder.founder_user_id
    into v_founder_id
  from private.community_founder_control founder
  where founder.singleton = true
  limit 1;

  if v_founder_id is null then
    raise exception 'MIGUEL incident audit requires the configured Founder'
      using errcode = '23502';
  end if;

  v_reason := case new.incident_key
    when 'join_raid' then 'MIGUEL abrió un incidente por una ráfaga de altas recientes.'
    when 'admin_change_burst' then 'MIGUEL abrió un incidente por una ráfaga de cambios administrativos.'
    else 'MIGUEL abrió un incidente de seguridad.'
  end;

  insert into private.community_security_audit (
    actor_user_id, target_user_id, action_key, reason, details
  )
  values (
    v_founder_id,
    null,
    'security_incident_detected',
    v_reason,
    jsonb_build_object(
      'incident_id', new.id,
      'guardian', 'miguel',
      'incident_key', new.incident_key,
      'severity', new.severity,
      'observed_count', new.observed_count,
      'threshold_count', new.threshold_count,
      'window_seconds', new.window_seconds,
      'started_at', new.started_at,
      'expires_at', new.expires_at,
      'automated', true,
      'automated_by', 'miguel',
      'evidence', new.evidence
    )
  );

  return new;
end;
$function$;

revoke all on function private.audit_miguel_incident_detection()
  from public, anon, authenticated, service_role;

-- Founder dashboard exposes both incident families, never the private evidence
-- of unrelated users or raw message content.
create or replace function public.get_miguel_security_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_incident jsonb;
  v_admin_incident jsonb;
  v_new_members integer := 0;
begin
  if not private.is_platform_admin() then
    raise exception 'Only the platform owner can inspect MIGUEL security status'
      using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', incident.id,
    'incident_key', incident.incident_key,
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

  select jsonb_build_object(
    'id', incident.id,
    'incident_key', incident.incident_key,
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
  into v_admin_incident
  from private.community_miguel_incidents incident
  where incident.incident_key = 'admin_change_burst'
    and incident.status = 'active'
    and incident.expires_at > clock_timestamp()
  order by incident.started_at desc
  limit 1;

  select count(*)::integer
    into v_new_members
  from private.community_miguel_join_events
  where joined_at >= clock_timestamp() - interval '10 minutes';

  return jsonb_build_object(
    'guardian', 'miguel',
    'raid_protection_active', v_incident is not null,
    'active_incident', v_incident,
    'active_admin_change_incident', v_admin_incident,
    'admin_change_alert_active', v_admin_incident is not null,
    'new_accounts_last_10_minutes', v_new_members,
    'join_raid_threshold', 8,
    'join_raid_window_seconds', 120,
    'containment_minutes', 15,
    'new_account_age_minutes', 20,
    'admin_change_threshold', 6,
    'admin_change_window_seconds', 120,
    'admin_change_alert_minutes', 15,
    'automatically_bans_members', false
  );
end;
$function$;

revoke all on function public.get_miguel_security_status() from public, anon;
grant execute on function public.get_miguel_security_status() to authenticated;

-- Resolution notes store the real incident type, not a hard-coded join-raid key.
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
  v_incident_key text;
begin
  if not private.is_platform_admin() then
    raise exception 'Only the platform owner can resolve MIGUEL incidents'
      using errcode = '42501';
  end if;

  if p_incident_id is null
     or char_length(v_resolution) < 3
     or char_length(v_resolution) > 500 then
    raise exception 'Invalid MIGUEL incident or resolution'
      using errcode = '22023';
  end if;

  select incident.incident_key
    into v_incident_key
  from private.community_miguel_incidents incident
  where incident.id = p_incident_id
    and incident.status = 'active'
  for update;

  if v_incident_key is null then
    return false;
  end if;

  update private.community_miguel_incidents
  set status = 'resolved',
      resolved_at = clock_timestamp(),
      resolved_by = auth.uid(),
      resolution = v_resolution
  where id = p_incident_id
    and status = 'active';

  if not found then
    return false;
  end if;

  insert into private.community_security_audit (
    actor_user_id, target_user_id, action_key, reason, details
  )
  values (
    auth.uid(),
    null,
    'security_incident_resolved',
    v_resolution,
    jsonb_build_object(
      'incident_id', p_incident_id,
      'guardian', 'miguel',
      'incident_key', v_incident_key,
      'status', 'resolved'
    )
  );

  return true;
end;
$function$;

revoke all on function public.resolve_miguel_security_incident(uuid, text)
  from public, anon;
grant execute on function public.resolve_miguel_security_incident(uuid, text)
  to authenticated;

comment on function public.get_miguel_security_status() is
  'Founder-only view of active join-raid and suspicious administrative-change incidents.';
comment on function public.resolve_miguel_security_incident(uuid, text) is
  'Founder-only incident resolution with a required note and incident-type-aware private audit.';

commit;
