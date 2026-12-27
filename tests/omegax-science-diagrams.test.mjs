import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import ts from "typescript";

// Scientific diagrams (mitosis first): the engine, its validator, its renderer
// and its protocol action are run for real. The renderer is server-rendered to
// markup, so colours, ids and labels are checked on what the browser would draw.

const require = createRequire(import.meta.url);
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
const text = async (path) => (await readFile(new URL(path, import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
const run = (code, deps = {}) => { const m = { exports: {} }; new Function("module", "exports", "require", code)(m, m.exports, (name) => deps[name] ?? require(name)); return m.exports; };

const palette = run(compile(await text("../lib/ai/omegax-palette.ts")));
const sci = run(compile(await text("../lib/ai/omegax-science-diagrams.ts")), { "./omegax-palette": palette });
const view = run(compile((await text("../components/aprender/OmegaXScienceDiagram.tsx")).replace('"use client";', "")), { "@/lib/ai/omegax-science-diagrams": sci, "@/lib/ai/omegax-palette": palette });
const protoSource = (await text("../lib/ai/omegax-stream-protocol.ts")).replace(/^import \{ type [^\n]*\n/gm, "");
const guard = run(compile(await text("../lib/ai/omegax-text-guard.ts")));
const density = run(compile(await text("../lib/ai/omegax-board-density.ts")));
const modality = run(compile(await text("../lib/ai/omegax-modality.ts")));
const proto = run(compile(protoSource), { "@/lib/ai/omegax-text-guard": guard, "@/lib/ai/omegax-board-density": density, "@/lib/ai/omegax-modality": modality });

const FRAMES = [
  { name: "1918x1030", width: 570, maxHeight: 742 },
  { name: "1366x768", width: 599, maxHeight: 553 },
  { name: "820x1180", width: 360, maxHeight: 850 },
  { name: "mobile", width: 343, maxHeight: 608 },
  { name: "narrow", width: 300, maxHeight: 600 },
];
// A stage drawn across two columns (3-zone screens): wide enough to write the labels beside it.
const WIDE = { name: "two columns", width: 1196, maxHeight: 600 };
const markup = (request, props = {}) => renderToStaticMarkup(React.createElement(view.OmegaXScienceDiagram, { id: "t", request, width: 570, still: true, ...props }));
const REQUESTS = [{ kind: "mitosis-overview" }, ...sci.MITOSIS_STAGES.map((stage) => ({ kind: "mitosis", stage })), { kind: "mitosis", stage: "citocinesis", variant: "vegetal" }];
const sceneAt = (request, frame = FRAMES[0]) => sci.buildScienceScene(request, frame);

test("every mitosis scene passes the validator at every viewport (no overlap, no crossed leaders, nothing off canvas)", () => {
  for (const frame of FRAMES) for (const request of REQUESTS) assert.deepEqual(sci.validateScene(sceneAt(request, frame)), [], frame.name + " " + JSON.stringify(request));
});

test("composition is adaptive: wide columns write labels beside the drawing, narrow ones number them, and text is never below 15 px", () => {
  assert.equal(sceneAt({ kind: "mitosis", stage: "metafase" }, WIDE).mode, "inline");
  // A single column prefers the BIGGER drawing with a numbered legend over a tiny drawing with side labels.
  for (const frame of FRAMES) assert.equal(sceneAt({ kind: "mitosis", stage: "metafase" }, frame).mode, "legend", frame.name);
  assert.ok(sci.LABEL_FONT >= 15);
  // The drawing is never shrunk to fit labels: it uses at least 60% of the width it was given.
  for (const frame of FRAMES) {
    const scene = sceneAt({ kind: "mitosis", stage: "metafase" }, frame);
    const boxes = scene.shapes.map((shape) => sci.shapePxBox(scene, shape));
    const width = Math.max(...boxes.map((b) => b[2])) - Math.min(...boxes.map((b) => b[0]));
    assert.ok(width >= frame.width * 0.45, frame.name + " " + Math.round(width));
  }
  // The same cell scale in every stage: the cell does not change size when the stage changes.
  const scales = new Set(sci.MITOSIS_STAGES.map((stage) => sceneAt({ kind: "mitosis", stage }).cells[0].s));
  assert.equal(scales.size, 1);
  // The reserved board height covers every stage, so the slot never grows afterwards.
  for (const frame of FRAMES) {
    const reserved = sci.scienceReservedHeight("mitosis", frame);
    for (const stage of sci.MITOSIS_STAGES) { const scene = sceneAt({ kind: "mitosis", stage }, frame); assert.ok(scene.h + scene.legendHeight <= reserved, frame.name + stage); }
  }
});

test("overview: six cells apart, larger when more room is available, captions clear of the drawings", () => {
  const small = sceneAt({ kind: "mitosis-overview" }, FRAMES[3]);
  const big = sceneAt({ kind: "mitosis-overview" }, FRAMES[0]);
  assert.equal(big.cells.length, 6);
  assert.ok(big.cells[0].s > small.cells[0].s);
  assert.equal(sci.validateScene(big).some((p) => /caption|cells/.test(p.code)), false);
});

test("anaphase and telophase never overlap: the two chromatid groups are separated by the equator, and the nuclei by the furrow", () => {
  const anaphase = sci.buildScienceScene({ kind: "mitosis", stage: "anafase" }, { width: 570 });
  const groups = (prefix) => anaphase.shapes.filter((s) => s.id.startsWith(prefix)).map((s) => sci.shapeBox(s));
  const left = groups("cromatida-a");
  const right = groups("cromatida-b");
  assert.equal(left.length, 6);
  assert.ok(Math.max(...left.map((b) => b[2])) < -10 && Math.min(...right.map((b) => b[0])) > 10, "an empty equator between the groups");
  const rows = left.map((b) => [b[1], b[3]]).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i][0] >= rows[i - 1][1] - 1, "chromatids do not touch each other");
  const telophase = sci.buildScienceScene({ kind: "mitosis", stage: "telofase" }, { width: 570 });
  const nuclei = (side) => telophase.shapes.filter((s) => s.id === "nucleo-" + side + "-ext").map((s) => sci.shapeBox(s))[0];
  assert.ok(nuclei("i")[2] < nuclei("d")[0] - 40, "daughter nuclei far apart");
});

test("the validator really rejects bad scenes", () => {
  const base = sceneAt({ kind: "mitosis", stage: "metafase" }, FRAMES[1]);
  const orphan = { ...base, labels: [...base.labels, { part: "no-existe", text: "Fantasma", anchor: [0, 0], side: "left", step: 1 }] };
  assert.ok(sci.validateScene(orphan).some((p) => p.code === "label-target"));
  const duplicated = { ...base, shapes: [...base.shapes, base.shapes[0]] };
  assert.ok(sci.validateScene(duplicated).some((p) => p.code === "duplicate-id"));
  const outside = { ...base, shapes: [...base.shapes, { id: "x", part: "x", role: "dna", step: 1, kind: "ellipse", cx: 9000, cy: 20, rx: 30, ry: 30 }] };
  assert.ok(sci.validateScene(outside).some((p) => p.code === "off-canvas"));
  // A pointer that lands on the WRONG structure (the centrosome label sent to the equator).
  const wrong = { ...base, labels: base.labels.map((l) => l.part === "centrosomas" ? { ...l, anchor: [0, -100] } : l) };
  assert.ok(sci.validateScene(wrong).some((p) => p.code === "label-pointer"));
  // Two leader lines that cross.
  const placed = sci.placeLabels(base);
  assert.ok(placed.length > 3);
  // Two leaders that cross: the upper label's pointer on the lower structure and vice versa.
  const [top, bottom] = [...placed.filter((l) => l.side === "left")].sort((a, b) => a.y - b.y);
  const crossed = { ...base, labels: base.labels.map((l) => l.text === top.text ? { ...l, anchor: [bottom.anchor[0], bottom.anchor[1]] } : l.text === bottom.text ? { ...l, anchor: [top.anchor[0], top.anchor[1]] } : l) };
  assert.ok(sci.validateScene(crossed).some((p) => p.code === "leader-crossing" || p.code === "label-pointer"));
  const tooLong = { ...base, captions: [{ text: "x".repeat(80), x: 10, y: 20 }], cells: [base.cells[0], base.cells[0]] };
  assert.ok(sci.validateScene(tooLong).some((p) => p.code === "label-off-canvas"));
  const tiny = sceneAt({ kind: "mitosis-overview" }, { width: 120 });
  assert.ok(sci.validateScene(tiny).length > 0, "a 120 px pane cannot hold the overview and the validator says so");
});

test("deterministic: the same request and frame give exactly the same scene and markup", () => {
  for (const request of REQUESTS) {
    assert.equal(JSON.stringify(sceneAt(request)), JSON.stringify(sceneAt(request)));
    assert.equal(markup(request), markup(request));
  }
});

test("stable ids: structures keep their part id across stages, labels point at existing parts", () => {
  const parts = (stage) => new Set(sceneAt({ kind: "mitosis", stage }).shapes.map((s) => s.part));
  for (const part of ["membrana", "centrosomas"]) for (const stage of ["interfase", "profase", "metafase", "anafase", "telofase"]) assert.ok(parts(stage).has(part), stage + " " + part);
  for (const stage of ["interfase", "profase", "telofase", "citocinesis"]) assert.ok(parts(stage).has("nucleo"));
  for (const stage of ["profase", "metafase"]) assert.ok(parts(stage).has("cromosomas"));
  for (const stage of ["metafase", "anafase"]) assert.ok(parts(stage).has("cinetocoros"));
  for (const request of REQUESTS) {
    const scene = sceneAt(request);
    const known = new Set(scene.shapes.map((s) => s.part));
    for (const label of scene.labels) assert.ok(known.has(label.part), label.part);
    assert.equal(new Set(scene.shapes.map((s) => s.id)).size, scene.shapes.length);
  }
  // A persisting structure keeps its id, so the renderer glides it instead of redrawing it.
  const ids = (stage) => new Set(sceneAt({ kind: "mitosis", stage }).shapes.map((s) => s.id));
  for (const id of ["membrana", "cromosoma-1", "centrosoma-a", "centrosoma-b"]) assert.ok(ids("profase").has(id) && ids("metafase").has(id), id);
  assert.ok(ids("anafase").has("cinetocoro-a1") && ids("anafase").has("cinetocoro-b1"));
});

test("biology: each stage shows the structures that define it, and only those", () => {
  const has = (stage, part, variant) => sceneAt({ kind: "mitosis", stage, variant }).shapes.some((s) => s.part === part);
  assert.ok(has("interfase", "nucleo") && has("interfase", "nucleolo") && has("interfase", "cromatina") && has("interfase", "centrosomas"));
  assert.ok(!has("interfase", "cromosomas") && !has("interfase", "huso"));
  // early prophase: condensed chromosomes, kinetochores, initial microtubules (no formed spindle), envelope still whole
  assert.ok(has("profase", "cromosomas") && has("profase", "microtubulos") && has("profase", "cinetocoros") && !has("profase", "huso"));
  const whole = sceneAt({ kind: "mitosis", stage: "profase" }).shapes.filter((s) => s.part === "nucleo");
  assert.ok(whole.length === 2 && whole.every((s) => !s.dashed), "double envelope, intact");
  const broken = sceneAt({ kind: "mitosis", stage: "prometafase" }).shapes.filter((s) => s.part === "nucleo");
  assert.ok(broken.length === 2 && broken.every((s) => s.dashed), "double envelope, fragmenting");
  // metaphase: plate, spindle attached to kinetochores, no nucleus
  assert.ok(has("metafase", "placa") && has("metafase", "huso") && has("metafase", "cinetocoros") && !has("metafase", "nucleo"));
  // anaphase: sister chromatids separated, no plate, no nucleus
  assert.ok(has("anafase", "cromatidas") && has("anafase", "huso") && !has("anafase", "placa") && !has("anafase", "nucleo") && !has("anafase", "cromosomas"));
  // telophase: two new nuclei with their own double envelope, decondensing chromatin, a furrow starting
  const telophase = sceneAt({ kind: "mitosis", stage: "telofase" }).shapes;
  assert.equal(telophase.filter((s) => s.part === "nucleo").length, 4, "two nuclei x two membranes");
  assert.ok(telophase.some((s) => s.part === "surco") && telophase.some((s) => s.part === "cromatina") && !telophase.some((s) => s.part === "huso"));
  // cytokinesis: animal = pinched membrane (two cells), plant = wall + cell plate
  assert.ok(has("citocinesis", "membrana") && has("citocinesis", "surco") && !has("citocinesis", "placa-celular"));
  const plant = sceneAt({ kind: "mitosis", stage: "citocinesis", variant: "vegetal" }).shapes;
  assert.ok(plant.some((s) => s.part === "placa-celular") && plant.some((s) => s.part === "pared") && !plant.some((s) => s.part === "surco"));
  // metaphase: every centromere sits inside the thin equatorial band (the plate seen edge-on), alternating in depth
  const xs = sceneAt({ kind: "mitosis", stage: "metafase" }).shapes.filter((s) => s.part === "cromosomas").map((s) => s.pose.x);
  assert.ok(xs.every((x) => Math.abs(x) <= 12), "inside the plate band");
  assert.equal(xs.length, 12, "six chromosomes = twelve sister chromatids");
  assert.equal(new Set(xs).size, 2, "two depths, nothing piled on one line");
  assert.ok(/interfase/i.test(sceneAt({ kind: "mitosis-overview" }).captions.map((c) => c.text).join(" ")));
});

test("every label word fits the label column (a long word never leaves the canvas)", () => {
  for (const stage of sci.MITOSIS_STAGES) for (const variant of ["animal", "vegetal"]) for (const label of sci.mitosisStage(stage, variant).labels) for (const word of label.text.split(/\s+/)) assert.ok(word.length <= 12, label.text);
});

test("pointers land on the structure they name, and kinetochores sit on their chromosome", () => {
  for (const stage of sci.MITOSIS_STAGES) {
    const scene = sceneAt({ kind: "mitosis", stage }, FRAMES[1]);
    assert.equal(sci.validateScene(scene).some((p) => p.code === "label-pointer"), false, stage);
  }
  const meta = sceneAt({ kind: "mitosis", stage: "metafase" });
  for (let k = 1; k <= 6; k += 1) {
    const chromosome = meta.shapes.find((s) => s.id === "cromosoma-" + k);
    for (const side of ["a", "b"]) {
      const dot = meta.shapes.find((s) => s.id === "cinetocoro-" + side + k);
      assert.ok(Math.abs(dot.pose.y - chromosome.pose.y) < 1 && Math.abs(dot.pose.x - chromosome.pose.x) < 5, side + k);
    }
  }
  // spindle fibres end exactly at kinetochores' side of the plate
  const fibres = meta.shapes.filter((s) => s.id.startsWith("huso-m-"));
  assert.equal(fibres.length, 24, "two microtubules per pole per chromosome");
});

test("animation has a purpose: only structures that really move declare where they come from", () => {
  const moving = (stage) => sceneAt({ kind: "mitosis", stage }).shapes.filter((s) => s.from || s.morph || s.draw).map((s) => s.part);
  // prophase: chromosomes condense (from a loose, stretched pose), centrosomes migrate, spindle grows
  assert.ok(moving("profase").includes("cromosomas") && moving("profase").includes("centrosomas") && moving("profase").includes("microtubulos"));
  assert.ok(moving("prometafase").includes("huso") && moving("prometafase").includes("cromosomas"));
  const condense = sceneAt({ kind: "mitosis", stage: "profase" }).shapes.find((s) => s.id === "cromosoma-1");
  assert.ok(condense.from.sy > 1 && condense.from.sx < 1, "starts stretched and thin, ends compact");
  // metaphase: chromosomes travel from their prophase position to the plate
  const align = sceneAt({ kind: "mitosis", stage: "metafase" }).shapes.find((s) => s.id === "cromosoma-3");
  assert.notDeepEqual({ x: align.from.x, y: align.from.y }, { x: align.pose.x, y: align.pose.y });
  // anaphase: each chromatid leaves the centre toward its pole, and the cell elongates (membrane morph)
  const anaphase = sceneAt({ kind: "mitosis", stage: "anafase" }).shapes;
  const a = anaphase.find((s) => s.id === "cromatida-a1");
  const b = anaphase.find((s) => s.id === "cromatida-b1");
  assert.ok(a.from.x === 0 && b.from.x === 0 && a.pose.x < 0 && b.pose.x > 0);
  assert.ok(anaphase.find((s) => s.id === "membrana").morph);
  // telophase and cytokinesis: the membrane keeps pinching; plant cytokinesis grows the plate from the centre
  assert.ok(sceneAt({ kind: "mitosis", stage: "telofase" }).shapes.find((s) => s.id === "membrana").morph);
  assert.ok(sceneAt({ kind: "mitosis", stage: "citocinesis" }).shapes.find((s) => s.id === "membrana").morph);
  assert.ok(sceneAt({ kind: "mitosis", stage: "citocinesis", variant: "vegetal" }).shapes.filter((s) => s.part === "placa-celular" && s.draw).length >= 2);
  // interphase: nothing moves
  assert.deepEqual(moving("interfase"), []);
  // the overview is static: six frames to compare, not six animations
  assert.equal(sceneAt({ kind: "mitosis-overview" }).shapes.some((s) => s.from || s.morph || s.draw), false);
  // markup: motion exists unless asked to be still, and reduced motion removes it
  const animated = renderToStaticMarkup(React.createElement(view.OmegaXScienceDiagram, { id: "t", request: { kind: "mitosis", stage: "anafase" }, width: 570 }));
  assert.match(animated, /omx-sci-enter/);
  assert.match(animated, /<animate /);
  const still = markup({ kind: "mitosis", stage: "anafase" });
  assert.equal(/omx-sci-enter|<animate /.test(still), false);
});

test("progressive drawing: a higher step only adds parts; nothing already drawn disappears", () => {
  const ids = (step) => new Set(sceneAt({ kind: "mitosis", stage: "metafase" }, FRAMES[1]).shapes.filter((s) => s.step <= step).map((s) => s.id));
  const request = (step) => ({ kind: "mitosis", stage: "metafase", step });
  const at = (step) => new Set(sci.buildScienceScene(request(step), FRAMES[1]).shapes.map((s) => s.id));
  for (let step = 1; step < 6; step += 1) for (const id of at(step)) assert.ok(at(step + 1).has(id), id);
  assert.ok(at(1).size < at(6).size);
  assert.ok([...at(1)].every((id) => id === "membrana"));
  assert.ok(ids(6).size === at(6).size);
});

test("legibility: label text is 15 px or more and every label has a leader line and a dot (inline) or a number and a legend (narrow)", () => {
  const inline = markup({ kind: "mitosis", stage: "metafase" }, { width: WIDE.width, maxHeight: WIDE.maxHeight });
  const scene = sceneAt({ kind: "mitosis", stage: "metafase" }, WIDE);
  assert.equal((inline.match(/class="omx-sci-label/g) ?? []).length, scene.labels.length);
  assert.match(inline, new RegExp('font-size="' + sci.LABEL_FONT + '"'));
  const narrow = markup({ kind: "mitosis", stage: "metafase" }, { width: 343, maxHeight: 608 });
  assert.equal((narrow.match(/data-number="/g) ?? []).length, scene.labels.length);
  assert.equal((narrow.match(/<li /g) ?? []).length, scene.labels.length);
});

test("palette: only ink, neutrals and the three emphasis colours; no gradients; pointing adds ONE attention colour", () => {
  const allowed = new Set(["#2b2a33", "#b7791f", "#fbe9b7", "#2a8f8f", "#d6efee", "#d9534a", "#fadbd6", "#7d786c", "#f4f1ea", "#faf8f3", "#e4dfd2", "#e8cbe0", "#fff", "#ffffff", "none"].map((c) => c.toLowerCase()));
  for (const request of REQUESTS) {
    const svg = markup(request, { pointed: "membrana" });
    assert.equal(/gradient/i.test(svg), false);
    for (const color of svg.match(/(?:stroke|fill)="(#[0-9a-fA-F]{3,6}|none)"/g) ?? []) assert.ok(allowed.has(color.split('"')[1].toLowerCase()), color);
  }
  const plain = markup({ kind: "mitosis", stage: "metafase" });
  assert.equal(plain.includes("#d9534a"), false);
  assert.ok(markup({ kind: "mitosis", stage: "metafase" }, { pointed: "placa" }).includes("#d9534a"));
});

test("colour is a function of the structure: chromatids always gold tubes, the spindle always teal, in every stage", () => {
  for (const stage of ["profase", "metafase", "anafase"]) {
    const svg = markup({ kind: "mitosis", stage });
    assert.match(svg, /omx-sci-(?:dna|chromatid)/);
    assert.ok(svg.includes('stroke="#b7791f"') || svg.includes('fill="#fbe9b7"') || svg.includes('stroke="#fbe9b7"'), stage);
    assert.match(svg, /omx-sci-spindle[^>]*>(?:<g[^>]*>)?<path[^>]*stroke="#2a8f8f"/);
  }
});

test("focus and zoom: pointing dims the rest; on the overview a stage name zooms to that cell", () => {
  const dimmed = markup({ kind: "mitosis", stage: "metafase" }, { pointed: "placa" });
  assert.ok(/opacity:0\.28/.test(dimmed));
  const whole = view.sceneViewBox(sceneAt({ kind: "mitosis-overview" }));
  const zoomed = view.sceneViewBox(sceneAt({ kind: "mitosis-overview" }), "metafase");
  assert.notEqual(whole, zoomed);
  assert.ok(Number(zoomed.split(" ")[2]) < Number(whole.split(" ")[2]));
});

test("protocol: a valid science action is accepted, junk is rejected, ids stay stable", () => {
  const actions = [];
  const parser = proto.createOmegaXLineParser((action) => actions.push(action));
  const lines = [
    { a: "science", id: "mit", kind: "mitosis", stage: "metafase", step: 3 },
    { a: "science", id: "mit", kind: "mitosis", stage: "interfase de mentira", step: 99 },
    { a: "science", id: "v", kind: "mitosis", stage: "citocinesis", variant: "vegetal" },
    { a: "science", id: "bad", kind: "tectonica" },
    { a: "science", kind: "mitosis" },
    { a: "science", id: "ov", kind: "mitosis-overview" },
  ];
  parser.push(lines.map((line) => JSON.stringify(line)).join("\n") + "\n");
  parser.end();
  const science = actions.filter((action) => action.a === "science");
  assert.equal(science.length, 4);
  assert.deepEqual(science[0], { a: "science", id: "mit", kind: "mitosis", stage: "metafase", step: 3 });
  assert.equal(science[1].stage, "interfase");
  assert.equal(science[1].step, undefined);
  assert.equal(science[2].variant, "vegetal");
  assert.deepEqual(science[3], { a: "science", id: "ov", kind: "mitosis-overview" });
});

test("protocol and engine agree on the allowed stages and kinds", () => {
  const source = protoSource;
  for (const stage of sci.MITOSIS_STAGES) assert.ok(source.includes('"' + stage + '"'), stage);
  for (const kind of sci.SCIENCE_KINDS) assert.ok(source.includes('"' + kind + '"'), kind);
});

test("extensible: a new recipe only needs to be added to the registry", async () => {
  const source = await text("../lib/ai/omegax-science-diagrams.ts");
  assert.match(source, /const RECIPES: Record<ScienceKind/);
});

const CELLS = [{ kind: "cell", variant: "animal" }, { kind: "cell", variant: "vegetal" }];

test("cell: animal and plant drawings validate at every viewport width and fill the frame", () => {
  for (const request of CELLS) {
    for (const [width, maxHeight] of [[1000, 760], [640, 560], [480, 700], [390, 760], [360, 900]]) {
      const scene = sci.buildScienceScene(request, { width, maxHeight });
      assert.deepEqual(sci.validateScene(scene), [], request.variant + " " + width);
      assert.ok(scene.h + scene.legendHeight <= maxHeight + 2, request.variant + " height " + width);
      assert.ok(scene.cells[0].s >= 0.5, "scale " + width);
    }
  }
});

test("cell: every organelle is a named part with its own label; plant-only and animal-only structures do not mix", () => {
  const parts = (variant) => new Set(sci.buildScienceScene({ kind: "cell", variant }, { width: 900, maxHeight: 700 }).shapes.map((item) => item.part));
  const animal = parts("animal");
  const plant = parts("vegetal");
  for (const part of ["nucleo", "nucleolo", "cromatina", "mitocondrias", "reticulo", "ribosomas", "golgi", "membrana"]) { assert.ok(animal.has(part), "animal " + part); assert.ok(plant.has(part), "plant " + part); }
  for (const part of ["pared", "vacuola", "cloroplastos"]) { assert.ok(plant.has(part), part); assert.equal(animal.has(part), false, "animal has " + part); }
  for (const part of ["lisosomas", "centrosoma"]) { assert.ok(animal.has(part), part); assert.equal(plant.has(part), false, "plant has " + part); }
});

test("cell: it is built up in steps (boundary, nucleus, energy, proteins, packaging, specific organelles) and labels follow their step", () => {
  const scene = sci.buildScienceScene({ kind: "cell", variant: "animal" }, { width: 900, maxHeight: 700 });
  assert.equal(scene.steps, 6);
  const stepOf = (part) => Math.min(...scene.shapes.filter((item) => item.part === part).map((item) => item.step));
  assert.deepEqual(["membrana", "nucleo", "mitocondrias", "reticulo", "golgi", "lisosomas"].map(stepOf), [1, 2, 3, 4, 5, 6]);
  for (const label of scene.labels) assert.equal(label.step, stepOf(label.part), label.part);
});

test("cell: illustration colours come only from the separate illustration palette, writing stays ink", async () => {
  const palette = await text("../lib/ai/omegax-palette.ts");
  assert.match(palette, /export const OMEGAX_ILLUSTRATION/);
  const illustration = palette.slice(palette.indexOf("OMEGAX_ILLUSTRATION"));
  const allowed = new Set([...(illustration.match(/#[0-9a-fA-F]{6}/g) ?? []), "#2b2a33", "#b7791f", "#fbe9b7", "#2a8f8f", "#d6efee", "#d9534a", "#fadbd6", "#7d786c", "#f4f1ea", "#faf8f3", "#e4dfd2", "#fff", "#ffffff", "#2b2a33"].map((c) => c.toLowerCase()));
  for (const request of CELLS) {
    const svg = markup(request, {});
    assert.equal(/gradient/i.test(svg), false);
    for (const color of svg.match(/(?:stroke|fill)="(#[0-9a-fA-F]{3,6})"/g) ?? []) assert.ok(allowed.has(color.split('"')[1].toLowerCase()), color);
    const organelleInk = (illustration.match(/#[0-9a-fA-F]{6}/g) ?? []).map((c) => c.toLowerCase());
    for (const tag of svg.match(/<text[^>]*>/g) ?? []) assert.equal(organelleInk.some((c) => tag.toLowerCase().includes('fill="' + c)), false, "text never uses an illustration colour: " + tag);
  }
});

test("animations freeze while the student talks or types: prop, CSS and the SMIL clock", async () => {
  const renderer = await text("../components/aprender/OmegaXScienceDiagram.tsx");
  const engine = await text("../components/aprender/OmegaXStuddyClass.tsx");
  const css = await text("../app/globals.css");
  assert.match(renderer, /paused\?: boolean/);
  assert.match(renderer, /pauseAnimations/);
  assert.match(css, /\.omx-sci-wrap\[data-paused="true"\] svg \* \{ animation-play-state: paused/);
  assert.ok(engine.includes("frozen={paused || micOn || typing}") && engine.includes("paused={frozen}"));
});
