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
-- One active incident can cover multiple administrators, while this private
-- table holds each actor individually so a noisy actor cannot hide another.
create table if not exists private.community_miguel_admin_holds (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  incident_id uuid not null references private.community_miguel_incidents(id) on delete cascade,
  event_count integer not null default 0 check (event_count >= 6),
  detected_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null
);

create index if not exists community_miguel_admin_holds_expiry_idx
  on private.community_miguel_admin_holds (expires_at);

alter table private.community_miguel_admin_holds enable row level security;
revoke all on table private.community_miguel_admin_holds
  from public, anon, authenticated, service_role;

create or replace function private.miguel_watch_admin_change_burst()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_change_count integer := 0;
  v_incident_id uuid;
  v_incident_was_active boolean := false;
  v_channel_id uuid;
  v_action_keys jsonb;
  v_now timestamptz := clock_timestamp();
begin
  if new.actor_user_id is null
     or coalesce(new.details ->> 'automated', 'false') = 'true'
     or new.actor_user_id = (
       select founder.founder_user_id
       from private.community_founder_control founder
       where founder.singleton = true
     )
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
       'community_space_create',
       'community_space_update',
       'community_space_archived',
       'community_space_member_invite',
       'community_space_member_remove',
       'community_space_member_grant_role',
       'community_space_member_revoke_role',
       'community_space_member_kick',
       'community_space_member_timeout',
       'community_channel_category_create',
       'community_channel_category_update',
       'community_channel_category_archived',
       'community_global_appearance_updated',
       'community_global_branding_updated',
       'community_space_asset_updated',
       'community_disable',
       'community_restore',
       'community_space_restriction_restored'
     ) then
    return new;
  end if;

  -- Admin changes are rare. Serialize this short rolling-window check.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('peakscore-community-miguel-admin-change-burst', 0)
  );

  select count(*)::integer
    into v_change_count
  from private.community_security_audit audit_event
  where audit_event.actor_user_id = new.actor_user_id
    and audit_event.created_at >= v_now - interval '2 minutes'
    and coalesce(audit_event.details ->> 'automated', 'false') <> 'true'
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
      'community_space_create',
      'community_space_update',
      'community_space_archived',
      'community_space_member_invite',
      'community_space_member_remove',
      'community_space_member_grant_role',
      'community_space_member_revoke_role',
      'community_space_member_kick',
      'community_space_member_timeout',
      'community_channel_category_create',
      'community_channel_category_update',
      'community_channel_category_archived',
      'community_global_appearance_updated',
      'community_global_branding_updated',
      'community_space_asset_updated',
      'community_disable',
      'community_restore',
      'community_space_restriction_restored'
    );

  if v_change_count < 6 then
    return new;
  end if;

  update private.community_miguel_incidents
  set status = 'expired'
  where status = 'active'
    and expires_at <= v_now;

  -- Do not repeatedly open or extend the hold for the same already-contained actor.
  if exists (
    select 1
    from private.community_miguel_admin_holds hold
    join private.community_miguel_incidents incident on incident.id = hold.incident_id
    where hold.user_id = new.actor_user_id
      and hold.expires_at > v_now
      and incident.status = 'active'
      and incident.expires_at > v_now
  ) then
    return new;
  end if;

  select coalesce(jsonb_agg(audit_event.action_key order by audit_event.created_at), '[]'::jsonb)
    into v_action_keys
  from private.community_security_audit audit_event
  where audit_event.actor_user_id = new.actor_user_id
    and audit_event.created_at >= v_now - interval '2 minutes'
    and coalesce(audit_event.details ->> 'automated', 'false') <> 'true'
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
      'community_space_create',
      'community_space_update',
      'community_space_archived',
      'community_space_member_invite',
      'community_space_member_remove',
      'community_space_member_grant_role',
      'community_space_member_revoke_role',
      'community_space_member_kick',
      'community_space_member_timeout',
      'community_channel_category_create',
      'community_channel_category_update',
      'community_channel_category_archived',
      'community_global_appearance_updated',
      'community_global_branding_updated',
      'community_space_asset_updated',
      'community_disable',
      'community_restore',
      'community_space_restriction_restored'
    );

  select incident.id
    into v_incident_id
  from private.community_miguel_incidents incident
  where incident.incident_key = 'admin_change_burst'
    and incident.status = 'active'
    and incident.expires_at > v_now
  order by incident.started_at desc
  limit 1
  for update;

  v_incident_was_active := v_incident_id is not null;

  if v_incident_id is null then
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
        'actor_user_id', new.actor_user_id::text,
        'action_keys', v_action_keys,
        'observed_count', v_change_count,
        'window_seconds', 120,
        'affected_admins_count', 1
      )
    )
    returning id into v_incident_id;
  else
    update private.community_miguel_incidents
    set observed_count = greatest(observed_count, v_change_count),
        last_signal_at = v_now,
        expires_at = greatest(expires_at, v_now + interval '15 minutes'),
        evidence = jsonb_set(
          jsonb_set(coalesce(evidence, '{}'::jsonb), '{affected_admins_count}',
            to_jsonb(coalesce((evidence ->> 'affected_admins_count')::integer, 1) + 1), true),
          '{last_actor_user_id}', to_jsonb(new.actor_user_id::text), true
        )
    where id = v_incident_id;
  end if;

  insert into private.community_miguel_admin_holds (
    user_id, incident_id, event_count, detected_at, expires_at
  )
  values (
    new.actor_user_id, v_incident_id, v_change_count, v_now, v_now + interval '15 minutes'
  )
  on conflict (user_id) do update
  set incident_id = excluded.incident_id,
      event_count = excluded.event_count,
      detected_at = excluded.detected_at,
      expires_at = excluded.expires_at;

  insert into private.community_security_audit (
    actor_user_id, target_user_id, action_key, reason, details
  )
  select founder.founder_user_id,
         new.actor_user_id,
         case when v_incident_was_active then 'security_incident_updated' else 'security_incident_detected' end,
         case when v_incident_was_active
           then 'MIGUEL añadió una cuenta a la contención temporal de cambios administrativos.'
           else 'MIGUEL abrió un incidente por una ráfaga de cambios administrativos.' end,
         jsonb_build_object(
           'incident_id', v_incident_id,
           'guardian', 'miguel',
           'incident_key', 'admin_change_burst',
           'automated', true,
           'automated_by', 'miguel',
           'affected_actor_user_id', new.actor_user_id,
           'observed_count', v_change_count,
           'window_seconds', 120,
           'hold_minutes', 15
         )
  from private.community_founder_control founder
  where founder.singleton = true;

  -- Notify moderators in the global General channel. The message is never a
  -- public accusation: its RLS policy limits it to staff and the affected actor.
  select channel.id
    into v_channel_id
  from public.community_channels channel
  where channel.slug = 'general'
    and channel.is_archived = false
    and not channel.is_private
    and (
      channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
      or channel.space_id is null
    )
  order by channel.created_at asc
  limit 1;

  if v_channel_id is null then
    select channel.id
      into v_channel_id
    from public.community_channels channel
    where not channel.is_archived
      and not channel.is_private
      and (
        channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
        or channel.space_id is null
      )
    order by channel.position asc, channel.created_at asc
    limit 1;
  end if;

  if v_channel_id is not null then
    insert into public.community_bot_messages (
      channel_id, bot_key, command_key, body, metadata
    )
    values (
      v_channel_id,
      'miguel',
      case when v_incident_was_active then 'admin_change_burst_updated' else 'admin_change_burst' end,
      case when v_incident_was_active
        then 'MIGUEL amplió la contención administrativa temporal a otra cuenta. Las modificaciones sensibles de esa cuenta quedan pausadas durante 15 minutos.'
        else 'MIGUEL detectó seis o más cambios administrativos sensibles en dos minutos. Las modificaciones sensibles de la cuenta implicada quedan pausadas durante 15 minutos.' end,
      jsonb_build_object(
        'tone', 'security',
        'title', case when v_incident_was_active then 'Contención administrativa ampliada' else 'Actividad administrativa inusual' end,
        'description', 'MIGUEL bloquea temporalmente nuevas operaciones administrativas sensibles del actor implicado. El chat, la lectura y las aulas PreICFES siguen disponibles. No revierte cambios ni aplica baneos.',
        'target_user_id', new.actor_user_id::text,
        'incident_id', v_incident_id,
        'duration_minutes', 15,
        'expires_at', v_now + interval '15 minutes',
        'fields', jsonb_build_array(
          jsonb_build_object('label', 'Cambios detectados', 'value', v_change_count::text),
          jsonb_build_object('label', 'Ventana observada', 'value', '2 minutos'),
          jsonb_build_object('label', 'Contención', 'value', '15 minutos'),
          jsonb_build_object('label', 'Alcance', 'value', 'Solo operaciones administrativas sensibles')
        ),
        'footer', 'MIGUEL · Seguridad de PeakScore · Aviso para administración y moderación'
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

-- Freeze only high-impact administrative writes by an actor that Miguel has
-- placed in an active 15-minute hold. Ordinary chat and classroom work remain.
create or replace function private.miguel_block_admin_changes_during_incident()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.actor_user_id is null
     or coalesce(new.details ->> 'automated', 'false') = 'true'
     or new.actor_user_id = (
       select founder.founder_user_id
       from private.community_founder_control founder
       where founder.singleton = true
     )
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
       'community_space_create',
       'community_space_update',
       'community_space_archived',
       'community_space_member_invite',
       'community_space_member_remove',
       'community_space_member_grant_role',
       'community_space_member_revoke_role',
       'community_space_member_kick',
       'community_space_member_timeout',
       'community_channel_category_create',
       'community_channel_category_update',
       'community_channel_category_archived',
       'community_global_appearance_updated',
       'community_global_branding_updated',
       'community_space_asset_updated',
       'community_disable',
       'community_restore',
       'community_space_restriction_restored'
     ) then
    return new;
  end if;

  -- Share the detector's transaction lock so simultaneous admin changes cannot
  -- slip through the hold check while a threshold incident is being recorded.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('peakscore-community-miguel-admin-change-burst', 0)
  );

  if exists (
    select 1
    from private.community_miguel_admin_holds hold
    join private.community_miguel_incidents incident on incident.id = hold.incident_id
    where hold.user_id = new.actor_user_id
      and hold.expires_at > clock_timestamp()
      and incident.status = 'active'
      and incident.expires_at > clock_timestamp()
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'MIGUEL_ADMIN_ACTION_HOLD';
  end if;

  return new;
end;
$function$;

revoke all on function private.miguel_block_admin_changes_during_incident()
  from public, anon, authenticated, service_role;

drop trigger if exists community_security_audit_miguel_admin_hold
  on private.community_security_audit;
create trigger community_security_audit_miguel_admin_hold
before insert on private.community_security_audit
for each row
execute function private.miguel_block_admin_changes_during_incident();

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


-- Apply Rafael's deterministic high-severity classifier before the message
-- row is persisted, including edits and comment bodies. KÉRUV still owns the
-- normal content guards; this early gate only short-circuits high threats so
-- their warning ledger row can trigger MIGUEL in the same transaction.
create or replace function private.miguel_prevent_high_severity_threat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_channel_id uuid;
  v_classification_text text;
  v_category text;
  v_severity text;
  v_label text;
  v_attempt_id uuid;
begin
  if tg_table_name = 'community_messages' then
    v_channel_id := new.channel_id;
    v_classification_text := coalesce(new.body, '') || ' ' || coalesce(new.attachment_alt, '');
  elsif tg_table_name = 'community_message_comments' then
    select message.channel_id
      into v_channel_id
    from public.community_messages message
    where message.id = new.message_id;

    v_classification_text := coalesce(new.body, '');
  else
    return new;
  end if;

  if new.author_id is null or new.id is null or v_channel_id is null then
    return new;
  end if;

  select classification.category, classification.severity, classification.label
    into v_category, v_severity, v_label
  from private.rafael_classify_community_message(v_classification_text) classification
  limit 1;

  if v_category = 'threat' and v_severity = 'high' then
    -- Message/comment edits reuse their row ID. A prior warning on the same row
    -- must not suppress a newly edited high-severity threat, so give each blocked
    -- update its own warning-ledger event identifier.
    v_attempt_id := case when tg_op = 'UPDATE' then gen_random_uuid() else new.id end;
    perform private.keruv_record_blocked_attempt(
      new.author_id,
      v_channel_id,
      v_attempt_id,
      'threat',
      coalesce(nullif(v_label, ''), 'Amenaza explícita o exposición de datos privados')
    );
    return null;
  end if;

  return new;
end;
$function$;

revoke all on function private.miguel_prevent_high_severity_threat()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_02_miguel_high_threat_guard
  on public.community_messages;
create trigger community_messages_02_miguel_high_threat_guard
before insert or update of body, attachment_alt
on public.community_messages
for each row
execute function private.miguel_prevent_high_severity_threat();

drop trigger if exists community_comments_02_miguel_high_threat_guard
  on public.community_message_comments;
create trigger community_comments_02_miguel_high_threat_guard
before insert or update of body
on public.community_message_comments
for each row
execute function private.miguel_prevent_high_severity_threat();

comment on function private.miguel_prevent_high_severity_threat() is
  'Uses Rafael deterministic classification to stop high-severity threats before message/comment persistence and records them through the standard Rafael/KÉRUV warning ledger so Miguel can respond in the same transaction.';

-- Keep RAFAEL's public-facing warning accurate now that MIGUEL can act
-- automatically. Rewrite only this legacy sentence; retain the rest of the
-- warning and metadata unchanged.
create or replace function private.miguel_align_rafael_urgent_notice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_description text;
begin
  if new.bot_key <> 'rafael' or new.command_key <> 'warning_threat' then
    return new;
  end if;

  v_description := coalesce(new.metadata ->> 'description', new.body, '');
  if position('No se aplicó un silencio automático.' in v_description) > 0 then
    v_description := replace(
      v_description,
      'No se aplicó un silencio automático.',
      'MIGUEL aplicó una contención temporal y reversible en PeakScore Community cuando corresponde a una amenaza grave. Las aulas PreICFES quedan fuera del bloqueo; no es un baneo permanente.'
    );
    new.body := v_description;
    new.metadata := jsonb_set(
      case when jsonb_typeof(new.metadata) = 'object' then new.metadata else '{}'::jsonb end,
      '{description}',
      to_jsonb(v_description),
      true
    );
  end if;

  return new;
end;
$function$;

revoke all on function private.miguel_align_rafael_urgent_notice()
  from public, anon, authenticated, service_role;

drop trigger if exists community_bot_messages_02_miguel_rafael_urgent_copy
  on public.community_bot_messages;
create trigger community_bot_messages_02_miguel_rafael_urgent_copy
before insert on public.community_bot_messages
for each row
execute function private.miguel_align_rafael_urgent_notice();

-- A severe Rafael-classified threat/doxxing signal can be handled without
-- waiting for the Founder. The response is reversible and scoped to global chat.
create table if not exists private.community_miguel_global_holds (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  source_message_id uuid not null unique,
  channel_id uuid references public.community_channels(id) on delete set null,
  category text not null check (category in ('threat', 'private_information')),
  reason text not null check (char_length(reason) between 3 and 500),
  issued_by uuid not null references public.profiles(id) on delete restrict,
  issued_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  revoked_by uuid references public.profiles(id) on delete set null,
  revoked_at timestamptz,
  revocation_reason text,
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 4096),
  constraint community_miguel_global_hold_revocation_check
    check ((revoked_at is null and revoked_by is null) or (revoked_at is not null and revoked_by is not null))
);

