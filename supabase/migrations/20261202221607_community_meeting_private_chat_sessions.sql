begin;

create table if not exists public.community_meeting_sessions (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  room_name text not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  started_at timestamptz not null default clock_timestamp(),
  ended_at timestamptz,
  constraint community_meeting_sessions_room_name_nonempty check (char_length(btrim(room_name)) between 1 and 180),
  constraint community_meeting_sessions_end_after_start check (ended_at is null or ended_at >= started_at),
  constraint community_meeting_sessions_id_channel_unique unique (id, channel_id)
);

create unique index if not exists community_meeting_sessions_one_open_room_idx
  on public.community_meeting_sessions(room_name) where ended_at is null;
create index if not exists community_meeting_sessions_channel_started_idx
  on public.community_meeting_sessions(channel_id, started_at desc);

create table if not exists public.community_meeting_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.community_meeting_sessions(id) on delete cascade,
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default clock_timestamp(),
  constraint community_meeting_messages_session_channel_fk
    foreign key (session_id, channel_id)
    references public.community_meeting_sessions(id, channel_id)
);

create index if not exists community_meeting_messages_session_created_idx
  on public.community_meeting_messages(session_id, created_at asc, id asc);
create index if not exists community_meeting_messages_author_created_idx
  on public.community_meeting_messages(author_id, created_at desc);

alter table public.community_meeting_sessions enable row level security;
alter table public.community_meeting_messages enable row level security;

revoke all on public.community_meeting_sessions from public, anon, authenticated;
revoke all on public.community_meeting_messages from public, anon, authenticated;
grant select on public.community_meeting_sessions to authenticated;
grant select on public.community_meeting_messages to authenticated;
grant select, insert, update, delete on public.community_meeting_sessions to service_role;
grant select, insert, update, delete on public.community_meeting_messages to service_role;

