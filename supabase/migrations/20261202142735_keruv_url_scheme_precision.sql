begin;
CREATE OR REPLACE FUNCTION private.keruv_text_has_external_link(p_text text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_text text := private.keruv_normalize_url_scan_text(p_text);
begin
  v_text := replace(v_text, 'hxxp', 'http');
  v_text := replace(v_text, '[.]', '.');
  v_text := replace(v_text, '(.)', '.');

  return
    -- Web/application schemes require slashes; mailto/tel require a destination.
    v_text ~ '((https?|ftp|tg|discord|signal|steam|intent):[/\\]{1,2}|(mailto|tel):[^[:space:]]+|www\.)'
    -- Any public hostname/TLD, including newer and less common extensions.
    or v_text ~ '(^|[^a-z0-9_-])([a-z0-9-]+\.)+[a-z]{2,63}([/:?#,;!)]|$)'
    -- IP-address links and public email addresses.
    or v_text ~ '(^|[^0-9])([0-9]{1,3}\.){3}[0-9]{1,3}(:[0-9]{1,5})?([/:?#]|$)'
    or v_text ~ '(^|[^a-z0-9._%+-])[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}([^a-z]|$)'
    -- Common invite/messaging short domains.
    or v_text ~ '(discord\.gg/|t\.me/|wa\.me/|chat\.whatsapp\.com/|bit\.ly/|tinyurl\.com/|t\.co/|cutt\.ly/|is\.gd/|rebrand\.ly/|lnkd\.in/|rb\.gy/|shorturl\.at/|ow\.ly/|buff\.ly/)';
end;
$function$;
revoke all on function private.keruv_text_has_external_link(text) from public, anon, authenticated, service_role;
commit;;
