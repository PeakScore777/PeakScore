import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SABER11 } from "../lib/game/curriculum/saber11.mjs";
import { topicOf } from "../lib/game/curriculum/mapa.mjs";
import { SABER11_CONCEPTOS } from "../lib/game/server/saber11-extension.mjs";
import { SABER11_AMPLIACION_CONCEPTOS } from "../lib/game/server/saber11-ampliacion.mjs";
import { SABER11_PROFUNDIDAD_CONCEPTOS } from "../lib/game/server/saber11-profundidad.mjs";
import { SABER11_EXTREMO_CONCEPTOS } from "../lib/game/server/saber11-extremo.mjs";
import { SABER11_PASAJES_CONCEPTOS } from "../lib/game/server/saber11-pasajes.mjs";
import { SABER11_TRAMPAS_RETOS } from "../lib/game/server/saber11-trampas.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const bank = read("../lib/game/server/bank.ts");
const game = read("../components/game/JuegoApp.tsx");
const knownNpcIds = [
  "ramiro", "tadeo", "gaspar", "sargento", "nayra", "brakko", "bruja",
  "caronte", "mefisto", "aldric", "kira", "thorgar", "valkiria", "vulkan",
];
const concepts = [
  ...SABER11_CONCEPTOS,
  ...SABER11_AMPLIACION_CONCEPTOS,
  ...SABER11_PROFUNDIDAD_CONCEPTOS,
  ...SABER11_EXTREMO_CONCEPTOS,
  ...SABER11_PASAJES_CONCEPTOS,
];
const conceptById = new Map(concepts.map((item) => [item.id, item]));
const officialTopics = new Set(
  SABER11.flatMap((exam) => exam.componentes.flatMap((component) => component.temas.map((item) => item.id)))
);
const officialCompetencies = new Set(
  SABER11.flatMap((exam) => exam.competencias.map((item) => item.id))
);

test("cada NPC avanzado recibe exactamente dos reactivos con dificultad experta", () => {
  assert.equal(SABER11_TRAMPAS_RETOS.length, 28);
  const ids = new Set();
  for (const npc of knownNpcIds) {
    const own = SABER11_TRAMPAS_RETOS.filter((item) => item.npc.includes(npc));
    assert.equal(own.length, 2, `${npc} debe tener dos retos propios`);
  }
  for (const item of SABER11_TRAMPAS_RETOS) {
    assert.ok(!ids.has(item.id), `ID repetido: ${item.id}`);
    ids.add(item.id);
    assert.equal(item.dificultad, 5, item.id);
    assert.equal(item.prioridad, 6, item.id);
    assert.equal(item.modo, "aplicar", item.id);
    assert.ok(item.npc.length === 1 && knownNpcIds.includes(item.npc[0]), item.id);
  }
});

test("cada reactivo tiene cuatro opciones únicas y explicación para cada distractor", () => {
  for (const item of SABER11_TRAMPAS_RETOS) {
    assert.ok(item.pregunta.length >= 110, item.id);
    assert.ok(item.trampa?.length >= 8, `${item.id}: falta identificar el tipo de trampa`);
    assert.ok(item.pasos >= 2, `${item.id}: debe exigir razonamiento de varios pasos`);
    assert.ok(item.correcta.length > 0, item.id);
    assert.equal(item.distractores.length, 3, item.id);
    assert.equal(item.porque.length, 3, item.id);
    assert.equal(new Set([item.correcta, ...item.distractores]).size, 4, item.id);
    assert.ok(item.explicacion.length >= 120, item.id);
    assert.equal(item.revision, "revisado", item.id);
  }
});

test("los retos se vinculan a conceptos curriculares de Saber 11 y competencias válidas", () => {
  for (const item of SABER11_TRAMPAS_RETOS) {
    assert.ok(officialCompetencies.has(item.competencia), `${item.id}: competencia no reconocida`);
    assert.ok(item.conceptos.length > 0, item.id);
    for (const id of item.conceptos) {
      const concept = conceptById.get(id);
      assert.ok(concept, `${item.id}: concepto inexistente ${id}`);
      const topic = topicOf(id, concept.tema);
      assert.ok(topic, `${item.id}: concepto sin tema curricular ${id}`);
      assert.ok(officialTopics.has(topic), `${item.id}: tema fuera del currículo ${topic}`);
    }
  }
});

test("Lectura, Sociales e Inglés usan estímulos y no permiten inferencias más allá del texto", () => {
  const withPassage = SABER11_TRAMPAS_RETOS.filter((item) => item.pasaje);
  assert.ok(withPassage.length >= 24, "Los retos maestros deben traer un estímulo contextual o conjunto de datos.");
  for (const item of withPassage) {
    assert.ok(item.pasajeTitulo?.trim(), item.id);
    assert.ok(item.pasaje.trim().split(/\s+/).length >= 30, item.id);
    assert.ok(!item.pasaje.includes("\\n"), `${item.id}: el texto debe tener saltos de párrafo reales`);
  }
  const english = SABER11_TRAMPAS_RETOS.filter((item) => item.npc.includes("bruja"));
  assert.equal(english.length, 2);
  assert.ok(english.every((item) => /\b(the|and|after|only|Friday|library|museum)\b/i.test(item.pasaje)), "Los retos de Lady Moira deben evaluar lectura en inglés.");
});

test("el banco del servidor publica solo los metadatos y mantiene las respuestas protegidas", () => {
  assert.match(bank, /import \{ SABER11_TRAMPAS_RETOS \} from "\.\/saber11-trampas\.mjs"/);
  assert.match(bank, /\.\.\.SABER11_TRAMPAS_RETOS/);
  assert.match(bank, /dificultad: a\.dificultad \?\? 1, npc: a\.npc \?\? \[\]/);
  const zoneIndexBody = bank.slice(bank.indexOf("export function zoneIndex"), bank.indexOf("function shuffle"));
  assert.doesNotMatch(zoneIndexBody, /correcta|distractores|porque/);
});

test("los NPC avanzados ofrecen el reto y sus respuestas se revisan en el servidor", () => {
  assert.match(game, /const NPCS_RETO_EXPERTO: NpcId\[\]/);
  assert.match(game, /Desafío ICFES · nivel maestro \(2 preguntas\)/);
  assert.match(game, /await npcTrickQuiz\(flow, id\)/);
  assert.match(game, /async function npcTrickQuiz\(flow: number, who: NpcId\)/);
  assert.match(game, /\(item\.dificultad \?\? 1\) >= 4 && retoNpcEsDeMateria\(item, who\)/);
  assert.match(game, /full\.aplicar\.filter\(\(a\) => !a\.npc\?\.length\)/, "Los retos exclusivos de NPC no deben salir en combates aleatorios.");
  assert.match(game, /idx\.aplicar\.filter\(\(a\) => !a\.npc\?\.length && a\.competencia/, "El diagnóstico del Sabio tampoco debe tomar reactivos privados de NPC.");
  assert.match(game, /"\/api\/juego\/cartas"/);
  assert.match(game, /chosenView, "npc"/);
  assert.match(game, /noteEvidence\(card, result, "npc"\)/);
  assert.match(game, /cards\.length !== selected\.length/, "No se debe premiar un desafío servido incompleto.");
  assert.match(game, /const rewardFlag = `reto-experto-\$\{who\}`/);
});
