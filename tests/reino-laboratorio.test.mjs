import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";

// Laboratorio de Reinos: proyección visual y temporal del mapa de Clanes.
// Son pruebas unitarias y de integración sobre los datos derivados y sobre el código fuente del mapa.
// NO son capturas ni una prueba en el navegador real.
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const L = await jiti.import("../lib/game/clanes/mundo/laboratorio.ts");
const R = await jiti.import("../lib/game/clanes/mundo/rutas.ts");
const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
const P = await jiti.import("../lib/game/clanes/mundo/plazas.ts");
const REINO = await jiti.import("../lib/game/clanes/reino.ts");
const fuenteMapa = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
const fuenteLab = readFileSync(new URL("../lib/game/clanes/mundo/laboratorio.ts", import.meta.url), "utf8");

// Datos reales ficticios: mi clan (nivel 12, dos parcelas) y dos rivales con sus parcelas.
const pa = R.plazasDe("aldea"), pb = R.plazasDe("pradera");
const mk = (id, region, p, nivel) => ({ id, nombre: id, etiqueta: "X", color: "#888888", nivel, etapa: 3, honor_total: 10, x: p.x, y: p.y, region });
const entrada = () => ({
  fortalezas: [mk("yo", "aldea", pa[0], 12), mk("rival1", "pradera", pb[2], 20), mk("rival2", "pradera", pb[7], 30)],
  propio: "yo",
  terrenos: { yo: [0, 2], rival1: [6], rival2: [] },
  bosquesDespejados: ["rival1"],
  regiones: ["aldea", "pradera"],
  exploradas: ["aldea"],
});
const proyeccion = L.proyectarLaboratorio(entrada());
const por = (id) => proyeccion.fortalezas.find((f) => f.id === id);

test("numeración real de las parcelas: 0 este, 2 sur, 4 oeste, 6 norte, diagonales impares, anillo exterior 8–15", () => {
  const plaza = { x: 5000, y: 5000 };
  const g = (id) => T.geometriaLote(plaza, id);
  assert.ok(g(0).x > plaza.x + 100 && Math.abs(g(0).y - plaza.y) < 120, "0 = este");
  assert.ok(g(2).y > plaza.y + 100 && Math.abs(g(2).x - plaza.x) < 120, "2 = sur (la y crece hacia el sur)");
  assert.ok(g(4).x < plaza.x - 100 && Math.abs(g(4).y - plaza.y) < 120, "4 = oeste");
  assert.ok(g(6).y < plaza.y - 100 && Math.abs(g(6).x - plaza.x) < 120, "6 = norte");
  assert.ok(g(1).x > plaza.x && g(1).y > plaza.y, "1 = sureste");
  assert.ok(g(3).x < plaza.x && g(3).y > plaza.y, "3 = suroeste");
  assert.ok(g(5).x < plaza.x && g(5).y < plaza.y, "5 = noroeste");
  assert.ok(g(7).x > plaza.x && g(7).y < plaza.y, "7 = noreste");
  for (let i = 8; i < 16; i++) assert.equal(g(i).anillo, 1, `parcela ${i} del segundo anillo`);
  assert.equal(T.NLOTES, 16);
});

test("aparecen los ocho reinos: el mío y los siete LAB, con nombres identificables", () => {
  assert.equal(proyeccion.escenarios.length, 8);
  assert.deepEqual(proyeccion.escenarios.map((e) => e.nombre), ["MI REINO · NIVEL 40", "LAB · NORTE", "LAB · SUR", "LAB · ESTE", "LAB · OESTE", "LAB · DIAGONALES", "LAB · CRUZ", "LAB · COMPLETO"]);
  for (const e of proyeccion.escenarios) assert.ok(por(e.id), `${e.nombre} está en la lista de fortalezas del mapa`);
  assert.deepEqual(proyeccion.diagnostico.filter((d) => d.startsWith("No encontré")), []);
  const lab = proyeccion.fortalezas.filter((f) => L.esIdLaboratorio(f.id));
  assert.equal(lab.length, 7);
  for (const f of lab) { assert.equal(f.etiqueta, "LAB"); assert.equal(f.nivel, 40); assert.equal(f.etapa, 5); assert.ok(f.id.startsWith("lab:")); }
});

