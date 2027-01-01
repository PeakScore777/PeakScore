import assert from "node:assert/strict";
import test from "node:test";
import { betterPicture, imageCheckPrompt, publishable, readImageCheck } from "../lib/ai/omegax-image-check.ts";
import { placeStack, roomBelowNewest } from "../lib/ai/omegax-board-layout.ts";
import { isRepeatedLine } from "../lib/ai/omegax-line-dedupe.ts";
import { asTutor, saysOwnName } from "../lib/ai/omegax-tutors.ts";
import { createDirector, direct } from "../lib/ai/omegax-director.ts";
import { OMEGAX_STREAM_SYSTEM_PROMPT, sanitizeOmegaXAction } from "../lib/ai/omegax-stream-protocol.ts";

const G = "Jorge Eliécer Gaitán";
test("la revisión de la imagen: cabezas creíbles, defectos y nada inventado", () => {
  assert.match(imageCheckPrompt([G]), /Gaitán/);
  assert.match(imageCheckPrompt([], "A diagram of an epidemic transmission chain"), /educational illustration/);
  const ok = readImageCheck("```json\n" + JSON.stringify({ people: [{ name: G, box_2d: [100, 400, 260, 520] }, { name: "Otro", box_2d: [0, 0, 100, 100] }], writing: true, broken: false, matches: true, seen: "Un hombre levanta el brazo." }) + "\n```", [G]);
  assert.deepEqual(ok, { people: [{ name: G, x: 46, top: 10 }], writing: true, broken: false, matches: true, seen: "Un hombre levanta el brazo." });
  assert.deepEqual(readImageCheck(JSON.stringify({ people: [{ name: G, box_2d: [0, 0, 900, 900] }], writing: false, broken: false, matches: true, seen: "Una figura lejana." }), [G])?.people, [], "una cabeza del tamaño del cuadro no es una cabeza");
  for (const bad of ["", "no sé", "{", "[]"]) assert.equal(readImageCheck(bad, [G]), null);
  const good = { ...ok, writing: false };
  assert.equal(publishable(ok), false, "una imagen con letras falsas nunca se publica");
  assert.equal(publishable(good), true);
  assert.equal(publishable({ ...good, matches: false }), false, "una escena que no corresponde nunca se publica");
  assert.equal(readImageCheck(JSON.stringify({ people: [], writing: false, broken: false, seen: "Escena sin veredicto semántico." }), [G]), null, "sin matches explícito no existe aprobación");
  assert.equal(betterPicture(ok, good), "second"); assert.equal(betterPicture(ok, ok), "first"); assert.equal(betterPicture(ok, null), "first"); assert.equal(betterPicture(ok, { ...good, broken: true }), "first");
});
test("la pizarra avanza en orden de lectura y no rellena huecos de columnas antiguas", () => {
  const geometry = { zones: 3, boardHeight: 800, gap: 24 };
  const stacks = [
    { id: "text-1", zone: 0, span: 1, y: 0, height: 700, reserved: 700 },
    { id: "image-1", zone: 1, span: 1, y: 0, height: 180, reserved: 180 },
  ];
  const next = placeStack(stacks, { height: 120 }, geometry);
  assert.deepEqual(next, { zone: 2, span: 1, y: 0, height: 120 },
    "no vuelve a rellenar la columna 1 ni salta hacia atrás a la columna de texto");
  const afterWide = placeStack([
    { id: "wide", zone: 0, span: 2, y: 0, height: 500, reserved: 500 },
  ], { height: 120 }, geometry);
  assert.equal(afterWide.zone, 2, "una imagen ancha deja la continuación en la columna siguiente");
});

test("un subtema sigue debajo si cabe y abre columna si no", () => {
  const g = { zones: 2, boardHeight: 700, gap: 16, columnWidth: 690, columnGap: 40, bleed: 0 }, at = (height, extra = {}) => [{ id: "a", zone: 0, span: 1, y: 0, height, reserved: height, ...extra }];
  assert.equal(roomBelowNewest(at(200), 0.34, g)?.id, "a"); assert.equal(roomBelowNewest(at(600), 0.34, g), null); assert.equal(roomBelowNewest([], 0.34, g), null);
  assert.equal(roomBelowNewest(at(200, { span: 2 }), 0.34, g), null);
});
test("una fecha nueva nunca se bota como repetición", () => {
  const antes = ["Gaitán fue alcalde de Bogotá y ministro de Educación"];
  assert.equal(isRepeatedLine(antes, "Gaitán fue alcalde de Bogotá y ministro de Educación"), true);
  assert.equal(isRepeatedLine(antes, "Gaitán fue alcalde de Bogotá y ministro de Educación en 1940"), false);
});
test("un estado pedagógico antiguo de diagnóstico se normaliza a enseñar, sin pregunta previa", () => {
  const decision = direct({
    memory: createDirector(),
    pedagogy: { phase: "diagnostico", support: 3, mastery: {}, concept: "mitosis", block: 0 },
    ladder: 0,
    intent: null,
    topic: "mitosis",
    concept: "mitosis",
    mode: "teach",
  });
  assert.equal(decision.ask, false);
  assert.notEqual(decision.technique, "pregunta-diagnostica");
  assert.notEqual(decision.technique, "prediccion");
});

test("quien da la clase dice su nombre, no el de la plataforma", () => {
  const simon = asTutor(OMEGAX_STREAM_SYSTEM_PROMPT, "simon"), abril = asTutor(OMEGAX_STREAM_SYSTEM_PROMPT, "abril");
  assert.match(simon, /^Eres Simón, un profe particular colombiano joven, brillante e ingenioso/); assert.match(abril, /^Eres Abril, una profe particular colombiana/);
  for (const p of [simon, abril]) assert.doesNotMatch(p, /Tu nombre es OmegaX|[Ss]oy OmegaX|Eres OmegaX/);
  assert.equal(saysOwnName("¡Hola! Soy OmegaX y hoy vemos la célula.", "simon"), "¡Hola! Soy Simón y hoy vemos la célula.");
  assert.equal(saysOwnName("OmegaX es la plataforma.", "abril"), "OmegaX es la plataforma.");
});
test("la palabra «Etiqueta» nunca llega al tablero", () => {
  assert.equal(sanitizeOmegaXAction({ a: "write", id: "m", style: "text", text: "Etiqueta: Membrana: controla lo que entra" }).text, "Membrana: controla lo que entra");
  assert.doesNotMatch(OMEGAX_STREAM_SYSTEM_PROMPT, /"Etiqueta: /);
});
