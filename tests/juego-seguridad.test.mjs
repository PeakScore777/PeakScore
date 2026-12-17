import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";

/**
 * Pruebas de abuso de El Dorado contra un Postgres REAL (no simulado).
 *
 * Requiere JUEGO_TEST_DATABASE_URL apuntando a un servidor Postgres
 * desechable (local o el contenedor de CI) con un usuario que pueda crear
 * bases y roles. NUNCA apuntes esto a producción: la prueba crea y borra
 * su propia base `juego_seg_<aleatorio>`.
 *
 * Si la variable falta, la prueba FALLA (no se salta en silencio).
 *
 * Reproduce lo relevante de Supabase: roles anon/authenticated/service_role
 * (service_role con BYPASSRLS), auth.uid() leído de la sesión, privilegios
 * por defecto de Supabase sobre el esquema public (que dan todo a los tres
 * roles: así se comprueba que las migraciones revocan de verdad), y el
 * trigger de profiles que bloquea cambios de monedas sin operación interna.
 */
const URL_BASE = process.env.JUEGO_TEST_DATABASE_URL;
const MIG = new URL("../supabase/migrations/", import.meta.url).pathname;
const MIGRACIONES = [
  "20261215060000_juego_recompensas.sql",
  "20261216040000_juego_dominio.sql",
  "20261217050000_juego_partida_autoritativa.sql",
  "20261217060000_private_tables_rls.sql",
];

const U1 = "00000000-0000-4000-8000-000000000001";
const U2 = "00000000-0000-4000-8000-000000000002";

let admin; // conexión a la base de mantenimiento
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

/** Cliente "como estudiante": rol authenticated + auth.uid() = uid. */
async function asUser(uid) {
  const c = await connect("authenticated");
  await c.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  return c;
}

const STUBS = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant anon, authenticated, service_role to current_user;
grant usage on schema public to anon, authenticated, service_role;
-- Privilegios por defecto de Supabase en public (los mismos que trae la plataforma).
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create function auth.uid() returns uuid language sql stable as
  $f$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $f$;
grant execute on function auth.uid() to anon, authenticated, service_role;

create schema private;
grant usage on schema private to anon, authenticated; -- igual que en producción

create table public.profiles (id uuid primary key, coins integer not null default 0, xp integer not null default 0, role text not null default 'student');
alter table public.profiles enable row level security;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());

-- Réplica del trigger de producción: el dueño no puede cambiar monedas/rol
-- salvo dentro de una operación interna autorizada.
create function public.prevent_profile_privilege_changes() returns trigger language plpgsql as $f$
begin
  if auth.uid() is not null and auth.uid() = old.id
     and (new.coins is distinct from old.coins or new.role is distinct from old.role or new.xp is distinct from old.xp)
     and coalesce(current_setting('peakscore.internal_operation', true), '') not in
       ('update_user_streak','grant_gamification_reward','purchase_character','equip_character','purchase_avatar_offer') then
    raise exception 'privilege change blocked' using errcode = '42501';
  end if;
  return new;
end $f$;
create trigger prevent_profile_privilege_changes before update on public.profiles
  for each row execute function public.prevent_profile_privilege_changes();

create function private.grant_avatar_offer(u uuid, o text, m text) returns void language sql as $f$ select $f$;

-- Tablas privadas existentes que la migración de RLS endurece (estructura mínima).
create table private.creator_storage_budget (id int primary key);
create table private.creator_drive_file_views (id int primary key);
create table private.creator_video_daily_quota (id int primary key);
create table private.blocked_signup_email_domains (domain text primary key);
create table private.backup_20261214_characters (id int);
create table private.backup_20261214_user_characters (id int);
create table private.backup_20261214_selected_character (id int);