test("mi reino se proyecta con nivel 40, etapa 5, todas las estructuras del catálogo a 40 y las 16 parcelas", () => {
  const m = por("yo");
  assert.equal(m.nivel, 40);
  assert.equal(m.etapa, 5);
  const claves = REINO.ESTRUCTURAS_REINO.map((e) => e.clave);
  assert.equal(claves.length, 12);
  for (const k of claves) { assert.equal(m.niveles[k], 40, `${k} = 40`); assert.equal(proyeccion.nivelesPropias[k], 40); }
  assert.deepEqual(Object.keys(m.niveles).sort(), [...claves].sort());
  assert.deepEqual(proyeccion.terrenos.yo, Array.from({ length: 16 }, (_, i) => i));
});

test("cada reino de demostración tiene exactamente las parcelas de la tabla y todos las estructuras a 40", () => {
  const esperado = { "lab:norte": [6], "lab:sur": [2], "lab:este": [0], "lab:oeste": [4], "lab:diagonales": [1, 3, 5, 7], "lab:cruz": [0, 2, 4, 6], "lab:completo": Array.from({ length: 16 }, (_, i) => i) };
  for (const [id, lotes] of Object.entries(esperado)) {
    assert.deepEqual(proyeccion.terrenos[id], lotes, id);
    for (const v of Object.values(por(id).niveles)) assert.equal(v, 40);
  }
  // Norte, sur, este y oeste tienen únicamente su parcela; diagonales y cruz no se mezclan.
  assert.equal(proyeccion.terrenos["lab:norte"].length, 1);
  assert.ok(!proyeccion.terrenos["lab:diagonales"].some((i) => i % 2 === 0));
  assert.ok(proyeccion.terrenos["lab:cruz"].every((i) => i % 2 === 0 && i < 8));
});

test("las posiciones son plazas reales del mapa, en regiones distintas y estables", () => {
  const regiones = new Set();
  for (const e of proyeccion.escenarios.filter((q) => !q.mio)) {
    const plazas = R.plazasDe(e.region);
    assert.ok(plazas.some((p) => p.x === e.x && p.y === e.y), `${e.nombre} usa una plaza real de ${e.region}`);
    assert.equal(P.plazaDeClan(e.id, e.region, e.x, e.y).x, e.x, "el mapa respeta la plaza elegida");
    regiones.add(e.region);
  }
  assert.equal(regiones.size, 7, "los siete reinos de demostración están en siete regiones distintas");
  const otra = L.proyectarLaboratorio(entrada());
  assert.deepEqual(otra.escenarios, proyeccion.escenarios, "mismas entradas, mismas posiciones");
  const barajada = entrada(); barajada.fortalezas.reverse();
  const b = L.proyectarLaboratorio(barajada);
  assert.deepEqual(b.escenarios.filter((e) => !e.mio).map((e) => [e.id, e.x, e.y]), proyeccion.escenarios.filter((e) => !e.mio).map((e) => [e.id, e.x, e.y]), "el orden de entrada no cambia dónde cae cada reino");
});

test("ninguna fortaleza se superpone con otra: ni base, ni parcelas, ni los reinos reales", () => {
  const ids = proyeccion.fortalezas.map((f) => f.id);
  const choques = L.choquesEntreReinos(proyeccion, ids).filter(([a, b]) => L.esIdLaboratorio(a) || L.esIdLaboratorio(b));
  assert.deepEqual(choques, [], "los reinos de demostración no tocan a ningún otro reino");
  const solo = L.choquesEntreReinos(proyeccion);
  assert.deepEqual(solo.filter(([a, b]) => a.startsWith("lab:") && b.startsWith("lab:")), []);
  // el centro de cada reino de demostración no cae dentro del territorio de otro
  const terr = L.territoriosDeProyeccion(proyeccion);
  for (const e of proyeccion.escenarios.filter((q) => !q.mio)) {
    for (const t of terr) if (t.clan !== e.id && t.poly) assert.ok(!T.dentroPoly(t.poly, e.x, e.y), `${e.nombre} dentro de ${t.clan}`);
  }
});

test("los perímetros corresponden a los terrenos comprados: base + exactamente sus parcelas", () => {
  const terr = L.territoriosDeProyeccion(proyeccion);
  for (const e of proyeccion.escenarios) {
    const propios = terr.filter((t) => t.clan === e.id);
    const lotes = propios.filter((t) => t.lote !== undefined).map((t) => t.lote).sort((a, b) => a - b);
    assert.deepEqual(lotes, [...e.lotes].sort((a, b) => a - b), `${e.nombre}: parcelas del territorio`);
    assert.equal(propios.filter((t) => t.lote === undefined).length, 1, "una sola base");
    // el borde de la unión real tiene tramos y el centro de cada parcela comprada queda dentro de la unión
    const polys = propios.map((t) => t.poly);
    assert.ok(T.bordesUnion(polys).length > 20, `${e.nombre}: perímetro exterior`);
    for (const t of propios.filter((q) => q.lote !== undefined)) assert.ok(polys.some((p) => T.dentroPoly(p, t.x, t.y)));
  }
  // una parcela no comprada nunca queda dentro del territorio de un reino de una sola parcela
  const norte = terr.filter((t) => t.clan === "lab:norte");
  const sur = T.geometriaLote({ x: por("lab:norte").x, y: por("lab:norte").y }, 2);
  assert.ok(!norte.some((t) => t.poly && T.dentroPoly(t.poly, sur.x, sur.y)), "la parcela sur no está en el territorio de LAB · NORTE");
});

