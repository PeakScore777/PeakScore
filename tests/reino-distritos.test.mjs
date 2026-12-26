// Royal Kingdom 2.1: distritos, manzanas, ciudadela, torres y doble muralla sobre el terreno 4x.
import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/capital.ts");
const U = await jiti.import("../lib/game/clanes/ciudad.ts");
const CL = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const todos = (n) => Object.fromEntries(CL.map((k) => [k, n]));

test("las viviendas se reparten en manzanas de cuatro tipos y en todos los lados, no en dos esquinas", () => {
  const casas = U.casasPlan();
  const tipos = new Set(casas.map((c) => c[3]));
  assert.ok(tipos.size >= 4, `solo hay ${tipos.size} tipos de manzana`);
  // 6.0 (§8): ninguna casa da la espalda a una calle; las manzanas tienen una hilera por calle (antes dos hileras espalda con espalda), por eso el piso baja de 16 a 12.
  assert.ok(casas.length >= 12 && casas.length <= 30, `casas: ${casas.length}`);
  const cuadrantes = new Set(casas.map(([x, y]) => `${x < 960 ? "O" : "E"}${y < 640 ? "N" : "S"}`));
  assert.ok(cuadrantes.size >= 3, `casas en ${[...cuadrantes].join(",")}`);
  assert.ok(casas.some(([x, y]) => y > 820), "ninguna casa al sur");
  assert.ok(casas.some(([x]) => x < 340) && casas.some(([x]) => x > 1560), "nada en los flancos oeste y este");
  // El oeste y el este no repiten la misma composición.
  const oeste = U.MANZANAS.filter((m) => m.r.x1 < 40).map((m) => m.tipo).sort().join();
  const este = U.MANZANAS.filter((m) => m.r.x0 > 79).map((m) => m.tipo).sort().join();
  assert.notEqual(oeste, este);
  // Cada tamaño de casa es distinto según el tipo.
  const esc = (t) => new Set(casas.filter((c) => c[3] === t).map((c) => c[4]));
  assert.ok([...esc("mayor")][0] > [...esc("mediana")][0] && [...esc("mediana")][0] > [...esc("pequena")][0]);
  // Los patios comunitarios llevan su pozo en una plazoleta de la manzana.
  assert.ok(U.patiosPlan().some((p) => p.tipo === "patio"));
});

test("cada distrito está donde toca: cultural al norte, comercial al oeste, industrial al este y militar al sureste", () => {
  const c = C.capitalDe(todos(40), 0);
  const de = (d) => c.objs.filter((o) => o.d === d);
  assert.ok(de("cultural").length >= 15 && de("cultural").every((o) => o.y < 440 && Math.abs(o.x - 960) < 360), "cultural fuera del norte");
  assert.ok(de("mercado").length >= 20 && de("mercado").every((o) => o.x < 640 && o.y > 480), "mercado fuera del oeste");
  assert.ok(de("taller").length >= 10 && de("taller").every((o) => o.x > 1290), "taller fuera del este");
  assert.ok(de("militar").length >= 5 && de("militar").every((o) => o.x > 1290 && o.y > 820), "cuartel fuera del sureste");
  assert.ok(c.objs.some((o) => o.id === "v:village-church" && o.d === "cultural"), "falta la biblioteca (edificio principal)");
  assert.ok(c.objs.some((o) => o.id === "v:village-blacksmith"), "falta la herrería");
});

test("pozos y fuentes están en plazas, no sueltos por el césped", () => {
  const c = C.capitalDe(todos(40), 0);
  const plazas = [[508, 744, 70], [1408, 398, 70], [960, 902, 80], [960, 394, 80]];
  for (const o of c.objs.filter((q) => q.id === "b:well" || q.id === "k:castle_fountain" || q.id === "k:royal_well")) {
    assert.ok(plazas.some(([x, y, r]) => Math.hypot(o.x - x, o.y - y) <= r), `${o.id} suelto en ${o.x},${o.y}`);
  }
});

