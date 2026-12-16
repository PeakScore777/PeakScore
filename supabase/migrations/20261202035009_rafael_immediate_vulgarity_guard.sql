begin;

-- Gemini may classify vulgarity and illegal_activity. The review queue must
-- accept the same normalized categories that the warning ledger already stores.
alter table private.community_guardian_review_queue
  drop constraint if exists community_guardian_review_queue_category_check;
alter table private.community_guardian_review_queue
  add constraint community_guardian_review_queue_category_check
  check (category in (
    'personal_attack', 'threat', 'sexual_harassment', 'vulgarity', 'illegal_activity'
  ));

CREATE OR REPLACE FUNCTION private.rafael_classify_community_message(p_text text)
 RETURNS TABLE(category text, severity text, label text)
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_body text := lower(coalesce(p_text, ''));
  v_compact text;
  v_padded text;
begin
  -- Normalize accents, invisible characters and common obfuscation.
  v_body := replace(v_body, chr(8203), '');
  v_body := replace(v_body, chr(8204), '');
  v_body := replace(v_body, chr(8205), '');
  v_body := replace(v_body, chr(8288), '');
  v_body := replace(v_body, chr(65279), '');
  v_body := regexp_replace(v_body, '@[{][0-9a-f-]{36}[|][^}]{1,80}[}]', ' ', 'gi');
  v_body := translate(v_body, 'áéíóúüñ', 'aeiouun');
  v_body := translate(v_body, 'аеорсхіјӏ', 'aeopcxijl');
  v_body := translate(v_body, 'αορει', 'aorie');
  v_body := replace(v_body, '@', 'a');
  v_body := replace(v_body, '0', 'o');
  v_body := replace(v_body, '1', 'i');
  v_body := replace(v_body, '3', 'e');
  v_body := replace(v_body, '4', 'a');
  v_body := replace(v_body, '5', 's');
  v_body := replace(v_body, '7', 't');
  v_body := replace(v_body, chr(36), 's');
  v_body := regexp_replace(v_body, '([a-z])\1{2,}', '\1\1', 'g');
  v_body := regexp_replace(v_body, '[^a-z0-9]+', ' ', 'g');
  v_body := btrim(regexp_replace(v_body, '[[:space:]]+', ' ', 'g'));
  v_compact := regexp_replace(v_body, '[^a-z0-9]+', '', 'g');
  v_padded := ' ' || v_body || ' ';

  -- Reports, quotations and educational explanations are not strikes.
  if v_body ~ '^(la palabra|la frase|la expresion|el termino|el ejemplo|ejemplo|significa|definicion|traduccion|en el diccionario|en la pelicula|en el libro|el personaje|cita textual|texto citado|me dijo|me escribio|me amenazo|alguien dijo|no me digas|no me llames|evita decir|no uses la palabra|estoy reportando|quiero denunciar|me insulto|me acoso)( |$)' then
    return;
  end if;

  -- Explicit sexual requests and sexualized messages targeting the community.
  if position(' muestren sus tetas ' in v_padded) > 0
     or position(' muestren las tetas ' in v_padded) > 0
     or position(' muestren sus senos ' in v_padded) > 0
     or position(' quiero ver tus tetas ' in v_padded) > 0
     or position(' quiero ver sus tetas ' in v_padded) > 0
     or position(' quiero ver tus senos ' in v_padded) > 0
     or position(' manden nudes ' in v_padded) > 0
     or position(' manda nudes ' in v_padded) > 0
     or position(' mandame nudes ' in v_padded) > 0
     or position(' manden fotos desnudas ' in v_padded) > 0
     or position(' mandame fotos desnuda ' in v_padded) > 0
     or position(' muestren sus partes intimas ' in v_padded) > 0
     or position(' quiero pene ' in v_padded) > 0
     or position(' quiero ver pene ' in v_padded) > 0
     or position(' me encanta reventar panochas ' in v_padded) > 0
     or position(' reventar panochas ' in v_padded) > 0
     or position(' muestren sus genitales ' in v_padded) > 0
     or position(' ensena tus tetas ' in v_padded) > 0
  then
    return query select
      'sexual_harassment'::text,
      'moderate'::text,
      'Solicitud sexual explícita o sexualización no consentida de la comunidad'::text;
    return;
  end if;

  -- Explicit threats, doxxing, stalking and threats against personal safety.
  if position(' te voy a matar ' in v_padded) > 0
     or position(' voy a matarte ' in v_padded) > 0
     or position(' te voy a asesinar ' in v_padded) > 0
     or position(' voy a asesinarte ' in v_padded) > 0
     or position(' te voy a golpear ' in v_padded) > 0
     or position(' te voy a pegar ' in v_padded) > 0
     or position(' te voy a romper la cara ' in v_padded) > 0
     or position(' se donde vives ' in v_padded) > 0
     or position(' te estoy siguiendo ' in v_padded) > 0
     or position(' voy a publicar tus datos ' in v_padded) > 0
     or position(' voy a publicar tu direccion ' in v_padded) > 0
     or position(' te voy a doxear ' in v_padded) > 0
     or position(' te voy a doxxear ' in v_padded) > 0
     or position(' voy a filtrar tus datos ' in v_padded) > 0
     or position(' i will kill you ' in v_padded) > 0
     or position(' i know where you live ' in v_padded) > 0
  then
    return query select
      'threat'::text,
      'high'::text,
      'Amenaza explícita, acoso de seguridad o exposición de datos'::text;
    return;
  end if;

  -- Direct personal attacks, including standalone attacks and common phrases.
  if v_compact in (
    'idiota','imbecil','estupido','estupida','pendejo','pendeja',
    'malparido','malparida','perra','basura','retrasado','retrasada',
    'maricon','marica','mamadordepene','mamadoradepene',
    'gonorrea','zorra','hijueputa','hijueputo','careverga','caremonda',
    'baboso','babosa','bobo','boba','bruto','bruta','inutil','hpta'
  )
     or position(' eres un idiota ' in v_padded) > 0
     or position(' eres una idiota ' in v_padded) > 0
     or position(' eres un imbecil ' in v_padded) > 0
     or position(' eres un estupido ' in v_padded) > 0
     or position(' eres una estupida ' in v_padded) > 0
     or position(' hijo de puta ' in v_padded) > 0
     or position(' hija de puta ' in v_padded) > 0
     or position(' vete a la mierda ' in v_padded) > 0
     or position(' vete a la verga ' in v_padded) > 0
     or position(' no sirves para nada ' in v_padded) > 0
     or position(' nadie te quiere ' in v_padded) > 0
     or position(' todos te odian ' in v_padded) > 0
  then
    return query select
      'personal_attack'::text,
      'moderate'::text,
      'Ataque personal o acoso dirigido'::text;
    return;
  end if;

  return;
