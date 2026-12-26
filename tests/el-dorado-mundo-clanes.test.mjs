import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

/** Mundo de clanes de 10 km: zonas válidas para la BD, terreno determinista, plazas libres y sin enemigos. */
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { ZONAS, MUNDO, regionesDelMundo } = await jiti.import("../lib/game/clanes/mundo/zonas.ts");
const { campo, nuevaCuadricula, llenarCuadricula, esTierra, alturaEn, SEA, LAGOS } = await jiti.import("../lib/game/clanes/mundo/terreno.ts");
const { plazasDe, redes } = await jiti.import("../lib/game/clanes/mundo/rutas.ts");
const { elegirPlaza, plazaDeClan } = await jiti.import("../lib/game/clanes/mundo/plazas.ts");

test("el mundo mide 10 km y las regiones cumplen el CHECK de la base de datos", () => {
  assert.equal(MUNDO, 10000);
  const ids = ZONAS.map((z) => z.id);
  assert.equal(new Set(ids).size, ids.length, "ids únicos");
  assert.ok(ids.length >= 20, "varias zonas distintas");
  for (const id of ids) assert.match(id, /^[a-z-]{2,24}$/);
  assert.deepEqual([...regionesDelMundo().keys()].sort(), [...ids].sort());
  for (const z of ZONAS) assert.ok(z.x > 0 && z.y > 0 && z.x < MUNDO && z.y < MUNDO, z.id);
});

test("el terreno es determinista y la muestra tiene sentido", () => {
  const a = {}, b = {};
  campo(5000, 5000, a, 1);
  campo(5000, 5000, b, 1);
  assert.deepEqual(a, b);
  assert.equal(esTierra(5000, 5000) || esTierra(5200, 5000), true);
  assert.equal(esTierra(-500, -500), false, "fuera de la isla hay mar");
  const c1 = nuevaCuadricula(8), c2 = nuevaCuadricula(8);
  llenarCuadricula(c1, 4000, 4000, 20, 1);
  llenarCuadricula(c2, 4000, 4000, 20, 1);
  assert.deepEqual(c1, c2);
});

test("caminos, ríos y puentes existen y las plazas son fijas y no se pisan", () => {
  const r = redes();
  assert.ok(r.rios.length >= 4 && r.caminos.length >= 20 && r.puentes.length >= 1);
  let total = 0;
  for (const z of ZONAS) {
    const p = plazasDe(z.id), q = plazasDe(z.id);
    assert.deepEqual(p, q);
    total += p.length;
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) assert.ok(Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y) >= 100, `${z.id} plazas muy juntas`);
  }
  assert.ok(total >= 250, "caben muchos clanes");
});

test("elegirPlaza es determinista, evita las ocupadas y avisa cuando la región está llena", () => {
  const reg = "pradera";
  const todas = plazasDe(reg);
  const p1 = elegirPlaza(reg, [], "Hijos del Sol");
  assert.deepEqual(p1, elegirPlaza(reg, [], "Hijos del Sol"));
  assert.ok(todas.some((p) => p.x === p1.x && p.y === p1.y));
  const p2 = elegirPlaza(reg, [{ x: p1.x, y: p1.y }], "Hijos del Sol");
  assert.ok(p2 && (p2.x !== p1.x || p2.y !== p1.y));
  const llena = todas.map((p) => ({ x: p.x, y: p.y }));
  assert.equal(elegirPlaza(reg, llena, "X"), null);
});

test("un clan con coordenadas antiguas se reubica dentro de su región", () => {
  const z = ZONAS.find((q) => q.id === "bosque");
  const p = plazaDeClan("abc", "bosque", 3, 4);
  assert.ok(Math.hypot(p.x - z.x, p.y - z.y) <= z.r * 1.3);
});

test("cada lago tiene un río, los ríos nacen en un lago y todos terminan en el mar o en otro río", () => {
  const { rios } = redes();
  const agua = (x, y) => alturaEn(x, y) < SEA;
  for (const [i, l] of LAGOS.entries()) {
    assert.ok(rios.some((r) => r.pts.some((p) => Math.hypot((p[0] - l.x) / l.rx, (p[1] - l.y) / l.ry) < 1.05)), `lago ${i} sin río`);
    assert.ok(agua(l.x, l.y), `lago ${i} sin agua en el centro`);
  }
  for (const r of rios) {
    const fin = r.pts[r.pts.length - 1];
    const enMar = agua(fin[0], fin[1]);
    const enOtro = rios.some((o) => o !== r && o.pts.some((p) => Math.hypot(p[0] - fin[0], p[1] - fin[1]) < 4));
    const enLago = LAGOS.some((l) => Math.hypot((fin[0] - l.x) / l.rx, (fin[1] - l.y) / l.ry) < 1);
    assert.ok(enMar || enOtro || enLago, `el río ${r.id} termina en tierra seca`);
  }
});

test("no hay cofres ni enemigos en el mapa de clanes", async () => {
  const { objetosEn } = await jiti.import("../lib/game/clanes/mundo/objetos.ts");
  const z = ZONAS.find((q) => q.id === "isla-tesoro");
  const objs = objetosEn(z.x - 400, z.y - 400, z.x + 400, z.y + 400, 22, true);
  assert.ok(objs.length > 0);
  assert.equal(objs.some((o) => /cofre|chest|enemy|enemigo/i.test(o.k)), false);
});

test("territorio: crece con el nivel, los lotes tienen precio por m² y el segundo anillo exige el de adentro", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  assert.ok(T.radioBase(40) > T.radioBase(1));
  const plaza = plazasDe("pradera")[0];
  const lotes = T.lotesDe(plaza, [], []);
  assert.equal(lotes.length, T.NLOTES);
  for (const l of lotes) {
    assert.ok(l.area > 6000 && l.precio >= 750 && l.precio === T.precioTerreno(l.area, l.tipo) && l.poly.length >= 12);
    if (l.anillo === 1) assert.equal(l.bloqueo === null || l.bloqueo === "agua" || l.bloqueo === "hostil" || l.bloqueo === "fuera" || l.bloqueo === "ocupado", l.bloqueo !== "cadena" ? true : false);
  }
  assert.ok(lotes.filter((l) => l.anillo === 1).some((l) => l.bloqueo === "cadena" || l.bloqueo === "agua" || l.bloqueo === "fuera" || l.bloqueo === "hostil"));
  const con = T.lotesDe(plaza, [0], []);
  assert.equal(con[0].bloqueo, null);
  const bloqueado = T.lotesDe(plaza, [], [{ x: lotes[1].x, y: lotes[1].y, r: 40 }]);
  assert.ok(bloqueado[1].bloqueo === "ocupado" || bloqueado[1].bloqueo === "agua" || bloqueado[1].bloqueo === "hostil" || bloqueado[1].bloqueo === "fuera");
});

