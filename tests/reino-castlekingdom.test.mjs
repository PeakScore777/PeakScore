// Royal Kingdom 5.0: integración de CastleKingdom. Tablas wang contra los .tsx oficiales, animación del foso, kit de torres y casa de guardia,
// heráldica estable por clan, piezas exportadas presentes en disco y escena sin interiores.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createJiti } from "jiti";

const RAIZ = new URL("..", import.meta.url).pathname;
const jiti = createJiti(import.meta.url, { alias: { "@": RAIZ } });
const W = await jiti.import("../lib/game/clanes/constructor/wang47.ts");
const K = await jiti.import("../lib/game/clanes/castillo-kit.ts");
const H = await jiti.import("../lib/game/clanes/heraldica.ts");
const C = await jiti.import("../lib/game/clanes/capital.ts");
const TSX = path.join(RAIZ, "assets-source/clanes/medieval/CastleKingdom/Tilesets");
const PUB = path.join(RAIZ, "public");
const todos = (v) => Object.fromEntries(["salon", "murallas", "torres", "porton", "vigia", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"].map((k) => [k, v]));
const hayFuente = fs.existsSync(TSX);

test("la tabla WANG47 coincide con los .tsx oficiales de muros, foso y orilla (fuente de verdad)", { skip: !hayFuente && "assets-source no está en este entorno" }, () => {
  for (const f of ["castle_wall_light_stone", "castle_wall_dark_stone", "castle_wall_overlay", "castle_wall_in_moat", "castle_wall_dark_in_moat", "moat_grass_bank"]) {
    const p = path.join(TSX, `${f}.tsx`);
    if (!fs.existsSync(p)) continue;
    const xml = fs.readFileSync(p, "utf8");
    const tiles = [...xml.matchAll(/<wangtile tileid="(\d+)" wangid="([\d,]+)"/g)].filter((m) => Number(m[1]) < 48);
    assert.ok(tiles.length >= 47, `${f}: ${tiles.length} wangtiles`);
    for (const [, id, wid] of tiles) {
      if (Number(id) === 47) continue;
      assert.equal(wid.replaceAll(",", ""), W.WANG47[Number(id)], `${f}: tile ${id} difiere de WANG47`);
    }
  }
});

test("los conjuntos animados usan 6 cuadros de 160 ms apilados cada 96 px (según el .tsx)", { skip: !hayFuente && "assets-source no está en este entorno" }, () => {
  for (const f of ["castle_wall_in_moat", "moat_grass_bank"]) {
    const p = path.join(TSX, `${f}.tsx`);
    if (!fs.existsSync(p)) continue;
    const xml = fs.readFileSync(p, "utf8");
    assert.match(xml, /<frame tileid="48" duration="160"\/>/, `${f}: el segundo cuadro debe estar 48 tiles más abajo y durar 160 ms`);
    assert.equal((xml.match(/<animation>/g) ?? []).length >= 47, true);
  }
  assert.equal(K.MS_CUADRO, 160);
  for (const t of ["muro_agua_claro", "muro_agua_oscuro", "orilla"]) assert.equal(K.TILESETS[t].cuadros, 6);
  assert.deepEqual(K.origenTile(5, 2), [5 * 16, 2 * 96]);
});

test("las torres modulares apilan base + pisos + remate + techo y miden lo que dice el paquete", () => {
  const t = { forma: "round", material: "light", pisos: 2, techo: "red", puerta: true };
  const capas = K.capasTorre(t);
  assert.equal(capas.length, 1 + 2 + 1 + 1);
  assert.equal(K.alturaTorre(t), 32 + 32 + 32 + 16);
  assert.deepEqual(K.parseTorre(K.idTorre(t)), t);
  assert.equal(K.parseTorre("c:torre:round:blue:9:red:1"), null);
  const sinTecho = K.capasTorre({ ...t, techo: null, pisos: 0 });
  assert.equal(sinTecho.length, 2);
});

test("la casa de guardia respeta los estados del paquete (puertas cerradas, entreabiertas, abiertas, rastrillo de 6 cuadros)", () => {
  for (const est of ["cerrado", "entreabierto", "abierto", "rastrillo"]) {
    const capas = K.capasPorton("light", est);
    assert.equal(capas.length, 2);
    assert.equal(capas[0].w, 80); assert.equal(capas[0].h, 64);
  }
  assert.equal(K.capasPorton("dark", "rastrillo")[1].cuadros, 6);
  assert.equal(K.PUENTE.cuadros, 8);
});

test("la heráldica de un clan es estable, depende solo de sus datos y usa combinaciones que existen en el paquete", () => {
  const a = H.heraldicaDe("#c0392b", "franjas", "leon"), b = H.heraldicaDe("#c0392b", "franjas", "leon");
  assert.deepEqual(a, b);
  const otros = new Set();
  for (const [c, e, m] of [["#c0392b", "cruz", "aguila"], ["#2c6fbb", "franjas", "leon"], ["#2f8f4e", "diagonal", "torre"], ["#7b3fa0", "partido", "luna"], ["#222222", "chevron", "lobo"], ["#e4bc5b", "cruz", "sol"]]) otros.add(JSON.stringify(H.heraldicaDe(c, e, m)));
  assert.equal(otros.size, 6, "clanes distintos deben tener heráldica distinta");
  assert.equal(H.tinturaDeColor("#2c6fbb"), "azure"); assert.equal(H.tinturaDeColor("#2f8f4e"), "vert"); assert.equal(H.tinturaDeColor("#7b3fa0"), "purpure"); assert.equal(H.tinturaDeColor("#111111"), "sable");
  // Cada pieza que pide existe en disco (nunca se inventa una combinación).
  for (let i = 0; i < 300; i++) {
    const h = H.heraldicaDe(`#${((i * 2654435761) >>> 8).toString(16).padStart(6, "0").slice(0, 6)}`, ["franjas", "cruz", "diagonal", "partido", "chevron"][i % 5], `e${i}`);
    for (const url of [h.colgante, h.gallardete, h.estandarte, h.tabardo, h.escudo.campo, h.escudo.emblema, h.escudo.marco]) assert.ok(fs.existsSync(path.join(PUB, url)), `falta ${url}`);
  }
});

test("todo lo que la escena pide al kit y al manifiesto existe en disco, y la ciudad no usa interiores del paquete", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(PUB, "game/el-dorado/clanes/kingdom/manifest.json"), "utf8"));
  const claves = new Map(manifest.assets.map((a) => [a.key, a]));
  for (const a of manifest.assets) assert.ok(fs.existsSync(path.join(PUB, "game/el-dorado/clanes/kingdom", a.file)), `manifiesto: falta ${a.file}`);
  for (const lvl of [10, 20, 30, 40]) for (const lotes of [0, 6]) {
    const c = C.capitalDe(todos(lvl), lotes);
    for (const o of c.objs) {
      if (o.id.startsWith("k:")) assert.ok(claves.has(o.id.slice(2)), `k: sin entrada en el manifiesto: ${o.id}`);
      if (o.id.startsWith("c:")) {
        const t = K.parseTorre(o.id);
        const capas = t ? K.capasTorre(t) : K.capasPorton(o.id.split(":")[2], o.id.split(":")[3]);
        for (const k of capas) assert.ok(fs.existsSync(path.join(PUB, k.archivo)), `kit: falta ${k.archivo}`);
      }
      if (o.id.startsWith("j:")) assert.ok(/^j:(horse:(base|grey|black|chestnut|white):(down|up|left|right)|armoured:idle)$/.test(o.id), o.id);
    }
  }
  for (const interior of ["throne_royal", "throne_dais", "great_fireplace", "long_table", "great_hall_bench", "chandelier_ring", "chandelier_tiered", "candelabra"]) {
    for (const lvl of [10, 20, 30, 40]) assert.ok(!C.capitalDe(todos(lvl), 6).objs.some((o) => o.id === `k:${interior}`), `interior en el render urbano: ${interior}`);
  }
});

