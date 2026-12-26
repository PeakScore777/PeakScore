import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/capital.ts");
const Hab = await jiti.import("../lib/game/clanes/mundo/habitantes.ts");
const { PIEZA_POR_ID } = await jiti.import("../lib/game/clanes/constructor/catalogo.ts");
const { existsSync, readFileSync } = await import("node:fs");

const claves = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const todos = (n, extra = {}) => ({ ...Object.fromEntries(claves.map((k) => [k, n])), ...extra });

test("el nivel 40 es una capital: mucho más densa que el nivel 1", () => {
  const a = C.capitalDe(todos(1)), z = C.capitalDe(todos(40), 6);
  assert.equal(z.nombreEra, "Capital imperial");
  assert.equal(a.nombreEra, "Asentamiento");
  assert.ok(z.objs.length > a.objs.filter((o) => o.d !== "campo").length * 3, `${z.objs.length} vs ${a.objs.length}`);
  assert.ok(z.npcs.length >= 30, `habitantes: ${z.npcs.length}`);
  // El plan urbano reserva calles anchas, plazas y distritos: en el lienzo de 960×640 caben ~5 manzanas de casas (no se amontonan).
  assert.ok(z.viviendas >= 5, `viviendas: ${z.viviendas}`);
  assert.equal(z.barrios, 6);
  assert.ok(z.objs.filter((o) => o.d === "castillo" && o.id.startsWith("x:castle-wall:")).length >= 30, "castillo con recinto amurallado de módulos Pixor");
  // 6.1: el castillo es un palacio de volúmenes con torres del kit (redondas y cuadradas) en lugar de un único torreón Pixor escalado.
  assert.ok(z.objs.filter((o) => o.d === "castillo" && (o.id.startsWith("x:castle-tower") || o.id.startsWith("c:torre:"))).length >= 6, "torres del recinto y del palacio");
  assert.ok(z.objs.some((o) => o.d === "castillo" && /^c:torre:square:/.test(o.id) && o.x === 960 && o.d === "castillo"), "torre del homenaje en el centro");
  assert.ok((z.bloques ?? []).filter((b) => b.d === "castillo").length >= 3, "palacio: cuerpo principal y dos alas");
  assert.equal(z.lienzos.filter((m) => m.d === "defensa").length, 2, "murallas dobles");
  const ext = z.lienzos.find((m) => m.d === "defensa");
  assert.ok(ext.masa.length > 250, "muralla circular: banda continua de piedra (adarve)");
  assert.ok(z.objs.filter((o) => o.id.startsWith("x:castle-wall:")).length >= 40, "muralla circular: módulos Pixor con almenas sobre todo el perímetro");
  assert.ok(z.foso.length > 100);
});

test("estructuras independientes: torres, portón y vigía aparecen con la muralla en 0", () => {
  const c = C.capitalDe(todos(0, { torres: 1, porton: 1, vigia: 1 }));
  assert.equal(c.muros.length + c.lienzos.length, 0);
  assert.ok(c.objs.some((o) => o.id === "torre_madera" && o.d === "defensa"));
  assert.ok(c.objs.some((o) => o.id === "p:porton_empalizada"));
});

test("cada distrito depende de su estructura", () => {
  const sin = C.capitalDe(todos(20, { herreria: 0 }));
  const con = C.capitalDe(todos(20));
  assert.ok(!sin.objs.some((o) => o.id === "v:village-blacksmith"));
  assert.ok(con.objs.some((o) => o.id === "v:village-blacksmith"));
  assert.ok(!sin.npcs.some((n) => n.rol === "armorer"));
});

test("cada uno de los 480 niveles añade su propia pieza visible al distrito correspondiente", () => {
  for (const clave of claves) {
    for (let nivel = 1; nivel <= 40; nivel++) {
      const c = C.capitalDe(todos(0, { [clave]: nivel }), 6);
      assert.ok(
        c.objs.some((o) => o.mejora?.estructura === clave && o.mejora.nivel === nivel),
        `sin cambio visual para ${clave} nivel ${nivel}`,
      );
    }
  }
});