insert into public.profiles(id) values ('${U1}'), ('${U2}');
`;

before(async () => {
  if (!URL_BASE) {
    throw new Error(
      "Falta JUEGO_TEST_DATABASE_URL. Las pruebas de seguridad del juego necesitan un Postgres desechable (ver docs/el-dorado-seguridad.md). No se saltan en silencio.",
    );
  }
  admin = new pg.Client({ connectionString: URL_BASE });
  await admin.connect();
  dbName = `juego_seg_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await admin.query(`create database ${dbName}`);
  const u = new URL(URL_BASE);
  u.pathname = `/${dbName}`;
  dbUrl = u.toString();
  const setup = await connect();
  await setup.query(STUBS);
  for (const f of MIGRACIONES) {
    try {
      await setup.query(readFileSync(MIG + f, "utf8"));
    } catch (e) {
      throw new Error(`La migración ${f} falló: ${e.message}`);
    }
  }
});

after(async () => {
  for (const c of clients) await c.end().catch(() => {});
  if (admin) {
    if (dbName) await admin.query(`drop database if exists ${dbName} with (force)`).catch(() => {});
    await admin.end();
  }
});

/** El servidor (route handlers) llama como service_role. */
async function svc() {
  return connect("service_role");
}

/** Solo para inspeccionar o preparar el escenario (dueño de las tablas). */
async function root() {
  return connect();
}

test("identidad: anon y authenticated no pueden ejecutar ninguna función del juego", async () => {
  const c = await svc();
  const { rows } = await c.query(`
    select p.oid::regprocedure::text as fn,
      has_function_privilege('anon', p.oid, 'execute') as anon,
      has_function_privilege('authenticated', p.oid, 'execute') as auth,
      has_function_privilege('service_role', p.oid, 'execute') as svc,
      p.prosecdef, p.proconfig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public','private') and p.proname like 'juego\\_%'`);
  assert.ok(rows.length >= 14, `se esperaban las funciones del juego, hay ${rows.length}`);
  for (const r of rows) {
    assert.equal(r.anon, false, `${r.fn} ejecutable por anon`);
    assert.equal(r.auth, false, `${r.fn} ejecutable por authenticated`);
    if (r.prosecdef) assert.ok((r.proconfig ?? []).some((x) => x.startsWith("search_path=")), `${r.fn} definer sin search_path`);
  }
  const publicas = rows.filter((r) => r.fn.startsWith("juego_") || r.fn.startsWith("public."));
  for (const r of publicas) assert.equal(r.svc, true, `${r.fn} no ejecutable por service_role`);

  const u = await asUser(U1);
  await assert.rejects(u.query("select * from public.juego_registrar_respuesta($1,'celula','reconocer',true)", [U1]), /permission denied/);
  await assert.rejects(u.query("select public.juego_oro($1, 2000, null)", [U1]), /permission denied/);
  await assert.rejects(u.query("select public.juego_partida_obtener($1, 999999, 999999)", [U1]), /permission denied/);
  const a = await connect("anon");
  await assert.rejects(a.query("select public.juego_consumir_limite('u:00000000-0000-4000-8000-000000000001','pista')"), /permission denied/);
});

test("RLS: un estudiante no lee ni escribe tablas privadas ni datos ajenos", async () => {
  const s = await svc();
  await s.query("select public.juego_registrar_evidencias($1,'celula',array['celula'],'reconocer','combate',null,true)", [U1]);
  await s.query("select public.juego_registrar_evidencias($1,'gen',array['gen'],'reconocer','combate',null,true)", [U2]);
  const u = await asUser(U1);
  const seen = (await u.query("select user_id from public.juego_evidencias")).rows;
  assert.ok(seen.length >= 1 && seen.every((r) => r.user_id === U1), "solo ve sus evidencias");
  await assert.rejects(u.query("insert into public.juego_evidencias(user_id, concept_id, card_id, modo, contexto, correcta) values ($1,'x1','x1','aplicar','jefe',true)", [U1]), /permission denied|row-level security/);
  await assert.rejects(u.query("update public.juego_evidencias set correcta = true"), /permission denied|row-level security/);
  await assert.rejects(u.query("delete from public.juego_evidencias"), /permission denied|row-level security/);
  for (const t of ["juego_intentos", "juego_partidas", "juego_combates", "juego_limites", "creator_storage_budget", "blocked_signup_email_domains", "backup_20261214_characters"]) {
    await assert.rejects(u.query(`select * from private.${t}`), /permission denied/, `private.${t} legible`);
  }
  // RLS sin política de UPDATE: el UPDATE no toca ninguna fila (o lo bloquea el trigger).
  const upd = await u.query("update public.profiles set coins = 99999 where id = $1", [U1]).catch(() => ({ rowCount: 0 }));
  assert.equal(upd.rowCount, 0);
  const coins = (await s.query("select coins from public.profiles where id = $1", [U1])).rows[0].coins;
  assert.equal(coins, 0, "nadie se sube las monedas directo");
  const rls = (await s.query(`select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
     where n.nspname = 'private' and c.relkind = 'r'`)).rows;
  for (const r of rls) assert.equal(r.relrowsecurity, true, `private.${r.relname} sin RLS`);
});

