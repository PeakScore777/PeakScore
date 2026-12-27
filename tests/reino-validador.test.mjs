import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

// Royal Kingdom 6.0: validador arquitectónico (reglas funcionales) y planificador de extensión territorial.
// Son pruebas unitarias y de integración sobre el modelo (capitalDe): NO son capturas ni validación en navegador.
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/capital.ts");
const V = await jiti.import("../lib/game/clanes/validador.ts");
const X = await jiti.import("../lib/game/clanes/extension.ts");
const TR = await jiti.import("../lib/game/clanes/territorio-reino.ts");

const CL = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const todos = (n) => Object.fromEntries(CL.map((k) => [k, n]));
const cap = (n, lotes) => C.capitalDe(todos(n), lotes, { nivelClan: n });

// ---------- Reglas, una por una, con piezas sintéticas ----------
const env0 = (suelos = [], foso = []) => V.entorno({ suelos, foso });
const probar = (o, suelos = [], foso = [], otros = []) => V.validarObjeto(o, { suelos, foso }, env0(suelos, foso), otros);
const calle = (x0, y0, x1, y1) => ({ id: "tierra", celdas: Array.from({ length: (x1 - x0 + 1) * (y1 - y0 + 1) }, (_, i) => [x0 + (i % (x1 - x0 + 1)), y0 + Math.floor(i / (x1 - x0 + 1))]) });

test("el molino solo va en el distrito agrícola y entre campos de cultivo", () => {
  const campo = { id: "cultivo", celdas: Array.from({ length: 15 * 15 }, (_, i) => [10 + (i % 15), 10 + Math.floor(i / 15)]) };
  assert.equal(probar({ id: "v:village-windmill", x: 18 * 16, y: 18 * 16, d: "agricola" }, [campo]), null);
  assert.equal(probar({ id: "v:village-windmill", x: 18 * 16, y: 18 * 16, d: "mercado" }, [campo])?.regla, "distrito", "un molino junto a la panadería del mercado");
  assert.equal(probar({ id: "v:village-windmill", x: 18 * 16, y: 18 * 16, d: "taller" }, [campo])?.regla, "distrito", "un molino en la herrería");
  assert.equal(probar({ id: "v:village-windmill", x: 60 * 16, y: 60 * 16, d: "agricola" })?.regla, "molino-sin-campos", "un molino sin campos alrededor");
});

test("un puente solo existe sobre agua y une dos orillas", () => {
  const agua = [[20, 10], [20, 11], [20, 12]];
  assert.equal(probar({ id: "puente", x: 20 * 16 + 8, y: 11 * 16 + 8, d: "defensa" }, [], agua), null);
  assert.equal(probar({ id: "puente", x: 40 * 16, y: 40 * 16, d: "defensa" })?.regla, "puente-sin-agua", "puente en una granja, sin agua");
  // dos charcos separados por tierra: el puente no une dos orillas de un mismo cauce
  const partido = [[20, 8], [20, 10], [20, 11], [20, 12]];
  assert.equal(probar({ id: "puente", x: 20 * 16 + 8, y: 11 * 16 + 8, d: "defensa" }, [], partido)?.regla, "puente-sin-orilla");
});

test("una escalera necesita desnivel: solo en el castillo o la muralla", () => {
  for (const d of ["residencial", "agricola", "barrio", "mercado"]) assert.ok(["distrito", "escalera-sin-desnivel"].includes(probar({ id: "k:stairs_stone", x: 300, y: 300, d })?.regla), `escalera aceptada en ${d}`);
  assert.equal(probar({ id: "k:stairs_stone", x: 300, y: 300, d: "castillo" }), null);
});

test("la puerta de muralla solo va en el perímetro; nunca en granjas ni barrios", () => {
  assert.ok(probar({ id: "p:porton_empalizada", x: 400, y: 600, d: "agricola" }), "puerta de muralla en una granja");
  assert.ok(probar({ id: "p:porton_empalizada", x: 400, y: 600, d: "barrio" }), "puerta de muralla en un barrio");
  assert.equal(probar({ id: "k:palisade_gate", x: 400, y: 600, d: "agricola" }), null, "el portón de empalizada sí sirve a un cercado agrícola");
});

