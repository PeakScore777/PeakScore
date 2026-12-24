import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { MIG, MIGRACIONES, STUBS } from "./helpers/juego-db.mjs";

/**
 * El Dorado online contra Postgres real: clanes y permisos, honor verificable
 * e idempotente, mejoras sin carreras, exploración, guerras de 12 h cerradas
 * por el servidor, PvP 1v1–5v5 con jugadores reales en cola, reconexión,
 * abandono, cupos del mundo compartido y canales privados de Realtime.
 */
const URL_BASE = process.env.JUEGO_TEST_DATABASE_URL;
const NUEVA = new URL("../supabase/migration-archive-2026-12-21/20261221185946_el_dorado_clanes_guerras_pvp.sql", import.meta.url).pathname;
// Esquema mínimo de Realtime (en Supabase ya existe): topic() y la tabla de mensajes con RLS.
const REALTIME = `
create schema realtime;
grant usage on schema realtime to authenticated, anon;
create table realtime.messages (id bigserial primary key, topic text not null, extension text not null, payload jsonb);
alter table realtime.messages enable row level security;
grant select, insert on realtime.messages to authenticated;
grant usage on sequence realtime.messages_id_seq to authenticated;
create function realtime.topic() returns text language sql stable as $f$ select current_setting('realtime.topic', true) $f$;
grant execute on function realtime.topic() to authenticated;
`;

let admin;
let dbName;
let dbUrl;
let root;
const clients = [];
async function connect(role, uid) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  clients.push(c);
  if (role) await c.query(`set role ${role}`);
  if (uid) await c.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  return c;
}