test("la migración de terrenos cobra y registra en una sola transacción y no abre la tabla al público", async () => {
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync(new URL("../supabase/migrations/20261223000345_el_clan_terrenos.sql", import.meta.url), "utf8");
  assert.match(sql, /for update/);
  assert.match(sql, /update public\.profiles set coins = coins - p_precio/);
  assert.match(sql, /revoke all on table public\.el_clan_terrenos from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.el_clan_comprar_terreno.*to service_role/);
});

test("territorio: las parcelas son polígonos irregulares que no se solapan y no forman círculos", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const plaza = plazasDe("pradera")[0];
  const lotes = T.lotesDe(plaza, [], []);
  const areas = new Set(lotes.map((l) => Math.round(l.area / 500)));
  assert.ok(areas.size >= 6, "las parcelas tienen tamaños distintos");
  for (const l of lotes) {
    // Un círculo perfecto tendría radio máximo ≈ radio equivalente: aquí el contorno es claramente irregular.
    const rs = l.poly.map(([x, y]) => Math.hypot(x - l.x, y - l.y));
    assert.ok(Math.max(...rs) / Math.min(...rs) > 1.25);
  }
  let solapes = 0, n = 0;
  for (let i = 0; i < 6000; i++) {
    const x = plaza.x + ((i * 7919) % 700) - 350, y = plaza.y + ((i * 104729) % 700) - 350;
    n++;
    if (lotes.filter((l) => T.dentroPoly(l.poly, x, y)).length > 1) solapes++;
  }
  assert.ok(solapes / n < 0.003, `solapes ${solapes}/${n}`);
  const base = T.manchaBase(plaza.x, plaza.y, 40);
  // El primer anillo conecta directamente con el núcleo. El segundo anillo
  // se desbloquea por cadena y conecta con su parcela interior correspondiente.
  for (const l of lotes.filter((parcela) => parcela.anillo === 0)) {
    assert.equal(T.polysSeCruzan(base, l.poly), true, `la parcela interior ${l.id} debe enlazarse con el núcleo del reino`);
  }
});

test("edificios: solo se construye dentro de las propiedades del clan, sin pisar el castillo ni otros edificios", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const E = await jiti.import("../lib/game/clanes/mundo/edificios.ts");
  const plaza = { x: 3842, y: 4109 };
  const L = T.lotesDe(plaza, [], []);
  const casa = E.TIPO_POR_ID.get("casa_pequena");
  const base = { plaza, nivel: 20, lotes: [0], edificios: [] };
  assert.equal(E.puedeConstruir(base, casa, L[0].x, L[0].y).ok, true);
  assert.equal(E.puedeConstruir(base, casa, L[3].x, L[3].y).ok, false, "parcela sin comprar");
  assert.equal(E.puedeConstruir(base, casa, plaza.x, plaza.y).ok, false, "castillo");
  assert.equal(E.puedeConstruir(base, casa, -5, 100).ok, false, "fuera del mapa");
  const con = { ...base, edificios: [{ id: "a", tipo: "casa_pequena", x: L[0].x, y: L[0].y }] };
  assert.equal(E.puedeConstruir(con, casa, L[0].x + 6, L[0].y).ok, false, "solape");
  assert.equal(E.puedeConstruir(con, casa, L[0].x + 18, L[0].y).ok, true, "con pasillo");
  assert.ok(E.CATALOGO.every((t) => t.honor > 0 && t.w >= 4 && t.h >= 4 && t.id.match(/^[a-z_]{3,30}$/) && t.requiereNivel >= 1));
  const molino = E.TIPO_POR_ID.get("molino");
  assert.equal(E.puedeConstruir({ ...base, nivel: 1 }, casa, L[0].x, L[0].y).ok, true, "la casa pequeña está disponible desde la fundación");
  assert.equal(E.puedeConstruir({ ...base, nivel: 1 }, molino, L[0].x, L[0].y).ok, false, "el molino se desbloquea más adelante");
  assert.match(E.puedeConstruir({ ...base, nivel: 1 }, molino, L[0].x, L[0].y).motivo, /nivel 8/i);
});

test("fortaleza inicial: una sola casa y las defensas aparecen únicamente al construirlas", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../components/game/clanes/fortaleza.ts", import.meta.url), "utf8");
  // Con murallas 0 solo hay casa: ni empalizada ni sectores de piedra ni soldados.
  const C = await jiti.import("../lib/game/clanes/fortaleza-capas.ts");
  assert.equal(C.etapaPorMurallas(0), 1);
  assert.equal(C.avanceEmpalizada(0), 0);
  assert.deepEqual(C.sectoresVisibles({ murallas: 0, torres: 40, porton: 40, salon: 40 }), []);
  assert.match(source, /const casaSalon = salon >= 25/);
  assert.match(source, /function bloquesEmpalizada/);
  assert.match(source, /total <= 0 \? 0/);
  assert.doesNotMatch(source, /const CRECE/);
});

