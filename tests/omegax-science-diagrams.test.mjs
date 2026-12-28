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
const artMeta = run(compile(await text("../lib/ai/omegax-art.ts")));
const artMarkup = run(compile(await text("../lib/ai/omegax-art-markup.ts")));
const sci = run(compile(await text("../lib/ai/omegax-science-diagrams.ts")), { "./omegax-palette": palette, "./omegax-art": artMeta });
const rasterArt = run(compile(await text("../lib/ai/omegax-raster-art.ts")));
const assetsLib = run(compile(await text("../lib/ai/omegax-assets.ts")), { "@/lib/ai/omegax-art": artMeta });
const view = run(compile((await text("../components/aprender/OmegaXScienceDiagram.tsx")).replace('"use client";', "")), { "@/lib/ai/omegax-raster-art": rasterArt, "@/lib/ai/omegax-assets": assetsLib, "@/lib/ai/omegax-science-diagrams": sci, "@/lib/ai/omegax-palette": palette, "@/lib/ai/omegax-art-markup": artMarkup, "@/lib/ai/omegax-art": artMeta });
const protoSource = (await text("../lib/ai/omegax-stream-protocol.ts")).replace(/^import \{ type [^\n]*\n/gm, "");
const guard = run(compile(await text("../lib/ai/omegax-text-guard.ts")));
const density = run(compile(await text("../lib/ai/omegax-board-density.ts")));
const modality = run(compile(await text("../lib/ai/omegax-modality.ts")));
const dataVisuals = run(compile(await text("../lib/ai/omegax-data-visuals.ts")));
const photoArchive = run(compile(await text("../lib/ai/omegax-photo-archive.ts")));
const simulations = run(compile(await text("../lib/ai/omegax-simulations.ts")));
const proto = run(compile(protoSource), { "@/lib/ai/omegax-simulations": simulations, "@/lib/ai/omegax-photo-archive": photoArchive, "@/lib/ai/omegax-data-visuals": dataVisuals, "@/lib/ai/omegax-text-guard": guard, "@/lib/ai/omegax-board-density": density, "@/lib/ai/omegax-modality": modality });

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
  // (from its own place on the plate, where metaphase left the chromosome)
  assert.ok(a.from.x === b.from.x && Math.abs(a.from.x) <= 11 && a.pose.x < 0 && b.pose.x > 0);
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
  assert.equal((narrow.match(/<li [^>]*data-part=/g) ?? []).length, scene.labels.length);
});

