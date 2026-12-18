import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { newMastery, recordEvidence, stateOf, isMastered, needsReinforcement, sanitizeMastery, profile } from "../lib/game/mastery.mjs";
import { coverage } from "../lib/game/curriculum/cobertura.mjs";
import { SABER11, allTopics } from "../lib/game/curriculum/saber11.mjs";
import { topicOf, competenciaOf } from "../lib/game/curriculum/mapa.mjs";
import { CONCEPTOS, APLICAR as BASE } from "../lib/game/server/zona-selva.mjs";
import { RETOS } from "../lib/game/server/retos-saber11.mjs";
import { SABER11_CONCEPTOS, SABER11_RETOS, SABER11_TEMAS } from "../lib/game/server/saber11-extension.mjs";
import { SABER11_AMPLIACION_CONCEPTOS, SABER11_AMPLIACION_RETOS } from "../lib/game/server/saber11-ampliacion.mjs";
import { SABER11_PROFUNDIDAD_CONCEPTOS, SABER11_PROFUNDIDAD_RETOS } from "../lib/game/server/saber11-profundidad.mjs";
import { SABER11_EXTREMO_CONCEPTOS, SABER11_EXTREMO_RETOS } from "../lib/game/server/saber11-extremo.mjs";
import { planRun, newProgress } from "../lib/game/logic.mjs";
import { planBatch } from "../lib/game/progression.mjs";
const APLICAR = [...BASE, ...RETOS];
const CONCEPTOS_TOTAL = [...CONCEPTOS, ...SABER11_CONCEPTOS, ...SABER11_AMPLIACION_CONCEPTOS, ...SABER11_PROFUNDIDAD_CONCEPTOS, ...SABER11_EXTREMO_CONCEPTOS];
const RETOS_TOTAL = [...APLICAR, ...SABER11_RETOS, ...SABER11_AMPLIACION_RETOS, ...SABER11_PROFUNDIDAD_RETOS, ...SABER11_EXTREMO_RETOS];
const RETOS_CON_RAZON = [...RETOS, ...SABER11_RETOS, ...SABER11_AMPLIACION_RETOS, ...SABER11_PROFUNDIDAD_RETOS, ...SABER11_EXTREMO_RETOS];

const H = 3_600_000;
const D = 24 * H;
const ev = (d, id, modo, contexto, correcta, now) => recordEvidence(d, id, { modo, contexto, correcta, now });

test("un concepto nuevo queda descubierto y luego reconocido", () => {
  let d = newMastery(0);
  assert.equal(stateOf(d.conceptos.celula), 0);
  d = ev(d, "celula", "reconocer", "combate", false, 1);
  assert.equal(stateOf(d.conceptos.celula), 1);
  d = ev(d, "celula", "reconocer", "combate", true, 2 * H);
  assert.equal(stateOf(d.conceptos.celula), 2);
});

test("una respuesta fallada pide refuerzo y no se libera repitiendo lo mismo enseguida", () => {
  let d = ev(newMastery(0), "osmosis", "reconocer", "combate", false, 0);
  assert.deepEqual(needsReinforcement(d), ["osmosis"]);
  d = ev(d, "osmosis", "reconocer", "combate", true, 60_000);
  assert.deepEqual(needsReinforcement(d), ["osmosis"], "misma modalidad un minuto después no cuenta");
  d = ev(d, "osmosis", "aplicar", "elite", true, 2 * 60_000);
  assert.deepEqual(needsReinforcement(d), [], "acertar en otra modalidad sí demuestra que superó el error");
});

test("acertar muchas veces seguidas el mismo día no da dominio", () => {
  let d = newMastery(0);
  for (let i = 0; i < 20; i++) {
    d = ev(d, "mitosis", "reconocer", "combate", true, i * 1000);
    d = ev(d, "mitosis", "definir", "combate", true, i * 1000 + 500);
    d = ev(d, "mitosis", "aplicar", "elite", true, i * 1000 + 700);
  }
  assert.ok(stateOf(d.conceptos.mitosis) < 5);
  assert.equal(isMastered(d, "mitosis"), false);
});