test("versionado de terreno: un resultado viejo nunca pisa el terreno actualizado", async () => {
  const { Versiones } = await jiti.import("../lib/game/clanes/mundo/versiones.ts");
  const ver = new Versiones();
  const chunk = { x0: 1000, y0: 1000, x1: 1256, y1: 1256 };
  const lejano = { x0: 5000, y0: 5000, x1: 5256, y1: 5256 };
  // El worker empieza a pintar el pedazo con la versión 0...
  const vPedida = ver.v;
  // ...y mientras tanto cambia un territorio que toca ese pedazo.
  ver.registrar([{ x0: 1100, y0: 1100, x1: 1300, y1: 1300 }]);
  assert.equal(ver.vigente(chunk, vPedida), false, "el resultado viejo se rechaza");
  assert.equal(ver.vigente(lejano, vPedida), true, "un pedazo que el cambio no tocó sigue valiendo");
  assert.equal(ver.vigente(chunk, ver.v), true, "pintado con la versión actual vale");
  // Dos cambios seguidos: pintado entre ambos tampoco vale si el segundo lo toca.
  const entre = ver.v;
  ver.registrar([{ x0: 900, y0: 900, x1: 1050, y1: 1050 }]);
  assert.equal(ver.vigente(chunk, entre), false);
  assert.equal(ver.vigente(chunk, ver.v), true);
  // Historial recortado: por seguridad se rechaza.
  for (let i = 0; i < 80; i++) ver.registrar([{ x0: 9000, y0: 9000, x1: 9001, y1: 9001 }]);
  assert.equal(ver.vigente(lejano, 0), false);
});

test("exclusividad: una fortaleza nueva nunca nace sobre propiedades compradas", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const P = await jiti.import("../lib/game/clanes/mundo/plazas.ts");
  const R = await jiti.import("../lib/game/clanes/mundo/rutas.ts");
  const region = "pradera";
  const plazas = R.plazasDe(region);
  assert.ok(plazas.length > 4);
  // El primer clan compra TODOS los lotes que pueda alrededor de su plaza.
  const clanes = [{ id: "a", color: "#f00", px: plazas[0].x, py: plazas[0].y, nivel: 40 }];
  const compra = (c) => {
    const lotes = [];
    for (let pasada = 0; pasada < 2; pasada++) {
      const ajenos = T.territoriosDe(clanes.filter((o) => o.id !== c.id), Object.fromEntries(clanes.map((o) => [o.id, o.lotes ?? []])));
      for (const l of T.lotesDe({ x: c.px, y: c.py }, lotes, ajenos)) if (!l.bloqueo && !lotes.includes(l.id)) lotes.push(l.id);
    }
    c.lotes = lotes;
  };
  compra(clanes[0]);
  assert.ok(clanes[0].lotes.length >= 4, "el clan A compró varias parcelas");
  // Fundan más clanes en esa región: cada plaza elegida debe estar libre de propiedades reales.
  for (let i = 1; i < plazas.length; i++) {
    const terr = T.territoriosDe(clanes, Object.fromEntries(clanes.map((o) => [o.id, o.lotes ?? []])));
    const ocupadas = clanes.map((c) => ({ x: c.px, y: c.py }));
    const pl = P.elegirPlaza(region, ocupadas, "clan" + i, terr);
    if (!pl) break;
    for (const t of terr) assert.ok(!t.poly || !T.dentroPoly(t.poly, pl.x, pl.y), `plaza ${i} cae dentro de una propiedad`);
    const reserva = T.manchaBase(pl.x, pl.y, 40);
    for (const t of terr) assert.ok(!T.tocaTerritorio(reserva, t), `la base de la plaza ${i} toca una propiedad`);
    clanes.push({ id: "c" + i, color: "#00f", px: pl.x, py: pl.y, nivel: 1, lotes: [] });
  }
  assert.ok(clanes.length >= 2, "se pudo fundar al menos un clan más");
  // Una plaza metida en medio de las parcelas compradas por A se rechaza.
  const l0 = T.geometriaLote({ x: plazas[0].x, y: plazas[0].y }, clanes[0].lotes[0]);
  const terrA = T.territoriosDe([clanes[0]], { a: clanes[0].lotes });
  const dentro = P.plazaLibre({ x: l0.x, y: l0.y }, [{ x: plazas[0].x, y: plazas[0].y }], terrA);
  assert.equal(dentro.ok, false);
  // La base nunca se reemplaza: territoriosDe devuelve base + parcelas.
  assert.ok(terrA.some((t) => t.lote === undefined) && terrA.some((t) => t.lote !== undefined));
});

test("parcelas: intersección real de polígonos y motivos de bloqueo", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const cuad = (x, y, s) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  assert.equal(T.polysSeCruzan(cuad(0, 0, 10), cuad(5, 5, 10)), true, "se cruzan");
  assert.equal(T.polysSeCruzan(cuad(0, 0, 10), cuad(3, 3, 2)), true, "uno dentro del otro");
  assert.equal(T.polysSeCruzan(cuad(0, 0, 10), cuad(20, 0, 5)), false, "separados");
  assert.equal(T.polysSeCruzan(cuad(0, 0, 10), cuad(10, 0, 10)), false, "solo comparten frontera");
  for (const k of ["agua", "ocupado", "fuera", "hostil", "cadena"]) assert.ok(T.MOTIVO_BLOQUEO[k]?.length > 10, `motivo de ${k}`);
  // Un lote cuyo polígono real choca con una propiedad ajena queda bloqueado como "ocupado".
  const plaza = { x: 3842, y: 4109 };
  const libre = T.lotesDe(plaza, [], []);
  const objetivo = libre.find((l) => !l.bloqueo && l.anillo === 0);
  const ajeno = { x: objetivo.x, y: objetivo.y, r: objetivo.r, poly: cuad(objetivo.x - 5, objetivo.y - 5, 10) };
  const con = T.lotesDe(plaza, [], [ajeno]).find((l) => l.id === objetivo.id);
  assert.equal(con.bloqueo, "ocupado");
  // Un círculo equivalente lejano al polígono real no bloquea (antes sí podía).
  const lejos = { x: objetivo.x, y: objetivo.y, r: 2, poly: cuad(objetivo.x + objetivo.r * 3, objetivo.y, 4) };
  assert.equal(T.lotesDe(plaza, [], [lejos]).find((l) => l.id === objetivo.id).bloqueo, null);
});

