-- Anti-farming de recompensas de simulacros.
--
-- El defecto permitía llamar finish_simulation_atomic(..., NULL, ...) una y otra
-- vez. Cada llamada creaba y cerraba un intento nuevo, y grant_simulation_rewards
-- deduplicaba por attempt_id, no por simulacro. El usuario podía inflar XP y,
-- en simulacros ICFES, monedas.
--
-- Reglas:
-- 1. El intento debe existir antes del cierre y haber durado al menos 5 s/pregunta
--    (máximo 10 min). El camino de compatibilidad que crea y cierra el intento
--    en una sola llamada sigue guardando el resultado, pero no recompensa.
-- 2. Debe existir al menos una respuesta.
-- 3. Un usuario solo puede cobrar una vez por simulacro.
-- 4. Máximo 30 recompensas de simulacro por día de Bogotá.
-- 5. Candado por usuario/día para que el límite resista llamadas concurrentes.
--
-- No se introduce ninguna excepción de rol: Founder, Admin y estudiantes siguen
-- el mismo contrato. No cambia grants de la función pública.

create or replace function private.simulation_reward_denial_reason(
  p_user uuid,
  p_simulation uuid,
  p_started timestamptz,
  p_completed timestamptz,
  p_total integer,
  p_unanswered integer
) returns text
language plpgsql
volatile
security definer
set search_path to ''
as $$
declare
  v_day_start timestamptz;
  v_min_duration interval;
  v_reward_count integer;
begin
  if p_user is null or p_user is distinct from auth.uid()
     or p_simulation is null or p_total is null or p_total < 1
     or p_unanswered is null or p_unanswered < 0 then
    raise exception 'INVALID_REWARD_CONTEXT' using errcode = '22023';
  end if;

  if p_started is null or p_completed is null then
    return 'invalid_attempt_time';
  end if;

  if p_unanswered >= p_total then
    return 'no_answers';
  end if;

  -- Evita overflow al calcular 5 segundos por pregunta.
  v_min_duration := least(
    interval '10 minutes',
    pg_catalog.make_interval(secs => (5 * least(greatest(p_total, 1), 120))::double precision)
  );

  if p_completed < p_started + v_min_duration then
    return 'attempt_too_fast';
  end if;

  -- Este candado serializa el conteo diario entre simulacros diferentes del
  -- mismo usuario. finish_simulation_atomic ya toma antes el candado por
  -- usuario/simulacro, por lo que las llamadas mantienen un orden estable.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user::text || ':simulation-rewards-daily', 0)
  );

  -- Una recompensa histórica del mismo simulacro bloquea nuevas recompensas,
  -- incluso si proviene de una versión anterior y el metadata está incompleto.
  if exists (
    select 1
    from public.gamification_events e
    where e.user_id = p_user
      and e.event_type = 'simulation'
      and (
        e.metadata ->> 'simulation_id' = p_simulation::text
        or exists (
          select 1
          from public.simulation_attempts sa
          where sa.id::text = e.reference_id
            and sa.user_id = p_user
            and sa.simulation_id = p_simulation
        )
      )
  ) then
    return 'simulation_already_rewarded';
  end if;

  v_day_start := (
    (p_completed at time zone 'America/Bogota')::date::timestamp
    at time zone 'America/Bogota'
  );

  select count(*)::integer
    into v_reward_count
  from public.gamification_events e
  where e.user_id = p_user
    and e.event_type = 'simulation'
    and e.created_at >= v_day_start
    and e.created_at < v_day_start + interval '1 day';

  if v_reward_count >= 30 then
    return 'daily_reward_limit';
  end if;

  return null;
end;
$$;

revoke all on function private.simulation_reward_denial_reason(
  uuid, uuid, timestamptz, timestamptz, integer, integer
) from public, anon, authenticated, service_role;