test("la forja no va en una plaza residencial ni en un barrio; el cuartel solo en distrito militar", () => {
  assert.equal(probar({ id: "v:village-blacksmith", x: 300, y: 300, d: "residencial" })?.regla, "distrito");
  assert.equal(probar({ id: "m:forja", x: 300, y: 300, d: "plaza" })?.regla, "distrito");
  assert.equal(probar({ id: "m:casa_hay_2", x: 300, y: 300, d: "residencial", fn: "cuartel" })?.regla, "distrito");
});

test("una casa necesita calle al frente (sur), no puede reflejarse y dos edificios no se solapan", () => {
  const casa = { id: "m:casa_hay_1", x: 320, y: 320, d: "barrio" };
  assert.equal(probar(casa, [calle(18, 20, 24, 20)]), null);
  assert.equal(probar(casa)?.regla, "sin-acceso", "casa sin calle");
  assert.equal(probar({ ...casa, espejo: true }, [calle(18, 20, 24, 20)])?.regla, "reflejo");
  const vecina = { fn: "vivienda", huella: V.huellaPieza("m:casa_hay_1", 330, 320), id: "m:casa_hay_1" };
  assert.equal(probar(casa, [calle(18, 20, 24, 20)], [], [vecina])?.regla, "solape");
});

test("un carro o un puesto no tapa la puerta; una torre defensiva suelta no va en un barrio", () => {
  const casa = { id: "m:casa_hay_1", x: 320, y: 320, d: "barrio" };
  const carro = { fn: "carro", huella: V.huellaPieza("v:village-cart", 320, 336), id: "v:village-cart" };
  assert.equal(probar(casa, [calle(18, 20, 24, 20)], [], [carro])?.regla, "puerta-bloqueada");
  assert.ok(probar({ id: "x:watchtower:64", x: 500, y: 500, d: "barrio" }), "torre defensiva dentro de un barrio");
});

// ---------- La ciudad completa: cada escenario pasa el validador con 0 violaciones ----------
const ESCENARIOS = [
  ["nivel 1", 1, 0], ["nivel 10", 10, 0], ["nivel 20", 20, 0], ["nivel 30", 30, 0], ["nivel 40", 40, 0],
  ["nivel 40 + 1 parcela", 40, [6]], ["nivel 40 + 6 parcelas", 40, [6, 2, 0, 4, 7, 3]],
  ["nivel 20 + norte", 20, [6]], ["nivel 20 + sur", 20, [2]], ["nivel 20 + este", 20, [0]], ["nivel 20 + oeste", 20, [4]],
  ["nivel 30 + diagonal NE", 30, [7]], ["nivel 30 + diagonal SO", 30, [3]],
  ["nivel 40 + anillo exterior", 40, [6, 14]], ["nivel 40 + 16 parcelas", 40, Array.from({ length: 16 }, (_, i) => i)],
  ["nivel 10 + parcela suelta del anillo exterior (sin vecina del anillo interior)", 10, [14]],
];
for (const [nombre, n, lotes] of ESCENARIOS) {
  test(`validador: ${nombre} no tiene violaciones arquitectónicas`, () => {
    const c = cap(n, lotes);
    const v = V.auditar(c);
    assert.deepEqual(v.map((q) => `${q.regla}|${q.id}|${q.d}|${q.x},${q.y}`), []);
    assert.equal(c.ajustados, 0);
  });
}

test("la ciudad base no tiene molinos fuera del distrito agrícola ni puentes sin foso, en ningún nivel", () => {
  for (const n of [1, 5, 10, 20, 30, 40]) for (const lotes of [0, [6, 2, 0, 4]]) {
    const c = cap(n, lotes);
    for (const o of c.objs) if (V.funcionDe(o) === "molino") assert.equal(o.d, "agricola", `molino en ${o.d} (nivel ${n})`);
    for (const o of c.objs) if (V.funcionDe(o) === "puente") assert.ok(c.foso.length > 0, `puente sin foso (nivel ${n})`);
    // ninguna escalera ni puerta de muralla suelta en distritos de vida civil
    for (const o of c.objs) {
      const f = V.funcionDe(o);
      if (f === "escalera") assert.ok(o.d === "castillo" || o.d === "defensa", `escalera en ${o.d}`);
      if (f === "puerta_muralla") assert.equal(o.d, "defensa");
    }
  }
});

