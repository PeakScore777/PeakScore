/** The tutor's brain: prompt by area, connected knowledge, arithmetic, director, intents, board orders, checkpoint, simulations. */
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
const load = (name) => import("../lib/ai/" + name + ".ts");
const read = (p) => readFile(new URL("../" + p, import.meta.url), "utf8");
const [composer, proto, knowledge, verify, director, intents, command, cp, sims, pedagogy, ledgerLib] = await Promise.all(["omegax-prompt-composer", "omegax-stream-protocol", "omegax-knowledge", "omegax-verify", "omegax-director", "omegax-student-intent", "omegax-visual-command", "omegax-checkpoint", "omegax-simulations", "omegax-pedagogy", "omegax-question-ledger"].map(load));
const rng = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const FULL = proto.OMEGAX_STREAM_SYSTEM_PROMPT;
const AREAS = ["Matemáticas", "Lectura Crítica", "Sociales y Ciudadanas", "Ciencias Naturales", "Inglés", "Saber 11 general", null];

test("prompt: the core travels with every area and each area keeps its own test", () => {
  const core = ["SALIDA OBLIGATORIA", '{"a":"say"', '{"a":"write"', '{"a":"table"', '{"a":"point"', '{"a":"ask"'];
  const own = { "Matemáticas": "· MATEMÁTICAS:", "Lectura Crítica": "· LECTURA CRÍTICA:", "Sociales y Ciudadanas": "· SOCIALES Y CIUDADANAS:", "Ciencias Naturales": "· CIENCIAS NATURALES:", "Inglés": "· INGLÉS:" };
  for (const line of Object.values(own)) assert.ok(FULL.includes(line), line);
  for (const subject of AREAS) {
    const { prompt } = composer.composeOmegaXSystemPrompt(FULL, { subject });
    assert.ok(prompt.length < FULL.length + 2_500, String(subject));
    for (const piece of core) assert.ok(prompt.includes(piece), subject + " lost " + piece);
    if (own[subject]) for (const [area, line] of Object.entries(own)) assert.equal(prompt.includes(line), area === subject, subject + " / " + line);
    // Nothing disappears in silence: every line that is gone belongs to a module that was reported.
    if (subject !== "Ciencias Naturales") assert.ok(composer.composeOmegaXSystemPrompt(FULL, { subject }).dropped.length > 0);
  }
  assert.ok(composer.composeOmegaXSystemPrompt(FULL, { subject: "Matemáticas" }).prompt.length < FULL.length * 0.67);
  // The student's own words bring a specialist in from another area.
  assert.ok(composer.composeOmegaXSystemPrompt(FULL, { subject: "Inglés", message: "¿y la mitosis?" }).prompt.includes("DIVISIÓN CELULAR"));
});
test("prompt: each area only sees the simulations it can use, and the sanitizer knows all of them", () => {
  assert.match(composer.composeOmegaXSystemPrompt(FULL, { subject: "Matemáticas" }).prompt, /"a":"sim"[\s\S]*cuadratica/);
  assert.doesNotMatch(composer.composeOmegaXSystemPrompt(FULL, { subject: "Inglés" }).prompt, /"a":"sim"/);
  for (const kind of sims.SIM_KINDS) assert.equal(proto.sanitizeOmegaXAction({ a: "sim", id: "s1", kind })?.kind, kind);
  for (const kind of ["toString", "__proto__", "constructor", "", 3, null]) assert.equal(proto.sanitizeOmegaXAction({ a: "sim", id: "s1", kind }), null);
});

