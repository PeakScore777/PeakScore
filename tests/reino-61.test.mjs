// Royal Kingdom 6.1: murallas con volumen, escala, navegación sin atravesar edificios, animales y variantes por clan.
import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/capital.ts");
const M = await jiti.import("../lib/game/clanes/muralla-geometria.ts");
const E = await jiti.import("../lib/game/clanes/escala-visual.ts");
const N = await jiti.import("../lib/game/clanes/navegacion.ts");
const V = await jiti.import("../lib/game/clanes/validador.ts");

const CL = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const todos = (n) => Object.fromEntries(CL.map((k) => [k, n]));
const idsLotes = (n) => [6, 2, 0, 4, 7, 3, 1, 5].slice(0, n);
const navDe = (c) => N.navegacionDe({ objs: c.objs, lienzos: c.lienzos, bloques: c.bloques, foso: c.foso, suelos: c.suelos, rejilla: c.rejilla });

// ---------- murallas ----------
test("muralla: volumen real (cara, repisa y parapeto), grosor de al menos dos celdas y anillo continuo", () => {
  for (const [nivel, lotes] of [[30, 0], [40, 0], [40, 6]]) {
    const c = C.capitalDe(todos(nivel), idsLotes(lotes));
    const ext = c.lienzos.find((l) => l.d === "defensa");
    assert.ok(ext && ext.muro.length > 120 && ext.ronda.length > 40, `nivel ${nivel}: muro ${ext?.muro.length}, ronda ${ext?.ronda.length}`);
    const p = M.PERFILES_MURO[0];
    assert.ok(p.cara >= 16 && p.repisa >= 4 && p.parapeto >= 10, "perfil de la muralla exterior");
    assert.ok(M.alturaTotalMuro(p) > 32, "la muralla es más alta que una casa baja");
    // el muro es la banda de piedra: nunca una alfombra (sin celdas aisladas) y con caras visibles al sur.
    const cs = M.celdasMuro(ext.muro);
    assert.ok(M.celdasConCara(cs).length > 40, "cara frontal visible");
    const set = new Set(ext.muro.map(([x, y]) => `${x},${y}`));
    const visto = new Set(), pila = [ext.muro[0]];
    while (pila.length) { const [x, y] = pila.pop(); const k = `${x},${y}`; if (visto.has(k) || !set.has(k)) continue; visto.add(k); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) pila.push([x + dx, y + dy]); }
    assert.equal(visto.size, set.size, `la muralla del nivel ${nivel} tiene tramos desconectados`);
    // una sola puerta: el hueco del portón es el único lugar donde el anillo se abre
    assert.ok(!ext.muro.some(([x, y]) => x >= 58 && x <= 61 && y > 40), "el paso del portón queda libre de muro");
  }
});

test("muralla: la segunda muralla es más baja y el palacio usa perfiles propios", () => {
  assert.ok(M.alturaTotalMuro(M.PERFILES_MURO[1]) < M.alturaTotalMuro(M.PERFILES_MURO[0]));
  assert.ok(M.PERFILES_MURO.length >= 4);
  const c = C.capitalDe(todos(40), 0);
  assert.equal(c.lienzos.filter((l) => l.d === "defensa").length, 2);
  assert.ok(c.bloques.filter((b) => b.d === "castillo").length >= 3, "palacio con volúmenes");
});

// ---------- escala ----------
test("escala: habitantes del tamaño de una persona, más bajos que la puerta de una casa", () => {
  for (const rol of ["child", "elder", "guard", "hero", "king", "queen", "prince", "noble_lord", "jester", "knight_captain", "farmer", "desconocido"]) {
    const h = E.alturaDeRol(rol);
    assert.ok(h <= E.PUERTA_CASA, `${rol}: ${h} px supera la puerta (${E.PUERTA_CASA})`);
    assert.ok(h >= 6, `${rol}: ${h} px es demasiado pequeño`);
  }
  assert.ok(E.alturaDeRol("child") < E.alturaDeRol("guard"));
  // la familia de sprites grandes (vecinos 48×64) y la corte (16×32) terminan con la misma altura visible
  assert.ok(Math.abs(E.NATIVO.vecino * E.escalaHabitante("vecino", "guard") - E.NATIVO.corte * E.escalaHabitante("corte", "guard")) < 0.01);
});

test("escala: cada especie con su tamaño; el caballo supera a una persona sin ser gigante", () => {
  const h = (e) => E.ESPECIES[e].nativo * E.escalaEspecie(e);
  assert.ok(h("chicken") < h("cat") && h("cat") < h("dog") && h("dog") < h("horse"));
  assert.ok(h("chicken") <= 5 && h("cat") <= 6 && h("dog") <= 8);
  assert.ok(h("horse") > E.ALTURA_ADULTO && h("horse") < E.ALTURA_ADULTO * 2, `caballo ${h("horse")}`);
  for (const e of Object.values(E.ESPECIES)) assert.ok(e.pivote[0] > 0 && e.pivote[1] > e.nativo * 0.5, "pivote en los pies");
  assert.ok(E.ALTURA_VIVIENDA.I < E.ALTURA_VIVIENDA.II && E.ALTURA_VIVIENDA.II < E.ALTURA_VIVIENDA.III);
});