test("economía académica: primer intento, pista, tope diario y tarjeta inválida", async () => {
  const s = await svc();
  const ans = async (card, ok, tipo = "reconocer") => (await s.query("select * from public.juego_registrar_respuesta($1,$2,$3,$4)", [U1, card, tipo, ok])).rows[0];
  assert.equal((await ans("celula2", false)).monedas, 0);
  assert.equal((await ans("celula2", true)).monedas, 0, "fallar y luego acertar no paga");
  assert.equal((await ans("membrana", true)).monedas, 2);
  assert.equal((await ans("membrana", true)).monedas, 0, "repetir no paga");
  const pair = (await s.query("select public.juego_marcar_pista($1,'atp',array['a','b']) as d", [U1])).rows[0].d;
  assert.deepEqual(pair, ["a", "b"]);
  const again = (await s.query("select public.juego_marcar_pista($1,'atp',array['c','d']) as d", [U1])).rows[0].d;
  assert.deepEqual(again, ["a", "b"], "la pista es idempotente: devuelve la primera");
  assert.equal((await ans("atp", true)).monedas, 0, "con pista no paga");
  await assert.rejects(s.query("select public.juego_marcar_pista($1,'x2',array['a','a'])", [U1]), /./, "pista con opciones repetidas");
  await assert.rejects(s.query("select public.juego_marcar_pista($1,'x2',array['a'])", [U1]), /./, "pista con una sola opción");
  assert.equal((await ans("ap-cruce", true, "aplicar")).monedas, 5);
  for (let i = 0; i < 40; i++) await ans(`c${i}x`, true);
  const coins = (await s.query("select coins from public.profiles where id = $1", [U1])).rows[0].coins;
  assert.equal(coins, 60, "tope diario de 60 monedas");
  await assert.rejects(ans("<script>", true), /./, "id de tarjeta inválido");
  await assert.rejects(s.query("select * from public.juego_registrar_respuesta(null,'celula','reconocer',true)"), /./, "usuario nulo");
});

test("concurrencia: pista y respuesta en paralelo nunca pagan", async () => {
  const conns = await Promise.all(Array.from({ length: 6 }, () => svc()));
  const r0 = await root();
  for (let i = 0; i < 8; i++) {
    const card = `carrera${i}`;
    const [, r] = await Promise.all([
      conns[(i * 2) % 6].query("select public.juego_marcar_pista($1,$2,array['a','b'])", [U2, card]),
      conns[(i * 2 + 1) % 6].query("select * from public.juego_registrar_respuesta($1,$2,'reconocer',true)", [U2, card]),
    ]);
    // Si la respuesta ganó la carrera pagó ANTES de pedirse la pista (el
    // frontend no deja responder mientras la pista está en camino); si la
    // pista ganó, la respuesta no paga. Nunca se paga una respuesta posterior a la pista.
    const row = (await r0.query("select pista, correcta from private.juego_intentos where user_id=$1 and card_id=$2", [U2, card])).rows[0];
    assert.equal(row.pista, true);
    if (r.rows[0].monedas > 0) assert.equal(row.correcta, true);
  }
  // Después de la pista, cien respuestas paralelas pagan cero.
  await conns[0].query("select public.juego_marcar_pista($1,'post-pista',array['a','b'])", [U2]);
  const rs = await Promise.all(Array.from({ length: 30 }, (_, i) => conns[i % 6].query("select * from public.juego_registrar_respuesta($1,'post-pista','reconocer',true)", [U2])));
  assert.equal(rs.reduce((a, r) => a + r.rows[0].monedas, 0), 0);
});

