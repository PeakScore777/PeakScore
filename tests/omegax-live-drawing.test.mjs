import assert from "node:assert/strict";
import test from "node:test";

// The drawing engine on its own: operations the model may send, the clock of the hand, and what the class does with them.
const free = await import("../lib/ai/drawing/free.ts"), scene = await import("../lib/ai/drawing/scene.ts"), kit = await import("../lib/ai/drawing/kit.ts"), library = await import("../lib/ai/drawing/library.ts");
const { DrawingClock } = await import("../lib/ai/drawing/clock.ts"), proto = await import("../lib/ai/omegax-stream-protocol.ts"), visual = await import("../lib/ai/omegax-visual-command.ts"), sci = await import("../lib/ai/omegax-science-diagrams.ts");
const clean = (ops) => free.sanitizeDrawOps(ops);

test("the vocabulary is closed: every operation of the contract is accepted, anything else and any markup is refused", () => {
  assert.equal(free.DRAW_OPS.length, 17);
  assert.deepEqual(clean([{ op: "RUN_SVG", id: "x" }, { op: "DRAW_PATH", id: "a", points: [[0, 0]] }, { op: "DRAW_SHAPE", id: "b", shape: "dragon", x: 1, y: 1, w: 10, h: 10 }, null, 7]), []);
  const [text] = clean([{ op: "DRAW_TEXT", id: "t", x: 10, y: 10, text: "<script>alert(1)</script>" }]);
  assert.doesNotMatch(text.text, /[<>]/);
  const [wild] = clean([{ op: "DRAW_LINE", id: "l", points: [[-9e9, 5], [9e9, "NaN"], [20, 20]] }]);
  assert.ok(wild.points.every((p) => p.every(Number.isFinite)));
  const action = proto.sanitizeOmegaXAction({ a: "draw", id: "pal", title: "Una palanca", ops: [{ op: "draw_shape", id: "Apoyo", shape: "triangulo", x: 500, y: 430, w: 120, h: 110, color: "brown", label: "Punto de apoyo" }] });
  assert.equal(action.a, "draw"); assert.equal(action.ops[0].id, "apoyo"); assert.equal(action.ops[0].color, "cafe");
  assert.equal(proto.sanitizeOmegaXAction({ a: "draw", id: "z", ops: [] }), null);
});

test("what goes inside something is put inside it before anyone sees it, and nothing leaves the board", () => {
  const ops = clean([{ op: "DRAW_SHAPE", id: "vaso", shape: "rectangulo", x: 500, y: 320, w: 300, h: 300, color: "azul" }, { op: "DRAW_SHAPE", id: "pez", shape: "elipse", x: 900, y: 90, w: 120, h: 60, color: "naranja", in: "vaso" }, { op: "DRAW_CURVE", id: "nube", points: [[980, 20], [1400, 40], [1300, 200]], closed: true, color: "gris" }]);
  const { scene: drawn, labels } = free.composeDrawing("d", "Pecera", ops);
  assert.deepEqual(scene.validateDrawing(drawn, labels), []);
  const pez = drawn.objects.find((o) => o.id === "pez"), vaso = drawn.objects.find((o) => o.id === "vaso");
  assert.equal(pez.inside, "vaso"); assert.ok(pez.hull.every((p) => kit.within(p, vaso.hull)));
});

