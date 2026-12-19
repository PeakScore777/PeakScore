-- Esquema base para probar las 6 migraciones nuevas en un proyecto Supabase desechable.
--
-- PROCEDENCIA: generado el 17-12-2026 a partir del CATÁLOGO de producción
-- (pg_attribute, pg_constraint, pg_index, pg_policies, role_table_grants,
-- pg_get_functiondef), con consultas de solo lectura. NO contiene filas,
-- correos, ids ni secretos: solo estructura.
--
-- NATURALEZA: esquema PARCIAL. Es el cierre de dependencias de las 6
-- migraciones (cada tabla y función que leen o modifican, y lo que esas
-- funciones usan), copiado tal como está en producción. No es el esquema
-- completo de producción. Omitido a propósito (documentado):
--   * FK private.creator_drive_file_views.file_id → public.creator_drive_files
--     (tabla del módulo de creadores, fuera del alcance).
--   * Triggers de efectos secundarios: private.community_member_restrictions
--     (publish_community_access_status_event / roster_event) y
--     private.community_security_audit (miguel_watch_admin_change_burst /
--     miguel_block_admin_changes_during_incident). Las funciones que los
--     ejecutan arrastran decenas de tablas de comunidad.
--   * Demás columnas/tablas de producción no usadas por las migraciones.
--
-- Por qué no se reconstruye con el historial: las 437 migraciones de
-- producción empiezan en 20261003202631 y ya modifican tablas creadas antes
-- de que existiera el historial (profiles, questions, badges...); ninguna
-- migración las crea y el respaldo local (supabase/backup_produccion.sql)
-- está vacío (0 bytes).

create schema if not exists private;
grant usage on schema private to anon, authenticated;

-- ------------------------------------------------------------------ public.profiles
create table public.profiles (
  id uuid not null,
  full_name text,
  email text,
  avatar_url text,
  target_score integer default 500,
  average_score integer default 0,
  streak integer default 0,
  simulations integer default 0,
  created_at timestamp with time zone default now(),
  role text default 'user'::text not null,
  last_login_date date,
  xp integer default 0 not null,
  coins integer default 0 not null,
  level integer default 1 not null,
  selected_character text default 'peaky-nova'::text not null,
  season_xp integer default 0 not null,
  onboarding_version integer default 0 not null,
  onboarding_completed_at timestamp with time zone,
  intro_completed_at timestamp with time zone,
  school_grade text,
  icfes_experience text,
  learning_goal text,
  math_confidence text,
  profile_bio text default ''::text not null,
  profile_pronouns text default ''::text not null,
  profile_banner_url text,
  creator_premium_monthly_price_cop integer,
  creator_rating_avg numeric(4,2) default 0 not null,
  creator_rating_count integer default 0 not null,
  creator_rating_students_count integer default 0 not null,
  creator_rating_videos_count integer default 0 not null,
  creator_is_verified boolean default false not null,
  creator_verified_at timestamp with time zone,
  creator_profile_bio text default ''::text not null,
  constraint profiles_pkey primary key (id),
  constraint profiles_email_key unique (email),
  constraint profiles_id_fkey foreign key (id) references auth.users(id) on delete cascade,
  constraint profiles_coins_nonnegative check ((coins >= 0)),
  constraint profiles_creator_profile_bio_length check ((char_length(creator_profile_bio) <= 280)),
  constraint profiles_creator_rating_avg_check check (((creator_rating_avg >= (0)::numeric) and (creator_rating_avg <= (5)::numeric))),
  constraint profiles_creator_rating_counts_check check (((creator_rating_count >= 0) and (creator_rating_students_count >= 0) and (creator_rating_videos_count >= 0))),
  constraint profiles_level_positive check ((level >= 1)),
  constraint profiles_peakstyle_bio_length check ((char_length(profile_bio) <= 160)),
  constraint profiles_peakstyle_pronouns_length check ((char_length(profile_pronouns) <= 32)),
  constraint profiles_role_check check ((role = any (array['user'::text, 'admin'::text]))),
  constraint profiles_xp_nonnegative check ((xp >= 0))
);
alter table public.profiles add constraint profiles_creator_premium_monthly_price_cop_tier_check check (((creator_premium_monthly_price_cop is null) or (creator_premium_monthly_price_cop = any (array[4900, 7900, 12900, 19900])))) not valid;
alter table public.profiles enable row level security;
create policy "Users can view their own profile" on public.profiles as permissive for select to authenticated using ((( select auth.uid() as uid) = id));