test("ciudadela monumental: torreón, cuatro torres principales, torres laterales, entrada con pilares y eje ceremonial", () => {
  const c = C.capitalDe(todos(40), 0);
  const castillo = c.objs.filter((o) => o.d === "castillo");
  // 6.1: la torre del homenaje del kit domina el palacio (la más alta) y el conjunto mezcla torres redondas y cuadradas de alturas distintas.
  const alt = (o) => { const m = /^c:torre:(round|square):\w+:(\d):/.exec(o.id); return m ? Number(m[2]) : -1; };
  const homenaje = castillo.find((o) => o.id.startsWith("c:torre:square:") && Math.abs(o.x - 960) <= 12);
  assert.ok(homenaje, "falta la torre del homenaje");
  const torresPalacio = castillo.filter((o) => o.id.startsWith("c:torre:"));
  assert.ok(torresPalacio.every((o) => alt(o) <= alt(homenaje)), "el homenaje debe ser la torre más alta");
  assert.ok(torresPalacio.some((o) => o.id.startsWith("c:torre:round")) && torresPalacio.some((o) => o.id.startsWith("c:torre:square")), "torres redondas y cuadradas");
  assert.ok(new Set(torresPalacio.map(alt)).size >= 3, "alturas distintas");
  // 3.1 (se mantiene): las cuatro esquinas del recinto de la ciudadela conservan torres distintas del conjunto Pixor.
  const esquinas = castillo.filter((o) => /^x:(castle-tower:(128|64)|watchtower:112|castle-wall:96:sur)$/.test(o.id) && Math.abs(o.x - 960) > 200);
  assert.ok(esquinas.length >= 2, `esquinas del recinto: ${esquinas.length}`);
  assert.ok(castillo.filter((o) => o.id === "k:pillar_marble").length >= 4, "faltan los pilares de la entrada y el patio");
  assert.ok(castillo.some((o) => o.id === "x:watchtower:64"), "falta la torre de vigilancia del muro");
  assert.ok(castillo.filter((o) => o.id.startsWith("x:castle-wall:")).length >= 30, "recinto con módulos Pixor");
  // Eje ceremonial de losas del torreón a la plaza y patio de armas de adoquín.
  const ids = new Set(c.suelos.map((s) => s.id));
  assert.ok(ids.has("camino_losas") && ids.has("camino_adoquin"));
  // Jardines reales simétricos a ambos lados.
  const lados = (id) => [c.objs.filter((o) => o.id === id && o.x < 960).length, c.objs.filter((o) => o.id === id && o.x > 960).length];
  const [fi, fd] = lados("v:village-flower-bed");
  assert.ok(fi >= 8 && fd >= 8);
});

test("progresión: el torreón crece de 17 a 25 y a 33 y el nivel 40 no es solo más casas", () => {
  const cap = (n) => C.capitalDe({ ...todos(0), salon: n, murallas: 40, torres: 40 }, 0);
  const e = (n) => cap(n).objs.find((o) => o.id.startsWith("x:keep:") && o.x === 960);
  assert.equal(e(17).id, "x:keep:64");
  // 6.1: desde el salón 25 el torreón se sustituye por el palacio; el homenaje del kit crece con el nivel.
  const pisos = (n) => Number(/^c:torre:square:\w+:(\d)/.exec(cap(n).objs.find((o) => o.id.startsWith("c:torre:square:") && o.x === 960 && o.d === "castillo").id)[1]);
  assert.ok(pisos(33) > pisos(25), "el homenaje crece de 25 a 33");
  assert.ok(cap(33).bloques.length >= 3 && cap(17).bloques.filter((b) => b.d === "castillo").length === 0);
  const a = C.capitalDe(todos(20), 0), b = C.capitalDe(todos(40), 0);
  const firmas = (c) => new Set(c.objs.map((o) => o.id.split(":").slice(0, 2).join(":")));
  assert.ok(firmas(b).size > firmas(a).size + 6, "el nivel 40 debe sumar piezas distintas");
  assert.ok(b.suelos.length >= a.suelos.length);
});

test("torres: kit modular CastleKingdom con varias siluetas sobre el anillo y nunca la misma dos veces seguidas", () => {
  const c = C.capitalDe(todos(40), 0);
  // Torres del anillo principal (las de la segunda muralla y las del portón se evalúan aparte).
  const torres = c.objs.filter((o) => o.d === "defensa" && o.id.startsWith("c:torre:") && Math.abs(o.x - 960) > 90);
  assert.ok(torres.length >= 8, `torres del anillo: ${torres.length}`);
  const forma = (o) => o.id.split(":").slice(2, 6).join(":");
  assert.ok(new Set(torres.map((o) => o.id)).size >= 4, "las torres deben tener al menos 4 composiciones distintas");
  assert.ok(new Set(torres.map((o) => o.id.split(":")[2])).size === 2, "redondas y cuadradas");
  const ang = (o) => (Math.atan2((o.y - 640) / 455, (o.x - 960) / 790) * 180 / Math.PI + 450) % 360;
  const orden = [...torres].sort((p, q) => ang(p) - ang(q));
  for (let i = 1; i < orden.length; i++) assert.ok(forma(orden[i]) !== forma(orden[i - 1]) || Math.hypot(orden[i].x - orden[i - 1].x, orden[i].y - orden[i - 1].y) > 400, `dos torres iguales seguidas: ${orden[i].id}`);
  // Todas están sobre el óvalo de la muralla (integradas en ella, no dentro de los barrios).
  for (const o of torres) { const u = ((o.x - 960) / 790) ** 2 + ((o.y - 640) / 455) ** 2; assert.ok(u > 0.8, `torre fuera del anillo: ${o.id} ${o.x},${o.y} u=${u.toFixed(2)}`); }
});

