import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";

// Royal Kingdom 6.2: NPC civiles, fauna, casas, apoyo de objetos, jardines vs cultivos. Son pruebas sobre el modelo y sobre los PNG reales
// (siluetas opacas medidas con sharp); NO son capturas del navegador.
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const require = createRequire(import.meta.url);
const sharp = require("sharp");
const C = await jiti.import("../lib/game/clanes/capital.ts");
const E = await jiti.import("../lib/game/clanes/escala-visual.ts");
const S = await jiti.import("../lib/game/clanes/siluetas.ts");
const A = await jiti.import("../lib/game/clanes/apoyos.ts");
const N = await jiti.import("../lib/game/clanes/navegacion.ts");
const V = await jiti.import("../lib/game/clanes/validador.ts");
const TR = await jiti.import("../lib/game/clanes/territorio-reino.ts");
const PUB = new URL("../public", import.meta.url).pathname;
const M = JSON.parse(readFileSync(PUB + "/game/el-dorado/manifest.json", "utf8"));
const CL = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const todos = (n) => Object.fromEntries(CL.map((k) => [k, n]));
const cap = (n, lotes) => C.capitalDe(todos(n), lotes, { nivelClan: n });
const ESCENARIOS = [[], [6, 2, 0, 4], [0, 1, 2, 3, 4, 5, 6, 7], [6, 14], [5, 7]];
const raw = async (f) => { const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height }; };

// ---------- Siluetas: las tablas cacheadas coinciden con los PNG ----------
test("las siluetas de los vecinos (todas las hojas, direcciones y cuadros) coinciden con las tablas cacheadas", async () => {
  for (const [rol, meta] of Object.entries(M.vecinos)) {
    let alto = 0, pie = 0;
    for (const pose of [meta.idle, meta.walk]) for (const f of Object.values(pose.dirs)) {
      const im = await raw(PUB + f), celdas = Array.from({ length: pose.frames }, (_, i) => [i, 0]);
      const s = S.medirHoja(im.data, im.w, pose.fw, pose.fh, celdas);
      alto = Math.max(alto, s.alto); pie = Math.max(pie, s.pie);
    }
    assert.ok(Math.abs(alto - S.SIL_VECINO[rol].alto) <= 1, `${rol}: alto medido ${alto} vs tabla ${S.SIL_VECINO[rol].alto}`);
    assert.ok(Math.abs(pie - S.SIL_VECINO[rol].pie) <= 1, `${rol}: pie medido ${pie} vs tabla ${S.SIL_VECINO[rol].pie}`);
  }
});

test("la fauna: alto de perfil y suelo medidos sobre la hoja real coinciden con la tabla", async () => {
  for (const [esp, t] of Object.entries(S.SIL_FAUNA)) {
    const meta = M.fauna[esp], im = await raw(PUB + meta.image);
    for (const an of ["idle", "walk"]) for (const dir of ["left", "right"]) {
      const fila = meta.anims[an].rows[dir], celdas = Array.from({ length: meta.anims[an].frames }, (_, i) => [i, fila]);
      const s = S.medirHoja(im.data, im.w, meta.fw, meta.fh, celdas);
      assert.ok(s.alto >= t.alto - 3 && s.alto <= t.alto + 3, `${esp} ${an} ${dir}: alto ${s.alto} vs tabla ${t.alto}`);
      assert.ok(Math.abs(s.pie - t.pivote[1]) <= 2, `${esp} ${an} ${dir}: suelo ${s.pie} vs pivote ${t.pivote[1]}`);
    }
  }
});

test("las casas Serene y de paja miden lo que dice la tabla de siluetas", async () => {
  for (const color of ["roja", "azul", "verde"]) for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const im = await raw(`${PUB}/game/el-dorado/serene/casa_${color}_${n}.png`);
    const s = S.medirHoja(im.data, im.w, im.w, im.h, [[0, 0]]);
    assert.ok(Math.abs(s.ancho - S.SIL_SERENE[n].w) <= 1 && Math.abs(s.alto - S.SIL_SERENE[n].h) <= 12, `casa_${color}_${n}: ${s.ancho}×${s.alto}`);
  }
});

