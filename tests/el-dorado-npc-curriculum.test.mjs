import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NPC_SABER11_MATERIAS, materiaDeNpc, retoNpcEsDeMateria } from "../lib/game/world/npc-saber11-materias.mjs";
import { SABER11_TRAMPAS_RETOS } from "../lib/game/server/saber11-trampas.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const aldea = read("lib/game/world/npc-saber11-aldea.ts");
const expedicion = read("lib/game/world/npc-saber11-expedicion.ts");
const maestria = read("lib/game/world/npc-saber11-maestria.ts");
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

test("cada tema de aldea enseña con tres intervenciones breves y aplicadas", () => {
  const lessons = [...aldea.matchAll(/id:\s*"(s11-aldea-[^"]+)"[\s\S]*?lineas:\s*\[([\s\S]*?)\n {6}\](?:,)?/g)];
  assert.equal(lessons.length, 50);
  for (const [, id, lines] of lessons) {
    const dialogueLines = lines.split("\n").filter((line) => /^\s{8}"/.test(line));
    assert.equal(dialogueLines.length, 3, `${id} debe tener tres intervenciones claras`);
    assert.ok(dialogueLines.every((line) => line.trim().length >= 55 && line.trim().length <= 140), `${id} debe ser breve y comprensible`);
  }
});

test("la capa de aldea se conecta solo al mundo NPC y respeta al trío narrativo protegido", () => {
  assert.match(npcRegistry, /import \{ NPC_SABER11_ALDEA \} from "\.\/npc-saber11-aldea";/);
  assert.match(npcRegistry, /Object\.entries\(NPC_SABER11_ALDEA\)/);
  assert.match(npcRegistry, /if \(id === "sabio" \|\| id === "yuma" \|\| id === "cacique"\) continue;/);
  assert.doesNotMatch(aldea, /^  (sabio|yuma|cacique): \[/m);
});

test("la ampliación cubre procedimientos clave de los temarios aportados", () => {
  const requiredConcepts = [
    "neutralización", "grupo funcional", "intersección", "cuantificadores",
    "fijación", "control positivo", "error sistemático", "cuadro de Punnett",
    "traducción", "capacidad de carga", "cuello de botella", "refracción",
    "Doppler", "Arquímedes", "Pascal", "inflación", "amortización",
    "rango intercuartílico", "histograma", "arancel", "cohesión", "MRUV",
    "parabólica", "mutualismo", "invasora", "cuadrática", "ley de senos",
    "fuente primaria", "diagrama de árbol", "fotosíntesis", "fermentación",
    "aceleración centrípeta", "encomienda", "conducción", "calor latente",
    "configuración electrónica", "reactivo limitante",
  ];
  const normalized = [aldea, expedicion, maestria, read("lib/game/world/npc-saber11.ts"), read("lib/game/world/npc-saber11-profundo.ts")].join("\n").toLocaleLowerCase("es");
  for (const concept of requiredConcepts) {
    assert.ok(normalized.includes(concept.toLocaleLowerCase("es")), `falta desarrollar ${concept}`);
  }
});


test("la cuarta capa añade 50 lecciones avanzadas sin duplicados y queda conectada a los NPC", () => {
  const expectedNpcIds = [
    "rosa", "chia", "iraca", "tomas", "efrain", "guardiana", "luz", "bruja",
    "ramiro", "posadera", "tadeo", "kale", "gaspar", "sepulturero", "sargento",
    "nayra", "brakko", "caronte", "mefisto", "alma", "valkiria", "aldric",
    "kira", "thorgar", "vulkan",
  ];
  const groups = [...expedicion.matchAll(/^  ([a-z][a-z0-9]*): \[/gm)].map((match) => match[1]);
  assert.deepEqual(groups, expectedNpcIds);

  const newIds = [...expedicion.matchAll(/id:\s*"(s11-expedicion-[^"]+)"/g)].map((match) => match[1]);
  const aldeaIds = [...aldea.matchAll(/id:\s*"(s11-aldea-[^"]+)"/g)].map((match) => match[1]);
  const allPreviousIds = [...previousLayers, ...aldeaIds];
  assert.equal(newIds.length, 50);
  assert.equal(new Set(newIds).size, 50);
  assert.equal(newIds.filter((id) => allPreviousIds.includes(id)).length, 0);

  const lessons = [...expedicion.matchAll(/id:\s*"(s11-expedicion-[^"]+)"[\s\S]*?lineas:\s*\[([\s\S]*?)\n {6}\]/g)];
  assert.equal(lessons.length, 50);
  for (const [, id, rawLines] of lessons) {
    const dialogueLines = rawLines.split("\n").filter((line) => /^\s{8}"/.test(line));
    assert.equal(dialogueLines.length, 3, `${id} debe tener tres intervenciones claras`);
    assert.ok(dialogueLines.every((line) => line.trim().length >= 55 && line.trim().length <= 140), `${id} debe ser breve sin perder claridad`);
  }

  assert.match(npcRegistry, /import \{ NPC_SABER11_EXPEDICION \} from "\.\/npc-saber11-expedicion";/);
  assert.match(npcRegistry, /Object\.entries\(NPC_SABER11_EXPEDICION\)/);
  assert.match(npcRegistry, /if \(id === "sabio" \|\| id === "yuma" \|\| id === "cacique"\) continue;/);
  assert.doesNotMatch(expedicion, /^  (sabio|yuma|cacique): \[/m);
});




test("la quinta capa añade una microlección distinta y breve a cada NPC protegido de la aldea", () => {
  const expectedNpcIds = [
    "rosa", "chia", "iraca", "tomas", "efrain", "guardiana", "luz", "bruja",
    "ramiro", "posadera", "tadeo", "kale", "gaspar", "sepulturero", "sargento",
    "nayra", "brakko", "caronte", "mefisto", "alma", "valkiria", "aldric",
    "kira", "thorgar", "vulkan",
  ];
  const groups = [...maestria.matchAll(/^  ([a-z][a-z0-9]*): \[/gm)].map((match) => match[1]);
  assert.deepEqual(groups, expectedNpcIds);

  const ids = [...maestria.matchAll(/id:\s*"(s11-maestria-[^"]+)"/g)].map((match) => match[1]);
  const expeditionIds = [...expedicion.matchAll(/id:\s*"(s11-expedicion-[^"]+)"/g)].map((match) => match[1]);
  const aldeaIds = [...aldea.matchAll(/id:\s*"(s11-aldea-[^"]+)"/g)].map((match) => match[1]);
  const existingIds = [...previousLayers, ...aldeaIds, ...expeditionIds];
  assert.equal(ids.length, 25);
  assert.equal(new Set(ids).size, 25);
  assert.equal(ids.filter((id) => existingIds.includes(id)).length, 0);

  const lessons = [...maestria.matchAll(/id:\s*"(s11-maestria-[^"]+)"[\s\S]*?lineas:\s*\[([\s\S]*?)\n {6}\]/g)];
  assert.equal(lessons.length, 25);
  for (const [, id, rawLines] of lessons) {
    const dialogueLines = rawLines.split("\n").filter((line) => /^\s{8}"/.test(line));
    assert.equal(dialogueLines.length, 3, `${id} debe tener tres intervenciones`);
    assert.ok(dialogueLines.every((line) => line.trim().length >= 55 && line.trim().length <= 140), `${id} debe ser breve y comprensible`);
  }

  assert.match(npcRegistry, /import \{ NPC_SABER11_MAESTRIA \} from "\.\/npc-saber11-maestria";/);
  assert.match(npcRegistry, /Object\.entries\(NPC_SABER11_MAESTRIA\)/);
  assert.match(npcRegistry, /if \(id === "sabio" \|\| id === "yuma" \|\| id === "cacique"\) continue;/);
  assert.doesNotMatch(maestria, /^  (sabio|yuma|cacique): \[/m);
});



test("la séptima capa amplía teoría desde el lore sin crear temas nuevos ni cambiar IDs", () => {
  const teoria = read("lib/game/world/npc-saber11-teoria.ts");
  const registry = read("lib/game/world/npcs.ts");
  const sources = [
    registry,
    read("lib/game/world/npc-saber11.ts"),
    read("lib/game/world/npc-saber11-profundo.ts"),
    read("lib/game/world/npc-saber11-aldea.ts"),
    read("lib/game/world/npc-saber11-expedicion.ts"),
    read("lib/game/world/npc-saber11-maestria.ts"),
    read("lib/game/world/npc-saber11-lectura.ts"),
  ].join("\n");

  const expansionIds = [...teoria.matchAll(/^    "([^"]+)": \{/gm)].map((match) => match[1]);
  const availableIds = new Set([...sources.matchAll(/id:\s*"([^"]+)"/g)].map((match) => match[1]));

  assert.equal(expansionIds.length, 104);
  assert.equal(new Set(expansionIds).size, expansionIds.length);
  assert.deepEqual(expansionIds.filter((id) => !availableIds.has(id)), []);

  assert.match(registry, /import \{ NPC_SABER11_TEORIA \} from "\.\/npc-saber11-teoria";/);
  assert.match(registry, /temas: npc\.temas\.map\(\(tema\) =>/);
  assert.match(registry, /lineas: \[\.\.\.tema\.lineas, \.\.\.lineasNuevas\]/);
  assert.match(registry, /\.\.\.tema,/);

  assert.match(teoria, /¿Cómo compruebo si una afirmación matemática se sostiene con los datos\?/);
  assert.match(teoria, /La respuesta correcta no está en traducir cada palabra/);
  assert.match(sources, /How do I understand public signs\?/);
  assert.match(teoria, /Las explicaciones de Moira se mantienen en español/);
});


test("cada NPC tiene una materia Saber 11 definida y el conjunto cubre las cinco pruebas", () => {
  const values = Object.values(NPC_SABER11_MATERIAS);
  assert.equal(Object.keys(NPC_SABER11_MATERIAS).length, 28);
  assert.ok(values.every(Boolean));
  const subjects = new Set(values.filter((value) => value !== "general"));
  assert.deepEqual([...subjects].sort(), ["ciencias", "ingles", "lectura", "matematicas", "sociales"]);
  assert.equal(materiaDeNpc("sabio"), null);
  assert.equal(materiaDeNpc("chia"), "matematicas");
  assert.equal(materiaDeNpc("bruja"), "ingles");
});

test("los 28 retos expertos pertenecen a la materia que enseña su NPC", () => {
  assert.equal(SABER11_TRAMPAS_RETOS.length, 28);
  for (const reto of SABER11_TRAMPAS_RETOS) {
    assert.ok(reto.npc?.length, `${reto.id} debe tener un NPC asignado`);
    for (const npc of reto.npc) {
      assert.ok(materiaDeNpc(npc), `${npc} debe tener una materia configurada`);
      assert.equal(retoNpcEsDeMateria(reto, npc), true, `${reto.id} no coincide con la materia de ${npc}`);
      const materiaIncorrecta = reto.competencia.startsWith("ciencias.")
        ? "matematicas" : "ciencias";
      assert.equal(
        retoNpcEsDeMateria({ ...reto, competencia: `${materiaIncorrecta}.prueba` }, npc),
        false,
        `${reto.id} no debe filtrarse a otra materia`,
      );
    }
  }
});

test("Chía enseña razonamiento matemático y sus preguntas se cargan solo desde Matemáticas", () => {
  const game = read("components/game/JuegoApp.tsx");
  const topics = read("lib/game/world/npc-saber11.ts");
  const start = topics.indexOf('id: "lectura-inferencia"');
  const lesson = topics.slice(start, topics.indexOf("    ]", start) + 5);
  assert.match(lesson, /pregunta: "¿Cómo compruebo si una afirmación matemática se sostiene con los datos\?/);
  assert.match(lesson, /contraejemplos/);
  assert.doesNotMatch(lesson, /autor|texto|inferencia/i);
  assert.match(game, /const deck = await loadDeck\(flow, 1, 0, materia\)/);
  assert.match(game, /retoNpcEsDeMateria\(item, who\)/);
});