create or replace function public.prevent_profile_privilege_changes()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if new.id <> old.id
     or new.role is distinct from old.role
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at
     or new.average_score is distinct from old.average_score
     or new.streak is distinct from old.streak
     or new.simulations is distinct from old.simulations
     or new.target_score is distinct from old.target_score
     or new.xp is distinct from old.xp
     or new.coins is distinct from old.coins
     or new.level is distinct from old.level
     or new.selected_character is distinct from old.selected_character then

    if auth.uid() = old.id
       and coalesce(current_setting('peakscore.internal_operation', true), '') in (
         'update_user_streak',
         'grant_gamification_reward',
         'purchase_character',
         'equip_character',
         'purchase_avatar_offer'
       ) then
      return new;
    end if;

    if auth.uid() = old.id then
      raise exception 'No tienes permiso para modificar campos protegidos del perfil';
    end if;
  end if;

  return new;
end;
$function$;
create trigger prevent_profile_privilege_changes before update on public.profiles for each row execute function prevent_profile_privilege_changes();

-- ------------------------------------------------------------------ insignias
create table public.badges (
  id text not null,
  name text not null,
  description text not null,
  requirement_type text not null,
  requirement_target integer not null,
  icon text,
  created_at timestamp with time zone default now() not null,
  constraint badges_pkey primary key (id),
  constraint badges_name_key unique (name),
  constraint badges_requirement_type_valid check ((requirement_type = any (array['simulations_completed'::text, 'simple_completed'::text, 'complete_completed'::text, 'perfect_complete'::text, 'score_90'::text, 'streak_days'::text]))),
  constraint badges_target_positive check ((requirement_target > 0))
);
alter table public.badges enable row level security;
create policy badges_select_all on public.badges as permissive for select to authenticated using (true);

create table public.user_badges (
  user_id uuid not null,
  badge_id text not null,
  unlocked_at timestamp with time zone default now() not null,
  constraint user_badges_pkey primary key (user_id, badge_id),
  constraint user_badges_badge_id_fkey foreign key (badge_id) references public.badges(id) on delete cascade,
  constraint user_badges_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade
);
create index idx_user_badges_user on public.user_badges using btree (user_id);
create index idx_user_badges_badge_id_fk on public.user_badges using btree (badge_id);
alter table public.user_badges enable row level security;
create policy user_badges_select_own on public.user_badges as permissive for select to authenticated using ((user_id = ( select auth.uid() as uid)));

-- ------------------------------------------------------------------ avatares
create table public.user_avatars (
  user_id uuid not null,
  config jsonb not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint user_avatars_pkey primary key (user_id),
  constraint user_avatars_user_id_fkey foreign key (user_id) references public.profiles(id) on delete cascade,
  constraint user_avatars_config_is_object check ((jsonb_typeof(config) = 'object'::text)),
  constraint user_avatars_config_size check ((pg_column_size(config) <= 16384))
);
create or replace function public.touch_user_avatars_updated_at()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger user_avatars_touch_updated_at before update on public.user_avatars for each row execute function touch_user_avatars_updated_at();
alter table public.user_avatars enable row level security;
create policy user_avatars_insert_own on public.user_avatars as permissive for insert to authenticated with check ((( select auth.uid() as uid) = user_id));
create policy user_avatars_select_authenticated on public.user_avatars as permissive for select to authenticated using (true);
create policy user_avatars_update_own on public.user_avatars as permissive for update to authenticated using ((( select auth.uid() as uid) = user_id)) with check ((( select auth.uid() as uid) = user_id));

