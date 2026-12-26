import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/capital.ts");
const U = await jiti.import("../lib/game/clanes/ciudad.ts");
const P = await jiti.import("../lib/game/clanes/pixor.ts");

const claves = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const todos = (n) => Object.fromEntries(claves.map((k) => [k, n]));
const dentro = (px, py, f) => (((px - 960) / U.LIBRE.rx) ** 2 + ((py - 640) / U.LIBRE.ry) ** 2) <= f * f;
const choca = (a, b, m = 0) => !(a.x1 + m <= b.x0 || a.x0 - m >= b.x1 || a.y1 + m <= b.y0 || a.y0 - m >= b.y1);

test("el castillo está en el centro geométrico de la ciudad y domina la escena", () => {
  assert.deepEqual([U.CENTRO.x, U.CENTRO.y], [960, 640]);
  const c = C.capitalDe(todos(40), 6);
  const keep = c.objs.find((o) => (o.id.startsWith("x:keep:") || o.id.startsWith("c:torre:square:")) && o.x === 960 && o.d === "castillo");
  assert.ok(keep, "falta la torre del homenaje");
  assert.ok(Math.abs(keep.x - 960) <= 12, `torreón desplazado en x: ${keep.x}`);
  assert.ok(Math.abs(keep.y - 640) <= 90, `torreón lejos del centro en y: ${keep.y}`);
  // ninguna casa ni puesto está dentro de la ciudadela
  const ciudadela = U.aPx(U.CIUDADELA);
  for (const o of c.objs) if (o.d === "residencial" || o.d === "mercado") assert.ok(!(o.x > ciudadela.x0 && o.x < ciudadela.x1 && o.y > ciudadela.y0 && o.y < ciudadela.y1), `${o.id} dentro de la ciudadela`);
});

test("las manzanas del plan no pisan calles, plazas, distritos ni se pisan entre sí", () => {
  const casas = U.casasPlan();
  assert.ok(casas.length >= 5, `solo ${casas.length} manzanas`);
  const res = U.reservas();
  casas.forEach(([x, y], i) => {
    const h = U.huellaDe(x, y);
    for (const q of [[h.x0, h.y0], [h.x1, h.y0], [h.x0, h.y1], [h.x1, h.y1]]) assert.ok(dentro(q[0], q[1], 0.98), `casa ${i} sobresale del casco`);
    for (const r of res) assert.ok(!choca(h, r, 2), `casa ${i} invade una calle o distrito reservado`);
    casas.slice(i + 1).forEach(([ox, oy]) => assert.ok(!choca(h, U.huellaDe(ox, oy), 4), `casas ${i} se solapan`));
  });
});

test("una sola entrada: avenida recta del portón al castillo y puente solo sobre el foso", () => {
  for (const n of [1, 10, 20, 30, 40]) {
    const c = C.capitalDe(todos(n), 6);
    const portones = c.objs.filter((o) => o.id.startsWith("x:castle-gate:"));
    assert.ok(portones.length <= 1, `portones en nivel ${n}: ${portones.length}`);
    for (const g of portones) assert.ok(g.x >= 920 && g.x <= 1000, "el portón debe estar al sur, centrado");
    for (const b of c.objs.filter((o) => o.id.startsWith("x:moat-bridge:"))) {
      assert.ok(c.foso.length > 0, "puente sin foso en nivel " + n);
      assert.ok(Math.abs(b.x - 960) <= 40, "puente fuera del eje de la avenida");
    }
  }
});

test("no hay torres sueltas: las de muralla van en el anillo y el resto pertenece al castillo", () => {
  const c = C.capitalDe(todos(40), 6);
  const torres = c.objs.filter((o) => /castle-tower|watchtower|^c:torre:/.test(o.id));
  assert.ok(torres.length >= 8);
  for (const t of torres) assert.ok(["defensa", "castillo"].includes(t.d), `torre suelta en ${t.d}: ${t.id} ${t.x},${t.y}`);
});

test("los habitantes solo circulan por la red de calles (nodos conocidos) y nunca cruzan una casa", () => {
  const c = C.capitalDe(todos(40), 6);
  const casas = U.casasPlan().map(([x, y]) => U.huellaDe(x, y));
  for (const n of c.npcs) {
    if (n.rol === "farmer") continue; // campesinos: caminos de cultivo fuera del casco
    for (let i = 0; i < n.ruta.length; i++) {
      const a = n.ruta[i], b = n.ruta[(i + 1) % n.ruta.length];
      const caja = { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]) + 1, y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) + 1 };
      if (n.id.startsWith("guard_spear") || n.id.startsWith("guard_crossbow")) continue; // ronda de la muralla: sobre el adarve
      for (const h of casas) assert.ok(!choca(caja, h), `${n.id} atraviesa una casa: ${a} → ${b}`);
    }
  }
});

test("catálogo Pixor: todas las piezas usadas existen en disco con su hoja y orientación", () => {
  assert.equal(Object.keys(P.PIEZAS_PIXOR).length, 8);
  const sp = P.spritePixor("x:keep:128:sur");
  assert.ok(sp && sp.fila === 0 && sp.url.startsWith(P.PIXOR_BASE));
  assert.equal(P.spritePixor("x:inexistente:1"), null);
  for (const n of [1, 17, 25, 33, 40]) {
    for (const o of C.capitalDe(todos(n), 6).objs.filter((q) => q.id.startsWith("x:"))) {
      const s = P.spritePixor(o.id + (o.id.split(":").length < 4 ? ":" + (/moat-bridge/.test(o.id) ? "este" : "sur") : ""));
      assert.ok(s, `no resuelve ${o.id}`);
      assert.ok(existsSync(new URL("../public" + s.url, import.meta.url)), `falta archivo ${s.url}`);
    }
  }
});