test("el dominio exige modalidades, contextos y una comprobación diferida", () => {
  let d = newMastery(0);
  d = ev(d, "gen", "reconocer", "combate", true, 0);
  d = ev(d, "gen", "definir", "combate", true, H);
  d = ev(d, "gen", "definir", "repaso", true, 1 * D);
  assert.equal(stateOf(d.conceptos.gen), 3, "recuerda en dos sesiones: recordado");
  d = ev(d, "gen", "aplicar", "elite", true, 1 * D + H);
  assert.equal(stateOf(d.conceptos.gen), 4, "aplica: comprendido, pero falta retención diferida");
  d = ev(d, "gen", "definir", "jefe", true, 5 * D);
  assert.equal(stateOf(d.conceptos.gen), 5, "acierta días después: dominado");
  d = ev(d, "gen", "aplicar", "jefe", false, 5 * D + H);
  assert.equal(stateOf(d.conceptos.gen), 4, "un error reciente le quita la esquirla hasta demostrarlo otra vez");
});

test("las evidencias de aplicación y de contexto se registran por separado", () => {
  let d = ev(newMastery(0), "fotosintesis", "aplicar", "jefe", true, 0);
  d = ev(d, "fotosintesis", "reconocer", "npc", true, H);
  const log = d.conceptos.fotosintesis.log;
  assert.deepEqual(log.map((e) => [e.m, e.c]), [["aplicar", "jefe"], ["reconocer", "npc"]]);
});

test("se conserva el progreso Leitner de partidas viejas sin regalar dominio", () => {
  const legacy = { cards: { celula: { box: 4, right: 6, wrong: 1 }, atp: { box: 1, right: 0, wrong: 2 } } };
  const d = sanitizeMastery(null, legacy, 10 * D);
  assert.equal(stateOf(d.conceptos.celula), 3);
  assert.equal(d.conceptos.celula.retenido, true);
  assert.equal(isMastered(d, "celula"), false);
  assert.equal(d.conceptos.atp.refuerzo, true);
});

test("el navegador no puede colar evidencias inválidas", () => {
  const raw = { v: 1, inicio: 0, conceptos: { celula: { log: [{ t: 1, m: "trampa", c: "combate", ok: true }, { t: 2, m: "aplicar", c: "jefe", ok: "si" }] }, "<script>": { log: [] } } };
  const d = sanitizeMastery(raw, undefined, 0);
  assert.equal(d.conceptos.celula.log.length, 1);
  assert.equal(d.conceptos.celula.log[0].ok, false);
  assert.equal(d.conceptos["<script>"], undefined);
});

test("el perfil necesita evidencias suficientes antes de juzgar una competencia", () => {
  let d = newMastery(0);
  for (let i = 0; i < 4; i++) d = ev(d, "celula", "reconocer", "combate", false, i * D);
  const tag = (id, modo) => { const c = CONCEPTOS.find((x) => x.id === id); const topic = topicOf(id, c?.tema ?? ""); return topic ? { topic, competencia: competenciaOf(topic, modo, id) } : null; };
  assert.equal(profile(d, tag).debilidades.length, 0);
  for (let i = 0; i < 4; i++) d = ev(d, "membrana", "reconocer", "combate", false, i * D + H);
  const p = profile(d, tag);
  assert.equal(p.debilidades[0].id, "ciencias.uso");
});

test("todo concepto del banco está clasificado en Saber 11 y los temas existen", () => {
  const ids = new Set(allTopics().map((t) => t.id));
  for (const c of CONCEPTOS_TOTAL) {
    const topic = topicOf(c.id, c.tema);
    assert.ok(topic && ids.has(topic), `${c.id} → ${topic}`);
  }
});

test("la cobertura cubre las cinco pruebas y declara lo que falta", () => {
  const r = coverage(CONCEPTOS_TOTAL, RETOS_TOTAL);
  assert.equal(r.pruebas.length, 5);
  assert.deepEqual(r.pruebas.map((p) => p.id), SABER11.map((p) => p.id));
  for (const p of r.pruebas) assert.ok(p.temasCubiertos > 0, `${p.nombre} sin contenido`);
  const pesos = SABER11.map((p) => p.competencias.reduce((a, c) => a + c.peso, 0));
  assert.deepEqual(pesos, [100, 100, 100, 100, 100]);
});

test("cada reto tiene opciones únicas, conceptos reales y la explicación de cada distractor", () => {
  const ids = new Set(CONCEPTOS_TOTAL.map((c) => c.id));
  const all = new Set([...CONCEPTOS_TOTAL.map((c) => c.id), ...RETOS_TOTAL.map((a) => a.id)]);
  assert.equal(all.size, CONCEPTOS_TOTAL.length + RETOS_TOTAL.length, "ids repetidos");
  const comps = new Set(SABER11.flatMap((p) => p.competencias.map((c) => c.id)));
  for (const r of RETOS_CON_RAZON) {
    assert.ok(r.conceptos.every((c) => ids.has(c)), r.id);
    assert.equal(new Set([r.correcta, ...r.distractores]).size, 4, r.id);
    assert.equal(r.distractores.length, 3, r.id);
    assert.equal(r.porque.length, r.distractores.length, r.id);
    assert.ok(comps.has(r.competencia), r.id);
  }
});