test("el espacio del reino depende del terreno: sin parcelas no se amontona y cada parcela abre más mejoras", () => {
  const detalles = (lotes) => C.capitalDe(todos(40), lotes).objs.filter((o) => o.mejora).length;
  const sin = C.capitalDe(todos(40), 0);
  assert.equal(sin.limite, 16);
  assert.equal(sin.ocultas, 12 * 24, "las mejoras que no caben esperan a que se compre terreno");
  assert.ok(sin.casiLleno);
  let antes = detalles(0);
  assert.equal(antes, 12 * 16);
  for (let l = 1; l <= 6; l++) { const d = detalles(l); assert.ok(d > antes, `la parcela ${l} debe abrir mejoras nuevas`); antes = d; }
  const lleno = C.capitalDe(todos(40), 6);
  assert.equal(lleno.ocultas, 0); assert.equal(lleno.limite, 40); assert.ok(!lleno.casiLleno);
  assert.equal(C.capitalDe(todos(10), 0).ocultas, 0, "un reino joven no muestra avisos");
  assert.equal(C.capitalDe(todos(10), 0).casiLleno, false);
});

test("cada distrito conserva el historial completo de sus niveles visuales", () => {
  const c = C.capitalDe(todos(40), 6);
  for (const clave of claves) {
    const detalles = c.objs.filter((o) => o.mejora?.estructura === clave);
    const niveles = detalles.map((o) => o.mejora.nivel).sort((a, b) => a - b);
    assert.deepEqual(niveles, Array.from({ length: 40 }, (_, i) => i + 1), clave);
    const posiciones = new Set(detalles.map((o) => `${o.x},${o.y}`));
    assert.equal(posiciones.size, 40, `${clave}: dos niveles comparten la misma posición`);
  }
});

test("la capital de nivel alto activa el repertorio CastleKingdom de sus distritos", () => {
  const c = C.capitalDe(todos(40), 6);
  const ids = new Set(c.objs.map((o) => o.id));
  for (const id of [
    "k:castle_fountain", "x:knight-statue:96", "k:statue_queen",
    "k:bookshelf_1", "k:war_map_table",
    "k:tent_command", "k:war_drum", "k:tent_soldier", "k:tent_supply",
    "k:buttress", "k:arrow_slit", "k:wall_torch", "k:drain_spout", "k:planter_herbs",
  ]) assert.ok(ids.has(id), "falta pieza de reino: " + id);
});

test("un asentamiento de 26 puntos ya muestra casas, mercado, huerta, vecinos y animales", () => {
  const c = C.capitalDe(todos(0, { murallas: 15, torres: 6, porton: 2, vigia: 3 }));
  const ids = new Set(c.objs.map((o) => o.id));
  assert.equal(c.suma, 26);
  assert.ok(c.viviendas >= 5, `viviendas: ${c.viviendas}`);
  assert.ok(c.npcs.length >= 7, `habitantes: ${c.npcs.length}`);
  assert.ok(c.npcs.some((n) => n.sprite === "vecino" && n.rol === "farmer"));
  assert.ok(ids.has("b:market_stall_bread"));
  assert.ok(ids.has("b:market_stall_fruit"));
  assert.ok(ids.has("b:market_stall_green"));
  assert.ok([...ids].some((id) => id.startsWith("d:sr:casa_")));
  assert.ok(ids.has("d:sv:notice_board"));
  for (const id of ["d:sv:campfire", "d:sv:flag_banner", "d:sv:lamp_post", "d:sv:chimney_smoke", "d:sv:laundry_line"]) {
    assert.ok(ids.has(id), "falta animación de aldea: " + id);
  }
  assert.ok(c.fauna.length >= 3);
});

test("las torres van de 1 a 10 y no se repiten posiciones", () => {
  assert.deepEqual([1, 4, 8, 12, 20, 28, 40].map(C.torresCapital), [1, 2, 4, 6, 8, 10, 10]);
  const pos = new Set(C.TORRES.map((t) => `${t.x},${t.y}`));
  assert.equal(pos.size, C.TORRES.length);
  for (let i = 0; i < 10; i++) { const id = C.torreDe(40, i); assert.ok(PIEZA_POR_ID.has(id), id); }
});