test("MARGEN_INFERIOR coincide con el PNG real (edificios de aldea, deco y kit del reino)", async () => {
  const comprobar = async (id, file, fw, fh) => {
    const im = await raw(file), s = S.medirHoja(im.data, im.w, im.w, Math.min(fh, im.h), [[0, 0]]);
    const margen = Math.min(fh, im.h) - s.pie;
    assert.ok(Math.abs(margen - (A.MARGEN_INFERIOR[id] ?? 0)) <= 1, `${id}: margen real ${margen} vs tabla ${A.MARGEN_INFERIOR[id] ?? 0}`);
  };
  for (const k of ["barn", "chapel", "inn", "well", "house_small_red", "market_stall_bread", "shop_bakery"]) { const v = M.village.buildings[k]; await comprobar("b:" + k, PUB + v.image, v.w, v.h); }
  for (const k of ["sv:tree_oak", "sv:crate", "sv:cart", "sv:stump", "sv:bush_green", "sr:arbol_1"]) { const v = M.deco[k]; await comprobar("d:" + k, PUB + v.image, v.w, v.h); }
  // los más altos de la tabla (≥ 5 px) existen y son los que se esperaban
  assert.ok(A.MARGEN_INFERIOR["b:barn"] >= 5 && A.MARGEN_INFERIOR["b:inn"] >= 5 && A.MARGEN_INFERIOR["m:flores_rojas_c"] >= 10);
  assert.equal(A.hundirApoyo("b:barn", 0.3), 3);
});

// ---------- NPC: solo civiles, misma altura de adulto, pies en el suelo ----------
test("todos los habitantes de todos los escenarios usan una familia civil existente en el manifiesto", () => {
  for (const lotes of ESCENARIOS) {
    const c = cap(40, lotes);
    assert.ok(c.npcs.length >= 30);
    for (const npc of c.npcs) {
      const traje = E.trajeCivil(npc.rol);
      assert.ok(E.FAMILIAS_CIVILES.includes(traje), `${npc.rol} -> ${traje}`);
      assert.ok(M.vecinos[traje], `${traje} no está en el manifiesto de vecinos`);
      assert.notEqual(npc.sprite, "corte", `${npc.id} sigue usando un personaje de la corte`);
    }
  }
});

test("un adulto mide lo mismo (px visibles) en TODAS las hojas, direcciones y cuadros; el niño es menor; los pies están en la misma fila", async () => {
  const adultos = ["villager", "farmer", "merchant", "elder", "innkeeper", "blacksmith", "fisherman", "guard", "priestess", "bard"];
  for (const rol of [...adultos, "child"]) {
    const k = E.escalaHabitante("vecino", rol), objetivo = E.alturaDeRol(rol), meta = M.vecinos[rol];
    for (const pose of [meta.idle, meta.walk]) for (const [dir, f] of Object.entries(pose.dirs)) {
      const im = await raw(PUB + f);
      for (let i = 0; i < pose.frames; i++) {
        const m = S.medirCelda(im.data, im.w, i * pose.fw, 0, pose.fw, pose.fh);
        const visible = (m.y1 - m.y0 + 1) * k;
        assert.ok(Math.abs(visible - objetivo) <= 0.9, `${rol} ${dir} cuadro ${i}: ${visible.toFixed(2)} px vs ${objetivo}`);
        assert.ok(Math.abs(m.y1 + 1 - E.pieNativo("vecino", rol)) <= 1, `${rol} ${dir} cuadro ${i}: los pies están en la fila ${m.y1 + 1}`);
      }
    }
  }
  for (const r of adultos) assert.equal(E.alturaDeRol(r), E.ALTURA_ADULTO);
  assert.ok(E.alturaDeRol("child") < E.ALTURA_ADULTO);
});