test("Mapa y Reino se sincronizan: mismo reino con el conteo y con la lista de parcelas; ambos pasan los ids", () => {
  for (const n of [1, 10, 20, 30, 40]) {
    const a = C.capitalDe(todos(n), 3), b = C.capitalDe(todos(n), [6, 2, 0]);
    assert.equal(a.clave, b.clave);
    assert.deepEqual(a.objs.map((o) => `${o.id}@${o.x},${o.y}`), b.objs.map((o) => `${o.id}@${o.x},${o.y}`));
  }
  const reino = readFileSync(new URL("../components/game/clanes/ReinoMejoras.tsx", import.meta.url), "utf8");
  assert.match(reino, /capitalDe\(niveles, lotesIds \?\? lotes, \{ plaza, nivelClan: clan\.nivel \}\)/);
  assert.match(reino, /<EscenaReino[^>]*lotes=\{lotesIds \?\? lotes\}/);
  const mundo = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  assert.match(mundo, /lotes: number\[\]/);
  const app = readFileSync(new URL("../components/game/clanes/ClanesApp.tsx", import.meta.url), "utf8");
  assert.match(app, /lotesIds=\{panel\.terrenos\?\.\[clan\.id\]\}/);
});

test("determinismo y caché: mismas entradas, mismo resultado; la progresión cambia en cada hito", () => {
  const a = C.capitalDe(todos(30), [6, 2]), b = C.capitalDe(todos(30), [6, 2]);
  assert.deepEqual(a.objs, b.objs);
  const claves5 = [1, 10, 20, 30, 40].map((n) => C.capitalDe(todos(n), 6).clave);
  assert.equal(new Set(claves5).size, 5);
  const objs = [1, 10, 20, 30, 40].map((n) => C.capitalDe(todos(n), 6).objs.length);
  for (let i = 1; i < objs.length; i++) assert.ok(objs[i] > objs[i - 1], `sin cambio visible: ${objs}`);
});

test("muralla autotile CastleKingdom (5.0): masa continua de 3 celdas de grosor, sin hueco salvo el portón y creciente con el nivel", () => {
  const masa = (n) => C.capitalDe({ ...todos(0), murallas: n }, 0).lienzos[0]?.masa ?? [];
  assert.equal(masa(7).length, 0); // hasta el nivel 7 la muralla es empalizada
  assert.ok(masa(8).length > 400, `masa nivel 8: ${masa(8).length}`);
  const m = masa(40), set = new Set(m.map(([x, y]) => `${x},${y}`));
  // grosor: en la fila central de la muralla sur hay al menos 3 celdas seguidas en vertical, y en el costado este al menos 3 en horizontal
  const col = (x) => m.filter(([cx]) => cx === x).length, fila = (y) => m.filter(([, cy]) => cy === y).length;
  assert.ok(col(40) >= 6 && fila(40) >= 6, "muralla demasiado delgada");
  for (const [x, y] of m) assert.ok(!(y > 40 && x >= 58 && x <= 61), `masa dentro del hueco del portón ${x},${y}`);
  // continuidad: cada celda tiene un vecino por lado (sin celdas sueltas)
  for (const [x, y] of m) assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => set.has(`${x + dx},${y + dy}`)), `celda aislada ${x},${y}`);
  // ya no hay módulos Pixor de muralla sobre el anillo
  const c = C.capitalDe(todos(40), 6);
  assert.ok(!c.objs.some((o) => /^x:castle-wall:(32|48|64):/.test(o.id) && ((o.x - 960) / 790) ** 2 + ((o.y - 640) / 455) ** 2 > 0.6));
});

test("el foso es simétrico respecto al portón y no deja tramos desconectados", () => {
  for (const n of [28, 32, 36, 40]) {
    const f = C.capitalDe({ ...todos(0), murallas: n }, 0).foso;
    if (!f.length) continue;
    const set = new Set(f.map(([x, y]) => `${x},${y}`));
    // conectividad (8 vecinos): una sola componente
    const visit = new Set(); const pila = [f[0]];
    while (pila.length) { const [x, y] = pila.pop(); const k = `${x},${y}`; if (visit.has(k) || !set.has(k)) continue; visit.add(k); for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) pila.push([x + dx, y + dy]); }
    assert.equal(visit.size, set.size, `foso desconectado en nivel ${n}: ${visit.size}/${set.size}`);
    const izq = f.filter(([x]) => x < 60).length, der = f.filter(([x]) => x >= 60).length;
    assert.ok(Math.abs(izq - der) <= Math.max(6, f.length * 0.12), `foso asimétrico en nivel ${n}: ${izq} vs ${der}`);
  }
});

test("el castillo suma dos torres principales laterales al torreón desde la ciudadela", () => {
  const c = C.capitalDe(todos(30), 6);
  // 6.1: las dos torres redondas de la fachada del palacio flanquean al homenaje (sustituyen a las cónicas Pixor).
  const lat = c.objs.filter((o) => o.d === "castillo" && /^c:torre:round:/.test(o.id) && Math.abs(o.x - 960) > 60 && Math.abs(o.x - 960) < 150 && o.y > 680 && o.y < 730);
  assert.equal(lat.length, 2);
});