create index if not exists community_miguel_global_holds_expiry_idx
  on private.community_miguel_global_holds (expires_at)
  where revoked_at is null;

alter table private.community_miguel_global_holds enable row level security;
revoke all on table private.community_miguel_global_holds
  from public, anon, authenticated, service_role;

create table if not exists private.community_miguel_urgent_actions (
  id uuid primary key default gen_random_uuid(),
  source_message_id uuid not null unique,
  target_user_id uuid references public.profiles(id) on delete set null,
  channel_id uuid references public.community_channels(id) on delete set null,
  category text not null check (category in ('threat', 'private_information')),
  severity text not null check (severity in ('high', 'moderate')),
  action_key text not null check (action_key in (
    'temporary_timeout_applied',
    'already_restricted',
    'founder_exempt'
  )),
  duration_minutes integer,
  expires_at timestamptz,
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 4096),
  created_at timestamptz not null default clock_timestamp(),
  constraint community_miguel_urgent_action_duration_check
    check (duration_minutes is null or duration_minutes between 1 and 1440)
);

create index if not exists community_miguel_urgent_actions_created_idx
  on private.community_miguel_urgent_actions (created_at desc);
create index if not exists community_miguel_urgent_actions_target_created_idx
  on private.community_miguel_urgent_actions (target_user_id, created_at desc);