test("el mercado: la panadería solo está en el distrito del mercado y ningún puesto tapa una avenida", () => {
  for (const n of [18, 30, 40]) {
    const c = cap(n, 0);
    for (const o of c.objs) if (V.funcionDe(o) === "panaderia") assert.equal(o.d, "mercado");
    // la avenida del portón (x 58..61) queda libre de puestos
    for (const o of c.objs) if (V.funcionDe(o) === "puesto") assert.ok(o.x < 58 * 16 || o.x > 62 * 16, `puesto en la avenida: ${o.x},${o.y}`);
  }
});

test("la forja pertenece al distrito industrial, nunca a uno residencial", () => {
  for (const n of [10, 25, 40]) for (const lotes of [0, [0, 2, 4, 6]]) {
    for (const o of cap(n, lotes).objs) if (V.funcionDe(o) === "forja") assert.equal(o.d, "taller", `forja en ${o.d}`);
  }
});

// ---------- Planificador de extensión ----------
test("el planificador es determinista: mismas parcelas y nivel, misma ciudad", () => {
  const a = JSON.stringify(cap(30, [6, 2, 4]).objs), b = JSON.stringify(cap(30, [6, 2, 4]).objs);
  assert.equal(a, b);
  const sa = cap(30, [6, 2, 4]).urbanismo.stats, sb = cap(30, [6, 2, 4]).urbanismo.stats;
  assert.deepEqual(sa, sb);
});

test("la extensión conecta todas sus calles con la ciudad y construye solares de verdad", () => {
  for (const [n, lotes] of [[10, [2]], [20, [0, 2]], [40, [6, 2, 0, 4]], [40, [6, 2, 0, 4, 7, 3]]]) {
    const c = cap(n, lotes), u = c.urbanismo;
    assert.ok(u, "sin plan de extensión");
    assert.equal(u.stats.conectadas, true, `calles sin conexión (nivel ${n}, ${lotes})`);
    assert.ok(u.stats.solares >= 6 * lotes.length && u.stats.edificados >= 5 * lotes.length, `${JSON.stringify(u.stats)}`);
    assert.deepEqual(u.stats.rechazados, {}, `el validador rechazó piezas que el planificador quiso colocar: ${JSON.stringify(u.stats.rechazados)}`);
    assert.ok(u.rutas.length >= lotes.length, "falta la troncal de alguna parcela");
  }
});

test("la ciudad crece con el nivel sin llenarse: nunca se edifica todo y lo que ya estaba no se mueve", () => {
  const lotes = [6, 2, 0, 4];
  let previo = null;
  for (const n of [5, 15, 25, 40]) {
    const c = cap(n, lotes), u = c.urbanismo.stats;
    assert.ok(u.edificados < u.solares, `nivel ${n}: la ciudad se llenó (${u.edificados}/${u.solares})`);
    assert.ok(u.edificados >= 0.25 * u.solares, `nivel ${n}: casi nada edificado (${u.edificados}/${u.solares})`);
    if (previo) assert.ok(u.edificados >= previo, `nivel ${n}: la ciudad retrocede`);
    previo = u.edificados;
  }
  // un solar edificado en un nivel sigue ocupado por un edificio en el siguiente (aunque suba de clase de casa)
  const sitio = (c) => new Set(c.objs.filter((o) => o.ext && V.funcionDe(o) === "vivienda").map((o) => `${Math.round(o.x / 80)},${Math.round(o.y / 16)}`));
  const a = sitio(cap(20, lotes)), b = sitio(cap(40, lotes));
  let faltan = 0; for (const k of a) if (!b.has(k)) faltan++;
  assert.ok(faltan <= 0.1 * a.size, `${faltan} de ${a.size} casas cambiaron de solar al subir de nivel`);
});

