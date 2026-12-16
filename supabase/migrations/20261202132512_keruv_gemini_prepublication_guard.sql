begin;

-- Known explicit-adult domains are rejected even when the sender is Founder/staff.
-- The general external-link exemption remains intact for legitimate educational links.
create or replace function private.keruv_text_has_adult_link(p_text text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_text text := private.keruv_normalize_url_scan_text(p_text);
begin
  return v_text ~
    '(^|[^a-z0-9])(porn[[:space:]._/-]*hub|xnxx|xvideos|xhamster|redtube|youporn|tube8|spankbang|eporner|thumbzilla|brazzers|bangbros|chaturbate|stripchat|cam4|livejasmin|onlyfans)([.]|/|[?#:]|[[:space:]]|$)';
end;
$function$;

revoke all on function private.keruv_text_has_adult_link(text)
  from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.keruv_guard_community_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_duplicate_key text := private.keruv_normalize_chat_content(new.body);
  v_is_staff boolean := false;
  v_unique_mentions integer := 0;
begin
  if v_actor is null or new.author_id is distinct from v_actor then
    raise exception using errcode = '42501', message = 'KERUV_INVALID_AUTHOR';
  end if;

  if char_length(coalesce(new.body, '')) > 2000 then
    raise exception using errcode = '22023', message = 'El mensaje supera los 2.000 caracteres.';
  end if;

  -- Adult-content links are blocked for every role, including Founder and staff.
  -- This check runs before the legacy staff exception for ordinary external links.
  if private.keruv_text_has_adult_link(new.body) then
    raise exception using errcode = 'P0001', message = 'KERUV_ADULT_CONTENT';
  end if;

  select exists (
    select 1
    from public.community_member_roles member_role
    where member_role.user_id = new.author_id
      and member_role.role_key in ('fundador', 'administrador', 'moderador', 'profesor', 'docente')
  )
  into v_is_staff;

  if not v_is_staff then
    select count(distinct mention[1])::integer
      into v_unique_mentions
    from regexp_matches(
      coalesce(new.body, ''),
      '@\{([0-9a-f-]{36})\|[^}]{1,80}\}',
      'gi'
    ) as mention;

    if v_unique_mentions > 5 then
      raise exception using errcode = 'P0001', message = 'KERUV_MASS_MENTION';
    end if;
  end if;

  if private.keruv_text_has_suspicious_link(new.body) then
    raise exception using errcode = 'P0001', message = 'KERUV_SUSPICIOUS_LINK';
  end if;

  if not v_is_staff and private.keruv_text_has_external_link(new.body) then
    raise exception using errcode = 'P0001', message = 'KERUV_EXTERNAL_LINK';
  end if;

  if tg_op = 'INSERT'
     and char_length(v_duplicate_key) >= 12
     and exists (
       select 1
       from public.community_messages previous_message
       where previous_message.author_id = v_actor
         and previous_message.channel_id = new.channel_id
         and private.keruv_normalize_chat_content(previous_message.body) = v_duplicate_key
         and previous_message.created_at > v_now - interval '12 seconds'
     )
  then
    raise exception using errcode = 'P0001', message = 'KERUV_DUPLICATE_MESSAGE';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_keruv_security_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_guard_definition text := pg_catalog.pg_get_functiondef('private.keruv_guard_community_message()'::regprocedure);
begin
  if not private.is_community_founder() then
    raise exception 'Only the founder can inspect KERUV security status'
      using errcode = '42501';
  end if;

  return jsonb_build_object(
    'messages_per_minute', 5,
    'rate_limit_active', exists (
      select 1
      from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_rate_limit'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    ),
    'adult_content_guard_active', position('keruv_text_has_adult_link' in v_guard_definition) > 0
      and position('KERUV_ADULT_CONTENT' in v_guard_definition) > 0,
    'gemini_budget_guard_installed', to_regprocedure('public.consume_keruv_gemini_budget()') is not null,
    'external_link_guard_active', position('keruv_text_has_external_link' in v_guard_definition) > 0,
    'suspicious_link_guard_active', position('keruv_text_has_suspicious_link' in v_guard_definition) > 0,
    'mass_mention_guard_active', position('v_unique_mentions' in v_guard_definition) > 0
      and position('KERUV_MASS_MENTION' in v_guard_definition) > 0,
    'duplicate_guard_active', position('v_duplicate_key' in v_guard_definition) > 0
      and position('12 seconds' in v_guard_definition) > 0,
    'repeated_content_guard_active', exists (
      select 1
      from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_keruv_repeated_content'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    ),
    'phone_number_guard_active', exists (
      select 1
      from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_keruv_phone_guard'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    ),
    'rafael_auto_escalation_active', (
      to_regprocedure('private.keruv_apply_rafael_escalation(uuid,uuid,uuid,text)') is not null
      and exists (
        select 1 from pg_catalog.pg_trigger trigger_row
        join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
        join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
        where schema_row.nspname = 'public'
          and table_row.relname = 'community_messages'
          and trigger_row.tgname = 'community_messages_rafael_conduct_guard'
          and not trigger_row.tgisinternal
          and trigger_row.tgenabled <> 'D'
      )
    ),
    'rafael_auto_timeout_threshold', 3,
    'rafael_auto_timeout_policy', jsonb_build_object(
      '3', '10 minutos',
      '4', '1 hora',
      '5+', '24 horas'
    ),
    'profile_link_guard_active', exists (
      select 1
      from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_member_profiles'
        and trigger_row.tgname = 'community_member_profiles_keruv_guard'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    )
  );
end;
$function$;

-- Separate, very small KÉRUV Gemini budget so Rafael's moderation worker cannot
-- consume the entire free-tier allowance. There is no paid fallback.
create table if not exists private.community_keruv_gemini_budget (
  bucket text not null check (bucket in ('minute', 'day')),
  window_started_at timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (bucket, window_started_at)
);

alter table private.community_keruv_gemini_budget enable row level security;
revoke all on table private.community_keruv_gemini_budget
  from public, anon, authenticated, service_role;

create or replace function public.consume_keruv_gemini_budget()
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := clock_timestamp();
  v_minute_start timestamptz := date_trunc('minute', clock_timestamp());
  v_day_start timestamptz := date_trunc('day', clock_timestamp() at time zone 'UTC') at time zone 'UTC';
  v_count integer;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Only the trusted server may consume KÉRUV Gemini budget'
      using errcode = '42501';
  end if;

  delete from private.community_keruv_gemini_budget
  where window_started_at < v_now - interval '2 days';

  insert into private.community_keruv_gemini_budget (bucket, window_started_at, request_count)
  values ('minute', v_minute_start, 1)
  on conflict (bucket, window_started_at)
  do update set
    request_count = private.community_keruv_gemini_budget.request_count + 1,
    updated_at = v_now
  where private.community_keruv_gemini_budget.request_count < 3
  returning request_count into v_count;

  if not found then
    return false;
  end if;

  insert into private.community_keruv_gemini_budget (bucket, window_started_at, request_count)
  values ('day', v_day_start, 1)
  on conflict (bucket, window_started_at)
  do update set
    request_count = private.community_keruv_gemini_budget.request_count + 1,
    updated_at = v_now
  where private.community_keruv_gemini_budget.request_count < 60
  returning request_count into v_count;

  if not found then
    return false;
  end if;

  return true;
end;
$function$;

revoke all on function public.consume_keruv_gemini_budget()
  from public, anon, authenticated;
grant execute on function public.consume_keruv_gemini_budget() to service_role;

comment on function public.consume_keruv_gemini_budget() is
  'KÉRUV pre-publication Gemini Free Tier budget: maximum 3 requests/minute and 60/day, service-role only, no paid fallback.';

commit;
;