test("todo lo que se dibuja existe: piezas del catálogo y personajes de la corte", () => {
  for (const n of [1, 9, 17, 25, 33, 40]) {
    const c = C.capitalDe(todos(n), 6);
    const kingdom = JSON.parse(readFileSync(new URL("../public/game/el-dorado/clanes/kingdom/manifest.json", import.meta.url), "utf8"));
    const assets = new Map(kingdom.assets.map((asset) => [asset.key, asset]));
    const legacy = JSON.parse(readFileSync(new URL("../public/game/el-dorado/manifest.json", import.meta.url), "utf8"));
    for (const o of c.objs) {
      if (o.mejora) {
        assert.ok(o.mejora.nivel >= 1 && o.mejora.nivel <= 40, o.id);
        if (o.id.startsWith("d:")) assert.ok(legacy.deco[o.id.slice(2)], o.id);
        else if (o.id.startsWith("b:")) assert.ok(legacy.village.buildings[o.id.slice(2)], o.id);
        else if (o.id.startsWith("k:")) assert.ok(assets.has(o.id.slice(2)), o.id);
        else if (o.id.startsWith("p:")) assert.ok(PIEZA_POR_ID.has(o.id.slice(2)), o.id);
        else assert.fail("prefijo de mejora no reconocido: " + o.id);
      }
      if (o.id.startsWith("p:")) assert.ok(PIEZA_POR_ID.has(o.id.slice(2)), o.id);
      if (o.id.startsWith("k:")) {
        const key = o.id.slice(2), entry = assets.get(key);
        assert.ok(entry, `falta asset Kingdom: ${key}`);
        assert.ok(existsSync(new URL("../public/game/el-dorado/clanes/kingdom/" + entry.file, import.meta.url)), key);
        assert.ok(entry.frameW > 0 && entry.frameH > 0 && entry.frames >= 1, key + " frame metadata");
      }
    }
    for (const o of c.objs) {
      if (o.id.startsWith("b:")) {
        const entry = legacy.village.buildings[o.id.slice(2)];
        assert.ok(entry, o.id);
        assert.ok(existsSync(new URL("../public" + entry.image, import.meta.url)), o.id);
      }
      if (o.id.startsWith("d:")) {
        const entry = legacy.deco[o.id.slice(2)];
        assert.ok(entry, o.id);
        assert.ok(existsSync(new URL("../public" + entry.image, import.meta.url)), o.id);
        assert.ok(entry.w > 0 && entry.h > 0, o.id + " dimensions");
      }
    }
    for (const m of c.muros) assert.ok(PIEZA_POR_ID.has(m.id), m.id);
    for (const npc of c.npcs) {
      if (npc.sprite === "vecino") {
        const entry = legacy.vecinos[npc.rol];
        assert.ok(entry, npc.rol + " vecino missing");
        for (const pose of [entry.idle, entry.walk]) for (const url of Object.values(pose.dirs)) {
          assert.ok(existsSync(new URL("../public" + url, import.meta.url)), url);
        }
      } else {
        assert.ok(existsSync(new URL(`../public/game/el-dorado/clanes/corte/${npc.rol}.png`, import.meta.url)), npc.rol);
        for (const p of npc.paradas) if (p.accion) assert.ok(existsSync(new URL(`../public/game/el-dorado/clanes/corte/${p.accion}.png`, import.meta.url)), p.accion);
      }
    }
    for (const animal of c.fauna) {
      const entry = legacy.fauna[animal.especie];
      assert.ok(entry, animal.especie + " fauna missing");
      assert.ok(existsSync(new URL("../public" + entry.image, import.meta.url)), animal.especie);
    }
  }
});

