import "./helpers/register-aliases.mjs";
import test from "node:test";
import assert from "node:assert/strict";
const P = await import("../lib/ai/omegax-phase.ts"), S = await import("../lib/ai/omegax-science-diagrams.ts"), M = await import("../lib/ai/drawing/scenes/mitosis.ts"), C = await import("../lib/ai/drawing/scenes/cell.ts"), N = await import("../lib/ai/drawing/scene.ts"), B = await import("../scripts/omegax-board-check.mjs");
const ORDER = S.MITOSIS_STAGES;

test("the phase on the board is the one the drawing is in, never the one that was asked for", () => {
  assert.deepEqual(P.readPhase("metafase", 2, false), { phase: "prometafase", towards: "metafase" });
  assert.deepEqual(P.readPhase("metafase", 3, false), { phase: "metafase" });
  assert.deepEqual(P.readPhase("profase", -1, true), { phase: "profase" }, "first drawing: nothing to come from");
  for (const [i, goal] of ORDER.entries()) for (let m = 0; m <= 6; m += 1) { const r = P.readPhase(goal, m, true); assert.equal(r.phase, ORDER[m]); assert.equal(Boolean(r.towards), m !== i); }
});
test("the stage of the state and the moment of the scene are the same scale", () => { ORDER.forEach((s, i) => assert.equal(M.STAGE_AT[s], i)); });
test("a journey visits every phase in between, forwards and backwards, and ends exactly there", () => {
  const go = P.phaseSteps(1, 4, 1900); assert.deepEqual(go.filter((s) => s.from !== s.to).map((s) => s.to), [2, 3, 4]); assert.equal(go.at(-1).to, 4);
  assert.deepEqual(P.phaseSteps(5, 3, 1900).filter((s) => s.from !== s.to).map((s) => s.to), [4, 3]);
  assert.deepEqual(P.phaseSteps(1.43, 3, 1900).filter((s) => s.from !== s.to).map((s) => s.to), [2, 3], "resumes from where it was stopped");
  assert.deepEqual(P.phaseSteps(2, 2, 1900), []); for (const [a, b] of go.map((s, i) => [s, go[i + 1]]).slice(0, -1)) assert.equal(a.to, b.from);
});
test("a sentence moves the cell only when it opens with one phase", () => {
  assert.equal(P.phaseOfLine("Prometafase: la envoltura nuclear se rompe."), "prometafase"); assert.equal(P.phaseOfLine("Ahora, en la anafase, las cromátidas se separan."), "anafase");
  for (const no of ["Recuerda que en la profase se condensaron.", "¿Qué pasa en la metafase?", "De la metafase pasamos a la anafase.", "Los cromosomas se ven muy claros porque están muy condensados en la metafase.", "A diferencia de la telofase, aquí hay huso.", "La mitosis reparte el núcleo."]) assert.equal(P.phaseOfLine(no), null, no);
});
test("what the text says of each phase is what the drawing of that phase has", () => {
  const vis = (stage, part) => M.mitosisAt(M.STAGE_AT[stage]).objects.filter((o) => o.part.split(" ").includes(part)).some((o) => o.strokes.some((s) => (s.o ?? 1) > 0.05));
  assert.ok(vis("interfase", "nucleolo") && !vis("profase", "nucleolo")); assert.match(S.MITOSIS_CHANGE.profase.change, /nucléolo desaparece/);
  assert.ok(vis("metafase", "huso") && !vis("citocinesis", "huso")); assert.ok(!vis("anafase", "surco") && vis("telofase", "surco"));
  assert.match(S.MITOSIS_CHANGE.telofase.change, /citocinesis que empieza/); assert.match(S.MITOSIS_CHANGE.citocinesis.change, /ya terminó/);
  for (const s of ORDER) assert.equal(M.mitosisAt(M.STAGE_AT[s]).objects.filter((o) => /^cromosoma-\d-[ab]$/.test(o.id)).length, 12, s + ": six chromosomes, twelve chromatids, always the same");
});
test("the animal cell names its centrosome and its cytoskeleton, and the Golgi turns its cis face to the reticulum", () => {
  const cell = C.animalCell(), parts = new Set(C.ANIMAL_LABELS.map((l) => l.part)); assert.ok(parts.has("centrosoma") && parts.has("citoesqueleto")); assert.deepEqual(N.validateDrawing(cell, C.ANIMAL_LABELS), []);
  assert.ok(!cell.objects.find((o) => o.id === "citoplasma").strokes.some((s) => s.k === "line"), "no nameless rays in the cytoplasm");
  const mid = (o) => o.hull.reduce((a, p) => [a[0] + p[0] / o.hull.length, a[1] + p[1] / o.hull.length], [0, 0]), g = cell.objects.find((o) => o.id === "golgi"), centre = (d) => { const v = d.match(/-?\d+(\.\d+)?/g).map(Number), n = v.length / 2; let x = 0, y = 0; for (let i = 0; i < v.length; i += 2) { x += v[i] / n; y += v[i + 1] / n; } return [x, y]; };
  const face = (id) => centre(g.strokes.find((s) => s.g === id).d), er = mid(cell.objects.find((o) => o.id === "reticulo-rugoso")), far = (p) => Math.hypot(p[0] - er[0], p[1] - er[1]); assert.ok(far(face("golgi-cis")) < far(face("golgi-trans")));
});
test("the check with the real model can tell a good answer from a bad one, and builds a prompt for the eight situations", () => {
  assert.equal(B.CASES.length, 8); for (const c of B.CASES) { const p = B.promptFor(c); assert.ok(p.system.length > 5_000 && p.turn.includes(c.message) && p.turn.includes(c.board.slice(0, 30)), c.name); assert.ok(B.judge(c, "hola").faults.length, c.name); }
  const by = (n) => B.CASES.find((c) => c.name.startsWith(n)), L = (...a) => a.map((x) => JSON.stringify(x)).join("\n") + "\n";
  assert.deepEqual(B.judge(by("Pedir una amp"), L({ a: "say", text: "Miremos los poros de cerca." }, { a: "point", target: "cel", part: "nucleo", zoom: true })).faults, []);
  assert.ok(B.judge(by("Repetir"), L({ a: "science", id: "otra", kind: "mitosis", stage: "profase" }, { a: "say", text: "Profase." })).faults.some((f) => /otra célula/.test(f)));
});
test("only finished, still strokes are flattened, in runs that respect what lies between them", async () => {
  const { runsOf, HEAVY } = await import("../lib/ai/drawing/bake.ts"), { bogota1948 } = await import("../lib/ai/drawing/scenes/bogota.ts"), { trench1916 } = await import("../lib/ai/drawing/scenes/trench.ts");
  for (const scene of [bogota1948(), trench1916()]) { const n = scene.objects.reduce((a, o) => a + o.strokes.length, 0); assert.ok(n > HEAVY && n < 9_000, scene.id + " " + n); assert.deepEqual(N.validateDrawing(scene, []), []);
    const all = runsOf(scene, () => true), some = runsOf(scene, (i) => scene.objects[i].layer < 2); assert.ok(all.length >= 1 && all.length < 9);
    for (const r of [...all, ...some]) for (const [i, a, b] of r.objects) for (let k = a; k < b; k += 1) assert.ok(!scene.objects[i].strokes[k].flow, "what moves stays alive");
    for (const r of some) { const ids = r.objects.map(([i]) => i); for (const i of ids) assert.ok(scene.objects[i].layer < 2); for (let i = ids[0]; i <= ids.at(-1); i += 1) assert.ok(scene.objects[i].layer < 2, "a plate never jumps over a stroke that is not there yet"); } }
  assert.ok(bogota1948().objects.some((o) => o.strokes.some((s) => s.flow === "flame")));
});
