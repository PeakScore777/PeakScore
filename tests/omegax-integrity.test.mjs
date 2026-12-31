import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Regression tests for the faults reported on 11 Dec 2026
// (docs/OMEGAX-STUDDY-PARITY-2026-12-11.md §6): Saber 11 questions that were
// neither written on the board nor timed, the voice echoing the end of a
// sentence, and misspelled labels over illustrations.

const TRACE_SOURCE = (await readFile(new URL("../lib/ai/omegax-voice-trace.ts", import.meta.url), "utf8")).replace(/^export /gm, "");
async function load(relativePath) {
  const source = (await readFile(new URL(relativePath, import.meta.url), "utf8")).replace(/\r\n?/g, "\n")
    .replace(/^import type[^\n]*\n/gm, "").replace(/^import \{ type [^\n]*\n/gm, "").replace(/^import \{[^\n]*omegax-voice-trace";\n/m, () => TRACE_SOURCE + "\n");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
}
const read = async (path) => (await readFile(new URL(path, import.meta.url), "utf8")).replace(/\r\n?/g, "\n");

const proto = await load("../lib/ai/omegax-stream-protocol.ts");
const formal = await load("../lib/ai/omegax-formal-question.ts");
const ink = await load("../lib/ai/omegax-ink.ts");
const timerModule = await load("../lib/ai/omegax-question-timer.ts");
const voice = await load("../components/aprender/omegax-live-voice.ts");
const dedupe = await load("../lib/ai/omegax-line-dedupe.ts");
const labels = await load("../lib/ai/omegax-label-check.ts");
const illustration = await load("../lib/ai/orby-illustration.ts");
const engine = await read("../components/aprender/OmegaXStuddyClass.tsx");
const route = await read("../app/api/orby/studdy-stream/route.ts");

/** Runs NDJSON text through the real line parser and sanitizer. */
function parse(lines) {
  const actions = [];
  const parser = proto.createOmegaXLineParser((action) => actions.push(action));
  parser.push(lines.map((line) => JSON.stringify(line)).join("\n") + "\n");
  parser.end();
  return actions;
}

const DNA_QUESTION = "¿Por qué crees que una mutación en una sola letra del ADN a veces no le causa ningún daño al organismo? A. El ARN la ignora por completo. B. El código genético es redundante y varios tripletes forman el mismo aminoácido. C. La célula destruye el ADN dañado inmediatamente. D. El ADN se duplica al revés.";

// ── 1. Normal (theory) questions ─────────────────────────────────────────

test("normal question «¿Por qué crees que ocurre la mitosis?»: written as a normal question, no exam clock", () => {
  const text = "¿Por qué crees que ocurre la mitosis?";
  assert.equal(formal.parseSpokenChoices(text), null);
  assert.equal(proto.isQuestionToStudent(text), true);
  assert.equal(ink.omegaXQuestionForBoard(text), text, "written on the board");
  const [ask] = parse([{ a: "ask", text }]);
  assert.equal(ask.kind, undefined, "never formal by itself");
});

test("pedagogical choice with A/B stays a normal question (2 options ≠ Saber 11)", () => {
  const text = "¿Qué prefieres intentar? A. Un reto de lectura. B. Un ejercicio de lógica.";
  const choices = formal.parseSpokenChoices(text);
  assert.equal(choices.kind, "choice");
  assert.equal(proto.isQuestionToStudent(text), true, "ends with a period after B, still a question to the student");
  assert.match(ink.omegaXQuestionForBoard(text), /^¿Qué prefieres intentar\?\nA\. Un reto de lectura\.\nB\. Un ejercicio de lógica\.$/);
  // The engine only rebuilds FOUR-option questions into a formal one.
  assert.match(engine, /if \(!choices \|\| choices\.kind !== "formal"\) return \[action\];/);
  // Mentioning the exam never makes a question formal.
  assert.equal(parse([{ a: "ask", text: "¿Te sientes listo para el ICFES?" }])[0].kind, undefined);
});

test("a short question waits like a teacher: 25 s, a word of calm, a minute more, and no clock on screen", () => {
  assert.match(engine, /const ANSWER_WAIT_MS = 25_000;[\s\S]{0,160}const ANSWER_LAST_CALL_MS = 60_000;/);
  assert.match(engine, /armAnswerTimer\(action\.text\);/);
});

// ── 2. Formal Saber 11 questions ─────────────────────────────────────────

const COMPLETE = [
  { a: "write", id: "h1", style: "heading", text: "Pregunta tipo Saber 11", q: "q1" },
  { a: "write", id: "c1", style: "text", q: "q1", text: "Un estudiante analiza una secuencia de ADN y encuentra que el triplete GAA cambió a GAG. Sabe que ambos tripletes codifican el aminoácido ácido glutámico en la proteína que produce esa célula." },
  { a: "write", id: "s1", style: "text", q: "q1", text: "Con base en esta información, se puede afirmar que la mutación" },
  { a: "write", id: "o1", style: "list", q: "q1", text: "Opciones:\nA. cambia toda la proteína.\nB. no altera la proteína porque el código es redundante.\nC. destruye el gen.\nD. duplica el ADN." },
  { a: "ask", kind: "icfes", q: "q1", answer: "B", skill: "Uso comprensivo del conocimiento científico", why: "GAA y GAG codifican el mismo aminoácido.", text: "Tienes un minuto y quince segundos. ¿Cuál escoges?" },
];

test("a complete formal question: every part is a board note with the same q and the clock is allowed", () => {
  const actions = parse(COMPLETE);
  const notes = actions.filter((action) => action.a === "write");
  assert.ok(notes.every((note) => note.q === "q1"), "one q for context, stem and options");
  const check = proto.validateOmegaXFormalQuestion(actions.at(-1), notes);
  assert.equal(check.ok, true);
  assert.equal(check.question.answer, "B");
  assert.equal(check.question.options.D, "duplica el ADN.");
});

test("the clock: reading first (not counted), then 1:15, exactly 75 answer seconds, then the timeout", () => {
  const clocks = [];
  let timedOut = 0;
  const timer = timerModule.createOmegaXQuestionTimer({ questionId: "q1", readingMs: 8_000, answerSeconds: 75, onClock: (clock) => clocks.push(clock), onReadingDone: () => {}, onTimeout: () => { timedOut += 1; }, isPaused: () => false });
  timer.start();
  assert.equal(timer.phase, "reading");
  for (let i = 0; i < 8; i += 1) timer.tick();
  assert.equal(timer.phase, "announcing");
  assert.equal(clocks.at(-1).seconds, 75, "1:15 appears with the announcement");
  timer.tick(); timer.tick();
  assert.equal(clocks.at(-1).seconds, 75, "frozen while she announces it");
  timer.announcementDone();
  let answering = 0;
  while (timer.phase === "answering") { timer.tick(); answering += 1; }
  assert.equal(answering, 75, "exactly 75 seconds to answer");
  assert.equal(timedOut, 1);
  assert.ok(clocks.every((clock) => !clock || clock.questionId === "q1"));
  // A new question never inherits the previous clock.
  const next = timerModule.createOmegaXQuestionTimer({ questionId: "q2", readingMs: 8_000, answerSeconds: 75, onClock: () => {}, onReadingDone: () => {}, onTimeout: () => {} });
  next.start();
  assert.equal(next.seconds !== 0, true);
  assert.equal(next.phase, "reading");
});

test("a written or spoken answer stops the clock and is graded against the stored key", () => {
  const timer = timerModule.createOmegaXQuestionTimer({ questionId: "q1", readingMs: 8_000, answerSeconds: 75, onClock: () => {}, onReadingDone: () => {}, onTimeout: () => assert.fail("no timeout after an answer") });
  timer.start();
  for (let i = 0; i < 8; i += 1) timer.tick();
  timer.announcementDone();
  timer.tick();
  timer.stop();
  assert.equal(timer.phase, "completed");
  for (let i = 0; i < 100; i += 1) timer.tick();
  assert.deepEqual(proto.gradeOmegaXFormalAnswer("la B", "B"), { chosen: "B", result: "correct" }, "typed");
  assert.deepEqual(proto.gradeOmegaXFormalAnswer("creo que es la c porque destruye el gen", "B"), { chosen: "C", result: "wrong" }, "spoken");
  // Any answer (typed or by voice) clears the clock before the reply.
  assert.match(engine, /questionTimerRef\.current\?\.stop\(\);\n\s+questionTimerRef\.current = null;\n\s+setClock\(null\);/);
});

test("no answer in time: the teacher solves the whole question", () => {
  const prompt = proto.buildOmegaXTurnPrompt({ topic: "ADN", title: "ADN", event: "no-answer", transcript: "", board: "", lastQuestion: "Tienes un minuto y quince segundos.", formalResult: { id: "q1", chosen: null, answer: "B" } });
  assert.match(prompt, /resuélvela como tutora de élite/);
  assert.match(prompt, /descarta CADA una de las otras opciones/);
  assert.match(prompt, /la correcta es B/);
});

test("route B: a formal question over 220 characters does not vanish from the board", () => {
  assert.ok(DNA_QUESTION.length > 220, "the recorded question is ~300 characters");
  assert.ok(ink.omegaXQuestionForBoard(DNA_QUESTION).startsWith("¿Por qué crees"), "a long question is written, never swallowed");
  const gaitan = "¿" + "a".repeat(5) + " " + "Por qué crees que la muerte de un solo hombre ".repeat(4) + "cambió todo?";
  assert.ok(gaitan.length > 190 && ink.omegaXQuestionForBoard(gaitan).length > 150);
  const choices = formal.parseSpokenChoices(DNA_QUESTION);
  assert.equal(choices.kind, "formal");
  const rebuilt = formal.recoverSpokenQuestion({ a: "ask", text: DNA_QUESTION, answer: "B" }, choices, "qx");
  const notes = rebuilt.filter((action) => action.a === "write");
  assert.equal(notes.length, 2, "stem + options as real notes");
  assert.ok(notes.every((note) => note.q === "qx"));
  assert.match(notes[1].text, /^Opciones:\nA\. El ARN la ignora por completo\.\nB\. El código genético es redundante/);
  assert.match(notes[1].text, /\nD\. El ADN se duplica al revés\.$/);
  const ask = rebuilt.at(-1);
  assert.equal(ask.kind, "icfes");
  assert.equal(ask.answer, "B");
  const check = proto.validateOmegaXFormalQuestion(ask, notes, { allowStemOnly: true });
  assert.equal(check.ok, true, "a self-contained stem stands without a separate context");
});

test("route A: a formal question spoken as a 'say' ending with a period after D is caught", () => {
  const [say] = parse([{ a: "say", text: DNA_QUESTION }]);
  assert.equal(say.a, "say");
  assert.ok(!say.text.endsWith("?"), "ends with «…al revés.»");
  assert.equal(proto.isQuestionToStudent(say.text), true, "the say→ask detector no longer needs a final «?»");
  const rebuilt = formal.recoverSpokenQuestion(say, formal.parseSpokenChoices(say.text), "qy");
  assert.equal(rebuilt[0].a, "say", "she still reads it aloud while it is written");
  assert.equal(rebuilt.at(-1).a, "ask");
  assert.equal(rebuilt.at(-1).kind, "icfes");
  assert.equal(rebuilt.at(-1).answer, undefined, "the key is never invented from a say");
  assert.match(engine, /const route: FormalRoute = action\.a === "say" \? "A:spoken-as-say"/);
  assert.match(engine, /startAnswerKey\(q, \{ context:/, "the key is requested at once");
});

test("route C: a formal ask without q or without key never fakes a clock and never degrades in silence", () => {
  const [noId] = parse([{ a: "ask", kind: "icfes", answer: "B", text: "Tienes un minuto y quince segundos." }]);
  assert.equal(noId.kind, "icfes", "kept formal (it used to become a normal 10-second question)");
  assert.equal(formal.resolveFormalQuestionId(noId, ["q0", "q1"]), "q1", "tied to the question on the board");
  const notes = parse(COMPLETE).filter((action) => action.a === "write");
  const noKey = proto.validateOmegaXFormalQuestion({ a: "ask", kind: "icfes", q: "q1", text: "x" }, notes);
  assert.equal(noKey.ok, false);
  assert.deepEqual(noKey.missing, ["answer"]);
  assert.equal(noKey.partial.stem, "Con base en esta información, se puede afirmar que la mutación", "what IS on the board is handed back to ask for the key");
  // The controlled key request: one line, a letter A–D, nothing invented.
  assert.equal(formal.readAnswerKey(parse([{ a: "key", answer: "B", why: "redundancia" }])).answer, "B");
  assert.equal(formal.readAnswerKey(parse([{ a: "key", answer: "X" }])), null, "no valid letter → no key → no clock");
  assert.match(route, /const keyRequest = body\?\.event === "answer-key";/);
  assert.match(route, /temperature: keyRequest \? 0 : 0\.75/);
  assert.match(engine, /if \(key\) check = \{ ok: true, question: \{ \.\.\.partial, answer: key\.answer/);
  assert.doesNotMatch(engine, /Esta vez no hay reloj/, "without a key it is not asked at all: it is held back and written again");
  assert.match(engine, /if \(!check\.ok\) \{ holdQuestion\(q, \[\], action, check\.missing\); break; \}/);
  assert.match(engine, /Incomplete question held back; it never reached the board\./);
});

test("the notes a question is validated against are the ones really shown, not the ones parsed", () => {
  // Registered at board time (after the dedupe), never in the parser.
  assert.match(engine, /if \(action\.q\) \{\n\s+const notes = questionNotesRef\.current\.get\(action\.q\) \?\? \[\];\n\s+questionNotesRef\.current\.set\(action\.q, \[\.\.\.notes, \{ text: ink\.text, style: action\.style, q: action\.q \}\]\);/);
  const parserPart = engine.slice(engine.indexOf("const handleLine = (action: OmegaXAction) => {"), engine.indexOf("const reader = response.body.getReader();"));
  assert.doesNotMatch(parserPart, /questionNotesRef\.current\.set/);
  // The announcement of a second question is never dropped as a "repeated line".
  assert.match(engine, /if \(!\(action\.a === "ask" && \(action\.kind === "icfes" \|\| again\)\) && isRepeatedLine\(/);
});

// ── 3. Voice ─────────────────────────────────────────────────────────────

const SENTENCE = "Esa noche toda la gente del barrio miraba la luna";

test("echo inside the SAME transcript event as the end of the sentence is detected", () => {
  const extra = voice.extraAfterSentence(SENTENCE, "Esa noche toda la gente del barrio miraba la luna. Luna.");
  assert.equal(extra, "luna");
  assert.equal(voice.echoesSentence(SENTENCE, extra), true);
});

test("echo arriving in later incremental transcripts is detected only once the sentence is complete", () => {
  let heard = "";
  const seen = [];
  for (const chunk of ["Esa noche toda la", " gente del barrio", " miraba la luna.", " Luna."]) {
    heard += chunk;
    seen.push(voice.extraAfterSentence(SENTENCE, heard));
  }
  assert.deepEqual(seen, ["", "", "", "luna"]);
});

test("legitimate repetitions are kept: inside the sentence, and in a new sentence", () => {
  assert.equal(voice.extraAfterSentence("La luna, la luna llena alumbra el patio", "La luna, la luna llena alumbra el patio."), "", "a word repeated inside the sentence");
  // A new line is checked against ITS own sentence: «luna» again is not an echo.
  assert.equal(voice.extraAfterSentence("Al otro día la luna seguía ahí", "Al otro día la luna seguía ahí."), "");
  assert.equal(voice.echoesSentence(SENTENCE, "y entonces llegó el tranvía"), false, "new words are not an echo");
});

/** 24 kHz 16-bit PCM: speech-like noise and silences. */
function pcm(segments) {
  const rate = 24_000;
  const total = segments.reduce((sum, [, seconds]) => sum + Math.round(seconds * rate), 0);
  const bytes = new Uint8Array(total * 2);
  const view = new DataView(bytes.buffer);
  let at = 0;
  let seed = 7;
  const marks = [];
  for (const [kind, seconds] of segments) {
    marks.push([kind, at * 2]);
    for (let i = 0; i < Math.round(seconds * rate); i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      view.setInt16((at + i) * 2, kind === "voice" ? ((seed % 8000) - 4000) : 0, true);
    }
    at += Math.round(seconds * rate);
  }
  return { bytes, marks };
}

test("the final audio does not contain the echo, and a comma pause inside the sentence is never cut", () => {
  // 10 words: "…del barrio, [comma pause] miraba la luna. [pause] Luna."
  const { bytes, marks } = pcm([["voice", 2.0], ["silence", 0.3], ["voice", 1.4], ["silence", 0.4], ["voice", 0.45]]);
  const line = new voice.OmegaXLiveLine(SENTENCE);
  line.push(bytes);
  line.echo = true;
  line.echoWords = 1;
  const cut = line.echoCutPoint(10);
  const echoStart = marks[4][1];
  const commaEnd = marks[2][1];
  assert.ok(cut !== null, "the echo is cut as soon as its audio arrives");
  assert.ok(cut > commaEnd && cut <= echoStart, "cut in the pause before «Luna», after the whole sentence");
  line.cut(cut);
  assert.equal(line.limitBytes, cut, "the player stops there: everything after is dropped");
  // Before the echo's audio arrives there is nothing to cut yet.
  const early = new voice.OmegaXLiveLine(SENTENCE);
  early.push(pcm([["voice", 2.0], ["silence", 0.3], ["voice", 1.4]]).bytes);
  early.echo = true;
  early.echoWords = 1;
  assert.equal(early.echoCutPoint(10), null, "the comma pause is not mistaken for the echo");
  // Without an echo nothing is ever cut.
  const clean = new voice.OmegaXLiveLine(SENTENCE);
  clean.push(bytes);
  assert.equal(clean.echoCutPoint(10), null);
});

test("the student's voice is never suppressed for resembling the teacher", () => {
  const teacher = [DNA_QUESTION];
  const normalize = (value) => value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]/g, " ").replace(/\s+/g, " ").trim();
  assert.equal(dedupe.isTeacherEchoHeard("la B, el código genético es redundante", teacher, true, normalize), false, "an answer naming an option");
  assert.equal(dedupe.isTeacherEchoHeard("el código genético es redundante y varios tripletes forman el mismo aminoácido", teacher, false, normalize), false, "she is quiet: it is the student");
  assert.equal(dedupe.isTeacherEchoHeard("el código genético es redundante y varios tripletes forman el mismo aminoácido", teacher, true, normalize), true, "her own voice from the speakers while she talks");
});

// ── 4. Illustration labels ──────────────────────────────────────────────

test("misspelled or invented labels never reach the board; correct terms keep exact spelling", () => {
  assert.equal(labels.checkOmegaXLabel("Preteína deformmunda"), null);
  assert.equal(labels.checkOmegaXLabel("PDD"), null);
  assert.equal(labels.checkOmegaXLabel("IX"), null);
  assert.equal(labels.checkOmegaXLabel("Proteína deformada"), "Proteína deformada");
  assert.equal(labels.checkOmegaXLabel("Proteína normal"), "Proteína normal");
  assert.equal(labels.checkOmegaXLabel("Proteina normal"), "Proteína normal", "only missing accents of a known word are restored");
  assert.equal(labels.checkOmegaXLabel("Retículo endoplasmático"), "Retículo endoplasmático");
  assert.equal(labels.checkOmegaXLabel("ADN"), "ADN");
  assert.equal(labels.checkOmegaXLabel("Preteína"), null, "never swapped for a similar word");
  // A term of THIS class (said or written by the teacher) is valid too.
  const words = labels.classVocabulary(["Las chaperonas ayudan a plegar la proteína."]);
  assert.equal(labels.checkOmegaXLabel("Chaperonas", words), "Chaperonas");
  const { kept, dropped } = labels.checkOmegaXLabels([{ id: "a", text: "Proteína normal" }, { id: "b", text: "Preteína deformmunda" }], words);
  assert.deepEqual(kept.map((label) => label.text), ["Proteína normal"]);
  assert.deepEqual(dropped, ["Preteína deformmunda"]);
  // Both sources are checked: the class model's anchors and the route's labels.
  assert.match(engine, /const anchors = checkLabels\(action\.labels\?\.map\(\(label\) => \(\{ \.\.\.label \}\)\) \?\? \[\], "class", action\.caption\);/);
  assert.match(engine, /const checked = checkLabels\(labels, "route", request\.caption\);/);
});

test("text is never delegated to the diffusion model, and the positive prompt never invites lettering", () => {
  const prompt = illustration.buildOrbyIllustrationPrompt({ mode: "specimen", scene: "Two proteins side by side: one folded normally, one misfolded and tangled.", elements: [{ description: "misfolded tangled protein", region: "right", label: "Proteína deformada" }] }, "omegax-class");
  assert.doesNotMatch(prompt, /Proteína|deformada/, "Spanish label text stays out of the pixels");
  const positive = prompt.slice(0, prompt.indexOf(illustration.OMEGAX_CLASS_NO_TEXT));
  assert.doesNotMatch(positive, /\blabel/i, "«space for labels» made the model paint pseudo-labels");
  assert.match(prompt, /no text, no letters, no numbers/);
});