create table public.avatar_shop_offers (
  id text not null,
  kind text not null,
  name text not null,
  price_coins integer not null,
  rarity text not null,
  unlock_method text default 'coins'::text not null,
  unlock_rule jsonb,
  items text[] not null,
  sort_order integer default 0 not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  item_prices integer[],
  constraint avatar_shop_offers_pkey primary key (id),
  constraint avatar_shop_offers_id_check check ((id ~ '^(char|piece):[a-z0-9_-]{1,80}(~[a-z0-9_]{1,40})?$'::text)),
  constraint avatar_shop_offers_items_check check (((cardinality(items) >= 1) and (cardinality(items) <= 40))),
  constraint avatar_shop_offers_kind_check check ((kind = any (array['character'::text, 'piece'::text]))),
  constraint avatar_shop_offers_name_check check (((char_length(name) >= 1) and (char_length(name) <= 120))),
  constraint avatar_shop_offers_price_coins_check check ((price_coins >= 0)),
  constraint avatar_shop_offers_rarity_check check ((rarity = any (array['common'::text, 'uncommon'::text, 'rare'::text, 'epic'::text, 'legendary'::text, 'mythic'::text]))),
  constraint avatar_shop_offers_unlock_method_check check ((unlock_method = any (array['coins'::text, 'achievement'::text])))
);
create index avatar_shop_offers_kind_active_idx on public.avatar_shop_offers using btree (kind, is_active, sort_order);
alter table public.avatar_shop_offers enable row level security;
create policy avatar_shop_offers_select_active on public.avatar_shop_offers as permissive for select to authenticated using (is_active);

create table public.user_avatar_unlocks (
  user_id uuid not null,
  offer_id text not null,
  price_paid integer default 0 not null,
  source text default 'coins'::text not null,
  unlocked_at timestamp with time zone default now() not null,
  constraint user_avatar_unlocks_pkey primary key (user_id, offer_id),
  constraint user_avatar_unlocks_offer_id_fkey foreign key (offer_id) references public.avatar_shop_offers(id) on delete restrict,
  constraint user_avatar_unlocks_user_id_fkey foreign key (user_id) references public.profiles(id) on delete cascade,
  constraint user_avatar_unlocks_price_paid_check check ((price_paid >= 0)),
  constraint user_avatar_unlocks_source_check check ((source = any (array['coins'::text, 'achievement'::text, 'grant'::text])))
);
create index user_avatar_unlocks_offer_idx on public.user_avatar_unlocks using btree (offer_id);
alter table public.user_avatar_unlocks enable row level security;
create policy user_avatar_unlocks_select_own on public.user_avatar_unlocks as permissive for select to authenticated using ((( select auth.uid() as uid) = user_id));

create or replace function private.grant_avatar_offer(p_user_id uuid, p_offer_id text, p_source text default 'achievement'::text)
 returns boolean language plpgsql security definer set search_path to ''
as $function$
begin
  if p_source not in ('achievement', 'grant') then
    raise exception 'Invalid unlock source' using errcode = '22023';
  end if;
  if not exists (select 1 from public.avatar_shop_offers where id = p_offer_id) then
    raise exception 'Offer not found' using errcode = 'P0002';
  end if;

  insert into public.user_avatar_unlocks (user_id, offer_id, price_paid, source)
  values (p_user_id, p_offer_id, 0, p_source)
  on conflict (user_id, offer_id) do nothing;

  return found;
end;
$function$;

-- ------------------------------------------------------------------ cosméticos
create table public.community_profile_cosmetics (
  id text not null,
  name text not null,
  description text default ''::text not null,
  category text not null,
  asset_path text,
  preview_path text,
  price_coins integer not null,
  rarity text default 'common'::text not null,
  metadata jsonb default '{}'::jsonb not null,
  is_active boolean default true not null,
  is_limited boolean default false not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint community_profile_cosmetics_pkey primary key (id),
  constraint community_profile_cosmetics_category_check check ((category = any (array['avatar_frame'::text, 'profile_banner'::text, 'profile_effect'::text, 'nameplate'::text, 'profile_theme'::text]))),
  constraint community_profile_cosmetics_id_format check ((id ~ '^[a-z][a-z0-9_-]{1,63}$'::text)),
  constraint community_profile_cosmetics_price_coins_check check ((price_coins >= 0)),
  constraint community_profile_cosmetics_rarity_check check ((rarity = any (array['common'::text, 'rare'::text, 'epic'::text, 'legendary'::text])))
);
create index community_profile_cosmetics_catalog_idx on public.community_profile_cosmetics using btree (category, is_active, price_coins);
alter table public.community_profile_cosmetics enable row level security;
create policy community_profile_cosmetics_catalog_read on public.community_profile_cosmetics as permissive for select to authenticated using ((is_active = true));