alter table private.community_miguel_urgent_actions enable row level security;
revoke all on table private.community_miguel_urgent_actions
  from public, anon, authenticated, service_role;

comment on table private.community_miguel_global_holds is
  'Reversible emergency holds scoped to the global PeakScore Community. They never block PreICFES spaces.';
comment on table private.community_miguel_urgent_actions is
  'Private, append-only record of urgent responses by MIGUEL to explicit RAFAEL threats and KÉRUV-blocked private contact-data signals. No message bodies, phone numbers, emails or IP addresses are stored.';

create or replace function private.miguel_respond_to_urgent_safety_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_founder_id uuid;
  v_now timestamptz := clock_timestamp();
  v_prior_urgent_count integer := 0;
  v_duration_minutes integer := 60;
  v_expires_at timestamptz;
  v_existing_hold private.community_miguel_global_holds%rowtype;
  v_reason text;
  v_account_name text;
  v_notice_channel_id uuid;
  v_action_key text := 'temporary_timeout_applied';
  v_category_label text;
begin
  -- Explicit high-severity threats and KÉRUV-blocked private contact data are
  -- urgent. Ordinary numbers or unrelated digits never reach this event ledger.
  if not (
    (new.category = 'threat' and new.severity = 'high')
    or new.category = 'private_information'
  ) then
    return new;
  end if;

  v_category_label := case new.category
    when 'private_information' then 'Exposición de número de contacto o dato privado'
    else 'Amenaza explícita o acoso de seguridad'
  end;

  -- The global emergency response must not spill into PreICFES spaces.
  if not exists (
    select 1
    from public.community_channels channel
    where channel.id = new.channel_id
      and not channel.is_archived
      and (
        channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
        or channel.space_id is null
      )
  ) then
    return new;
  end if;

  if exists (
    select 1
    from private.community_miguel_urgent_actions action
    where action.source_message_id = new.message_id
  ) then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('peakscore-miguel-urgent:' || new.user_id::text, 0)
  );

  select founder.founder_user_id
    into v_founder_id
  from private.community_founder_control founder
  where founder.singleton = true
  limit 1;

  if v_founder_id is null then
    raise exception 'MIGUEL urgent response requires a configured Founder'
      using errcode = '23502';
  end if;

  if new.user_id = v_founder_id then
    insert into private.community_miguel_urgent_actions (
      source_message_id, target_user_id, channel_id, category, severity,
      action_key, details
    )
    values (
      new.message_id, new.user_id, new.channel_id, new.category, new.severity,
      'founder_exempt',
      jsonb_build_object(
        'policy', 'miguel_urgent_high_severity_immediate_containment',
        'reason', 'Founder accounts are exempt from automatic urgent restrictions.'
      )
    )
    on conflict (source_message_id) do nothing;
    return new;
  end if;

  if not exists (
    select 1 from public.profiles profile where profile.id = new.user_id
  ) then
    return new;
  end if;

  if exists (
    select 1
    from private.community_member_restrictions restriction
    where restriction.user_id = new.user_id
      and restriction.revoked_at is null
      and restriction.restriction_type in ('ban', 'kick')
  ) then
    insert into private.community_miguel_urgent_actions (
      source_message_id, target_user_id, channel_id, category, severity,
      action_key, details
    )
    values (
      new.message_id, new.user_id, new.channel_id, new.category, new.severity,
      'already_restricted',
      jsonb_build_object(
        'policy', 'miguel_urgent_high_severity_immediate_containment',
        'reason', 'An existing permanent restriction already blocks community access.'
      )
    )
    on conflict (source_message_id) do nothing;
    return new;
  end if;

  select count(*)::integer
    into v_prior_urgent_count
  from private.community_guardian_warning_events event
  join public.community_channels prior_channel
    on prior_channel.id = event.channel_id
  where event.user_id = new.user_id
    and (
      (event.severity = 'high' and event.category = 'threat')
      or event.category = 'private_information'
    )
    and event.created_at >= v_now - interval '30 days'
    and event.id <> new.id
    and (
      prior_channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
      or prior_channel.space_id is null
    );

  v_duration_minutes := case when v_prior_urgent_count = 0 then 60 else 1440 end;
  v_expires_at := v_now + pg_catalog.make_interval(mins => v_duration_minutes);
  v_reason := left(
    'MIGUEL: contención urgente y temporal tras una señal de amenaza o exposición de datos privados bloqueada por Rafael/KÉRUV.',
    450
  );

  select hold.*
    into v_existing_hold
  from private.community_miguel_global_holds hold
  where hold.user_id = new.user_id
  for update;

  if found
     and v_existing_hold.revoked_at is null
     and v_existing_hold.expires_at > v_now then
    v_expires_at := greatest(v_existing_hold.expires_at, v_expires_at);
  end if;

  insert into private.community_miguel_global_holds (
    user_id, source_message_id, channel_id, category, reason,
    issued_by, issued_at, expires_at, revoked_by, revoked_at,
    revocation_reason, details
  )
  values (
    new.user_id, new.message_id, new.channel_id, new.category, v_reason,
    v_founder_id, v_now, v_expires_at, null, null, null,
    jsonb_build_object(
      'policy', 'miguel_urgent_high_severity_immediate_containment',
      'prior_urgent_events_30_days', v_prior_urgent_count,
      'duration_minutes', v_duration_minutes,
      'automated', true,
      'automated_by', 'miguel',
      'source_message_id', new.message_id
    )
  )
  on conflict (user_id) do update
  set source_message_id = excluded.source_message_id,
      channel_id = excluded.channel_id,
      category = excluded.category,
      reason = excluded.reason,
      issued_by = excluded.issued_by,
      issued_at = excluded.issued_at,
      expires_at = excluded.expires_at,
      revoked_by = null,
      revoked_at = null,
      revocation_reason = null,
      details = excluded.details;

  insert into private.community_miguel_urgent_actions (
    source_message_id, target_user_id, channel_id, category, severity,
    action_key, duration_minutes, expires_at, details
  )
  values (
    new.message_id, new.user_id, new.channel_id, new.category, new.severity,
    'temporary_timeout_applied', v_duration_minutes, v_expires_at,
    jsonb_build_object(
      'policy', 'miguel_urgent_high_severity_immediate_containment',
      'prior_urgent_events_30_days', v_prior_urgent_count,
      'duration_minutes', v_duration_minutes,
      'automated', true,
      'automated_by', 'miguel',
      'source_message_id', new.message_id
    )
  )
  on conflict (source_message_id) do nothing;

  insert into private.community_security_audit (
    actor_user_id, target_user_id, action_key, reason, details
  )
  values (
    v_founder_id,
    new.user_id,
    'member_timed_out',
    v_reason,
    jsonb_build_object(
      'actor_type', 'automated_guardian',
      'automated', true,
      'automated_by', 'miguel',
      'policy', 'miguel_urgent_high_severity_immediate_containment',
      'severity', new.severity,
      'category', new.category,
      'prior_urgent_events_30_days', v_prior_urgent_count,
      'duration_minutes', v_duration_minutes,
      'expires_at', v_expires_at,
      'channel_id', new.channel_id,
      'source_message_id', new.message_id,
      'scope', 'global_community_only',
      'authorized_by', 'community_founder'
    )
  );

  select coalesce(nullif(btrim(profile.account_name), ''), 'miembro')
    into v_account_name
  from public.community_member_profiles profile
  where profile.user_id = new.user_id
  limit 1;
  v_account_name := left(replace(replace(replace(replace(replace(
    coalesce(v_account_name, 'miembro'), '{', ''), '}', ''), '|', ''), chr(10), ''), chr(13), ''), 80);
  if v_account_name = '' then v_account_name := 'miembro'; end if;

  select channel.id
    into v_notice_channel_id
  from public.community_channels channel
  where channel.slug = 'general'
    and not channel.is_archived
    and not channel.is_private
    and (
      channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
      or channel.space_id is null
    )
  order by channel.created_at asc
  limit 1;

  if v_notice_channel_id is null then
    select channel.id
      into v_notice_channel_id
    from public.community_channels channel
    where not channel.is_archived
      and not channel.is_private
      and (
        channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
        or channel.space_id is null
      )
    order by channel.position asc, channel.created_at asc
    limit 1;
  end if;

  if v_notice_channel_id is not null then
    insert into public.community_bot_messages (
      channel_id, bot_key, command_key, body, metadata
    )
    values (
      v_notice_channel_id,
      'miguel',
      'urgent_containment',
      'MIGUEL aplicó una contención urgente de '
        || v_duration_minutes::text || ' minutos a @' || v_account_name
        || ' tras una señal de amenaza o exposición de datos privados bloqueada por Rafael/KÉRUV. Solo afecta PeakScore Community y vence automáticamente; no es un baneo.',
      jsonb_build_object(
        'tone', 'security',
        'title', 'MIGUEL · Contención urgente aplicada',
        'description', 'Rafael/KÉRUV bloqueó una publicación con una amenaza explícita o un dato de contacto privado. Miguel pausó temporalmente la escritura, comentarios y reacciones de la cuenta implicada en la comunidad global. Las aulas PreICFES no se ven afectadas.',
        'target_user_id', new.user_id::text,
        'duration_minutes', v_duration_minutes,
        'expires_at', v_expires_at,
        'category', new.category,
        'fields', jsonb_build_array(
          jsonb_build_object('label', 'Miembro', 'value', '@' || v_account_name),
          jsonb_build_object('label', 'Motivo', 'value', v_category_label),
          jsonb_build_object('label', 'Duración', 'value', v_duration_minutes::text || ' minutos'),
          jsonb_build_object('label', 'Alcance', 'value', 'PeakScore Community; PreICFES libre')
        ),
        'footer', 'MIGUEL · Acción urgente automática · Sin baneo permanente'
      )
    );
  end if;

  return new;