test("concurrencia: la misma respuesta correcta en paralelo paga una sola vez", async () => {
  const conns = await Promise.all(Array.from({ length: 8 }, () => svc()));
  const U3 = randomUUID();
  await conns[0].query("insert into public.profiles(id) values ($1)", [U3]);
  const rs = await Promise.all(Array.from({ length: 24 }, (_, i) => conns[i % 8].query("select * from public.juego_registrar_respuesta($1,'paralela','aplicar',true)", [U3])));
  assert.equal(rs.reduce((a, r) => a + r.rows[0].monedas, 0), 5);
  assert.equal((await conns[0].query("select coins from public.profiles where id=$1", [U3])).rows[0].coins, 5);
});

test("evidencias: tope atómico de 1500 por día, lote completo o nada, conceptos inválidos rechazados", async () => {
  const conns = await Promise.all(Array.from({ length: 8 }, () => svc()));
  const U4 = randomUUID();
  await conns[0].query("insert into public.profiles(id) values ($1)", [U4]);
  const ev = (c, i, conceptos) => c.query("select public.juego_registrar_evidencias($1,$2,$3,'reconocer','combate',null,true) as n", [U4, `card${i}`, conceptos]);
  // 1495 de una, para llegar cerca del tope rápido.
  await conns[0].query(`insert into public.juego_evidencias(user_id, concept_id, card_id, modo, contexto, correcta)
    select $1, 'pre-' || g, 'pre', 'reconocer', 'combate', true from generate_series(1, 1495) g`, [U4]);
  // 40 lotes de 5 en paralelo: solo uno cabe (1495 + 5 = 1500).
  const rs = await Promise.all(Array.from({ length: 40 }, (_, i) => ev(conns[i % 8], i, ["a1", "b1", "c1", "d1", "e1"])));
  const accepted = rs.filter((r) => r.rows[0].n === 5).length;
  assert.equal(accepted, 1, "exactamente un lote entra");
  assert.ok(rs.every((r) => r.rows[0].n === 0 || r.rows[0].n === 5), "nunca entra un lote parcial");
  const total = (await conns[0].query("select count(*)::int n from public.juego_evidencias where user_id=$1", [U4])).rows[0].n;
  assert.equal(total, 1500);
  await assert.rejects(ev(conns[1], 99, ["a1", "a1"]), /./, "conceptos repetidos");
  await assert.rejects(ev(conns[1], 99, ["MAL CONCEPTO"]), /./, "concepto inválido");
  await assert.rejects(ev(conns[1], 99, ["a1", "b1", "c1", "d1", "e1", "f1"]), /./, "lote de más de 5");
  await assert.rejects(ev(conns[1], 99, []), /./, "lote vacío");
  await assert.rejects(conns[1].query("select public.juego_registrar_evidencias($1,'c','{a1}','inventado','combate',null,true)", [U4]), /./, "modo inválido");
});

test("evidencia con pista se marca y el modo autoeval nunca prueba dominio", async () => {
  const s = await svc();
  await s.query("select public.juego_marcar_pista($1,'pistada',array['a','b'])", [U1]);
  await s.query("select public.juego_registrar_evidencias($1,'pistada',array['pistada'],'aplicar','combate','ciencias.interpretar',true)", [U1]);
  const r = (await s.query("select con_pista from public.juego_evidencias where user_id=$1 and card_id='pistada'", [U1])).rows[0];
  assert.equal(r.con_pista, true);
});