test("la ampliación contiene preguntas y flashcards de nivel Saber 11", () => {
  assert.ok(SABER11_CONCEPTOS.length >= 59);
  assert.ok(SABER11_RETOS.length >= 20);
  for (const c of SABER11_CONCEPTOS) {
    assert.equal(c.prioridad, 2, c.id);
    assert.ok(SABER11_TEMAS[c.tema], c.tema);
    assert.equal(c.distractores.length, 3, c.id);
    assert.equal(new Set([c.correcta, ...c.distractores]).size, 4, c.id);
    assert.ok(c.reverso.length > 80, c.id);
    assert.ok(c.explicacion.length > 20, c.id);
  }
});

test("la oferta activa cubre los 68 temas del mapa curricular ICFES", () => {
  const active = [...SABER11_CONCEPTOS, ...SABER11_AMPLIACION_CONCEPTOS];
  const covered = new Set(active.map((c) => topicOf(c.id, c.tema)).filter(Boolean));
  const missing = allTopics().filter((topic) => !covered.has(topic.id)).map((topic) => topic.id);
  assert.deepEqual(missing, []);
});

test("la ampliación nueva tiene tarjetas explicativas y retos contextualizados de Saber 11", () => {
  assert.ok(SABER11_AMPLIACION_CONCEPTOS.length >= 60);
  assert.ok(SABER11_AMPLIACION_RETOS.length >= 16);
  for (const c of SABER11_AMPLIACION_CONCEPTOS) {
    assert.equal(c.prioridad, 2, c.id);
    assert.ok(c.reverso.length > 100, c.id);
    assert.ok(c.pregunta.length > 65, c.id);
    assert.equal(c.distractores.length, 3, c.id);
    assert.equal(new Set([c.correcta, ...c.distractores]).size, 4, c.id);
    const topic = topicOf(c.id, c.tema);
    assert.ok(topic && allTopics().some((t) => t.id === topic), c.id + " → " + topic);
  }
  for (const r of SABER11_AMPLIACION_RETOS) {
    assert.equal(new Set([r.correcta, ...r.distractores]).size, 4, r.id);
    assert.equal(r.porque.length, 3, r.id);
    assert.ok(r.conceptos.every((id) => CONCEPTOS_TOTAL.some((c) => c.id === id)), r.id);
  }
});