end;
$function$;

revoke all on function private.miguel_respond_to_urgent_safety_event()
  from public, anon, authenticated, service_role;

drop trigger if exists community_guardian_warning_events_miguel_urgent_response
  on private.community_guardian_warning_events;
create trigger community_guardian_warning_events_miguel_urgent_response
after insert on private.community_guardian_warning_events
for each row
execute function private.miguel_respond_to_urgent_safety_event();

comment on function private.miguel_respond_to_urgent_safety_event() is
  'Applies a reversible global-chat-only hold for 60 minutes after the first high-severity threat or KÉRUV-blocked private contact-data event, and 24 hours after a repeat such event within 30 days. Never bans or kicks and never blocks PreICFES.';

create or replace function private.enforce_miguel_global_hold()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_channel_id uuid;
  v_channel_found boolean := false;
  v_global_channel boolean := false;
  v_expires_at timestamptz;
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
    raise exception using errcode = '42501', message = 'MIGUEL_INVALID_ACTIVITY_ACTOR';
  end if;

  if tg_table_name = 'community_messages' then
    select channel.space_id, true
      into v_channel_id, v_channel_found
    from public.community_channels channel
    where channel.id = new.channel_id
      and not channel.is_archived;
  elsif tg_table_name in ('community_message_comments', 'community_reactions') then
    select channel.space_id, true
      into v_channel_id, v_channel_found
    from public.community_messages message
    join public.community_channels channel on channel.id = message.channel_id
    where message.id = new.message_id
      and not channel.is_archived;
  elsif tg_table_name = 'community_message_poll_votes' then
    select channel.space_id, true
      into v_channel_id, v_channel_found
    from public.community_message_polls poll
    join public.community_channels channel on channel.id = poll.channel_id
    where poll.id = new.poll_id
      and not channel.is_archived;
  end if;

  if not v_channel_found then
    return new;
  end if;

  v_global_channel := v_channel_id = '00000000-0000-4000-8000-000000000001'::uuid
    or v_channel_id is null;

  if not v_global_channel then
    return new;
  end if;

  select hold.expires_at
    into v_expires_at
  from private.community_miguel_global_holds hold
  where hold.user_id = v_actor
    and hold.revoked_at is null
    and hold.expires_at > clock_timestamp()
  limit 1;

  if v_expires_at is not null then
    raise exception using
      errcode = 'P0001',
      message = 'MIGUEL_URGENT_GLOBAL_HOLD';
  end if;

  return new;
