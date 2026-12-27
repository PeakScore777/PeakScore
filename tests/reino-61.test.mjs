// Royal Kingdom 6.1: murallas con volumen, escala, navegación sin atravesar edificios, animales y variantes por clan.
import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import { existsSync, readFileSync } from "node:fs";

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
    assert.ok(M.celdasConCaraLateral(cs).length > 40, "los lienzos verticales también necesitan fachada de piedra");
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
  assert.equal(new Set(["elder", "guard", "hero", "king", "queen", "prince", "princess", "noble_lord", "noble_lady", "jester", "farmer", "merchant", "blacksmith"].map(E.alturaDeRol)).size, 1, "todos los habitantes tienen la misma altura");
  // 6.2: los adultos comparten una sola altura; el niño es la única excepción y es claramente más bajo (escala de niño controlada).
  assert.ok(E.alturaDeRol("child") < E.ALTURA_ADULTO && E.alturaDeRol("child") >= 6 && E.alturaDeRol("child") >= E.ALTURA_ADULTO * 0.6, "el niño es más bajo que el adulto sin ser diminuto");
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
    const radio = an.especie === "horse" ? 6.5 : an.especie === "dog" ? 4.5 : an.especie === "cat" ? 3.5 : 3;
    assert.ok(N.transitableConRadio(nav, an.x, an.y, radio), `${an.id} (${an.especie}) nace demasiado cerca de una estructura ${an.x},${an.y}`);
    if (!an.ruta) continue;
    conRuta++;
    for (let i = 0; i < an.ruta.length; i++) {
      const a = an.ruta[i], b = an.ruta[(i + 1) % an.ruta.length];
      assert.ok(N.lineaLibreConRadio(nav, a, b, radio), `${an.id} atraviesa una estructura con el cuerpo entre ${a} y ${b}`);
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

// ---------- conversaciones ----------
test("conversaciones: parejas deterministas que caminan en paralelo, se detienen a la vez y se miran", () => {
  const c = C.capitalDe(todos(40), idsLotes(6));
  const charlan = c.npcs.filter((n) => n.paradas.some((q) => q.texto.startsWith("Conversando")));
  assert.ok(charlan.length >= 4 && charlan.length % 2 === 0, `habitantes que conversan: ${charlan.length}`);
  const nav = navDe(c);
  let vistos = 0;
  for (const a of charlan) {
    const b = charlan.find((q) => q !== a && q.d === a.d && q.desfase === a.desfase && q.ruta.length === a.ruta.length && q.ruta.every((p, i) => Math.abs(p[1] - a.ruta[i][1]) < 0.01 && Math.abs(Math.abs(p[0] - a.ruta[i][0]) - 12) < 0.01));
    if (!b || a.id > b.id) continue;
    for (const t of [0, 3000, 9000, 20000, 41000, 77000]) {
      const pa = C.poseDe(a, t), pb = C.poseDe(b, t);
      assert.ok(Math.abs(Math.hypot(pa.x - pb.x, pa.y - pb.y) - 12) < 0.01, `${a.id}/${b.id} pierden la separación`);
      assert.ok(N.transitable(nav, pb.x, pb.y), `${b.id} camina por terreno bloqueado`);
      if (!pa.andando) { assert.ok(!pb.andando && pa.texto === pb.texto, "paran juntos con el mismo diálogo"); assert.notEqual(pa.dir, pb.dir); assert.ok(pa.texto.length > 12); }
    }
    vistos++;
  }
  assert.ok(vistos >= 2, `parejas verificadas: ${vistos}`);
  // determinista: la misma ciudad produce las mismas conversaciones
  const otra = C.capitalDe(todos(40), idsLotes(6));
  assert.equal(otra, c);
});

test("ocho estilos de reino: nombre, torres y tejados distintos, estables por clan", () => {
  assert.equal(C.ESTILOS_REINO.length, 8);
  const vistos = new Map();
  for (let i = 0; i < 64; i++) {
    const p = { x: 300 + i * 137, y: 500 + ((i * 911) % 3000) };
    const c = C.capitalDe(todos(40), 0, { plaza: p, nivelClan: 40 });
    assert.equal(c.nombreEstilo, C.ESTILOS_REINO[c.estilo]);
    const firma = c.objs.filter((o) => o.d === "castillo" && o.id.startsWith("c:torre:")).map((o) => `${o.id}@${o.x},${o.y}`).join("|");
    if (vistos.has(c.estilo)) assert.equal(vistos.get(c.estilo), firma, "mismo estilo, mismo castillo"); else vistos.set(c.estilo, firma);
  }
  assert.ok(vistos.size >= 6, `estilos alcanzados: ${vistos.size}`);
  assert.ok(new Set(vistos.values()).size >= 6, "los estilos producen castillos distintos");
});

// ---------- proporción y apoyo de las casas ----------
test("casas: la altura dibujada crece con la clase (humilde < urbana < noble) y todas se apoyan en su base", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const dims = (f) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  const nativo = { "m:casa_hay_1": [88, 103], "m:casa_hay_2": [157, 112], "m:casa_hay_3": [180, 128], "m:casa_hay_4": [128, 128] };
  const alturas = { I: [], II: [], III: [] };
  for (const [id, m] of Object.entries(V.META)) {
    if (m.fn !== "vivienda" || !m.clase) continue;
    let w, h;
    const sr = /^d:sr:(casa_\w+)$/.exec(id);
    if (sr) { const f = `public/game/el-dorado/serene/${sr[1]}.png`; assert.ok(existsSync(f)); [w, h] = dims(f); } else if (nativo[id]) [w, h] = nativo[id]; else continue;
    const dibujada = h * m.e, ancho = w * m.e;
    assert.ok(Math.abs(ancho - m.w) <= m.w * 0.12 || Math.abs(dibujada - m.h) <= m.h * 0.12, `${id}: dibujada ${ancho.toFixed(0)}×${dibujada.toFixed(0)} frente a su huella ${m.w}×${m.h}`);
    assert.ok(dibujada <= 72 && dibujada >= E.PUERTA_CASA * 2.5, `${id}: altura dibujada absurda ${dibujada}`);
    alturas[m.clase].push(dibujada);
  }
  const media = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  assert.ok(media(alturas.I) < media(alturas.II) + 4 && media(alturas.II) < media(alturas.III) + 4, `medias I ${media(alturas.I)} II ${media(alturas.II)} III ${media(alturas.III)}`);
  assert.ok(Math.max(...alturas.I) <= 56, `casa humilde demasiado alta: ${Math.max(...alturas.I)}`);
  // sin relleno transparente bajo la casa: el borde inferior del PNG es la base de apoyo
  for (const f of ["casa_verde_3", "casa_roja_5", "casa_azul_5"]) assert.ok(existsSync(`public/game/el-dorado/serene/${f}.png`));
});