drop policy if exists community_meeting_sessions_read_members on public.community_meeting_sessions;
create policy community_meeting_sessions_read_members
  on public.community_meeting_sessions for select to authenticated
  using (
    exists (
      select 1 from public.community_channels channel
      where channel.id = community_meeting_sessions.channel_id
        and not channel.is_archived
        and private.is_community_enabled()
        and not private.is_community_kicked()
        and private.has_space_permission(channel.space_id, 'view_channels')
        and (
          not channel.is_private
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

drop policy if exists community_meeting_messages_read_members on public.community_meeting_messages;
create policy community_meeting_messages_read_members
  on public.community_meeting_messages for select to authenticated
  using (
    exists (
      select 1
      from public.community_meeting_sessions meeting
      join public.community_channels channel on channel.id = meeting.channel_id
      where meeting.id = community_meeting_messages.session_id
        and meeting.channel_id = community_meeting_messages.channel_id
        and not channel.is_archived
        and private.is_community_enabled()
        and not private.is_community_kicked()
        and private.has_space_permission(channel.space_id, 'view_channels')
        and (
          not channel.is_private
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  );

do $publication$
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_catalog.pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'community_meeting_messages'
     ) then
    alter publication supabase_realtime add table public.community_meeting_messages;
  end if;
end;
$publication$;

create or replace function public.moderate_community_meeting_message(
  p_session_id uuid,
  p_message_id uuid,
  p_user_id uuid,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_channel_id uuid;
  v_category text;
  v_severity text;
  v_label text;
  v_result jsonb;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Only the trusted server can moderate meeting messages' using errcode = '42501';
  end if;
  if p_session_id is null or p_message_id is null or p_user_id is null
     or p_body is null or char_length(btrim(p_body)) not between 1 and 2000 then
    raise exception 'Invalid meeting moderation payload' using errcode = '22023';
  end if;

  select meeting.channel_id into v_channel_id
  from public.community_meeting_sessions meeting
  where meeting.id = p_session_id and meeting.ended_at is null
  limit 1;
  if v_channel_id is null then
    raise exception 'Meeting session is no longer active' using errcode = 'P0002';
  end if;

  select classification.category, classification.severity, classification.label
    into v_category, v_severity, v_label
  from private.rafael_classify_community_message(p_body) classification
  limit 1;

  if v_category is null then
    return jsonb_build_object('blocked', false);
  end if;

  v_result := private.keruv_record_blocked_attempt(
    p_user_id,
    v_channel_id,
    p_message_id,
    case when v_category = 'doxxing' then 'threat' else v_category end,
    coalesce(nullif(v_label, ''), 'Conducta contraria a las normas de PeakScore Community')
  );

  return jsonb_build_object(
    'blocked', true,
    'category', v_category,
    'severity', v_severity,
    'recorded', coalesce((v_result ->> 'recorded')::boolean, false),
    'timeout_applied', coalesce((v_result ->> 'timeout_applied')::boolean, false)
  );
end;
$function$;

revoke all on function public.moderate_community_meeting_message(uuid,uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function public.moderate_community_meeting_message(uuid,uuid,uuid,text)
  to service_role;

create or replace function public.record_community_meeting_moderation_attempt(
  p_session_id uuid,
  p_message_id uuid,
  p_user_id uuid,
  p_category text,
  p_label text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_channel_id uuid;
  v_result jsonb;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Only the trusted server can register meeting moderation' using errcode = '42501';
  end if;
  if p_session_id is null or p_message_id is null or p_user_id is null
     or p_category not in (
       'adult_content','sexual_harassment','vulgarity','harassment','hate_speech',
       'threat','doxxing','private_information','scam','illegal_activity','dangerous_link'
     ) then
    raise exception 'Invalid meeting moderation category' using errcode = '22023';
  end if;

  select meeting.channel_id into v_channel_id
  from public.community_meeting_sessions meeting
  where meeting.id = p_session_id and meeting.ended_at is null
  limit 1;
  if v_channel_id is null then
    raise exception 'Meeting session is no longer active' using errcode = 'P0002';
  end if;

  v_result := private.keruv_record_blocked_attempt(
    p_user_id,
    v_channel_id,
    p_message_id,
    case
      when p_category in ('adult_content','sexual_harassment') then 'sexual_harassment'
      when p_category in ('threat','doxxing') then 'threat'
      when p_category in ('dangerous_link','scam') then 'illegal_activity'
      when p_category = 'private_information' then 'private_information'
      else p_category
    end,
    coalesce(nullif(btrim(p_label), ''), 'Contenido bloqueado por las normas de seguridad')
  );
  return v_result;
end;
$function$;

revoke all on function public.record_community_meeting_moderation_attempt(uuid,uuid,uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.record_community_meeting_moderation_attempt(uuid,uuid,uuid,text,text)
  to service_role;

create or replace function public.register_rafael_meeting_gemini_signal(
  p_session_id uuid,
  p_message_id uuid,
  p_user_id uuid,
  p_channel_id uuid,
  p_body_hash text,
  p_category text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_message public.community_meeting_messages%rowtype;
  v_result jsonb;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Only the trusted server can register Rafael meeting findings' using errcode = '42501';
  end if;

  select message.* into v_message
  from public.community_meeting_messages message
  join public.community_meeting_sessions meeting on meeting.id = message.session_id
  where message.id = p_message_id
    and message.session_id = p_session_id
    and message.author_id = p_user_id
    and message.channel_id = p_channel_id
    and meeting.ended_at is null
    and md5(message.body) = p_body_hash
  limit 1;

  if v_message.id is null then
    return jsonb_build_object('applied', false, 'reason', 'message_not_found_or_changed');
  end if;

  if exists (
    select 1 from private.community_guardian_warning_events event
    where event.message_id = p_message_id
  ) then
    return jsonb_build_object('applied', false, 'reason', 'already_moderated');
  end if;

  v_result := private.keruv_record_blocked_attempt(
    p_user_id,
    p_channel_id,
    p_message_id,
    case
      when p_category in ('threat','doxxing') then 'threat'
      when p_category = 'sexual_harassment' then 'sexual_harassment'
      when p_category = 'harassment' then 'harassment'
      when p_category = 'hate_speech' then 'hate_speech'
      when p_category = 'vulgarity' then 'vulgarity'
      when p_category = 'illegal_activity' then 'illegal_activity'
      else 'personal_attack'
    end,
    'Clasificación contextual de RAFAEL'
  );

  if coalesce((v_result ->> 'recorded')::boolean, false) then
    delete from public.community_meeting_messages where id = p_message_id;
  end if;

  return jsonb_build_object(
    'applied', coalesce((v_result ->> 'recorded')::boolean, false),
    'warning_count', v_result -> 'warning_count',
    'timeout_applied', v_result -> 'timeout_applied'
  );
end;
$function$;

revoke all on function public.register_rafael_meeting_gemini_signal(uuid,uuid,uuid,uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.register_rafael_meeting_gemini_signal(uuid,uuid,uuid,uuid,text,text)
  to service_role;

create or replace function private.keruv_apply_rafael_escalation(
  p_target_user_id uuid,
  p_channel_id uuid,
  p_source_message_id uuid,
  p_category text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_founder_id uuid;
  v_warning_count integer := 0;
  v_duration_minutes integer;
  v_expires_at timestamptz;
  v_reason text;
  v_handle text;
  v_mention text;
  v_category_label text;
  v_duration_label text;
  v_description text;
  v_existing private.community_member_restrictions%rowtype;
  v_applied_expires_at timestamptz;
begin
  if p_target_user_id is null or p_channel_id is null or p_source_message_id is null
     or p_category not in (
       'personal_attack','sexual_harassment','harassment','hate_speech',
       'vulgarity','illegal_activity','link_sharing','private_information'
     ) then
    return jsonb_build_object('applied', false, 'reason', 'invalid_signal');
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_target_user_id::text, 0)
  );

  select owner_control.founder_user_id
    into v_founder_id
  from private.community_founder_control owner_control
  where owner_control.singleton = true
  limit 1;

  if v_founder_id is null or p_target_user_id = v_founder_id then
    return jsonb_build_object('applied', false, 'reason', 'founder_exempt');
  end if;

  select count(*)::integer
    into v_warning_count
  from private.community_guardian_warning_events event
  where event.user_id = p_target_user_id
    and event.created_at >= clock_timestamp() - interval '30 days'
    and event.severity <> 'high';

  if v_warning_count < 3 then
    return jsonb_build_object('applied', false, 'reason', 'below_threshold', 'warning_count', v_warning_count);
  end if;

  v_duration_minutes := case
    when v_warning_count = 3 then 10
    when v_warning_count = 4 then 60
    else 1440
  end;
  v_expires_at := clock_timestamp() + make_interval(mins => v_duration_minutes);

  select restriction.*
    into v_existing
  from private.community_member_restrictions restriction
  where restriction.user_id = p_target_user_id
  for update;

  if found and v_existing.revoked_at is null and (
       v_existing.restriction_type in ('ban','kick')
       or (v_existing.restriction_type = 'timeout' and v_existing.expires_at > clock_timestamp())
     ) then
    return jsonb_build_object('applied', false, 'reason', 'already_restricted',
      'expires_at', v_existing.expires_at);
  end if;

  if not exists (select 1 from public.profiles profile where profile.id = p_target_user_id) then
    return jsonb_build_object('applied', false, 'reason', 'profile_missing');
  end if;

  v_category_label := case p_category
    when 'sexual_harassment' then 'acoso sexual o spam sexual'
    when 'harassment' then 'hostigamiento'
    when 'hate_speech' then 'conducta discriminatoria'
    when 'vulgarity' then 'groserías, obscenidad o doble sentido ofensivo'
    when 'illegal_activity' then 'actividad ilícita'
    when 'link_sharing' then 'publicación reiterada de enlaces externos'
    when 'private_information' then 'publicación de datos privados'
    else 'ataques personales'
  end;
  v_duration_label := case
    when v_duration_minutes = 10 then '10 minutos'
    when v_duration_minutes = 60 then '1 hora'
    else '24 horas'
  end;
  v_reason := left(
    'KÉRUV: silencio automático tras ' || v_warning_count::text
      || ' infracciones moderadas verificadas en 30 días (' || v_category_label || ').',
    450
  );

  select coalesce(nullif(btrim(member_profile.account_name), ''), 'miembro')
    into v_handle
  from public.community_member_profiles member_profile
  where member_profile.user_id = p_target_user_id
  limit 1;
  v_handle := left(replace(replace(replace(replace(replace(
    coalesce(v_handle, 'miembro'), '{', ''), '}', ''), '|', ''), chr(10), ''), chr(13), ''), 80);
  if v_handle = '' then v_handle := 'miembro'; end if;
  v_mention := '@{' || p_target_user_id::text || '|' || v_handle || '}';

  insert into private.community_member_restrictions (
    user_id, restriction_type, reason, issued_by, issued_at, expires_at,
    revoked_by, revoked_at, revocation_reason
  )
  values (
    p_target_user_id, 'timeout', v_reason, v_founder_id, clock_timestamp(), v_expires_at,
    null, null, null
  )
  on conflict (user_id) do update
  set restriction_type = 'timeout',
      reason = excluded.reason,
      issued_by = excluded.issued_by,
      issued_at = excluded.issued_at,
      expires_at = excluded.expires_at,
      revoked_by = null,
      revoked_at = null,
      revocation_reason = null
  where private.community_member_restrictions.revoked_at is not null
     or (private.community_member_restrictions.restriction_type = 'timeout'
         and private.community_member_restrictions.expires_at <= clock_timestamp())
  returning expires_at into v_applied_expires_at;

  if v_applied_expires_at is null then
    return jsonb_build_object('applied', false, 'reason', 'restriction_race');
  end if;
  v_expires_at := v_applied_expires_at;

  insert into private.community_security_audit (
    actor_user_id, target_user_id, action_key, reason, details
  )
  values (
    v_founder_id,
    p_target_user_id,
    'member_timed_out',
    v_reason,
    jsonb_build_object(
      'actor_type', 'automated_guardian',
      'automated', true,
      'automated_by', 'keruv',
      'policy', 'rafael_three_strikes_30_days',
      'warning_count', v_warning_count,
      'duration_minutes', v_duration_minutes,
      'expires_at', v_expires_at,
      'channel_id', p_channel_id,
      'source_message_id', p_source_message_id,
      'category', p_category,
      'authorized_by', 'community_founder'
    )
  );

  v_description := v_mention || ': KÉRUV tomó el caso tras '
    || v_warning_count::text || ' infracciones verificadas en los últimos 30 días. '
    || 'Se aplicó un silencio temporal de ' || v_duration_label
    || '. Durante ese periodo no podrás enviar mensajes ni reaccionar en PeakScore Community. '
    || 'La medida vence automáticamente; no es un baneo.';

  insert into public.community_bot_messages (
    channel_id, bot_key, command_key, body, metadata
  )
  values (
    p_channel_id,
    'keruv',
    'automatic_timeout',
    v_description,
    jsonb_build_object(
      'tone', 'warning',
      'title', 'Silencio temporal aplicado',
      'description', v_description,
      'target_user_id', p_target_user_id::text,
      'expires_at', v_expires_at,
      'duration_minutes', v_duration_minutes,
      'fields', jsonb_build_array(
        jsonb_build_object('label', 'Miembro', 'value', '@' || v_handle),
        jsonb_build_object('label', 'Motivo', 'value', v_category_label),
        jsonb_build_object('label', 'Infracciones · 30 días', 'value', v_warning_count::text),
        jsonb_build_object('label', 'Duración', 'value', v_duration_label),
        jsonb_build_object('label', 'Vence (UTC)', 'value', to_char(v_expires_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI'))
      ),
      'footer', 'KÉRUV · Acción automática autorizada por Founder · Se levanta al vencer el plazo'
    )
  );

  return jsonb_build_object(
    'applied', true,
    'warning_count', v_warning_count,
    'duration_minutes', v_duration_minutes,
    'expires_at', v_expires_at
  );
end;
$function$;

revoke all on function private.keruv_apply_rafael_escalation(uuid,uuid,uuid,text)
  from public, anon, authenticated, service_role;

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
  v_is_trusted_staff boolean := false;
  v_expires_at timestamptz;
  v_active boolean := false;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select exists (
    select 1
    from public.community_member_roles member_role
    where member_role.user_id = v_user_id
      and member_role.role_key in ('fundador','administrador','moderador','profesor','docente')
  ) into v_is_trusted_staff;

  if not v_is_trusted_staff then
    select users.created_at into v_created_at
    from auth.users users
    where users.id = v_user_id;

    if v_created_at is not null and v_created_at >= clock_timestamp() - interval '20 minutes' then
      select incident.expires_at into v_expires_at
      from private.community_miguel_incidents incident
      where incident.incident_key = 'join_raid'
        and incident.status = 'active'
        and incident.expires_at > clock_timestamp()
      order by incident.started_at desc
      limit 1;
      v_active := v_expires_at is not null;
    end if;
  end if;

  return jsonb_build_object(
    'active', v_active,
    'expires_at', case when v_active then v_expires_at else null end
  );
end;
$function$;

revoke all on function public.get_my_miguel_raid_hold() from public, anon;
grant execute on function public.get_my_miguel_raid_hold() to authenticated;

commit;
;