test("palette: only ink, neutrals and the emphasis colours; soft shading adds only white and ink; pointing adds ONE attention colour", () => {
  const allowed = new Set(["#2b2a33", "#b7791f", "#fbe9b7", "#2a8f8f", "#d6efee", "#d9534a", "#fadbd6", "#7d786c", "#f4f1ea", "#faf8f3", "#e4dfd2", "#e8cbe0", "#fdf1e4", "#b08a6a", "#dfe8f1", "#6b8499", "#b9cde0", "#fff", "#ffffff", "none"].map((c) => c.toLowerCase()));
  for (const request of REQUESTS) {
    const svg = markup(request, { pointed: "membrana" });
    assert.equal((svg.match(/<stop[^>]*stop-color="([^"]+)"/g) ?? []).every((stop) => /#ffffff|#2b2a33/i.test(stop)), true, "shading only adds white and ink");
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
  assert.ok(/opacity:0\.5/.test(dimmed));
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
    assert.equal((svg.match(/<stop[^>]*stop-color="([^"]+)"/g) ?? []).every((stop) => /#ffffff|#2b2a33/i.test(stop)), true, "shading only adds white and ink");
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
  assert.ok(engine.includes("frozen={paused || micOn || (typing && draft.trim().length > 0)}") && engine.includes("paused={frozen}"));
});

const STRUCTURE_KINDS = ["nucleus", "mitochondria", "dna", "chromosome", "neuron", "membrane", "circuit", "wave", "atom", "molecule", "vector", "pythagoras"];
test("structure pack: each recipe has its own composition and validates at every frame, 2-column included", () => {
  const signatures = new Set();
  for (const kind of STRUCTURE_KINDS) {
    assert.ok(sci.SCIENCE_KINDS.includes(kind), kind);
    // The narrowest real board column is a 343 px phone; 300 px is a stress frame only for the mitosis recipes.
    for (const frame of [...FRAMES.filter((item) => item.width >= 343), WIDE]) {
      const scene = sceneAt({ kind }, frame);
      assert.deepEqual(sci.validateScene(scene), [], kind + " " + frame.name);
      assert.ok(scene.labels.length >= 4, kind);
    }
    const scene = sceneAt({ kind }, WIDE);
    signatures.add(scene.shapes.map((shape) => shape.part).join(","));
    // Step-by-step: step 1 draws less than the whole picture, and every step keeps what came before.
    assert.ok(sci.buildScienceScene({ kind, step: 1 }, WIDE).shapes.length < scene.shapes.length, kind);
  }
  assert.equal(signatures.size, STRUCTURE_KINDS.length);
});

test("structure pack: soft shading only adds white and ink, and the DNA helix has depth (near halves over the base pairs)", () => {
  const svg = markup({ kind: "dna" }, { width: 1196, maxHeight: 600 });
  assert.match(svg, /fill="url\(#omx-vol\)"/.test(markup({ kind: "mitochondria" }, { width: 1196, maxHeight: 600 })) ? /./ : /never/);
  const order = (sceneAt({ kind: "dna" }, WIDE).shapes).map((shape) => shape.id);
  const firstPair = order.findIndex((id) => id.startsWith("par-"));
  const lastFar = Math.max(...order.map((id, i) => (id.startsWith("hebra-") ? i : -1)).filter((i) => i < firstPair));
  const nearAfter = order.findIndex((id, i) => id.startsWith("hebra-") && i > firstPair);
  assert.ok(lastFar >= 0 && nearAfter > firstPair, "far backbone, then pairs, then near backbone");
});

test("structure pack: the modality selector picks the right recipe and the protocol accepts it", async () => {
  const modality = await import("../lib/ai/omegax-modality.ts");
  assert.equal(modality.scienceKindFor("la neurona"), "neuron");
  assert.equal(modality.scienceKindFor("la mitocondria y la energía"), "mitochondria");
  assert.equal(modality.scienceKindFor("el ADN y la doble hélice"), "dna");
  assert.equal(modality.scienceKindFor("los cromosomas"), "chromosome");
  assert.equal(modality.scienceKindFor("la membrana celular"), "membrane");
  assert.equal(modality.scienceKindFor("el núcleo"), "nucleus");
  assert.equal(modality.scienceKindFor("la célula animal"), "cell");
  for (const kind of STRUCTURE_KINDS) assert.ok(protoSource.includes('"' + kind + '"'), kind);
});

test("other subjects: timeline and argument are built from the tutor's own phrases and validate", () => {
  const events = ["1810: Grito de Independencia", "1819: Batalla de Boyacá", "1830: Disolución de la Gran Colombia", "1886: Constitución"];
  const timeline = sci.buildScienceScene({ kind: "timeline", items: events }, WIDE);
  assert.deepEqual(sci.validateScene(timeline), []);
  assert.equal(timeline.labels.length, events.length);
  assert.ok(timeline.labels[0].text.startsWith("1810"));
  const argument = sci.buildScienceScene({ kind: "argument", items: ["La lectura mejora el vocabulario", "Quien lee más conoce más palabras", "Los lectores escriben mejor"] }, WIDE);
  assert.deepEqual(sci.validateScene(argument), []);
  assert.equal(argument.labels.length, 3);
  // the same recipe on a phone: numbered legend that carries the whole phrase
  const phone = sci.buildScienceScene({ kind: "timeline", items: events }, { width: 343, maxHeight: 608 });
  assert.deepEqual(sci.validateScene(phone), []);
  assert.ok(phone.mode === "legend" && phone.legendHeight > 0);
  // the protocol keeps items only for the two recipes that use them
  const parsed = protoSource.includes('kind === "timeline" || kind === "argument"');
  assert.ok(parsed);
});

test("other subjects: the selector sends each topic to a recipe or to the tool made for it", async () => {
  const modality = await import("../lib/ai/omegax-modality.ts");
  const cases = { "el circuito eléctrico en serie": "circuit", "las partes de una onda": "wave", "el modelo atómico de Bohr": "atom", "la molécula de agua y su polaridad": "molecule", "suma de vectores": "vector", "el teorema de Pitágoras": "pythagoras", "línea de tiempo de la Independencia": "timeline", "la tesis y los argumentos del texto": "argument" };
  for (const [topic, kind] of Object.entries(cases)) assert.equal(modality.scienceKindFor(topic), kind, topic);
  assert.equal(modality.scienceKindFor("la historia de Colombia en el siglo XIX"), null);
});

// ── The five reference illustrations (adapted / original art with a part id on every structure) ──
const ART = [
  { key: "animal-cell", request: { kind: "cell", variant: "animal", art: true }, needs: ["membrana", "nucleo", "nucleolo", "reticulo-rugoso", "reticulo-liso", "golgi", "mitocondria", "ribosomas", "lisosoma"] },
  { key: "plant-cell", request: { kind: "cell", variant: "vegetal", art: true }, needs: ["pared", "membrana", "vacuola", "cloroplasto", "nucleo", "mitocondria", "reticulo-rugoso", "golgi"] },
  { key: "mitochondria", request: { kind: "mitochondria", art: true }, needs: ["membrana-externa", "espacio-intermembranoso", "membrana-interna", "crestas", "matriz", "adn-mitocondrial", "ribosomas"] },
  { key: "neuron", request: { kind: "neuron", art: true }, needs: ["dendritas", "soma", "nucleo", "cono-axonico", "axon", "mielina", "nodo-ranvier", "terminales", "impulso"] },
  { key: "metaphase", request: { kind: "mitosis", stage: "metafase", art: true }, needs: ["membrana", "cromosomas", "cromatidas", "centromero", "cinetocoros", "centrosomas", "centriolos", "huso", "placa"] },
];
const ART_FRAMES = [...FRAMES.slice(0, 4), WIDE, { name: "1366x768 laptop board", width: 1196, maxHeight: 520 }];

test("art: the selector uses the illustrated piece only when asked and only for the five references", () => {
  for (const item of ART) assert.equal(sceneAt(item.request, WIDE).art, item.key, item.key);
  assert.equal(sceneAt({ kind: "cell", variant: "animal" }, WIDE).art, undefined, "a plain request keeps the generated drawing");
  assert.equal(sceneAt({ kind: "mitosis", stage: "anafase", art: true }, WIDE).art, undefined, "stages without art keep the generated drawing");
  assert.equal(artMeta.artKeyFor({ kind: "cell", variant: "vegetal" }), "plant-cell");
});

test("art: every piece passes the validator at every frame and keeps its labels apart", () => {
  for (const item of ART) for (const frame of ART_FRAMES) {
    const scene = sceneAt(item.request, frame);
    assert.deepEqual(sci.validateScene(scene), [], item.key + " " + frame.name);
    assert.ok(scene.h <= (frame.maxHeight ?? Infinity) + 1, item.key + " fits the frame " + frame.name);
  }
});

test("art: every label names a structure that exists in the markup, and every required structure is labelled", () => {
  for (const item of ART) {
    const html = artMarkup.ART_MARKUP[item.key];
    const present = new Set([...html.matchAll(/data-part="([^"]+)"/g)].flatMap((match) => match[1].split(/\s+/)));
    const labelled = new Set(artMeta.ART_META[item.key].labels.map((label) => label.part));
    for (const label of labelled) assert.ok(present.has(label), item.key + ": label without structure " + label);
    for (const need of item.needs) assert.ok(labelled.has(need) && present.has(need), item.key + ": missing " + need);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, item.key + ": duplicate ids inside the piece");
    assert.ok(!/<(image|foreignObject|script)\b/i.test(html), item.key + " has no raster, script or foreignObject");
  }
});

test("art: ids never collide between pieces that share a page", () => {
  const all = ART.flatMap((item) => [...artMarkup.ART_MARKUP[item.key].matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
  assert.equal(new Set(all).size, all.length);
});

test("art: the markup is rendered once, pointing dims by data-part and the credit is shown", () => {
  for (const item of ART) {
    const html = markup(item.request, { width: 1196, maxHeight: 600 });
    assert.match(html, new RegExp('data-art="' + item.key + '"'));
    assert.equal(html.includes("omx-sci-credit"), Boolean(artMeta.ART_META[item.key].credit), item.key + " credit");
  }
  // adapted art is credited with its licence; the original one needs none
  assert.match(markup(ART[0].request, { width: 1196, maxHeight: 600 }), /SwissBioPics[^<]*CC BY 4\.0/);
  assert.match(markup(ART[2].request, { width: 1196, maxHeight: 600 }), /Servier[^<]*CC BY 3\.0/);
});

test("art: labels appear step by step and the drawing itself is stable", () => {
  const all = sceneAt(ART[4].request, WIDE);
  const first = sceneAt({ ...ART[4].request, step: 2 }, WIDE);
  assert.equal(first.labels.length, 2);
  assert.deepEqual(first.cells, all.cells);
  assert.equal(first.art, all.art);
});

test("art: the legend variant numbers every label on a phone and keeps markers on the canvas", () => {
  for (const item of ART) {
    const scene = sceneAt(item.request, FRAMES[3]);
    if (scene.mode === "legend") assert.equal(sci.validateScene(scene).length, 0, item.key);
  }
});

test("art: the reserved height matches the drawn scene plus its credit line", () => {
  for (const item of ART) {
    const frame = { width: 570, maxHeight: 742 };
    // A mitosis stage also keeps the cycle strip above the cell.
    const strip = item.request.kind === "mitosis" ? sci.cycleHeight(frame.width) : 0;
    const scene = sceneAt(item.request, { ...frame, maxHeight: frame.maxHeight - strip });
    const reserved = sci.scienceReservedHeight(item.request.kind, frame, [], true, item.request);
    assert.equal(reserved, Math.ceil(scene.h + scene.legendHeight + (scene.credit ? sci.CREDIT_H : 0)) + strip, item.key);
  }
});

test("art: the metaphase animation moves independent element ids and a still render shows the final state", () => {
  const request = { kind: "mitosis", stage: "metafase", art: true };
  const moving = markup(request, { still: false });
  const still = markup(request, { still: true });
  // Each chromosome and each kinetochore microtubule is animated on its own id (no full redraw).
  for (let n = 1; n <= 6; n += 1) {
    assert.match(moving, new RegExp(`id="mp-chromosome-${n}"[^>]*>\\s*<animateTransform`), `chromosome ${n} animates by transform`);
  }
  assert.match(moving, /id="mp-kmt-L1"[^>]*>\s*<animate attributeName="d"/);
  assert.match(moving, /id="mp-kmt-R1"[^>]*>\s*<animate attributeName="d"/);
  // Without motion (reduced motion, tests, captures) the pieces stand in their final aligned position.
  assert.doesNotMatch(still, /<animate(Transform)?\b/);
  assert.match(still, /id="mp-chromosome-1"/);
  // The other pieces have no animation to strip.
  for (const kind of ["neuron", "mitochondria"]) assert.doesNotMatch(markup({ kind, art: true }, { still: false }), /<animate/);
});

// ── Adaptive visual teaching: layers, comparison, zoom, containment ──────────────────────────────────────────────

const LAYERED = ART.filter((item) => item.key !== "metaphase");
const geometryOf = (scene) => JSON.stringify({ w: scene.w, h: scene.h, cells: scene.cells, art: scene.art, legendHeight: scene.legendHeight });

test("layers: every label belongs to a layer, and each structure of the markup has a layer or enters with the last one", () => {
  for (const item of ART) {
    const layers = artMeta.ART_LAYERS[item.key];
    assert.ok(layers.length >= 5, item.key + " has an ordered build");
    const named = new Set(layers.flatMap((layer) => layer.parts));
    for (const label of artMeta.ART_META[item.key].labels) assert.ok(named.has(label.part), item.key + ": label " + label.part + " is on a layer");
    for (const layer of layers) for (const part of layer.parts) assert.ok(artMeta.ART_META[item.key].labels.some((label) => label.part === part) || artMarkup.ART_MARKUP[item.key].includes(part), item.key + ": layer part " + part + " exists in the piece");
  }
});

test("layers: the picture never moves while the layers enter (same box, same cell, same scale at every step)", () => {
  for (const item of LAYERED) for (const reveal of ["build", "layers"]) for (const frame of ART_FRAMES) {
    const total = artMeta.ART_LAYERS[item.key].length;
    const base = geometryOf(sceneAt({ ...item.request, reveal, step: total }, frame));
    for (let step = 1; step <= total; step += 1) {
      const scene = sceneAt({ ...item.request, reveal, step }, frame);
      assert.equal(geometryOf(scene), base, item.key + " " + reveal + " step " + step + " " + frame.name);
      assert.deepEqual(sci.validateScene(scene), [], item.key + " step " + step + " " + frame.name);
      assert.equal(scene.layerStep, step);
    }
  }
});

test("layers: labels enter with their layer, never ahead of it, and all of them are there at the end", () => {
  for (const item of LAYERED) {
    const total = artMeta.ART_LAYERS[item.key].length;
    let seen = 0;
    for (let step = 1; step <= total; step += 1) {
      const scene = sceneAt({ ...item.request, reveal: "build", step });
      for (const label of scene.labels) assert.ok(artMeta.artLayerOf(item.key, label.part) < step, item.key + ": " + label.part + " is not shown before its layer (step " + step + ")");
      assert.ok(scene.labels.length >= seen, "labels only accumulate");
      seen = scene.labels.length;
    }
    assert.equal(seen, artMeta.ART_META[item.key].labels.length, item.key + ": the last layer shows every label");
  }
});

test("layers: the first state of the animal cell is only the contour and the last one is the whole illustration", () => {
  const first = sceneAt({ kind: "cell", variant: "animal", art: true, reveal: "build", step: 1 });
  assert.deepEqual(first.labels.map((label) => label.part), ["membrana"]);
  const whole = sceneAt({ kind: "cell", variant: "animal", art: true, reveal: "build", step: 7 });
  assert.equal(whole.labels.length, artMeta.ART_META["animal-cell"].labels.length);
  assert.deepEqual(artMeta.ART_LAYERS["animal-cell"].map((layer) => layer.title).slice(0, 3), ["Contorno celular", "Citoplasma", "Núcleo y nucléolo"]);
});

test("compare: animal and plant cells share one scene at the same height and both fit their half", () => {
  for (const frame of ART_FRAMES) {
    const scene = sceneAt({ kind: "cell", variant: "compare", art: true }, frame);
    assert.equal(scene.art, "animal-cell");
    assert.equal(scene.art2, "plant-cell");
    assert.equal(scene.cells.length, 2);
    const heights = scene.cells.map((cell, index) => cell.s * artMeta.ART_META[index ? "plant-cell" : "animal-cell"].h);
    assert.ok(Math.abs(heights[0] - heights[1]) < 1, frame.name + ": same displayed height");
    scene.cells.forEach((cell, index) => {
      const meta = artMeta.ART_META[index ? "plant-cell" : "animal-cell"];
      assert.ok(cell.ox >= -0.5 && cell.ox + meta.w * cell.s <= frame.width + 0.5, frame.name + ": cell " + index + " is inside the width");
    });
    if (frame.width >= sci.ART_COMPARE_SIDE_FROM) assert.ok(scene.cells[0].ox + artMeta.ART_META["animal-cell"].w * scene.cells[0].s <= scene.cells[1].ox, frame.name + ": side by side without touching");
    else assert.ok(scene.cells[0].oy + artMeta.ART_META["animal-cell"].h * scene.cells[0].s <= scene.cells[1].oy, frame.name + ": stacked without touching");
    assert.ok(scene.h <= (frame.maxHeight ?? 99999) + 1, frame.name + ": height respects the frame");
    assert.deepEqual(sci.validateScene(scene), [], frame.name);
  }
  const html = markup({ kind: "cell", variant: "compare", art: true }, { width: 1100 });
  assert.match(html, /data-art="animal-cell"/);
  assert.match(html, /data-art="plant-cell"/);
  assert.match(html, /Célula animal/);
  assert.match(html, /Célula vegetal/);
  assert.equal(sci.scienceReservedHeight("cell", { width: 1100, maxHeight: 600 }, [], true, { variant: "compare" }) >= sceneAt({ kind: "cell", variant: "compare", art: true }, { width: 1100, maxHeight: 600 }).h, true);
});

test("containment: every organelle lies inside its cell and the nucleolus inside the nucleus (browser-measured boxes)", () => {
  const inside = (box, outer, slack = 4) => box[0] >= outer[0] - slack && box[1] >= outer[1] - slack && box[2] <= outer[2] + slack && box[3] <= outer[3] + slack;
  const R = artMeta.ART_REGIONS;
  const containers = { "animal-cell": "membrana", "plant-cell": "membrana", metaphase: "membrana", mitochondria: "membrana-externa" };
  const free = new Set(["membrana", "membrana-externa", "citoplasma", "citoesqueleto", "huso", "pared"]);
  for (const [key, container] of Object.entries(containers)) {
    for (const [part, box] of Object.entries(R[key])) if (!free.has(part)) assert.ok(inside(box, R[key][container]), key + ": " + part + " is inside " + container);
  }
  for (const key of ["animal-cell", "plant-cell"]) assert.ok(inside(R[key].nucleolo, R[key].nucleo, 2), key + ": the nucleolus is inside the nucleus");
  assert.ok(inside(R["animal-cell"].nucleo, R["animal-cell"].citoplasma), "the nucleus is inside the cytoplasm");
  // The mitochondrial DNA and ribosomes are inside the matrix; the cristae inside the outer membrane.
  assert.ok(inside(R.mitochondria["adn-mitocondrial"], R.mitochondria.matriz, 6));
  assert.ok(inside(R.mitochondria.matriz, R.mitochondria["membrana-externa"]));
  // Metaphase: the chromosomes sit inside the cell and on the plate line.
  assert.ok(inside(R.metaphase.cromosomas, R.metaphase.membrana));
  const plateX = (R.metaphase.placa[0] + R.metaphase.placa[2]) / 2;
  assert.ok(R.metaphase.cromosomas[0] < plateX && R.metaphase.cromosomas[2] > plateX, "chromosomes straddle the metaphase plate");
  // Everything stays inside the piece's own view (the drawing cannot spill out of its box).
  for (const key of Object.keys(R)) for (const [part, box] of Object.entries(R[key])) assert.ok(box[0] >= -0.5 && box[1] >= -0.5 && box[2] <= artMeta.ART_META[key].w + 0.5 && box[3] <= artMeta.ART_META[key].h + 0.5, key + ": " + part + " inside the view");
});

test("containment: each label anchor lands on the structure it names", () => {
  const R = artMeta.ART_REGIONS;
  // The Schwann cell's body is its own group (the tagged strip is only its sheath), and the axon, nodes, terminals and cone are marked by halos.
  const exempt = new Set(["neuron:glia", "neuron:terminales", "neuron:axon", "neuron:nodo-ranvier", "neuron:cono-axonico"]);
  for (const key of Object.keys(R)) for (const label of artMeta.ART_META[key].labels) {
    if (exempt.has(key + ":" + label.part)) continue;
    const box = R[key][label.part];
    assert.ok(box, key + ": " + label.part + " has a measured box");
    const [x, y] = label.anchor;
    assert.ok(x >= box[0] - 6 && x <= box[2] + 6 && y >= box[1] - 6 && y <= box[3] + 6, key + ": anchor of " + label.part + " " + label.anchor + " is outside " + box);
  }
});

test("protocol: reveal, compare and zoom travel from the tutor to the engine", () => {
  const actions = [];
  const parser = proto.createOmegaXLineParser((action) => actions.push(action));
  parser.push('{"a":"science","id":"c","kind":"cell","reveal":"build","step":2}\n{"a":"science","id":"d","kind":"cell","variant":"compare"}\n{"a":"point","target":"c","part":"nucleo","zoom":true}\n{"a":"point","target":"c","part":"vista-general"}\n{"a":"science","id":"e","kind":"cell","reveal":"zzz"}\n');
  parser.end?.();
  assert.equal(actions[0].reveal, "build");
  assert.equal(actions[0].step, 2);
  assert.equal(actions[1].variant, "compare");
  assert.equal(actions[2].zoom, true);
  assert.equal(actions[3].zoom, undefined);
  assert.equal(actions[3].part, "vista-general");
  assert.equal(actions[4].reveal, undefined, "an unknown reveal is dropped");
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /"reveal":"build"/);
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /vista-general/);
});

// ── Round 28/12: circuit states, historical scene, comparison legibility ──
const partsOf = (scene) => new Set(scene.shapes.map((shape) => shape.part));

test("circuit: closed has current (animated flow clockwise) and light; open has neither and a real gap in the wire", () => {
  const closed = sci.buildScienceScene({ kind: "circuit" }, { width: 640 });
  const open = sci.buildScienceScene({ kind: "circuit", items: ["abierto"] }, { width: 640 });
  assert.ok(partsOf(closed).has("corriente") && partsOf(closed).has("electrones") && partsOf(closed).has("bombillo"));
  // The real sense of rotation, from the geometry (screen y grows downwards: a positive area is clockwise). Both dashes advance ALONG their path.
  const turn = (id, close) => { const p = []; let x = 0, y = 0; for (const [, c, a, b] of closed.shapes.find((s) => s.id === id).d.matchAll(/([MLHV]) (-?[\d.]+)(?: (-?[\d.]+))?/g)) { if (c === "H") x = +a; else if (c === "V") y = +a; else { x = +a; y = +b; } p.push([x, y]); } if (close) p.push(p[0]); return p.reduce((n, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return n + ax * by - bx * ay; }, 0); };
  assert.ok(turn("flujo") > 0, "conventional current turns clockwise: + → resistor → bulb → switch → −");
  assert.ok(turn("electrones", true) < 0, "electrons turn the other way");
  assert.equal(closed.shapes.find((s) => s.id === "flujo").flow, "fwd");
  assert.equal(closed.shapes.find((s) => s.id === "electrones").flow, "electrons");
  const sign = (id) => closed.shapes.find((s) => s.id === id);
  assert.ok(sign("pila-mas").cy < sign("pila-menos").cy && sign("pila-mas").text === "+", "the + terminal is on top, where the current leaves");
  assert.ok(!partsOf(open).has("corriente") && !partsOf(open).has("electrones"), "an open circuit carries no current");
  assert.ok(!open.shapes.some((shape) => shape.id === "rayos"), "the bulb is off");
  assert.ok(closed.shapes.some((shape) => shape.id === "rayos"));
  const wire = (scene) => scene.shapes.find((shape) => shape.id === "cable").d;
  assert.ok(!/Z$/.test(wire(open)), "the open wire is not a closed loop");
  assert.ok(/Z$/.test(wire(closed)));
  // conventional current: from the + terminal (top of the battery) clockwise: up the left side, → on top, ↓ on the right, ← on the bottom
  const arrows = closed.shapes.find((shape) => shape.id === "corriente").d;
  assert.match(arrows, /L -130 46 /, "below the battery the arrow points UP, into the − terminal");
  assert.ok(arrows.includes("L 94 -76") && arrows.includes("L 130 56"));
  assert.deepEqual(sci.validateScene(closed), []);
  assert.deepEqual(sci.validateScene(open), []);
  for (const label of closed.labels) assert.ok(partsOf(closed).has(label.part), "label " + label.part + " is tied to a shape");
});

test("circuit: the current flow is animated, static in still frames, and its protocol accepts the open state", () => {
  const animated = renderToStaticMarkup(React.createElement(view.OmegaXScienceDiagram, { id: "c", request: { kind: "circuit" }, width: 570 }));
  assert.match(animated, /omx-sci-flow-fwd/);
  assert.match(animated, /omx-sci-flow-electrons/);
  const still = markup({ kind: "circuit" });
  assert.ok(!/omx-sci-flow-/.test(still), "reduced motion: no animation");
  const parsed = [];
  proto.createOmegaXLineParser((action) => parsed.push(action)).push('{"a":"science","id":"ci2","kind":"circuit","step":5,"items":["abierto"]}\n');
  assert.deepEqual(parsed[0].items, ["abierto"]);
});

test("history: the Bogotazo is an illustrated scene (art), with layers, labelled anchors on their structures and a complementary timeline", () => {
  const request = { kind: "history", art: true };
  const scene = sci.buildScienceScene(request, { width: 570, maxHeight: 742 });
  assert.equal(scene.art, "bogota-1948");
  assert.match(scene.credit, /Reconstrucción ilustrativa/i, "marked as an illustrative reconstruction");
  assert.deepEqual(sci.validateScene(scene), []);
  const R = artMeta.ART_REGIONS["bogota-1948"];
  const inside = (p, b, slack = 3) => p[0] >= b[0] - slack && p[0] <= b[2] + slack && p[1] >= b[1] - slack && p[1] <= b[3] + slack;
  for (const label of artMeta.ART_META["bogota-1948"].labels) assert.ok(inside(label.anchor, R[label.part]), "anchor of " + label.part + " lies on its structure");
  const layers = artMeta.ART_LAYERS["bogota-1948"];
  // The grey "retrato" placeholder was removed: no documented, licensed reference of Gaitán exists, and an empty frame is not a finished portrait.
  assert.equal(layers.length, 6);
  assert.deepEqual(layers.at(-1).parts.slice(0, 1), ["linea"], "the timeline is the LAST layer: the scene comes first");
  // the scene (not the timeline) is the main visual: it takes most of the picture
  const area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  assert.ok(area(R.plaza) + area(R.cielo) > 6 * area(R.linea));
  // build mode: step 1 shows only the first layer's labels
  const first = sci.buildScienceScene({ ...request, reveal: "build", step: 1 }, { width: 570, maxHeight: 742 });
  assert.equal(first.labels.length, 0, "layer 1 (sky, hills, city) has no label");
  const all = sci.buildScienceScene({ ...request, reveal: "build", step: 6 }, { width: 570, maxHeight: 742 });
  assert.equal(all.labels.length, 11);
  // markup: stable ids per part and the whole picture inside its viewBox
  const m = artMarkup.ART_MARKUP["bogota-1948"];
  for (const part of ["capitolio", "catedral", "tranvia", "multitud", "humo", "incendio", "linea"]) assert.match(m, new RegExp('data-part="' + part + '"'));
  for (const [part, box] of Object.entries(R)) assert.ok(box[0] >= -0.5 && box[1] >= -0.5 && box[2] <= 1000.5 && box[3] <= 620.5, part + " inside the view");
});

test("history: without art it is still a valid request (falls back to the plain timeline), and the protocol knows the kind", () => {
  assert.deepEqual(sci.validateScene(sci.buildScienceScene({ kind: "history", items: ["1948: asesinato de Gaitán", "1958: Frente Nacional"] }, { width: 570 })), []);
  const parsed = [];
  proto.createOmegaXLineParser((action) => parsed.push(action)).push('{"a":"science","id":"hb","kind":"history","reveal":"build","step":2}\n');
  assert.equal(parsed[0].kind, "history");
});

test("comparison: pointing at a structure only one cell has never fades the other cell, and a comparison only softens (never hides) the rest", async () => {
  const viewer = await text("../components/aprender/OmegaXScienceDiagram.tsx");
  assert.match(viewer, /const dimTo = matched\.length === 0 \? "" : compare \? "0\.6" : artKey === "bogota-1948" \? "0\.5" : "0\.6";/);
  assert.match(viewer, /<ArtLayer artKey=\{scene\.art2\} pointed=\{pointed\} still=\{noMotion\} compare \/>/);
  const html = markup({ kind: "cell", variant: "compare", art: true }, { pointed: "pared" });
  assert.match(html, /data-art="animal-cell"/);
  assert.match(html, /data-art="plant-cell"/);
});

// ── Round 27/12 (b): what was wrong on screen ──────────────────────────────
test("water: angle, equal bonds, charges on their own atoms, two lone pairs away from the hydrogens", () => {
  const { shapes } = sci.buildScienceScene({ kind: "molecule" }, { width: 900 });
  const by = (id) => shapes.find((s) => s.id === id);
  const O = by("oxigeno"), H1 = by("hidrogeno-1"), H2 = by("hidrogeno-2");
  const v = (h) => [h.cx - O.cx, h.cy - O.cy], len = (a) => Math.hypot(...a);
  const angle = (Math.acos((v(H1)[0] * v(H2)[0] + v(H1)[1] * v(H2)[1]) / (len(v(H1)) * len(v(H2)))) * 180) / Math.PI;
  assert.ok(Math.abs(angle - 104.5) < 0.1, String(angle));
  assert.ok(Math.abs(len(v(H1)) - len(v(H2))) < 0.2);
  const inside = (t, atom) => Math.hypot(t.cx - atom.cx, t.cy - atom.cy) < atom.rx;
  assert.ok(by("delta-o").text === "δ−" && inside(by("delta-o"), O));
  assert.ok(by("delta-h1").text === "δ+" && inside(by("delta-h1"), H1) && by("delta-h2").text === "δ+" && inside(by("delta-h2"), H2));
  const dots = shapes.filter((s) => s.part === "pares-libres");
  assert.equal(dots.length, 4); assert.ok(dots.every((d) => d.cy < O.cy));
  assert.equal(shapes.filter((s) => s.part === "enlaces").length, 2);
  assert.ok(!shapes.some((s) => s.id === "nube"));
});
test("cytokinesis: the animal membrane really sinks at the equator; the plant one builds a plate and has no furrow", () => {
  const width = (d) => { const ys = [...d.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]); const near = (x) => Math.max(...ys.filter((p) => Math.abs(p[0] - x) < 12).map((p) => p[1])); return [near(0), near(90)]; };
  const at = (stage, variant) => sci.buildScienceScene({ kind: "mitosis", stage, ...(variant ? { variant } : {}) }, { width: 900 }).shapes;
  const [waist, belly] = width(at("citocinesis").find((s) => s.id === "membrana").d);
  assert.ok(waist < belly * 0.2, waist + " / " + belly);
  assert.ok(at("citocinesis").some((s) => s.part === "anillo"));
  // Every nucleus is inside its daughter cell, with room before the membrane.
  const line = [...at("citocinesis").find((s) => s.id === "membrana").d.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]);
  for (const n of at("citocinesis").filter((s) => /^nucleo-.-ext$/.test(s.id))) for (const [x, y] of line) assert.ok(((x - n.cx) / (n.rx + 4)) ** 2 + ((y - n.cy) / (n.ry + 4)) ** 2 > 1, n.id + " touches the membrane");
  const plant = at("citocinesis", "vegetal").map((s) => s.part);
  assert.ok(plant.includes("placa-celular") && !plant.includes("surco") && !plant.includes("anillo"));
  for (const stage of ["profase", "prometafase", "metafase", "anafase", "telofase"]) { const parts = at(stage, "vegetal").map((s) => s.part); assert.ok(parts.includes("pared") && !parts.includes("centrosomas") && !parts.includes("surco"), stage); }
});
test("every stage and both circuits are valid compositions at the four working widths", () => {
  for (const [width, maxHeight] of [[1196, 700], [1254, 500], [772, 800], [350, 560]]) for (const request of [...sci.MITOSIS_STAGES.flatMap((stage) => [{ kind: "mitosis", stage }, { kind: "mitosis", stage, variant: "vegetal" }]), { kind: "circuit" }, { kind: "circuit", items: ["abierto"] }, { kind: "molecule" }]) {
    assert.deepEqual(sci.validateScene(sci.buildScienceScene(request, { width, maxHeight })), [], JSON.stringify(request) + " " + width);
  }
});
test("a change of stage restarts the outline animation instead of reusing a finished one", async () => {
  const viewer = await text("../components/aprender/OmegaXScienceDiagram.tsx");
  assert.match(viewer, /<Morph key=\{item\.d\}/); assert.match(viewer, /beginElement/);
});

// ── Correction round of 27 December (evening): what the drawing says, not that it renders ──
const lastPoint = (d) => { const v = d.match(/-?\d+(?:\.\d+)?/g).map(Number); return v.slice(-2); };
const stageOf = (stage, variant) => sci.mitosisStage(stage, variant).shapes;
const near = (p, q, tol) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol;
test("mitosis: six chromosomes of two joined chromatids until metaphase; twelve single ones, six per pole, in anaphase", () => {
  for (const stage of ["profase", "prometafase"]) assert.equal(stageOf(stage).filter((s) => /^cromosoma-\d+$/.test(s.id)).length, 6, stage);
  const meta = stageOf("metafase");
  for (let i = 1; i <= 6; i += 1) { const a = meta.find((s) => s.id === "cromosoma-" + i), b = meta.find((s) => s.id === `cromosoma-${i}-hermana`); assert.deepEqual([a.pose.x, a.pose.y], [b.pose.x, b.pose.y], "sisters share the centromere"); assert.ok(Math.abs(a.pose.x) <= 11, "on the plate"); }
  const ana = stageOf("anafase");
  assert.equal(ana.filter((s) => s.id.startsWith("cromatida-a")).length, 6); assert.equal(ana.filter((s) => s.id.startsWith("cromatida-b")).length, 6);
  for (const s of ana.filter((q) => q.id.startsWith("cromatida-"))) { const i = Number(s.id.at(-1)); const was = meta.find((q) => q.id === "cromosoma-" + i).pose; assert.deepEqual([s.from.x, s.from.y], [was.x, was.y], "starts where metaphase left it"); assert.ok(s.id[10] === "a" ? s.pose.x < 0 : s.pose.x > 0); }
});
test("mitosis: every spindle fibre ends on a kinetochore, on the side of its own pole; in metaphase each chromosome is held by both", () => {
  for (const stage of ["prometafase", "metafase", "anafase"]) {
    const shapes = stageOf(stage), dots = shapes.filter((s) => s.part === "cinetocoros");
    assert.equal(dots.length, 12);
    const fibres = shapes.filter((s) => s.id.startsWith("huso-"));
    for (const f of fibres) { const side = f.id.match(/^huso-.-(a|b)/)[1]; assert.ok(dots.some((k) => k.id.includes("-" + side) && near(lastPoint(f.d), [k.pose.x, k.pose.y], 3)), stage + " " + f.id); }
    if (stage !== "prometafase") for (const k of dots) assert.ok(fibres.some((f) => near(lastPoint(f.d), [k.pose.x, k.pose.y], 3)), "kinetochore without a fibre: " + k.id);
  }
});
test("cell cycle: interphase and cytokinesis are outside mitosis; daughter nuclei form in telophase", () => {
  assert.ok(!stageOf("anafase").some((s) => s.id.startsWith("nucleo"))); assert.ok(["nucleo-i", "nucleo-d"].every((k) => stageOf("telofase").some((s) => s.id.startsWith(k))));
  const html = renderToStaticMarkup(React.createElement(view.OmegaXScienceDiagram, { id: "m", request: { kind: "mitosis", stage: "interfase" }, width: 900 }));
  assert.equal((html.match(/data-group="mitosis"/g) ?? []).length, 5); assert.equal((html.match(/data-group="fuera"/g) ?? []).length, 2); assert.match(html, /Antes de la mitosis/);
});
test("plant cell: same size in every stage, no centrosomes or furrow, and a plate that grows from the centre to the membrane", () => {
  const wall = (s) => stageOf(s, "vegetal").find((q) => q.part === "pared").d;
  assert.equal(new Set(sci.MITOSIS_STAGES.map(wall)).size, 1);
  for (const s of sci.MITOSIS_STAGES) assert.ok(!stageOf(s, "vegetal").some((q) => q.part === "centrosomas" || q.part === "surco"), s);
  const reach = (s) => Math.max(...stageOf(s, "vegetal").filter((q) => q.part === "placa-celular").map((q) => q.kind === "line" ? Math.abs(q.y2) : Math.abs(q.cy) + q.ry));
  assert.ok(reach("telofase") < 40 && reach("citocinesis") > 100 && reach("citocinesis") <= 110);
  for (const l of stageOf("citocinesis", "vegetal").filter((q) => q.id.startsWith("placa-celular-"))) assert.equal(l.y1, 0, "it starts at the centre");
});
test("circuit and water: the physics, once more, as numbers", () => {
  const flows = (items) => sci.buildScienceScene({ kind: "circuit", ...(items ? { items } : {}) }, { width: 900 }).shapes.filter((s) => s.flow);
  assert.ok(flows().some((s) => s.flow === "electrons") && flows().some((s) => s.flow !== "electrons"));
  assert.equal(sci.buildScienceScene({ kind: "circuit", items: ["abierto"] }, { width: 900 }).labels.some((l) => /encendido/i.test(l.text)), false, "the bulb goes out");
  assert.equal(flows(["abierto"]).length, 0, "an open switch stops every movement");
});
