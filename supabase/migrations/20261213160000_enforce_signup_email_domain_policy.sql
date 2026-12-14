-- Block new registrations from disposable mailboxes and Proton Mail domains.
-- Enforcement is server-side: the auth.users BEFORE INSERT trigger also covers
-- direct Auth API requests and OAuth-created users, not only our registration UI.
-- Existing accounts remain able to sign in because no auth.users UPDATE/SELECT
-- or sign-in function is affected.

insert into private.blocked_signup_email_domains (domain, category, source)
values
  ('proton.me', 'provider', 'peakscore-provider-policy'),
  ('protonmail.com', 'provider', 'peakscore-provider-policy'),
  ('protonmail.ch', 'provider', 'peakscore-provider-policy'),
  ('pm.me', 'provider', 'peakscore-provider-policy')
on conflict (domain) do update
set category = excluded.category,
    source = excluded.source;

create or replace function private.signup_email_domain_block_reason(p_email text)
returns text
language plpgsql
stable
security definer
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

  -- Check the full domain and each parent suffix so subdomains of a known
  -- disposable provider cannot bypass the blocklist.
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

revoke all on function private.signup_email_domain_block_reason(text)
  from public, anon, authenticated;

create or replace function public.check_signup_email_policy(p_email text)
returns text
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce(private.signup_email_domain_block_reason(p_email), 'allowed');
$function$;

revoke all on function public.check_signup_email_policy(text)
  from public, anon, authenticated;
grant execute on function public.check_signup_email_policy(text)
  to anon, authenticated;

create or replace function private.guard_new_auth_user_email_domain()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_block_reason text;
begin
  v_block_reason := private.signup_email_domain_block_reason(new.email);

  if v_block_reason = 'provider' then
    raise exception using
      errcode = 'P0001',
      message = 'PEAKSCORE_EMAIL_PROVIDER_BLOCKED';
  end if;

  if v_block_reason = 'disposable' then
    raise exception using
      errcode = 'P0001',
      message = 'PEAKSCORE_TEMP_EMAIL_BLOCKED';
  end if;

  return new;
end;
$function$;

revoke all on function private.guard_new_auth_user_email_domain()
  from public, anon, authenticated;

drop trigger if exists auth_users_email_domain_guard on auth.users;
create trigger auth_users_email_domain_guard
  before insert on auth.users
  for each row
  execute function private.guard_new_auth_user_email_domain();