end;
$function$;

revoke all on function private.enforce_miguel_global_hold()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_01_miguel_urgent_hold
  on public.community_messages;
create trigger community_messages_01_miguel_urgent_hold
before insert or update of body on public.community_messages
for each row execute function private.enforce_miguel_global_hold();

drop trigger if exists community_comments_01_miguel_urgent_hold
  on public.community_message_comments;
create trigger community_comments_01_miguel_urgent_hold
before insert or update of body on public.community_message_comments
for each row execute function private.enforce_miguel_global_hold();

drop trigger if exists community_reactions_01_miguel_urgent_hold
  on public.community_reactions;
create trigger community_reactions_01_miguel_urgent_hold
before insert on public.community_reactions
for each row execute function private.enforce_miguel_global_hold();

drop trigger if exists community_poll_votes_01_miguel_urgent_hold
  on public.community_message_poll_votes;
create trigger community_poll_votes_01_miguel_urgent_hold
before insert on public.community_message_poll_votes
for each row execute function private.enforce_miguel_global_hold();

create or replace function public.get_my_miguel_global_hold()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_hold private.community_miguel_global_holds%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select hold.*
    into v_hold
  from private.community_miguel_global_holds hold
  where hold.user_id = auth.uid()
    and hold.revoked_at is null
    and hold.expires_at > clock_timestamp()
  limit 1;

  return jsonb_build_object(
    'active', found,
    'expires_at', case when found then v_hold.expires_at else null end,
    'issued_at', case when found then v_hold.issued_at else null end,
    'reason', case when found then v_hold.reason else null end
  );
