import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Studdy parity measured on the reference recordings of 7–10 Dec 2026
// (docs/OMEGAX-STUDDY-PARITY-2026-12-11.md): pen marks inside a note, the
// question written on the board, a horizontal canvas and a visual per subtopic.

async function load(relativePath) {
  const source = (await readFile(new URL(relativePath, import.meta.url), "utf8")).replace(/\r\n?/g, "\n").replace(/^import type[^\n]*\n/gm, "").replace(/^import \{ type [^\n]*\n/gm, "");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
}
const read = async (path) => (await readFile(new URL(path, import.meta.url), "utf8")).replace(/\r\n?/g, "\n");

const ink = await load("../lib/ai/omegax-ink.ts");
const proto = await load("../lib/ai/omegax-stream-protocol.ts");
const engine = await read("../components/aprender/OmegaXStuddyClass.tsx");
const css = await read("../app/globals.css");
const layout = await read("../app/layout.tsx");

test("colored ink: [rojo:…] and [azul:…] become plain text with colored ranges", () => {
  const parsed = ink.parseOmegaXInk("[rojo:Liberales] (Gaitán) vs. [azul:Conservadores] (El Gobierno)");
  assert.equal(parsed.text, "Liberales (Gaitán) vs. Conservadores (El Gobierno)");
  assert.deepEqual(parsed.inks, [{ start: 0, end: 9, color: "red" }, { start: 23, end: 36, color: "blue" }]);
  assert.equal(parsed.text.slice(parsed.inks[1].start, parsed.inks[1].end), "Conservadores");
  // Ordinary brackets stay; a tag that is not a colour of ink is never shown as a token
  // (root cause of "[key:ciclo celular]" on the board): its words are kept.
  assert.equal(ink.parseOmegaXInk("Ver [1] y [gris:nada]").text, "Ver [1] y nada");
  assert.equal(ink.stripOmegaXInk("[verde:Mitosis]: 2 células"), "Mitosis: 2 células");
  // Never more than six colored ranges in a note.
  assert.equal(ink.parseOmegaXInk(Array.from({ length: 9 }, (_, i) => `[rojo:p${i}]`).join(" ")).inks.length, 6);
});

test("bold labels: 'Dato clave:' and '1. Descarte:' — never times or long sentences", () => {
  const text = "Dato clave: es una prueba de selección múltiple\n1. Descarte: elimina las opciones bobas\nLlegó a las 10:30 de la mañana\nEsta es una oración demasiado larga para ser etiqueta: no";
  const ranges = ink.omegaXLabelRanges(text);
  assert.deepEqual(ranges.map(([start, end]) => text.slice(start, end)), ["Dato clave:", "Descarte:"]);
});

test("the question to the student is written as Studdy writes it", () => {
  assert.equal(ink.omegaXQuestionForBoard("Oye, ¿qué crees que pasa en una ciudad cuando matan al líder?"), "¿Qué crees que pasa en una ciudad cuando matan al líder?");
  assert.equal(
    ink.omegaXQuestionForBoard("¡Eso! ¿Qué prefieres intentar primero para ver cómo es una pregunta real? A. Un reto de lectura. B. Un acertijo de lógica matemática."),
    "¿Qué prefieres intentar primero para ver cómo es una pregunta real?\nA. Un reto de lectura.\nB. Un acertijo de lógica matemática.",
  );
  assert.equal(ink.omegaXQuestionForBoard("Sigamos con lo que viene."), "", "not a question");
  assert.equal(ink.omegaXQuestionForBoard("¿Y?"), "", "too short to be worth writing");
  // The engine writes it while asking, once, only for a non-formal question.
  assert.match(engine, /const boardQuestion = action\.kind === "icfes" \? "" : omegaXQuestionForBoard\(action\.text\);/);
  assert.match(engine, /addElement\(\{ id: "ask" \+ Date\.now\(\)\.toString\(36\), kind: "write", style: "question", text: boardQuestion \}\);/);
});

test("protocol: underline, strike and box are validated; bad targets are dropped", () => {
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "underline", target: "k1", words: "tres disparos", color: "red" }), { a: "underline", target: "k1", words: "tres disparos", color: "red" });
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "underline", target: "k1", color: "pink" }), { a: "underline", target: "k1" }, "unknown pen color falls back to the board default");
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "strike", target: "op1", words: "B. Se originó el 9 de abril" }), { a: "strike", target: "op1", words: "B. Se originó el 9 de abril" });
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "box", target: "l1", color: "green" }), { a: "box", target: "l1", color: "green" });
  assert.equal(proto.sanitizeOmegaXAction({ a: "strike", target: "../x" }), null);
  assert.equal(proto.sanitizeOmegaXAction({ a: "write", id: "q1", style: "question", text: "¿Qué crees?" }).style, "question");
});