before(async () => {
  if (!URL_BASE) throw new Error("Falta JUEGO_TEST_DATABASE_URL (Postgres desechable). No se salta en silencio.");
  admin = new pg.Client({ connectionString: URL_BASE });
  await admin.connect();
  dbName = `eldo_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await admin.query(`create database ${dbName}`);
  const u = new URL(URL_BASE);
  u.pathname = `/${dbName}`;
  dbUrl = u.toString();
  root = await connect();
  await root.query(STUBS);
  await root.query(REALTIME);
  for (const f of MIGRACIONES) await root.query(readFileSync(MIG + f, "utf8"));
  await root.query(readFileSync(NUEVA, "utf8"));
  // Repetible: aplicarla dos veces no rompe nada.
  await root.query(readFileSync(NUEVA, "utf8"));
});

after(async () => {
  for (const c of clients) await c.end().catch(() => {});
  if (admin) {
    if (dbName) await admin.query(`drop database if exists ${dbName} with (force)`).catch(() => {});
    await admin.end();
  }
});

// El servidor (service_role) es quien llama a todas las funciones, con el usuario de la sesión.
let srv;
const sql = async (q, args = []) => {
  srv ??= await connect("service_role");
  return (await srv.query(q, args)).rows;
};
const one = async (q, args) => (await sql(q, args))[0];
async function player(nombre = "Aventurero", coins = 1000) {
  const id = randomUUID();
  await root.query("insert into public.profiles(id, full_name) values ($1,$2)", [id, nombre]);
  await root.query("update public.profiles set coins = $2 where id = $1", [id, coins]);
  return id;
}
async function clan(lider, nombre, etiqueta, region = "pradera") {
  return (await one("select public.el_clan_crear($1,$2,$3,'sol','franjas','#c8a040','Clan de prueba',$4,100,100) as id", [lider, nombre, etiqueta, region])).id;
}
async function join(clanId, lider, user) {
  const s = (await one("select public.el_clan_solicitar($1,$2,'invitacion',$3) as id", [lider, clanId, user])).id;
  await sql("select public.el_clan_resolver($1,$2,true)", [user, s]);
}
const ask = async (user, ctx, ref, id, dif = 2) =>
  (await one("select public.el_asignar_pregunta($1,$2,$3,$4,array['A','B','C','D'],'B','Matemáticas',$5) as id", [user, ctx, ref, id, dif])).id;
const answer = async (user, asig, op) => (await one("select public.el_responder($1,$2,$3) as r", [user, asig, op])).r;

test("clanes: crear, nombre y etiqueta únicos, un solo clan por jugador", async () => {
  const a = await player();
  const pobre = await player("Pobre", 249);
  await assert.rejects(clan(pobre, "Sin monedas", "NOP"), (e) => e.code === "P0007");
  assert.equal((await root.query("select coins from public.profiles where id=$1", [pobre])).rows[0].coins, 249);
  const id = await clan(a, "Hijos del Sol", "SOL");
  assert.ok(id);
  assert.equal((await root.query("select coins from public.profiles where id=$1", [a])).rows[0].coins, 750);
  const b = await player();
  await assert.rejects(clan(b, "hijos del sol", "OTRO"), (e) => e.code === "23505");
  await assert.rejects(clan(b, "Otro nombre", "SOL"), (e) => e.code === "23505");
  await assert.rejects(clan(a, "Segundo clan", "DOS"), (e) => e.code === "P0001");
  await assert.rejects(clan(b, "<script>", "XSS"), (e) => e.code === "23514");
  const est = await one("select count(*)::int n from public.el_clan_estructuras where clan_id = $1", [id]);
  assert.equal(est.n, 12);
});

test("roles y permisos: invitar, solicitar, expulsar, transferir; nunca dos líderes ni miembros huérfanos", async () => {
  const lider = await player("Líder");
  const id = await clan(lider, "Guardianes", "GRD");
  const m1 = await player("Miembro");
  const m2 = await player("Aspirante");
  await join(id, lider, m1);
  // Un miembro común no invita.
  await assert.rejects(sql("select public.el_clan_solicitar($1,$2,'invitacion',$3)", [m1, id, m2]), (e) => e.code === "42501");
  // Solicitud de ingreso: la acepta un oficial o más, no el propio aspirante.
  const sol = (await one("select public.el_clan_solicitar($1,$2,'solicitud',null) as id", [m2, id])).id;
  await assert.rejects(sql("select public.el_clan_resolver($1,$2,true)", [m2, sol]), (e) => e.code === "42501");
  await sql("select public.el_clan_gestionar($1,'rol',$2,'oficial')", [lider, m1]);
  await sql("select public.el_clan_resolver($1,$2,true)", [m1, sol]);
  // Un oficial no expulsa (solo líder/colíder) y nadie expulsa a un rango igual o mayor.
  await assert.rejects(sql("select public.el_clan_gestionar($1,'expulsar',$2,null)", [m1, m2]), (e) => e.code === "42501");
  await sql("select public.el_clan_gestionar($1,'rol',$2,'colider')", [lider, m1]);
  await assert.rejects(sql("select public.el_clan_gestionar($1,'expulsar',$2,null)", [m1, lider]), (e) => e.code === "42501");
  await assert.rejects(sql("select public.el_clan_gestionar($1,'rol',$2,'colider')", [m1, m2]), (e) => e.code === "42501", "un colíder no nombra colíderes");
  // El líder no puede irse sin transferir.
  await assert.rejects(sql("select public.el_clan_gestionar($1,'abandonar',null,null)", [lider]), (e) => e.code === "P0001");
  await sql("select public.el_clan_gestionar($1,'transferir',$2,null)", [lider, m1]);
  const lideres = await one("select count(*)::int n from public.el_clan_miembros where clan_id=$1 and rol='lider'", [id]);
  assert.equal(lideres.n, 1);
  assert.equal((await one("select lider from public.el_clanes where id=$1", [id])).lider, m1);
  await sql("select public.el_clan_gestionar($1,'expulsar',$2,null)", [m1, m2]);
  await sql("select public.el_clan_gestionar($1,'abandonar',null,null)", [lider]);
  assert.equal((await one("select count(*)::int n from public.el_clan_miembros where clan_id=$1", [id])).n, 1);
  // Un jugador que ya está en un clan no puede aceptar otra invitación.
  const otro = await player();
  const id2 = await clan(otro, "Rivales", "RIV");
  const inv = (await one("select public.el_clan_solicitar($1,$2,'invitacion',$3) as id", [otro, id2, m1]).catch(() => ({ id: null }))).id;
  assert.equal(inv, null, "no se invita a quien ya tiene clan");
});

test("honor: solo por respuestas verificadas, una vez por asignación y por pregunta, con tope diario", async () => {
  const a = await player();
  const id = await clan(a, "Sabios", "SAB");
  const q1 = await ask(a, "honor", null, "mat-001", 2);
  // Con una pendiente no se pide otra (no se acumulan).
  await assert.rejects(ask(a, "honor", null, "mat-002"), (e) => e.code === "P0005");
  await assert.rejects(answer(a, q1, "Z"), (e) => e.code === "22023");
  const r1 = await answer(a, q1, "B");
  assert.equal(r1.estado, "acierto");
  assert.equal(r1.honor, 7);
  assert.equal((await answer(a, q1, "B")).estado, "repetida");
  // La misma pregunta no vuelve a pagar.
  await assert.rejects(ask(a, "honor", null, "mat-001"), (e) => e.code === "23505");
  // Fallar no da honor.
  const q2 = await ask(a, "honor", null, "mat-002");
  assert.equal((await answer(a, q2, "A")).honor, 0);
  // Vencida: no paga aunque sea correcta.
  const q3 = await ask(a, "honor", null, "mat-003");
  await root.query("update private.el_preguntas set expira_at = now() - interval '1 second' where id = $1", [q3]);
  assert.equal((await answer(a, q3, "B")).estado, "vencida");
  const c = await one("select honor_total, honor_disponible from public.el_clanes where id=$1", [id]);
  assert.deepEqual(c, { honor_total: "7", honor_disponible: "7" });
  // Tope diario: con 158 de honor de hoy, la siguiente (11) solo da 2.
  await root.query("insert into private.el_honor (clan_id, user_id, delta, fuente, ref) values ($1,$2,151,'pregunta','prueba-tope')", [id, a]);
  const q4 = await ask(a, "honor", null, "mat-004", 3);
  assert.equal((await answer(a, q4, "B")).honor, 2);
  const q5 = await ask(a, "honor", null, "mat-005", 3);
  assert.equal((await answer(a, q5, "B")).honor, 0);
  // Sin clan no hay honor que asignar.
  const solo = await player();
  await assert.rejects(ask(solo, "honor", null, "mat-001"), (e) => e.code === "P0002");
});

test("fortaleza: mejorar gasta honor disponible, no el histórico; 10 mejoras a la vez solo cobran una", async () => {
  const a = await player();
  const id = await clan(a, "Constructores", "CON");
  await assert.rejects(sql("select public.el_mejorar($1,'murallas')", [a]), (e) => e.code === "P0001");
  await root.query("select private.el_dar_honor($1,$2,150,'evento','evento-1')", [id, a]);
  const conns = await Promise.all(Array.from({ length: 5 }, () => connect("service_role")));
  const rs = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => conns[i % 5].query("select public.el_mejorar($1,'murallas') as r", [a])));
  assert.equal(rs.filter((r) => r.status === "fulfilled").length, 1);
  const c = await one("select honor_total, honor_disponible from public.el_clanes where id=$1", [id]);
  // Murallas nivel 1 cuesta 144 de honor (120 · 1 · 1,2).
  assert.deepEqual(c, { honor_total: "150", honor_disponible: "6" });
  assert.equal((await one("select nivel from public.el_clan_estructuras where clan_id=$1 and estructura='murallas'", [id])).nivel, 1);
  // El clan sube de nivel con el honor histórico: 150 → nivel 2. Una estructura no puede pasar el nivel del clan.
  assert.equal((await one("select nivel from public.el_clanes where id=$1", [id])).nivel, 2);
  await root.query("update public.el_clan_estructuras set nivel = 2, mejora_hasta = null where clan_id=$1 and estructura='murallas'", [id]);
  await root.query("select private.el_dar_honor($1,$2,500,'evento','evento-2')", [id, a]);
  await root.query("update public.el_clanes set nivel = 2 where id=$1", [id]);
  await assert.rejects(sql("select public.el_mejorar($1,'murallas')", [a]), (e) => e.code === "P0003");
  // Un miembro común no mejora.
  const m = await player();
  await join(id, a, m);
  await assert.rejects(sql("select public.el_mejorar($1,'torres')", [m]), (e) => e.code === "42501");
  // Nivel máximo 40 (76 050 de honor) y etapa visual 5.
  await root.query("select private.el_dar_honor($1,$2,200000,'evento','evento-3')", [id, a]);
  const top = await one("select nivel, etapa from public.el_clanes where id=$1", [id]);
  assert.deepEqual(top, { nivel: 40, etapa: 5 });
  await root.query("update public.el_clan_estructuras set nivel = 40, mejora_hasta = null where clan_id=$1 and estructura='murallas'", [id]);
  await assert.rejects(sql("select public.el_mejorar($1,'murallas')", [a]), (e) => e.code === "P0003");
});

test("exploración y guerra: descubrir, declarar, 12 h exactas, puntos verificados, cierre por el servidor e inmutable", async () => {
  const a = await player("Atacante");
  const d = await player("Defensor");
  const A = await clan(a, "Jaguares", "JAG", "pradera");
  const D = await clan(d, "Cóndores", "CON2".slice(0, 4), "paramo");
  // Sin descubrir no hay guerra.
  await assert.rejects(sql("select public.el_guerra_declarar($1,$2)", [a, D]), (e) => e.code === "P0003");
  const exp = (await one("select public.el_explorar($1,'paramo') as r", [a])).r;
  assert.equal(exp.descubiertos[0].id, D);
  // Lo que no se ha descubierto no aparece en el mapa.
  const x = await player();
  const otro = await clan(x, "Escondidos", "ESC", "desierto");
  const visibles = (await one("select public.el_fortalezas_visibles($1) as v", [a])).v.map((c) => c.id);
  assert.ok(visibles.includes(D) && visibles.includes(A) && !visibles.includes(otro));

  const g = (await one("select public.el_guerra_declarar($1,$2) as id", [a, D])).id;
  await assert.rejects(sql("select public.el_guerra_declarar($1,$2)", [a, D]), (e) => e.code === "23505", "una guerra a la vez");
  // Solo el defensor (líder/colíder) acepta.
  await assert.rejects(sql("select public.el_guerra_responder_desafio($1,$2,true)", [a, g]), (e) => e.code === "42501");
  await sql("select public.el_guerra_responder_desafio($1,$2,true)", [d, g]);
  const w = await one("select extract(epoch from termina_at - inicia_at)::int s, estado from public.el_guerras where id=$1", [g]);
  assert.deepEqual(w, { s: 43200, estado: "activa" });

  // Puntos solo por respuestas correctas asignadas por el servidor; la misma pregunta no se repite en la guerra.
  const qa = await ask(a, "guerra", g, "ing-010", 3);
  assert.equal((await answer(a, qa, "B")).puntos, 24);
  await assert.rejects(ask(a, "guerra", g, "ing-010"), (e) => e.code === "23505");
  const qd = await ask(d, "guerra", g, "ing-011", 1);
  assert.equal((await answer(d, qd, "C")).puntos, 0);
  // Alguien ajeno no participa.
  await assert.rejects(ask(x, "guerra", g, "ing-012"), (e) => e.code === "42501");

  // Pasan las 12 h (se corre el reloj de la guerra hacia atrás).
  const pend = await ask(a, "guerra", g, "ing-013", 1);
  await root.query("update public.el_guerras set inicia_at = inicia_at - interval '13 hours', termina_at = termina_at - interval '13 hours' where id=$1", [g]);
  assert.equal((await answer(a, pend, "B")).estado, "guerra_cerrada", "después del cierre no suma");
  assert.equal((await one("select public.el_guerras_cerrar_vencidas() as n")).n, 1);
  assert.equal((await one("select public.el_guerras_cerrar_vencidas() as n")).n, 0, "idempotente");
  const fin = await one("select estado, ganador, puntos_atacante, puntos_defensor from public.el_guerras where id=$1", [g]);
  assert.deepEqual(fin, { estado: "cerrada", ganador: A, puntos_atacante: 24, puntos_defensor: 0 });
  assert.equal((await one("select honor_total from public.el_clanes where id=$1", [A])).honor_total, "400");
  assert.equal((await one("select honor_total from public.el_clanes where id=$1", [D])).honor_total, "0", "el perdedor sin aciertos no cobra participación");
  await assert.rejects(root.query("update public.el_guerras set puntos_defensor = 999 where id=$1", [g]), (e) => e.code === "42501");
});

async function queue(users, modo) {
  let last;
  for (const u of users) last = (await one("select public.el_pvp_cola_entrar($1,$2) as r", [u, modo])).r;
  return last;
}
async function playRound(partida, n, answers) {
  await sql("select public.el_pvp_abrir_ronda($1,$2,$3::jsonb,$4,'B','Matemáticas',2)", [partida, n, JSON.stringify({ texto: "¿2+2?", opciones: ["A", "B", "C", "D"] }), `mat-pvp-${n}`]);
  await root.query("update public.el_pvp_rondas set inicia_at = now() - interval '1 second' where partida_id=$1 and n=$2", [partida, n]);
  for (const [u, op] of answers) await sql("select public.el_pvp_responder($1,$2,$3,$4)", [u, partida, n, op]);
  // Se acaba el tiempo de la ronda (por si alguien no respondió).
  await root.query("update public.el_pvp_rondas set termina_at = now() - interval '1 millisecond' where partida_id=$1 and n=$2", [partida, n]);
  return (await one("select public.el_pvp_avanzar($1) as r", [partida])).r;
}

test("PvP 1v1: dos jugadores reales, rondas con tiempo del servidor, una respuesta por ronda, resultado y rating", async () => {
  const [p1, p2] = [await player("Uno"), await player("Dos")];
  assert.equal((await queue([p1], 1)).estado, "buscando");
  const m = await queue([p2], 1);
  assert.equal(m.estado, "emparejado");
  const partida = m.partida;
  const equipos = await sql("select equipo, count(*)::int n from public.el_pvp_participantes where partida_id=$1 group by equipo order by equipo", [partida]);
  assert.deepEqual(equipos, [{ equipo: 1, n: 1 }, { equipo: 2, n: 1 }]);
  // Reconexión: el estado no trae la respuesta correcta mientras la ronda está abierta.
  await sql("select public.el_pvp_abrir_ronda($1,1,$2::jsonb,'mat-pvp-1','B','Matemáticas',2)", [partida, JSON.stringify({ texto: "¿?", opciones: ["A", "B", "C", "D"] })]);
  await root.query("update public.el_pvp_rondas set inicia_at = now() - interval '1 second' where partida_id=$1", [partida]);
  const est = (await one("select public.el_pvp_estado($1) as e", [p1])).e;
  assert.equal(est.ronda.correcta, null);
  assert.equal(est.ronda.n, 1);
  await sql("select public.el_pvp_responder($1,$2,1,'B')", [p1, partida]);
  assert.equal((await one("select public.el_pvp_responder($1,$2,1,'B') as r", [p1, partida])).r.estado, "repetida");
  await assert.rejects(sql("select public.el_pvp_responder($1,$2,1,'B')", [await player(), partida]), (e) => e.code === "42501");
  await sql("select public.el_pvp_responder($1,$2,1,'A')", [p2, partida]);
  assert.equal((await one("select public.el_pvp_avanzar($1) as r", [partida])).r.siguiente, 2);
  // No se puede abrir una ronda saltándose el orden.
  assert.equal((await one("select public.el_pvp_abrir_ronda($1,5,$2::jsonb,'x','B','M',1) as ok", [partida, JSON.stringify({ opciones: ["A", "B"] })])).ok, false);
  for (let n = 2; n <= 7; n++) await playRound(partida, n, [[p1, "B"], [p2, n % 2 ? "B" : "A"]]);
  const fin = await one("select estado, ganador from public.el_pvp_partidas where id=$1", [partida]);
  const eq1 = (await one("select equipo from public.el_pvp_participantes where partida_id=$1 and user_id=$2", [partida, p1])).equipo;
  assert.deepEqual(fin, { estado: "terminada", ganador: eq1 });
  const r = await sql("select user_id, rating, victorias from public.el_pvp_jugadores where user_id in ($1,$2)", [p1, p2]);
  assert.ok(r.find((x) => x.user_id === p1).rating > 1000 && r.find((x) => x.user_id === p2).rating < 1000);
  // Ya puede volver a la cola.
  assert.equal((await queue([p1], 1)).estado, "buscando");
  await sql("select public.el_pvp_cola_salir($1)", [p1]);
});

test("PvP 2v2 y 5v5: solo con suficientes jugadores reales de esa modalidad; los grupos van juntos", async () => {
  const four = await Promise.all([1, 2, 3, 4].map((i) => player(`J${i}`)));
  // Un grupo de 2 (líder + amigo) y dos solos.
  const g = (await one("select public.el_pvp_grupo($1,'crear',null,2) as r", [four[0]])).r;
  await sql("select public.el_pvp_grupo($1,'unir',$2,null)", [four[1], four[0]]);
  assert.equal(g.miembros.length, 1);
  await assert.rejects(sql("select public.el_pvp_cola_entrar($1,2)", [four[1]]), (e) => e.code === "42501", "solo el líder pone al grupo en cola");
  assert.equal((await queue([four[0]], 2)).estado, "buscando");
  // Alguien en cola de 1v1 no cuenta para 2v2.
  const ajeno = await player();
  await queue([ajeno], 1);
  assert.equal((await queue([four[2]], 2)).estado, "buscando");
  const m = await queue([four[3]], 2);
  assert.equal(m.estado, "emparejado");
  const eq = await sql("select user_id, equipo from public.el_pvp_participantes where partida_id=$1", [m.partida]);
  assert.equal(eq.length, 4);
  assert.equal(eq.find((x) => x.user_id === four[0]).equipo, eq.find((x) => x.user_id === four[1]).equipo, "el grupo queda junto");
  assert.ok(!eq.some((x) => x.user_id === ajeno));
  await sql("select public.el_pvp_cola_salir($1)", [ajeno]);

  const ten = await Promise.all(Array.from({ length: 10 }, (_, i) => player(`K${i}`)));
  assert.equal((await queue(ten.slice(0, 9), 5)).estado, "buscando", "con 9 no hay 5v5");
  const m5 = await queue([ten[9]], 5);
  assert.equal(m5.estado, "emparejado");
  const per = await sql("select equipo, count(*)::int n from public.el_pvp_participantes where partida_id=$1 group by equipo order by equipo", [m5.partida]);
  assert.deepEqual(per, [{ equipo: 1, n: 5 }, { equipo: 2, n: 5 }]);
  // 3v3 y 4v4 usan el mismo emparejador: 6 y 8 reales.
  const six = await Promise.all(Array.from({ length: 6 }, () => player()));
  assert.equal((await queue(six, 3)).estado, "emparejado");
  const eight = await Promise.all(Array.from({ length: 8 }, () => player()));
  assert.equal((await queue(eight, 4)).estado, "emparejado");
});

test("PvP: abandono (3 rondas sin responder) termina la partida y queda guardada aunque nadie vuelva", async () => {
  const [p1, p2] = [await player(), await player()];
  const { partida } = await queue([p1, p2], 1);
  await playRound(partida, 1, [[p1, "B"]]);
  await playRound(partida, 2, [[p1, "B"]]);
  // Ronda 3: p2 tampoco responde; se vence el tiempo.
  await sql("select public.el_pvp_abrir_ronda($1,3,$2::jsonb,'x3','B','M',1)", [partida, JSON.stringify({ opciones: ["A", "B"] })]);
  await sql("select public.el_pvp_responder($1,$2,3,'B')", [p1, partida]).catch(() => {});
  await root.query("update public.el_pvp_rondas set inicia_at = now() - interval '40 seconds', termina_at = now() - interval '1 second' where partida_id=$1 and n=3", [partida]);
  await sql("select public.el_pvp_avanzar($1)", [partida]);
  const fin = await one("select estado, ganador, motivo from public.el_pvp_partidas where id=$1", [partida]);
  const eq1 = (await one("select equipo from public.el_pvp_participantes where partida_id=$1 and user_id=$2", [partida, p1])).equipo;
  assert.deepEqual(fin, { estado: "terminada", ganador: eq1, motivo: "abandono" });

  // Partida olvidada: nadie vuelve; cualquier otra consulta la cierra.
  const [q1, q2] = [await player(), await player()];
  const m2 = await queue([q1, q2], 1);
  await root.query("update public.el_pvp_partidas set creada_at = now() - interval '10 minutes' where id=$1", [m2.partida]);
  await sql("select public.el_pvp_cerrar_vencidas()");
  assert.equal((await one("select estado from public.el_pvp_partidas where id=$1", [m2.partida])).estado, "terminada");
});

test("mundo compartido: cupo por instancia y total; canales privados solo para quien está dentro", async () => {
  const cap = 8 * 4;
  const users = await Promise.all(Array.from({ length: cap + 1 }, () => player()));
  const res = [];
  for (const u of users) res.push((await one("select public.el_mundo_entrar($1) as r", [u])).r);
  assert.equal(res.filter((r) => r.estado === "dentro").length, cap);
  assert.equal(res.at(-1).estado, "lleno");
  const porInstancia = (await root.query("select instancia, count(*)::int n from private.el_mundo_sesiones group by instancia order by instancia")).rows;
  assert.ok(porInstancia.every((r) => r.n <= 8));
  // Entrar otra vez no duplica.
  assert.equal((await one("select public.el_mundo_entrar($1) as r", [users[0]])).r.instancia, res[0].instancia);

  // Realtime: el usuario 0 lee y escribe en su canal; no en el de otra instancia.
  const u0 = await connect("authenticated", users[0]);
  const mine = res[0].canal;
  const other = res.find((r) => r.estado === "dentro" && r.canal !== mine).canal;
  await u0.query("select set_config('realtime.topic', $1, false)", [mine]);
  await u0.query("insert into realtime.messages (topic, extension, payload) values ($1,'broadcast','{}')", [mine]);
  await u0.query("select set_config('realtime.topic', $1, false)", [other]);
  await assert.rejects(u0.query("insert into realtime.messages (topic, extension, payload) values ($1,'broadcast','{}')", [other]), /row-level security/);
  // Canal de clan: solo miembros.
  const a = await player();
  const C = await clan(a, "Canal", "CAN");
  const ua = await connect("authenticated", a);
  await ua.query("select set_config('realtime.topic', $1, false)", [`clan:${C}`]);
  await ua.query("insert into realtime.messages (topic, extension, payload) values ($1,'broadcast','{}')", [`clan:${C}`]);
  await u0.query("select set_config('realtime.topic', $1, false)", [`clan:${C}`]);
  await assert.rejects(u0.query("insert into realtime.messages (topic, extension, payload) values ($1,'broadcast','{}')", [`clan:${C}`]), /row-level security/);
  // Al salir, pierde el canal.
  await sql("select public.el_mundo_salir($1)", [users[0]]);
  await u0.query("select set_config('realtime.topic', $1, false)", [mine]);
  await assert.rejects(u0.query("insert into realtime.messages (topic, extension, payload) values ($1,'presence','{}')", [mine]), /row-level security/);
});

test("el navegador no toca nada: ni funciones del servidor ni tablas de clanes, honor, guerras o PvP", async () => {
  const u = await player();
  const c = await connect("authenticated", u);
  for (const q of [
    "select public.el_responder($1, gen_random_uuid(), 'B')",
    "select public.el_clan_crear($1,'X','XX','sol','f','#000000','',  'aldea',0,0)",
    "select public.el_mejorar($1,'murallas')",
    "select public.el_pvp_cola_entrar($1,1)",
    "select public.el_mundo_entrar($1)",
  ]) await assert.rejects(c.query(q, [u]), /permission denied/, q);
  for (const t of ["public.el_clanes", "public.el_guerras", "public.el_pvp_rondas", "private.el_honor", "private.el_preguntas", "private.el_reglas"]) {
    await assert.rejects(c.query(`select * from ${t}`), /permission denied/, t);
  }
  await assert.rejects(c.query("update public.el_clanes set honor_total = 999999"), /permission denied/);
});
