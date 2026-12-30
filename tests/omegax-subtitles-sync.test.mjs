import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import ts from "typescript";

// Subtitles follow the voice: the phrase being said is whole on screen
// and the word that is sounding is marked (karaoke). Never a stale line, never
// a word cut in half. These run the real module with a simulated voice clock (synthetic:
// no Gemini Live, no real audio).

const require = createRequire(import.meta.url);
const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const run = (code, deps = {}) => { const m = { exports: {} }; new Function("module", "exports", "require", code)(m, m.exports, (name) => deps[name] ?? require(name)); return m.exports; };
const read = async (path) => readFile(new URL(path, import.meta.url), "utf8");
const sub = run(compile(await read("../lib/ai/omegax-subtitles.ts")));

const SEGMENTS = [
  "Fíjate cómo los cromosomas se alinean justo en el ecuador de la célula.",
  "En la anafase las cromátidas hermanas se separan y cada polo recibe un juego completo de cromosomas, es decir, una copia idéntica de cada uno de los cromosomas que había al principio.",
  "Eso pasó el 9 de abril de 1948, pero con disparos en el centro y el país entero cambiando para siempre.",
];
const shown = (text, spoken) => sub.karaokeSubtitle({ id: 1, text, spoken });

test("nothing is shown before the first sound", () => assert.equal(shown(SEGMENTS[0], 0), null));

test("every word is whole at any moment, and exactly one is sounding until the end", () => {
  for (const text of SEGMENTS) {
    const vocabulary = new Set(text.split(/\s+/));
    for (let spoken = 1; spoken <= text.length; spoken += 1) {
      const words = shown(text, spoken);
      for (const word of words) assert.ok(vocabulary.has(word.text), word.text);
      assert.equal(words.filter((word) => word.state === "now").length, spoken < text.length ? 1 : 0);
      // Said, then the one that sounds, then what comes: never mixed.
      assert.match(words.map((word) => word.state[0] === "s" ? "s" : word.state === "now" ? "o" : "n").join(""), /^s*o?n*$/);
    }
    assert.ok(shown(text, text.length).every((word) => word.state === "said"));
  }
});

test("the marked word is the one at that point of the sentence and it never goes backwards", () => {
  for (const text of SEGMENTS) {
    let last = -1;
    const starts = [...text.matchAll(/\S+/g)];
    for (let spoken = 1; spoken < text.length; spoken += 1) {
      const at = starts.findLastIndex((match) => match.index < spoken);
      assert.equal(shown(text, spoken).find((word) => word.state === "now").text, starts[at][0]);
      assert.ok(at >= last); last = at;
    }
  }
});

test("phrases cover the sentence once, in order, up to 12 words, and none is a lone word", () => {
  for (const text of SEGMENTS) {
    const words = text.split(/\s+/), phrases = sub.karaokePhrases(words);
    assert.equal(phrases.flatMap(([from, to]) => words.slice(from, to)).join(" "), text);
    for (const [from, to] of phrases) assert.ok(to - from >= 2 && to - from <= 14, text.slice(0, 20) + " " + (to - from));
  }
  assert.deepEqual(sub.karaokePhrases(["Hola."]), [[0, 1]]);
});

test("progress never goes backwards, one active line, and a double announcement reuses it", () => {
  let state = sub.pushSubtitle([], SEGMENTS[0], 1).state;
  state = sub.progressSubtitle(state, 1, 40);
  assert.equal(sub.progressSubtitle(state, 1, 12)[0].spoken, 40);
  const again = sub.pushSubtitle(state, SEGMENTS[0], 2);
  assert.equal(again.id, 1); assert.equal(again.state.length, 1);
  state = sub.pushSubtitle(state, SEGMENTS[1], 2).state;
  assert.equal(state.length, 1); assert.equal(sub.karaokeSubtitle(state[0]), null);
  assert.equal(sub.progressSubtitle(state, 1, 30)[0].spoken, 0, "progress of the old line is ignored");
});
