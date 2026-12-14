-- Make the public signup-domain checker SECURITY INVOKER.
-- The blocklist remains in the non-exposed private schema; the anonymous
-- role receives only the narrow privileges required for this one check.
-- No SECURITY DEFINER function is exposed through the public API.

create or replace function private.signup_email_domain_block_reason(p_email text)
returns text
language plpgsql
stable
set search_path = ''
as $function$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_domain text;
  v_labels text[];
  v_candidate text;
  v_index integer;
begin
  if v_email = '' or char_length(v_email) > 254 then
    return null;
  end if;

  if position('@' in v_email) = 0 then
    return null;
  end if;

  v_domain := split_part(v_email, '@', 2);
  if v_domain = '' or position('@' in v_domain) > 0 then
    return null;
  end if;

  if exists (
    select 1
    from private.blocked_signup_email_domains as blocked
    where blocked.domain = v_domain
      and blocked.category = 'provider'
  ) then
    return 'provider';
  end if;

  v_labels := string_to_array(v_domain, '.');
  for v_index in 1..coalesce(cardinality(v_labels), 0) loop
    v_candidate := array_to_string(v_labels[v_index:cardinality(v_labels)], '.');

    if exists (
      select 1
      from private.blocked_signup_email_domains as blocked
      where blocked.domain = v_candidate
        and blocked.category = 'disposable'
    ) then
      return 'disposable';
    end if;
  end loop;

  return null;
end;
$function$;

create or replace function public.check_signup_email_policy(p_email text)
returns text
language sql
stable
security invoker
set search_path = ''
as $function$
  select coalesce(private.signup_email_domain_block_reason(p_email), 'allowed');
$function$;

revoke all on function public.check_signup_email_policy(text)
  from public, anon, authenticated;
grant execute on function public.check_signup_email_policy(text)
  to anon, authenticated;

revoke all on function private.signup_email_domain_block_reason(text)
  from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant select (domain, category)
  on table private.blocked_signup_email_domains
  to anon, authenticated;
grant execute on function private.signup_email_domain_block_reason(text)
  to anon, authenticated;
