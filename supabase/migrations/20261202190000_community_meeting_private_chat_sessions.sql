begin;

create table if not exists public.community_meeting_sessions (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  room_name text not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  started_at timestamptz not null default clock_timestamp(),
  ended_at timestamptz,
  constraint community_meeting_sessions_room_name_nonempty check (char_length(btrim(room_name)) between 1 and 180),
  constraint community_meeting_sessions_end_after_start check (ended_at is null or ended_at >= started_at)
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

alter table public.community_meeting_sessions
  add constraint community_meeting_sessions_id_channel_unique unique (id, channel_id);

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

commit;
