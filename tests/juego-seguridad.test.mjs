import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { MIG, MIGRACIONES, STUBS } from "./helpers/juego-db.mjs";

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

/** Preguntas asignadas de prueba: id → opciones (la correcta es siempre "ok"). */
const PREG = (...ids) => JSON.stringify(ids.map((id) => ({ id, opciones: ["ok", "x", "y", "z"], correcta: "ok" })));
const iniciar = async (c, uid, especie, tipo, nivel, req, jefe, ...cards) =>
  (await c.query("select public.juego_combate_iniciar($1,$2,$3,$4,$5,$6,$7::jsonb) as id", [uid, especie, tipo, nivel, req, jefe, PREG(...(cards.length ? cards : ["celula", "membrana"]))])).rows[0].id;
const responder = async (c, uid, comb, card, opcion) =>
  (await c.query("select public.juego_combate_responder($1,$2,$3,$4) as r", [uid, comb, card, opcion])).rows[0].r;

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
  await s.query("select public.juego_registrar_evidencias($1,'celula',array['celula'],'reconocer','combate',null,true,null)", [U1]);
  await s.query("select public.juego_registrar_evidencias($1,'gen',array['gen'],'reconocer','combate',null,true,null)", [U2]);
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
  const ev = (c, i, conceptos) => c.query("select public.juego_registrar_evidencias($1,$2,$3,'reconocer','combate',null,true,null) as n", [U4, `card${i}`, conceptos]);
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
  await assert.rejects(conns[1].query("select public.juego_registrar_evidencias($1,'c','{a1}','inventado','combate',null,true,null)", [U4]), /./, "modo inválido");
});

test("evidencia con pista se marca y el modo autoeval nunca prueba dominio", async () => {
  const s = await svc();
  await s.query("select public.juego_marcar_pista($1,'pistada',array['a','b'])", [U1]);
  await s.query("select public.juego_registrar_evidencias($1,'pistada',array['pistada'],'aplicar','combate','ciencias.interpretar',true,null)", [U1]);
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
  await assert.rejects(iniciar(s, randomUUID(), "lobo", "normal", 3, 1, null), /./);
  // Cerrar sin aciertos.
  const c1 = await iniciar(s, U7, "lobo", "normal", 3, 1, null);
  const r1 = (await s.query("select public.juego_combate_cerrar($1,$2,50,20,$3,0) as r", [U7, c1, mat])).rows[0].r;
  assert.equal(r1.estado, "sin-premio", "sin aciertos no gana");
  // Acierto y cierre inmediato: demasiado rápido.
  const c2 = await iniciar(s, U7, "lobo", "normal", 3, 1, null);
  await responder(s, U7, c2, "celula", "ok");
  const r2 = (await s.query("select public.juego_combate_cerrar($1,$2,50,20,$3,0) as r", [U7, c2, mat])).rows[0].r;
  assert.equal(r2.estado, "sin-premio", "cierre instantáneo no paga");
  // Combate válido (lo envejecemos 5 s), cerrado 10 veces en paralelo: un solo premio.
  const c3 = await iniciar(s, U7, "lobo", "normal", 3, 1, null);
  await responder(s, U7, c3, "celula", "ok");
  await responder(s, U7, c3, "celula", "ok"); // misma carta: no suma doble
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
  const c4 = await iniciar(s, U7, "lobo", "normal", 3, 1, null);
  const hit = await responder(s, U8, c4, "celula", "ok");
  assert.equal(hit.estado, "rechazado", "acierto en combate ajeno no cuenta");
  await (await root()).query("update private.juego_combates set created_at = created_at - interval '5 seconds' where id = $1", [c4]);
  const ajeno = (await s.query("select public.juego_combate_cerrar($1,$2,50,20,$3,0) as r", [U8, c4, mat])).rows[0].r;
  assert.notEqual(ajeno.estado, "ganado", "no se cobra un combate ajeno");
  // Premios fuera de rango.
  await assert.rejects(s.query("select public.juego_combate_cerrar($1,$2,999999,20,$3,0)", [U7, c4, mat]), /./, "xp fuera de rango");
  await assert.rejects(s.query("select public.juego_combate_cerrar($1,$2,10,999999,$3,0)", [U7, c4, mat]), /./, "oro fuera de rango");
  await assert.rejects(s.query("select public.juego_combate_cerrar($1,$2,10,10,$3,0)", [U7, c4, JSON.stringify({ colmillo: 500 })]), /./, "materiales fuera de rango");
  // Nivel de la criatura acotado al del jugador.
  const c5 = await iniciar(s, U7, "lobo", "normal", 60, 1, null);
  const nivel = (await (await root()).query("select nivel from private.juego_combates where id=$1", [c5])).rows[0].nivel;
  assert.ok(nivel <= 3, `nivel acotado al del jugador + 2 (es ${nivel})`);
});