test("las parcelas de cada reino caen en terreno firme (sin agua, lava ni fuera del mundo)", () => {
  const terr = L.territoriosDeProyeccion(proyeccion);
  for (const e of proyeccion.escenarios.filter((q) => !q.mio)) {
    const ajenos = terr.filter((t) => t.clan !== e.id);
    const lotes = T.lotesDe({ x: e.x, y: e.y }, [], ajenos);
    for (const id of e.lotes) assert.ok(lotes[id].bloqueo === null || lotes[id].bloqueo === "cadena", `${e.nombre} parcela ${id}: ${lotes[id].bloqueo}`);
  }
});

test("salir del laboratorio: los datos reales no se tocan (ni objetos ni arrays) y se reconstruyen idénticos", () => {
  const e = entrada();
  const antes = JSON.stringify(e);
  const congelar = (o) => { if (o && typeof o === "object") { Object.freeze(o); for (const v of Object.values(o)) congelar(v); } return o; };
  congelar(e);
  const p = L.proyectarLaboratorio(e); // si algo intentara mutar, un objeto congelado lanzaría TypeError
  assert.equal(JSON.stringify(e), antes);
  assert.deepEqual(e.terrenos.yo, [0, 2], "mis parcelas reales siguen siendo 2");
  assert.equal(e.fortalezas[0].nivel, 12, "mi nivel real sigue siendo 12");
  assert.equal(e.fortalezas[0].niveles, undefined);
  assert.notEqual(p.terrenos, e.terrenos);
  assert.notEqual(p.fortalezas, e.fortalezas);
  assert.notEqual(p.fortalezas[0], e.fortalezas[0], "mi reino proyectado es una copia");
  // los rivales reales conservan sus datos
  assert.deepEqual(p.terrenos.rival1, [6]);
  assert.equal(por("rival1").nivel, 20);
  // el mapa normal recibe de nuevo las propiedades reales
  assert.deepEqual(L.proyectarLaboratorio(entrada()).fortalezas.find((f) => f.id === "yo").nivel, 40);
  assert.equal(entrada().terrenos.yo.length, 2);
});

test("los reinos reales siguen en el mapa del laboratorio y sus regiones se muestran descubiertas", () => {
  assert.ok(por("rival1") && por("rival2"));
  for (const e of proyeccion.escenarios) { assert.ok(proyeccion.regiones.includes(e.region)); assert.ok(proyeccion.exploradas.includes(e.region)); }
  assert.ok(proyeccion.regiones.includes("aldea") && proyeccion.regiones.includes("pradera"));
});

test("sin clan propio solo hay siete reinos y un diagnóstico claro", () => {
  const e = entrada(); e.propio = null;
  const p = L.proyectarLaboratorio(e);
  assert.equal(p.escenarios.length, 7);
  assert.ok(p.diagnostico.some((d) => d.includes("No tienes un clan")));
  assert.equal(p.nivelesPropias, null);
});

test("si mi reino maximizado choca con otro real, no se mueve y se avisa", () => {
  const e = entrada(); e.fortalezas.push(mk("vecino", "aldea", pa[3], 25));
  const p = L.proyectarLaboratorio(e);
  const m = p.escenarios.find((q) => q.mio);
  assert.deepEqual([m.x, m.y], [pa[0].x, pa[0].y], "mi reino se queda en su plaza real");
  assert.ok(p.diagnostico.some((d) => d.includes("vecino")), "el diagnóstico nombra al vecino");
});

