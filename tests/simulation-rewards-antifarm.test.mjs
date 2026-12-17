import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { MIG, MIGRACIONES, STUBS } from "./helpers/juego-db.mjs";

const URL_BASE = process.env.JUEGO_TEST_DATABASE_URL;
const MIG_ANTIFARM = "20261217100000_simulation_rewards_antifarm.sql";

const FIXTURE = `
create table auth.users (id uuid primary key);

create table public.simulations (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type text not null check (type in ('subject_test','icfes_simulation','custom_simulation')),
  total_questions integer not null default 0,
  created_at timestamptz not null default now(),
  description text,
  subject text,
  duration integer,
  difficulty text,
  color text,
  created_by uuid references auth.users(id)
);
alter table public.simulations enable row level security;
create policy simulations_select_own on public.simulations
  for select to authenticated using (created_by = auth.uid());

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  correct_answer character(1) not null,
  english_part smallint
);

create table public.simulation_questions (
  id uuid primary key default gen_random_uuid(),
  simulation_id uuid not null references public.simulations(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  question_order integer not null,
  unique (simulation_id, question_id)
);
alter table public.simulation_questions enable row level security;
create policy simulation_questions_select_own on public.simulation_questions
  for select to authenticated using (
    exists (
      select 1 from public.simulations s
      where s.id = simulation_id and s.created_by = auth.uid()
    )
  );

create table public.simulation_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  simulation_id uuid not null references public.simulations(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  score numeric,
  correct_answers integer not null default 0,
  incorrect_answers integer not null default 0,
  unanswered_answers integer not null default 0,
  total_questions integer not null,
  current_question integer default 0,
  time_left integer default 0
);
create unique index simulation_one_open_attempt
  on public.simulation_attempts(user_id, simulation_id)
  where completed_at is null;
alter table public.simulation_attempts enable row level security;
create policy simulation_attempts_select_own on public.simulation_attempts
  for select to authenticated using (user_id = auth.uid());

create table public.simulation_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.simulation_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_answer text,
  is_correct boolean,
  answered_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);
alter table public.simulation_answers enable row level security;
create policy simulation_answers_select_own on public.simulation_answers
  for select to authenticated using (
    exists (
      select 1 from public.simulation_attempts a
      where a.id = attempt_id and a.user_id = auth.uid()
    )
  );

create table public.gamification_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  reference_id text not null,
  xp_awarded integer not null default 0 check (xp_awarded >= 0),
  coins_awarded integer not null default 0 check (coins_awarded >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, event_type, reference_id)
);
create index gamification_events_user_created_idx
  on public.gamification_events(user_id, created_at desc);
alter table public.gamification_events enable row level security;
create policy gamification_events_select_own on public.gamification_events
  for select to authenticated using (user_id = auth.uid());

create table public.characters (
  id text primary key,
  name text not null default '',
  description text not null default '',
  price_coins integer not null default 0,
  xp_bonus_percent integer not null default 0,
  coin_bonus_percent integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.levels (
  level integer primary key,
  xp_required integer not null
);
insert into public.levels(level, xp_required) values (1, 0), (2, 100), (3, 350), (4, 700);

-- Stub del motor real de recompensas. Mantiene el contrato y la deduplicación
-- por evento para que estas pruebas se enfoquen en el gate de finish_simulation.
create or replace function public.grant_simulation_rewards(
  p_user_id uuid, p_simulation_id uuid, p_attempt_id uuid, p_score integer
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_type text;
  v_xp integer;
  v_coins integer;
  v_event_id uuid;
  v_old_xp integer;
  v_new_xp integer;
  v_level integer;
begin
  select type into v_type from public.simulations
  where id = p_simulation_id and created_by = p_user_id;
  if v_type is null then raise exception 'SIMULATION_NOT_FOUND'; end if;

  v_xp := case when v_type = 'icfes_simulation' then 250 else 40 end;
  v_coins := case when v_type = 'icfes_simulation' then 100 else 0 end;

  insert into public.gamification_events(
    user_id, event_type, reference_id, xp_awarded, coins_awarded, metadata
  ) values (
    p_user_id, 'simulation', p_attempt_id::text, v_xp, v_coins,
    jsonb_build_object('simulation_id', p_simulation_id, 'score', p_score)
  )
  on conflict (user_id, event_type, reference_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return jsonb_build_object('xpAwarded', 0, 'coinsAwarded', 0, 'alreadyRewarded', true);
  end if;

  select xp into v_old_xp from public.profiles where id = p_user_id for update;
  v_new_xp := coalesce(v_old_xp, 0) + v_xp;
  select coalesce(max(level), 1) into v_level from public.levels where xp_required <= v_new_xp;

  perform pg_catalog.set_config('peakscore.internal_operation', 'grant_gamification_reward', true);
  update public.profiles
  set xp = v_new_xp, coins = coins + v_coins, level = v_level, simulations = simulations + 1
  where id = p_user_id;

  return jsonb_build_object(
    'xpAwarded', v_xp, 'coinsAwarded', v_coins,
    'oldXp', v_old_xp, 'newXp', v_new_xp, 'level', v_level,
    'alreadyRewarded', false
  );
end;
$$;
revoke all on function public.grant_simulation_rewards(uuid, uuid, uuid, integer)
  from public, anon, authenticated, service_role;
`;

