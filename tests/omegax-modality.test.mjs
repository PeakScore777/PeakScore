import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = await readFile(new URL("../lib/ai/omegax-modality.ts", import.meta.url), "utf8");
const mod = { exports: {} };
new Function("module", "exports", "require", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports, require);
const { chooseModality, scienceKindFor, OMEGAX_MODALITY_PROMPT } = mod.exports;

test("each kind of content maps to its modality", () => {
  assert.equal(chooseModality("las partes de la célula"), "illustration");
  assert.equal(chooseModality("las fases de la mitosis"), "process");
  assert.equal(chooseModality("la cadena trófica de un lago"), "diagram");
  assert.equal(chooseModality("la pendiente de una función lineal"), "graph");
  assert.equal(chooseModality("línea de tiempo de la independencia"), "timeline");
  assert.equal(chooseModality("haz otro dibujo"), "free");
});

test("a definition or reading does not get a drawing just because there is space", () => {
  assert.equal(chooseModality("qué es una metáfora"), "none");
  assert.equal(chooseModality("la idea principal del texto"), "none");
});

test("structure and process use the engine recipes instead of freehand", () => {
  assert.equal(scienceKindFor("la célula animal"), "cell");
  assert.equal(scienceKindFor("la mitosis paso a paso"), "mitosis");
  assert.equal(scienceKindFor("el ciclo completo de la mitosis"), "mitosis-overview");
  assert.equal(scienceKindFor("la función cuadrática"), null);
  assert.match(OMEGAX_MODALITY_PROMPT, /no dibujes solo porque haya espacio/);
});