test("objects keep their identity: moving, filling, highlighting and connecting change the same object; erasing takes what was inside", () => {
  const start = [{ op: "DRAW_SHAPE", id: "a", shape: "circulo", x: 200, y: 200, w: 120, color: "azul", label: "A", turn: 1 }, { op: "DRAW_SHAPE", id: "b", shape: "circulo", x: 700, y: 400, w: 120, color: "rojo", turn: 1 }];
  const at = (ops) => free.composeDrawing("d", "t", ops).scene, centre = (s, id) => { const b = kit.boxOf(s.objects.find((o) => o.id === id).hull); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
  const moved = at([...start, { op: "ANIMATE", id: "a", points: [[400, 300]], turn: 2 }, { op: "CONNECT", from: "a", to: "b", label: "va a", turn: 2 }]);
  assert.deepEqual(moved.objects.filter((o) => o.id === "a").length, 1); assert.ok(Math.hypot(centre(moved, "a")[0] - 400, centre(moved, "a")[1] - 300) < 1);
  const arrow = moved.objects.find((o) => o.id === "u-a-b"), A = moved.objects.find((o) => o.id === "a"), B = moved.objects.find((o) => o.id === "b");
  assert.ok(!kit.within(arrow.hull[0], A.hull) && !kit.within(arrow.hull.at(-1), B.hull), "the arrow goes edge to edge");
  assert.ok(arrow.layer > A.layer, "a later delivery is drawn after");
  const gone = at([...start, { op: "DRAW_SHAPE", id: "c", shape: "circulo", x: 200, y: 200, w: 30, in: "a", turn: 1 }, { op: "ERASE", id: "a", turn: 2 }]);
  assert.deepEqual(gone.objects.map((o) => o.id), ["b"]);
});

test("the tutor can draw over a drawing that is there: its structures stay the same objects, and her strokes come after", () => {
  const ops = clean([{ op: "CONNECT", id: "ruta", from: "reticulo-rugoso", to: "golgi", color: "rojo", label: "Proteínas" }]);
  const plain = library.liveScene("animal-cell", { kind: "cell" }), over = library.liveScene("animal-cell", { kind: "cell", ops });
  assert.deepEqual(over.objects.slice(0, plain.objects.length).map((o) => o.id), plain.objects.map((o) => o.id));
  assert.equal(over.objects.at(-1).id, "ruta");
  const composed = sci.buildScienceScene({ kind: "cell", art: true, ops }, { width: 1196, maxHeight: 600 });
  assert.ok(composed.labels.some((label) => label.text === "Proteínas")); assert.deepEqual(sci.validateScene(composed), []);
});

test("attention operations never change the drawing: they move the look over it", () => {
  assert.deepEqual(free.attention(clean([{ op: "ZOOM_TO", part: "nucleo" }])), { pointed: "nucleo", zoom: "nucleo" });
  const back = free.attention(clean([{ op: "POINT_TO", part: "golgi" }, { op: "ZOOM_OUT" }])); assert.equal(back.zoom, undefined); assert.equal(back.pointed, undefined);
  const s = library.liveScene("bogota-1948", { kind: "history" }), near = scene.cameraFor(s, "tranvia"), all = scene.cameraFor(s, undefined), box = scene.boxOfPart(s, "tranvia");
  assert.deepEqual(all, [0, 0, s.w, s.h]); assert.ok(Math.abs(near[2] / near[3] - s.w / s.h) < 0.01, "same proportions"); assert.ok(near[2] < s.w * 0.7);
  assert.ok(near[0] >= 0 && near[1] >= 0 && near[0] + near[2] <= s.w + 0.2 && near[1] + near[3] <= s.h + 0.2); assert.ok(near[0] <= box[0] + 1 && near[0] + near[2] >= box[2] - 1);
});

test("the hand: every stroke has its moment, the layer lasts what the sentence lasts, and a pause stops it on the same stroke", () => {
  const s = library.liveScene("animal-cell", { kind: "cell" }), rows = s.objects.flatMap((o, i) => (o.layer === 3 ? [i] : [])), beats = scene.schedule(s, rows, 4_000);
  assert.equal(beats.length, rows.reduce((n, i) => n + s.objects[i].strokes.length, 0));
  assert.ok(beats.every((b) => b.at >= 0 && b.at + b.dur <= 4_001 && b.dur >= 90)); for (let i = 1; i < beats.length; i += 1) assert.ok(beats[i].at >= beats[i - 1].at, "drawn in order");
  const run = (pauses) => { const clock = new DrawingClock(), done = []; clock.enqueue({ kind: "draw", id: "x:1", beats, total: 4_000 }); let frames = 0; while (!clock.idle && frames < 2_000) { frames += 1; if (pauses && frames > 40 && frames < 400) { for (const t of clock.advance(0)) assert.equal(t.beats.filter((b) => b.p >= 1).length, 0, "nothing finishes while it is stopped"); continue; } for (const t of clock.advance(16)) done.push(...t.beats.filter((b) => b.p >= 1).map((b) => b.beat)); } return done; };
  assert.deepEqual(run(true), run(false), "after the interruption it goes on with the same strokes, in the same order, each one once"); assert.equal(new Set(run(true)).size, beats.length);
});

test("the same act twice is one act, and hundreds of operations leave nothing behind", () => {
  const clock = new DrawingClock(); for (let i = 0; i < 600; i += 1) { clock.enqueue({ kind: "change", id: "c" + (i >> 1), from: 0, to: 1, total: 50 }); clock.advance(30); }
  while (!clock.idle) clock.advance(50); assert.equal(clock.remaining, 0);
  const ops = Array.from({ length: 700 }, (_, i) => ({ op: i % 7 === 6 ? "TRANSFORM" : "DRAW_SHAPE", id: "p" + (i % 40), shape: "circulo", x: 40 + (i * 37) % 900, y: 40 + (i * 53) % 540, w: 40, color: "azul", turn: i }));
  const { scene: drawn } = free.composeDrawing("d", "larga", ops); assert.ok(drawn.objects.length <= 40); assert.deepEqual(scene.validateDrawing(drawn), []);
});

test("a long history is shortened without changing the drawing: same objects, same places, nothing erased comes back", () => {
  const rnd = kit.rng(3), all = []; let short = [];
  for (let i = 0; i < 900; i += 1) {
    const id = "o" + Math.floor(rnd() * 30), k = rnd(), op = k < 0.45 ? { op: "DRAW_SHAPE", id, shape: "rectangulo", x: 200 + rnd() * 600, y: 150 + rnd() * 330, w: 60, h: 40, color: "azul", turn: i } : k < 0.75 ? { op: "TRANSFORM", id, x: rnd() * 8 - 4, y: rnd() * 8 - 4, turn: i } : k < 0.85 ? { op: "ANIMATE", id, points: [[200 + rnd() * 600, 150 + rnd() * 330]], turn: i } : { op: "ERASE", id, turn: i };
    all.push(op); short = free.compactOps([...short, op]);
  }
  const A = free.composeDrawing("d", "x", all).scene, B = free.composeDrawing("d", "x", short).scene, where = (s) => Object.fromEntries(s.objects.map((o) => [o.id, kit.boxOf(o.hull).map((v) => Math.round(v))]));
  assert.ok(short.length < 130, String(short.length)); const a = where(A), b = where(B); assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort());
  for (const id of Object.keys(a)) a[id].forEach((v, i) => assert.ok(Math.abs(v - b[id][i]) <= 2, id));
});