test("doble muralla (5.0): segunda línea de autotile oscuro desde el nivel 36, conectada, con torres bajas y sin hueco más que el portón", () => {
  assert.equal(C.capitalDe({ ...todos(40), murallas: 30 }, 0).lienzos.length, 1);
  const c = C.capitalDe({ ...todos(40), murallas: 38 }, 0);
  assert.equal(c.lienzos.length, 2);
  const l2 = c.lienzos[1];
  assert.ok(l2.oscuro && l2.masa.length >= 150, `masa de la segunda muralla: ${l2.masa.length}`);
  for (const [x, y] of l2.masa) assert.ok(!(y > 40 && x >= 58 && x <= 61), `masa dentro del hueco del portón ${x},${y}`);
  // una sola pieza conectada por lados (8 vecinas) salvo el corte del portón
  const set = new Set(l2.masa.map(([x, y]) => `${x},${y}`)); const visit = new Set(); const pila = [l2.masa[0]];
  while (pila.length) { const [x, y] = pila.pop(); const k = `${x},${y}`; if (visit.has(k) || !set.has(k)) continue; visit.add(k); for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) pila.push([x + dx, y + dy]); }
  assert.equal(visit.size, set.size, "la segunda muralla tiene tramos sueltos");
  assert.ok(c.objs.filter((o) => o.id === "c:torre:square:dark:0:x:0" && o.d === "defensa").length >= 4, "faltan las torres bajas de la segunda muralla");
});

test("habitantes por oficio: comerciantes en el mercado, operarios en el taller, guardias sobre la defensa", () => {
  const c = C.capitalDe(todos(40), 0);
  const comer = c.npcs.filter((n) => n.oficio === "Comerciante" || n.oficio === "Almacenero");
  assert.ok(comer.length >= 3 && comer.every((n) => n.ruta.every(([x]) => x < 640)), "comerciantes fuera del mercado");
  const herrero = c.npcs.find((n) => n.rol === "armorer");
  assert.ok(herrero && herrero.ruta.every(([x, y]) => x > 1290 && y > 640 && y < 820), "el herrero no está en su forja");
  const obreros = c.npcs.filter((n) => n.oficio === "Operario" || n.oficio === "Molinero");
  assert.ok(obreros.length >= 2 && obreros.every((n) => n.ruta.every(([x]) => x > 1290)));
  assert.ok(c.npcs.filter((n) => n.d === "defensa").length >= 3);
  // sin multitudes: ningún punto del mapa concentra más de 4 habitantes en 60 px
  for (const n of c.npcs) assert.ok(c.npcs.filter((q) => Math.hypot(q.ruta[0][0] - n.ruta[0][0], q.ruta[0][1] - n.ruta[0][1]) < 60).length <= 5, `multitud en ${n.ruta[0]}`);
  assert.ok(c.npcs.length <= 60, `demasiados habitantes: ${c.npcs.length}`);
});

test("espacios abiertos con función: no quedan huecos grandes sin intención en la zona central", () => {
  const c = C.capitalDe(todos(40), 0);
  // cuadrícula de 128 px dentro del óvalo libre: cada celda debe tener suelo, edificio o jardín (nunca solo césped) salvo la periferia
  const ocupado = (x0, y0) => {
    const dentro = (q) => q.x >= x0 && q.x < x0 + 128 && q.y >= y0 && q.y < y0 + 128 + 40;
    if (c.objs.some(dentro)) return true;
    return c.suelos.some((s) => s.celdas.some(([cx, cy]) => cx * 16 >= x0 && cx * 16 < x0 + 128 && cy * 16 >= y0 && cy * 16 < y0 + 128));
  };
  let vacias = 0, total = 0;
  for (let y = 256; y < 1024; y += 128) for (let x = 320; x < 1600; x += 128) {
    const u = ((x + 64 - 960) / 700) ** 2 + ((y + 64 - 640) / 380) ** 2;
    if (u > 1) continue;
    total++; if (!ocupado(x, y)) vacias++;
  }
  assert.ok(vacias / total <= 0.15, `${vacias} de ${total} bloques de 128 px del centro están vacíos`);
  assert.equal(c.ajustados, 0);
});
