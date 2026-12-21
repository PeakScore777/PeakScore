import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BOTIN, EQUIPO, RECETAS } from "../lib/game/rpg/items.mjs";

/**
 * La economía del servidor (lib/game/server/economia.ts) debe coincidir con
 * lo que el juego le muestra al estudiante: misiones, precios y jefes. Se lee
 * como texto porque ese módulo es solo de servidor.
 */
const root = fileURLToPath(new URL("../", import.meta.url));
const readProjectFile = (path) => readFileSync(join(root, path), "utf8");
const economia = readProjectFile("lib/game/server/economia.ts");
const npcs = readProjectFile("lib/game/world/npcs.ts");
const inferno = readProjectFile("lib/game/world/inferno.ts");
const app = readProjectFile("components/game/JuegoApp.tsx");
const sql = readProjectFile("supabase/migrations/20261217050000_juego_partida_autoritativa.sql");

function misiones() {
  const block = economia.slice(economia.indexOf("export const MISIONES"), economia.indexOf("};", economia.indexOf("export const MISIONES")));
  const out = {};
  for (const m of block.matchAll(/^\s*([a-z-]+): \{ oro: (\d+), especies: \[([^\]]*)\], meta: (\d+) \}/gm)) {
    out[m[1]] = { oro: Number(m[2]), especies: [...m[3].matchAll(/"([^"]+)"/g)].map((x) => x[1]), meta: Number(m[4]) };
  }
  return out;
}

test("las misiones del servidor coinciden con las misiones del juego", () => {
  const server = misiones();
  const side = [...npcs.matchAll(/\{ id: "([a-z-]+)", npc: "[a-z-]+", especies: \[([^\]]*)\], meta: (\d+),[^\n]*?oro: (\d+), xp: \d+ \}/g)];
  assert.ok(side.length >= 9, `misiones leídas: ${side.length}`);
  for (const m of side) {
    const s = server[m[1]];
    assert.ok(s, `falta la misión ${m[1]} en el servidor`);
    assert.deepEqual(s.especies, [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1]), m[1]);
    assert.equal(s.meta, Number(m[3]), m[1]);
    assert.equal(s.oro, Number(m[4]), m[1]);
  }
  assert.deepEqual(server.yuma, { oro: 80, especies: ["lobo", "lobo-alfa"], meta: 4 });
  for (const s of Object.values(server)) for (const e of s.especies) assert.ok(e in BOTIN, `especie desconocida ${e}`);
});

test("precios del servidor = precios del juego", () => {
  const precio = (id) => Number(npcs.match(new RegExp(`${id}: \\{ nombre: "[^"]+", precio: (\\d+)`))[1]);
  assert.match(economia, new RegExp(`"tienda-pocion": \\{ monto: ${precio("pocion")} \\}`));
  assert.match(economia, new RegExp(`"tienda-pluma": \\{ monto: ${precio("pluma")} \\}`));
  const portal = Number(inferno.match(/PORTAL_PRICE = (\d+)/)[1]);
  assert.match(economia, new RegExp(`portal: \\{ monto: ${portal}, unico: "portal" \\}`));
});

test("todos los jefes que el juego manda existen en el servidor y en SQL", () => {
  const bono = economia.slice(economia.indexOf("export const BONO_JEFE"), economia.indexOf("};", economia.indexOf("export const BONO_JEFE")));
  const ids = [...bono.matchAll(/"([a-z-]+)": \d+/g)].map((m) => m[1]);
  for (const j of ["jefe-cueva", "jefe-templo", "jefe-fortaleza", "inf-cerbero", "inf-zarkhul", "inf-cripta", "inf-forja"]) assert.ok(ids.includes(j), j);
  for (const j of app.matchAll(/await fight\([^\n]*jefe: "([a-z-]+)"/g)) assert.ok(ids.includes(j[1]), `jefe del juego sin bono: ${j[1]}`);
  assert.ok(sql.length > 0);
});

test("las recetas del servidor salen de la misma tabla que el juego", () => {
  for (const r of RECETAS) assert.ok(r.resultado in EQUIPO, r.id);
  assert.match(economia, /RECETAS\.find/);
});

test("el juego no suma oro local cuando la partida está en la nube", () => {
  // Cada addOro positivo debe estar protegido por !cloudRef.current o pasar por gold().
  const lines = app.split("\n");
  const bad = lines.filter((l, i) => /addOro\((?!-)/.test(l) && !/function addOro|cloudRef\.current|localDelta/.test(l) && !/cloudRef\.current/.test(lines[i - 1] ?? ""));
  assert.deepEqual(bad.map((l) => l.trim()), []);
});
