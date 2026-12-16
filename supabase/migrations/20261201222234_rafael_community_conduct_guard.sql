-- RAFAEL: deterministic conduct warnings for direct harassment and explicit threats.
-- Warnings are public only to members who can already read the affected channel.
-- Review history stays in the private schema; this trigger never applies bans/timeouts.

begin;

alter table public.community_bot_messages
  drop constraint if exists community_bot_messages_bot_key_check;

alter table public.community_bot_messages
  add constraint community_bot_messages_bot_key_check
  check (bot_key in ('keruv', 'rafael'));

-- Keep KÉRUV's administrative output private. RAFAEL notices are readable only
-- inside channels the current member is already authorized to view.
drop policy if exists community_bot_messages_read_platform_admin
  on public.community_bot_messages;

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
  );

-- Store only moderation metadata, never the original message body.
create table if not exists private.community_guardian_warning_events (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  category text not null check (category in ('personal_attack', 'threat')),
  severity text not null check (severity in ('moderate', 'high')),
  created_at timestamptz not null default clock_timestamp()
);

create index if not exists community_guardian_warning_events_user_created_idx
  on private.community_guardian_warning_events (user_id, created_at desc);

create index if not exists community_guardian_warning_events_channel_created_idx
  on private.community_guardian_warning_events (channel_id, created_at desc);

alter table private.community_guardian_warning_events enable row level security;
revoke all on private.community_guardian_warning_events from public, anon, authenticated, service_role;

-- Third warning in a rolling 30-day window creates a private human-review case.
-- Rafael does not change a member's access, timeout, or ban state.
create table if not exists private.community_guardian_review_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  category text not null check (category in ('personal_attack', 'threat')),
  warning_count integer not null check (warning_count >= 3),
  first_warning_at timestamptz not null,
  last_warning_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'closed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  resolution text,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);

create index if not exists community_guardian_review_queue_pending_idx
  on private.community_guardian_review_queue (created_at desc)
  where status = 'pending';

create index if not exists community_guardian_review_queue_user_idx
  on private.community_guardian_review_queue (user_id, created_at desc);

alter table private.community_guardian_review_queue enable row level security;
revoke all on private.community_guardian_review_queue from public, anon, authenticated;
grant select, insert, update on private.community_guardian_review_queue to service_role;

create or replace function private.rafael_guard_community_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_body text := lower(coalesce(new.body, ''));
  v_category text;
  v_severity text;
  v_label text;
  v_handle text;
  v_event_id uuid;
  v_warning_count integer := 0;
  v_first_warning_at timestamptz;
  v_description text;
  v_title text;
  v_next_step text;
  v_case_id uuid;