test("knowledge: no broken link, no isolated concept, formulas that hold", () => {
  const { KNOWLEDGE, cardById, pathBetween } = knowledge;
  assert.ok(KNOWLEDGE.length >= 80);
  assert.equal(new Set(KNOWLEDGE.map((c) => c.id)).size, KNOWLEDGE.length);
  for (const card of KNOWLEDGE) {
    for (const [to] of card.links) assert.ok(cardById(to), card.id + " → " + to);
    assert.ok(pathBetween(KNOWLEDGE[0].id, card.id), card.id + " is isolated");
    for (const field of ["idea", "core", "deep", "example", "counter", "mistake"]) assert.ok(card[field].length > 8, card.id + "." + field);
    for (const field of ["core", "deep", "example", "counter"]) assert.deepEqual(verify.falseClaims(card[field]), [], card.id + "." + field);
    if (card.formula && !card.formula.includes("->")) assert.deepEqual(verify.falseClaims(card.formula), [], card.formula);
    if (card.analogy) assert.equal(card.analogy.length, 2, "an analogy says where it stops");
    assert.equal(card.reviewed, false, "no card claims a review that did not happen");
  }
});
test("knowledge: chemical equations are balanced", () => {
  const count = (side) => { const total = {}; for (const term of side.split("+")) { const [, k, f] = /^\s*(\d*)\s*(\S+)\s*$/.exec(term); for (const [, e, n] of f.matchAll(/([A-Z][a-z]?)(\d*)/g)) total[e] = (total[e] ?? 0) + (Number(k) || 1) * (Number(n) || 1); } return total; };
  const reactions = knowledge.KNOWLEDGE.filter((c) => c.formula?.includes("->"));
  assert.ok(reactions.length >= 3);
  for (const c of reactions) { const [l, r] = c.formula.split("->"); assert.deepEqual(count(l), Object.fromEntries(Object.entries(count(r)).sort((a, b) => Object.keys(count(l)).indexOf(a[0]) - Object.keys(count(l)).indexOf(b[0])))); }
});
test("knowledge: what the student said wins, depth changes what travels, and a bridge is offered", () => {
  const at = (depth, message = "") => knowledge.knowledgeDirective({ topic: "La mitosis", concept: "Metafase", subject: "Ciencias Naturales", depth, message });
  assert.match(at(1), /Intuición/); assert.doesNotMatch(at(1), /Detalle fino/); assert.match(at(5), /Detalle fino/);
  assert.match(at(3, "¿y eso qué tiene que ver con la evolución?"), /• Evolución[\s\S]*Puente entre el tema/);
  assert.equal(knowledge.knowledgeDirective({ topic: "tejer una bufanda", subject: null }), "");
  assert.equal(knowledge.findCards("la fotosíntesis de las plantas")[0].id, "fotosintesis");
  for (const c of knowledge.KNOWLEDGE) assert.ok(knowledge.knowledgeDirective({ topic: c.name, subject: c.subject, depth: 3 }).length <= 2_400);
});

test("arithmetic: 20 000 true equalities are respected and 20 000 false ones are caught", () => {
  const r = rng(7), es = (n) => String(n).replace(".", ",");
  let missed = 0;
  for (let i = 0; i < 20_000; i += 1) {
    const a = 1 + Math.floor(r() * 99), b = 1 + Math.floor(r() * 99), op = ["+", "-", "×", "/"][Math.floor(r() * 4)];
    const v = op === "+" ? a + b : op === "-" ? a - b : op === "×" ? a * b : a / b;
    const shown = Math.round(v * 100) / 100;
    assert.deepEqual(verify.falseClaims(`Entonces ${a} ${op} ${b} = ${es(shown)}`), [], `${a} ${op} ${b} = ${shown}`);
    if (!verify.falseClaims(`Entonces ${a} ${op} ${b} = ${es(shown + 1 + Math.floor(r() * 9))}`).length) missed += 1;
  }
  assert.equal(missed, 0);
});
test("arithmetic: it stays quiet about what it cannot judge", () => {
  for (const s of ["1 km = 1000 m", "5 m × 2 m = 10 m²", "2x + 3 = 11", "2ⁿ = 8", "El 9 de abril de 1948", "F = 20 N / 4 kg = 5", "v = d/t = 100/20 = 5", "1.500 + 500 = 2.000", "22/7 ≈ 3,14", "3² + 4² = 5²", "P(A) = 1/6", "de 1914 a 1918 = 4 años", "0,8 · 0,8 = 0,64", "50 % = 0,5", "20 % de 50.000 es 10.000"]) assert.deepEqual(verify.falseClaims(s), [], s);
  for (const s of ["1/2 + 1/3 = 2/5", "3² + 4² = 6²", "20 % de 50 es 20", "√16 = 5", "2 + 2 = 5"]) assert.equal(verify.falseClaims(s).length, 1, s);
});

