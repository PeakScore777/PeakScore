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
const proto = run(compile(protoSource));

const markup = (request, props = {}) => renderToStaticMarkup(React.createElement(view.OmegaXScienceDiagram, { id: "t", scene: sci.buildScienceScene(request), ...props }));
const REQUESTS = [{ kind: "mitosis-overview" }, ...sci.MITOSIS_STAGES.map((stage) => ({ kind: "mitosis", stage })), { kind: "mitosis", stage: "citocinesis", variant: "vegetal" }];

test("every mitosis scene passes the validator (no overlap, nothing off the canvas, labels tied to parts)", () => {
  for (const request of REQUESTS) assert.deepEqual(sci.validateScene(sci.buildScienceScene(request)), [], JSON.stringify(request));
});

test("the validator really rejects bad scenes", () => {
  const base = sci.buildScienceScene({ kind: "mitosis", stage: "metafase" });
  const orphan = { ...base, labels: [...base.labels, { part: "no-existe", text: "Fantasma", anchor: [320, 160], side: "left", step: 1 }] };
  assert.ok(sci.validateScene(orphan).some((p) => p.code === "label-target"));
  const duplicated = { ...base, shapes: [...base.shapes, base.shapes[0]] };
  assert.ok(sci.validateScene(duplicated).some((p) => p.code === "duplicate-id"));
  const outside = { ...base, shapes: [...base.shapes, { id: "x", part: "x", role: "dna", step: 1, kind: "ellipse", cx: 900, cy: 20, rx: 30, ry: 30 }] };
  assert.ok(sci.validateScene(outside).some((p) => p.code === "off-canvas"));
  const crowded = { ...base, labels: base.labels.map((label) => ({ ...label, anchor: [label.anchor[0], 100], side: "left" })) };
  // labels are spread vertically by the layout, so they must still not overlap
  assert.equal(sci.validateScene(crowded).some((p) => p.code === "label-overlap"), false);
  const tooLong = { ...base, captions: [{ text: "x".repeat(80), x: 10, y: 20 }] };
  assert.ok(sci.validateScene(tooLong).some((p) => p.code === "label-off-canvas"));
});

test("deterministic: the same request gives exactly the same scene and the same markup", () => {
  for (const request of REQUESTS) {
    assert.equal(JSON.stringify(sci.buildScienceScene(request)), JSON.stringify(sci.buildScienceScene(request)));
    assert.equal(markup(request), markup(request));
  }
});

test("stable ids: structures keep their part id across stages, labels point at existing parts", () => {
  const parts = (stage) => new Set(sci.buildScienceScene({ kind: "mitosis", stage }).shapes.map((s) => s.part));
  for (const part of ["membrana", "centrosomas"]) for (const stage of ["interfase", "profase", "metafase", "anafase"]) assert.ok(parts(stage).has(part), stage + " " + part);
  for (const stage of ["interfase", "profase"]) assert.ok(parts(stage).has("nucleo"));
  for (const stage of ["profase", "metafase", "anafase"]) assert.ok(parts(stage).has("cromosomas"));
  for (const request of REQUESTS) {
    const scene = sci.buildScienceScene(request);
    const known = new Set(scene.shapes.map((s) => s.part));
    for (const label of scene.labels) assert.ok(known.has(label.part), label.part);
    assert.equal(new Set(scene.shapes.map((s) => s.id)).size, scene.shapes.length);
  }
});