test("ejército: catálogo con precios escalonados, capacidad por cuartel y tiempos que mejoran", async () => {
  const E = await jiti.import("../lib/game/clanes/ejercito.ts");
  const ids = E.UNIDADES.map((u) => u.id);
  assert.deepEqual(ids, ["espadachin", "lancero", "arquero", "caballeria", "caballero_pesado", "guardia_real"]);
  // Precios y requisitos crecen con la potencia; ninguno es gratis.
  const costos = E.UNIDADES.map((u) => u.costo);
  assert.ok(costos.every((c, i) => c > 0 && (i === 0 || c >= costos[i - 1])), "precios escalonados");
  assert.ok(E.UNIDAD_POR_ID.get("guardia_real").costo >= 10 * E.UNIDAD_POR_ID.get("espadachin").costo, "la élite es extremadamente cara");
  assert.ok(E.UNIDAD_POR_ID.get("caballeria").velocidad > E.UNIDAD_POR_ID.get("espadachin").velocidad, "la caballería es rápida");
  assert.ok(E.UNIDAD_POR_ID.get("caballero_pesado").salud > E.UNIDAD_POR_ID.get("caballeria").salud, "el pesado es más resistente");
  assert.ok(E.UNIDADES.every((u) => /^[a-z_]{3,24}$/.test(u.id) && u.cuartel >= 1 && u.dano > 0 && u.salud > 0));
  assert.equal(E.capacidadEjercito(0), 8);
  assert.equal(E.capacidadEjercito(1) - E.capacidadEjercito(0), 4, "la base calcula la capacidad con estos mismos dos números");
  assert.ok(E.capacidadEjercito(40) > E.capacidadEjercito(10));
  assert.deepEqual(E.desbloqueadas(2).map((u) => u.id), ["espadachin"]);
  assert.equal(E.desbloqueadas(40).length, 6);
  const esp = E.UNIDAD_POR_ID.get("espadachin");
  assert.ok(E.segundosEntrenamiento(esp, 40) < E.segundosEntrenamiento(esp, 1), "un cuartel alto entrena más rápido");
  assert.ok(E.segundosEntrenamiento(esp, 40) >= 0.6 * esp.entrenamiento - 1, "la mejora tiene techo");
});


test("bosque: despejar vegetación afecta solo al territorio base del clan y mantiene sus parcelas", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const clan = { id: "clan-prueba", color: "#aa8844", px: 3842, py: 4109, nivel: 20 };
  const antes = T.territoriosDe([clan], { "clan-prueba": [0] });
  const despues = T.territoriosDe([clan], { "clan-prueba": [0] }, ["clan-prueba"]);
  const baseAntes = antes.find((t) => t.lote === undefined);
  const baseDespues = despues.find((t) => t.lote === undefined);
  const parcelaDespues = despues.find((t) => t.lote === 0);
  assert.equal(baseAntes.limpio, false);
  assert.equal(baseDespues.limpio, true);
  assert.equal(parcelaDespues.limpio, undefined, "las parcelas compradas conservan su propia regla de tala");
  assert.equal(despues.filter((t) => t.limpio).length, 1);
});

test("despeje de bosque: la migración es idempotente, valida el rol y no toca PeakCoins", async () => {
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync(new URL("../supabase/migrations/20261223235900_el_clan_despejar_bosque.sql", import.meta.url), "utf8");
  const pintor = readFileSync(new URL("../lib/game/clanes/mundo/pintor.ts", import.meta.url), "utf8");
  const vista = readFileSync(new URL("../lib/game/clanes/mundo/vista.ts", import.meta.url), "utf8");
  assert.match(sql, /add column if not exists bosque_despejado_at/);
  assert.match(sql, /private\.el_puede\(me\.rol, 'mejorar'\)/);
  assert.match(sql, /for update/);
  assert.match(sql, /grant execute on function public\.el_clan_despejar_base.*to service_role/);
  assert.doesNotMatch(sql, /update\s+public\.profiles\s+set\s+(?:coins|peakcoins)\s*=/i);
  assert.match(pintor, /c\.lote !== undefined \|\| c\.limpio/);
  assert.match(vista, /c\.limpio \? 1 : 0/);
});


test("despeje: retira la copa de los árboles que sobresale del lindero sin extender la limpieza a toda la parcela vecina", async () => {
  const P = await jiti.import("../lib/game/clanes/mundo/pintor.ts");
  assert.equal(P.margenDespeje("sv:tree_oak_large"), 14);
  assert.equal(P.margenDespeje("sr:arbol_3"), 14);
  assert.equal(P.margenDespeje("p:muerto"), 14);
  assert.equal(P.margenDespeje("sv:bush_green"), 8);
});

test("despeje: confirmación integrada de Clanes, sin diálogo nativo del navegador", async () => {
  const { readFileSync } = await import("node:fs");
  const ui = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../components/game/clanes/clanes.module.css", import.meta.url), "utf8");
  assert.match(ui, /despejeOverlay/);
  assert.match(ui, /aria-modal="true"/);
  assert.match(ui, /setConfirmarDespeje\(true\)/);
  assert.doesNotMatch(ui, /window\.confirm/);
  assert.match(css, /\.despejeDialog/);
  assert.match(css, /\.despejeConfirmar/);
});


test("territorios: los bordes solapados se fusionan y no dejan una circunferencia interior", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const a = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const b = [[8, 0], [18, 0], [18, 10], [8, 10]];
  const edges = T.bordesUnion([a, b]);
  const length = edges.reduce((sum, [x0, y0, x1, y1]) => sum + Math.hypot(x1 - x0, y1 - y0), 0);
  assert.ok(Math.abs(length - 56) < 0.1, `el perímetro unido debe ser 56, fue ${length}`);
  assert.equal(edges.some(([x0, , x1]) => Math.abs(x0 - 8) < 0.01 && Math.abs(x1 - 8) < 0.01), false);
  assert.equal(edges.some(([x0, , x1]) => Math.abs(x0 - 10) < 0.01 && Math.abs(x1 - 10) < 0.01), false);
});

test("territorios: la primera parcela se solapa con la base y forma una propiedad continua", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const plaza = { x: 3842, y: 4109 };
  const base = T.manchaBase(plaza.x, plaza.y, 1);
  const parcela = T.geometriaLote(plaza, 0).poly;
  assert.equal(T.polysSeCruzan(base, parcela), true, "la parcela debe entrar en el núcleo ya propio");
});

