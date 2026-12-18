import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const aldea = read("lib/game/world/npc-saber11-aldea.ts");
const npcRegistry = read("lib/game/world/npcs.ts");
const previousLayers = [
  ...read("lib/game/world/npc-saber11.ts").matchAll(/id:\s*"([^"]+)"/g),
  ...read("lib/game/world/npc-saber11-profundo.ts").matchAll(/id:\s*"([^"]+)"/g),
].map((match) => match[1]);

const expectedNpcIds = [
  "rosa", "chia", "iraca", "tomas", "efrain", "guardiana", "luz", "bruja",
  "ramiro", "posadera", "tadeo", "kale", "gaspar", "sepulturero", "sargento",
  "nayra", "brakko", "caronte", "mefisto", "alma", "valkiria", "aldric",
  "kira", "thorgar", "vulkan",
];

test("El Dorado amplía la conversación de cada NPC de la aldea con dos temas Saber 11", () => {
  const groups = [...aldea.matchAll(/^  ([a-z][a-z0-9]*): \[/gm)].map((match) => match[1]);
  assert.deepEqual(groups, expectedNpcIds);
  for (let index = 0; index < groups.length; index += 1) {
    const start = aldea.indexOf(`  ${groups[index]}: [`);
    const next = index + 1 < groups.length ? aldea.indexOf(`  ${groups[index + 1]}: [`, start + 1) : aldea.length;
    const block = aldea.slice(start, next);
    assert.equal((block.match(/id: "s11-aldea-/g) ?? []).length, 2, `${groups[index]} debe tener exactamente dos temas nuevos`);
  }
});

test("los temas nuevos tienen ids únicos y no pisan las capas de NPC existentes", () => {
  const ids = [...aldea.matchAll(/id:\s*"(s11-aldea-[^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, 50);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.filter((id) => previousLayers.includes(id)).length, 0);
});

test("cada enseñanza contiene explicación, aplicación o advertencia en al menos tres líneas", () => {
  const lessons = [...aldea.matchAll(/id:\s*"(s11-aldea-[^"]+)"[\s\S]*?lineas:\s*\[([\s\S]*?)\n {6}\](?:,)?/g)];
  assert.equal(lessons.length, 50);
  for (const [, id, lines] of lessons) {
    const dialogueLines = lines.split("\n").filter((line) => /^\s{8}"/.test(line));
    assert.ok(dialogueLines.length >= 3, `${id} debe desarrollar el concepto en tres o más intervenciones`);
    assert.ok(dialogueLines.every((line) => line.trim().length > 60), `${id} tiene una línea demasiado escueta`);
  }
});

test("la capa de aldea se conecta solo al mundo NPC y respeta al trío narrativo protegido", () => {
  assert.match(npcRegistry, /import \{ NPC_SABER11_ALDEA \} from "\.\/npc-saber11-aldea";/);
  assert.match(npcRegistry, /Object\.entries\(NPC_SABER11_ALDEA\)/);
  assert.match(npcRegistry, /if \(id === "sabio" \|\| id === "yuma" \|\| id === "cacique"\) continue;/);
  assert.doesNotMatch(aldea, /^  (sabio|yuma|cacique): \[/m);
});
