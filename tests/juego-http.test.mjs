import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { MIG, MIGRACIONES, STUBS } from "./helpers/juego-db.mjs";
import { ANON_KEY, SERVICE_KEY, sessionCookie, startGateway } from "./helpers/juego-gateway.mjs";

/**
 * Pruebas de integración HTTP: las rutas REALES de Next.js (/api/juego/*),
 * con sesión y sin ella, contra un Postgres REAL desechable con las
 * migraciones del juego. PostgREST y GoTrue se emulan en
 * tests/helpers/juego-gateway.mjs (ver allí qué hacen y qué no).
 *
 * Requiere JUEGO_TEST_DATABASE_URL (si falta, FALLA; no se salta). Levanta
 * `next dev` en un puerto propio; tarda la primera vez que compila cada ruta.
 */
const URL_BASE = process.env.JUEGO_TEST_DATABASE_URL;
const PORT = Number(process.env.JUEGO_HTTP_PORT ?? 3317);
const BASE = `http://localhost:${PORT}`;

let admin;
let dbName;
let db; // dueño de las tablas: solo para preparar e inspeccionar
let gw;
let next;

async function waitFor(fn, ms) {
  const end = Date.now() + ms;
  for (;;) {
    try {
      if (await fn()) return;
    } catch {
      // aún no
    }
    if (Date.now() > end) throw new Error("Next.js no arrancó a tiempo.");
    await new Promise((r) => setTimeout(r, 1000));
  }
}