test("las voces de Cacique, Yuma y Sabio están conectadas a sus diálogos y existen en public", () => {
  const npcSource = readFileSync(new URL("../lib/game/world/npcs.ts", import.meta.url), "utf8");
  const appSource = readFileSync(new URL("../components/game/JuegoApp.tsx", import.meta.url), "utf8");
  const engineSource = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  const audioFiles = [
    "audio/el-dorado/dialogos/cacique/Welcome-Cacique Guatavita.mp3",
    "audio/el-dorado/dialogos/cacique/Algo más-Cacique Guatavita.mp3",
    "audio/el-dorado/dialogos/cacique/Por qué le dicen El Dorado1-Cacique Guatavita.mp3",
    "audio/el-dorado/dialogos/cacique/Por qué le dicen El Dorado2-Cacique Guatavita.mp3",
    "audio/el-dorado/dialogos/cacique/Qué es la homeostasis 1-Cacique Guatavita.mp3",
    "audio/el-dorado/dialogos/cacique/Qué es la homeostasis 2-Cacique Guatavita.mp3",
    "audio/el-dorado/dialogos/cacique/Qué es la homeostasis 3-Cacique Guatavita.mp3",
    "audio/el-dorado/dialogos/yuma/Algo más-Yuma Cazadora.mp3",
    "audio/el-dorado/dialogos/yuma/Como pasa la energia 1-Yuma.mp3",
    "audio/el-dorado/dialogos/yuma/Como pasa la energia 2-Yuma.mp3",
    "audio/el-dorado/dialogos/yuma/Como pasa la energia 3-Yuma.mp3",
    "audio/el-dorado/dialogos/yuma/Hola si vas para el bosque-Yuma-cazadora.mp3",
    "audio/el-dorado/dialogos/yuma/Shh... se oyen pasos-Yuma.mp3",
    "audio/el-dorado/dialogos/sabio/En que te ayudo-El sabio.mp3",
    "audio/el-dorado/dialogos/sabio/Repetir la prueba del sabio 1.mp3",
    "audio/el-dorado/dialogos/sabio/Repetir la prueba del sabio 2.mp3",
  ];
  for (const file of audioFiles) {
    assert.ok(existsSync(new URL("../public/" + file, import.meta.url)), file);
  }
  assert.match(npcSource, /vozSaludo:/);
  assert.match(npcSource, /vozContinuacion:/);
  assert.match(npcSource, /vozPrueba:/);
  assert.match(npcSource, /vozAmbiente:/);
  assert.match(npcSource, /Como pasa la energia 3-Yuma\.mp3/);
  assert.match(npcSource, /Qué es la homeostasis 3-Cacique Guatavita\.mp3/);
  assert.match(appSource, /function voiceForNpcLine\(/);
  assert.match(appSource, /world\.onAmbientLine =/);
  assert.match(engineSource, /this\.onAmbientLine\?\./);
});

test("el plan de combate real prioriza tarjetas Saber 11 y no arranca con definiciones", () => {
  const plan = planBatch({
    conceptos: [
      { id: "fundamento", prioridad: 1 },
      { id: "saber-11", prioridad: 2 },
    ],
    aplicar: [],
  }, newProgress(), 0, () => 0.5, { size: 2, nuevos: 2, aplicar: 0 });
  assert.deepEqual(plan.nuevos, ["saber-11", "fundamento"]);
  assert.equal(plan.definir.length, 0);
});

test("el banco activo de El Dorado no importa los bancos elementales antiguos", () => {
  const source = readFileSync(new URL("../lib/game/server/bank.ts", import.meta.url), "utf8");
  assert.ok(source.includes("const CONCEPTOS_ACTIVOS = [...SABER11_CONCEPTOS, ...SABER11_AMPLIACION_CONCEPTOS, ...SABER11_PROFUNDIDAD_CONCEPTOS, ...SABER11_EXTREMO_CONCEPTOS, ...SABER11_PASAJES_CONCEPTOS]"));
  assert.ok(source.includes("const RETOS_ACTIVOS = [...SABER11_RETOS, ...SABER11_AMPLIACION_RETOS, ...SABER11_PROFUNDIDAD_RETOS, ...SABER11_EXTREMO_RETOS, ...SABER11_PASAJES_RETOS, ...SABER11_TRAMPAS_RETOS]"));
  assert.doesNotMatch(source, /zona-selva\.mjs|retos-saber11\.mjs/);
});


test("la profundización de El Dorado añade contenido avanzado y bien formado en las cinco pruebas", () => {
  assert.ok(SABER11_PROFUNDIDAD_CONCEPTOS.length >= 45);
  assert.ok(SABER11_PROFUNDIDAD_RETOS.length >= 16);
  const topicIds = new Set(allTopics().map((t) => t.id));
  const conceptIds = new Set(CONCEPTOS_TOTAL.map((c) => c.id));
  for (const c of SABER11_PROFUNDIDAD_CONCEPTOS) {
    assert.equal(c.prioridad, 3, c.id);
    assert.ok(c.reverso.length > 100, c.id);
    assert.ok(c.pregunta.length > 65, c.id);
    assert.equal(c.distractores.length, 3, c.id);
    assert.equal(new Set([c.correcta, ...c.distractores]).size, 4, c.id);
    const topic = topicOf(c.id, c.tema);
    assert.ok(topic && topicIds.has(topic), c.id + " → " + topic);
  }
  for (const r of SABER11_PROFUNDIDAD_RETOS) {
    assert.equal(r.prioridad, 3, r.id);
    assert.equal(new Set([r.correcta, ...r.distractores]).size, 4, r.id);
    assert.equal(r.distractores.length, 3, r.id);
    assert.equal(r.porque.length, 3, r.id);
    assert.ok(r.conceptos.every((id) => conceptIds.has(id)), r.id);
  }
});

test("los temas ampliados no sustituyen contenidos ni voces de Sabio, Yuma y Cacique", () => {
  const npcSource = readFileSync(new URL("../lib/game/world/npcs.ts", import.meta.url), "utf8");
  const topicSource = readFileSync(new URL("../lib/game/world/npc-saber11.ts", import.meta.url), "utf8");
  assert.match(npcSource, /id === "sabio" \|\| id === "yuma" \|\| id === "cacique"\) continue/);
  assert.doesNotMatch(topicSource, /^\s*(sabio|yuma|cacique):/m);
  assert.match(npcSource, /Qué es la homeostasis 3-Cacique Guatavita\.mp3/);
  assert.match(npcSource, /Como pasa la energia 3-Yuma\.mp3/);
  assert.match(npcSource, /Por eso sus criaturas no caen-El sabio\.mp3/);
  assert.match(topicSource, /conduct research/);
  assert.match(topicSource, /Derecho Internacional Humanitario/);
  assert.match(topicSource, /energía de activación/);
});