create table public.user_profile_cosmetics (
  user_id uuid not null,
  cosmetic_id text not null,
  purchased_at timestamp with time zone default now() not null,
  price_paid integer not null,
  constraint user_profile_cosmetics_pkey primary key (user_id, cosmetic_id),
  constraint user_profile_cosmetics_cosmetic_id_fkey foreign key (cosmetic_id) references public.community_profile_cosmetics(id) on delete restrict,
  constraint user_profile_cosmetics_user_id_fkey foreign key (user_id) references public.profiles(id) on delete cascade,
  constraint user_profile_cosmetics_price_paid_check check ((price_paid >= 0))
);
create index user_profile_cosmetics_inventory_idx on public.user_profile_cosmetics using btree (user_id, purchased_at desc);
alter table public.user_profile_cosmetics enable row level security;
create policy user_profile_cosmetics_own_read on public.user_profile_cosmetics as permissive for select to authenticated using ((user_id = ( select auth.uid() as uid)));

create table private.peakcoin_cosmetic_ledger (
  id bigint not null generated always as identity,
  user_id uuid not null,
  cosmetic_id text not null,
  amount integer not null,
  balance_after integer not null,
  created_at timestamp with time zone default clock_timestamp() not null,
  constraint peakcoin_cosmetic_ledger_pkey primary key (id),
  constraint peakcoin_cosmetic_ledger_user_id_cosmetic_id_key unique (user_id, cosmetic_id),
  constraint peakcoin_cosmetic_ledger_cosmetic_id_fkey foreign key (cosmetic_id) references public.community_profile_cosmetics(id) on delete restrict,
  constraint peakcoin_cosmetic_ledger_user_id_fkey foreign key (user_id) references public.profiles(id) on delete restrict,
  constraint peakcoin_cosmetic_ledger_amount_check check ((amount >= 0)),
  constraint peakcoin_cosmetic_ledger_balance_after_check check ((balance_after >= 0))
);
alter table private.peakcoin_cosmetic_ledger enable row level security;

create table private.community_security_audit (
  id bigint not null generated always as identity,
  actor_user_id uuid not null,
  target_user_id uuid,
  action_key text not null,
  reason text default ''::text not null,
  details jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default clock_timestamp() not null,
  constraint community_security_audit_pkey primary key (id),
  constraint community_security_audit_action_key_check check ((action_key ~ '^[a-z][a-z0-9_]{2,63}$'::text)),
  constraint community_security_audit_actor_user_id_fkey foreign key (actor_user_id) references public.profiles(id) on delete restrict,
  constraint community_security_audit_target_user_id_fkey foreign key (target_user_id) references public.profiles(id) on delete set null
);
create index community_security_audit_actor_created_idx on private.community_security_audit using btree (actor_user_id, created_at desc);
create index community_security_audit_created_idx on private.community_security_audit using btree (created_at desc);
create index community_security_audit_target_idx on private.community_security_audit using btree (target_user_id, created_at desc);
alter table private.community_security_audit enable row level security;

