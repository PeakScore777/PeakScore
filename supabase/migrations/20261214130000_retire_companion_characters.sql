-- Retira el sistema de compañeros (Nova, Nox, Zyra y el personaje Orby).
-- Su lugar lo ocupa el Avatar pixel-art y la tienda de avatares.
--
--  * Los simulacros dejan de sumar bonos de XP o PeakCoins por compañero.
--  * Las cuentas nuevas ya no reciben compañeros.
--  * Se eliminan las funciones de compra/equipo, las tablas y la columna
--    profiles.selected_character.
--
-- No toca al tutor de IA Orby ni sus tablas (orby_*).

-- 1. Recompensas de simulacros sin bonos de compañero ----------------------
create or replace function public.grant_simulation_rewards(p_user_id uuid, p_simulation_id uuid, p_attempt_id uuid, p_score integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_type text;
  v_total integer;
  v_xp integer := 0;
  v_coins integer := 0;
  v_old_xp integer := 0;
  v_new_xp integer := 0;
  v_old_level integer := 1;
  v_new_level integer := 1;
  v_event_id uuid;
  v_simple_count integer := 0;
  v_complete_count integer := 0;
  v_total_count integer := 0;
  v_perfect_complete_count integer := 0;
  v_badge record;
begin
  if p_user_id is null or p_attempt_id is null or p_simulation_id is null then
    raise exception 'INVALID_REWARD_CONTEXT';
  end if;

  select type, total_questions
    into v_type, v_total
  from public.simulations
  where id = p_simulation_id
    and created_by = p_user_id;

  if v_type is null then
    raise exception 'SIMULATION_NOT_FOUND';
  end if;

  -- Simple: custom_simulation. Completo: icfes_simulation.
  if v_type = 'custom_simulation' then
    v_xp := case v_total
      when 5 then 25
      when 10 then 40
      when 25 then 70
      when 50 then 100
      else greatest(25, least(150, v_total * 2))
    end;
    v_coins := 0;
  elsif v_type = 'icfes_simulation' then
    v_xp := 250;
    v_coins := 100;
  else
    -- Los tipos futuros no reciben recompensa accidentalmente.
    v_xp := 0;
    v_coins := 0;
  end if;

  insert into public.gamification_events (
    user_id, event_type, reference_id, xp_awarded, coins_awarded, metadata
  )
  values (
    p_user_id,
    'simulation',
    p_attempt_id::text,
    v_xp,
    v_coins,
    jsonb_build_object(
      'simulation_id', p_simulation_id,
      'simulation_type', v_type,
      'score', p_score
    )
  )
  on conflict (user_id, event_type, reference_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return jsonb_build_object(
      'xpAwarded', 0,
      'coinsAwarded', 0,
      'level', (select level from public.profiles where id = p_user_id),
      'alreadyRewarded', true
    );
  end if;

  select xp, level
    into v_old_xp, v_old_level
  from public.profiles
  where id = p_user_id
  for update;

  v_new_xp := v_old_xp + v_xp;

  select level
    into v_new_level
  from public.levels
  where xp_required <= v_new_xp
  order by level desc
  limit 1;

  v_new_level := coalesce(v_new_level, 1);

  perform set_config('peakscore.internal_operation', 'grant_gamification_reward', true);

  update public.profiles
  set xp = v_new_xp,
      coins = coins + v_coins,
      level = v_new_level,
      simulations = simulations + 1,
      average_score = coalesce((
        select round(avg(sa.score))::integer
        from public.simulation_attempts sa
        where sa.user_id = p_user_id
          and sa.completed_at is not null
      ), average_score)
  where id = p_user_id;

  -- Evaluamos insignias después de la simulación completada.
  select count(*) into v_total_count
  from public.simulation_attempts sa
  join public.simulations s on s.id = sa.simulation_id
  where sa.user_id = p_user_id
    and sa.completed_at is not null;

  select count(*) into v_simple_count
  from public.simulation_attempts sa
  join public.simulations s on s.id = sa.simulation_id
  where sa.user_id = p_user_id
    and sa.completed_at is not null
    and s.type = 'custom_simulation';

  select count(*) into v_complete_count
  from public.simulation_attempts sa
  join public.simulations s on s.id = sa.simulation_id
  where sa.user_id = p_user_id
    and sa.completed_at is not null
    and s.type = 'icfes_simulation';

  select count(*) into v_perfect_complete_count
  from public.simulation_attempts sa
  join public.simulations s on s.id = sa.simulation_id
  where sa.user_id = p_user_id
    and sa.completed_at is not null
    and s.type = 'icfes_simulation'
    and sa.score = 100;

  for v_badge in
    select id, requirement_type, requirement_target
    from public.badges
  loop
    if exists (
      select 1 from public.user_badges ub
      where ub.user_id = p_user_id
        and ub.badge_id = v_badge.id
    ) then
      continue;
    end if;

    if (
      (v_badge.requirement_type = 'simulations_completed' and v_total_count >= v_badge.requirement_target)
      or
      (v_badge.requirement_type = 'simple_completed' and v_simple_count >= v_badge.requirement_target)
      or
      (v_badge.requirement_type = 'complete_completed' and v_complete_count >= v_badge.requirement_target)
      or
      (v_badge.requirement_type = 'perfect_complete' and v_perfect_complete_count >= v_badge.requirement_target)
    ) then
      insert into public.user_badges (user_id, badge_id)
      values (p_user_id, v_badge.id)
      on conflict do nothing;
    end if;
  end loop;

  return jsonb_build_object(
    'xpAwarded', v_xp,
    'coinsAwarded', v_coins,
    'oldXp', v_old_xp,
    'newXp', v_new_xp,
    'oldLevel', v_old_level,
    'level', v_new_level,
    'levelUp', v_new_level > v_old_level,
    'alreadyRewarded', false
  );
end;
$function$;

revoke all on function public.grant_simulation_rewards(uuid, uuid, uuid, integer) from public, anon, authenticated;

-- 2. Cuentas nuevas sin compañeros -------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.profiles (
    id,
    full_name,
    email,
    target_score,
    average_score,
    streak,
    simulations,
    xp,
    coins,
    level
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    500,
    0,
    0,
    0,
    0,
    0,
    1
  );

  return new;
end;
$function$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- 3. Campos protegidos del perfil: sin compañero; compras de avatar permitidas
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
     or new.level is distinct from old.level then

    if auth.uid() = old.id
       and coalesce(current_setting('peakscore.internal_operation', true), '') in (
         'update_user_streak',
         'grant_gamification_reward',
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

-- 4. Perfil público sin compañero --------------------------------------------
drop function if exists public.get_peakstyle_public_profile(uuid);

create function public.get_peakstyle_public_profile(p_user_id uuid)
returns table(id uuid, display_name text, avatar_url text, banner_url text, profile_bio text, profile_pronouns text, level integer, xp integer, equipped_cosmetics jsonb)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_user_id is null then
    raise exception 'Invalid profile id' using errcode = '22023';
  end if;
  if not private.is_community_enabled()
     or (private.is_community_kicked() or private.is_community_timed_out()) then
    raise exception 'Community access is restricted' using errcode = '42501';
  end if;

  return query
    select
      profile.id,
      profile.full_name,
      profile.avatar_url,
      profile.profile_banner_url,
      profile.profile_bio,
      profile.profile_pronouns,
      profile.level,
      profile.xp,
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'slot', equipment.slot,
              'id', cosmetic.id,
              'name', cosmetic.name,
              'assetPath', cosmetic.asset_path,
              'metadata', cosmetic.metadata
            )
            order by equipment.slot
          )
          from public.user_profile_cosmetic_equipment equipment
          join public.community_profile_cosmetics cosmetic
            on cosmetic.id = equipment.cosmetic_id
          where equipment.user_id = profile.id
        ),
        '[]'::jsonb
      )
    from public.profiles profile
    where profile.id = p_user_id;
end;
$function$;

revoke all on function public.get_peakstyle_public_profile(uuid) from public, anon;
grant execute on function public.get_peakstyle_public_profile(uuid) to authenticated;

-- 5. Eliminación de funciones, tablas y columna ------------------------------
drop function if exists public.purchase_character(text);
drop function if exists public.equip_character(text);
drop table if exists public.user_characters;
drop table if exists public.characters;
alter table public.profiles drop column if exists selected_character;