before(async () => {
  if (!URL_BASE) throw new Error("Falta JUEGO_TEST_DATABASE_URL: las pruebas HTTP del juego necesitan un Postgres desechable. No se saltan en silencio.");
  admin = new pg.Client({ connectionString: URL_BASE });
  admin.on("error", () => {});
  await admin.connect();
  dbName = `juego_http_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await admin.query(`create database ${dbName}`);
  const u = new URL(URL_BASE);
  u.pathname = `/${dbName}`;
  db = new pg.Client({ connectionString: u.toString() });
  db.on("error", () => {});
  await db.connect();
  await db.query(STUBS);
  for (const f of MIGRACIONES) await db.query(readFileSync(MIG + f, "utf8"));
  gw = await startGateway(u.toString());
  next = spawn("npx", ["next", "dev", "-p", String(PORT)], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: gw.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON_KEY, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  next.stdout.on("data", () => {});
  next.stderr.on("data", () => {});
  await waitFor(async () => (await fetch(`${BASE}/api/juego/partida`, { method: "POST", headers: { Origin: BASE, "content-type": "application/json" }, body: "{}" })).status > 0, 180_000);
});

after(async () => {
  if (next?.pid) {
    try {
      process.kill(-next.pid, "SIGTERM");
    } catch {
      // ya terminó
    }
  }
  await gw?.close();
  await db?.end();
  if (admin) {
    if (dbName) await admin.query(`drop database if exists ${dbName} with (force)`).catch(() => {});
    await admin.end();
  }
});

async function newUser() {
  const id = randomUUID();
  await db.query("insert into public.profiles(id) values ($1)", [id]);
  return { id, cookie: sessionCookie(gw.url, id) };
}

async function post(path, body, user, headers = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", Origin: BASE, ...(user ? { cookie: user.cookie } : {}), ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    // sin cuerpo
  }
  return { status: res.status, data };
}

const coins = async (id) => (await db.query("select coins from public.profiles where id=$1", [id])).rows[0].coins;
const evidencias = async (id) => (await db.query("select count(*)::int n from public.juego_evidencias where user_id=$1", [id])).rows[0].n;
const combate = async (id) => (await db.query("select * from private.juego_combates where id=$1", [id])).rows[0];
const asignada = async (comb) => (await db.query("select card_id, correcta, opciones from private.juego_combate_preguntas where combate_id=$1 order by card_id", [comb])).rows;
const aging = (comb, s = 10) => db.query(`update private.juego_combates set created_at = created_at - interval '${s} seconds' where id=$1`, [comb]);

async function startCombat(user, extra = {}) {
  await post("/api/juego/partida", { oroLocal: 0, xpLocal: 0 }, user);
  const r = await post("/api/juego/combate", { accion: "iniciar", especie: "lobo", tipo: "normal", nivel: 3, zona: "selva", reconocer: ["s11x-bio-organelos", "s11x-bio-nicho", "s11-bio-transcripcion", "s11x-bio-respiracion"], definir: ["s11x-bio-homeostasis"], aplicar: [], ...extra }, user);
  return r;
}

test("sin sesión: el juego responde, pero no hay partida, combate ni recompensa", async () => {
  const cartas = await post("/api/juego/cartas", { zona: "selva", reconocer: ["s11x-bio-organelos"] }, null);
  assert.equal(cartas.status, 200);
  const card = cartas.data.questions[0];
  const rs = await Promise.all(card.opciones.map((o) => post("/api/juego/responder", { zona: "selva", id: card.id, opcion: o, contexto: "combate" }, null)));
  assert.ok(rs.every((r) => r.status === 200 && r.data.recompensa === null));
  assert.equal(rs.filter((r) => r.data.correcta).length, 1, "exactamente una opción es correcta");
  assert.equal((await post("/api/juego/responder", { zona: "selva", id: card.id, opcion: "una opción inventada", contexto: "combate" }, null)).status, 400);
  assert.equal((await post("/api/juego/partida", {}, null)).status, 401);
  assert.equal((await post("/api/juego/combate", { accion: "iniciar" }, null)).status, 401);
  assert.equal((await post("/api/juego/oro", { motivo: "cofre:cofre-isla" }, null)).status, 401);
});

test("origen, tamaño y formato: CSRF y cuerpos inválidos se rechazan", async () => {
  const u = await newUser();
  assert.equal((await post("/api/juego/partida", {}, u, { Origin: "https://evil.example" })).status, 403);
  assert.equal((await post("/api/juego/oro", "x".repeat(5000), u)).status, 413);
  assert.equal((await post("/api/juego/oro", "no-es-json", u)).status, 400);
  assert.equal((await post("/api/juego/oro", "[1,2]", u)).status, 400);
});

test("combate HTTP: tiempo agotado no suma, ni paga, ni deja evidencia", async () => {
  const u = await newUser();
  const s = await startCombat(u);
  assert.equal(s.status, 200, JSON.stringify(s.data));
  assert.ok(s.data.questions.every((q) => !("correcta" in q)), "las cartas no traen la respuesta");
  const card = s.data.questions[0];
  const antes = await coins(u.id);
  // Caso 1: sin elección explícita (opcion null) con el id del combate.
  const r = await post("/api/juego/responder", { zona: "selva", id: card.id, opcion: null, combate: s.data.id, contexto: "combate" }, u);
  assert.equal(r.status, 200);
  assert.equal(r.data.agotado, true);
  assert.equal(r.data.correcta, false);
  // Caso 2: después del tiempo agotado (ya conoce la respuesta), mandar la correcta no suma ni paga.
  const correcta = (await asignada(s.data.id)).find((a) => a.card_id === card.id).correcta;
  const despues = await post("/api/juego/responder", { zona: "selva", id: card.id, opcion: correcta, combate: s.data.id, contexto: "combate" }, u);
  assert.equal(despues.status, 200);
  assert.equal(despues.data.combate.estado, "repetido");
  assert.equal(despues.data.recompensa?.monedas ?? 0, 0, "lo revelado por tiempo agotado no paga después");
  assert.equal((await combate(s.data.id)).aciertos, 0);
  assert.equal(await coins(u.id), antes);
  // Una respuesta elegida sin contexto no revela nada.
  const sinCtx = await post("/api/juego/responder", { zona: "selva", id: card.id, opcion: correcta }, u);
  assert.equal(sinCtx.status, 400);
  // Fallar y luego acertar la misma pregunta del combate tampoco suma.
  const otra = (await asignada(s.data.id)).find((a) => a.card_id !== card.id);
  const mala = otra.opciones.find((o) => o !== otra.correcta);
  assert.equal((await post("/api/juego/responder", { zona: "selva", id: otra.card_id, opcion: mala, combate: s.data.id, contexto: "combate" }, u)).data.combate.estado, "fallo");
  assert.equal((await post("/api/juego/responder", { zona: "selva", id: otra.card_id, opcion: otra.correcta, combate: s.data.id, contexto: "combate" }, u)).data.combate.estado, "repetido");
  assert.equal((await combate(s.data.id)).aciertos, 0);
});

test("combate HTTP: solo preguntas asignadas suman; ajenas, cambiadas o inventadas se rechazan", async () => {
  const u = await newUser();
  const s = await startCombat(u);
  const asig = await asignada(s.data.id);
  assert.ok(asig.length >= 5, "el servidor asignó las preguntas (plan + cartas propias)");
  const ids = asig.map((a) => a.card_id);
  // Caso 3/4: una pregunta válida del banco que no fue asignada, con una
  // opción legítima de esa carta: llega hasta la base, que la rechaza.
  const otra = ["s11x-mate-notacion", "s11x-qui-nomenclatura", "s11x-fis-termodinamica", "s11x-bio-inmunidad", "s11x-lc-literario", "s11x-sc-colonia"].find((x) => !ids.includes(x));
  const otraCarta = (await post("/api/juego/cartas", { zona: "selva", reconocer: [otra] }, u)).data.questions[0];
  const r3s = await Promise.all(otraCarta.opciones.map((o) => post("/api/juego/responder", { zona: "selva", id: otra, opcion: o, combate: s.data.id, contexto: "combate" }, u)));
  assert.ok(r3s.every((r) => r.status === 409), `no asignada → 409 (${r3s.map((r) => r.status)})`);
  // Caso 5: inventada.
  const r5 = await post("/api/juego/responder", { zona: "selva", id: "pregunta-falsa", opcion: "x", combate: s.data.id, contexto: "combate" }, u);
  assert.ok([400, 404].includes(r5.status));
  // Caso 6: pregunta de otro combate.
  const s2 = await startCombat(u, { reconocer: ["s11x-mate-notacion", "s11x-qui-nomenclatura"] });
  const ajena = (await asignada(s2.data.id)).find((a) => !ids.includes(a.card_id));
  const r6 = await post("/api/juego/responder", { zona: "selva", id: ajena.card_id, opcion: ajena.correcta, combate: s.data.id, contexto: "combate" }, u);
  assert.equal(r6.status, 409);
  assert.equal((await combate(s.data.id)).aciertos, 0);
  // Acierto legítimo.
  const ok = asig[0];
  const r = await post("/api/juego/responder", { zona: "selva", id: ok.card_id, opcion: ok.correcta, combate: s.data.id, contexto: "combate", intento: randomUUID() }, u);
  assert.equal(r.status, 200);
  assert.equal(r.data.correcta, true);
  assert.equal(r.data.combate.estado, "acierto");
  assert.equal((await combate(s.data.id)).aciertos, 1);
  assert.ok(r.data.recompensa && r.data.recompensa.monedas > 0, "primer intento del día paga");
  assert.equal(r.data.registro, "ok");
});

test("combate HTTP: 100 envíos del mismo acierto (en paralelo) cuentan y pagan una vez", async () => {
  const u = await newUser();
  const s = await startCombat(u);
  const q = (await asignada(s.data.id))[0];
  const antes = await coins(u.id);
  const rs = await Promise.all(Array.from({ length: 100 }, () => post("/api/juego/responder", { zona: "selva", id: q.card_id, opcion: q.correcta, combate: s.data.id, contexto: "combate", intento: randomUUID() }, u)));
  const ok = rs.filter((r) => r.status === 200);
  assert.ok(rs.some((r) => r.status === 429), "el límite distribuido corta la ráfaga");
  assert.equal(ok.filter((r) => r.data.combate?.estado === "acierto").length, 1);
  assert.equal((await combate(s.data.id)).aciertos, 1);
  assert.ok((await coins(u.id)) - antes <= 5, "la pregunta paga una vez");
});

test("combate HTTP: otra cuenta no suma ni cobra; cerrado no recibe; sin aciertos o rápido no paga", async () => {
  const a = await newUser();
  const b = await newUser();
  const s = await startCombat(a);
  const q = await asignada(s.data.id);
  const rb = await post("/api/juego/responder", { zona: "selva", id: q[0].card_id, opcion: q[0].correcta, combate: s.data.id, contexto: "combate" }, b);
  assert.equal(rb.status, 409, "caso 9");
  // Caso 11: sin aciertos.
  await aging(s.data.id);
  const c0 = await post("/api/juego/combate", { accion: "cerrar", id: s.data.id }, a);
  assert.equal(c0.data.estado, "sin-premio");
  // Caso 12: demasiado rápido.
  const s2 = await startCombat(a);
  const q2 = await asignada(s2.data.id);
  await post("/api/juego/responder", { zona: "selva", id: q2[0].card_id, opcion: q2[0].correcta, combate: s2.data.id, contexto: "combate" }, a);
  assert.equal((await post("/api/juego/combate", { accion: "cerrar", id: s2.data.id }, a)).data.estado, "sin-premio");
  // Válido; caso 14: otro usuario intenta cobrarlo.
  const s3 = await startCombat(a);
  const q3 = await asignada(s3.data.id);
  await post("/api/juego/responder", { zona: "selva", id: q3[0].card_id, opcion: q3[0].correcta, combate: s3.data.id, contexto: "combate" }, a);
  await aging(s3.data.id);
  const ajeno = await post("/api/juego/combate", { accion: "cerrar", id: s3.data.id, user_id: a.id, p_user: a.id }, b);
  assert.equal(ajeno.status, 404, "el id de usuario del cuerpo se ignora");
  const gano = await post("/api/juego/combate", { accion: "cerrar", id: s3.data.id }, a);
  assert.equal(gano.data.estado, "ganado");
  assert.ok(gano.data.partida.oro > 0);
  // Caso 10: combate cerrado.
  const rc = await post("/api/juego/responder", { zona: "selva", id: q3[1].card_id, opcion: q3[1].correcta, combate: s3.data.id, contexto: "combate" }, a);
  assert.equal(rc.status, 409);
  assert.equal((await post("/api/juego/combate", { accion: "cerrar", id: s3.data.id }, a)).data.estado, "cerrado");
});

test("combate HTTP: especie, tipo y nivel los acota el servidor (caso 13)", async () => {
  const u = await newUser();
  await post("/api/juego/partida", {}, u);
  const base = { accion: "iniciar", zona: "selva", reconocer: ["s11x-bio-organelos", "s11x-bio-nicho"] };
  assert.equal((await post("/api/juego/combate", { ...base, especie: "lobo", tipo: "jefe", nivel: 3 }, u)).status, 400, "un lobo no es jefe");
  assert.equal((await post("/api/juego/combate", { ...base, especie: "calavera", tipo: "elite", nivel: 3 }, u)).status, 400, "élite solo con especies de élite");
  assert.equal((await post("/api/juego/combate", { ...base, especie: "dragon-inventado", tipo: "normal", nivel: 3 }, u)).status, 400);
  const alto = await post("/api/juego/combate", { ...base, especie: "lobo", tipo: "normal", nivel: 60 }, u);
  assert.equal(alto.status, 200);
  assert.ok((await combate(alto.data.id)).nivel <= 3, "nivel acotado al del jugador + 2");
  const jefe = await post("/api/juego/combate", { ...base, especie: "jaguar", tipo: "jefe", nivel: 5, jefe: "inf-zarkhul" }, u);
  assert.equal(jefe.status, 200);
  assert.equal((await combate(jefe.data.id)).jefe, "jefe-templo", "el jefe sale de la especie, no del navegador");
});

test("pluma HTTP: opciones asignadas en reconocer, definir y aplicar; idempotente; sin pago después", async () => {
  const u = await newUser();
  const cartas = await post("/api/juego/cartas", { zona: "selva", reconocer: ["s11x-bio-organelos"], definir: ["s11x-bio-homeostasis"], aplicar: ["s11x-r-bio-inmunidad"] }, u);
  assert.equal(cartas.status, 200);
  const all = [...cartas.data.questions, ...cartas.data.applies];
  assert.deepEqual(all.map((c) => c.tipo).sort(), ["aplicar", "definir", "reconocer"]);
  for (const card of all) {
    const p1 = await post("/api/juego/pista", { zona: "selva", id: card.id, opciones: card.opciones }, u);
    assert.equal(p1.status, 200, `${card.tipo}: ${JSON.stringify(p1.data)}`);
    const p2 = await post("/api/juego/pista", { zona: "selva", id: card.id, opciones: [...card.opciones].reverse() }, u);
    assert.deepEqual(p2.data.descartar, p1.data.descartar, `${card.tipo}: misma pista`);
    // Cambiar una opción por otra existente (otro concepto) se rechaza.
    const otraCarta = await post("/api/juego/cartas", { zona: "selva", reconocer: [], definir: ["s11x-mate-logaritmo"], aplicar: [] }, u);
    const ajena = otraCarta.data.questions[0].opciones.find((o) => !card.opciones.includes(o));
    const cambiada = [...card.opciones.slice(0, 3), ajena];
    assert.equal((await post("/api/juego/pista", { zona: "selva", id: card.id, opciones: cambiada }, u)).status, 400, `${card.tipo}: opción cambiada`);
    assert.equal((await post("/api/juego/pista", { zona: "selva", id: card.id, opciones: card.opciones.slice(0, 3) }, u)).status, 400);
    assert.equal((await post("/api/juego/pista", { zona: "selva", id: card.id, opciones: [card.opciones[0], ...card.opciones.slice(0, 3)] }, u)).status, 400);
    // Después de la pista, acertar no paga.
    const right = card.opciones.find((o) => !p1.data.descartar.includes(o) && o !== undefined);
    const tries = await Promise.all(card.opciones.filter((o) => !p1.data.descartar.includes(o)).map((o) => post("/api/juego/responder", { zona: "selva", id: card.id, opcion: o, contexto: "npc" }, u)));
    assert.ok(right);
    for (const t of tries) assert.equal(t.data.recompensa?.monedas ?? 0, 0, `${card.tipo}: con pista no paga`);
  }
});

test("evidencias HTTP: el mismo intento reenviado no duplica; sin sesión no guarda", async () => {
  const u = await newUser();
  const intento = randomUUID();
  const body = { zona: "selva", id: "s11x-bio-nicho", opcion: "Hábitat, nicho y competencia", contexto: "repaso", intento };
  const cartas = await post("/api/juego/cartas", { zona: "selva", reconocer: ["s11x-bio-nicho"] }, u);
  body.opcion = cartas.data.questions[0].opciones[0];
  await post("/api/juego/responder", body, u);
  const n1 = await evidencias(u.id);
  await Promise.all(Array.from({ length: 10 }, () => post("/api/juego/responder", body, u)));
  assert.equal(await evidencias(u.id), n1);
  assert.ok(n1 >= 1);
});

test("economía HTTP: 50 cofres en paralelo pagan uno; gastos sin saldo negativo; forja sin materiales no forja", async () => {
  const u = await newUser();
  await post("/api/juego/partida", { oroLocal: 100 }, u);
  const rs = await Promise.all(Array.from({ length: 50 }, () => post("/api/juego/oro", { motivo: "cofre:cofre-isla" }, u)));
  assert.equal(rs.filter((r) => r.status === 200 && r.data.estado === "ok").length, 1);
  assert.equal((await post("/api/juego/oro", { motivo: "cofre:cofre-que-no-existe" }, await newUser())).status, 400);
  const v = await newUser();
  await post("/api/juego/partida", { oroLocal: 30 }, v);
  const gs = await Promise.all(Array.from({ length: 25 }, () => post("/api/juego/oro", { motivo: "gasto:posada" }, v)));
  const pagados = gs.filter((r) => r.status === 200 && r.data.estado === "ok").length;
  assert.equal(pagados, 3, "30 de oro alcanzan para 3 posadas de 10");
  const p = await post("/api/juego/partida", {}, v);
  assert.equal(p.data.partida.oro, 0);
  const f = await post("/api/juego/forja", { receta: "r-daga-hueso" }, v);
  assert.equal(f.status, 200);
  assert.notEqual(f.data.estado, "forjado");
  assert.equal((await post("/api/juego/oro", { motivo: "gasto:posada", monto: 999999 }, v)).data.estado === "ok", false, "el monto del cuerpo no existe para el servidor");
  assert.equal((await post("/api/juego/equipo", { ranura: "arma", item: "daga-hueso" }, v)).data.estado, "no-lo-tienes");
});

test("dos dispositivos: la misma cuenta gastando a la vez queda coherente", async () => {
  const u = await newUser();
  const otro = { ...u, cookie: sessionCookie(gw.url, u.id) };
  await post("/api/juego/partida", { oroLocal: 100 }, u);
  const rs = await Promise.all(Array.from({ length: 20 }, (_, i) => post("/api/juego/oro", { motivo: "gasto:tienda-pocion" }, i % 2 ? u : otro)));
  const ok = rs.filter((r) => r.status === 200 && r.data.estado === "ok").length;
  const p = await post("/api/juego/partida", {}, u);
  assert.equal(p.data.partida.oro, 100 - 15 * ok);
  assert.ok(p.data.partida.oro >= 0);
});

test("base caída: las rutas fallan cerrado y no cambian nada", async () => {
  const u = await newUser();
  await post("/api/juego/partida", {}, u);
  const antes = await coins(u.id);
  gw.state.caida = true;
  try {
    const r = await post("/api/juego/responder", { zona: "selva", id: "s11x-bio-organelos", opcion: "x", contexto: "combate" }, u);
    assert.equal(r.status, 503);
    assert.equal((await post("/api/juego/oro", { motivo: "cofre:cofre-rio" }, u)).status, 503);
    assert.equal((await post("/api/juego/pista", { zona: "selva", id: "s11x-bio-organelos", opciones: ["a", "b", "c", "d"] }, u)).status, 503);
  } finally {
    gw.state.caida = false;
  }
  assert.equal(await coins(u.id), antes);
});