begin
  if new.author_id is null or new.body is null or char_length(new.body) < 4 then
    return new;
  end if;

  -- Normalize accents and invisible formatting for inspection only.
  v_body := translate(v_body, 'áéíóúüñ', 'aeiouun');
  v_body := replace(v_body, chr(8203), '');
  v_body := replace(v_body, chr(8204), '');
  v_body := replace(v_body, chr(8205), '');
  v_body := replace(v_body, chr(8288), '');
  v_body := replace(v_body, chr(65279), '');
  v_body := regexp_replace(v_body, '[[:space:]]+', ' ', 'g');

  -- Explicit threats are treated as high severity. This is deliberately
  -- phrase-based, not a model score or a ban rule.
  if v_body ~ '(^|[^a-z0-9])(te voy a matar|voy a matarte|te voy a golpear|te voy a pegar|te voy a hacer dano|te voy a romper la cara|te voy a encontrar|ojala te mueras|te voy a hacer mierda)([^a-z0-9]|$)' then
    v_category := 'threat';
    v_severity := 'high';
    v_label := 'Amenaza explícita';
  elsif
    v_body ~ '(^|[^a-z0-9])((eres|sos|pareces)[[:space:]]+(un[[:space:]]+|una[[:space:]]+)?(idiota|imbecil|estupido|pendejo|malparido|malparida|perra|basura|retrasado|maricon))([^a-z0-9]|$)'
    or v_body ~ '(^|[^a-z0-9])(hijo de puta|hija de puta|vete a la mierda|vete a la verga|malparido de mierda|perra de mierda|maricon de mierda)([^a-z0-9]|$)'
  then
    v_category := 'personal_attack';
    v_severity := 'moderate';
    v_label := 'Ataque personal';
  else
    return new;
  end if;

  insert into private.community_guardian_warning_events (
    message_id, user_id, channel_id, category, severity
  )
  values (
    new.id, new.author_id, new.channel_id, v_category, v_severity
  )
  on conflict (message_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return new;
  end if;

  select coalesce(nullif(btrim(member_profile.account_name), ''), 'miembro')
    into v_handle
  from public.community_member_profiles member_profile
  where member_profile.user_id = new.author_id
  limit 1;

  v_handle := coalesce(v_handle, 'miembro');

  select count(*)::integer, min(event.created_at)
    into v_warning_count, v_first_warning_at
  from private.community_guardian_warning_events event
  where event.user_id = new.author_id
    and event.created_at >= clock_timestamp() - interval '30 days';

  if v_warning_count >= 3 then
    v_title := 'Reincidencia remitida a moderación';
    v_description := '@' || v_handle
      || ': se registró una nueva infracción de convivencia. Esta es la advertencia '
      || v_warning_count::text
      || ' en los últimos 30 días. El caso quedó señalado para revisión humana; el equipo de moderación decidirá si corresponde aplicar una restricción, incluido el baneo. RAFAEL no aplica baneos automáticamente.';
    v_next_step := 'Revisión humana por el equipo de moderación';
  elsif v_warning_count = 2 then
    v_title := 'Segunda advertencia de convivencia';
    v_description := '@' || v_handle
      || ': se detectó otra conducta que incumple las normas. Si continúa, el caso se remitirá al equipo de moderación y podrá derivar en sanciones, incluido el baneo de PeakScore Community.';
    v_next_step := 'Una nueva reincidencia será remitida a moderación';
  else
    v_title := 'Advertencia de convivencia';
    v_description := '@' || v_handle
      || ': tu mensaje contiene una conducta que puede afectar a otro miembro. Evita los ataques personales y las amenazas. Si la conducta continúa, el equipo de moderación podrá revisar el caso y aplicar las medidas previstas en las normas, incluido el baneo.';
    v_next_step := 'Respeta las normas y evita repetir esta conducta';
  end if;

  insert into public.community_bot_messages (
    channel_id, bot_key, command_key, body, metadata
  )
  values (
    new.channel_id,
    'rafael',
    'warning_' || v_category,
    'RAFAEL emitió una advertencia de convivencia a @' || v_handle || '.',
    jsonb_build_object(
      'tone', 'warning',
      'title', v_title,
      'description', v_description,
      'fields', jsonb_build_array(
        jsonb_build_object('label', 'Miembro', 'value', '@' || v_handle),
        jsonb_build_object('label', 'Motivo detectado', 'value', v_label),
        jsonb_build_object('label', 'Advertencias · 30 días', 'value', v_warning_count::text),
        jsonb_build_object('label', 'Siguiente paso', 'value', v_next_step)
      ),
      'footer', 'RAFAEL · Serafín de la Restauración · Las sanciones requieren revisión humana'
    )
  );

  if v_warning_count >= 3 then
    select queue.id
      into v_case_id
    from private.community_guardian_review_queue queue
    where queue.user_id = new.author_id
      and queue.status = 'pending'
    order by queue.created_at desc
    limit 1;

    if v_case_id is null then
      insert into private.community_guardian_review_queue (
        user_id, channel_id, category, warning_count,
        first_warning_at, last_warning_at, status
      )
      values (
        new.author_id, new.channel_id, v_category, v_warning_count,
        coalesce(v_first_warning_at, clock_timestamp()), clock_timestamp(), 'pending'
      );
    else
      update private.community_guardian_review_queue
      set channel_id = new.channel_id,
          category = v_category,
          warning_count = greatest(warning_count, v_warning_count),
          last_warning_at = clock_timestamp(),
          updated_at = clock_timestamp()
      where id = v_case_id;
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function private.rafael_guard_community_message()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_rafael_conduct_guard
  on public.community_messages;

create trigger community_messages_rafael_conduct_guard
after insert on public.community_messages
for each row
execute function private.rafael_guard_community_message();

comment on function private.rafael_guard_community_message() is
  'RAFAEL warns on narrow, deterministic patterns of direct personal attacks and explicit threats. It records a private review case after three warnings in 30 days and never bans or times out automatically.';

comment on table private.community_guardian_warning_events is
  'Private minimal audit of RAFAEL conduct warnings. Stores rule category and IDs, never message body text.';

comment on table private.community_guardian_review_queue is
  'Private human-review queue opened by RAFAEL after three conduct warnings in a rolling 30-day window. No automatic sanctions.';

commit;
;