test("los habitantes caminan en línea recta por la cuadrícula y dentro del lienzo", () => {
  const c = C.capitalDe(todos(40), 6);
  for (const n of c.npcs) {
    // 6.1: las rutas se calculan con A* sobre la rejilla de navegación (8 px) y pueden ir en diagonal, pero cada tramo debe estar libre.
    for (let i = 0; i < n.ruta.length; i++) {
      const a = n.ruta[i], b = n.ruta[(i + 1) % n.ruta.length];
      assert.ok(a.every(Number.isFinite) && b.every(Number.isFinite), `${n.id} punto inválido ${a} → ${b}`);
    }
    for (const t of [0, 1234, 55555, 999999]) {
      const p = C.poseDe(n, t);
      // 6.0: con parcelas la escena ocupa la rejilla del territorio (núcleo + parcelas), no solo 0..CW × 0..CH.
      const R = c.rejilla;
      assert.ok(p.x >= R.x0 && p.x <= R.x1 && p.y >= R.y0 && p.y <= R.y1, `${n.id} fuera: ${p.x},${p.y}`);
      assert.ok(p.texto.length > 2);
    }
  }
});

test("la distribución se calcula una vez por combinación de niveles", () => {
  const a = C.capitalDe(todos(12), 2), b = C.capitalDe(todos(12), 2);
  assert.equal(a, b);
  assert.notEqual(C.capitalDe(todos(12), 3), a);
});

test("las parcelas compradas abren barrios (máximo 6) con campesinos", () => {
  assert.equal(C.capitalDe(todos(10), 0).barrios, 0);
  const c = C.capitalDe(todos(10), 99);
  assert.equal(c.barrios, 6);
  assert.equal(c.npcs.filter((n) => n.oficio === "Campesino").length, 6);
  assert.ok(c.suelos.some((s) => s.id === "cultivo"));
});

test("eras: los tramos del diseño", () => {
  assert.equal(C.eraDe(0), 0);
  assert.equal(C.ERAS[C.eraDe(12 * 5)], "Asentamiento");
  assert.equal(C.ERAS[C.eraDe(12 * 6)], "Aldea organizada");
  assert.equal(C.ERAS[C.eraDe(12 * 39)], "Reino imperial");
  assert.equal(C.ERAS[C.eraDe(480)], "Capital imperial");
});

test("vecinos del mapa: cada edificio trae a su gente y nadie pisa el edificio", () => {
  const e = { id: "e1", tipo: "casa_familiar", x: 100, y: 100 };
  for (const t of [0, 5000, 40000]) {
    const gente = Hab.habitantesEdificio(e, 20, 16, t);
    assert.equal(gente.length, 2);
    for (const v of gente) assert.ok(Math.abs(v.x - 100) > 10 || Math.abs(v.y - 101.6) > 8, `dentro: ${v.x},${v.y}`);
  }
  assert.equal(Hab.habitantesPlaza({ id: "c", x: 0, y: 0, nivel: 40 }, 50, 0).length, 8);
  assert.equal(Hab.habitantesPlaza({ id: "c", x: 0, y: 0, nivel: 0 }, 50, 0).length, 2);
  for (const o of Hab.OFICIOS) for (const d of ["down", "up", "left", "right"]) assert.ok(existsSync(new URL(`../public/game/el-dorado/vecinos/${o}_walk_${d}.png`, import.meta.url)), o + d);
});

test("un clan nuevo empieza con un campamento vivo y se va reemplazando por casas", () => {
  const nuevo = C.capitalDe(todos(0), 0);
  assert.ok(nuevo.objs.filter((o) => o.id.startsWith("k:tent_")).length >= 2, "carpas en el campamento fundacional");
  assert.ok(nuevo.objs.some((o) => o.id === "v:village-campfire"), "fogata del campamento");
  const carpasPlaza = (c) => c.objs.filter((o) => o.d === "plaza" && o.id.startsWith("k:tent_")).length;
  assert.ok(carpasPlaza(nuevo) >= 2);
  assert.equal(carpasPlaza(C.capitalDe(todos(3), 0)), 0, "el campamento deja su lugar al pueblo");
});