create or replace function public.finish_simulation_atomic(
  p_simulation_id uuid,
  p_attempt_id uuid,
  p_answers jsonb
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_total integer;
  v_attempt_id uuid := p_attempt_id;
  v_started_at timestamptz;
  v_completed_at timestamptz := now();
  v_answer_count integer;
  v_distinct_count integer;
  v_valid_relation_count integer;
  v_correct integer;
  v_incorrect integer;
  v_unanswered integer;
  v_percentage integer;
  v_rewards jsonb;
  v_reward_denial text;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  if p_simulation_id is null or p_answers is null
     or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'INVALID_PAYLOAD';
  end if;

  -- Serializa los cierres y la concesión por usuario/simulacro.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || ':' || p_simulation_id::text, 0)
  );

  select total_questions
    into v_total
  from public.simulations
  where id = p_simulation_id
    and created_by = v_user_id
  for update;

  if v_total is null or v_total < 1 then
    raise exception 'SIMULATION_NOT_FOUND';
  end if;

  if p_attempt_id is null then
    -- Recupera también la fecha de inicio del intento que abrió la aplicación.
    select id, started_at
      into v_attempt_id, v_started_at
    from public.simulation_attempts
    where user_id = v_user_id
      and simulation_id = p_simulation_id
      and completed_at is null
    order by started_at desc
    limit 1
    for update;

    if v_attempt_id is null then
      -- Compatibilidad: guardar resultado, pero este intento nace y termina
      -- en la misma llamada, por lo que no puede recibir recompensa.
      v_started_at := v_completed_at;

      insert into public.simulation_attempts (
        user_id, simulation_id, started_at, completed_at,
        total_questions, score, correct_answers, incorrect_answers, unanswered_answers
      )
      values (
        v_user_id, p_simulation_id, v_started_at, null,
        v_total, 0, 0, 0, 0
      )
      returning id into v_attempt_id;
    end if;
  else
    select id, started_at
      into v_attempt_id, v_started_at
    from public.simulation_attempts
    where id = p_attempt_id
      and user_id = v_user_id
      and simulation_id = p_simulation_id
      and completed_at is null
    for update;

    if v_attempt_id is null then
      raise exception 'ATTEMPT_NOT_OPEN';
    end if;
  end if;

  select count(*), count(distinct question_id)
    into v_answer_count, v_distinct_count
  from jsonb_to_recordset(p_answers)
    as a(question_id uuid, selected_answer text);

  if v_answer_count <> v_total or v_distinct_count <> v_total then
    raise exception 'INVALID_ANSWERS';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_answers)
      as a(question_id uuid, selected_answer text)
    join public.questions q on q.id = a.question_id
    where a.selected_answer is not null
      and (
        (q.english_part = 1 and upper(trim(a.selected_answer)) not in ('A','B','C','D','E','F','G'))
        or (q.english_part = 2 and upper(trim(a.selected_answer)) not in ('A','B','C'))
        or (q.english_part in (3,4,5) and upper(trim(a.selected_answer)) not in ('A','B','C'))
        or (q.english_part in (6,7) and upper(trim(a.selected_answer)) not in ('A','B','C','D'))
        or (q.english_part is null and upper(trim(a.selected_answer)) not in ('A','B','C','D'))
      )
  ) then
    raise exception 'INVALID_ANSWERS';
  end if;

  select count(*)
    into v_valid_relation_count
  from jsonb_to_recordset(p_answers)
    as a(question_id uuid, selected_answer text)
  join public.simulation_questions sq
    on sq.simulation_id = p_simulation_id
   and sq.question_id = a.question_id;

  if v_valid_relation_count <> v_total then
    raise exception 'INVALID_ANSWERS';
  end if;

  select
    count(*) filter (
      where a.selected_answer is not null
        and upper(trim(a.selected_answer)) = upper(trim(q.correct_answer))
    ),
    count(*) filter (
      where a.selected_answer is not null
        and upper(trim(a.selected_answer)) <> upper(trim(q.correct_answer))
    ),
    count(*) filter (where a.selected_answer is null)
  into v_correct, v_incorrect, v_unanswered
  from jsonb_to_recordset(p_answers)
    as a(question_id uuid, selected_answer text)
  join public.simulation_questions sq
    on sq.simulation_id = p_simulation_id
   and sq.question_id = a.question_id
  join public.questions q
    on q.id = a.question_id;

  if (v_correct + v_incorrect + v_unanswered) <> v_total then
    raise exception 'QUESTIONS_NOT_AVAILABLE';
  end if;

  v_percentage := round((v_correct::numeric / v_total::numeric) * 100);

  delete from public.simulation_answers
  where attempt_id = v_attempt_id;

  insert into public.simulation_answers (
    attempt_id, question_id, selected_answer, is_correct, answered_at
  )
  select
    v_attempt_id,
    a.question_id,
    upper(trim(a.selected_answer)),
    (
      a.selected_answer is not null
      and upper(trim(a.selected_answer)) = upper(trim(q.correct_answer))
    ),
    v_completed_at
  from jsonb_to_recordset(p_answers)
    as a(question_id uuid, selected_answer text)
  join public.questions q on q.id = a.question_id
  where a.selected_answer is not null;

  update public.simulation_attempts
  set completed_at = v_completed_at,
      score = v_percentage,
      correct_answers = v_correct,
      incorrect_answers = v_incorrect,
      unanswered_answers = v_unanswered
  where id = v_attempt_id
    and user_id = v_user_id
    and simulation_id = p_simulation_id
    and completed_at is null;

  if not found then
    raise exception 'ATTEMPT_ALREADY_FINISHED';
  end if;

  v_reward_denial := private.simulation_reward_denial_reason(
    v_user_id, p_simulation_id, v_started_at, v_completed_at, v_total, v_unanswered
  );

  if v_reward_denial is null then
    v_rewards := public.grant_simulation_rewards(
      v_user_id,
      p_simulation_id,
      v_attempt_id,
      v_percentage
    );
  else
    v_rewards := jsonb_build_object(
      'xpAwarded', 0,
      'coinsAwarded', 0,
      'alreadyRewarded', v_reward_denial = 'simulation_already_rewarded',
      'rewardSkipped', true,
      'reason', v_reward_denial,
      'level', (select level from public.profiles where id = v_user_id)
    );
  end if;

  return jsonb_build_object(
    'attempt_id', v_attempt_id,
    'correctAnswers', v_correct,
    'incorrectAnswers', v_incorrect,
    'unansweredAnswers', v_unanswered,
    'totalQuestions', v_total,
    'percentage', v_percentage,
    'rewards', v_rewards
  );
end;
$function$;

revoke all on function public.finish_simulation_atomic(uuid, uuid, jsonb) from public, anon, service_role;
grant execute on function public.finish_simulation_atomic(uuid, uuid, jsonb) to authenticated;