test("clases de vivienda: en el nivel 40 las casas humildes no dominan, y en el nivel 5 solo hay humildes", () => {
  const clase = (o) => V.META[o.id]?.clase;
  const casas = (c) => c.objs.filter((o) => o.ext && V.funcionDe(o) === "vivienda");
  const alto = casas(cap(40, [6, 2, 4, 0, 7, 3]));
  assert.ok(alto.length >= 20, `pocas casas: ${alto.length}`);
  const humildes = alto.filter((o) => clase(o) === "I").length / alto.length;
  assert.ok(humildes <= 0.2, `casas humildes en nivel 40: ${(100 * humildes).toFixed(0)} %`);
  assert.ok(alto.filter((o) => clase(o) === "III").length >= 0.25 * alto.length, "faltan casas de clase III");
  const bajo = casas(cap(5, [6, 2]));
  assert.ok(bajo.length >= 4);
  assert.ok(bajo.filter((o) => clase(o) === "I").length >= 0.7 * bajo.length, "en el nivel 5 la mayoría de casas debería ser humilde");
  assert.equal(bajo.filter((o) => clase(o) === "III").length, 0);
  // ninguna casa se refleja
  for (const o of alto) assert.ok(!o.espejo, `casa reflejada: ${o.id}`);
});

test("cada parcela tiene la vocación de su dirección y la ciudad la refleja", () => {
  const c = cap(40, [0, 1, 2, 3, 4, 5, 6, 7]);
  const por = {};
  for (const o of c.objs) if (o.ext) por[o.d] = (por[o.d] ?? 0) + 1;
  for (const d of ["agricola", "barrio", "mercado", "militar", "taller"]) assert.ok(por[d] > 0, `ningún objeto de la extensión en el distrito ${d}: ${JSON.stringify(por)}`);
  // los campos de cultivo solo aparecen en parcelas agrícolas (este y oeste) o como huertos de solares sin edificar
  assert.equal(TR.vocacionDe(0), "agricola"); assert.equal(TR.vocacionDe(4), "agricola");
  assert.equal(TR.vocacionDe(6), "noble"); assert.equal(TR.vocacionDe(2), "residencial");
  // y los molinos están en el distrito agrícola junto a campos (lo comprueba el validador); aquí además hay al menos uno
  assert.ok(c.objs.some((o) => V.funcionDe(o) === "molino" && o.d === "agricola"), "ninguna parcela agrícola construyó su molino");
});