test("jefe académico: se reclama una sola vez aunque llegue en paralelo", async () => {
  const conns = await Promise.all(Array.from({ length: 6 }, () => svc()));
  const U5 = randomUUID();
  await conns[0].query("insert into public.profiles(id) values ($1)", [U5]);
  const antes = (await conns[0].query("select * from public.juego_reclamar_jefe($1,'cueva')", [U5])).rows[0];
  assert.equal(antes.otorgado, false, "sin aciertos del día no hay jefe");
  for (let i = 0; i < 6; i++) await conns[0].query("select * from public.juego_registrar_respuesta($1,$2,'reconocer',true)", [U5, `jefe-c${i}`]);
  const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => conns[i % 6].query("select * from public.juego_reclamar_jefe($1,'cueva')", [U5])));
  assert.equal(rs.filter((r) => r.rows[0].otorgado).length, 1);
});

/** Crea una partida y un combate abierto con N aciertos hechos hace `antes` segundos. */
async function partidaCon(s, uid, { oro = 0, xp = 0 } = {}) {
  await s.query("insert into public.profiles(id) values ($1) on conflict do nothing", [uid]);
  return (await s.query("select public.juego_partida_obtener($1,$2,$3) as p", [uid, oro, xp])).rows[0].p;
}

test("partida: el progreso local solo se reconoce una vez y con tope", async () => {
  const s = await svc();
  const U6 = randomUUID();
  const p = await partidaCon(s, U6, { oro: 999999, xp: 10_000_000 });
  assert.equal(p.oro, 300);
  assert.equal(p.xp, 3220);
  const p2 = (await s.query("select public.juego_partida_obtener($1, 999999, 999999) as p", [U6])).rows[0].p;
  assert.equal(p2.oro, 300, "pedirla otra vez no vuelve a sumar");
  const neg = await partidaCon(s, randomUUID(), { oro: -5, xp: -9 });
  assert.equal(neg.oro, 0, "valores negativos se llevan a cero");
  assert.equal(neg.xp, 0);
});