test("la etiqueta heredada de acertijos no clasifica contenido arbitrario como lógica", () => {
  assert.equal(topicOf("acert-contrarreciproco", "acertijos"), "lectura.razonamiento.logica");
  assert.equal(topicOf("maquinas-y-plumas", "acertijos"), null);
});

test("las tarjetas nuevas se clasifican en temas curriculares existentes", () => {
  const ids = new Set(allTopics().map((t) => t.id));
  for (const c of SABER11_CONCEPTOS) {
    const topic = topicOf(c.id, c.tema);
    assert.ok(topic && ids.has(topic), c.id + " → " + topic);
  }
});

test("El Dorado presenta primero contenido avanzado y retos Saber 11", () => {
  const index = {
    conceptos: [
      { id: "base-a", prioridad: 1 },
      { id: "s11-a", prioridad: 2 },
      { id: "base-b", prioridad: 1 },
      { id: "s11-b", prioridad: 2 },
    ],
    aplicar: [
      { id: "reto-base", conceptos: [], prioridad: 1 },
      { id: "reto-s11", conceptos: [], prioridad: 2 },
    ],
  };
  const run = planRun(index, newProgress(), 0, () => 0.5);
  assert.deepEqual(new Set(run.intro.slice(0, 2)), new Set(["s11-a", "s11-b"]));
  assert.equal(run.aplicar[0], "reto-s11");
});


test("la capa de dominio alto añade 35 conceptos y 18 retos ICFES bien formados", () => {
  assert.equal(SABER11_EXTREMO_CONCEPTOS.length, 36);
  assert.equal(SABER11_EXTREMO_RETOS.length, 18);
  const topicIds = new Set(allTopics().map((t) => t.id));
  const conceptIds = new Set(CONCEPTOS_TOTAL.map((c) => c.id));
  for (const c of SABER11_EXTREMO_CONCEPTOS) {
    assert.equal(c.prioridad, 4, c.id);
    assert.ok(c.reverso.length > 100, c.id);
    assert.ok(c.pregunta.length > 65, c.id);
    assert.equal(c.distractores.length, 3, c.id);
    assert.equal(new Set([c.correcta, ...c.distractores]).size, 4, c.id);
    const topic = topicOf(c.id, c.tema);
    assert.ok(topic && topicIds.has(topic), c.id + " → " + topic);
  }
  for (const r of SABER11_EXTREMO_RETOS) {
    assert.equal(r.prioridad, 4, r.id);
    assert.equal(new Set([r.correcta, ...r.distractores]).size, 4, r.id);
    assert.equal(r.distractores.length, 3, r.id);
    assert.equal(r.porque.length, 3, r.id);
    assert.ok(r.conceptos.every((id) => conceptIds.has(id)), r.id);
  }
});

test("la capa profunda de NPC cubre los 25 personajes restantes sin alterar el trío protegido", () => {
  const npcSource = readFileSync(new URL("../lib/game/world/npcs.ts", import.meta.url), "utf8");
  const deepSource = readFileSync(new URL("../lib/game/world/npc-saber11-profundo.ts", import.meta.url), "utf8");
  assert.match(npcSource, /NPC_SABER11_PROFUNDOS/);
  assert.doesNotMatch(deepSource, /^\s*(sabio|yuma|cacique):/m);
  const ids = ["rosa","chia","iraca","tomas","efrain","guardiana","luz","bruja","ramiro","posadera","tadeo","kale","gaspar","sepulturero","sargento","nayra","brakko","caronte","mefisto","alma","valkiria","aldric","kira","thorgar","vulkan"];
  for (const id of ids) assert.match(deepSource, new RegExp("^  " + id + ": \\[", "m"), id);
  assert.match(npcSource, /id === "sabio" \|\| id === "yuma" \|\| id === "cacique"\) continue/);
});