test("los recorridos de los habitantes móviles nunca cruzan casas, puestos, murallas ni árboles", () => {
  for (const lotes of ESCENARIOS) {
    const c = cap(40, lotes), nav = N.navegacionDe(c);
    let moviles = 0;
    for (const n of c.npcs) {
      if (n.ruta.length < 2 || n.ruta.every((p) => p[0] === n.ruta[0][0] && p[1] === n.ruta[0][1])) continue;
      moviles++;
      for (let i = 0; i < n.ruta.length; i++) assert.ok(N.lineaLibre(nav, n.ruta[i], n.ruta[(i + 1) % n.ruta.length]), `${n.id} cruza un obstáculo (${JSON.stringify(lotes)})`);
    }
    assert.ok(moviles >= c.npcs.length * 0.5, `demasiados inmóviles: ${moviles}/${c.npcs.length}`);
  }
});

// ---------- Fauna ----------
test("jerarquía de tamaños: gallina < conejo < gato < perro < persona < caballo < 2 personas, estable por especie", () => {
  const h = (e) => E.ESPECIES[e].nativo * E.escalaEspecie(e);
  assert.ok(h("chicken") < h("rabbit") + 0.01 && h("rabbit") < h("cat") && h("cat") < h("dog") && h("dog") < E.ALTURA_ADULTO);
  assert.ok(h("horse") > E.ALTURA_ADULTO && h("horse") < 2 * E.ALTURA_ADULTO);
  for (const e of Object.keys(E.ESPECIES)) assert.ok(Math.abs(h(e) - E.ESPECIES[e].alto) < 1e-6);
});

test("la fauna: posición inicial con el CUERPO libre y cada tramo de su ruta recorrido con el cuerpo libre", () => {
  let animales = 0;
  for (const lotes of ESCENARIOS) {
    const c = cap(40, lotes), nav = N.navegacionDe(c);
    for (const an of c.fauna) {
      animales++;
      const r = E.ESPECIES[an.especie].radio;
      assert.ok(N.cuerpoLibre(nav, an.x, an.y, r), `${an.id} nace con el cuerpo sobre un obstáculo en (${an.x},${an.y})`);
      const ruta = an.ruta ?? [];
      for (let i = 0; i < ruta.length; i++) assert.ok(N.tramoCuerpoLibre(nav, ruta[i], ruta[(i + 1) % ruta.length], r), `${an.id}: el tramo ${i} cruza una estructura`);
    }
  }
  assert.ok(animales >= 15, `pocos animales evaluados: ${animales}`);
});

test("un animal grande no cabe donde sí cabe uno pequeño (el cuerpo cuenta, no solo el centro)", () => {
  const c = cap(40, [6, 2, 0, 4]), nav = N.navegacionDe(c);
  let distinto = 0;
  for (let x = 400; x < 1500; x += 6) for (let y = 450; y < 1000; y += 6) if (N.cuerpoLibre(nav, x, y, 2.4) && !N.cuerpoLibre(nav, x, y, 8.5)) distinto++;
  assert.ok(distinto > 50, `solo ${distinto} puntos distinguen al caballo de la gallina`);
});

// ---------- Casas ----------
test("casas Serene: la misma categoría mide lo mismo (altura visible) con cualquier color y forma, sin pasar de su ancho", () => {
  const por = { I: [], II: [], III: [] };
  for (const color of ["roja", "azul", "verde"]) for (let n = 1; n <= 8; n++) {
    const m = E.medidasSerene(`d:sr:casa_${color}_${n}`);
    por[m.clase].push(m);
    assert.ok(m.h <= E.ALTURA_VIVIENDA[m.clase] + 0.01 && m.w <= E.ANCHO_VIVIENDA[m.clase] + 0.01, `casa_${color}_${n}: ${m.w.toFixed(1)}×${m.h.toFixed(1)}`);
    assert.ok(m.h >= E.ALTURA_VIVIENDA[m.clase] * 0.85, `casa_${color}_${n} demasiado baja para su clase`);
  }
  for (const [clase, lista] of Object.entries(por)) {
    const hs = lista.map((m) => m.h), min = Math.min(...hs), max = Math.max(...hs);
    assert.ok(max / min < 1.1, `clase ${clase}: alturas ${min.toFixed(1)}–${max.toFixed(1)}`);
  }
  assert.ok(E.ALTURA_VIVIENDA.I < E.ALTURA_VIVIENDA.II && E.ALTURA_VIVIENDA.II < E.ALTURA_VIVIENDA.III);
  // el colorido de un modelo no cambia su tamaño: verde = roja = azul
  for (let n = 1; n <= 8; n++) assert.equal(E.escalaSerene(`d:sr:casa_verde_${n}`), E.escalaSerene(`d:sr:casa_roja_${n}`));
});

