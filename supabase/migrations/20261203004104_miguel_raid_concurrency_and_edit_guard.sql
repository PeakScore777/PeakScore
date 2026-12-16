-- MIGUEL: serialize join-signal evaluation and close the message-edit bypass.
-- The hold remains temporary, scoped to freshly-created accounts and never bans.
begin;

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

  select users.created_at
    into v_account_created_at
  from auth.users users
  where users.id = new.user_id;

  -- The profile is auto-created on signup; old accounts do not contribute.
  if v_account_created_at is null
     or v_account_created_at < v_now - interval '24 hours' then
    return new;
  end if;

  -- Serialize the rolling-window count so simultaneous signups cannot all
  -- observe a partial burst and slip past the threshold.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('peakscore-community-miguel-join-raid', 0)
  );

  insert into private.community_miguel_join_events (user_id, joined_at)
  values (new.user_id, v_now)
  on conflict (user_id) do update
    set joined_at = excluded.joined_at;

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
      'new_account_hold_minutes', 20,
      'privacy', 'account_ids_and_timestamps_only'
    )
  )
  on conflict (incident_key) where status = 'active'
  do update set
    observed_count = greatest(private.community_miguel_incidents.observed_count, excluded.observed_count),
    last_signal_at = excluded.last_signal_at,
    expires_at = greatest(private.community_miguel_incidents.expires_at, excluded.expires_at),
    evidence = excluded.evidence
  returning id into v_incident_id;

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

-- An account caught during a raid must not evade the temporary hold by editing
-- an already-published message after the message-insert guard has run.
drop trigger if exists community_messages_00_miguel_raid_guard
  on public.community_messages;
create trigger community_messages_00_miguel_raid_guard
before insert or update of body on public.community_messages
for each row
execute function private.miguel_guard_new_member_activity();

comment on function private.miguel_track_community_join() is
  'MIGUEL serializes join-burst counting with a transaction advisory lock, detects 8 new accounts in 2 minutes, and opens a 15-minute temporary containment incident without banning accounts.';

commit;
;