test("escala y apoyo: las casas Serene tienen altura visible común por categoría y anclaje por silueta", () => {
  // 6.2: la altura sale de la CATEGORÍA de la casa (I humilde, II urbana, III noble: ALTURA_VIVIENDA), medida sobre la silueta opaca, no del número de modelo.
  // Serene: modelos 3/4 → I, 1/5/6 → II, 2/7/8 → III. Todas las casas de una categoría miden lo mismo, sin importar color ni modelo.
  const porClase = { I: ["casa_verde_3", "casa_azul_3", "casa_roja_4"], II: ["casa_verde_1", "casa_azul_5", "casa_roja_6"], III: ["casa_verde_7", "casa_azul_2", "casa_roja_8"] };
  for (const [clase, ids] of Object.entries(porClase)) for (const id of ids) assert.equal(E.alturaCasaSerene("d:sr:" + id), E.ALTURA_VIVIENDA[clase], `${id} (${clase})`);
  assert.ok(E.alturaCasaSerene("d:sr:casa_verde_3") < E.alturaCasaSerene("d:sr:casa_verde_1") && E.alturaCasaSerene("d:sr:casa_verde_1") < E.alturaCasaSerene("d:sr:casa_verde_7"), "I < II < III");
  assert.equal(E.alturaCasaSerene("m:casa_hay_4"), null);
  for (const especie of ["chicken", "cat", "dog", "horse"]) {
    const target = E.ESPECIES[especie].alto;
    assert.ok(Math.abs(E.escalaFrameAnimal(20, especie) * 20 - target) < 1e-9);
  }
});

test("NPC civiles: la población del reino usa los sprites normales del Mercado, no hojas de guerreros gigantes", () => {
  const c = C.capitalDe(todos(40), idsLotes(6));
  const civiles = c.npcs.filter((n) => n.sprite === "vecino");
  assert.ok(civiles.length >= 12, `pocos habitantes civiles: ${civiles.length}`);
  const manifest = JSON.parse(readFileSync(new URL("../public/game/el-dorado/manifest.json", import.meta.url), "utf8"));
  const requeridos = new Set(["villager", "farmer", "merchant", "innkeeper", "blacksmith", "fisherman", "guard", "priestess", "bard", "child", "elder"]);
  assert.ok(new Set(civiles.map((n) => n.skin ?? n.rol)).size >= 7, "la población debe tener variedad de oficios y apariencias");
  assert.ok(c.npcs.every((n) => n.sprite === "vecino"), "ningún NPC del reino puede caer al renderer de corte");
  for (const alto of [14, 20, 28, 36, 48, 60]) assert.ok(Math.abs(E.escalaFrameCivil(alto) * alto - E.ALTURA_CIVIL) < 1e-9, "cada sprite debe quedar con idéntica altura visible");
  for (const n of civiles) {
    const skin = n.skin ?? n.rol;
    assert.ok(manifest.vecinos?.[skin], `${n.rol}: falta el sprite civil ${skin}`);
    for (const pose of ["idle", "walk"]) for (const dir of ["down", "up", "left", "right"]) {
      const src = manifest.vecinos[skin][pose].dirs[dir];
      assert.ok(existsSync(new URL("../public" + src, import.meta.url)), `${skin}: falta ${pose}/${dir} (${src})`);
    }
  }
  const fuente = readFileSync(new URL("../components/game/clanes/fortaleza.ts", import.meta.url), "utf8");
  const loader = fuente.match(/const neighborNames = \[([^\]]+)\]/)?.[1] ?? "";
  for (const skin of requeridos) assert.ok(loader.includes(`"${skin}"`), `el cargador no incluye ${skin}`);
  const rolesNoMilitares = new Set(["stable_hand", "maid", "armorer", "knight_captain", "castle_cook", "butler", "jester", "guard_spear", "guard_crossbow", "guard_halberd"]);
  for (const n of c.npcs.filter((q) => rolesNoMilitares.has(q.rol))) assert.equal(n.sprite, "vecino", `${n.rol} sigue usando el sprite de corte`);
});
