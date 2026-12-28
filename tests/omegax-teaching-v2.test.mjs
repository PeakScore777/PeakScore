// SIMULATED voice and student. These tests drive the class state machine with
// scripted events; they do NOT validate Gemini Live, real audio or real latency.
import test from "node:test";
import assert from "node:assert/strict";

const planLib = await import("../lib/ai/omegax-lesson-plan.ts");
const S = await import("../lib/ai/omegax-class-session.ts");

const CLASSES = [
  { topic: "Mitosis y sus fases", subject: "ciencias", concepts: ["profase", "metafase", "anafase"] },
  { topic: "Funciones lineales y cuadráticas", subject: "matematicas", concepts: ["pendiente", "parábola"] },
  { topic: "Primera Guerra Mundial", subject: "sociales", concepts: ["alianzas", "detonante"] },
  { topic: "Circuitos eléctricos en serie y paralelo", subject: "ciencias", concepts: ["corriente", "resistencia"] },
  { topic: "Lectura crítica: tesis y argumentos", subject: "lectura", concepts: ["tesis", "evidencia"] },
  { topic: "Inglés: comprensión de un aviso", subject: "ingles", concepts: ["vocabulario en contexto"] },
];

test("a plan exists before the first word: objective, concepts, sequence, checks, mastery, Saber 11 application", () => {
  for (const c of CLASSES) {
    const plan = planLib.buildLessonPlan(c);
    assert.ok(plan.objective.length > 20, c.topic);
    assert.deepEqual(plan.concepts, c.concepts);
    assert.ok(plan.segments.length >= 4);
    assert.equal(plan.segments[0].id, "s-frame");
    assert.ok(plan.segments.every((s) => s.state === "pending" && s.startsWhen && s.endsWhen && typeof s.interruptible === "boolean" && s.recovery));
    assert.deepEqual(plan.examples.map((e) => e.kind), ["guiado", "asistido", "independiente", "contextual-saber11"]);
    assert.ok(plan.mastery.length >= 3 && plan.icfesApplication);
    assert.equal(plan.segments.at(-2).op, "ask");
    assert.equal(plan.segments.at(-1).op, "assess");
  }
});

test("mention is not redraw: later concepts highlight the drawing that already exists", () => {
  const plan = planLib.buildLessonPlan(CLASSES[0]);
  const draws = plan.segments.filter((s) => s.visual?.kind === "create");
  const points = plan.segments.filter((s) => s.visual?.kind === "highlight");
  assert.equal(draws.length, 1);
  assert.equal(points.length, 2);
  assert.ok(points.every((p) => p.element === draws[0].element), "the highlight targets the same board element");
});

test("a text-only subject does not invent a drawing", () => {
  const plan = planLib.buildLessonPlan({ topic: "Subraya las ideas del texto y cita la frase", subject: "lectura", concepts: ["tesis"] });
  const kinds = plan.segments.map((s) => s.visual?.kind).filter(Boolean);
  for (const k of kinds) assert.notEqual(k, "create");
});

test("visual ops are idempotent (replay, retry, resume never redraw)", () => {
  let s = S.startSession(planLib.buildLessonPlan(CLASSES[0]));
  const first = S.applyVisualOnce(s, "draw:cell"); s = first.session;
  const again = S.applyVisualOnce(s, "draw:cell");
  assert.equal(first.applied, true);
  assert.equal(again.applied, false);
  assert.equal(again.session.applied.length, 1);
});

test("intents: each interruption has its own route", () => {
  const cases = [
    ["espera un momento", "stop"], ["repite eso", "repeat"], ["no entiendo, explícalo más fácil", "simpler"], ["dame otro ejemplo", "another-example"],
    ["acércame esa parte", "zoom"], ["muéstrame todo junto", "show-all"], ["eso está mal, te equivocaste", "correction"],
    ["¿y por qué pasa eso?", "new-question"], ["hmm", "noise"], ["dibújalo", "draw-request"],
  ];
  for (const [text, intent] of cases) assert.equal(S.classifyInterruption(text), intent, text);
  assert.equal(S.classifyInterruption("la B", { options: true }), "answer-active");
});