test("el arsenal, el torneo y los braseros crecen con el nivel de su edificio y respetan su distrito", () => {
  const con = (niv, ids) => C.capitalDe({ ...todos(0), ...niv }, 0).objs.filter((o) => ids.some((i) => o.id === i || o.id.startsWith(i)));
  assert.equal(con({ cuartel: 9 }, ["k:ballista", "k:catapult", "k:trebuchet", "k:battering_ram", "k:siege_tower", "k:palisade"]).length, 0);
  assert.ok(con({ cuartel: 21 }, ["k:palisade_wall"]).length >= 6);
  assert.ok(con({ cuartel: 25 }, ["k:ballista"]).length === 1 && con({ cuartel: 25 }, ["k:catapult"]).length === 1);
  assert.equal(con({ cuartel: 29 }, ["k:battering_ram"]).length, 1);
  assert.equal(con({ cuartel: 33 }, ["k:trebuchet"]).length, 1);
  assert.equal(con({ cuartel: 37 }, ["k:siege_tower"]).length, 1);
  assert.equal(con({ establos: 12 }, ["k:tilt_barrier"]).length, 0);
  assert.ok(con({ establos: 13 }, ["k:tilt_barrier"]).length >= 4);
  assert.ok(con({ establos: 29 }, ["k:pavilion"]).length === 1 && con({ establos: 33 }, ["j:armoured:idle"]).length === 1);
  for (const o of con({ cuartel: 40 }, ["k:palisade", "k:ballista", "k:catapult", "k:trebuchet", "k:battering_ram", "k:siege_tower", "k:siege_ladder", "k:mantlet", "k:cheval"])) assert.equal(o.d, "militar");
  for (const o of con({ establos: 40 }, ["k:tilt", "k:pavilion", "k:quintain", "k:archery", "j:"])) assert.equal(o.d, "ecuestre"); // 6.0: el torneo y las caballerizas tienen su propio distrito, no el del taller
  assert.equal(con({ porton: 8 }, ["k:brazier_pillar"]).length, 2);
});