test("ninguna casa de la ciudad se dibuja más grande que su categoría y la huella la cubre", () => {
  for (const lotes of ESCENARIOS) {
    const c = cap(40, lotes);
    for (const o of c.objs) {
      const m = E.medidasSerene(o.id);
      if (m) assert.ok(Math.abs((o.e ?? 1) - m.e) < 1e-6, `${o.id} dibujada a e=${o.e} y no a ${m.e.toFixed(3)} (${JSON.stringify(lotes)})`);
      const meta = V.META[o.id];
      if (meta && V.funcionDe(o) === "vivienda") {
        const alto = V.huellaPieza(o.id, o.x, o.y, o.e);
        assert.ok(alto.y1 - alto.y0 <= E.ALTURA_VIVIENDA.III + 2, `${o.id}: ${alto.y1 - alto.y0} px de alto`);
        assert.ok(alto.x1 - alto.x0 <= E.ANCHO_VIVIENDA.III + 2, `${o.id}: ${alto.x1 - alto.x0} px de ancho`);
      }
    }
  }
});

// ---------- Jardines y cultivos ----------
test("el cultivo solo existe en parcelas agrícolas; los patios y solares residenciales son jardín", () => {
  let jardines = 0;
  for (const lotes of [[6, 2, 0, 4], [0, 1, 2, 3, 4, 5, 6, 7], [2, 6, 3, 1], [6, 14]]) {
    const c = cap(40, lotes), T = c.T;
    if (!c.urbanismo) continue;
    assert.equal(c.urbanismo.stats.huertos, 0, "no se plantan huertos en patios de la ciudad");
    for (const s of c.suelos.filter((q) => q.id === "cultivo")) for (const [x, y] of s.celdas) {
      if (x < T.x0 || y < T.y0 || x >= T.x0 + T.w || y >= T.y0 + T.h) continue;
      const lote = T.lote[(y - T.y0) * T.w + (x - T.x0)];
      if (lote >= 0) assert.equal(TR.vocacionDe(lote), "agricola", `cultivo en la parcela ${lote} (${TR.vocacionDe(lote)}) celda ${x},${y}`);
    }
    const j = c.suelos.filter((q) => q.id === "jardin").reduce((a, q) => a + q.celdas.length, 0);
    jardines += j;
    const cult = new Set(c.suelos.filter((q) => q.id === "cultivo").flatMap((q) => q.celdas.map(([x, y]) => `${x},${y}`)));
    for (const s of c.suelos.filter((q) => q.id === "jardin")) for (const [x, y] of s.celdas) assert.ok(!cult.has(`${x},${y}`), `la celda ${x},${y} es jardín y cultivo a la vez`);
  }
  assert.ok(jardines > 100, `jardines: ${jardines}`);
});

test("el huerto del barrio oeste de la ciudad base es un jardín, no un campo, y no lleva espantapájaros", () => {
  const c = cap(40, []);
  const g = c.suelos.find((s) => s.id === "jardin");
  assert.ok(g, "falta el jardín del barrio oeste");
  assert.ok(!c.objs.some((o) => o.d === "residencial" && o.id === "v:village-scarecrow"), "espantapájaros en una zona residencial");
});
