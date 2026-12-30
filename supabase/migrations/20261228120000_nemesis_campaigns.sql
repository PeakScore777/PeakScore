-- NEMESIS: the campaign of each student (story progress, challenges, arguments, score), tied to the account.
-- NOT APPLIED by the app's code: apply it on purpose. Without it the campaign keeps its copy in the browser
-- (the lobby shows "GUARDADO LOCAL") and nothing is lost.
create table if not exists public.nemesis_campaigns (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- Milliseconds of the device when it was saved: the newest copy wins.
  seq bigint not null check (seq > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 120000),
  updated_at timestamptz not null default now()
);

alter table public.nemesis_campaigns enable row level security;
revoke all on public.nemesis_campaigns from anon, authenticated;
grant select, insert, update, delete on public.nemesis_campaigns to authenticated;

drop policy if exists "Students read their own nemesis campaign" on public.nemesis_campaigns;
create policy "Students read their own nemesis campaign" on public.nemesis_campaigns for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Students add their own nemesis campaign" on public.nemesis_campaigns;
create policy "Students add their own nemesis campaign" on public.nemesis_campaigns for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Students change their own nemesis campaign" on public.nemesis_campaigns;
create policy "Students change their own nemesis campaign" on public.nemesis_campaigns for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Students delete their own nemesis campaign" on public.nemesis_campaigns;
create policy "Students delete their own nemesis campaign" on public.nemesis_campaigns for delete to authenticated using ((select auth.uid()) = user_id);

-- A slow request or an old tab never replaces a newer copy of the SAME campaign. A brand new campaign
-- (explicit "nueva campaña") is deleted first by the app, so it inserts instead of updating.
create or replace function public.nemesis_campaigns_keep_newest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.seq < old.seq then return null; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists nemesis_campaigns_keep_newest on public.nemesis_campaigns;
create trigger nemesis_campaigns_keep_newest before update on public.nemesis_campaigns for each row execute function public.nemesis_campaigns_keep_newest();