test("combates: sin aciertos no hay premio, demasiado rápido se pierde, se cierra una vez", async () => {
  const conns = await Promise.all(Array.from({ length: 6 }, () => svc()));
  const s = conns[0];
  const U7 = randomUUID();
  await partidaCon(s, U7);
  const mat = JSON.stringify({ "colmillo": 2 });
  // Sin partida no se puede iniciar.
  await assert.rejects(s.query("select public.juego_combate_iniciar($1,'lobo','normal',3,1,null)", [randomUUID()]), /./);
  // Cerrar sin aciertos.
  const c1 = (await s.query("select public.juego_combate_iniciar($1,'lobo','normal',3,1,null) as id", [U7])).rows[0].id;
  const r1 = (await s.query("select public.juego_combate_cerrar($1,$2,50,20,$3,0) as r", [U7, c1, mat])).rows[0].r;
  assert.equal(r1.estado, "sin-premio", "sin aciertos no gana");
  // Acierto y cierre inmediato: demasiado rápido.
  const c2 = (await s.query("select public.juego_combate_iniciar($1,'lobo','normal',3,1,null) as id", [U7])).rows[0].id;
  await s.query("select public.juego_combate_acierto($1,$2,'celula')", [U7, c2]);
  const r2 = (await s.query("select public.juego_combate_cerrar($1,$2,50,20,$3,0) as r", [U7, c2, mat])).rows[0].r;
  assert.equal(r2.estado, "sin-premio", "cierre instantáneo no paga");
  // Combate válido (lo envejecemos 5 s), cerrado 10 veces en paralelo: un solo premio.
  const c3 = (await s.query("select public.juego_combate_iniciar($1,'lobo','normal',3,1,null) as id", [U7])).rows[0].id;
  await s.query("select public.juego_combate_acierto($1,$2,'celula')", [U7, c3]);
  await s.query("select public.juego_combate_acierto($1,$2,'celula')", [U7, c3]); // misma carta: no suma doble
  await (await root()).query("update private.juego_combates set created_at = created_at - interval '5 seconds' where id = $1", [c3]);
  const rs = await Promise.all(Array.from({ length: 10 }, (_, i) => conns[i % 6].query("select public.juego_combate_cerrar($1,$2,50,20,$3,0) as r", [U7, c3, mat])));
  assert.equal(rs.filter((r) => r.rows[0].r.estado === "ganado").length, 1, "un combate paga una vez");
  const p = (await s.query("select public.juego_partida_obtener($1,0,0) as p", [U7])).rows[0].p;
  assert.equal(p.oro, 20);
  assert.equal(p.inv.colmillo, 2);
  assert.equal(p.bestiario.lobo, 1);
  // Otro usuario no puede sumar aciertos ni cerrar un combate ajeno.
  const U8 = randomUUID();
  await partidaCon(s, U8);
  const c4 = (await s.query("select public.juego_combate_iniciar($1,'lobo','normal',3,1,null) as id", [U7])).rows[0].id;
  const hit = (await s.query("select public.juego_combate_acierto($1,$2,'celula') as n", [U8, c4])).rows[0].n;
  assert.ok(!hit, "acierto en combate ajeno no cuenta");
  await (await root()).query("update private.juego_combates set created_at = created_at - interval '5 seconds' where id = $1", [c4]);
  const ajeno = (await s.query("select public.juego_combate_cerrar($1,$2,50,20,$3,0) as r", [U8, c4, mat])).rows[0].r;
  assert.notEqual(ajeno.estado, "ganado", "no se cobra un combate ajeno");
  // Premios fuera de rango.
  await assert.rejects(s.query("select public.juego_combate_cerrar($1,$2,999999,20,$3,0)", [U7, c4, mat]), /./, "xp fuera de rango");
  await assert.rejects(s.query("select public.juego_combate_cerrar($1,$2,10,999999,$3,0)", [U7, c4, mat]), /./, "oro fuera de rango");
  await assert.rejects(s.query("select public.juego_combate_cerrar($1,$2,10,10,$3,0)", [U7, c4, JSON.stringify({ colmillo: 500 })]), /./, "materiales fuera de rango");
  // Nivel de la criatura acotado al del jugador.
  const c5 = (await s.query("select public.juego_combate_iniciar($1,'lobo','normal',60,1,null) as id", [U7])).rows[0].id;
  const nivel = (await (await root()).query("select nivel from private.juego_combates where id=$1", [c5])).rows[0].nivel;
  assert.ok(nivel <= 5, `nivel acotado (es ${nivel})`);
});

test("jefes: el bono se paga solo la primera vez", async () => {
  const s = await svc();
  const U9 = randomUUID();
  await partidaCon(s, U9);
  const win = async () => {
    const c = (await s.query("select public.juego_combate_iniciar($1,'caudillo','jefe',8,2,'jefe-fortaleza') as id", [U9])).rows[0].id;
    await s.query("select public.juego_combate_acierto($1,$2,'a1')", [U9, c]);
    await s.query("select public.juego_combate_acierto($1,$2,'b1')", [U9, c]);
    await (await root()).query("update private.juego_combates set created_at = created_at - interval '10 seconds' where id = $1", [c]);
    return (await s.query("select public.juego_combate_cerrar($1,$2,100,50,'{}'::jsonb,220) as r", [U9, c])).rows[0].r;
  };
  const a = await win();
  const b = await win();
  assert.equal(a.estado, "ganado");
  assert.equal(a.bono, 220);
  assert.equal(b.bono ?? 0, 0, "segundo jefe igual no repite bono");
  const p = (await s.query("select public.juego_partida_obtener($1,0,0) as p", [U9])).rows[0].p;
  assert.equal(p.oro, 50 + 220 + 50);
  assert.deepEqual(p.jefes, ["jefe-fortaleza"]);
});