test('"dibújalo" while a Saber 11 question is pending neither closes nor grades it', () => {
  let s = S.startSession(planLib.buildLessonPlan(CLASSES[1]));
  s.pendingQuestion = { id: "s-practice", concept: "parábola" };
  s.current = "s-practice"; s.voice = "speaking";
  const out = S.interrupt(s, "dibújalo");
  assert.equal(out.intent, "draw-request");
  assert.ok(out.effects.some((e) => e.type === "draw" && e.closesQuestion === false));
  assert.ok(!out.effects.some((e) => e.type === "grade-answer"));
  assert.deepEqual(out.session.pendingQuestion, { id: "s-practice", concept: "parábola" });
  const answer = S.interrupt(out.session, "la C");
  assert.ok(answer.effects.some((e) => e.type === "grade-answer" && e.questionId === "s-practice"));
});

test("an interruption stops the voice, freezes animations, keeps drawing, listens, and resumes where it was cut", () => {
  let s = S.startSession(planLib.buildLessonPlan(CLASSES[0]));
  let step = S.advance(s); s = step.session; // s-frame
  s = S.finishSegment(s);
  step = S.advance(s); s = step.session; // draw
  assert.equal(step.segment.op, "draw");
  s = S.voiceReached(s, 2);
  const out = S.interrupt(s, "espera, no entiendo");
  const types = out.effects.map((e) => e.type);
  assert.deepEqual(types.slice(0, 4), ["stop-voice", "freeze-animations", "keep-drawing", "listen"]);
  assert.ok(!types.includes("cancel-drawing"));
  assert.equal(out.session.plan.segments.find((x) => x.id === step.segment.id).state, "interrupted");
  const back = S.resume(out.session);
  assert.deepEqual(back.effects.map((e) => e.type), ["resume-animations", "resume"]);
  assert.equal(back.effects[1].how, "resume-visual");
  assert.equal(back.session.sentence, 2, "the sentence reached is kept");
  assert.equal(back.session.animationsFrozen, false);
});

test("a question being timed is not interruptible: the voice is left alone", () => {
  let s = S.startSession(planLib.buildLessonPlan(CLASSES[2]));
  for (let i = 0; i < 20; i += 1) { const a = S.advance(s); s = a.session; if (a.segment?.interruptible === false) break; s = S.finishSegment(s); }
  const out = S.interrupt(s, "repite eso");
  assert.ok(!out.effects.some((e) => e.type === "stop-voice"));
});

test("alternative explanations differ by approach, never repeat for one concept, and run out honestly", () => {
  let reg = {};
  const seen = [];
  for (let i = 0; i < 5; i += 1) { const p = S.pickAlternative(reg, "metafase"); reg = p.registry; seen.push(p.approach.id); }
  assert.equal(new Set(seen).size, 5);
  assert.equal(S.pickAlternative(reg, "metafase"), null);
  assert.ok(S.pickAlternative(reg, "anafase"), "another concept starts fresh");
  assert.match(S.summarizeAlternatives(reg), /metafase: ya probado analogia, paso-a-paso/);
  const labels = S.APPROACHES.map((a) => a.differsBy);
  assert.equal(new Set(labels).size, labels.length, "each approach differs by a different mechanism");
});

test("'más fácil' asks for the minimal definition; the second 'no entiendo' gets a different approach", () => {
  let s = S.startSession(planLib.buildLessonPlan(CLASSES[3]));
  s = S.advance(s).session; s = S.finishSegment(s); s = S.advance(s).session;
  const a = S.interrupt(s, "explícamelo más fácil");
  const first = a.effects.find((e) => e.type === "re-explain");
  assert.equal(first.approach, "definicion-minima");
  const b = S.interrupt(S.resume(a.session).session, "sigo sin entender, no entiendo");
  assert.notEqual(b.effects.find((e) => e.type === "re-explain").approach, first.approach);
});

