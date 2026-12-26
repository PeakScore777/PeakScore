// Prueba la migración PROPUESTA supabase/pendientes/20261225140000_el_mejorar_terreno.sql en un Postgres local desechable
// (directorio temporal, socket unix, sin red). No toca Supabase, ni producción, ni staging. Si el sistema no tiene Postgres, se omite.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const bin = (() => {
  try { const v = readdirSync("/usr/lib/postgresql").sort().pop(); const d = `/usr/lib/postgresql/${v}/bin`; return existsSync(`${d}/initdb`) ? d : null; } catch { return null; }
})();
const esRoot = process.getuid?.() === 0;
const as = (cmd, args, opts = {}) => (esRoot ? spawnSync("runuser", ["-u", "postgres", "--", cmd, ...args], { encoding: "utf8", ...opts }) : spawnSync(cmd, args, { encoding: "utf8", ...opts }));
const raiz = new URL("..", import.meta.url).pathname;
const MIGRACION = readFileSync(join(raiz, "supabase/pendientes/20261225140000_el_mejorar_terreno.sql"), "utf8");
const REVERSION = readFileSync(join(raiz, "supabase/pendientes/20261225140000_el_mejorar_terreno_rollback.sql"), "utf8");

let dir = "", sock = "";
const psql = (sql, extra = []) => as(`${bin}/psql`, ["-h", sock, "-U", "postgres", "-d", "t", "-X", "-At", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose", ...extra, "-c", sql]);
const q = (sql) => { const r = psql(sql); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const falla = (sql) => { const r = psql(sql); assert.notEqual(r.status, 0, "debía fallar"); return r.stderr; };
const A = "11111111-1111-1111-1111-111111111111"; // líder del clan A
const CA = "aaaaaaaa-0000-0000-0000-000000000001";
const CB = "bbbbbbbb-0000-0000-0000-000000000002";
const B = "22222222-2222-2222-2222-222222222222";
const mejorar = (esp = "null", est = "murallas", user = A) => `select public.el_mejorar('${user}', '${est}', ${esp})`;
const honor = (c = CA) => Number(q(`select honor_disponible from public.el_clanes where id='${c}'`));
const nivel = (est = "murallas", c = CA) => Number(q(`select nivel from public.el_clan_estructuras where clan_id='${c}' and estructura='${est}'`));
const filasHonor = (c = CA) => Number(q(`select count(*) from private.el_honor where clan_id='${c}' and delta<0`));
const reset = (lotes, nivelMuralla, hon = 1000) => {
  q(`delete from public.el_clan_terrenos where clan_id='${CA}'; delete from private.el_honor where clan_id='${CA}';
     insert into public.el_clan_terrenos (clan_id, lote, tipo, area, precio, comprador) select '${CA}', g, 'llanura', 100, 750, '${A}' from generate_series(0, ${lotes} - 1) g;
     update public.el_clan_estructuras set nivel=${nivelMuralla} where clan_id='${CA}' and estructura='murallas';
     update public.el_clanes set honor_total=100000, honor_disponible=${hon} where id='${CA}'`);
};

const FIXTURA = `
create role service_role; create role anon; create role authenticated; create schema private; create extension if not exists pgcrypto;
create table public.profiles (id uuid primary key);
create table public.el_clanes (id uuid primary key default gen_random_uuid(), nombre text not null, lider uuid not null,
  honor_total bigint not null default 0 check (honor_total >= 0), honor_disponible bigint not null default 0 check (honor_disponible >= 0 and honor_disponible <= honor_total),
  nivel integer not null default 1 check (nivel between 0 and 40), disuelto_at timestamptz);
create table public.el_clan_miembros (user_id uuid primary key, clan_id uuid not null references public.el_clanes(id) on delete cascade, rol text not null);
create table public.el_clan_estructuras (clan_id uuid not null references public.el_clanes(id) on delete cascade, estructura text not null,
  nivel integer not null default 0 check (nivel between 0 and 40), mejora_hasta timestamptz, actualizado_at timestamptz not null default now(), primary key (clan_id, estructura));
create table public.el_clan_terrenos (clan_id uuid not null references public.el_clanes(id) on delete cascade, lote smallint not null check (lote between 0 and 15),
  tipo text not null, area integer not null, precio integer not null, comprador uuid not null, comprado_at timestamptz not null default now(), primary key (clan_id, lote));
create table public.el_clan_historial (id bigint generated always as identity primary key, clan_id uuid not null, tipo text not null, actor uuid, datos jsonb not null default '{}', creado_at timestamptz not null default now());
create table private.el_costos (estructura text not null, nivel integer not null, honor integer not null, materiales jsonb not null default '{}', minutos integer not null default 0, requiere_nivel integer not null default 1, primary key (estructura, nivel));
create table private.el_honor (id bigint generated always as identity primary key, clan_id uuid not null, user_id uuid, delta bigint not null check (delta <> 0), fuente text not null, ref text not null unique, creado_at timestamptz not null default now());
create table private.juego_partidas (user_id uuid primary key, inv jsonb not null default '{}', version int not null default 1, updated_at timestamptz not null default now());
create function private.el_historial(p_clan uuid, p_tipo text, p_actor uuid, p_datos jsonb) returns void language sql as $$ insert into public.el_clan_historial (clan_id, tipo, actor, datos) values (p_clan, p_tipo, p_actor, coalesce(p_datos, '{}'::jsonb)) $$;
create function private.el_puede(p_rol text, p_accion text) returns boolean language sql immutable as $$ select p_rol in ('lider','colider') $$;
insert into public.profiles values ('${A}'), ('${B}');
insert into public.el_clanes (id, nombre, lider, honor_total, honor_disponible, nivel) values ('${CA}', 'Clan A', '${A}', 100000, 1000, 40), ('${CB}', 'Clan B', '${B}', 100000, 500, 40);
insert into public.el_clan_miembros values ('${A}', '${CA}', 'lider'), ('${B}', '${CB}', 'lider');
insert into public.el_clan_estructuras (clan_id, estructura, nivel) select c, e, 16 from (values ('${CA}'::uuid), ('${CB}'::uuid)) a(c), (values ('murallas'), ('torres'), ('porton')) b(e);
insert into private.el_costos (estructura, nivel, honor) select e, n, 10 from (values ('murallas'), ('torres'), ('porton')) b(e), generate_series(1, 40) n;
insert into private.juego_partidas (user_id) values ('${A}'), ('${B}');
`;

// Definición original de producción, para comprobar que la reversión la restaura (y que el comportamiento anterior no cobraba terreno).
before(() => {
  if (!bin) return;
  dir = mkdtempSync(join(tmpdir(), "pgmejorar-"));
  sock = dir;
  chmodSync(dir, 0o777);
  let r = as(`${bin}/initdb`, ["-D", join(dir, "d"), "-U", "postgres", "--auth=trust", "-E", "UTF8"]);
  assert.equal(r.status, 0, r.stderr);
  r = spawnSync("sh", ["-c", `${esRoot ? "runuser -u postgres -- " : ""}${bin}/pg_ctl -D ${join(dir, "d")} -o "-k ${dir} -c listen_addresses=''" -l ${join(dir, "log")} -w start`], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(as(`${bin}/createdb`, ["-h", sock, "-U", "postgres", "t"]).status, 0);
  q(FIXTURA);
  // Estado previo a la migración: la función original de producción.
  const original = REVERSION.slice(REVERSION.indexOf("create or replace function public.el_mejorar(p_user uuid, p_estructura text)"));
  q("drop function if exists public.el_mejorar(uuid, text)");
  q(original);
});
after(() => {
  if (!bin || !dir) return;
  spawnSync("sh", ["-c", `${esRoot ? "runuser -u postgres -- " : ""}${bin}/pg_ctl -D ${join(dir, "d")} -m immediate stop`]);
  rmSync(dir, { recursive: true, force: true });
});
const sinPg = bin ? false : "No hay Postgres en este equipo";

test("antes de la migración: la función original sube sin mirar el terreno (línea base)", { skip: sinPg }, () => {
  reset(0, 30);
  q("select public.el_mejorar('" + A + "', 'murallas')");
  assert.equal(nivel(), 31);
  assert.equal(honor(), 990);
});

test("aplicar la migración propuesta", { skip: sinPg }, () => {
  const antes = q(`select count(*) from public.el_clan_terrenos`) + "|" + q(`select string_agg(estructura||nivel, ',' order by clan_id, estructura) from public.el_clan_estructuras`);
  q(MIGRACION);
  const despues = q(`select count(*) from public.el_clan_terrenos`) + "|" + q(`select string_agg(estructura||nivel, ',' order by clan_id, estructura) from public.el_clan_estructuras`);
  assert.equal(despues, antes, "la migración no debe tocar parcelas ni niveles");
  assert.equal(q("select count(*) from pg_proc where proname='el_mejorar'"), "1", "una sola firma de el_mejorar");
});

test("sin espacio no se mejora, no se cobra honor y no queda rastro", { skip: sinPg }, () => {
  reset(0, 16); // 0 parcelas: límite 16
  const h = honor(), l = filasHonor();
  const e = falla(mejorar("16"));
  assert.match(e, /P0010|Territory required/);
  assert.equal(nivel(), 16);
  assert.equal(honor(), h);
  assert.equal(filasHonor(), l);
  assert.equal(q("select count(*) from public.el_clan_historial where tipo='estructura_mejorada'"), "1", "solo la subida de la línea base");
});

test("con espacio suficiente mejora y cobra una sola vez", { skip: sinPg }, () => {
  reset(1, 16); // 1 parcela: límite 20
  const salida = JSON.parse(q(mejorar("16")));
  assert.equal(salida.nivel, 17);
  assert.equal(salida.limite_terreno, 20);
  assert.equal(nivel(), 17);
  assert.equal(honor(), 990);
  assert.equal(filasHonor(), 1);
});

test("el límite es exacto: nivel 19→20 pasa con 1 parcela y 20→21 pide terreno; comprar desbloquea", { skip: sinPg }, () => {
  reset(1, 19);
  q(mejorar("19"));
  assert.equal(nivel(), 20);
  assert.match(falla(mejorar("20")), /P0010/);
  assert.equal(nivel(), 20);
  q(`insert into public.el_clan_terrenos (clan_id, lote, tipo, area, precio, comprador) values ('${CA}', 9, 'llanura', 100, 750, '${A}')`);
  q(mejorar("20"));
  assert.equal(nivel(), 21);
});

test("con 6 parcelas el límite es 40 y no bloquea nunca", { skip: sinPg }, () => {
  reset(6, 39);
  q(mejorar("39"));
  assert.equal(nivel(), 40);
  assert.match(falla(mejorar("40")), /P0003|Max level/);
});

test("solicitud duplicada (mismo nivel esperado) no cobra dos veces", { skip: sinPg }, () => {
  reset(2, 16);
  q(mejorar("16"));
  assert.match(falla(mejorar("16")), /P0009|Stale level/);
  assert.equal(nivel(), 17);
  assert.equal(honor(), 990);
  assert.equal(filasHonor(), 1);
});

test("dos solicitudes SIMULTÁNEAS con el mismo nivel esperado: una gana, la otra no cobra", { skip: sinPg }, async () => {
  reset(2, 16);
  const correr = (sql) => new Promise((res) => {
    const args = ["-h", sock, "-U", "postgres", "-d", "t", "-X", "-At", "-v", "VERBOSITY=verbose", "-c", sql];
    const p = spawn(esRoot ? "runuser" : `${bin}/psql`, esRoot ? ["-u", "postgres", "--", `${bin}/psql`, ...args] : args);
    let out = "", err = ""; p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => res({ code, out, err }));
  });
  // A retiene el candado del clan 1,5 s dentro de su transacción; B llega mientras tanto y espera la cola.
  const a = correr(`begin; ${mejorar("16")}; select pg_sleep(1.5); commit;`);
  await new Promise((r) => setTimeout(r, 400));
  const t0 = Date.now();
  const b = await correr(mejorar("16"));
  const esperó = Date.now() - t0;
  const ra = await a;
  const oks = [ra, b].filter((x) => x.code === 0).length;
  assert.equal(oks, 1, `exactamente una debe ganar: A=${ra.code} B=${b.code} ${b.err}`);
  assert.ok(esperó > 800, `B debía esperar el candado del clan (esperó ${esperó} ms)`);
  assert.match(ra.code === 0 ? b.err : ra.err, /P0009/);
  assert.equal(nivel(), 17);
  assert.equal(honor(), 990);
  assert.equal(filasHonor(), 1);
});

test("dos solicitudes simultáneas sin nivel esperado se serializan: ambas son válidas y el honor nunca queda mal", { skip: sinPg }, async () => {
  reset(2, 16, 1000);
  const correr = (sql) => new Promise((res) => {
    const args = ["-h", sock, "-U", "postgres", "-d", "t", "-X", "-At", "-v", "VERBOSITY=verbose", "-c", sql];
    const p = spawn(esRoot ? "runuser" : `${bin}/psql`, esRoot ? ["-u", "postgres", "--", `${bin}/psql`, ...args] : args);
    let err = ""; p.stderr.on("data", (d) => (err += d)); p.on("close", (code) => res({ code, err }));
  });
  const a = correr(`begin; ${mejorar()}; select pg_sleep(1); commit;`);
  await new Promise((r) => setTimeout(r, 300));
  const b = await correr(mejorar());
  const ra = await a;
  assert.equal(ra.code, 0, ra.err); assert.equal(b.code, 0, b.err);
  assert.equal(nivel(), 18);
  assert.equal(honor(), 980, "dos mejoras reales = dos cobros reales, ni más ni menos");
  assert.equal(filasHonor(), 2);
});

test("honor insuficiente: no mejora ni cobra", { skip: sinPg }, () => {
  reset(2, 16, 5);
  assert.match(falla(mejorar("16")), /P0001/);
  assert.equal(nivel(), 16);
  assert.equal(honor(), 5);
});

test("un error a mitad de la operación revierte todo: el honor no queda descontado", { skip: sinPg }, () => {
  reset(2, 16);
  q(`create function public.t_falla() returns trigger language plpgsql as $$ begin raise exception 'fallo inyectado'; end $$;
     create trigger t_falla before insert on public.el_clan_historial for each row execute function public.t_falla()`);
  try {
    assert.match(falla(mejorar("16")), /fallo inyectado/);
    assert.equal(nivel(), 16);
    assert.equal(honor(), 1000);
    assert.equal(filasHonor(), 0);
  } finally { q("drop trigger t_falla on public.el_clan_historial; drop function public.t_falla()"); }
});

test("otros clanes y estructuras no cambian al mejorar", { skip: sinPg }, () => {
  reset(2, 16);
  const antes = q(`select string_agg(clan_id||estructura||nivel, ',' order by clan_id, estructura) from public.el_clan_estructuras where not (clan_id='${CA}' and estructura='murallas')`) + honor(CB);
  q(mejorar("16"));
  const despues = q(`select string_agg(clan_id||estructura||nivel, ',' order by clan_id, estructura) from public.el_clan_estructuras where not (clan_id='${CA}' and estructura='murallas')`) + honor(CB);
  assert.equal(despues, antes);
  assert.equal(q(`select count(*) from public.el_clan_terrenos where clan_id='${CA}'`), "2");
});

test("un clan que ya pasa el límite conserva su nivel; solo no puede subir sin terreno", { skip: sinPg }, () => {
  reset(0, 30);
  assert.match(falla(mejorar("30")), /P0010/);
  assert.equal(nivel(), 30);
  assert.equal(honor(), 1000);
});

test("la reversión restaura la función original y no pierde datos", { skip: sinPg }, () => {
  reset(0, 16);
  q(REVERSION);
  assert.equal(q("select count(*) from pg_proc where proname='el_mejorar'"), "1");
  assert.equal(q("select pronargs from pg_proc where proname='el_mejorar'"), "2");
  q("select public.el_mejorar('" + A + "', 'murallas')"); // sin terreno, como antes de la migración
  assert.equal(nivel(), 17);
  assert.equal(q(`select count(*) from public.el_clan_terrenos`), "0");
  q(MIGRACION); // y vuelve a aplicarse limpia
  assert.equal(q("select pronargs from pg_proc where proname='el_mejorar'"), "3");
});