let admin;
let dbName;
let dbUrl;
const clients = [];

async function connect(role) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  clients.push(c);
  if (role) await c.query(`set role ${role}`);
  return c;
}

async function root() {
  return connect();
}

async function asUser(uid) {
  const c = await connect("authenticated");
  await c.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  return c;
}

async function createUser(uid = randomUUID(), role = "student") {
  const c = await root();
  await c.query("insert into auth.users(id) values ($1)", [uid]);
  await c.query("insert into public.profiles(id, role) values ($1, $2)", [uid, role]);
  return uid;
}

async function createSimulation(uid, {
  type = "icfes_simulation",
  total = 1,
  startedSecondsAgo = 60,
  createAttempt = true,
} = {}) {
  const c = await root();
  const simulationId = randomUUID();
  const questionIds = Array.from({ length: total }, () => randomUUID());

  await c.query(
    "insert into public.simulations(id,title,type,total_questions,created_by) values ($1,$2,$3,$4,$5)",
    [simulationId, "Simulacro de prueba", type, total, uid],
  );

  for (let i = 0; i < total; i++) {
    await c.query("insert into public.questions(id,correct_answer) values ($1,'A')", [questionIds[i]]);
    await c.query(
      "insert into public.simulation_questions(simulation_id,question_id,question_order) values ($1,$2,$3)",
      [simulationId, questionIds[i], i + 1],
    );
  }

  let attemptId = null;
  if (createAttempt) {
    attemptId = randomUUID();
    await c.query(
      `insert into public.simulation_attempts(id,user_id,simulation_id,started_at,total_questions)
       values ($1,$2,$3,now() - make_interval(secs => $4),$5)`,
      [attemptId, uid, simulationId, startedSecondsAgo, total],
    );
  }

  return { simulationId, attemptId, questionIds };
}

function answerPayload(questionIds, selected = "A") {
  return JSON.stringify(questionIds.map((question_id, index) => ({
    question_id,
    selected_answer: index === 0 ? selected : null,
  })));
}

async function finish(uid, fixture, attemptId = fixture.attemptId, selected = "A") {
  const c = await asUser(uid);
  const payload = answerPayload(fixture.questionIds, selected);
  const result = await c.query(
    "select public.finish_simulation_atomic($1,$2,$3::jsonb) as result",
    [fixture.simulationId, attemptId, payload],
  );
  return result.rows[0].result;
}