test("prompt: columns per subtopic, short labelled notes, a visual per column, strike to discard", () => {
  const prompt = proto.OMEGAX_STREAM_SYSTEM_PROMPT;
  assert.match(prompt, /CADA SUBTEMA ES UNA COLUMNA/);
  assert.match(prompt, /ETIQUETA EN NEGRITA/);
  assert.match(prompt, /TINTA DE COLOR DENTRO DE UNA NOTA/);
  assert.match(prompt, /LA PREGUNTA SE ESCRIBE SOLA EN LA PIZARRA/);
  assert.match(prompt, /casi cada columna \(subtema\) que se pueda VER lleva su ilustración/);
  assert.match(prompt, /tacha las opciones imposibles \(acción "strike"/);
  // The rules that protect studyable theory are still there.
  assert.match(prompt, /TEORÍA PARA ESTUDIAR, NO PUNTOS SUELTOS/);
  assert.doesNotMatch(prompt, /NO en cada bloque/);
});

test("engine: every pen mark renders; earlier marks never replay when a new one arrives", () => {
  for (const action of ["underline", "strike", "box"]) assert.match(engine, new RegExp(`case "${action}"`));
  assert.match(engine, /function drawnAt\(at: number \| undefined\): CSSProperties \| undefined/);
  assert.match(engine, /const ink = parseOmegaXInk\(action\.text\);/);
  assert.match(engine, /labels: LABEL_STYLES\.has\(element\.style \?\? "text"\)/);
  for (const rule of [".omx-underline {", ".omx-strike {", ".omx-item.omx-boxed {", ".omx-ink-red {", ".omx-label {"]) assert.ok(css.includes(rule), rule);
  // Reduced motion shows the marks finished.
  assert.match(css, /\.omx-underline \{ animation: none; background-size: 100% 3px; \}/);
});

test("horizontal canvas of pages: columns grow to the right and the camera moves by PAGE", () => {
  assert.match(engine, /className="omx-board relative min-h-0 flex-1 overflow-x-auto overflow-y-hidden"/);
  assert.match(engine, /width: canvasWidth, transform/);
  assert.match(engine, /pendingFollowRef\.current = stack;/, "every new stack is followed, not only a new page");
  assert.match(engine, /if \(left >= viewLeft - 1 && right \+ margin <= viewLeft \+ viewWidth\) return null;/, "it only moves when the stack is not fully in view");
  assert.match(engine, /pageStart = stack\.page \* camera\.zones \* pitch/, "and then to the start of the page, never to a mid-page column");
  assert.match(engine, /board\.scrollLeft \+= event\.deltaY/, "the mouse wheel moves the canvas sideways");
});

test("Studdy's cadence and hand: a visual per drawable subtopic; Caveat on the board", () => {
  assert.match(engine, /blocksWithoutImageRef\.current >= 1\) : blocksWithoutImageRef\.current >= 2;/);
  assert.match(layout, /const boardHandFont = Caveat\(/);
  assert.match(css, /\.omx-board \{ font-family: var\(--font-omx-hand\)/);
});

// ── Correction of 11 Dec (student recording 20261212-0041) ─────────────────

test("the voice never echoes the end of a sentence ('…luna. ¡Luna!')", async () => {
  const voice = await load("../components/aprender/omegax-live-voice.ts").catch(() => null);
  const source = await read("../components/aprender/omegax-live-voice.ts");
  assert.match(source, /export function echoesSentence\(sentence: string, extra: string\): boolean/);
  assert.match(source, /if \(line\.echo\) \{\n\s+const echoAt = line\.lastPauseAfter\(expectedBytes\(line\) \* 0\.6\);/);
  if (voice?.echoesSentence) {
    assert.equal(voice.echoesSentence("Esa noche la gente miraba la luna", "luna"), true, "a key word said again");
    assert.equal(voice.echoesSentence("Esa noche la gente miraba la luna", "miraba la luna"), true);
    assert.equal(voice.echoesSentence("Esa noche la gente miraba la luna", ""), false);
    assert.equal(voice.echoesSentence("Esa noche la gente miraba la luna", "y entonces llegó el tranvía"), false, "new words are not an echo");
  }
});

test("the teacher: genius-level clarity, Colombian humor that teaches, participation, no repetition, drawings explained like an exhibition", () => {
  const prompt = proto.OMEGAX_STREAM_SYSTEM_PROMPT;
  assert.match(prompt, /UNA PROFE DE VERDAD, NO UN ROBOT/);
  assert.match(prompt, /HUMOR COLOMBIANO QUE ENSEÑA/);
  assert.match(prompt, /HAZLO PARTICIPAR/);
  assert.match(prompt, /CERO REPETICIONES \(regla dura\)/);
  assert.match(prompt, /TUS DIBUJOS SE EXPLICAN COMO EN UNA EXPOSICIÓN DE ARTE CIENTÍFICO/);
});

test("the camera follows every note and the board uses its width: no button, no lock, single-column drawings", () => {
  assert.doesNotMatch(engine, /Nuevo contenido|setNewContentBelow|12_000\) \{/);
  assert.doesNotMatch(css, /\.omx-new-content \{/);
  // Drawings stay in one column; only a single mitosis stage on a 3+ zone screen takes two.
  assert.match(engine, /preferWide: scienceWide, closed: true/);
  assert.ok(engine.includes('const scienceWide = element.kind === "science" && (element.science?.request.kind === "mitosis" || element.science?.request.kind === "cell") && geometry.zones >= 3;'));
});