test("seguridad: el módulo del laboratorio no hace red, ni toca Supabase, ni escribe nada", () => {
  const original = globalThis.fetch;
  globalThis.fetch = () => { throw new Error("el laboratorio intentó usar la red"); };
  try { L.proyectarLaboratorio(entrada()); } finally { globalThis.fetch = original; }
  for (const prohibido of [/\bfetch\s*\(/, /supabase/i, /\.rpc\s*\(/, /\.insert\s*\(/, /\.update\s*\(/, /\.delete\s*\(/, /localStorage/, /sessionStorage/, /XMLHttpRequest/, /navigator\.sendBeacon/, /process\.env/]) {
    assert.ok(!prohibido.test(fuenteLab), `laboratorio.ts contiene ${prohibido}`);
  }
  assert.ok(!/from\s+["']@\/lib\/game\/server/.test(fuenteLab) && !/from\s+["']@\/lib\/supabase/.test(fuenteLab));
});

test("seguridad en el mapa: con el laboratorio activo se reemplazan los ocho callbacks de escritura y se apagan las banderas", () => {
  const envoltorio = fuenteMapa.slice(fuenteMapa.indexOf("export default function MundoClanes("));
  assert.ok(envoltorio.length > 200);
  for (const cb of ["onComprar", "onDespejar", "onConstruir", "onMover", "onDemoler", "onExplorar", "onAtacar", "onFundar"]) {
    assert.match(envoltorio, new RegExp(`${cb}:\\s*(async\\s*)?\\(`), `el envoltorio reemplaza ${cb}`);
  }
  for (const bandera of ["puedeAtacar: false", "puedeComprar: false", "despejeActivo: false", "edificiosActivos: false"]) assert.ok(envoltorio.includes(bandera), bandera);
  // Ninguno de los reemplazos llama a las funciones reales.
  const reemplazos = envoltorio.slice(envoltorio.indexOf("onComprar:"), envoltorio.indexOf("};", envoltorio.indexOf("onFundar:")));
  assert.ok(!/props\.on[A-Z]/.test(reemplazos), "los reemplazos no invocan los callbacks reales");
  // Segunda línea de defensa dentro del mapa: construir, despejar, comprar, demoler y explorar comprueban el laboratorio.
  assert.match(fuenteMapa, /const confirmarConstruccion[^]*?if \(labRef\.current \|\| buildInFlightRef\.current\) return;/);
  assert.match(fuenteMapa, /const ejecutarDespeje[^]*?if \(labRef\.current \|\| despejando\) return;/);
  assert.match(fuenteMapa, /if \(labRef\.current\) return; setBusy\(true\); await onComprar\(sel\.l\)/);
  assert.match(fuenteMapa, /if \(labRef\.current\) return; setBusy\(true\); await onDemoler\(/);
  assert.match(fuenteMapa, /if \(labRef\.current\) return; setBusy\(true\); await onExplorar\(/);
});

test("con el laboratorio apagado el mapa recibe las propiedades reales sin cambios", () => {
  const envoltorio = fuenteMapa.slice(fuenteMapa.indexOf("export default function MundoClanes("));
  assert.match(envoltorio, /const proyeccion = useMemo\(\s*\(\) => \(lab \? proyectarLaboratorio\(/, "no se calcula nada si el laboratorio está apagado");
  assert.match(envoltorio, /if \(!proyeccion\) return <MundoClanesBase \{\.\.\.props\} laboratorio=\{ui\} \/>;/);
  assert.match(envoltorio, /const \[lab, setLab\] = useState\(false\)/, "arranca apagado");
  assert.ok(!/localStorage|sessionStorage/.test(envoltorio), "el estado del laboratorio no se persiste");
  // el botón y su texto existen solo como control del mapa
  assert.ok(fuenteMapa.includes("LABORATORIO DE REINOS"));
  assert.ok(fuenteMapa.includes("MODO LABORATORIO"));
  assert.ok(fuenteMapa.includes("Salir del laboratorio"));
  assert.ok(fuenteMapa.includes("Ver todos"));
});

test("los reinos de demostración se dibujan en todas las capas: lista, selección, miniaturas y ficha", () => {
  // La lista de clanes, la selección y las miniaturas salen de `fortalezas`/`pos`, que en el laboratorio es la proyección.
  assert.match(fuenteMapa, /const pos = useMemo<Pos\[\]>\(\(\) => fortalezas\.map/);
  assert.match(fuenteMapa, /for \(const f of fortalezas\) \{\s*\/\/ El mapa y la pestaña Reino usan exactamente el mismo compositor/);
  assert.match(fuenteMapa, /const nivelesFuente = f\.niveles \?\? \(f\.id === propio \? nivelesPropias : null\);/);
  assert.match(fuenteMapa, /const rivales = pos\.filter/);
  assert.match(fuenteMapa, /esIdLaboratorio\(sel\.f\.id\)/);
  assert.match(fuenteMapa, /escenasRef\.current\.delete\(k\)/, "las escenas de reinos que ya no están se sueltan");
});
