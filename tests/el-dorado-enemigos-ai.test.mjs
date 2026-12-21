import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { findGridPath } = await jiti.import("../lib/game/ai/tacticas.mjs");
const engine = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");

test("los enemigos conservan percepción, memoria, búsqueda y coordinación de manada", () => {
  assert.match(engine, /canSee\(a, p, sn, blocked/);
  assert.match(engine, /canHear\(dist, sn, p\)/);
  assert.match(engine, /decide\(prev/);
  assert.match(engine, /o\.sense = \{ estado: "sospecha"/);
  assert.match(engine, /a\.sense\?\.ultima/);
  assert.match(engine, /findGridPath\(/);
});

test("A* encuentra una ruta alrededor de una pared sin pasar por celdas bloqueadas", () => {
  const blocked = (x, y) => x === 8 && y !== 2;
  const route = findGridPath({ x: 3 * 16 + 8, y: 5 * 16 + 8 }, { x: 13 * 16 + 8, y: 5 * 16 + 8 }, {
    cols: 20, rows: 12, cellSize: 16, maxRadius: 20, maxNodes: 1200,
    isBlocked: blocked,
  });
  assert.ok(route.length > 0, "encontró una ruta alternativa");
  assert.ok(route.every((p) => !blocked(Math.floor(p.x / 16), Math.floor(p.y / 16))), "ningún waypoint cruza la pared");
});