test("«muéstrame otra vez cómo se forma» builds the drawing again from the part he names; a zoom or a new drawing do not", () => {
  const visuals = [{ id: "c1", title: "cell", zoomable: true, builds: true, parts: [{ id: "golgi", label: "Aparato de Golgi" }, { id: "nucleo", label: "Núcleo" }] }], ask = (m) => visual.resolveVisualCommand(m, visuals);
  assert.equal(ask("muéstrame otra vez cómo se forma").part, "otra-vez"); assert.equal(ask("repite el dibujo").part, "otra-vez"); assert.equal(ask("dibújalo de nuevo").part, "otra-vez");
  assert.equal(ask("muéstrame de nuevo cómo se dibuja el Golgi").part, "otra-vez:golgi"); assert.match(visual.visualCommandLine(ask("repite el dibujo")), /YA HECHO POR EL SISTEMA/);
  assert.equal(ask("acércate al núcleo").part, "nucleo"); assert.equal(ask("explícame otra vez"), null);
});

test("a circuit cannot lie: light, current and electrons exist only when the blade closes it, and electrons go against the current", async () => {
  const { circuitAt } = await import("../lib/ai/drawing/scenes/circuit.ts"), shown = (s, id) => s.objects.find((o) => o.id === id).strokes.some((st) => (st.o ?? 1) > 0.02);
  for (const t of [0, 0.4, 0.9]) for (const id of ["corriente", "electrones"]) assert.equal(shown(circuitAt(t), id), false, id + " at " + t);
  for (const id of ["corriente", "electrones"]) assert.equal(shown(circuitAt(1), id), true);
  const css = await (await import("node:fs/promises")).readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const shift = (name) => Number(new RegExp("@keyframes " + name + " \\{ to \\{ stroke-dashoffset: (-?[\\d.]+)").exec(css)[1]);
  assert.ok(shift("omx-live-forward") < 0 && shift("omx-live-back") > 0, "same path, opposite ways");
});
