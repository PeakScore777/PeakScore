-- Persist RAFAEL's human-readable warning in the ordinary chat message body.
-- The frontend renders this as a normal author message, not a moderation embed.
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
  v_mention text;
begin
  if new.author_id is null or new.body is null or char_length(new.body) < 4 then
    return new;
  end if;

  v_body := translate(v_body, 'áéíóúüñ', 'aeiouun');
  v_body := replace(v_body, chr(8203), '');
  v_body := replace(v_body, chr(8204), '');
  v_body := replace(v_body, chr(8205), '');
  v_body := replace(v_body, chr(8288), '');
  v_body := replace(v_body, chr(65279), '');
  v_body := regexp_replace(v_body, '[[:space:]]+', ' ', 'g');

  if v_body ~ '(^|[^a-z0-9])(te voy a matar|voy a matarte|te voy a golpear|te voy a pegar|te voy a hacer dano|te voy a romper la cara|te voy a encontrar|ojala te mueras|te voy a hacer mierda)([^a-z0-9]|$)' then
    v_category := 'threat';
    v_severity := 'high';
    v_label := 'Amenaza explícita';
  elsif
    v_body ~ '(^|[^a-z0-9])((eres|sos|pareces)[[:space:]]+(un[[:space:]]+|una[[:space:]]+)?(idiota|imbecil|estupido|pendejo|malparido|malparida|perra|basura|retrasado|maricon))([^a-z0-9]|$)'
    or v_body ~ '(^|[^a-z0-9])(hijo de puta|hija de puta|vete a la mierda|vete a la verga|malparido de mierda|perra de mierda|maricon de mierda)([^a-z0-9]|$)'
    -- Standalone/direct opening insults: catch the exact short attacks shown in
    -- the community test while leaving educational/contextual mentions alone.
    or v_body ~ '^[[:space:]]*(imbecil|idiota|estupido|pendejo|malparido|malparida|perra|basura|retrasado|maricon|mamador de pene|mamadora de pene)([[:space:][:punct:]]|$)'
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
  values (new.id, new.author_id, new.channel_id, v_category, v_severity)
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
  v_handle := left(replace(replace(replace(replace(replace(coalesce(v_handle, 'miembro'), '{', ''), '}', ''), '|', ''), chr(10), ''), chr(13), ''), 80);
  if v_handle = '' then v_handle := 'miembro'; end if;
  v_mention := '@{' || new.author_id::text || '|' || v_handle || '}';

  select count(*)::integer, min(event.created_at)
    into v_warning_count, v_first_warning_at
  from private.community_guardian_warning_events event
  where event.user_id = new.author_id
    and event.created_at >= clock_timestamp() - interval '30 days';

  if v_warning_count >= 3 then
    v_title := 'Reincidencia remitida a moderación';
    v_description := v_mention
      || ': se registró una nueva infracción de convivencia. Esta es la advertencia '
      || v_warning_count::text
      || ' en los últimos 30 días. El caso quedó señalado para revisión humana; el equipo de moderación decidirá si corresponde aplicar una restricción, incluido el baneo. RAFAEL no aplica baneos automáticamente.';
    v_next_step := 'Revisión humana por el equipo de moderación';
  elsif v_warning_count = 2 then
    v_title := 'Segunda advertencia de convivencia';
    v_description := v_mention
      || ': se detectó otra conducta que incumple las normas. Si continúa, el caso se remitirá al equipo de moderación y podrá derivar en sanciones, incluido el baneo de PeakScore Community.';
    v_next_step := 'Una nueva reincidencia será remitida a moderación';
  else
    v_title := 'Advertencia de convivencia';
    v_description := v_mention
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
    v_description,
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
    insert into private.community_guardian_review_queue (
      user_id, channel_id, category, warning_count,
      first_warning_at, last_warning_at, status
    )
    values (
      new.author_id, new.channel_id, v_category, v_warning_count,
      coalesce(v_first_warning_at, clock_timestamp()), clock_timestamp(), 'pending'
    )
    on conflict (user_id) where status = 'pending'
    do update set
      channel_id = excluded.channel_id,
      category = excluded.category,
      warning_count = greatest(private.community_guardian_review_queue.warning_count, excluded.warning_count),
      last_warning_at = excluded.last_warning_at,
      updated_at = clock_timestamp();
  end if;

  return new;
end;
$function$;
;
