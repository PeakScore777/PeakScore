import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const mod = { exports: {} };
new Function("module", "exports", "require", ts.transpileModule(await readFile(new URL("../lib/ai/omegax-pedagogy.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports, require);
const P = mod.exports;

const run = (state, steps) => steps.reduce((current, evidence) => P.advance(current, evidence), state);
const right = { kind: "answer", correct: true };
const wrong = { kind: "answer", correct: false };

test("a new concept starts by teaching with full support; no diagnostic question precedes explanation", () => {
  const state = P.startConcept(P.createPedagogy(), "mitosis");
  assert.equal(state.phase, "explicacion");
  assert.equal(state.support, 3);
  assert.match(P.pedagogyDirective(state), /EXPLICACIÓN VISUAL/);
  assert.doesNotMatch(P.pedagogyDirective(state), /haz UNA pregunta|No expliques todavía/);
});

test("a student who knows little gets explanation → worked example → guided practice", () => {
  let state = P.startConcept(P.createPedagogy(), "mitosis");
  state = P.advance(state, { kind: "prior", level: 0.1 });
  assert.equal(state.phase, "explicacion");
  state = P.advance(state, { kind: "confirm" });
  assert.equal(state.phase, "ejemplo");
  state = P.advance(state, { kind: "confirm" });
  assert.equal(state.phase, "guiada");
});

test("a student who already knows it skips the example and goes straight to explaining the why", () => {
  let state = P.startConcept(P.createPedagogy(), "mitosis");
  state = P.advance(state, { kind: "prior", level: 1 });
  assert.equal(state.phase, "autoexplicacion");
});

test("scaffolding fades with correct answers and retrieval starts only when help is gone", () => {
  let state = { ...P.startConcept(P.createPedagogy(), "mitosis"), phase: "guiada", support: 3 };
  const supports = [];
  for (let i = 0; i < 4 && state.phase === "guiada"; i += 1) { state = P.advance(state, right); supports.push(state.support); }
  assert.deepEqual(supports.slice(0, 3), [3, 2, 1], "help drops once there are two in a row");
  while (state.phase === "guiada") state = P.advance(state, right);
  assert.equal(state.support, 0);
  assert.equal(state.phase, "recuperacion");
});

test("a wrong answer always gets feedback first and then returns with MORE support", () => {
  let state = { ...P.startConcept(P.createPedagogy(), "mitosis"), phase: "guiada", support: 1 };
  state = P.advance(state, wrong);
  assert.equal(state.phase, "retroalimentacion");
  assert.equal(state.support, 2);
  state = P.advance(state, { kind: "confirm" });
  assert.ok(["ejemplo", "guiada"].includes(state.phase), "goes back, never forward");
});

test("self-explanation is judged by its reasoning, not by keywords", () => {
  const keywordsOnly = "mitosis cromosomas huso placa";
  const reasoned = "Los cromosomas se alinean en el centro porque así cada célula hija recibe una copia completa, y después las cromátidas se separan.";
  assert.ok(P.explanationQuality(reasoned) > 0.7);
  assert.ok(P.explanationQuality(keywordsOnly) < 0.5);
  let state = { ...P.startConcept(P.createPedagogy(), "mitosis"), phase: "autoexplicacion" };
  const bad = P.advance(state, { kind: "selfExplain", quality: P.explanationQuality(keywordsOnly) });
  assert.equal(bad.phase, "retroalimentacion");
  const good = P.advance(state, { kind: "selfExplain", quality: P.explanationQuality(reasoned) });
  assert.equal(good.phase, "icfes");
});

test("retrieval question types alternate and none repeats before all were used", () => {
  let state = { ...P.startConcept(P.createPedagogy(), "mitosis"), phase: "recuperacion", support: 0 };
  const kinds = [];
  for (let i = 0; i < 4; i += 1) { kinds.push(P.nextRetrieval(state)); state = { ...state, phase: "recuperacion", retrievalUsed: [...state.retrievalUsed, P.nextRetrieval(state)] }; }
  assert.equal(new Set(kinds).size, 4);
});

test("spaced review: weak concepts come back sooner, and the review is interleaved before moving on", () => {
  assert.ok(P.reviewInterval(0.2) < P.reviewInterval(0.6) && P.reviewInterval(0.6) < P.reviewInterval(0.9));
  let state = P.startConcept(P.createPedagogy(), "mitosis");
  state = run(state, [right, right, right]);
  state = { ...state, mastery: { ...state.mastery, mitosis: { score: 0.3, attempts: 3, lastSeen: state.block } } };
  state = P.startConcept(state, "ciclo celular");
  state = { ...state, block: state.block + 6, phase: "guiada", support: 0 };
  const after = P.advance(state, right);
  assert.equal(after.phase, "repaso");
  assert.equal(after.reviewing, "mitosis");
  assert.match(P.pedagogyDirective(after), /mitosis/);
});

test("the path differs by student: two students on the same concept do not follow the same sequence", () => {
  const strong = run(P.startConcept(P.createPedagogy(), "x"), [{ kind: "prior", level: 1 }, right, right, right]).trail;
  const weak = run(P.startConcept(P.createPedagogy(), "x"), [{ kind: "prior", level: 0 }, { kind: "confirm" }, wrong, { kind: "confirm" }]).trail;
  assert.notDeepEqual(strong, weak);
});

test("the machine is connected to the tutor: its directive travels with every block", async () => {
  const engine = await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8");
  assert.match(engine, /pedagogyRef\.current = advance\(/);
  assert.match(engine, /pedagogySupport\(pedagogyRef\.current\)/, "the support travels; the phase is said by the stage of the class");
  assert.match(engine, /path: planned,/);
  assert.match(engine, /explanationQuality\(message\)/);
});