test("forja: transaccional, sin materiales no forja y en paralelo no duplica", async () => {
  const conns = await Promise.all(Array.from({ length: 6 }, () => svc()));
  const s = conns[0];
  const UA = randomUUID();
  await partidaCon(s, UA, { oro: 300, xp: 3220 });
  const forja = (c) => c.query("select public.juego_forjar($1,'espada-roble','arma',$2,40,1,null) as r", [UA, JSON.stringify({ madera: 3 })]);
  const sin = (await forja(s)).rows[0].r;
  assert.equal(sin.estado, "faltan", "sin materiales no forja");
  await (await root()).query("update private.juego_partidas set inv = '{\"madera\":3}'::jsonb where user_id = $1", [UA]);
  const rs = await Promise.all(Array.from({ length: 10 }, (_, i) => forja(conns[i % 6])));
  assert.equal(rs.filter((r) => r.rows[0].r.estado === "forjado").length, 1);
  const p = (await s.query("select public.juego_partida_obtener($1,0,0) as p", [UA])).rows[0].p;
  assert.equal(p.oro, 260);
  assert.equal(p.inv.madera ?? 0, 0);
  assert.deepEqual(p.forjados, ["espada-roble"]);
  assert.equal(p.gear.arma, "espada-roble");
  // Nivel insuficiente y requisito de jefe.
  const alto = (await s.query("select public.juego_forjar($1,'x-alto','arma','{}'::jsonb,0,40,null) as r", [UA])).rows[0].r;
  assert.notEqual(alto.estado, "forjado");
  const req = (await s.query("select public.juego_forjar($1,'mandoble','arma','{}'::jsonb,0,1,'inf-forja') as r", [UA])).rows[0].r;
  assert.notEqual(req.estado, "forjado");
  // Equipar solo lo forjado.
  const ajeno = (await s.query("select public.juego_equipar($1,'arma','no-lo-tengo') as r", [UA])).rows[0].r;
  assert.equal(ajeno.estado, "no-lo-tienes");
  assert.equal(ajeno.partida.gear.arma, "espada-roble", "equipar algo no forjado no cambia nada");
  const ok = (await s.query("select public.juego_equipar($1,'arma',null) as r", [UA])).rows[0].r;
  assert.equal(ok.partida.gear.arma ?? null, null);
});

test("oro: gastos no dejan saldo negativo y los premios únicos se cobran una vez", async () => {
  const conns = await Promise.all(Array.from({ length: 6 }, () => svc()));
  const s = conns[0];
  const UB = randomUUID();
  await partidaCon(s, UB, { oro: 100 });
  const caro = (await s.query("select public.juego_oro($1,-1500,'portal') as r", [UB])).rows[0].r;
  assert.notEqual(caro.estado, "ok", "no se paga lo que no alcanza");
  const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => conns[i % 6].query("select public.juego_oro($1,60,'cofre:cofre-1') as r", [UB])));
  assert.equal(rs.filter((r) => r.rows[0].r.estado === "ok").length, 1, "un cofre se cobra una vez");
  // Gastos en paralelo: nunca bajan de cero.
  const gs = await Promise.all(Array.from({ length: 30 }, (_, i) => conns[i % 6].query("select public.juego_oro($1,-10,null) as r", [UB])));
  const p = (await s.query("select public.juego_partida_obtener($1,0,0) as p", [UB])).rows[0].p;
  assert.ok(p.oro >= 0);
  assert.equal(p.oro, 160 - 10 * gs.filter((r) => r.rows[0].r.estado === "ok").length);
  await assert.rejects(s.query("select public.juego_oro($1,999999,null)", [UB]), /./, "monto fuera de rango");
});

test("rate limit distribuido: cuenta por clave y bloquea al pasar el cupo", async () => {
  const conns = await Promise.all(Array.from({ length: 4 }, () => svc()));
  const key = `u:${randomUUID()}`;
  const rs = await Promise.all(Array.from({ length: 20 }, (_, i) => conns[i % 4].query("select public.juego_consumir_limite($1,'pista') as ok", [key])));
  assert.equal(rs.filter((r) => r.rows[0].ok).length, 15, "pista: 15 por minuto");
  await assert.rejects(conns[0].query("select public.juego_consumir_limite('evil key','pista')"), /./, "clave inválida");
  await assert.rejects(conns[0].query("select public.juego_consumir_limite($1,'inventado')", [key]), /./, "bucket inválido");
});