-- Definición de producción ANTES de la migración 20261217070000.
create or replace function public.purchase_profile_cosmetic(p_cosmetic_id text)
 returns table(success boolean, new_balance integer, owned_cosmetic_id text)
 language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_cosmetic public.community_profile_cosmetics%rowtype;
  v_balance integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_cosmetic_id is null or char_length(p_cosmetic_id) > 64 then
    raise exception 'Invalid cosmetic id' using errcode = '22023';
  end if;

  select * into v_cosmetic
  from public.community_profile_cosmetics
  where id = p_cosmetic_id and is_active = true
  for share;
  if not found then
    raise exception 'Cosmetic not available' using errcode = 'P0002';
  end if;

  select coins into v_balance
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.user_profile_cosmetics
    where user_id = v_user_id and cosmetic_id = v_cosmetic.id
  ) then
    return query select false, v_balance, v_cosmetic.id;
    return;
  end if;

  if v_balance < v_cosmetic.price_coins then
    raise exception 'Insufficient PeakCoins' using errcode = 'P0001';
  end if;

  update public.profiles
  set coins = coins - v_cosmetic.price_coins
  where id = v_user_id
  returning coins into v_balance;

  insert into public.user_profile_cosmetics (user_id, cosmetic_id, price_paid)
  values (v_user_id, v_cosmetic.id, v_cosmetic.price_coins);

  insert into private.peakcoin_cosmetic_ledger
    (user_id, cosmetic_id, amount, balance_after)
  values
    (v_user_id, v_cosmetic.id, v_cosmetic.price_coins, v_balance);

  insert into private.community_security_audit
    (actor_user_id, target_user_id, action_key, details)
  values (
    v_user_id,
    v_user_id,
    'profile_cosmetic_purchased',
    jsonb_build_object('cosmetic_id', v_cosmetic.id, 'amount', v_cosmetic.price_coins, 'balance_after', v_balance)
  );

  return query select true, v_balance, v_cosmetic.id;
end;
$function$;

-- ------------------------------------------------------------------ comunidad (acceso)
create table private.community_founder_control (
  singleton boolean default true not null,
  founder_user_id uuid not null,
  created_at timestamp with time zone default clock_timestamp() not null,
  constraint community_founder_control_pkey primary key (singleton),
  constraint community_founder_control_singleton_check check ((singleton = true)),
  constraint community_founder_control_founder_user_id_fkey foreign key (founder_user_id) references public.profiles(id) on delete restrict
);
alter table private.community_founder_control enable row level security;

create table private.community_lifecycle (
  singleton boolean default true not null,
  is_enabled boolean default true not null,
  disabled_at timestamp with time zone,
  updated_by uuid,
  updated_at timestamp with time zone default clock_timestamp() not null,
  constraint community_lifecycle_pkey primary key (singleton),
  constraint community_lifecycle_singleton_check check ((singleton = true)),
  constraint community_lifecycle_updated_by_fkey foreign key (updated_by) references public.profiles(id) on delete set null
);
alter table private.community_lifecycle enable row level security;

create table private.community_member_restrictions (
  user_id uuid not null,
  restriction_type text not null,
  reason text not null,
  issued_by uuid not null,
  issued_at timestamp with time zone default clock_timestamp() not null,
  expires_at timestamp with time zone,
  revoked_by uuid,
  revoked_at timestamp with time zone,
  revocation_reason text,
  constraint community_member_restrictions_pkey primary key (user_id),
  constraint community_member_restriction_expiry_check check ((((restriction_type = any (array['kick'::text, 'ban'::text])) and (expires_at is null)) or ((restriction_type = 'timeout'::text) and (expires_at is not null)))),
  constraint community_member_restriction_revocation_check check ((((revoked_at is null) and (revoked_by is null)) or ((revoked_at is not null) and (revoked_by is not null)))),
  constraint community_member_restrictions_reason_check check (((char_length(reason) >= 3) and (char_length(reason) <= 500))),
  constraint community_member_restrictions_restriction_type_check check ((restriction_type = any (array['kick'::text, 'ban'::text, 'timeout'::text]))),
  constraint community_member_restrictions_issued_by_fkey foreign key (issued_by) references public.profiles(id) on delete restrict,
  constraint community_member_restrictions_revoked_by_fkey foreign key (revoked_by) references public.profiles(id) on delete set null,
  constraint community_member_restrictions_user_id_fkey foreign key (user_id) references public.profiles(id) on delete cascade
);
create index community_restrictions_expiry_idx on private.community_member_restrictions using btree (expires_at) where ((restriction_type = 'timeout'::text) and (revoked_at is null));
alter table private.community_member_restrictions enable row level security;