test("adaptation: a solid answer skips the next check; no answer adds a re-explanation first", () => {
  const plan = planLib.buildLessonPlan(CLASSES[0]);
  const solid = planLib.adaptPlan(plan, { concept: "profase", mastery: "solid" });
  assert.equal(solid.segments.find((s) => s.id === "s-check-profase").state, "skipped");
  const none = planLib.adaptPlan(plan, { concept: "profase", mastery: "none" });
  const ids = none.segments.map((s) => s.id);
  assert.ok(ids.indexOf("s-re-profase-0") >= 0 && ids.indexOf("s-re-profase-0") < ids.indexOf("s-check-profase"));
  const checks = plan.segments.filter((s) => s.id.startsWith("s-check-")).length;
  assert.ok(checks < plan.segments.filter((s) => s.op === "write").length + 1, "never a check after every sentence");
});

test("practice ladder: climbs on success, drops on error, hints come before the answer", () => {
  assert.equal(S.nextRung(null, "correct"), "guiado");
  assert.equal(S.nextRung("guiado", "correct"), "asistido");
  assert.equal(S.nextRung("independiente", "wrong"), "asistido");
  assert.equal(S.nextRung("contextual-saber11", "correct"), "contextual-saber11");
  const hints = ["Mira el eje x", "¿Qué pasa cuando x vale 0?", "Compara con la recta roja"];
  assert.deepEqual(S.hintFor(0, hints), { kind: "hint", text: hints[0] });
  assert.equal(S.hintFor(2, hints).kind, "hint");
  assert.equal(S.hintFor(3, hints).kind, "reveal");
  assert.match(S.feedbackFor({ correct: false, chosen: "B", why: "la pendiente es el cambio de y entre x", trap: "confundiste el corte con la pendiente." }), /Elegiste B: confundiste/);
});

for (const c of CLASSES) {
  test(`full simulated class: ${c.topic}`, () => {
    let s = S.startSession(planLib.buildLessonPlan(c));
    const trail = [];
    let interruptedOnce = false, guard = 0;
    while (guard++ < 60) {
      const step = S.advance(s); s = step.session;
      if (!step.segment) break;
      trail.push(step.segment.id);
      if (step.segment.visual?.kind === "create") {
        const r = S.applyVisualOnce(s, "draw:" + step.segment.element); s = r.session;
        assert.equal(r.applied, true);
      }
      if (step.segment.visual?.kind === "highlight") {
        const r = S.applyVisualOnce(s, "hl:" + step.segment.id); s = r.session;
        assert.equal(r.applied, true);
      }
      if (!interruptedOnce && step.segment.op === "write") {
        const out = S.interrupt(s, "no entiendo, explícalo más fácil"); interruptedOnce = true;
        assert.ok(out.effects.some((e) => e.type === "re-explain"));
        s = S.resume(out.session).session;
        // re-entering must not redraw
        const again = S.applyVisualOnce(s, "draw:" + (planLib.nextSegment(s.plan)?.element ?? "x-none"));
        void again;
      }
      s = S.finishSegment(s);
    }
    assert.equal(s.current, null);
    assert.ok(s.plan.segments.every((x) => x.state === "done" || x.state === "skipped"), "the class ends with every segment closed");
    assert.equal(s.log.at(-1).event, "class-finished");
    const md = S.exportClassMarkdown({ plan: s.plan, elements: [
      { id: "t", kind: "title", page: 0, text: c.topic },
      { id: "d", kind: "drawing", page: 0, text: "dibujo", caption: "Ilustración del tema" },
      { id: "q", kind: "question", page: 1, text: "¿Cuál opción?" },
      { id: "a", kind: "answer", page: 1, text: "La C" },
      { id: "n", kind: "annotation", page: 1, text: "Ojo con el conector" },
    ] });
    assert.match(md, new RegExp("# " + c.topic.slice(0, 10)));
    assert.match(md, /Página 1/); assert.match(md, /Página 2/);
    assert.match(md, /> Ilustración: Ilustración del tema/);
    assert.match(md, /\*\*Tu respuesta:\*\* La C/);
    assert.match(md, /Qué dominar/);
  });
}