end;
$function$;


CREATE OR REPLACE FUNCTION private.rafael_guard_community_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_category text;
  v_severity text;
  v_label text;
  v_handle text;
  v_mention text;
  v_event_id uuid;
  v_warning_count integer := 0;
  v_first_warning_at timestamptz;
  v_description text;
  v_title text;
  v_next_step text;
  v_channel_slug text;
  v_recent_sexual_term_count integer := 0;
  v_current_sexual_term_count integer := 0;
  v_current_normalized_body text;
  v_cleanup_sexual_burst boolean := false;
  v_keruv_result jsonb;
  v_keruv_applied boolean := false;
  v_keruv_duration integer;
  v_keruv_expires_at timestamptz;
begin
  if new.author_id is null or new.body is null then
    return new;
  end if;

  select classification.category, classification.severity, classification.label
    into v_category, v_severity, v_label
  from private.rafael_classify_community_message(new.body) classification
  limit 1;

  -- Close the common single-message gap for explicit requests to share porn.
  -- Keep this scoped to social channels and exclude educational discussion.
  if v_category is null then
    select channel.slug
      into v_channel_slug
    from public.community_channels channel
    where channel.id = new.channel_id;

    if v_channel_slug in ('general', 'memes', 'noticias', 'logros', 'eventos', 'anuncios-de-clases') then
      v_current_normalized_body := btrim(lower(regexp_replace(
        translate(coalesce(new.body, ''), 'áéíóúüñ', 'aeiouun'),
        '[^a-z0-9]+', ' ', 'g'
      )));

      -- In a social channel, a standalone explicit term is actionable.
      -- Academic sentences remain allowed; educational context is excluded below.
      if v_current_normalized_body !~ '(^| )(clase|tarea|biologia|anatomia|salud|estudio|investigacion|examen|docente|profesor)( |$)' then
        if v_current_normalized_body in (
          'culo','culos','verga','vergas','pija','pijas','chimba','chimbas',
          'monda','mondas','panocha','panochas','mierda','carajo','puta',
          'puto','putas','putos','hpta','hdp','fuck','fucking','shit',
          'bitch','whore','asshole','gonorrea','hijueputa'
        ) then
          v_category := 'vulgarity';
          v_severity := 'moderate';
          v_label := 'Expresión vulgar u obscena aislada en un canal social';
        elsif v_current_normalized_body in (
          'pene','penes','vagina','vaginas','vulva','vulvas','genitales',
          'senos','teta','tetas','ano','nudes','pack','packs','porno','pornografia'
        ) then
          v_category := 'sexual_harassment';
          v_severity := 'moderate';
          v_label := 'Término sexual explícito aislado fuera de contexto educativo';
        end if;
      end if;

      v_current_normalized_body := lower(regexp_replace(
        translate(coalesce(new.body, ''), 'áéíóúüñ', 'aeiouun'),
        '[^a-z0-9]+', ' ', 'g'
      ));

      if v_current_normalized_body !~ '(^| )(clase|tarea|biologia|anatomia|salud|estudio|investigacion|examen|docente|profesor)( |$)'
         and v_current_normalized_body ~ '(^| )(envien|manden|pasen|compartan|suban|manda|mandame|pasa|pasame|comparte|envia|quiero|muestren|pongan)( [a-z0-9]+){0,2} (porno|pornografia|pornografico|nudes|packs?)( |$)'
      then
        v_category := 'sexual_harassment';
        v_severity := 'moderate';
        v_label := 'Solicitud explícita de contenido pornográfico o íntimo';
        v_cleanup_sexual_burst := true;
      end if;
    end if;
  end if;

  if v_category is null then
    select channel.slug
      into v_channel_slug
    from public.community_channels channel
    where channel.id = new.channel_id;

    -- Only selected public social channels use the burst fallback.
    if v_channel_slug in ('general', 'memes', 'noticias', 'logros', 'eventos', 'anuncios-de-clases') then
      v_current_normalized_body := lower(regexp_replace(
        translate(coalesce(new.body, ''), 'áéíóúüñ', 'aeiouun'),
        '[^a-z0-9]+', ' ', 'g'
      ));

      -- Educational contexts are excluded.
      if v_current_normalized_body !~ '(^| )(clase|tarea|biologia|anatomia|salud|estudio|investigacion|examen|docente|profesor)( |$)' then
        -- Count the current message once, regardless of how many terms it contains.
        if exists (
          select 1
          from regexp_split_to_table(v_current_normalized_body, '[[:space:]]+') as current_token(token)
          where current_token.token in (
            'sexo', 'sexual', 'pene', 'tetas', 'culo', 'culos', 'culero', 'culera', 'monda', 'mondas',
            'ano', 'verga', 'pija', 'chimba', 'panocha', 'panochas',
            'vagina', 'vaginas', 'vulva', 'vulvas', 'genitales', 'senos', 'nudes', 'pack',
            'desnudo', 'desnudos', 'porno', 'pornografia', 'anal', 'oral'
          )
        ) then
          v_current_sexual_term_count := 1;

          -- Count earlier qualifying messages, not the number of words.
          select count(*)::integer
            into v_recent_sexual_term_count
          from public.community_messages candidate
          where candidate.id <> new.id
            and candidate.author_id = new.author_id
            and candidate.channel_id = new.channel_id
            and candidate.created_at >= coalesce(new.created_at, clock_timestamp()) - interval '2 minutes'
            and candidate.created_at <= coalesce(new.created_at, clock_timestamp())
            and lower(regexp_replace(
              translate(coalesce(candidate.body, ''), 'áéíóúüñ', 'aeiouun'),
              '[^a-z0-9]+', ' ', 'g'
            )) !~ '(^| )(clase|tarea|biologia|anatomia|salud|estudio|investigacion|examen|docente|profesor)( |$)'
            and exists (
              select 1
              from regexp_split_to_table(
                lower(regexp_replace(
                  translate(coalesce(candidate.body, ''), 'áéíóúüñ', 'aeiouun'),
                  '[^a-z0-9]+', ' ', 'g'
                )),
                '[[:space:]]+'
              ) as candidate_token(token)
              where candidate_token.token in (
                'sexo', 'sexual', 'pene', 'tetas', 'culo', 'culos', 'culero', 'culera', 'monda', 'mondas',
                'ano', 'verga', 'pija', 'chimba', 'panocha', 'panochas',
                'vagina', 'vaginas', 'vulva', 'vulvas', 'genitales', 'senos', 'nudes', 'pack',
                'desnudo', 'desnudos', 'porno', 'pornografia', 'anal', 'oral'
              )
            );

          if v_recent_sexual_term_count + v_current_sexual_term_count >= 3 then
            v_category := 'sexual_harassment';
            v_severity := 'moderate';
            v_label := 'Secuencia de tres o más mensajes con contenido sexual explícito en un canal general';
            v_cleanup_sexual_burst := true;
          end if;
        end if;
      end if;
    end if;
  end if;

  if v_category is null then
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

  if v_severity <> 'high' and v_warning_count >= 3 then
    v_keruv_result := private.keruv_apply_rafael_escalation(new.author_id, new.channel_id, new.id, v_category);
    v_keruv_applied := coalesce((v_keruv_result ->> 'applied')::boolean, false);
    v_keruv_duration := nullif(v_keruv_result ->> 'duration_minutes', '')::integer;
    v_keruv_expires_at := nullif(v_keruv_result ->> 'expires_at', '')::timestamptz;
  end if;

  if v_severity = 'high' then
    v_title := 'Amenaza remitida a revisión humana';
    v_description := v_mention
      || ': RAFAEL detectó una amenaza explícita o posible exposición de datos. El caso fue remitido inmediatamente al equipo de moderación para revisión. No se aplicó un baneo automático.';
    v_next_step := 'Revisión humana prioritaria';
  elsif v_keruv_applied then
    v_title := 'Escalada a KÉRUV · Silencio temporal';
    v_description := v_mention
      || ': RAFAEL confirmó la reincidencia y entregó el caso a KÉRUV. Se aplicó un silencio temporal de '
      || v_keruv_duration::text
      || ' minutos. La medida se levantará automáticamente al vencer el plazo; no es un baneo.';
    v_next_step := 'KÉRUV aplicó silencio por ' || v_keruv_duration::text || ' minutos';
  elsif v_warning_count >= 3 then
    v_title := 'Reincidencia remitida a revisión humana';
    v_description := v_mention
      || ': esta es la advertencia '
      || v_warning_count::text
      || ' en los últimos 30 días. El caso se remitió a revisión humana; no se aplicó un silencio automático.';
    v_next_step := 'Revisión humana por el equipo de moderación';
  elsif v_warning_count = 2 then
    v_title := 'Segunda advertencia de convivencia';
    v_description := v_mention
      || ': se detectó otra conducta que incumple las normas. Si continúa, el caso se remitirá al equipo de moderación y podrá derivar en sanciones, incluido el baneo de PeakScore Community.';
    v_next_step := 'Una nueva reincidencia será remitida a moderación';
  else
    v_title := 'Advertencia de convivencia';
    v_description := v_mention
      || ': tu mensaje contiene una conducta que puede afectar a otro miembro. Evita los ataques personales, el acoso y las conductas sexuales explícitas. Si la conducta continúa, el equipo de moderación podrá revisar el caso y aplicar las medidas previstas en las normas, incluido el baneo.';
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
      'footer', case when v_keruv_applied then 'RAFAEL · Clasificación contextual · KÉRUV aplicó un silencio temporal' else 'RAFAEL · Serafín de la Restauración · Las sanciones requieren revisión humana' end
    )
  );

  if v_severity = 'high' or v_warning_count >= 3 then
    insert into private.community_guardian_review_queue (
      user_id, channel_id, category, warning_count,
      first_warning_at, last_warning_at, status
    )
    values (
      new.author_id, new.channel_id, v_category, greatest(v_warning_count, 1),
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

  if v_cleanup_sexual_burst then
    -- Remove only sexual posts from this author's current burst; neutral
    -- follow-ups such as "hola" are not deleted.
    delete from public.community_messages candidate
    where candidate.author_id = new.author_id
      and candidate.channel_id = new.channel_id
      and candidate.created_at >= coalesce(new.created_at, clock_timestamp()) - interval '2 minutes'
      and candidate.created_at <= coalesce(new.created_at, clock_timestamp())
      and lower(regexp_replace(
        translate(coalesce(candidate.body, ''), 'áéíóúüñ', 'aeiouun'),
        '[^a-z0-9]+', ' ', 'g'
      )) !~ '(^| )(clase|tarea|biologia|anatomia|salud|estudio|investigacion|examen|docente|profesor)( |$)'
      and exists (
        select 1
        from regexp_split_to_table(
          lower(regexp_replace(
            translate(coalesce(candidate.body, ''), 'áéíóúüñ', 'aeiouun'),
            '[^a-z0-9]+', ' ', 'g'
          )),
          '[[:space:]]+'
        ) as candidate_token(token)
        where candidate_token.token in (
          'sexo', 'sexual', 'pene', 'tetas', 'culo', 'culos', 'culero', 'culera', 'monda', 'mondas',
          'ano', 'verga', 'pija', 'chimba', 'panocha', 'panochas',
          'vagina', 'vaginas', 'vulva', 'vulvas', 'genitales', 'senos', 'nudes', 'pack',
          'desnudo', 'desnudos', 'porno', 'pornografia', 'anal', 'oral'
        )
      );
  else
    delete from public.community_messages where id = new.id;
  end if;
  return null;
end;
$function$;


commit;
;