create or replace function private.is_platform_admin() returns boolean language sql stable security definer set search_path to '' as $function$
  select auth.uid() is not null and exists (
    select 1
    from private.community_founder_control owner_control
    where owner_control.singleton = true
      and owner_control.founder_user_id = auth.uid()
  );
$function$;
create or replace function private.is_community_founder() returns boolean language sql stable security definer set search_path to '' as $function$
  select private.is_platform_admin();
$function$;
create or replace function private.is_community_member_blocked(p_user_id uuid) returns boolean language sql stable security definer set search_path to '' as $function$
  select p_user_id is not null and exists (
    select 1
    from private.community_member_restrictions restriction
    where restriction.user_id = p_user_id
      and restriction.restriction_type in ('kick','ban')
      and restriction.revoked_at is null
      and (restriction.expires_at is null or restriction.expires_at > clock_timestamp())
  );
$function$;
create or replace function private.is_community_enabled() returns boolean language sql stable security definer set search_path to '' as $function$
  select coalesce((
    select lifecycle.is_enabled
    from private.community_lifecycle lifecycle
    where lifecycle.singleton = true
  ), false);
$function$;
create or replace function private.is_community_kicked() returns boolean language sql stable security definer set search_path to '' as $function$
  select auth.uid() is not null
    and not private.is_community_founder()
    and private.is_community_member_blocked(auth.uid());
$function$;
create or replace function private.is_community_timed_out() returns boolean language sql stable security definer set search_path to '' as $function$
  select auth.uid() is not null
    and not private.is_community_founder()
    and exists (
      select 1
      from private.community_member_restrictions restriction
      where restriction.user_id = auth.uid()
        and restriction.restriction_type = 'timeout'
        and restriction.revoked_at is null
        and restriction.expires_at > clock_timestamp()
    );
$function$;

-- ------------------------------------------------------------------ las 7 tablas privadas sin RLS
create table private.creator_storage_budget (
  id integer not null,
  used_bytes bigint default 0 not null,
  reserved_bytes bigint default 0 not null,
  max_bytes bigint default 209715200 not null,
  updated_at timestamp with time zone default now() not null,
  constraint creator_storage_budget_pkey primary key (id),
  constraint creator_storage_budget_id_check check ((id = 1)),
  constraint creator_storage_budget_max_bytes_check check ((max_bytes > 0)),
  constraint creator_storage_budget_reserved_bytes_check check ((reserved_bytes >= 0)),
  constraint creator_storage_budget_used_bytes_check check ((used_bytes >= 0))
);
create table private.creator_drive_file_views (
  file_id uuid not null,
  viewer_id uuid not null,
  first_viewed_at timestamp with time zone default now() not null,
  last_viewed_at timestamp with time zone default now() not null,
  view_count bigint default 1 not null,
  constraint creator_drive_file_views_pkey primary key (file_id, viewer_id),
  constraint creator_drive_file_views_view_count_check check ((view_count > 0)),
  constraint creator_drive_file_views_viewer_id_fkey foreign key (viewer_id) references auth.users(id) on delete cascade
);
create index creator_drive_file_views_file_idx on private.creator_drive_file_views using btree (file_id, last_viewed_at desc);
create table private.creator_video_daily_quota (
  owner_id uuid not null,
  quota_date date not null,
  quota_scope text not null,
  content_id uuid not null,
  reserved_at timestamp with time zone default now() not null,
  constraint creator_video_daily_quota_pkey primary key (owner_id, quota_date, quota_scope, content_id),
  constraint creator_video_daily_quota_content_id_key unique (content_id),
  constraint creator_video_daily_quota_owner_id_fkey foreign key (owner_id) references auth.users(id) on delete cascade,
  constraint creator_video_daily_quota_quota_scope_check check ((quota_scope = any (array['chispas'::text, 'course_video'::text])))
);
create index creator_video_daily_quota_count_idx on private.creator_video_daily_quota using btree (owner_id, quota_date, quota_scope);
create table private.blocked_signup_email_domains (
  domain text not null,
  category text not null,
  source text default 'disposable-email-domains'::text not null,
  constraint blocked_signup_email_domains_pkey primary key (domain),
  constraint blocked_signup_email_domains_category_check check ((category = any (array['disposable'::text, 'provider'::text])))
);
create table private.backup_20261214_characters (id text, name text, description text, price_coins integer, xp_bonus_percent integer, coin_bonus_percent integer, is_active boolean, created_at timestamp with time zone);
create table private.backup_20261214_user_characters (user_id uuid, character_id text, unlocked_at timestamp with time zone);
create table private.backup_20261214_selected_character (user_id uuid, selected_character text);

