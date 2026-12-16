begin;

create or replace function private.keruv_normalize_vulgarity_text(p_text text)
returns text
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_text text := lower(coalesce(p_text, ''));
begin
  v_text := replace(v_text, chr(8203), '');
  v_text := replace(v_text, chr(8204), '');
  v_text := replace(v_text, chr(8205), '');
  v_text := replace(v_text, chr(8288), '');
  v_text := replace(v_text, chr(65279), '');
  v_text := translate(v_text, 'áéíóúüñ', 'aeiouun');
  v_text := translate(v_text, 'аеорсхіјӏ', 'aeopcxijl');
  v_text := translate(v_text, 'αορει', 'aorei');
  v_text := translate(v_text, '013457$', 'oieasts');
  v_text := replace(v_text, '@', 'a');
  v_text := regexp_replace(v_text, '([a-z])\1{2,}', '\1\1', 'g');
  v_text := regexp_replace(v_text, '[^a-z0-9]+', ' ', 'g');
  return btrim(regexp_replace(v_text, '[[:space:]]+', ' ', 'g'));
end;
$function$;

revoke all on function private.keruv_normalize_vulgarity_text(text)
  from public, anon, authenticated, service_role;

create or replace function private.keruv_text_has_multilingual_vulgarity(p_text text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_text text := private.keruv_normalize_vulgarity_text(p_text);
begin
  -- Spanish and Latin-American regional slurs, insults and vulgar innuendo.
  if v_text ~ '(^| )(chingo|chingos|chinga|chingar|chingada|chingado|chingados|chingadas|chingon|chingona|chingue|chingas|chinguen|pinche|verga|vergas|vergazo|vergon|pija|pijas|polla|pollas|puto|puta|putos|putas|pendejo|pendeja|pendejos|pendejas|pelotudo|pelotuda|pelotudos|pelotudas|boludo|boluda|boludos|boludas|mierda|mierdas|joder|jodete|jodido|jodida|coño|cojones|cabron|cabrona|cabrones|zorra|zorras|maricon|marica|gonorrea|hijueputa|hijueputo|malparido|malparida|careverga|caremonda|carechimba|careculo|mamaguevo|mamabicho|hpta|hdp|nepe|nopor|setzo|chocha|chochas|panocha|panochas|companochas|vibrador|vibradores|culero|culera|culiao|culiada|cagada|cagado|cagando|carajo|bastardo|bastarda|zopenco)( |$)' then
    return true;
  end if;

  -- English.
  if v_text ~ '(^| )(fuck|fucks|fucked|fucking|motherfucker|motherfuckers|shit|shitty|bullshit|shithead|asshole|assholes|bitch|bitches|bastard|bastards|dick|dicks|dickhead|pussy|pussies|cunt|cunts|whore|whores|slut|sluts|cock|cocks|wanker|bollocks|arsehole|twat|prick|damn)( |$)' then
    return true;
  end if;

  -- Portuguese and Brazilian Portuguese.
  if v_text ~ '(^| )(porra|caralho|foda|foder|fodase|buceta|bucetao|cuzao|merda|puta|puto|arrombado|desgracado|desgracada|filhodaputa|pqp|vai tomar no cu)( |$)' then
    return true;
  end if;

  -- French.
  if v_text ~ '(^| )(putain|merde|connard|connards|connasse|salope|salopes|encule|enculee|batard|batarde|bite|chatte|bordel|nique|niquer|foutre|con|connasse)( |$)' then
    return true;
  end if;

  -- German.
  if v_text ~ '(^| )(scheisse|fick|ficken|gefickt|arschloch|arschlocher|hurensohn|hurensohne|fotze|schwanz|wichser|hure)( |$)' then
    return true;
  end if;

  -- Italian.
  if v_text ~ '(^| )(cazzo|cazzi|coglione|coglioni|stronzo|stronza|stronzi|puttana|puttane|merda|vaffanculo|fica|troia)( |$)' then
    return true;
  end if;

  -- Polish, Russian transliterations, Turkish, Hindi/Urdu transliterations,
  -- and common internet spellings used to evade English/Spanish filters.
  if v_text ~ '(^| )(kurwa|kurwy|pierdol|pierdolic|jebac|chuj|dupek|skurwysyn|blyat|blyad|suka|cyka|pidor|khuy|hui|ebat|yebat|mudak|siktir|amk|orospu|yarrak|gotveren|chutiya|madarchod|bhenchod|lund|gandu|randi|kuso|baka|kisama|ssibal|sibal|gaesaekki|byeongshin)( |$)' then
    return true;
  end if;

  -- Deliberately split words / innuendo across one or more consecutive posts.
  if v_text ~ '(^| )vibra[[:space:]]+dores( |$)'
     or v_text ~ '(^| )ne[[:space:]]+pe( |$)'
     or v_text ~ '(^| )no[[:space:]]+por( |$)'
     or v_text ~ '(^| )set[[:space:]]+zo( |$)'
     or v_text ~ '(^| )cho[[:space:]]+chas( |$)'
     or v_text ~ '(^| )compa[[:space:]]+nochas( |$)'
     or v_text ~ '(^| )co[[:space:]]+gieron( |$)'
     or v_text ~ '(^| )vato[[:space:]]+loco[[:space:]]+gieron( |$)'
  then
    return true;
  end if;

  return false;
end;
$function$;

revoke all on function private.keruv_text_has_multilingual_vulgarity(text)
  from public, anon, authenticated, service_role;

create or replace function private.keruv_text_has_recent_multilingual_vulgarity(
  p_author_id uuid,
  p_channel_id uuid,
  p_body text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_recent text := '';
  v_context text;
begin
  select coalesce(string_agg(recent.body, ' ' order by recent.created_at), '')
    into v_recent
  from (
    select candidate.body, candidate.created_at
    from public.community_messages candidate
    where candidate.author_id = p_author_id
      and candidate.channel_id = p_channel_id
      and candidate.created_at >= clock_timestamp() - interval '35 seconds'
    order by candidate.created_at desc
    limit 5
  ) recent;

  v_context := private.keruv_normalize_vulgarity_text(
    coalesce(v_recent, '') || ' ' || coalesce(p_body, '')
  );

  return private.keruv_text_has_multilingual_vulgarity(v_context);
end;
$function$;

revoke all on function private.keruv_text_has_recent_multilingual_vulgarity(uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function private.keruv_text_has_recent_multilingual_vulgarity(uuid,uuid,text)
  to service_role;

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
  v_adult_link boolean := false;
  v_explicit_adult_request boolean := false;
  v_multilingual_vulgarity boolean := false;
begin
  if v_actor is null or new.author_id is distinct from v_actor then
    raise exception using errcode = '42501', message = 'KERUV_INVALID_AUTHOR';
  end if;

  if char_length(coalesce(new.body, '')) > 2000 then
    raise exception using errcode = '22023', message = 'El mensaje supera los 2.000 caracteres.';
  end if;

  -- Adult sites and explicit porn requests are blocked for all roles.
  -- KÉRUV writes a normal chat notice in the same transaction and suppresses
  -- the user's row, so the protection is visible without an API deployment.
  v_adult_link := private.keruv_text_has_adult_link(new.body);
  v_explicit_adult_request := private.keruv_text_has_explicit_adult_request(new.body);

  if v_adult_link or v_explicit_adult_request then
    if tg_op = 'INSERT' and not exists (
      select 1
      from public.community_bot_messages notice
      where notice.channel_id = new.channel_id
        and notice.bot_key = 'keruv'
        and notice.command_key = 'protection_adult_content'
        and notice.created_at > v_now - interval '15 seconds'
    ) then
      insert into public.community_bot_messages (
        channel_id, bot_key, command_key, body
      ) values (
        new.channel_id,
        'keruv',
        'protection_adult_content',
        case when v_adult_link
          then 'KÉRUV bloqueó un enlace de contenido pornográfico o para adultos antes de publicarse.'
          else 'KÉRUV bloqueó una solicitud explícita de contenido pornográfico o imágenes íntimas antes de publicarse.'
        end
      );
    end if;
    return null;
  end if;

  v_multilingual_vulgarity := private.keruv_text_has_recent_multilingual_vulgarity(
    new.author_id,
    new.channel_id,
    new.body
  );

  if v_multilingual_vulgarity then
    if tg_op = 'INSERT' and not exists (
      select 1
      from public.community_bot_messages notice
      where notice.channel_id = new.channel_id
        and notice.bot_key = 'keruv'
        and notice.command_key = 'protection_vulgarity'
        and notice.created_at > v_now - interval '15 seconds'
    ) then
      insert into public.community_bot_messages (
        channel_id, bot_key, command_key, body
      ) values (
        new.channel_id,
        'keruv',
        'protection_vulgarity',
        'KÉRUV bloqueó una grosería, insulto o juego de palabras ofensivo. Mantén un lenguaje respetuoso en todos los idiomas.'
      );
    end if;
    return null;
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
      '@\\{([0-9a-f-]{36})\\|[^}]{1,80}\\}',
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
$function$
;

comment on function private.keruv_text_has_multilingual_vulgarity(text) is
  'KÉRUV multilingual vulgarity classifier for common Spanish, English, Portuguese, French, German, Italian, Polish, Turkish, Hindi transliterations, and common online spellings.';
comment on function private.keruv_text_has_recent_multilingual_vulgarity(uuid,uuid,text) is
  'KÉRUV combines the current post with the same author recent messages in the same channel to detect split-word profanity and innuendo.';

commit;
;