test("los cultivos solo existen en parcelas agrícolas y los patios urbanos son jardines", () => {
  const c = cap(40, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.ok(c.T, "la extensión necesita un territorio real");
  const T = c.T;
  const celdasDe = (s) => s.celdas.map(([x, y]) => {
    const k = (y - T.y0) * T.w + (x - T.x0);
    return { x, y, lote: T.lote[k] };
  });
  const cosechas = c.suelos.filter((s) => s.id === "cultivo").flatMap(celdasDe);
  const jardines = c.suelos.filter((s) => s.id === "jardin").flatMap(celdasDe);
  assert.ok(cosechas.length > 0, "las parcelas agrícolas deben tener campos");
  assert.ok(jardines.length > 0, "los barrios residenciales deben tener patios verdes");
  for (const q of cosechas) {
    assert.ok(q.lote >= 0, `campo fuera de parcela comprada en ${q.x},${q.y}`);
    assert.equal(TR.vocacionDe(q.lote), "agricola", `cosecha fuera de distrito agrícola: parcela ${q.lote}`);
  }
  for (const q of jardines) {
    // 6.2: el jardín comunitario del reino base (barrio oeste) es césped con flores dentro del mapa base; fuera de él, todo jardín pertenece a una parcela comprada.
    const enBase = q.x >= 0 && q.y >= 0 && q.x < C.CW / C.CELDA && q.y < C.CH / C.CELDA;
    assert.ok(q.lote >= 0 || enBase, `jardín fuera de parcela comprada y del reino base en ${q.x},${q.y}`);
    if (q.lote >= 0) assert.notEqual(TR.vocacionDe(q.lote), "agricola", `un campo agrícola fue clasificado como jardín urbano: parcela ${q.lote}`);
  }
});

test("pesos de clase: suman 1 y suben con el nivel", () => {
  for (const voc of ["agricola", "militar", "residencial", "comercial", "noble", "industrial"]) for (const nm of [0, 10, 20, 30, 40]) {
    const w = X.pesosClase(nm, voc);
    assert.ok(Math.abs(w[0] + w[1] + w[2] - 1) < 1e-9, `${voc} ${nm}: ${w}`);
    assert.ok(w.every((v) => v >= 0));
  }
  assert.ok(X.pesosClase(40, "noble")[2] > X.pesosClase(40, "residencial")[2]);
  assert.ok(X.pesosClase(40, "residencial")[0] < X.pesosClase(5, "residencial")[0]);
});

// ---------- Territorio: la muralla sigue la unión real de las parcelas ----------
test("el contorno amurallado envuelve todo el terreno comprado, sin muros internos entre parcelas contiguas", () => {
  for (const lotes of [[6, 2, 0, 4, 7, 3], [0, 1], [6, 14], [5, 7]]) {
    const c = cap(40, lotes), T = c.T;
    const muro = c.lienzos.find((l) => l.d === "defensa");
    const set = new Set(muro.masa.map(([x, y]) => `${x},${y}`));
    // 1) el territorio es una sola pieza conexa de celdas y ningún lote queda fuera
    for (const id of lotes) assert.ok(T.lotes.find((l) => l.id === id)?.celdas > 100 || T.aislados.includes(id), `la parcela ${id} no ganó terreno`);
    // 2) ningún muro dentro del territorio (a más de 8 celdas del borde): no hay fronteras internas
    for (const k of set) {
      const [x, y] = k.split(",").map(Number);
      const i = (y - T.y0) * T.w + (x - T.x0);
      if (i >= 0 && i < T.dentro.length && T.dentro[i]) assert.ok(T.dIn[i] <= 8, `muro interno en ${x},${y} (a ${T.dIn[i]} celdas del borde)`);
    }
    // 3) todo el contorno está amurallado: cada celda del borde tiene muro a ≤ 5 celdas
    let borde = 0, sinMuro = 0;
    for (let y = T.y0; y < T.y0 + T.h; y += 2) for (let x = T.x0; x < T.x0 + T.w; x += 2) {
      const i = (y - T.y0) * T.w + (x - T.x0);
      if (!T.dentro[i] || T.dIn[i] > 1.5) continue;
      // el hueco del portón del sur es la única abertura
      if (x >= C.HUECO.x0 - 1 && x <= C.HUECO.x1 + 1 && y > 40) continue;
      borde++;
      let ok = false;
      for (let dy = -5; dy <= 5 && !ok; dy++) for (let dx = -5; dx <= 5; dx++) if (set.has(`${x + dx},${y + dy}`)) { ok = true; break; }
      if (!ok) sinMuro++;
    }
    assert.ok(borde > 40 && sinMuro === 0, `${sinMuro} de ${borde} celdas del borde sin muralla (parcelas ${lotes})`);
  }
});

test("el foso, la muralla exterior y el camino de ronda siguen el mismo contorno que la muralla", () => {
  const c = cap(40, [6, 2, 0, 4, 7, 3]), T = c.T;
  for (const [x, y] of c.foso) {
    const i = (y - T.y0) * T.w + (x - T.x0);
    if (i < 0 || i >= T.dentro.length) continue;
    assert.ok(T.dOut[i] <= 10, `foso lejos del territorio: ${x},${y}`);
  }
  assert.ok(c.foso.length > 300);
});

test("una parcela comprada en el sur mueve el portón al nuevo borde y la avenida lo une con la plaza", () => {
  const base = cap(40, 0), sur = cap(40, [2]);
  assert.ok(sur.yPorton > base.yPorton + 160, `portón: ${base.yPorton} → ${sur.yPorton}`);
  const puente = sur.objs.find((o) => o.id === "puente");
  assert.ok(puente && puente.y > base.yPorton + 100, "el puente debe estar ante el nuevo portón");
});

test("la rejilla de la escena crece con las parcelas y siempre contiene el núcleo original", () => {
  const base = cap(40, 0).rejilla, seis = cap(40, [6, 2, 0, 4, 7, 3]).rejilla;
  assert.deepEqual(base, { x0: 0, y0: 0, x1: 1920, y1: 1280 });
  assert.ok(seis.x0 < 0 && seis.y0 < 0 && seis.x1 > 1920 && seis.y1 > 1280);
});

test("las parcelas no contiguas (anillo exterior sin su vecina) no rompen la capital", () => {
  const c = cap(20, [14]);
  assert.ok(c.objs.length > 100);
  assert.deepEqual(V.auditar(c), []);
});