const base = (over = {}) => ({ memory: director.createDirector(), pedagogy: pedagogy.createPedagogy(), ladder: 0, intent: null, topic: "Ley de Ohm", concept: "Ley de Ohm", ...over });
test("director: a technique is not repeated with a concept until the others were tried", () => {
  for (const phase of ["explicacion", "retroalimentacion", "guiada", "ejemplo"]) {
    let memory = director.createDirector();
    const seen = [];
    for (let i = 0; i < 4; i += 1) { const d = director.direct(base({ memory, pedagogy: { ...pedagogy.createPedagogy(), phase }, intent: phase === "guiada" ? "quiz" : null })); seen.push(d.technique); memory = d.memory; }
    assert.ok(new Set(seen).size >= 3, phase + ": " + seen);
  }
});
test("director: depth follows the evidence and what he asks; tone follows the moment", () => {
  assert.ok(director.direct(base({ ladder: 6 })).depth > director.direct(base({ ladder: 0 })).depth);
  let memory = director.direct(base({ intent: "harder" })).memory;
  assert.ok(director.direct(base({ memory })).depth >= director.direct(base()).depth);
  assert.equal(director.direct(base({ intent: "tired" })).register, "breve");
  assert.equal(director.direct(base({ topic: "El Holocausto", concept: "", intent: "joke" })).register, "sobrio");
  assert.equal(director.direct(base({ intent: "joke" })).register, "juega");
  assert.equal(director.direct(base({ correct: false })).register, "paciente");
});
test("director: a simulation is only proposed when one exists for that topic", () => {
  assert.equal(director.direct(base({ intent: "whatif", memory: { ...director.createDirector(), used: { "Ley de Ohm": ["experimento-mental"] } } })).simulation, "ohm");
  const memory = { ...director.createDirector(), used: { "La tesis": ["experimento-mental"] } };
  assert.equal(director.direct(base({ topic: "La tesis", concept: "La tesis", intent: "whatif", memory })).simulation, null);
});
test("director: never more than three questions in a row unless he asks for a quiz, and never a long monologue", () => {
  const r = rng(5), says = ["answer", null, "why", "confusion", "confirm", "harder", "whatif", "question"];
  for (const phase of Object.keys({ diagnostico: 1, explicacion: 1, ejemplo: 1, guiada: 1, recuperacion: 1, autoexplicacion: 1, icfes: 1, retroalimentacion: 1, repaso: 1 })) {
    let memory = director.createDirector(), asks = 0, silent = 0;
    for (let i = 0; i < 400; i += 1) {
      const d = director.direct(base({ memory, pedagogy: { ...pedagogy.createPedagogy(), phase }, intent: says[Math.floor(r() * says.length)] }));
      asks = d.ask ? asks + 1 : 0; silent = d.ask ? 0 : silent + 1; memory = d.memory;
      assert.ok(asks <= 3 && silent <= 3, phase + " " + asks + "/" + silent);
      assert.ok(d.depth >= 1 && d.depth <= 5);
    }
  }
});
test("directives: the required ones always arrive whole and the optional ones leave whole", () => {
  const out = director.assembleDirectives([{ text: "A".repeat(50), required: true }, { text: "B".repeat(50) }, { text: "C".repeat(50) }], 110);
  assert.equal(out, "A".repeat(50) + "\n" + "B".repeat(50));
});

