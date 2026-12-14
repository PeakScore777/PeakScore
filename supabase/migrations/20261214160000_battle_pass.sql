-- Pase Estelar: pase de temporada gratuito y premium.
-- Generado por scripts/avatar/build-battle-pass.mjs (la parte de datos). No editar a mano.
--
-- Estrellas = XP ganada en la temporada (public.gamification_events) / star_xp.
-- Reclamar es una función del servidor: valida temporada, estrellas, premium y
-- que no se haya reclamado antes; entrega PeakCoins o desbloquea la oferta del Mercado.

create table if not exists public.battle_pass_seasons (
  id text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  name text not null,
  subtitle text,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  star_xp integer not null check (star_xp > 0),
  daily_star_cap integer not null default 4 check (daily_star_cap > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.battle_pass_rewards (
  season_id text not null references public.battle_pass_seasons(id) on delete cascade,
  level integer not null check (level between 1 and 100),
  track text not null check (track in ('free', 'premium')),
  stars_required integer not null check (stars_required >= 0),
  reward_kind text not null check (reward_kind in ('coins', 'offer')),
  coins integer check (coins is null or coins between 1 and 5000),
  offer_id text references public.avatar_shop_offers(id) on delete restrict,
  primary key (season_id, level, track),
  check ((reward_kind = 'coins' and coins is not null and offer_id is null) or (reward_kind = 'offer' and offer_id is not null and coins is null))
);

create table if not exists public.battle_pass_claims (
  user_id uuid not null references public.profiles(id) on delete cascade,
  season_id text not null,
  level integer not null,
  track text not null,
  already_owned boolean not null default false,
  claimed_at timestamptz not null default now(),
  primary key (user_id, season_id, level, track),
  foreign key (season_id, level, track) references public.battle_pass_rewards(season_id, level, track) on delete restrict
);

alter table public.battle_pass_seasons enable row level security;
alter table public.battle_pass_rewards enable row level security;
alter table public.battle_pass_claims enable row level security;

revoke all on table public.battle_pass_seasons, public.battle_pass_rewards, public.battle_pass_claims from anon, authenticated;
grant select on table public.battle_pass_seasons, public.battle_pass_rewards to authenticated;
grant select on table public.battle_pass_claims to authenticated;
grant all on table public.battle_pass_seasons, public.battle_pass_rewards, public.battle_pass_claims to service_role;

drop policy if exists battle_pass_seasons_read on public.battle_pass_seasons;
create policy battle_pass_seasons_read on public.battle_pass_seasons for select to authenticated using (true);
drop policy if exists battle_pass_rewards_read on public.battle_pass_rewards;
create policy battle_pass_rewards_read on public.battle_pass_rewards for select to authenticated using (true);
drop policy if exists battle_pass_claims_read_own on public.battle_pass_claims;
create policy battle_pass_claims_read_own on public.battle_pass_claims for select to authenticated using ((select auth.uid()) = user_id);

-- ¿Tiene una suscripción de pago activa?
create or replace function private.has_active_premium(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user_id
      and s.status = 'active'
      and coalesce(s.plan, 'free') <> 'free'
      and (s.expires_at is null or s.expires_at > now())
  );
$$;
revoke all on function private.has_active_premium(uuid) from public, anon, authenticated;

-- Estrellas ganadas en la temporada: la XP de los eventos dentro de sus fechas,
-- con un techo de daily_star_cap por cada día transcurrido. Ese techo es lo que
-- impide terminar el pase en pocos días por mucho que se estudie.
create or replace function private.battle_pass_stars(p_user_id uuid, p_season_id text)
returns integer
language sql
stable
security definer
set search_path to ''
as $$
  with season as (
    select starts_at, ends_at, star_xp, daily_star_cap
    from public.battle_pass_seasons where id = p_season_id
  ),
  earned as (
    select coalesce(floor(sum(e.xp_awarded)::numeric / s.star_xp), 0)::integer as stars
    from season s
    left join public.gamification_events e
      on e.user_id = p_user_id
     and e.created_at >= s.starts_at
     and e.created_at < s.ends_at
     and e.xp_awarded > 0
    group by s.star_xp
  )
  select least(
    coalesce((select stars from earned), 0),
    (select daily_star_cap * (1 + greatest(0, floor(extract(epoch from (least(now(), ends_at) - starts_at)) / 86400)::integer)) from season)
  );
$$;
revoke all on function private.battle_pass_stars(uuid, text) from public, anon, authenticated;

-- Estado del pase para el estudiante actual.
create or replace function public.get_my_battle_pass(p_season_id text)
returns table(stars integer, premium boolean, claims jsonb)
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  return query
    select
      private.battle_pass_stars(v_user, p_season_id),
      private.has_active_premium(v_user),
      coalesce((
        select jsonb_agg(jsonb_build_object('level', c.level, 'track', c.track))
        from public.battle_pass_claims c
        where c.user_id = v_user and c.season_id = p_season_id
      ), '[]'::jsonb);
end;
$$;
revoke all on function public.get_my_battle_pass(text) from public, anon;
grant execute on function public.get_my_battle_pass(text) to authenticated;

create or replace function public.claim_battle_pass_reward(p_season_id text, p_level integer, p_track text)
returns table(success boolean, coins_granted integer, offer_id text, already_owned boolean, new_balance integer)
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
  v_season public.battle_pass_seasons%rowtype;
  v_reward public.battle_pass_rewards%rowtype;
  v_owned boolean := false;
  v_balance integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_track not in ('free', 'premium') then
    raise exception 'Invalid track' using errcode = '22023';
  end if;

  select * into v_season from public.battle_pass_seasons where id = p_season_id;
  if not found then
    raise exception 'Season not found' using errcode = 'P0002';
  end if;
  if now() < v_season.starts_at or now() >= v_season.ends_at then
    raise exception 'Season is not active' using errcode = 'P0003';
  end if;

  select * into v_reward from public.battle_pass_rewards
  where season_id = p_season_id and level = p_level and track = p_track;
  if not found then
    raise exception 'Reward not found' using errcode = 'P0002';
  end if;

  if p_track = 'premium' and not private.has_active_premium(v_user) then
    raise exception 'Premium required' using errcode = '42501';
  end if;
  if private.battle_pass_stars(v_user, p_season_id) < v_reward.stars_required then
    raise exception 'Not enough stars' using errcode = 'P0001';
  end if;

  -- Las recompensas se reclaman en orden dentro de cada camino.
  if p_level > 1 and not exists (
    select 1 from public.battle_pass_claims
    where user_id = v_user and season_id = p_season_id and track = p_track and level = p_level - 1
  ) then
    raise exception 'Previous level not claimed' using errcode = 'P0004';
  end if;

  -- Bloquea al estudiante para que dos clics no cobren dos veces.
  select coins into v_balance from public.profiles where id = v_user for update;
  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.battle_pass_claims
    where user_id = v_user and season_id = p_season_id and level = p_level and track = p_track
  ) then
    return query select false, 0, v_reward.offer_id, true, v_balance;
    return;
  end if;

  if v_reward.reward_kind = 'coins' then
    perform set_config('peakscore.internal_operation', 'grant_gamification_reward', true);
    update public.profiles set coins = coins + v_reward.coins where id = v_user returning coins into v_balance;
  else
    insert into public.user_avatar_unlocks (user_id, offer_id, price_paid, source)
    values (v_user, v_reward.offer_id, 0, 'achievement')
    on conflict (user_id, offer_id) do nothing;
    v_owned := not found;
  end if;

  insert into public.battle_pass_claims (user_id, season_id, level, track, already_owned)
  values (v_user, p_season_id, p_level, p_track, v_owned);

  insert into private.community_security_audit (actor_user_id, target_user_id, action_key, details)
  values (v_user, v_user, 'battle_pass_reward_claimed',
    jsonb_build_object('season', p_season_id, 'level', p_level, 'track', p_track, 'coins', v_reward.coins, 'offer_id', v_reward.offer_id));

  return query select true, coalesce(v_reward.coins, 0), v_reward.offer_id, v_owned, v_balance;
end;
$$;
revoke all on function public.claim_battle_pass_reward(text, integer, text) from public, anon;
grant execute on function public.claim_battle_pass_reward(text, integer, text) to authenticated;

-- ---------------------------------------------------------------- Datos de la temporada
insert into public.battle_pass_seasons (id, name, subtitle, starts_at, ends_at, star_xp, daily_star_cap)
values ('estelar-1', 'Pase Estelar', 'El Despertar del Saber', '2026-12-14T05:00:00Z', '2027-02-15T05:00:00Z', 50, 4)
on conflict (id) do update set name = excluded.name, subtitle = excluded.subtitle, starts_at = excluded.starts_at, ends_at = excluded.ends_at, star_xp = excluded.star_xp, daily_star_cap = excluded.daily_star_cap;

-- Ofertas del Mercado que entrega el pase (mismo id que en el Mercado: si ya la tienes, sale como obtenida).
insert into public.avatar_shop_offers (id, kind, name, price_coins, rarity, unlock_method, items, sort_order)
values
  ('piece:wings_pixie~black', 'piece', 'Alas de hada negro', 420, 'mythic', 'coins', array['wings_pixie~black']::text[], 5000),
  ('piece:neck_necklace~steel', 'piece', 'Collar acero', 25, 'common', 'coins', array['neck_necklace~steel']::text[], 5001),
  ('piece:weapon_magic_gnarled~red', 'piece', 'Báculo nudoso rojo', 250, 'legendary', 'coins', array['weapon_magic_gnarled~red']::text[], 5002),
  ('piece:facial_earring_left~black', 'piece', 'Arete sencillo izquierdo negro', 25, 'common', 'coins', array['facial_earring_left~black']::text[], 5003),
  ('piece:hat_magic_large', 'piece', 'Sombrero de ala ancha', 225, 'legendary', 'coins', array['hat_magic_large']::text[], 5004),
  ('piece:eyebrows_thick~hair_ulpc_gold', 'piece', 'Cejas gruesas dorado', 20, 'common', 'coins', array['eyebrows_thick~hair_ulpc_gold']::text[], 5005),
  ('piece:tail_wolf_fluffy~redhead', 'piece', 'Cola de lobo esponjosa pelirrojo', 270, 'legendary', 'coins', array['tail_wolf_fluffy~redhead']::text[], 5006),
  ('piece:hat_headband_hairtie~cloth_ulpc_red', 'piece', 'Lazo rojo', 30, 'common', 'coins', array['hat_headband_hairtie~cloth_ulpc_red']::text[], 5007),
  ('piece:weapon_sword_glowsword~blue', 'piece', 'Espada luminosa azul', 245, 'legendary', 'coins', array['weapon_sword_glowsword~blue']::text[], 5008),
  ('piece:beards_handlebar~hair_ulpc_gold', 'piece', 'Bigote manillar dorado', 30, 'common', 'coins', array['beards_handlebar~hair_ulpc_gold']::text[], 5009),
  ('piece:shoulders_mantal~cloth_ulpc_red', 'piece', 'Manto rojo', 345, 'mythic', 'coins', array['shoulders_mantal~cloth_ulpc_red']::text[], 5010),
  ('piece:face_happy2', 'piece', 'Muy feliz', 20, 'common', 'coins', array['face_happy2']::text[], 5011),
  ('char:linaje-elfo', 'character', 'Linaje élfico', 350, 'rare', 'coins', array['heads_human_male_gaunt','head_ears_elven','head_ears_medium','head_ears_hang','head_ears_down']::text[], 5012),
  ('piece:torso_armour_leather~cloth_ulpc_red', 'piece', 'Peto de cuero rojo', 310, 'mythic', 'coins', array['torso_armour_leather~cloth_ulpc_red']::text[], 5013),
  ('piece:arms_hands_ring_stud~cloth_ulpc_red', 'piece', 'Anillo rojo', 20, 'common', 'coins', array['arms_hands_ring_stud~cloth_ulpc_red']::text[], 5014),
  ('piece:belt_mage~black', 'piece', 'Cinturón de mago negro', 35, 'common', 'coins', array['belt_mage~black']::text[], 5015),
  ('piece:weapon_magic_s~red', 'piece', 'Báculo serpiente rojo', 375, 'mythic', 'coins', array['weapon_magic_s~red']::text[], 5016),
  ('piece:facial_glasses_halfmoon~black', 'piece', 'Gafas de media luna negro', 40, 'uncommon', 'coins', array['facial_glasses_halfmoon~black']::text[], 5017),
  ('piece:wings_monarch~black', 'piece', 'Alas monarca negro', 480, 'mythic', 'coins', array['wings_monarch~black']::text[], 5018),
  ('piece:hat_helmet_greathelm~metal_ulpc_silver', 'piece', 'Gran yelmo plata', 265, 'legendary', 'coins', array['hat_helmet_greathelm~metal_ulpc_silver']::text[], 5019),
  ('piece:head_nose_button', 'piece', 'Nariz de botón', 15, 'common', 'coins', array['head_nose_button']::text[], 5020),
  ('char:cuerpo-muscular', 'character', 'Complexión atlética', 400, 'rare', 'coins', array['bodytype-muscular']::text[], 5021),
  ('piece:facial_earrings_stud~silver', 'piece', 'Aretes de botón plata', 25, 'common', 'coins', array['facial_earrings_stud~silver']::text[], 5022),
  ('piece:belt_formal', 'piece', 'Cinturón formal', 35, 'common', 'coins', array['belt_formal']::text[], 5023),
  ('piece:weapon_polearm_dragonspear~red', 'piece', 'Lanza de dragón rojo', 320, 'mythic', 'coins', array['weapon_polearm_dragonspear~red']::text[], 5024),
  ('piece:torso_chainmail~metal_ulpc_silver', 'piece', 'Cota de malla plata', 345, 'mythic', 'coins', array['torso_chainmail~metal_ulpc_silver']::text[], 5025),
  ('piece:wrists_cuffs_lace~cloth_ulpc_red', 'piece', 'Puños de encaje rojo', 40, 'uncommon', 'coins', array['wrists_cuffs_lace~cloth_ulpc_red']::text[], 5026),
  ('piece:wings_feathered~redhead', 'piece', 'Alas de plumas pelirrojo', 475, 'mythic', 'coins', array['wings_feathered~redhead']::text[], 5027),
  ('piece:face_blush', 'piece', 'Sonrojo', 40, 'uncommon', 'coins', array['face_blush']::text[], 5028),
  ('char:linaje-lobo', 'character', 'Linaje licántropo', 520, 'epic', 'coins', array['heads_wolf_male','heads_wolf_female','heads_wolf_child','heads_wolf_child','tail_wolf','tail_wolf_fluffy']::text[], 5029),
  ('piece:belt_obi~black', 'piece', 'Obi negro', 40, 'uncommon', 'coins', array['belt_obi~black']::text[], 5030),
  ('piece:head_horns_curled~body_ulpc_black', 'piece', 'Cuernos enroscados negro', 240, 'legendary', 'coins', array['head_horns_curled~body_ulpc_black']::text[], 5031),
  ('piece:beards_french~hair_ulpc_gold', 'piece', 'Bigote francés dorado', 40, 'uncommon', 'coins', array['beards_french~hair_ulpc_gold']::text[], 5032),
  ('piece:torso_armour_plate~metal_ulpc_silver', 'piece', 'Peto de placas plata', 305, 'mythic', 'coins', array['torso_armour_plate~metal_ulpc_silver']::text[], 5033),
  ('piece:head_ears_elven', 'piece', 'Orejas élficas', 40, 'uncommon', 'coins', array['head_ears_elven']::text[], 5034),
  ('piece:wings_lunar~black', 'piece', 'Alas lunares negro', 515, 'mythic', 'coins', array['wings_lunar~black']::text[], 5035),
  ('piece:torso_aprons_suspenders~black', 'piece', 'Tirantes negro', 40, 'uncommon', 'coins', array['torso_aprons_suspenders~black']::text[], 5036),
  ('piece:weapon_blunt_waraxe', 'piece', 'Hacha de guerra', 315, 'mythic', 'coins', array['weapon_blunt_waraxe']::text[], 5037),
  ('piece:face_shock', 'piece', 'Sorpresa', 40, 'uncommon', 'coins', array['face_shock']::text[], 5038),
  ('piece:weapon_polearm_trident~red', 'piece', 'Tridente rojo', 340, 'mythic', 'coins', array['weapon_polearm_trident~red']::text[], 5039),
  ('piece:belt_waistband~black', 'piece', 'Pretina negro', 35, 'common', 'coins', array['belt_waistband~black']::text[], 5040),
  ('char:archimago', 'character', 'Archimaga celeste', 450, 'uncommon', 'coins', array['hair_long','torso_clothes_robe','belt_robe','hat_magic_celestial','feet_slippers','weapon_magic_gnarled']::text[], 5041),
  ('piece:wings_bat~redhead', 'piece', 'Alas de murciélago pelirrojo', 505, 'mythic', 'coins', array['wings_bat~redhead']::text[], 5042),
  ('char:linaje-oveja', 'character', 'Linaje lanudo', 200, 'common', 'coins', array['heads_sheep','heads_sheep_child']::text[], 5043),
  ('char:linaje-alien', 'character', 'Linaje estelar', 900, 'mythic', 'coins', array['heads_alien']::text[], 5044)
on conflict (id) do nothing;

insert into public.battle_pass_rewards (season_id, level, track, stars_required, reward_kind, coins, offer_id)
values
  ('estelar-1', 1, 'free', 1, 'coins', 10, null),
  ('estelar-1', 1, 'premium', 1, 'offer', null, 'piece:wings_pixie~black'),
  ('estelar-1', 2, 'free', 2, 'offer', null, 'piece:neck_necklace~steel'),
  ('estelar-1', 2, 'premium', 2, 'coins', 100, null),
  ('estelar-1', 3, 'free', 3, 'coins', 15, null),
  ('estelar-1', 3, 'premium', 3, 'offer', null, 'piece:weapon_magic_gnarled~red'),
  ('estelar-1', 4, 'free', 5, 'offer', null, 'piece:facial_earring_left~black'),
  ('estelar-1', 4, 'premium', 5, 'offer', null, 'piece:hat_magic_large'),
  ('estelar-1', 5, 'free', 7, 'offer', null, 'piece:eyebrows_thick~hair_ulpc_gold'),
  ('estelar-1', 5, 'premium', 7, 'offer', null, 'piece:tail_wolf_fluffy~redhead'),
  ('estelar-1', 6, 'free', 9, 'coins', 20, null),
  ('estelar-1', 6, 'premium', 9, 'coins', 150, null),
  ('estelar-1', 7, 'free', 12, 'offer', null, 'piece:hat_headband_hairtie~cloth_ulpc_red'),
  ('estelar-1', 7, 'premium', 12, 'offer', null, 'piece:weapon_sword_glowsword~blue'),
  ('estelar-1', 8, 'free', 15, 'offer', null, 'piece:beards_handlebar~hair_ulpc_gold'),
  ('estelar-1', 8, 'premium', 15, 'offer', null, 'piece:shoulders_mantal~cloth_ulpc_red'),
  ('estelar-1', 9, 'free', 18, 'offer', null, 'piece:face_happy2'),
  ('estelar-1', 9, 'premium', 18, 'offer', null, 'char:linaje-elfo'),
  ('estelar-1', 10, 'free', 22, 'coins', 25, null),
  ('estelar-1', 10, 'premium', 22, 'offer', null, 'piece:torso_armour_leather~cloth_ulpc_red'),
  ('estelar-1', 11, 'free', 26, 'offer', null, 'piece:arms_hands_ring_stud~cloth_ulpc_red'),
  ('estelar-1', 11, 'premium', 26, 'coins', 200, null),
  ('estelar-1', 12, 'free', 30, 'offer', null, 'piece:belt_mage~black'),
  ('estelar-1', 12, 'premium', 30, 'offer', null, 'piece:weapon_magic_s~red'),
  ('estelar-1', 13, 'free', 35, 'offer', null, 'piece:facial_glasses_halfmoon~black'),
  ('estelar-1', 13, 'premium', 35, 'offer', null, 'piece:wings_monarch~black'),
  ('estelar-1', 14, 'free', 40, 'coins', 30, null),
  ('estelar-1', 14, 'premium', 40, 'offer', null, 'piece:hat_helmet_greathelm~metal_ulpc_silver'),
  ('estelar-1', 15, 'free', 45, 'offer', null, 'piece:head_nose_button'),
  ('estelar-1', 15, 'premium', 45, 'offer', null, 'char:cuerpo-muscular'),
  ('estelar-1', 16, 'free', 51, 'offer', null, 'piece:facial_earrings_stud~silver'),
  ('estelar-1', 16, 'premium', 51, 'coins', 250, null),
  ('estelar-1', 17, 'free', 57, 'offer', null, 'piece:belt_formal'),
  ('estelar-1', 17, 'premium', 57, 'offer', null, 'piece:weapon_polearm_dragonspear~red'),
  ('estelar-1', 18, 'free', 63, 'coins', 35, null),
  ('estelar-1', 18, 'premium', 63, 'offer', null, 'piece:torso_chainmail~metal_ulpc_silver'),
  ('estelar-1', 19, 'free', 70, 'offer', null, 'piece:wrists_cuffs_lace~cloth_ulpc_red'),
  ('estelar-1', 19, 'premium', 70, 'offer', null, 'piece:wings_feathered~redhead'),
  ('estelar-1', 20, 'free', 77, 'offer', null, 'piece:face_blush'),
  ('estelar-1', 20, 'premium', 77, 'offer', null, 'char:linaje-lobo'),
  ('estelar-1', 21, 'free', 84, 'offer', null, 'piece:belt_obi~black'),
  ('estelar-1', 21, 'premium', 84, 'coins', 300, null),
  ('estelar-1', 22, 'free', 92, 'coins', 40, null),
  ('estelar-1', 22, 'premium', 92, 'offer', null, 'piece:head_horns_curled~body_ulpc_black'),
  ('estelar-1', 23, 'free', 100, 'offer', null, 'piece:beards_french~hair_ulpc_gold'),
  ('estelar-1', 23, 'premium', 100, 'offer', null, 'piece:torso_armour_plate~metal_ulpc_silver'),
  ('estelar-1', 24, 'free', 108, 'offer', null, 'piece:head_ears_elven'),
  ('estelar-1', 24, 'premium', 108, 'offer', null, 'piece:wings_lunar~black'),
  ('estelar-1', 25, 'free', 117, 'offer', null, 'piece:torso_aprons_suspenders~black'),
  ('estelar-1', 25, 'premium', 117, 'offer', null, 'piece:weapon_blunt_waraxe'),
  ('estelar-1', 26, 'free', 126, 'coins', 45, null),
  ('estelar-1', 26, 'premium', 126, 'coins', 400, null),
  ('estelar-1', 27, 'free', 135, 'offer', null, 'piece:face_shock'),
  ('estelar-1', 27, 'premium', 135, 'offer', null, 'piece:weapon_polearm_trident~red'),
  ('estelar-1', 28, 'free', 145, 'offer', null, 'piece:belt_waistband~black'),
  ('estelar-1', 28, 'premium', 145, 'offer', null, 'char:archimago'),
  ('estelar-1', 29, 'free', 155, 'coins', 50, null),
  ('estelar-1', 29, 'premium', 155, 'offer', null, 'piece:wings_bat~redhead'),
  ('estelar-1', 30, 'free', 165, 'offer', null, 'char:linaje-oveja'),
  ('estelar-1', 30, 'premium', 165, 'offer', null, 'char:linaje-alien')
on conflict (season_id, level, track) do update set
  stars_required = excluded.stars_required, reward_kind = excluded.reward_kind, coins = excluded.coins, offer_id = excluded.offer_id;
