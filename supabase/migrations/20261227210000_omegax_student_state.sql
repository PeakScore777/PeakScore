-- OmegaX: the paused classes and the mastery book of each student, tied to the account.
-- NOT APPLIED by the tutor's code: apply it on purpose. Without it the class keeps its copy in the browser.
create table if not exists public.omegax_student_state (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('class', 'mastery')),
  key text not null check (key ~ '^[a-z0-9:-]{1,160}$'),
  -- Milliseconds of the device when it was saved: the newest copy wins.
  seq bigint not null check (seq > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 230000),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, key)
);
create index if not exists omegax_student_state_recent on public.omegax_student_state (user_id, kind, seq desc);

alter table public.omegax_student_state enable row level security;
revoke all on public.omegax_student_state from anon, authenticated;
grant select, insert, update, delete on public.omegax_student_state to authenticated;

drop policy if exists "Students read their own class state" on public.omegax_student_state;
create policy "Students read their own class state" on public.omegax_student_state for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Students add their own class state" on public.omegax_student_state;
create policy "Students add their own class state" on public.omegax_student_state for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Students change their own class state" on public.omegax_student_state;
create policy "Students change their own class state" on public.omegax_student_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Students delete their own class state" on public.omegax_student_state;
create policy "Students delete their own class state" on public.omegax_student_state for delete to authenticated using ((select auth.uid()) = user_id);

-- A slow request or an old tab never replaces a newer copy, whatever order they arrive in.
create or replace function public.omegax_student_state_keep_newest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.seq < old.seq then return null; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists omegax_student_state_keep_newest on public.omegax_student_state;
create trigger omegax_student_state_keep_newest before update on public.omegax_student_state for each row execute function public.omegax_student_state_keep_newest();