before(async () => {
  if (!URL_BASE) {
    throw new Error("Falta JUEGO_TEST_DATABASE_URL: la suite antifarm requiere un Postgres desechable.");
  }

  admin = new pg.Client({ connectionString: URL_BASE });
  await admin.connect();
  dbName = `sim_antifarm_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await admin.query(`create database ${dbName}`);
  const u = new URL(URL_BASE);
  u.pathname = `/${dbName}`;
  dbUrl = u.toString();

  const setup = await connect();
  await setup.query(STUBS);
  for (const file of MIGRACIONES) {
    await setup.query(readFileSync(MIG + file, "utf8"));
  }
  await setup.query(FIXTURE);
  await setup.query(readFileSync(MIG + MIG_ANTIFARM, "utf8"));
});

after(async () => {
  for (const c of clients) await c.end().catch(() => {});
  if (admin) {
    if (dbName) await admin.query(`drop database if exists ${dbName} with (force)`).catch(() => {});
    await admin.end();
  }
});

test("permisos: solo un usuario autenticado puede cerrar; nadie invoca el motor de recompensas directamente", async () => {
  const s = await root();
  const fn = "public.finish_simulation_atomic(uuid,uuid,jsonb)";
  const rewardFn = "public.grant_simulation_rewards(uuid,uuid,uuid,integer)";
  const grants = (await s.query(
    "select has_function_privilege('anon',$1,'execute') as anon, has_function_privilege('authenticated',$1,'execute') as auth, has_function_privilege('service_role',$1,'execute') as svc, has_function_privilege('authenticated',$2,'execute') as auth_reward",
    [fn, rewardFn],
  )).rows[0];
  assert.equal(grants.anon, false);
  assert.equal(grants.auth, true);
  assert.equal(grants.svc, false);
  assert.equal(grants.auth_reward, false);

  const a = await connect("anon");
  await assert.rejects(
    a.query("select public.finish_simulation_atomic($1,null,'[]'::jsonb)", [randomUUID()]),
    /permission denied/,
  );
});

test("cerrar sin intento previo no entrega recompensas ni siquiera a admin", async () => {
  const uid = await createUser(randomUUID(), "admin");
  const fixture = await createSimulation(uid, { total: 2, createAttempt: false });
  const result = await finish(uid, fixture, null, null);
  assert.equal(result.rewards.xpAwarded, 0);
  assert.equal(result.rewards.coinsAwarded, 0);
  assert.equal(result.rewards.rewardSkipped, true);
  assert.equal(result.rewards.reason, "no_answers");

  const s = await root();
  const profile = (await s.query("select xp, coins from public.profiles where id=$1", [uid])).rows[0];
  assert.deepEqual(profile, { xp: 0, coins: 0 });
  const attempt = (await s.query(
    "select completed_at, unanswered_answers from public.simulation_attempts where user_id=$1 and simulation_id=$2",
    [uid, fixture.simulationId],
  )).rows[0];
  assert.ok(attempt.completed_at);
  assert.equal(attempt.unanswered_answers, 2);
  assert.equal((await s.query("select count(*)::int as n from public.gamification_events where user_id=$1", [uid])).rows[0].n, 0);
});

test("un simulacro paga una sola vez aunque el usuario abra y termine otro intento después", async () => {
  const uid = await createUser();
  const fixture = await createSimulation(uid, { total: 2, startedSecondsAgo: 120 });
  const first = await finish(uid, fixture, fixture.attemptId, "A");
  assert.equal(first.rewards.xpAwarded, 250);
  assert.equal(first.rewards.coinsAwarded, 100);

  const s = await root();
  const secondAttempt = randomUUID();
  await s.query(
    `insert into public.simulation_attempts(id,user_id,simulation_id,started_at,total_questions)
     values ($1,$2,$3,now() - interval '2 minutes',2)`,
    [secondAttempt, uid, fixture.simulationId],
  );
  const second = await finish(uid, fixture, secondAttempt, "A");
  assert.equal(second.rewards.xpAwarded, 0);
  assert.equal(second.rewards.coinsAwarded, 0);
  assert.equal(second.rewards.rewardSkipped, true);
  assert.equal(second.rewards.reason, "simulation_already_rewarded");

  const profile = (await s.query("select xp, coins from public.profiles where id=$1", [uid])).rows[0];
  assert.deepEqual(profile, { xp: 250, coins: 100 });
  assert.equal((await s.query("select count(*)::int as n from public.gamification_events where user_id=$1", [uid])).rows[0].n, 1);
});

test("un intento demasiado rápido no entrega recompensas aunque tenga una respuesta", async () => {
  const uid = await createUser();
  const fixture = await createSimulation(uid, { total: 1, startedSecondsAgo: 1 });
  const result = await finish(uid, fixture);
  assert.equal(result.rewards.xpAwarded, 0);
  assert.equal(result.rewards.coinsAwarded, 0);
  assert.equal(result.rewards.reason, "attempt_too_fast");

  const s = await root();
  const profile = (await s.query("select xp, coins from public.profiles where id=$1", [uid])).rows[0];
  assert.deepEqual(profile, { xp: 0, coins: 0 });
});

test("un intento demasiado rápido no entrega recompensas aunque tenga una respuesta", async () => {
  const uid = await createUser();
  const fixture = await createSimulation(uid, { type: "icfes_simulation", total: 1, startedSecondsAgo: 1 });
  const result = await finish(uid, fixture);
  assert.equal(result.rewards.xpAwarded, 0);
  assert.equal(result.rewards.coinsAwarded, 0);
  assert.equal(result.rewards.rewardSkipped, true);
  assert.equal(result.rewards.reason, "attempt_too_fast");
  const s = await root();
  const profile = (await s.query("select xp, coins from public.profiles where id=$1", [uid])).rows[0];
  assert.deepEqual(profile, { xp: 0, coins: 0 });
});

test("el límite de 30 recompensas diarias resiste 31 simulacros terminados en paralelo", async () => {
  const uid = await createUser();
  const fixtures = [];
  for (let i = 0; i < 31; i++) {
    fixtures.push(await createSimulation(uid, { type: "icfes_simulation", total: 1, startedSecondsAgo: 1200 }));
  }

  const conns = await Promise.all(Array.from({ length: 8 }, () => asUser(uid)));
  const results = await Promise.all(fixtures.map(async (fixture, index) => {
    const c = conns[index % conns.length];
    const payload = answerPayload(fixture.questionIds);
    const r = await c.query(
      "select public.finish_simulation_atomic($1,$2,$3::jsonb) as result",
      [fixture.simulationId, fixture.attemptId, payload],
    );
    return r.rows[0].result;
  }));

  const granted = results.filter((r) => r.rewards.xpAwarded === 250);
  const capped = results.filter((r) => r.rewards.reason === "daily_reward_limit");
  assert.equal(granted.length, 30);
  assert.equal(capped.length, 1);

  const s = await root();
  const profile = (await s.query("select xp, coins from public.profiles where id=$1", [uid])).rows[0];
  assert.deepEqual(profile, { xp: 7500, coins: 3000 });
  assert.equal((await s.query("select count(*)::int as n from public.gamification_events where user_id=$1", [uid])).rows[0].n, 30);
});
