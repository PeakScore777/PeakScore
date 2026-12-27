import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import ts from "typescript";

// Subtitles follow the voice: they show only what has been spoken, finish each
// segment complete, never repeat a line or keep a stale one, and never cut a
// word. These run the real module with a simulated voice clock (synthetic:
// no Gemini Live, no real audio).

const require = createRequire(import.meta.url);
const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const run = (code, deps = {}) => { const m = { exports: {} }; new Function("module", "exports", "require", code)(m, m.exports, (name) => deps[name] ?? require(name)); return m.exports; };
const read = async (path) => readFile(new URL(path, import.meta.url), "utf8");
const sub = run(compile(await read("../lib/ai/omegax-subtitles.ts")));

/** The line as the voice reveals it: `spoken` grows by whole-word steps, like the transcript chunks do. */
function speak(text) {
  let state = []; let id = 1;
  state = sub.pushSubtitle(state, text, id).state;
  const frames = [];
  const words = text.split(/(\s+)/);
  let spoken = 0;
  for (let i = 0; i < words.length; i += 1) {
    spoken += words[i].length;
    if (i % 2 === 0 || i === words.length - 1) { state = sub.progressSubtitle(state, id, spoken); frames.push(sub.visibleSubtitle(state[0])); }
  }
  return { state, frames };
}
const SEGMENTS = [
  "Fíjate cómo los cromosomas se alinean justo en el ecuador de la célula.",
  "En la anafase las cromátidas hermanas se separan y cada polo recibe un juego completo de cromosomas, es decir, una copia idéntica de cada uno de los cromosomas que había al principio.",
  "La citocinesis completa la separación del citoplasma y puede empezar antes de que termine la telofase.",
];

test("the final frame of every segment is the complete closing sentence", () => {
  for (const text of SEGMENTS) {
    const { frames } = speak(text);
    const last = frames[frames.length - 1];
    assert.ok(text.endsWith(last), "the last frame is the tail of the sentence: " + last);
    assert.match(last, /[.!?]$/, "ends with its punctuation");
    assert.ok(last.split(/\s+/).length >= 2, "never a lone trailing word");
  }
});

test("no frame ever shows an unspoken word, and a word is never cut in half", () => {
  for (const text of SEGMENTS) {
    const { frames } = speak(text);
    const vocabulary = new Set(text.split(/\s+/));
    for (const frame of frames) for (const word of frame.split(/\s+/).filter(Boolean)) assert.ok(vocabulary.has(word), "whole word: " + word);
  }
});

test("whatever fraction has been spoken, the text shown comes only from what was spoken", () => {
  const text = SEGMENTS[0];
  for (let spoken = 1; spoken <= text.length; spoken += 1) {
    const shown = sub.visibleSubtitle({ id: 1, text, spoken });
    assert.ok(text.slice(0, spoken).includes(shown) || shown === "", spoken + " " + shown);
  }
  assert.equal(sub.visibleSubtitle({ id: 1, text, spoken: 0 }), "");
});

test("progress never goes backwards (a late partial does not erase words already shown)", () => {
  let state = sub.pushSubtitle([], SEGMENTS[0], 1).state;
  state = sub.progressSubtitle(state, 1, 40);
  const before = sub.visibleSubtitle(state[0]);
  state = sub.progressSubtitle(state, 1, 12);
  assert.equal(sub.visibleSubtitle(state[0]), before);
  state = sub.progressSubtitle(state, 1, 9999);
  assert.equal(state[0].spoken, SEGMENTS[0].length);
});

test("one active line: a new segment replaces the previous one (no stale phrase underneath)", () => {
  let state = sub.pushSubtitle([], SEGMENTS[0], 1).state;
  state = sub.progressSubtitle(state, 1, SEGMENTS[0].length);
  state = sub.pushSubtitle(state, SEGMENTS[1], 2).state;
  assert.equal(state.length, 1);
  assert.equal(state[0].id, 2);
  assert.equal(sub.visibleSubtitle(state[0]), "");
  // Progress addressed to the old line is ignored.
  state = sub.progressSubtitle(state, 1, 30);
  assert.equal(sub.visibleSubtitle(state[0]), "");
});

test("a duplicate announcement of the sentence being spoken reuses the line; after it finished, it is a new line", () => {
  let state = sub.pushSubtitle([], SEGMENTS[0], 1).state;
  state = sub.progressSubtitle(state, 1, 20);
  const again = sub.pushSubtitle(state, SEGMENTS[0], 2);
  assert.equal(again.id, 1);
  assert.equal(again.state.length, 1);
  state = sub.progressSubtitle(state, 1, SEGMENTS[0].length);
  const replay = sub.pushSubtitle(state, SEGMENTS[0], 3);
  assert.equal(replay.id, 3);
});

test("an interruption mid-line: the line keeps what was said, complete words only, and the next line starts clean", () => {
  let state = sub.pushSubtitle([], SEGMENTS[1], 1).state;
  const cut = SEGMENTS[1].indexOf("polo") + 4;
  state = sub.progressSubtitle(state, 1, cut);
  const shown = sub.visibleSubtitle(state[0]);
  assert.match(shown, /polo$/);
  state = sub.pushSubtitle(state, "Claro, vamos con la telofase.", 2).state;
  assert.equal(sub.visibleSubtitle(state[0]), "");
  assert.equal(state.length, 1);
});

test("long sentences are windowed to the latest words but the window never exceeds 14 words and always includes the newest word", () => {
  const text = SEGMENTS[1];
  for (let spoken = 10; spoken <= text.length; spoken += 7) {
    const shown = sub.visibleSubtitle({ id: 1, text, spoken });
    assert.ok(shown.split(/\s+/).length <= 14);
    assert.ok(text.slice(0, spoken).trim().endsWith(shown) || !shown);
  }
});