create or replace function private.signup_email_domain_block_reason(p_email text)
 returns text language plpgsql stable set search_path to ''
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
  if exists (select 1 from private.blocked_signup_email_domains as blocked where blocked.domain = v_domain and blocked.category = 'provider') then
    return 'provider';
  end if;
  v_labels := string_to_array(v_domain, '.');
  for v_index in 1..coalesce(cardinality(v_labels), 0) loop
    v_candidate := array_to_string(v_labels[v_index:cardinality(v_labels)], '.');
    if exists (select 1 from private.blocked_signup_email_domains as blocked where blocked.domain = v_candidate and blocked.category = 'disposable') then
      return 'disposable';
    end if;
  end loop;
  return null;
end;
$function$;
create or replace function public.check_signup_email_policy(p_email text)
 returns text language sql stable set search_path to ''
as $function$
  select coalesce(private.signup_email_domain_block_reason(p_email), 'allowed');
$function$;

-- ------------------------------------------------------------------ permisos exactamente como en producción
-- Supabase da por defecto todo a anon/authenticated/service_role en public; se
-- deja igual que producción (role_table_grants, 17-12-2026).
do $$
declare t text;
begin
  foreach t in array array['public.profiles','public.badges','public.user_badges','public.user_avatars','public.avatar_shop_offers','public.user_avatar_unlocks','public.community_profile_cosmetics','public.user_profile_cosmetics'] loop
    execute format('revoke all on table %s from anon, authenticated, service_role', t);
  end loop;
  foreach t in array array['private.peakcoin_cosmetic_ledger','private.community_security_audit','private.community_founder_control','private.community_lifecycle','private.community_member_restrictions','private.creator_storage_budget','private.creator_drive_file_views','private.creator_video_daily_quota','private.blocked_signup_email_domains','private.backup_20261214_characters','private.backup_20261214_user_characters','private.backup_20261214_selected_character'] loop
    execute format('revoke all on table %s from public, anon, authenticated, service_role', t);
  end loop;
end $$;
grant select on public.profiles to authenticated;
grant insert, select, update, delete, truncate, references, trigger on public.profiles to service_role;
grant select on public.badges to authenticated;
grant truncate, references, trigger on public.badges to service_role;
grant select on public.user_badges to authenticated;
grant truncate, references, trigger on public.user_badges to service_role;
grant insert, select, update on public.user_avatars to authenticated;
grant insert, select, update, delete, truncate, references, trigger on public.user_avatars to service_role;
grant select on public.avatar_shop_offers to authenticated;
grant insert, select, update, delete, truncate, references, trigger on public.avatar_shop_offers to service_role;
grant select on public.user_avatar_unlocks to authenticated;
grant insert, select, update, delete, truncate, references, trigger on public.user_avatar_unlocks to service_role;
grant select on public.community_profile_cosmetics to authenticated;
grant insert, select, update, delete on public.community_profile_cosmetics to service_role;
grant select on public.user_profile_cosmetics to authenticated;
grant select on public.user_profile_cosmetics to service_role;

revoke all on function public.purchase_profile_cosmetic(text) from public, anon;
grant execute on function public.purchase_profile_cosmetic(text) to authenticated;
revoke all on function public.prevent_profile_privilege_changes() from public, anon, authenticated;
