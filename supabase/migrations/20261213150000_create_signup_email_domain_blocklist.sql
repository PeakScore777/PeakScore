-- Local, indexed denylist for disposable email domains used during new account creation.
-- Source: https://github.com/disposable/disposable-email-domains
-- License: MIT; see supabase/reference/disposable-email-domains-LICENSE.txt.
-- The list is imported by the following seed migrations. No signup-time network calls.

create table if not exists private.blocked_signup_email_domains (
  domain text primary key,
  category text not null check (category in ('disposable', 'provider')),
  source text not null default 'disposable-email-domains'
);

comment on table private.blocked_signup_email_domains is
  'Server-only email-domain denylist used to prevent disposable and explicitly disallowed providers from creating new accounts.';

revoke all on table private.blocked_signup_email_domains
  from public, anon, authenticated, service_role;
