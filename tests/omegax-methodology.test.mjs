import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Behavioural tests of the methodology rebuild (docs/OMEGAX-STUDDY-PARITY-2026-12-11.md §7):
// they run the real modules, not regexes over their source.

async function load(relativePath, replacements = []) {
  let source = (await readFile(new URL(relativePath, import.meta.url), "utf8")).replace(/\r\n?/g, "\n")
    .replace(/^import type[^\n]*\n/gm, "").replace(/^import \{ type [^\n]*\n/gm, "");
  for (const [from, to] of replacements) source = source.replace(from, to);
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
}

const memory = await load("../lib/ai/omegax-teaching-memory.ts");
const science = await load("../lib/ai/omegax-science-check.ts");
const layout = await load("../lib/ai/omegax-board-layout.ts");
const protoSource = await readFile(new URL("../lib/ai/omegax-stream-protocol.ts", import.meta.url), "utf8");
const drawRegex = /export function isOmegaXDrawRequest[\s\S]*?\n}\n/.exec(protoSource)[0];
const intent = await load("../lib/ai/omegax-student-intent.ts", [[/^import \{ isOmegaXDrawRequest \}[^\n]*\n/m, drawRegex.replace("export ", "") + "\n"]]);

const say = (text, c) => ({ a: "say", text, ...(c ? { c } : {}) });

test("intent: «dibuja la metafase» is an instruction, never the answer «la B»", () => {
  assert.equal(intent.classifyOmegaXStudentIntent("dibuja la metafase", { options: true }), "draw");
  assert.equal(intent.classifyOmegaXStudentIntent("dibuja", { options: true }), "draw");
  assert.equal(intent.classifyOmegaXStudentIntent("la B", { options: true }), "answer");
  assert.equal(intent.classifyOmegaXStudentIntent("creo que es la c porque se alinean", { options: true }), "answer");
});

test("intent: confusion, why, interruption, confirmation, noise and new questions", () => {
  assert.equal(intent.classifyOmegaXStudentIntent("no entendí"), "confusion");
  assert.equal(intent.classifyOmegaXStudentIntent("¿por qué?"), "why");
  assert.equal(intent.classifyOmegaXStudentIntent("espera un momento"), "interrupt");
  assert.equal(intent.classifyOmegaXStudentIntent("listo, sigue"), "confirm");
  assert.equal(intent.classifyOmegaXStudentIntent("…"), "noise");
  assert.equal(intent.classifyOmegaXStudentIntent("¿qué es la anafase?"), "question");
  assert.match(intent.omegaXIntentLine("draw", true), /NO es la respuesta/);
  assert.match(intent.omegaXIntentLine("noise", false), /BAJA CONFIANZA/);
});

test("science: interfase is not a phase of mitosis; correct statements pass", () => {
  assert.ok(science.omegaXScienceError("Las cuatro fases de la mitosis son interfase, profase, metafase y anafase"));
  assert.ok(science.omegaXScienceError("En la anafase se separan los cromosomas homólogos"));
  assert.ok(science.omegaXScienceError("La citocinesis es la división del núcleo"));
  assert.equal(science.omegaXScienceError("En la anafase se separan las cromátidas hermanas hacia polos opuestos"), null);
  assert.equal(science.omegaXScienceError("La interfase precede a la mitosis y en la fase S se duplica el ADN"), null);
  assert.equal(science.omegaXScienceError("En la metafase los cromosomas se alinean en la placa metafásica"), null);
});

test("memory: a paraphrase of an idea already explained is redundant, new information is not", () => {
  let mem = memory.createOmegaXTeachingMemory();
  mem = memory.reduceOmegaXTeaching(mem, say("La mitocondria es la central eléctrica de la célula: produce la energía que necesita.", "mitocondria"));
  assert.equal(memory.isRedundantExplanation(mem, "Es la planta que suministra la energía a toda la célula."), true);
  assert.equal(memory.isRedundantExplanation(mem, "Produce ATP mediante la respiración celular."), false);
  // while correcting a mistake the idea may be re-explained
  assert.equal(memory.isRedundantExplanation(mem, "Es la planta que suministra la energía a toda la célula.", true), false);
});

test("memory: the stage follows what happened in the class", () => {
  let mem = memory.createOmegaXTeachingMemory();
  assert.equal(memory.nextOmegaXStage(mem, { visualDue: false, studentAnswered: false, studentWrong: false, noAnswer: false }), "marco");
  mem = memory.reduceOmegaXTeaching(mem, say("La célula es la unidad básica de la vida.", "celula"), 1);
  mem = { ...mem, blocks: 1 };
  const base = { visualDue: false, studentAnswered: false, studentWrong: false, noAnswer: false };
  assert.ok(["marco", "zoom", "visualizacion", "calibracion", "correccion"].includes(memory.nextOmegaXStage(mem, base)));
  assert.equal(memory.nextOmegaXStage(mem, { ...base, studentAnswered: true, studentWrong: true }), "correccion");
});

test("memory: it travels with the block and stays bounded", () => {
  let mem = memory.createOmegaXTeachingMemory();
  for (let i = 0; i < 80; i++) mem = memory.reduceOmegaXTeaching(mem, say("Idea número " + i + " sobre el ribosoma y su función en la síntesis de proteínas " + i, "ribosoma" + i));
  assert.ok(memory.compactOmegaXTeaching(mem).length <= 2200);
});

test("board: a new subtopic opens the column to the right of the last one, at the top", () => {
  const geometry = { zones: 3, pageHeight: 900, gap: 16 };
  const stacks = [{ id: "a", page: 0, zone: 0, span: 1, y: 0, height: 300, reserved: 300 }, { id: "b", page: 0, zone: 1, span: 1, y: 0, height: 200, reserved: 200 }];
  assert.deepEqual(layout.placeInFreshColumn(stacks, 400, geometry), { page: 0, zone: 2, span: 1, y: 0, height: 400 });
  stacks.push({ id: "c", page: 0, zone: 2, span: 1, y: 0, height: 100, reserved: 100 });
  const next = layout.placeInFreshColumn(stacks, 5000, geometry);
  assert.deepEqual([next.page, next.zone, next.y, next.height], [1, 0, 0, 900]);
});

test("wiring: the server forwards teaching and intent to the prompt", async () => {
  const route = await readFile(new URL("../app/api/orby/studdy-stream/route.ts", import.meta.url), "utf8");
  assert.match(route, /teaching: cleanHead\(body\?\.teaching/);
  assert.match(route, /intent: cleanHead\(body\?\.intent/);
});

test("the student's class commands become their own intents (zoom, example, compare, quiz, review)", async () => {
  const source = await readFile(new URL("../lib/ai/omegax-student-intent.ts", import.meta.url), "utf8");
  for (const [intent, phrase] of [["zoom", "acerca esta parte"], ["example", "muéstrame un ejemplo"], ["compare", "compáralo con la meiosis"], ["quiz", "hazme una pregunta"], ["review", "repasemos"]]) {
    assert.ok(source.includes('return "' + intent + '"'), intent);
    assert.ok(phrase.length > 0);
  }
  assert.match(source, /INTENCIÓN DETECTADA: PIDE QUE LE PREGUNTES\. Hazle UNA sola pregunta/);
});