test("intents: what a student really says", () => {
  const say = (m, options = false) => intents.classifyOmegaXStudentIntent(m, { options });
  for (const [m, want] of [["Espera", "interrupt"], ["Eso ya lo sé", "advance"], ["Hazlo más difícil", "harder"], ["No estoy de acuerdo", "disagree"], ["¿Y si cambiamos esto?", "whatif"], ["Continúa", "confirm"], ["Dibújalo", "draw"], ["No entendí esa parte", "confusion"], ["cambiemos de tema", "topic-change"], ["jajaja", "joke"], ["estoy cansada", "tired"]]) assert.equal(say(m), want, m);
  // With a question open, a letter is an answer whatever surrounds it, and "no lo sé" never means "ya lo sé".
  for (const m of ["la B", "la B porque sube", "no creo que sea la B", "creo que la C", "no lo sé"]) assert.equal(say(m, true), "answer", m);
  for (const intent of ["advance", "harder", "disagree", "whatif", "topic-change", "joke", "tired"]) assert.match(intents.omegaXIntentLine(intent, false), /INTENCIÓN DETECTADA/);
});

test("board orders are resolved on the drawing that is there", () => {
  const board = [{ id: "c1", title: "célula", zoomable: true, parts: [["nucleo", "Núcleo"], ["nucleolo", "Nucléolo"], ["golgi", "Aparato de Golgi"], ["mitocondrias", "Mitocondrias"]].map(([id, label]) => ({ id, label })) }];
  const ask = (m, pointed) => command.resolveVisualCommand(m, board, pointed);
  assert.deepEqual(ask("Acércate al núcleo"), { target: "c1", part: "nucleo", zoom: true, label: "Núcleo" });
  assert.equal(ask("amplía el nucléolo").part, "nucleolo");
  assert.equal(ask("Regresa al dibujo completo").part, "vista-general");
  assert.equal(ask("amplía esa parte", { target: "c1", part: "golgi" }).part, "golgi");
  assert.equal(ask("¿dónde está la mitocondria?").zoom, false);
  for (const m of ["acércate al cloroplasto", "dibújame otra célula", "muéstrame un ejemplo", "¿qué es el núcleo?"]) assert.equal(ask(m), null, m);
  const prompt = proto.buildOmegaXTurnPrompt({ topic: "t", title: "t", event: "student", message: "muéstrame el núcleo", transcript: "", board: "", intent: command.visualCommandLine(ask("muéstrame el núcleo")) });
  assert.doesNotMatch(prompt, /PIDIÓ VERLO DIBUJADO/);
});

