begin;

CREATE OR REPLACE FUNCTION private.keruv_text_has_multilingual_vulgarity(p_text text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_raw text := lower(coalesce(p_text, ''));
  v_text text := private.keruv_normalize_vulgarity_text(p_text);
begin
  -- Native-script profanity for languages that do not use the Latin alphabet.
  if v_raw ~ '(блядь|блять|сука|сучка|пизда|пиздец|хуй|хуя|ебать|еблан|мудак|пидор|гандон|залупа|говно)' then
    return true;
  end if;
  if v_raw ~ '(كس|طيز|شرموطة|خرا|قحبة|منيوك)' then
    return true;
  end if;
  if v_raw ~ '(चूतिया|मादरचोद|बहनचोद|गांडू|रंडी)' then
    return true;
  end if;
  if v_raw ~ '(くそ|糞|死ね|ちんこ|まんこ|ばか|馬鹿|きちがい)' then
    return true;
  end if;
  if v_raw ~ '(傻逼|傻屄|操你妈|他妈的|妈的|肏)' then
    return true;
  end if;
  if v_raw ~ '(씨발|시발|개새끼|병신|좆|지랄|개년)' then
    return true;
  end if;
  if v_raw ~ '(μαλάκα|μαλακα|σκατά|σκατα|πούτσα|πουτσα|γαμώ|γαμω)' then
    return true;
  end if;

  if v_text ~ '(^| )(chingo|chingos|chinga|chingar|chingada|chingado|chingados|chingadas|chingon|chingona|chingue|chingas|chinguen|pinche|verga|vergas|vergazo|vergon|pija|pijas|polla|pollas|puto|puta|putos|putas|pendejo|pendeja|pendejos|pendejas|pelotudo|pelotuda|pelotudos|pelotudas|boludo|boluda|boludos|boludas|mierda|mierdas|joder|jodete|jodido|jodida|coño|coños|cojones|cabron|cabrona|cabrones|zorra|zorras|maricon|marica|gonorrea|hijueputa|hijueputo|malparido|malparida|careverga|caremonda|carechimba|careculo|mamaguevo|mamabicho|hpta|hdp|nepe|nopor|setzo|chocha|chochas|panocha|panochas|companochas|vibrador|vibradores|culero|culera|culiao|culiada|cagada|cagado|cagando|carajo|bastardo|bastarda|zopenco)( |$)' then
    return true;
  end if;
  if v_text ~ '(^| )(fuck|fucks|fucked|fucking|motherfucker|motherfuckers|shit|shitty|bullshit|shithead|asshole|assholes|bitch|bitches|bastard|bastards|dick|dicks|dickhead|pussy|pussies|cunt|cunts|whore|whores|slut|sluts|cock|cocks|wanker|bollocks|arsehole|twat|prick|damn)( |$)' then
    return true;
  end if;
  if v_text ~ '(^| )(porra|caralho|foda|foder|fodase|buceta|bucetao|cuzao|merda|puta|puto|arrombado|desgracado|desgracada|filhodaputa|pqp|vai tomar no cu)( |$)' then
    return true;
  end if;
  if v_text ~ '(^| )(putain|merde|connard|connards|connasse|salope|salopes|encule|enculee|batard|batarde|bite|chatte|bordel|nique|niquer|foutre|con)( |$)' then
    return true;
  end if;
  if v_text ~ '(^| )(scheisse|fick|ficken|gefickt|arschloch|arschlocher|hurensohn|hurensohne|fotze|schwanz|wichser|hure)( |$)' then
    return true;
  end if;
  if v_text ~ '(^| )(cazzo|cazzi|coglione|coglioni|stronzo|stronza|stronzi|puttana|puttane|merda|vaffanculo|fica|troia)( |$)' then
    return true;
  end if;
  if v_text ~ '(^| )(kurwa|kurwy|pierdol|pierdolic|jebac|chuj|dupek|skurwysyn|blyat|blyad|suka|cyka|pidor|khuy|hui|ebat|yebat|mudak|siktir|amk|orospu|yarrak|gotveren|chutiya|madarchod|bhenchod|lund|gandu|randi|kuso|baka|kisama|ssibal|sibal|gaesaekki|byeongshin)( |$)' then
    return true;
  end if;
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
$function$
;

CREATE OR REPLACE FUNCTION private.keruv_text_has_recent_multilingual_vulgarity(p_author_id uuid, p_channel_id uuid, p_body text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_recent text := '';
  v_context text;
begin
  select coalesce(string_agg(recent.body, ' ' order by recent.created_at), '')
    into v_recent
  from (
    select recent_item.body, recent_item.created_at
    from (
      select candidate.body, candidate.created_at
      from public.community_messages candidate
      where candidate.author_id = p_author_id
        and candidate.channel_id = p_channel_id
        and candidate.created_at >= clock_timestamp() - interval '35 seconds'
      union all
      select blocked.normalized_body as body, blocked.created_at
      from private.community_keruv_blocked_message_context blocked
      where blocked.author_id = p_author_id
        and blocked.channel_id = p_channel_id
        and blocked.created_at >= clock_timestamp() - interval '35 seconds'
    ) recent_item
    order by recent_item.created_at desc
    limit 10
  ) recent;

  -- Pass the raw Unicode text to the classifier; it performs both native-script
  -- checks and Latin-script normalization internally.
  v_context := coalesce(v_recent, '') || ' ' || coalesce(p_body, '');

  return private.keruv_text_has_multilingual_vulgarity(v_context);
end;
$function$
;

revoke all on function private.keruv_text_has_multilingual_vulgarity(text)
  from public, anon, authenticated, service_role;
revoke all on function private.keruv_text_has_recent_multilingual_vulgarity(uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function private.keruv_text_has_recent_multilingual_vulgarity(uuid,uuid,text)
  to service_role;

commit;
;