test("despeje: elimina árboles cuya copa toca el territorio aunque el tronco esté fuera", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const territorio = [{ x: 5, y: 5, r: 8, poly: [[0, 0], [10, 0], [10, 10], [0, 10]] }];
  assert.equal(T.rectanguloTocaTerritorio(territorio, 9, 4, 14, 6), true);
  assert.equal(T.rectanguloTocaTerritorio(territorio, 11, 11, 12, 12), false);
});


test("plazas de fundación: el marcador desaparece al quedar dentro de una propiedad comprada", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const propiedad = [{ x: 50, y: 50, r: 80, poly: [[0, 0], [100, 0], [100, 100], [0, 100]] }];
  assert.equal(T.plazaFundacionOcupada(propiedad, 48, 50, 62), true);
  assert.equal(T.plazaFundacionOcupada(propiedad, 240, 240, 62), false);
});

test("patrullas: el anillo queda fuera de toda la huella de torres y murallas", async () => {
  const R = await jiti.import("../lib/game/clanes/patrullas.ts");
  // Ciudadela imperial, nivel 40: el ancho visual máximo actual de la fortaleza.
  const anchoMaximo = 114 * (0.92 + (40 / 40) * 0.22);
  const { radioX, radioY } = R.radiosPatrulla(anchoMaximo, 0, 34);
  const medioAncho = anchoMaximo / 2;
  const medioAlto = anchoMaximo * (300 / 480) / 2;
  assert.ok(radioX > medioAncho + 30, "el guardia debe quedar fuera de las torres laterales");
  assert.ok(radioY > medioAlto + 30, "el guardia debe quedar fuera de las murallas frontal y trasera");
  assert.ok((medioAncho / radioX) ** 2 + (medioAlto / radioY) ** 2 < 1,
    "la elipse de patrulla no debe cruzar ni siquiera las esquinas de la huella de la fortaleza");
  const segundoAnillo = R.radiosPatrulla(anchoMaximo, 1, 34);
  assert.ok(segundoAnillo.radioX > radioX && segundoAnillo.radioY > radioY);
});

test("patrullas: los soldados recorren una ruta continua y animan cuatro cuadros direccionales", async () => {
  const R = await jiti.import("../lib/game/clanes/patrullas.ts");
  const a = R.pasoPatrulla(500, 600, 0, 0, 4);
  const b = R.pasoPatrulla(500, 600, 9000, 0, 4);
  const otros = R.pasoPatrulla(500, 600, 0, 1, 4);
  assert.notDeepEqual([a.x, a.y], [b.x, b.y], "la patrulla debe caminar con el paso del tiempo");
  assert.notDeepEqual([a.x, a.y], [otros.x, otros.y], "cada soldado debe tener un desfase propio");
  assert.ok(["up", "down", "left", "right"].includes(a.direccion));
  assert.ok(a.cuadro >= 0 && a.cuadro < 4);
  assert.ok(Math.abs(Math.hypot(a.x - 500, a.y - 600) - 72) < 15);
});

test("patrullas: el ejército publica grupos asignados y el mapa carga sprites de caminar", async () => {
  const { readFileSync } = await import("node:fs");
  const app = readFileSync(new URL("../components/game/clanes/ClanesApp.tsx", import.meta.url), "utf8");
  const pantalla = readFileSync(new URL("../components/game/clanes/EjercitoPantalla.tsx", import.meta.url), "utf8");
  const mapa = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  assert.match(app, /api<EstadoEjercitoMapa>\("\/api\/el-dorado\/clanes\/ejercito"\)/);
  assert.match(pantalla, /g\.destino === "patrulla" && !g\.entrenando/);
  assert.match(mapa, /_walk_\$\{direccion\}\.png/);
  assert.match(mapa, /pasoPatrulla\(/);
  assert.match(mapa, /patrullas, spritesPatrulla/);
});

test("ClanesApp: todos los Hooks se ejecutan antes de los retornos de carga y error", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../components/game/clanes/ClanesApp.tsx", import.meta.url), "utf8");
  const hook = source.indexOf("const nivelesPropias = useMemo(");
  const errorReturn = source.indexOf("if (error) return");
  const loadingReturn = source.indexOf("if (!panel) return");
  assert.ok(hook >= 0 && errorReturn > hook && loadingReturn > hook,
    "useMemo debe declararse antes de ambos retornos tempranos");
  assert.match(source.slice(hook, errorReturn), /panel\?\.estructuras/);
});


test("terrenos: precio por superficie, prima por bosque y mínimo de 750 PeakCoins", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  assert.equal(T.precioTerreno(1, "llanura"), 750);
  assert.equal(T.precioTerreno(9503, "llanura"), 800);
  assert.equal(T.precioTerreno(9503, "bosque"), 1150);
  assert.ok(T.precioTerreno(20000, "llanura") > T.precioTerreno(9503, "llanura"));
  assert.ok(T.precioTerreno(20000, "bosque") > T.precioTerreno(20000, "llanura"));
});