const NOW = Date.UTC(2026, 11, 27, 15);
const klass = (over = {}) => ({ v: 1, lesson: "lesson:cie:mitosis:mitosis", owner: "ana", savedAt: NOW - 86_400_000, topic: "Mitosis", title: "Mitosis", subject: "Ciencias", geometry: { zones: 2, columnWidth: 500, boardHeight: 600 }, elements: [{ id: "title", kind: "title", stack: "s" }, { id: "h", kind: "write", stack: "s", text: "Metafase" }], stacks: [{ id: "s" }], currentStack: "s", belowDrawing: "", concept: "Metafase", taught: [], transcript: "", blockIndex: 3, heard: { text: "Los cromosomas se alinean", full: "Los cromosomas se alinean en el ecuador.", complete: false }, unsaid: ["Luego viene la anafase."], pendingQuestion: "", brain: {}, chat: [], ...over });
const memoryStorage = (limit = Infinity) => { const m = new Map(); return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, removeItem: (k) => void m.delete(k), setItem(k, v) { let size = v.length; for (const [q, w] of m) if (q !== k) size += w.length; if (size > limit) throw new Error("QuotaExceededError"); m.set(k, v); } }; };
test("checkpoint: comes back identical, only to its owner and its lesson", () => {
  const store = memoryStorage();
  assert.ok(cp.saveLocal(store, klass()));
  assert.deepEqual(cp.loadLocal(store, "ana", klass().lesson, NOW), klass());
  assert.equal(cp.loadLocal(store, "beto", klass().lesson, NOW), null);
  assert.equal(cp.loadLocal(store, "ana", "lesson:cie:adn:adn", NOW), null);
  store.setItem("omegax:class:v1:beto:" + klass().lesson, JSON.stringify(klass()));
  assert.equal(cp.loadLocal(store, "beto", klass().lesson, NOW), null, "the content also names its owner");
});
test("checkpoint: broken, old or future copies are ignored; the storage stays bounded", () => {
  for (const bad of [null, "", "{", "[]", { v: 2 }, klass({ v: 0 }), klass({ elements: [{ id: "x", stack: "ghost" }] }), klass({ elements: [{ id: "x", stack: "s" }, { id: "x", stack: "s" }] }), klass({ savedAt: NOW - 31 * 86_400_000 }), klass({ savedAt: NOW + 3 * 86_400_000 }), klass({ heard: null }), klass({ geometry: [] })]) assert.equal(cp.readCheckpoint(bad, NOW), null);
  const r = rng(3), text = JSON.stringify(klass());
  for (let i = 0; i < 3_000; i += 1) { const at = Math.floor(r() * text.length); assert.doesNotThrow(() => cp.readCheckpoint(text.slice(0, at) + String.fromCharCode(32 + Math.floor(r() * 90)) + text.slice(at + 1 + Math.floor(r() * 5)), NOW)); }
  const store = memoryStorage(5_000);
  for (let i = 0; i < 30; i += 1) assert.ok(cp.saveLocal(store, klass({ lesson: "lesson:a:b:" + i, savedAt: NOW + i })));
  assert.ok(store.length <= cp.MAX_LOCAL);
  assert.ok(cp.loadLocal(store, "ana", "lesson:a:b:29", NOW));
});
test("checkpoint: the card and the message only say what happened", () => {
  const card = cp.resumeCard(klass(), NOW);
  assert.equal(card.when, "Ayer"); assert.equal(card.studying, "Metafase");
  assert.match(cp.resumeMessage(klass(), NOW), /CORTADA[\s\S]*Los cromosomas se alinean[\s\S]*Luego viene la anafase/);
  assert.match(cp.resumeMessage(klass({ pendingQuestion: "¿Qué se alinea?" }), NOW), /SIN RESPONDER/);
  assert.equal(cp.worthResuming(klass({ blockIndex: 0 })), false);
  const prompt = proto.buildOmegaXTurnPrompt({ topic: "Mitosis", title: "Mitosis", event: "resume", message: cp.resumeMessage(klass(), NOW), transcript: "", board: "" });
  assert.match(prompt, /VOLVIÓ A ESTA MISMA CLASE[\s\S]*no reinicies/);
});
test("checkpoint: a picture that lived in the tab is not promised; mastery of two devices is merged without losing evidence", () => {
  assert.equal(cp.storableElement({ image: { status: "ready", src: "blob:x" } }).image.status, "failed");
  assert.equal(cp.storableElement({ image: { status: "ready", src: "/omegax-photos/a.jpg" } }).image.status, "ready");
  const a = { x: { right: 3, wrong: 1, seen: 5 }, y: { right: 1, wrong: 0, seen: 2 } }, b = { x: { right: 1, wrong: 0, seen: 9 }, z: { right: 1, wrong: 1, seen: 1 } };
  const m = cp.mergeMastery(a, b);
  assert.equal(m.x.right, 3); assert.deepEqual(Object.keys(m).sort(), ["x", "y", "z"]);
  assert.deepEqual(cp.mergeMastery(m, m), m);
});
test("ledger: restored questions keep their history and none comes back alive", () => {
  const first = ledgerLib.createOmegaXQuestionLedger(() => 1);
  first.open({ kind: "check", text: "¿Uno?" }); first.open({ kind: "check", text: "¿Dos?" });
  const next = ledgerLib.createOmegaXQuestionLedger(() => 2);
  next.restore(first.history());
  assert.equal(next.active(), null); assert.equal(next.history().length, 2);
  assert.equal(next.open({ kind: "check", text: "¿Tres?" }).record.seq, 3);
});