// ---------- navegación ----------
test("navegación: ningún tramo de ruta de un habitante cruza edificios, muros, torres ni agua", () => {
  for (const [nivel, lotes] of [[30, 0], [40, 0], [40, 6]]) {
    const c = C.capitalDe(todos(nivel), idsLotes(lotes));
    const nav = navDe(c);
    let moviles = 0;
    for (const n of c.npcs) {
      const r = n.ruta;
      assert.ok(r.length >= 2, `${n.id}: ruta vacía`);
      if (r.some((p, i) => i && (p[0] !== r[0][0] || p[1] !== r[0][1]))) moviles++;
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), pasos = Math.max(1, Math.ceil(L / 2));
        for (let s = 0; s <= pasos; s++) {
          const x = a[0] + ((b[0] - a[0]) * s) / pasos, y = a[1] + ((b[1] - a[1]) * s) / pasos;
          assert.ok(N.transitable(nav, x, y), `nivel ${nivel}+${lotes}: ${n.id} pisa terreno bloqueado en ${Math.round(x)},${Math.round(y)}`);
        }
      }
      // las paradas siguen apuntando a puntos de la ruta
      for (const q of n.paradas) assert.ok(q.i >= 0 && q.i < r.length, `${n.id}: parada fuera de la ruta`);
    }
    assert.ok(moviles >= c.npcs.length * 0.6, `nivel ${nivel}+${lotes}: demasiados habitantes quietos (${moviles}/${c.npcs.length})`);
  }
});

test("navegación: nadie pisa la huella de una vivienda o un edificio de la biblioteca", () => {
  const c = C.capitalDe(todos(40), idsLotes(6));
  const casas = c.objs.filter((o) => ["vivienda", "taberna", "forja", "cuartel", "granero", "molino"].includes(V.funcionDe(o)) && V.metaDe(o.id)).map((o) => V.huellaPieza(o.id, o.x, o.y, o.e));
  assert.ok(casas.length > 10, `${casas.length} edificios`);
  for (const n of c.npcs) for (let i = 0; i < n.ruta.length; i++) {
    const a = n.ruta[i], b = n.ruta[(i + 1) % n.ruta.length];
    const pasos = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let s = 0; s <= pasos; s++) {
      const x = a[0] + ((b[0] - a[0]) * s) / pasos, y = a[1] + ((b[1] - a[1]) * s) / pasos;
      for (const h of casas) assert.ok(!(x > h.x0 + 1 && x < h.x1 - 1 && y > h.y0 + 1 && y < h.y1 - 2), `${n.id} atraviesa un edificio en ${Math.round(x)},${Math.round(y)}`);
    }
  }
});

test("navegación: A* rodea un obstáculo y se detiene si no hay camino", () => {
  const nav = N.navegacionDe({ objs: [], lienzos: [], bloques: [{ x0: 4, y0: 0, x1: 5, y1: 7 }], foso: [], suelos: [], rejilla: { x0: 0, y0: 0, x1: 320, y1: 240 } });
  assert.ok(!N.lineaLibre(nav, [20, 60], [140, 60]), "el bloque corta el camino recto");
  const r = N.rutaA(nav, [20, 60], [140, 60]);
  assert.ok(r && r.length >= 3, "debe rodear el bloque");
  for (let i = 0; i + 1 < r.length; i++) assert.ok(N.lineaLibre(nav, r[i], r[i + 1]));
  // la meta queda encerrada en un recinto de bloques: no hay camino y la ruta segura deja al habitante quieto
  const cerrado = N.navegacionDe({ objs: [], lienzos: [], bloques: [{ x0: 28, y0: 22, x1: 35, y1: 23 }, { x0: 28, y0: 28, x1: 35, y1: 29 }, { x0: 28, y0: 22, x1: 29, y1: 29 }, { x0: 34, y0: 22, x1: 35, y1: 29 }], foso: [], suelos: [], rejilla: { x0: 0, y0: 0, x1: 640, y1: 480 } });
  assert.equal(N.rutaA(cerrado, [100, 100], [504, 408]), null);
});

test("animales: sus recorridos están en terreno libre y nunca cruzan agua ni edificios", () => {
  const c = C.capitalDe(todos(40), idsLotes(6));
  const nav = navDe(c);
  assert.ok(c.fauna.length > 0);
  let conRuta = 0;
  for (const an of c.fauna) {
    assert.ok(N.transitable(nav, an.x, an.y), `${an.id} (${an.especie}) nace en terreno bloqueado ${an.x},${an.y}`);
    if (!an.ruta) continue;
    conRuta++;
    for (let i = 0; i < an.ruta.length; i++) {
      const a = an.ruta[i], b = an.ruta[(i + 1) % an.ruta.length];
      assert.ok(N.lineaLibre(nav, a, b), `${an.id} cruza algo entre ${a} y ${b}`);
    }
  }
  assert.ok(conRuta >= c.fauna.length * 0.5, "los animales se mueven");
});

// ---------- variantes por clan ----------
test("estilo de reino: determinista por clan y distinto entre clanes", () => {
  const plazas = [[400, 300], [1300, 900], [2500, 1700], [3100, 400], [700, 2800], [1900, 2300], [2800, 3100], [500, 1500]].map(([x, y]) => ({ x, y }));
  const firma = (p) => { const c = C.capitalDe(todos(40), idsLotes(6), { plaza: p, nivelClan: 40 }); return c.suelos.map((s) => `${s.id}:${s.celdas.length}`).join("|") + "#" + c.objs.filter((o) => o.id.startsWith("c:torre:")).map((o) => o.id).join(","); };
  const a = plazas.map(firma), b = plazas.map(firma);
  assert.deepEqual(a, b, "mismo clan, misma ciudad");
  assert.ok(new Set(a).size >= 4, `solo ${new Set(a).size} variantes entre 8 clanes`);
});
