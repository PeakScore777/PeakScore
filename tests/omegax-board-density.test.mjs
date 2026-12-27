import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = await readFile(new URL("../lib/ai/omegax-board-density.ts", import.meta.url), "utf8");
const mod = { exports: {} };
new Function("module", "exports", "require", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports, require);
const { condenseBoardNote, countWords, densityStats, BOARD_NOTE_MAX_WORDS } = mod.exports;

const LONG = "La mitosis es el proceso por el cual una célula madre reparte su material genético en dos núcleos idénticos. Después el citoplasma se divide y aparecen dos células hijas con la misma información.";

test("a long theory note keeps its first complete sentence", () => {
  const out = condenseBoardNote(LONG, "text", false);
  assert.ok(countWords(LONG) > BOARD_NOTE_MAX_WORDS);
  assert.ok(countWords(out) <= BOARD_NOTE_MAX_WORDS);
  assert.match(out, /^La mitosis es el proceso/);
  assert.match(out, /\.$/);
});

test("short notes, formulas, numbers with units and question notes are never touched", () => {
  assert.equal(condenseBoardNote("Interfase: la célula crece y copia su ADN.", "key", false), "Interfase: la célula crece y copia su ADN.");
  const formula = "La velocidad se calcula con v = d / t, donde d es la distancia en metros y t es el tiempo en segundos. Con eso resolvemos cualquier problema de movimiento uniforme sin aceleración.";
  assert.equal(condenseBoardNote(formula, "text", false), formula);
  assert.equal(condenseBoardNote(LONG, "text", true), LONG);
});

test("density stats count words per note and words per visual", () => {
  const stats = densityStats([
    { a: "write", style: "text", text: "Una idea corta aquí." },
    { a: "write", style: "key", text: "Otra idea clara." },
    { a: "science" },
  ]);
  assert.equal(stats.notes, 2);
  assert.equal(stats.visuals, 1);
  assert.equal(stats.coloredNotes, 1);
  assert.ok(stats.wordsPerNote > 0 && stats.wordsPerNote <= BOARD_NOTE_MAX_WORDS);
});