test("simulations: 22 000 random states stay finite, in range and obey their law", () => {
  const r = rng(11);
  for (const kind of sims.SIM_KINDS) for (let i = 0; i < 2_000; i += 1) {
    const def = sims.SIMULATIONS[kind];
    const v = sims.cleanValues(kind, Object.fromEntries(def.params.map((p) => [p.key, p.min - 5 + r() * (p.max - p.min + 10)])));
    for (const p of def.params) assert.ok(v[p.key] >= p.min && v[p.key] <= p.max, kind + "." + p.key);
    for (const read of def.readouts(v)) assert.doesNotMatch(read.value, /NaN|∞|undefined/, kind + JSON.stringify(v));
    const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a)), kind + JSON.stringify(v));
    if (kind === "cuadratica") { assert.notEqual(v.a, 0); for (const x of sims.quadratic(v).roots) assert.ok(Math.abs(v.a * x * x + v.b * x + v.c) < 1e-6); }
    if (kind === "proyectil") near(sims.projectile(v).range, sims.projectile({ ...v, angle: 90 - v.angle }).range);
    if (kind === "newton") { const n = sims.newton(v); near(v.force - n.friction, v.mass * n.a); }
    if (kind === "ohm") { const o = sims.ohm(v); near(o.power, o.current * v.volts); }
    if (kind === "onda") near(sims.wave(v).lambda * v.freq, v.speed);
    if (kind === "gas") near(sims.gas(v).pressure * v.vol, sims.gas({ ...v, vol: v.vol * 2 }).pressure * v.vol * 2);
    if (kind === "punnett") assert.equal(sims.punnett(v).cells.length, 4);
    if (kind === "mercado") { const m = sims.market(v); near(m.quantity, -20 + v.supply + 2 * m.price); assert.ok(m.price > 0 && m.quantity >= 0); }
    if (kind === "probabilidad") assert.deepEqual(sims.trials(v), sims.trials(v));
  }
});

test("wiring: the brain is used by the class, not only by its tests", async () => {
  const [engine, route, state, sql] = await Promise.all([read("components/aprender/OmegaXStuddyClass.tsx"), read("app/api/orby/studdy-stream/route.ts"), read("app/api/orby/class-state/route.ts"), read("supabase/migrations/20261227210000_omegax_student_state.sql")]);
  for (const piece of ["direct({ memory: directorRef.current", "assembleDirectives([", "checkClaims(action.text)", "resolveVisualCommand(full", "saveLocal(window.localStorage", 'requestBlock("resume"', "<OmegaXSimulation"]) assert.ok(engine.includes(piece), piece);
  assert.match(route, /knowledge: knowledgeDirective\(/);
  assert.match(state, /supabase\.auth\.getUser\(\)/); assert.doesNotMatch(state, /supabaseAdmin/);
  assert.match(sql, /enable row level security/); assert.equal((sql.match(/auth\.uid\(\)\) = user_id/g) ?? []).length, 5);
});

test("a class saved with pages comes back on the continuous board, without the layered history scene", () => {
  const read = Object.values(cp).find((f) => typeof f === "function" && f.name === "readCheckpoint");
  const old = { ...klass(), geometry: { zones: 3, columnWidth: 500, pageHeight: 600 }, stacks: [{ id: "s", page: 0, zone: 0, span: 1 }, { id: "b", page: 1, zone: 2, span: 1 }], elements: [{ id: "title", kind: "title", stack: "s" }, { id: "n", kind: "write", stack: "b", text: "x" }, { id: "h", kind: "science", stack: "b", science: { request: { kind: "history" } } }], brain: { page: 1 } };
  const now = read(old, NOW);
  assert.deepEqual(now.stacks.map((s) => [s.zone, "page" in s]), [[0, false], [5, false]]);
  assert.deepEqual(now.geometry, { zones: 3, columnWidth: 500, boardHeight: 600 });
  assert.deepEqual(now.elements.map((e) => e.id), ["title", "n"]);
  assert.equal(now.brain.column, 3);
});
