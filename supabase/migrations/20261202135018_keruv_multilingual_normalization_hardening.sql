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
  -- Preserve ñ so normal Spanish words such as "cono" are not confused with "coño".
  v_text := translate(v_text, 'áéíóúü', 'aeiouu');
  v_text := replace(v_text, 'ß', 'ss');
  v_text := translate(v_text, 'аеорсхіјӏ', 'aeopcxijl');
  v_text := translate(v_text, 'αορει', 'aorei');
  v_text := translate(v_text, '013457$', 'oieasts');
  v_text := replace(v_text, '@', 'a');
  v_text := regexp_replace(v_text, '([a-z])\1{2,}', '\1\1', 'g');
  v_text := regexp_replace(v_text, '[^a-z0-9ñ]+', ' ', 'g');
  return btrim(regexp_replace(v_text, '[[:space:]]+', ' ', 'g'));
end;
$function$;

create or replace function private.keruv_text_has_multilingual_vulgarity(p_text text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_text text := private.keruv_normalize_vulgarity_text(p_text);
begin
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
$function$;

commit;
;