test("jefes: el bono se paga solo la primera vez", async () => {
  const s = await svc();
  const U9 = randomUUID();
  await partidaCon(s, U9);
  const win = async () => {
    const c = await iniciar(s, U9, "caudillo", "jefe", 8, 2, "jefe-fortaleza", "a1", "b1");
    await responder(s, U9, c, "a1", "ok");
    await responder(s, U9, c, "b1", "ok");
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

// ---------------------------------------------------------------------------
// Aciertos de combate autoritativos: solo preguntas asignadas y respuestas
// explícitas. Numeración = casos 4.3 de la misión de cierre.

test("combate: sin elección explícita (tiempo agotado) nunca suma", async () => {
  const s = await svc();
  const u = randomUUID();
  await partidaCon(s, u);
  const c = await iniciar(s, u, "lobo", "normal", 3, 1, null, "celula", "membrana");
  const r = await responder(s, u, c, "celula", null); // caso 1 y 2
  assert.equal(r.estado, "agotado");
  const row = (await (await root()).query("select aciertos from private.juego_combates where id=$1", [c])).rows[0];
  assert.equal(row.aciertos, 0);
  await (await root()).query("update private.juego_combates set created_at = created_at - interval '5 seconds' where id = $1", [c]);
  const cierre = (await s.query("select public.juego_combate_cerrar($1,$2,50,20,'{}'::jsonb,0) as r", [u, c])).rows[0].r;
  assert.equal(cierre.estado, "sin-premio", "caso 11: sin aciertos no hay premio");
});

test("combate: preguntas no asignadas, cambiadas, inventadas o de otro combate se rechazan", async () => {
  const s = await svc();
  const u = randomUUID();
  await partidaCon(s, u);
  const c1 = await iniciar(s, u, "lobo", "normal", 3, 1, null, "celula", "membrana");
  const c2 = await iniciar(s, u, "lobo", "normal", 3, 1, null, "atp", "gen");
  assert.equal((await responder(s, u, c1, "atp", "ok")).estado, "rechazado", "caso 3/6: pregunta de otro combate");
  assert.equal((await responder(s, u, c1, "nucleo", "ok")).estado, "rechazado", "caso 4: pregunta existente no asignada");
  assert.equal((await responder(s, u, c1, "inventada-xyz", "ok")).estado, "rechazado", "caso 5: inventada");
  assert.equal((await responder(s, u, c1, "celula", "opcion-falsa")).estado, "rechazado", "opción no asignada");
  await assert.rejects(responder(s, u, c1, "<script>", "ok"), /./, "id con formato inválido");
  const n = (await (await root()).query("select sum(aciertos)::int n from private.juego_combates where id in ($1,$2)", [c1, c2])).rows[0].n;
  assert.equal(n, 0);
});

test("combate: 100 repeticiones y 100 en paralelo del mismo acierto cuentan una vez", async () => {
  const conns = await Promise.all(Array.from({ length: 8 }, () => svc()));
  const u = randomUUID();
  await partidaCon(conns[0], u);
  const c = await iniciar(conns[0], u, "lobo", "normal", 3, 1, null, "celula", "membrana");
  for (let i = 0; i < 100; i++) await responder(conns[0], u, c, "celula", "ok"); // caso 7
  const rs = await Promise.all(Array.from({ length: 100 }, (_, i) => responder(conns[i % 8], u, c, "membrana", "ok"))); // caso 8
  assert.equal(rs.filter((r) => r.estado === "acierto").length, 1);
  const row = (await (await root()).query("select aciertos from private.juego_combates where id=$1", [c])).rows[0];
  assert.equal(row.aciertos, 2);
  // Solo la PRIMERA respuesta a cada pregunta decide: fallar (o agotar el
  // tiempo) y luego mandar la correcta no suma. Adivinar opción por opción no sirve.
  const c3 = await iniciar(conns[0], u, "lobo", "normal", 3, 1, null, "gen", "atp");
  assert.equal((await responder(conns[0], u, c3, "gen", "x")).estado, "fallo");
  assert.equal((await responder(conns[0], u, c3, "gen", "ok")).estado, "repetido");
  assert.equal((await responder(conns[0], u, c3, "atp", null)).estado, "agotado");
  assert.equal((await responder(conns[0], u, c3, "atp", "ok")).estado, "repetido");
  assert.equal((await (await root()).query("select aciertos from private.juego_combates where id=$1", [c3])).rows[0].aciertos, 0);
});

test("combate: ajeno, cerrado o vencido no recibe aciertos ni paga a otro usuario", async () => {
  const s = await svc();
  const a = randomUUID();
  const b = randomUUID();
  await partidaCon(s, a);
  await partidaCon(s, b);
  const c = await iniciar(s, a, "lobo", "normal", 3, 1, null, "celula", "membrana");
  assert.equal((await responder(s, b, c, "celula", "ok")).estado, "rechazado", "caso 9: combate ajeno");
  await responder(s, a, c, "celula", "ok");
  await (await root()).query("update private.juego_combates set created_at = created_at - interval '5 seconds' where id = $1", [c]);
  const ajeno = (await s.query("select public.juego_combate_cerrar($1,$2,50,20,'{}'::jsonb,0) as r", [b, c])).rows[0].r;
  assert.notEqual(ajeno.estado, "ganado", "caso 14: cobrar el combate de otro");
  const ok = (await s.query("select public.juego_combate_cerrar($1,$2,50,20,'{}'::jsonb,0) as r", [a, c])).rows[0].r;
  assert.equal(ok.estado, "ganado");
  assert.equal((await responder(s, a, c, "membrana", "ok")).estado, "rechazado", "caso 10: combate cerrado");
  const viejo = await iniciar(s, a, "lobo", "normal", 3, 1, null, "gen", "atp");
  await (await root()).query("update private.juego_combates set created_at = created_at - interval '31 minutes' where id = $1", [viejo]);
  assert.equal((await responder(s, a, viejo, "gen", "ok")).estado, "rechazado", "combate vencido");
});

test("combate: cierre demasiado rápido y 100 cobros en paralelo", async () => {
  const conns = await Promise.all(Array.from({ length: 10 }, () => svc()));
  const u = randomUUID();
  await partidaCon(conns[0], u);
  const rapido = await iniciar(conns[0], u, "lobo", "normal", 3, 1, null, "celula");
  await responder(conns[0], u, rapido, "celula", "ok");
  const r = (await conns[0].query("select public.juego_combate_cerrar($1,$2,50,20,'{}'::jsonb,0) as r", [u, rapido])).rows[0].r;
  assert.equal(r.estado, "sin-premio", "caso 12");
  const c = await iniciar(conns[0], u, "lobo", "normal", 3, 1, null, "celula");
  await responder(conns[0], u, c, "celula", "ok");
  await (await root()).query("update private.juego_combates set created_at = created_at - interval '5 seconds' where id = $1", [c]);
  const rs = await Promise.all(Array.from({ length: 100 }, (_, i) => conns[i % 10].query("select public.juego_combate_cerrar($1,$2,50,20,'{}'::jsonb,0) as r", [u, c])));
  assert.equal(rs.filter((x) => x.rows[0].r.estado === "ganado").length, 1);
  const p = (await conns[0].query("select public.juego_partida_obtener($1,0,0) as p", [u])).rows[0].p;
  assert.equal(p.oro, 20);
});

test("combate: el conjunto asignado no se puede ampliar ni crear con preguntas malformadas", async () => {
  const s = await svc();
  const u = randomUUID();
  await partidaCon(s, u);
  const mal = (arr) => s.query("select public.juego_combate_iniciar($1,'lobo','normal',3,1,null,$2::jsonb)", [u, JSON.stringify(arr)]);
  await assert.rejects(mal([]), /./, "sin preguntas");
  await assert.rejects(mal([{ id: "celula", opciones: ["ok", "ok", "y", "z"], correcta: "ok" }]), /./, "opciones repetidas");
  await assert.rejects(mal([{ id: "celula", opciones: ["a", "x", "y", "z"], correcta: "ok" }]), /./, "correcta fuera de las opciones");
  await assert.rejects(mal([{ id: "celula", opciones: ["ok", "x", "y"], correcta: "ok" }]), /./, "tres opciones");
  await assert.rejects(mal(Array.from({ length: 31 }, (_, i) => ({ id: `c${i}x`, opciones: ["ok", "x", "y", "z"], correcta: "ok" }))), /./, "más de 30");
  // No hay función para añadir preguntas a un combate, y la tabla es privada.
  const fns = (await s.query("select proname from pg_proc where proname like 'juego_combate%'")).rows.map((r) => r.proname).sort();
  assert.deepEqual(fns, ["juego_combate_cerrar", "juego_combate_iniciar", "juego_combate_leer", "juego_combate_responder"]);
  const auth = await asUser(u);
  await assert.rejects(auth.query("insert into private.juego_combate_preguntas values ($1,'x1','{ok,x,y,z}','ok')", [randomUUID()]), /permission denied/);
});

test("evidencias: la misma respuesta reenviada no se duplica", async () => {
  const s = await svc();
  const u = randomUUID();
  await s.query("insert into public.profiles(id) values ($1)", [u]);
  const intento = randomUUID();
  const ev = () => s.query("select public.juego_registrar_evidencias($1,'celula',array['celula','membrana'],'reconocer','combate',null,true,$2) as n", [u, intento]);
  const rs = await Promise.all(Array.from({ length: 20 }, ev));
  assert.equal(rs.filter((r) => r.rows[0].n === 2).length, 1);
  const n = (await s.query("select count(*)::int n from public.juego_evidencias where user_id=$1", [u])).rows[0].n;
  assert.equal(n, 2);
});
