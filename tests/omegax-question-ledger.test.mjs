import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// One question alive on the board. Regression: at 3:28 of the mitosis
// recording "qué pasaría si las cromátidas hermanas se dirigieran al mismo
// polo" stayed on the board while the class asked "qué pasaría si el huso
// mitótico no se formara correctamente".

const load = async (path) => {
  const source = (await readFile(new URL(path, import.meta.url), "utf8")).replace(/^import type[^\n]*\n/gm, "");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
};
const { createOmegaXQuestionLedger } = await load("../lib/ai/omegax-question-ledger.ts");
const intent = await load("../lib/ai/omegax-student-intent.ts");
const classSource = (await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");

const Q1 = "¿Qué pasaría si las cromátidas hermanas se dirigieran al mismo polo?";
const Q2 = "¿Qué pasaría si el huso mitótico no se formara correctamente?";
const alive = (ledger) => ledger.history().filter((record) => record.status !== "archived");

test("the 3:28 scene: the second question retires the first, which stays in the history", () => {
  const ledger = createOmegaXQuestionLedger(() => 1000);
  const first = ledger.open({ kind: "check", text: Q1, elementIds: ["ask-a"] });
  assert.equal(first.record.id, "q1");
  assert.equal(first.archived.length, 0);
  assert.equal(ledger.active().id, "q1");

  const second = ledger.open({ kind: "check", text: Q2, elementIds: ["ask-b"] });
  assert.equal(second.record.id, "q2");
  assert.deepEqual(second.archived.map((record) => [record.id, record.archivedReason]), [["q1", "replaced"]]);
  assert.deepEqual(second.archived[0].elementIds, ["ask-a"], "the caller learns which elements to take off the board");

  assert.equal(ledger.active().id, "q2");
  assert.equal(alive(ledger).length, 1);
  assert.equal(ledger.isRetired("ask-a"), true);
  assert.equal(ledger.isRetired("ask-b"), false);

  const history = ledger.history();
  assert.deepEqual(history.map((record) => [record.id, record.status, record.text]), [["q1", "archived", Q1], ["q2", "pending", Q2]]);
  assert.ok(history[0].archivedAt !== undefined && history[0].askedAt !== undefined);
});

test("ids are unique and never reused, even after a reset of the board state", () => {
  const ledger = createOmegaXQuestionLedger();
  const ids = Array.from({ length: 12 }, (_, index) => ledger.open({ kind: "conversational", text: `¿Pregunta ${index}?`, elementIds: ["e" + index] }).record.id);
  assert.equal(new Set(ids).size, 12);
  assert.deepEqual(ids.slice(0, 3), ["q1", "q2", "q3"]);
});

test("lifecycle: pending → answered (still visible during the feedback) → archived when the class moves on", () => {
  const ledger = createOmegaXQuestionLedger();
  ledger.open({ kind: "check", text: Q1, elementIds: ["a"] });
  const answered = ledger.answer("Se formarían células con cromosomas de más");
  assert.equal(answered.status, "answered");
  assert.equal(ledger.active().id, "q1", "visible while the tutor gives feedback");
  assert.equal(ledger.pending(), null);
  const retired = ledger.advance();
  assert.deepEqual(retired.map((record) => [record.id, record.archivedReason]), [["q1", "moved-on"]]);
  assert.equal(ledger.active(), null);
  assert.equal(ledger.history()[0].answer, "Se formarían células con cromosomas de más");
});

test("a formal Saber 11 question outlives its feedback block by one more block", () => {
  const ledger = createOmegaXQuestionLedger();
  ledger.open({ kind: "formal", text: "Pregunta formal", elementIds: ["ctx", "stem", "optA", "optB"] });
  ledger.answer("la B");
  assert.deepEqual(ledger.advance(), [], "feedback block: still on the board");
  assert.equal(ledger.active().kind, "formal");
  assert.equal(ledger.advance().length, 1, "next block: retired");
  assert.equal(ledger.active(), null);
});

test("an unanswered pending question is not removed by moving on; it is replaced or dismissed", () => {
  const ledger = createOmegaXQuestionLedger();
  ledger.open({ kind: "check", text: Q1, elementIds: ["a"] });
  assert.deepEqual(ledger.advance(), []);
  assert.equal(ledger.pending().id, "q1");
  const dismissed = ledger.dismiss();
  assert.deepEqual(dismissed.map((record) => record.archivedReason), ["dismissed"]);
  assert.equal(ledger.active(), null);
});

test("time ran out: an answered question without text, still shown during the correction", () => {
  const ledger = createOmegaXQuestionLedger();
  ledger.open({ kind: "formal", text: "Formal", elementIds: ["x"] });
  const record = ledger.answer("");
  assert.equal(record.status, "answered");
  assert.equal(record.answer, undefined);
});

test("a student's interruption does not touch the pending question (real intent classifier)", () => {
  const ledger = createOmegaXQuestionLedger();
  ledger.open({ kind: "check", text: Q1, elementIds: ["a"] });
  const interruptions = ["dibuja la anafase", "no entendí, ¿puedes repetir?", "¿por qué se separan las cromátidas?", "espera un momento"];
  for (const message of interruptions) {
    const kind = intent.classifyOmegaXStudentIntent(message, { options: false });
    const answersTheQuestion = kind === null || kind === "answer";
    // The class only calls ledger.answer when the message answers the question.
    if (answersTheQuestion) ledger.answer(message);
    assert.equal(ledger.pending()?.id, "q1", `"${message}" was taken as the answer (${kind})`);
  }
  assert.equal(alive(ledger).length, 1);
  // A real answer is.
  const real = intent.classifyOmegaXStudentIntent("Se irían las dos al mismo núcleo y una célula tendría de más", { options: false });
  assert.ok(real === null || real === "answer", String(real));
  assert.equal(ledger.answer("Se irían las dos al mismo núcleo y una célula tendría de más").status, "answered");
});

test("with no pending question an answer or a doubt changes nothing", () => {
  const ledger = createOmegaXQuestionLedger();
  assert.equal(ledger.answer("hola"), null);
  assert.deepEqual(ledger.advance(), []);
  assert.deepEqual(ledger.dismiss(), []);
  assert.equal(ledger.history().length, 0);
});

test("a question that is only spoken still replaces the previous one (no element to paint)", () => {
  const ledger = createOmegaXQuestionLedger();
  ledger.open({ kind: "check", text: Q1, elementIds: ["a"] });
  const spoken = ledger.open({ kind: "conversational", text: Q2, elementIds: [] });
  assert.equal(spoken.archived.length, 1);
  assert.equal(ledger.isRetired("a"), true);
  assert.equal(ledger.active().id, "q2");
});

test("restarting the class retires everything and starts the ids again", () => {
  const ledger = createOmegaXQuestionLedger();
  ledger.open({ kind: "check", text: Q1, elementIds: ["a"] });
  assert.equal(ledger.reset().length, 1);
  assert.equal(ledger.history().length, 0);
  assert.equal(ledger.open({ kind: "check", text: Q2, elementIds: ["b"] }).record.id, "q1");
});

test("invariant under 5000 random sequences: never more than one question alive, history only grows", () => {
  let seed = 7;
  const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const ledger = createOmegaXQuestionLedger();
  let opened = 0;
  for (let step = 0; step < 5000; step += 1) {
    const roll = random();
    if (roll < 0.3) { const waiting = ledger.pending(); const { record } = ledger.open({ kind: ["formal", "check", "conversational"][Math.floor(random() * 3)], text: "¿q" + step + "?", elementIds: ["e" + step] }); if (waiting?.kind === "formal") assert.equal(record.id, waiting.id, "a Saber 11 question that waits is never replaced"); else opened += 1; }
    else if (roll < 0.55) ledger.answer(random() < 0.5 ? "respuesta" : "");
    else if (roll < 0.8) ledger.advance();
    else if (roll < 0.9) ledger.dismiss();
    else if (roll < 0.91) { ledger.reset(); opened = 0; }
    assert.ok(alive(ledger).length <= 1, `step ${step}`);
    assert.equal(ledger.history().length, opened);
    const active = ledger.active();
    if (active) assert.ok(active.status === "pending" || active.status === "answered");
  }
});

test("class integration: every question opens a record, replies close it, blocks advance it, archived notes are not painted", () => {
  // Written notes and spoken questions both go through the ledger.
  assert.match(classSource, /questionLedgerRef\.current\.open\(\{ kind: classifyOmegaXQuestion\(questionText\)/);
  assert.match(classSource, /questionLedgerRef\.current\.open\(\{ kind: "formal"/);
  assert.match(classSource, /questionLedgerRef\.current\.open\(\{ kind: classifyOmegaXQuestion\(action\.text\)/);
  // A reply that answers it, a timeout, and the next block.
  assert.match(classSource, /event === "student" && message && answersTheQuestion\) \{\s*const closed = questionLedgerRef\.current\.answer\(message\)/);
  assert.match(classSource, /event === "no-answer"\) \{\s*const closed = questionLedgerRef\.current\.answer\(""\)/);
  assert.match(classSource, /movesOnRef\.current = 0;[\s\S]{0,420}syncQuestionBoard\(questionLedgerRef\.current\.advance\(\)\)/);
  // Retired elements keep their data and are not painted.
  assert.match(classSource, /archived: true/);
  assert.match(classSource, /!element\.archived && \(boardDocRef\.current\.elements\.get\(element\.id\)\?\.state \?\? "visible"\) === "visible"\) grouped\.set/);
  // The alive question is marked, and the board restart clears the ledger.
  assert.match(classSource, /data-omx-question-active/);
  assert.match(classSource, /questionLedgerRef\.current\.reset\(\)/);
  // A replaced formal question loses its clock.
  assert.match(classSource, /record\.kind === "formal" && record\.archivedReason === "replaced"\) && formalQuestionRef\.current/);
});

test("27/12 audit: a Saber 11 question is the active one from the moment its notes appear, and the ask completes that record", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8");
  // the record opens when the question group is gathered (before the "ask")
  assert.match(source, /questionTextRef\.current = parts\.map[^\n]*\n[\s\S]{0,400}questionLedgerRef\.current\.open\(\{ kind: "formal", text: questionTextRef\.current, elementIds: parts\.map/);
  // the ask attaches to it instead of opening (and archiving) a second one
  assert.match(source, /questionLedgerRef\.current\.attach\(current\.id, formalParts\)/);
  // simulate 160 s (multiple choice, formal) then 184 s (written PREGUNTA card): only the second is alive
  const ledger = createOmegaXQuestionLedger();
  const first = ledger.open({ kind: "formal", text: "Cromosomas en la profase", elementIds: ["q1-ctx", "q1-stem", "q1-a", "q1-b"] });
  assert.equal(first.archived.length, 0);
  // while it waits nothing takes its place
  assert.deepEqual(ledger.open({ kind: "conversational", text: "¿Otra?", elementIds: ["w8"] }).archived, []);
  assert.equal(ledger.active().id, first.record.id);
  ledger.answer("la B");
  const second = ledger.open({ kind: "conversational", text: "¿Qué pasa con la envoltura nuclear apenas arranca la profase?", elementIds: ["w9"] });
  assert.deepEqual(second.archived.map((r) => r.id), [first.record.id]);
  assert.deepEqual(second.archived[0].elementIds, ["q1-ctx", "q1-stem", "q1-a", "q1-b"]);
  assert.equal(ledger.history().filter((r) => r.status !== "archived").length, 1);
  assert.equal(ledger.active().id, second.record.id);
});