test("mejoras: las esperas quedan entre uno y seis minutos y el resto de costes no se redefine", async () => {
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync(new URL("../supabase/migrations/20261224164739_clanes_construction_cadence_and_area_pricing.sql", import.meta.url), "utf8");
  assert.match(sql, /UPDATE private\.el_costos\s+SET minutos = GREATEST\(1, LEAST\(6, 1 \+ FLOOR\(\(nivel - 1\)::numeric \/ 7\)::integer\)\)/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.el_clan_comprar_terreno/);
  assert.match(sql, /GREATEST\(\s*750,/);
  assert.match(sql, /p_tipo WHEN 'bosque' THEN 0\.12 ELSE 0\.08/);
  assert.match(sql, /UPDATE public\.profiles\s+SET coins = coins - v_precio/);
});

test("fortaleza: usa capas separadas (sin el PNG completo de Tiled), puertas animadas, antorchas, cofres y los nueve personajes", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const source = readFileSync(new URL("../components/game/clanes/fortaleza.ts", import.meta.url), "utf8");
  const panel = readFileSync(new URL("../components/game/clanes/estructuras-historicas.ts", import.meta.url), "utf8");
  const mundo = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  const root = new URL("../public/game/el-dorado/clanes/fortress/", import.meta.url);
  for (const file of ["gate.png", "torch.png", "chest.png", "fire.png", "capas/estructura.png", "capas/mapa.json"]) {
    assert.equal(existsSync(new URL(file, root)), true, "falta recurso de fortaleza: " + file);
  }
  for (const file of [
    "characters/character-1/idle.png",
    "characters/character-1/walk.png",
    "characters/character-5/walk.png",
    "characters/character-9/idle.png",
    "characters/character-9/walk.png",
  ]) assert.equal(existsSync(new URL(file, root)), true, "falta hoja de personaje: " + file);
  // El mapa de demostración completo (césped amarillo, caminos y árboles) no se carga ni se dibuja.
  assert.doesNotMatch(source, /fortress\/map\.png/);
  assert.doesNotMatch(source, /a\.map\b/);
  assert.match(source, /fortress\/capas\/estructura\.png/);
  assert.match(source, /Array\.from\(\{ length: 9 \}/);
  assert.match(source, /function dibujarSoldados/);
  assert.match(source, /function drawGate/);
  assert.match(mundo, /const nivelClan = Math\.max\(0, Math\.min\(40/);
});

test("fortaleza: la capa de estructura no trae césped, caminos ni árboles y el portón está donde lo dibuja el motor", async () => {
  const { readFileSync } = await import("node:fs");
  const sharp = (await import("sharp")).default;
  const mapa = JSON.parse(readFileSync(new URL("../public/game/el-dorado/clanes/fortress/capas/mapa.json", import.meta.url), "utf8"));
  const { data, info } = await sharp(new URL("../public/game/el-dorado/clanes/fortress/capas/estructura.png", import.meta.url).pathname).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 720);
  assert.equal(info.height, 480);
  // El mapa original era 100 % opaco (suelo incluido); la estructura sola ocupa menos de la mitad del lienzo.
  let opacos = 0, verdes = 0, amarillos = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    opacos++;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (g > r + 10 && g > b + 10) verdes++;
    if (g > r && g > 150 && b < 90) amarillos++; // el amarillo verdoso del césped; el ámbar de los faroles tiene r > g
  }
  assert.ok(opacos / (720 * 480) < 0.5, "demasiado opaca: " + opacos);
  assert.ok(verdes / opacos < 0.002, "quedan píxeles verdes de césped: " + verdes);
  assert.equal(amarillos, 0, "queda césped amarillo del mapa de demostración");
  // El portón del mapa original estaba en (416, 352): el motor lo dibuja ahí, no 16 px a la izquierda.
  assert.deepEqual(mapa.porton, [416, 352]);
  assert.equal(mapa.hueco.length, 15);
});


test("mapa de clanes: la fortaleza usa la misma escena y progresión visual que la pestaña Reino", async () => {
  const { readFileSync } = await import("node:fs");
  const mapa = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  const reino = readFileSync(new URL("../components/game/clanes/ReinoMejoras.tsx", import.meta.url), "utf8");
  const escena = readFileSync(new URL("../components/game/clanes/reino-escena.ts", import.meta.url), "utf8");
  assert.match(mapa, /from "@\/components\/game\/clanes\/reino-escena"/);
  assert.match(mapa, /dibujarEscenaReino\(context, a, datos/);
  assert.match(mapa, /const miniatura = thumbs\.get\(it\.f\.id\)/);
  assert.match(mapa, /nivelesFuente = f\.niveles \?\? \(f\.id === propio \? nivelesPropias : null\)/);
  assert.match(mapa, /const lotes = terrenos\[f\.id\] \?\? \[\]/);
  assert.match(reino, /dibujarEscenaReino\(g, assets/);
  assert.match(escena, /const cap = capitalDe\(d\.niveles, op\.lotes \?\? 0, \{ plaza: op\.plaza, nivelClan: op\.nivelClan \}\)/);
  assert.doesNotMatch(mapa, /drawFortaleza\(context/);
});

test("fortaleza: la etapa visual y cada sector del castillo solo aparecen con su nivel real", async () => {
  const C = await jiti.import("../lib/game/clanes/fortaleza-capas.ts");
  assert.deepEqual([0, 1, 7, 8, 15, 16, 27, 28, 40].map(C.etapaPorMurallas), [1, 2, 2, 3, 3, 4, 4, 5, 5]);
  assert.deepEqual(C.sectoresVisibles({}), []);
  assert.deepEqual(C.sectoresVisibles({ murallas: 7, torres: 40 }), [], "con murallas de madera no hay piedra aunque haya torres");
  assert.deepEqual(C.sectoresVisibles({ murallas: 8 }), ["sur"]);
  assert.deepEqual(C.sectoresVisibles({ murallas: 8, torres: 1 }), ["sur", "torreO"]);
  assert.deepEqual(C.sectoresVisibles({ murallas: 16, torres: 8 }), ["sur", "torreO"], "la segunda torre pide torres 9");
  assert.deepEqual(C.sectoresVisibles({ murallas: 16, torres: 9 }), ["sur", "torreO", "torreNE"]);
  assert.deepEqual(C.sectoresVisibles({ murallas: 27, torres: 40 }), ["sur", "torreO", "torreNE"], "la ciudadela pide murallas 28");
  assert.deepEqual(C.sectoresVisibles({ murallas: 28, torres: 9 }), ["sur", "torreO", "torreNE", "norte"]);
  assert.equal(C.avanceEmpalizada(0), 0);
  assert.equal(C.avanceEmpalizada(2), 0.5);
  assert.equal(C.avanceEmpalizada(4), 1);
  assert.equal(C.avanceEmpalizada(40), 1);
});

test("fortaleza: la rejilla bloquea muros, torres y objetos; escalera y suelos de piedra se pisan; el portón solo pasa si existe", async () => {
  const { readFileSync } = await import("node:fs");
  const C = await jiti.import("../lib/game/clanes/fortaleza-capas.ts");
  const mapa = JSON.parse(readFileSync(new URL("../public/game/el-dorado/clanes/fortress/capas/mapa.json", import.meta.url), "utf8"));
  const todos = C.SECTORES.slice();
  const sinPorton = C.rejillaCastillo(mapa, todos, { portonPasable: false, bloques: [] });
  const conPorton = C.rejillaCastillo(mapa, todos, { portonPasable: true, bloques: [] });
  // Cada celda sólida de cada sector construido está bloqueada, salvo suelos de piedra y escalera.
  let solidas = 0;
  for (const s of todos) for (const [x, y] of mapa.sectores[s]) {
    const t = mapa.tipo[y][x];
    if (t === "S" || t === "o") { solidas++; assert.equal(C.celdaLibre(conPorton, x, y), false, `muro transitable en ${x},${y}`); }
    if (t === "F") assert.equal(C.celdaLibre(conPorton, x, y), true, `suelo de piedra bloqueado en ${x},${y}`);
  }
  assert.ok(solidas > 300);
  const [ex0, ey0, ex1, ey1] = mapa.escaleras;
  for (let y = ey0; y <= ey1; y++) for (let x = ex0; x <= ex1; x++) assert.equal(C.celdaLibre(conPorton, x, y), true, "escalera bloqueada");
  // portón: pared sin portón, paso con portón
  for (const [x, y] of mapa.hueco) {
    assert.equal(C.celdaLibre(sinPorton, x, y), false);
    assert.equal(C.celdaLibre(conPorton, x, y), true);
  }
  assert.equal(C.rutaEntre(sinPorton, [28, 27], [28, 24]), null, "sin portón no se entra al arco");
  assert.ok(C.rutaEntre(conPorton, [28, 27], [28, 24]));
  // El patio es alcanzable desde la plataforma norte por la escalera, pero no desde el exterior: hay muros de por medio.
  assert.ok(C.rutaEntre(conPorton, [28, 13], [20, 3]), "la escalera une patio y plataforma");
  assert.equal(C.rutaEntre(conPorton, [28, 13], [5, 5]), null, "el patio no se puede cruzar hacia el exterior");
  assert.equal(C.rutaEntre(conPorton, [30, 19], [5, 5]), null, "el adarve sur no baja al césped por los parapetos");
  // Sin sectores construidos todo es césped libre: nada bloquea lo que no existe.
  const vacio = C.rejillaCastillo(mapa, [], { portonPasable: false, bloques: [] });
  assert.equal(C.celdaLibre(vacio, 20, 3), true);
  assert.equal(C.celdaLibre(vacio, 28, 24), true);
  // Un edificio bloquea su huella
  const conEdificio = C.rejillaCastillo(mapa, [], { portonPasable: false, bloques: [{ x: 64, y: 96, w: 48, h: 20 }] });
  assert.equal(C.celdaLibre(conEdificio, 5, 6), false);
});

test("fortaleza: las rutas de patrulla solo pisan celdas libres, en todo instante y en todas las etapas", async () => {
  const { readFileSync } = await import("node:fs");
  const C = await jiti.import("../lib/game/clanes/fortaleza-capas.ts");
  const mapa = JSON.parse(readFileSync(new URL("../public/game/el-dorado/clanes/fortress/capas/mapa.json", import.meta.url), "utf8"));
  const niveles = [
    { murallas: 8, torres: 0, porton: 3 },
    { murallas: 20, torres: 12, porton: 12 },
    { murallas: 36, torres: 36, porton: 30 },
  ];
  for (const n of niveles) {
    const visibles = C.sectoresVisibles(n);
    const rej = C.rejillaCastillo(mapa, visibles, { portonPasable: n.porton > 0, bloques: [{ x: 48, y: 90, w: 60, h: 20 }] });
    const zonas = [[28, 27], [28, 13], [30, 19], [28, 28]];
    for (const semilla of zonas) {
      const comp = C.componenteDe(rej, semilla);
      if (comp.size < 8) continue;
      for (let i = 0; i < 6; i++) {
        const paradas = C.elegirParadas(rej, comp, () => true, 4, 1000 + i);
        const ruta = C.rutaPatrulla(rej, paradas);
        assert.ok(ruta, "ruta nula para semilla " + semilla);
        for (const [x, y] of ruta.puntos) assert.equal(C.celdaLibre(rej, x, y), true, `la ruta pisa ${x},${y}`);
        for (let k = 0; k < 200; k++) {
          const p = C.posicionEnRuta(ruta, k * 0.37);
          // entre dos celdas libres contiguas: el soldado nunca queda dentro de una celda bloqueada
          const x0 = Math.floor(p.x), y0 = Math.floor(p.y), x1 = Math.ceil(p.x), y1 = Math.ceil(p.y);
          assert.equal(C.celdaLibre(rej, x0, y0) && C.celdaLibre(rej, x1, y1) && C.celdaLibre(rej, x0, y1) && C.celdaLibre(rej, x1, y0), true, `soldado atravesando pared en ${p.x},${p.y}`);
        }
      }
    }
  }
});

test("fortaleza: la etapa sigue al nivel del clan y la puerta abre y cierra en ciclo", async () => {
  const F = await jiti.import("../components/game/clanes/fortaleza.ts");
  assert.equal(F.etapaFortaleza(1), 1);
  assert.equal(F.etapaFortaleza(2), 2);
  assert.equal(F.etapaFortaleza(3), 3);
  assert.equal(F.etapaFortaleza(4), 4);
  assert.equal(F.etapaFortaleza(5), 5);
  assert.equal(F.etapaFortaleza(40), 5);
  assert.deepEqual(Array.from({ length: 12 }, (_, i) => F.framePuerta(i * 110, 0)), [0,1,2,3,4,5,5,4,3,2,1,0]);
  assert.ok(F.framePuerta(440, 40) >= 0 && F.framePuerta(440, 40) <= 5);
});


test("modo admin de Clanes: honor desacoplado del nivel, mejoras instantáneas y sin materiales", async () => {
  const { readFileSync } = await import("node:fs");
  const migration = readFileSync(new URL("../supabase/migrations/20261224184316_el_mejorar_admin.sql", import.meta.url), "utf8");
  const api = readFileSync(new URL("../app/api/el-dorado/clanes/route.ts", import.meta.url), "utf8");
  const constructor = readFileSync(new URL("../components/game/clanes/ConstructorReino.tsx", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS private\.el_clan_admin_modos/);
  assert.match(migration, /p\.role = 'admin'/);
  assert.match(migration, /honor_total = honor_total \+ p_delta,[\s\S]*honor_disponible = honor_disponible \+ p_delta\s*WHERE id = p_clan/);
  assert.match(migration, /public\.el_mejorar_admin/);
  assert.match(migration, /mejora_hasta = NULL/);
  assert.match(migration, /materiales_cobrados', false/);
  assert.match(migration, /tiempo_segundos', 0/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.el_mejorar_admin\(uuid, text\) TO service_role/);
  const adminFn = migration.split("CREATE OR REPLACE FUNCTION public.el_mejorar_admin")[1] ?? "";
  assert.doesNotMatch(adminFn, /juego_partidas|jsonb_each_text|k\.materiales|make_interval|k\.minutos/);
  assert.match(api, /supabaseAdmin\.rpc\("el_admin_modo_pruebas"/);
  assert.match(api, /EL_DORADO_ADMIN_PRUEBAS === "off"/);
  // El modo de pruebas del admin sigue activo en el constructor: el servidor no cobra honor y el editor lo dice.
  assert.match(api, /const gratis = await esAdminPruebas\(user\)/);
  assert.match(api, /honor: gratis \? 0 : PIEZA_POR_ID/);
  assert.match(constructor, /Gratis \(modo de pruebas\)/);
});

test("fortaleza: murallas, torres y portón cambian de silueta antes de desbloquear el castillo de piedra", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../components/game/clanes/fortaleza.ts", import.meta.url), "utf8");
  assert.match(source, /nivelMurallas >= 5/);
  assert.match(source, /nivelMurallas >= 6/);
  assert.match(source, /nivelMurallas >= 7/);
  assert.match(source, /if \(nivelTorres > 0\)/);
  assert.match(source, /nivel >= 3[\s\S]*nivel >= 5[\s\S]*nivel >= 8[\s\S]*nivel >= 16[\s\S]*nivel >= 25/);
  assert.match(source, /empalizada\(g, a, n\("murallas"\), n\("porton"\), n\("torres"\)/);
  assert.match(source, /village-stone-wall/);
});

test("fortaleza: cada mejora temprana agrega arquitectura propia al edificio correspondiente", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../components/game/clanes/fortaleza.ts", import.meta.url), "utf8");
  for (const pattern of [
    /const casaSalon = salon >= 25/,
    /if \(salon >= 3\)/,
    /if \(salon >= 5\)/,
    /if \(biblioteca >= 5\)/,
    /if \(cuartel >= 3\)/,
    /if \(cuartel >= 5\)/,
    /if \(herreria >= 5\)/,
    /if \(establos >= 3\)/,
    /if \(establos >= 5\)/,
    /if \(almacen >= 3\)/,
    /if \(almacen >= 5\)/,
    /if \(salon >= 3\)/,
    /if \(biblioteca >= 5\)/,
    /if \(cuartel >= 3\)/,
    /if \(herreria >= 5\)/,
    /if \(establos >= 3\)/,
    /function edificiosPueblo/,
    /if \(nivel >= 3\)/,
    /if \(nivel >= 5\)/,
  ]) assert.match(source, pattern);
});

test("fortalezas del mapa: la API adjunta los niveles de estructuras reales de cada clan visible", async () => {
  const { readFileSync } = await import("node:fs");
  const api = readFileSync(new URL("../app/api/el-dorado/clanes/route.ts", import.meta.url), "utf8");
  const mapa = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  assert.match(api, /from\("el_clan_estructuras"\)/);
  assert.match(api, /select\("clan_id,estructura,nivel"\)/);
  assert.match(api, /niveles:\s*porClan\.get/);
  assert.match(mapa, /niveles\?: Record<string, number> \| null/);
  assert.match(mapa, /const nivelesFuente = f\.niveles \?\? \(f\.id === propio \? nivelesPropias : null\)/);
  assert.doesNotMatch(mapa, /f\.id === propio && nivelesPropias\s*\?\s*Object\.fromEntries/);
});

test("constructor de clanes: conserva su código con terreno compartido, pero ya no está enlazado en la app; la pestaña es Reino", async () => {
  const { readFileSync } = await import("node:fs");
  const constructor = readFileSync(new URL("../components/game/clanes/ConstructorReino.tsx", import.meta.url), "utf8");
  const app = readFileSync(new URL("../components/game/clanes/ClanesApp.tsx", import.meta.url), "utf8");
  const mundo = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../components/game/clanes/constructor.module.css", import.meta.url), "utf8");
  const pageCss = readFileSync(new URL("../components/game/clanes/clanes.module.css", import.meta.url), "utf8");
  const compartida = readFileSync(new URL("../lib/game/clanes/mundo/vista-compartida.ts", import.meta.url), "utf8");

  assert.ok(constructor.includes("suscribirVistaCompartida"));
  assert.ok(constructor.includes("vista.dibujar(c2, camMundo, w, h, t, false)"));
  assert.ok(constructor.includes("c2.clip()"));
  assert.ok(constructor.includes("bordesUnion(zonas)"));
  assert.doesNotMatch(constructor, /mapaSuelo|#5f9a3e|#5a9339/);
  assert.ok(compartida.includes("publicarVistaCompartida"));
  assert.ok(mundo.includes("publicarVistaCompartida(v)"));
  assert.ok(mundo.includes("retirarVistaCompartida(actual)"));
  assert.doesNotMatch(mundo, /Construir en mi reino/);
  assert.ok(app.includes('const enReino = tab === "reino"'));
  assert.ok(app.includes("<ReinoMejoras"));
  assert.doesNotMatch(app, /<ConstructorReino/);
  assert.doesNotMatch(app, /"construir"\s*\)/);
  assert.ok(css.includes("grid-template-columns: minmax(0, 1fr) minmax(320px, 380px)"));
  assert.ok(css.includes("height: 100%; min-height: 0"));
  assert.ok(pageCss.includes(".pageConstructor"));
  assert.ok(pageCss.includes(".boardConstructor"));
});

test("el mapa funde el reino con el pasto y ya no pinta piezas sueltas del constructor", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  assert.match(src, /sinHierba: true/);
  assert.doesNotMatch(src, /dibujarReino\(/);
  assert.doesNotMatch(src, /strokeRect\(it\.fx - it\.w \/ 2/);
});
