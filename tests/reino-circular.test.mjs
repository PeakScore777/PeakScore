import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/capital.ts");
const CL = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const todos = (n, extra = {}) => ({ ...Object.fromEntries(CL.map((k) => [k, n])), ...extra });

test("la muralla de piedra es un óvalo continuo con un único hueco: el portón del sur", () => {
  const c = C.capitalDe(todos(40), 6);
  const muro = c.lienzos.find((l) => l.d === "defensa");
  const set = new Set(muro.masa.map(([x, y]) => `${x},${y}`));
  // una sola pieza conectada (8 vecinos)
  const visto = new Set(); const pila = [muro.masa[0]];
  while (pila.length) {
    const [x, y] = pila.pop(); const k = `${x},${y}`;
    if (visto.has(k) || !set.has(k)) continue;
    visto.add(k);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) pila.push([x + dx, y + dy]);
  }
  assert.equal(visto.size, set.size, "la muralla se parte en pedazos");
  // el anillo rodea el centro: hay muralla al norte, sur, este y oeste del centro (30, 20)
  const xs = muro.masa.map((q) => q[0]), ys = muro.masa.map((q) => q[1]);
  assert.ok(Math.min(...xs) < 6 && Math.max(...xs) > 53 && Math.min(...ys) < 6 && Math.max(...ys) > 34);
  // hueco del portón en el sur
  for (let x = C.HUECO.x0; x <= C.HUECO.x1; x++) for (let y = 21; y < 40; y++) assert.ok(!set.has(`${x},${y}`), `muralla tapando el portón en ${x},${y}`);
  // no es un rectángulo: las esquinas del lienzo no tienen muralla
  assert.ok(!set.has("4,4") && !set.has("55,35"));
});

test("las torres se apoyan en el anillo, no se repiten y el selector de variantes es determinista", () => {
  const c = C.capitalDe(todos(40), 6);
  const muro = new Set(c.lienzos.find((l) => l.d === "defensa").masa.map(([x, y]) => `${x},${y}`));
  assert.equal(C.TORRES.length, 10);
  for (const t of C.TORRES) assert.ok([-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => muro.has(`${t.x + dx},${t.y + dy}`))), `torre fuera del anillo: ${t.x},${t.y}`);
  const ids = Array.from({ length: 10 }, (_, i) => C.torreDe(40, i));
  assert.deepEqual(ids, Array.from({ length: 10 }, (_, i) => C.torreDe(40, i)));
  assert.ok(new Set(ids).size >= 4, `poca variedad de torres: ${[...new Set(ids)].join(", ")}`);
});

test("nada de la ciudad queda sobre la muralla y los barrios comprados quedan fuera de ella", () => {
  const c = C.capitalDe(todos(40), 6);
  const ia = (26.5 - 2.4) * 16, ib = (17 - 2.4) * 16;
  for (const o of c.objs) {
    if (o.d === "defensa" || o.d === "arrabal" || o.d === "campo") continue;
    const u = ((o.x - 480) / ia) ** 2 + ((o.y - 10 - 320) / ib) ** 2;
    assert.ok(u <= 0.9, `${o.id} (${o.d}) sobre la muralla en ${o.x},${o.y}`);
  }
  const fuera = c.objs.filter((o) => o.d === "arrabal");
  assert.ok(fuera.length >= 6);
  for (const o of fuera) assert.ok(((o.x - 480) / (29.2 * 16)) ** 2 + ((o.y - 320) / (19.2 * 16)) ** 2 > 0.9, `${o.id} dentro de la ciudad`);
});

test("comprar una parcela suma un barrio sin mover las construcciones existentes", () => {
  const a = C.capitalDe(todos(30), 1), b = C.capitalDe(todos(30), 2);
  assert.ok(b.barrios === a.barrios + 1);
  const claves = new Set(a.objs.filter((o) => o.d !== "arrabal" && o.d !== "campo").map((o) => `${o.id}@${o.x},${o.y}`));
  const quedan = new Set(b.objs.filter((o) => o.d !== "arrabal" && o.d !== "campo").map((o) => `${o.id}@${o.x},${o.y}`));
  for (const k of claves) if (!quedan.has(k) && !k.startsWith("d:sr:casa_") && !k.startsWith("d:sv:")) assert.fail(`se movió o desapareció ${k}`);
  assert.ok(b.objs.filter((o) => o.d === "arrabal").length > a.objs.filter((o) => o.d === "arrabal").length);
});
