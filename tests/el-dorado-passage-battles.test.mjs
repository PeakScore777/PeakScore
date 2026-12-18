import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SABER11 } from "../lib/game/curriculum/saber11.mjs";
import { topicOf } from "../lib/game/curriculum/mapa.mjs";
import {
  SABER11_PASAJES_CONCEPTOS,
  SABER11_PASAJES_RETOS,
  SABER11_PASAJES_TEMAS,
} from "../lib/game/server/saber11-pasajes.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const registry = read("../lib/game/world/npcs.ts");
const npcLessons = read("../lib/game/world/npc-saber11-lectura.ts");
const bank = read("../lib/game/server/bank.ts");
const combat = read("../components/game/JuegoApp.tsx");
const panel = read("../components/game/panels.tsx");
const types = read("../components/game/types.ts");
const css = read("../components/game/juego.module.css");

const conceptIds = new Set(SABER11_PASAJES_CONCEPTOS.map((concept) => concept.id));
const allTopics = new Set(SABER11.flatMap((exam) => exam.componentes.flatMap((component) => component.temas.map((item) => item.id))));

test("el banco de pasajes enseña los conceptos y los relaciona con temas reales de Saber 11", () => {
  assert.equal(SABER11_PASAJES_CONCEPTOS.length, 15);
  assert.equal(conceptIds.size, SABER11_PASAJES_CONCEPTOS.length);
  for (const concept of SABER11_PASAJES_CONCEPTOS) {
    assert.ok(SABER11_PASAJES_TEMAS[concept.tema], `${concept.id} debe tener etiqueta`);
    const topic = topicOf(concept.id, concept.tema);
    assert.ok(topic, `${concept.id} debe mapear a un tema curricular`);
    assert.ok(allTopics.has(topic), `${concept.id} → ${topic} debe existir en el currículo oficial del juego`);
    assert.ok(concept.reverso.length > 100, `${concept.id} necesita explicación enseñable`);
    assert.equal(concept.distractores.length, 3, concept.id);
    assert.equal(new Set([concept.correcta, ...concept.distractores]).size, 4, concept.id);
  }
});

test("cada enemigo puede preguntar sobre un pasaje real y explicar cada distractor", () => {
  assert.equal(SABER11_PASAJES_RETOS.length, 26);
  const ids = new Set();
  const competenciasValidas = new Set(SABER11.flatMap((exam) => exam.competencias.map((item) => item.id)));
  for (const reto of SABER11_PASAJES_RETOS) {
    assert.ok(!ids.has(reto.id), `ID duplicado: ${reto.id}`);
    ids.add(reto.id);
    assert.ok(reto.conceptos.length > 0, reto.id);
    assert.ok(reto.conceptos.every((id) => conceptIds.has(id)), reto.id);
    assert.ok(competenciasValidas.has(reto.competencia), `${reto.id}: competencia inexistente`);
    assert.equal(reto.modo, "aplicar", reto.id);
    assert.equal(reto.distractores.length, 3, reto.id);
    assert.equal(reto.porque.length, 3, `${reto.id}: cada distractor requiere su explicación propia`);
    assert.equal(new Set([reto.correcta, ...reto.distractores]).size, 4, reto.id);
    assert.ok(reto.pasajeTitulo?.trim(), `${reto.id}: falta título del pasaje`);
    assert.ok(reto.pasaje?.trim().split(/\s+/).length >= 38, `${reto.id}: el estímulo es demasiado corto`);
    assert.ok(reto.explicacion.length >= 80, `${reto.id}: falta explicación del razonamiento`);
  }
});

test("los pasajes cubren lectura crítica, inglés con textos en inglés y análisis social", () => {
  const reading = SABER11_PASAJES_RETOS.filter((item) => item.competencia.startsWith("lectura."));
  const english = SABER11_PASAJES_RETOS.filter((item) => item.competencia.startsWith("ingles."));
  const social = SABER11_PASAJES_RETOS.filter((item) => item.competencia.startsWith("sociales."));
  assert.equal(reading.length, 8);
  assert.equal(english.length, 7);
  assert.equal(social.length, 11);

  for (const item of english) {
    assert.match(item.pasaje, /\b(the|and|they|it|since|before|project|visitors)\b/i, item.id);
    assert.match(item.pregunta, /[A-Za-z]/, item.id);
  }
  const recreatedSources = SABER11_PASAJES_RETOS.filter((item) =>
    item.pasaje.includes("recreación didáctica") || item.pasaje.includes("recreado para esta práctica")
  );
  assert.ok(recreatedSources.length >= 1, "Las fuentes didácticas no deben hacerse pasar por citas históricas auténticas.");
});

test("la nueva enseñanza se integra a los NPC sin alterar al Sabio, Yuma ni al Cacique", () => {
  const groups = [...npcLessons.matchAll(/^  ([a-z][a-z0-9]*): \[/gm)].map((match) => match[1]);
  assert.deepEqual(groups, ["sepulturero", "caronte", "kira", "bruja", "aldric", "gaspar", "kale", "tadeo"]);
  const ids = [...npcLessons.matchAll(/id: "(s11-lectura-[^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, 16);
  assert.equal(new Set(ids).size, 16);
  assert.match(registry, /import \{ NPC_SABER11_LECTURA \} from "\.\/npc-saber11-lectura";/);
  assert.match(registry, /Object\.entries\(NPC_SABER11_LECTURA\)/);
  assert.match(registry, /if \(id === "sabio" \|\| id === "yuma" \|\| id === "cacique"\) continue;/);
  assert.doesNotMatch(npcLessons, /^  (sabio|yuma|cacique): \[/m);
});

test("los pasajes llegan al panel desde el banco seguro del servidor", () => {
  assert.match(bank, /SABER11_PASAJES_CONCEPTOS/);
  assert.match(bank, /SABER11_PASAJES_RETOS/);
  assert.match(bank, /pasajeTitulo: a\.pasajeTitulo/);
  assert.match(types, /pasaje\?: string; pasajeTitulo\?: string/);
  assert.match(panel, /card\.pasaje && \(/);
  assert.match(panel, /card\.pasajeTitulo/);
  assert.match(panel, /result\.porque/);
  assert.match(css, /\.passageBlock/);
  assert.match(css, /\.passage \{/);
  assert.match(css, /max-height: min\(76dvh, 680px\)/);
});

test("los enemigos intercalan retos de aplicación al comienzo del combate", () => {
  assert.match(combat, /foe\.kind === "normal" \? 1/);
  assert.match(combat, /foe\.kind === "elite" \? 2/);
  assert.match(combat, /let cardsSinceApplication = 1/);
  assert.match(combat, /cardsSinceApplication >= 1/);
  assert.match(combat, /passageWords - 35/);
  assert.match(bank, /z\.aplicar\.filter\(\(a\) => !a\.npc\?\.length && a\.pasaje && a\.pasajeTitulo\)/);
  assert.match(bank, /aplicar\.length > 0 && !aplicar\.some/);
});