end;
$function$;

revoke all on function public.get_my_miguel_global_hold() from public, anon;
grant execute on function public.get_my_miguel_global_hold() to authenticated;

create or replace function public.resolve_miguel_urgent_hold(
  p_target_user_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_expires_at timestamptz;
begin
  if not private.is_platform_admin() then
    raise exception 'Only the Founder can resolve a Miguel urgent hold'
      using errcode = '42501';
  end if;

  if p_target_user_id is null or p_target_user_id = auth.uid()
     or char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'Invalid urgent hold or resolution reason'
      using errcode = '22023';
  end if;

  update private.community_miguel_global_holds
  set revoked_by = auth.uid(),
      revoked_at = clock_timestamp(),
      revocation_reason = v_reason
  where user_id = p_target_user_id
    and revoked_at is null
    and expires_at > clock_timestamp()
  returning expires_at into v_expires_at;

  if not found then
    return false;
  end if;

  insert into private.community_security_audit (
    actor_user_id, target_user_id, action_key, reason, details
  )
  values (
    auth.uid(), p_target_user_id, 'security_urgent_hold_resolved', v_reason,
    jsonb_build_object(
      'guardian', 'miguel',
      'automated', false,
      'scope', 'global_community_only',
      'previous_expires_at', v_expires_at
    )
  );

  return true;
end;
$function$;

revoke all on function public.resolve_miguel_urgent_hold(uuid, text)
  from public, anon;
grant execute on function public.resolve_miguel_urgent_hold(uuid, text)
  to authenticated;

-- Capture the phone guard's update exception outside its statement subtransaction.
-- This records the same KÉRUV/Rafael event used for new posts, while leaving the
-- original message untouched. The sentinel timestamp is consumed by the client.
create or replace function public.edit_community_message(
  p_message_id uuid,
  p_body text
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_edited_at timestamptz;
  v_channel_id uuid;
  v_category text;
  v_severity text;
  v_label text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_message_id is null or p_body is null
     or char_length(btrim(p_body)) < 1
     or char_length(btrim(p_body)) > 2000 then
    raise exception 'Message body must contain between 1 and 2000 characters'
      using errcode = '22023';
  end if;

  -- Validate ownership/visibility before recording any moderation event.
  -- This avoids letting a caller generate warnings for someone else's message.
  select message.channel_id
    into v_channel_id
  from public.community_messages message
  join public.community_channels channel on channel.id = message.channel_id
  where message.id = p_message_id
    and message.author_id = v_user_id
    and private.is_community_enabled()
    and channel.is_archived = false
    and channel.is_read_only = false
    and private.can_access_community_space(channel.space_id)
    and private.has_space_permission(channel.space_id, 'send_messages')
    and (
      channel.is_private = false
      or private.can_view_private_community_channel(channel.space_id)
    );

  if v_channel_id is null then
    raise exception 'Message not found or editing is not allowed'
      using errcode = '42501';
  end if;

  -- High-severity threats are recorded before the UPDATE. Returning this
  -- sentinel keeps the rejected edit from reaching the row trigger that
  -- would otherwise return NULL and cause the outer edit transaction to roll
  -- back the warning and Miguel's response.
  select classification.category, classification.severity, classification.label
    into v_category, v_severity, v_label
  from private.rafael_classify_community_message(p_body) classification
  limit 1;

  if v_category = 'threat' and v_severity = 'high' then
    perform private.keruv_record_blocked_attempt(
      v_user_id,
      v_channel_id,
      gen_random_uuid(),
      'threat',
      coalesce(nullif(v_label, ''), 'Amenaza explícita o exposición de datos privados')
    );
    return '1970-01-02 00:00:00+00'::timestamptz;
  end if;

  begin
    update public.community_messages message
    set body = btrim(p_body),
        edited_at = clock_timestamp()
    where message.id = p_message_id
      and message.author_id = v_user_id
      and private.is_community_enabled()
      and exists (
        select 1
        from public.community_channels channel
        where channel.id = message.channel_id
          and channel.is_archived = false
          and channel.is_read_only = false
          and private.can_access_community_space(channel.space_id)
          and private.has_space_permission(channel.space_id, 'send_messages')
          and (
            channel.is_private = false
            or private.can_view_private_community_channel(channel.space_id)
          )
      )
    returning message.edited_at into v_edited_at;
  exception
    when sqlstate 'P0001' then
      if sqlerrm <> 'KERUV_PHONE_NUMBER' then
        raise;
      end if;

      -- The phone trigger only raises for a row that passed the UPDATE's
      -- ownership and channel-permission predicates.
      select message.channel_id
        into v_channel_id
      from public.community_messages message
      where message.id = p_message_id
        and message.author_id = v_user_id;

      if v_channel_id is null then
        raise;
      end if;

      perform private.keruv_record_blocked_attempt(
        v_user_id,
        v_channel_id,
        gen_random_uuid(),
        'private_information',
        'Número de contacto'
      );

      return '1970-01-01 00:00:00+00'::timestamptz;
  end;

  if v_edited_at is null then
    raise exception 'Message not found or editing is not allowed'
      using errcode = '42501';
  end if;

  return v_edited_at;
end;
$function$;

revoke all on function public.edit_community_message(uuid, text)
  from public, anon;
grant execute on function public.edit_community_message(uuid, text)
  to authenticated;

comment on function public.edit_community_message(uuid, text) is
  'Edits an owned community message; if KÉRUV phone-number protection blocks the update, records the private-information event and returns the Unix epoch sentinel without persisting the phone number.';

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
  v_urgent_count integer := 0;
  v_recent_urgent_actions jsonb := '[]'::jsonb;
  v_active_admin_holds jsonb := '[]'::jsonb;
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

  select count(*)::integer
    into v_urgent_count
  from private.community_miguel_urgent_actions action
  where action.created_at >= clock_timestamp() - interval '24 hours'
    and action.action_key = 'temporary_timeout_applied';

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'user_id', active_hold.user_id,
      'account_name', coalesce(nullif(btrim(profile.account_name), ''), 'miembro'),
      'event_count', active_hold.event_count,
      'detected_at', active_hold.detected_at,
      'expires_at', active_hold.expires_at
    )
    order by active_hold.detected_at desc
  ), '[]'::jsonb)
    into v_active_admin_holds
  from (
    select hold.user_id, hold.event_count, hold.detected_at, hold.expires_at
    from private.community_miguel_admin_holds hold
    join private.community_miguel_incidents incident
      on incident.id = hold.incident_id
    where hold.expires_at > clock_timestamp()
      and incident.status = 'active'
      and incident.expires_at > clock_timestamp()
    order by hold.detected_at desc
    limit 10
  ) active_hold
  left join public.community_member_profiles profile
    on profile.user_id = active_hold.user_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', recent.id,
      'target_user_id', recent.target_user_id,
      'account_name', coalesce(nullif(btrim(profile.account_name), ''), 'miembro'),
      'category', recent.category,
      'action_key', recent.action_key,
      'duration_minutes', recent.duration_minutes,
      'expires_at', recent.expires_at,
      'created_at', recent.created_at,
      'is_active', hold.user_id is not null
    )
    order by recent.created_at desc
  ), '[]'::jsonb)
    into v_recent_urgent_actions
  from (
    select distinct on (action.target_user_id)
           action.id, action.target_user_id, action.category, action.action_key,
           action.duration_minutes, action.expires_at, action.created_at
    from private.community_miguel_urgent_actions action
    where action.created_at >= clock_timestamp() - interval '24 hours'
      and action.action_key = 'temporary_timeout_applied'
    order by action.target_user_id, action.created_at desc
    limit 25
  ) recent
  left join public.community_member_profiles profile
    on profile.user_id = recent.target_user_id
  left join private.community_miguel_global_holds hold
    on hold.user_id = recent.target_user_id
   and hold.revoked_at is null
   and hold.expires_at > clock_timestamp();

  return jsonb_build_object(
    'guardian', 'miguel',
    'raid_protection_active', v_incident is not null,
    'active_incident', v_incident,
    'active_admin_change_incident', v_admin_incident,
    'admin_change_alert_active', v_admin_incident is not null,
    'active_admin_holds', v_active_admin_holds,
    'new_accounts_last_10_minutes', v_new_members,
    'urgent_actions_last_24_hours', v_urgent_count,
    'recent_urgent_actions', v_recent_urgent_actions,
    'urgent_timeout_first_minutes', 60,
    'urgent_timeout_repeat_minutes', 1440,
    'join_raid_threshold', 8,
    'join_raid_window_seconds', 120,
    'containment_minutes', 15,
    'new_account_age_minutes', 20,
    'admin_change_threshold', 6,
    'admin_change_window_seconds', 120,
    'admin_change_alert_minutes', 15,
    'automatically_bans_members', false,
    'automatically_kicks_members', false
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


-- KÉRUV per-user AI moderation budget.
-- The app only calls this for content that qualifies for contextual Gemini review.
-- A single account cannot exhaust the shared project-wide Gemini budget.
create or replace function public.consume_keruv_user_moderation_budget(
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_minute_start timestamptz := date_trunc('minute', clock_timestamp());
  v_day_start timestamptz :=
    date_trunc('day', clock_timestamp() at time zone 'UTC') at time zone 'UTC';
  v_minute_count integer;
  v_day_count integer;
begin
  if coalesce(pg_catalog.current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     or p_user_id is null then
    raise exception 'Only the trusted server may consume a KÉRUV user budget'
      using errcode = '42501';
  end if;

  insert into private.community_rate_limits as current_limit (
    user_id, action_key, window_start, action_count
  )
  values (
    p_user_id, 'keruv-gemini-minute', v_minute_start, 1
  )
  on conflict (user_id, action_key)
  do update set
    action_count = case
      when current_limit.window_start = excluded.window_start
        then least(current_limit.action_count + 1, 4)
      else 1
    end,
    window_start = excluded.window_start
  returning action_count into v_minute_count;

  if v_minute_count > 3 then
    return false;
  end if;

  insert into private.community_rate_limits as current_limit (
    user_id, action_key, window_start, action_count
  )
  values (
    p_user_id, 'keruv-gemini-day', v_day_start, 1
  )
  on conflict (user_id, action_key)
  do update set
    action_count = case
      when current_limit.window_start = excluded.window_start
        then least(current_limit.action_count + 1, 21)
      else 1
    end,
    window_start = excluded.window_start
  returning action_count into v_day_count;

  return v_day_count <= 20;
end;
$function$;

revoke all on function public.consume_keruv_user_moderation_budget(uuid)
  from public, anon, authenticated;
grant execute on function public.consume_keruv_user_moderation_budget(uuid)
  to service_role;

comment on function public.consume_keruv_user_moderation_budget(uuid) is
  'Service-role-only atomic per-user KÉRUV Gemini budget: 3 contextual reviews per minute and 20 per UTC day, shared across messages and attachment captions.';


-- Lock down the READ and SEND sides of per-channel typing broadcasts.
-- The former SELECT policy only checked that a channel UUID existed and was
-- not archived. That allowed authenticated accounts to subscribe to typing
-- topics without view_channels/private-channel membership.
drop policy if exists community_chat_typing_broadcast_read
  on realtime.messages;

create policy community_chat_typing_broadcast_read
  on realtime.messages
  for select
  to authenticated
  using (
    private = true
    and extension = 'broadcast'
    and (select realtime.topic()) ~
      '^community-messages-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and exists (
      select 1
      from public.community_channels channel
      where channel.id::text = substring((select realtime.topic()) from 20)
        and not channel.is_archived
        and private.has_space_permission(channel.space_id, 'view_channels')
        and (
          not channel.is_private
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

drop policy if exists community_chat_typing_broadcast_send
  on realtime.messages;

create policy community_chat_typing_broadcast_send
  on realtime.messages
  for insert
  to authenticated
  with check (
    private = true
    and extension = 'broadcast'
    and event = 'typing'
    and jsonb_typeof(payload) = 'object'
    and payload->>'user_id' = (select auth.uid())::text
    and jsonb_typeof(payload->'typing') = 'boolean'
    and payload - 'user_id' - 'typing' = '{}'::jsonb
    and (select realtime.topic()) ~
      '^community-messages-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and exists (
      select 1
      from public.community_channels channel
      where channel.id::text = substring((select realtime.topic()) from 20)
        and not channel.is_archived
        and not channel.is_read_only
        and private.has_space_permission(channel.space_id, 'send_messages')
        and (
          not channel.is_private
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

comment on policy community_chat_typing_broadcast_read on realtime.messages is
  'Only members with view_channels permission can receive typing broadcasts; private channels also require the matching private-channel role or Founder access.';

comment on policy community_chat_typing_broadcast_send on realtime.messages is
  'Typing broadcasts must be private, belong to the member’s own authenticated user_id, contain only typing=true/false, and target a channel where that member can send.';


-- Global online presence is community-only. The client must join this channel
-- as private and both receive/publish checks require active global-space access.
drop policy if exists community_presence_read
  on realtime.messages;

create policy community_presence_read
  on realtime.messages
  for select
  to authenticated
  using (
    private = true
    and extension = 'presence'
    and (select realtime.topic()) = 'community-presence'
    and private.is_community_enabled()
    and private.has_space_permission(
      '00000000-0000-4000-8000-000000000001'::uuid,
      'view_channels'
    )
  );

drop policy if exists community_presence_send
  on realtime.messages;

create policy community_presence_send
  on realtime.messages
  for insert
  to authenticated
  with check (
    private = true
    and extension = 'presence'
    and (select realtime.topic()) = 'community-presence'
    and private.is_community_enabled()
    and private.has_space_permission(
      '00000000-0000-4000-8000-000000000001'::uuid,
      'view_channels'
    )
  );

comment on policy community_presence_read on realtime.messages is
  'Only authenticated members allowed to view the active global community space can receive global online presence.';
comment on policy community_presence_send on realtime.messages is
  'Only authenticated members allowed to view the active global community space can publish global online presence.';

commit;