test("biology: each stage shows the structures that define it", () => {
  const has = (stage, part) => sci.buildScienceScene({ kind: "mitosis", stage }).shapes.some((s) => s.part === part);
  assert.ok(has("interfase", "nucleo") && has("interfase", "nucleolo") && has("interfase", "cromatina"));
  assert.ok(has("profase", "cromosomas") && has("profase", "huso") && has("profase", "nucleo"));
  assert.ok(has("metafase", "placa") && has("metafase", "huso") && !has("metafase", "nucleo"));
  assert.ok(has("anafase", "huso") && !has("anafase", "placa"));
  assert.ok(has("telofase", "nucleo") && has("telofase", "surco"));
  assert.ok(has("citocinesis", "membrana") && has("citocinesis", "nucleo"));
  assert.ok(has("citocinesis", "placa-celular") === false);
  assert.ok(sci.buildScienceScene({ kind: "mitosis", stage: "citocinesis", variant: "vegetal" }).shapes.some((s) => s.part === "placa-celular" || s.part === "pared"));
  // metaphase: chromosomes lined up on one vertical axis (the metaphase plate)
  const xs = sci.buildScienceScene({ kind: "mitosis", stage: "metafase" }).shapes.filter((s) => s.part === "cromosomas").map((s) => s.box[0] + (s.box[2] - s.box[0]) / 2);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 1);
  // anaphase: two groups, one on each side of the equator
  const anaphase = sci.buildScienceScene({ kind: "mitosis", stage: "anafase" }).shapes.filter((s) => s.part === "cromosomas");
  assert.ok(anaphase.some((s) => s.box[2] < 320) && anaphase.some((s) => s.box[0] > 320));
  assert.ok(/interfase/i.test(sci.buildScienceScene({ kind: "mitosis-overview" }).captions.map((c) => c.text).join(" ")));
});

test("progressive drawing: a higher step only adds parts; nothing already drawn disappears", () => {
  const ids = (step) => new Set(sci.buildScienceScene({ kind: "mitosis", stage: "metafase", step }).shapes.map((s) => s.id));
  for (let step = 1; step < 6; step += 1) for (const id of ids(step)) assert.ok(ids(step + 1).has(id), id);
  assert.ok(ids(1).size < ids(6).size);
  assert.ok([...ids(1)].every((id) => id === "membrana"));
});

test("legibility: label font is at least 14 units and in the SVG every label has a leader line and a dot", () => {
  assert.ok(sci.LABEL_FONT >= 14);
  const svg = markup({ kind: "mitosis", stage: "metafase" });
  const labels = sci.buildScienceScene({ kind: "mitosis", stage: "metafase" }).labels.length;
  assert.equal((svg.match(/class="omx-sci-label/g) ?? []).length, labels);
  assert.equal((svg.match(/<circle/g) ?? []).length, labels);
});

test("palette: only ink, neutrals and the three emphasis colours; no gradients; pointing adds ONE attention colour", () => {
  const allowed = new Set(["#2b2a33", "#b7791f", "#fbe9b7", "#2a8f8f", "#d6efee", "#d9534a", "#fadbd6", "#7d786c", "#f4f1ea", "#faf8f3", "#e4dfd2", "none"].map((c) => c.toLowerCase()));
  for (const request of REQUESTS) {
    const svg = markup(request, { pointed: "membrana" });
    assert.equal(/gradient/i.test(svg), false);
    for (const color of svg.match(/(?:stroke|fill)="(#[0-9a-fA-F]{6}|none)"/g) ?? []) assert.ok(allowed.has(color.split('"')[1].toLowerCase()), color);
  }
  const plain = markup({ kind: "mitosis", stage: "metafase" });
  assert.equal(plain.includes("#d9534a"), false);
  assert.ok(markup({ kind: "mitosis", stage: "metafase" }, { pointed: "placa" }).includes("#d9534a"));
});

test("colour is a function of the structure: chromosomes are always gold, the spindle always teal, in every stage", () => {
  for (const stage of ["profase", "metafase", "anafase"]) {
    const svg = markup({ kind: "mitosis", stage });
    assert.match(svg, /data-part="cromosomas"[^>]*>(?:<path[^>]*stroke="#b7791f")/);
  }
  for (const stage of ["profase", "metafase", "anafase"]) assert.match(markup({ kind: "mitosis", stage }), /data-part="huso"[^>]*><line[^>]*stroke="#2a8f8f"/);
});

test("focus and zoom: pointing dims the rest; on the overview a stage name zooms to that cell", () => {
  const dimmed = markup({ kind: "mitosis", stage: "metafase" }, { pointed: "placa" });
  assert.ok(/opacity:0\.3/.test(dimmed));
  const whole = view.sceneViewBox(sci.buildScienceScene({ kind: "mitosis-overview" }));
  const zoomed = view.sceneViewBox(sci.buildScienceScene({ kind: "mitosis-overview" }), "metafase");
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
