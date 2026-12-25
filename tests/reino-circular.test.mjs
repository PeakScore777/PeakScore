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

test("nada de la ciudad queda sobre la muralla y los campos nuevos quedan fuera del casco original", () => {
  const c = C.capitalDe(todos(40), [6, 2, 0, 4, 7, 3]);
  const ia = (23.6 - 2.4) * 16, ib = (14.8 - 2.4) * 16;
  for (const o of c.objs) {
    if (o.d === "defensa" || o.d === "arrabal" || o.d === "campo") continue;
    const dx = o.x - 480, dy = o.y - 10 - 320;
    assert.ok((dx / ia) ** 2 + (dy / ib) ** 2 <= 0.9, `${o.id} (${o.d}) sobre la muralla en ${o.x},${o.y}`);
  }
  const campos = c.objs.filter((o) => o.d === "arrabal");
  assert.ok(campos.length >= 12);
  for (const o of campos) assert.ok(((o.x - 480) / ia) ** 2 + ((o.y - 320) / ib) ** 2 > 0.6, `${o.id} dentro del casco original`);
});

const extremos = (ids) => {
  const muro = C.capitalDe(todos(40), ids).lienzos.find((l) => l.d === "defensa");
  const xs = muro.masa.map((q) => q[0]), ys = muro.masa.map((q) => q[1]);
  return { n: Math.min(...ys), s: Math.max(...ys), o: Math.min(...xs), e: Math.max(...xs) };
};

test("la muralla crece solo hacia donde se compró terreno", () => {
  const base = extremos([]);
  const N = extremos([6]), S = extremos([2]), E = extremos([0]), W = extremos([4]);
  assert.ok(N.n < base.n && N.s === base.s && N.e === base.e && N.o === base.o, "norte: " + JSON.stringify([base, N]));
  assert.ok(S.s > base.s && S.n === base.n && S.e === base.e && S.o === base.o, "sur: " + JSON.stringify([base, S]));
  assert.ok(E.e > base.e && E.o === base.o && E.n === base.n && E.s === base.s, "este: " + JSON.stringify([base, E]));
  assert.ok(W.o < base.o && W.e === base.e && W.n === base.n && W.s === base.s, "oeste: " + JSON.stringify([base, W]));
  const diagNE = (ids) => Math.max(...C.capitalDe(todos(40), ids).lienzos.find((l) => l.d === "defensa").masa.map(([x, y]) => (x - 30) + (20 - y)));
  assert.ok(diagNE([7]) > diagNE([]), "la diagonal NE debe crecer hacia el NE");
  const NE = extremos([7]);
  assert.ok(NE.s === base.s && NE.o === base.o, "la diagonal NE no crece al sur ni al oeste");
});

test("una parcela grande (dos anillos) crece más que una pequeña y varias parcelas se integran", () => {
  const una = extremos([6]), dos = extremos([6, 14]), base = extremos([]);
  assert.ok(dos.n <= una.n && una.n < base.n);
  const varias = extremos([6, 2, 0, 4]);
  assert.ok(varias.n < base.n && varias.s > base.s && varias.e > base.e && varias.o < base.o);
});

test("comprar una parcela no mueve lo ya construido dentro de la ciudad", () => {
  const a = C.capitalDe(todos(30), [6]), b = C.capitalDe(todos(30), [6, 2]);
  const clave = (o) => `${o.id}@${o.x},${o.y}`;
  const quedan = new Set(b.objs.map(clave));
  for (const o of a.objs) {
    if (o.d === "defensa" || o.d === "arrabal" || o.d === "campo" || o.mejora?.estructura === "murallas" || o.mejora?.estructura === "torres") continue;
    if (o.id.startsWith("d:sr:casa_") || o.id.startsWith("d:sv:")) continue; // casas extra de reinos avanzados
    assert.ok(quedan.has(clave(o)), `se movió o desapareció ${clave(o)}`);
  }
  assert.ok(b.objs.filter((o) => o.d === "arrabal").length > a.objs.filter((o) => o.d === "arrabal").length);
});
