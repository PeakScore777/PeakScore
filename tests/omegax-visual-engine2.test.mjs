import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile, cp } from "node:fs/promises";
import { existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";

const assets = await import("../lib/ai/omegax-assets.ts");
const plan = await import("../lib/ai/omegax-resource-plan.ts");
const modality = await import("../lib/ai/omegax-modality.ts");
const art = await import("../lib/ai/omegax-art.ts");

test("every catalogued illustration passes the quality gate (provenance, licence, anchors, review)", () => {
  assert.equal(assets.ASSETS.length, 6);
  for (const asset of assets.ASSETS) assert.deepEqual(assets.validateAsset(asset), [], asset.id);
});

test("anchors are normalised to the picture, so they survive any size", () => {
  for (const asset of assets.ASSETS) {
    const meta = art.ART_META[asset.id];
    for (const label of meta.labels) {
      const [x, y] = asset.anchors[label.part];
      assert.ok(Math.abs(x * meta.w - label.anchor[0]) < 0.06 * meta.w / 100 + 0.2, asset.id + " " + label.part + " x");
      assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1);
    }
  }
});

test("the gate refuses assets without provenance, with unknown licences, or presented as final when they are a fallback", () => {
  const good = assets.assetFor("animal-cell");
  assert.ok(assets.validateAsset({ ...good, license: "Todos los derechos reservados" }).some((p) => /licencia/.test(p)));
  assert.ok(assets.validateAsset({ ...good, author: "" }).some((p) => /author/.test(p)));
  assert.ok(assets.validateAsset({ ...good, source: " " }).some((p) => /source/.test(p)));
  assert.ok(assets.validateAsset({ ...good, anchors: { ...good.anchors, nucleo: [1.2, 0.4] } }).some((p) => /fuera de la ilustración/.test(p)));
  assert.ok(assets.validateAsset({ ...good, review: { artistic: "", scientific: null } }).length >= 2);
  assert.ok(assets.validateAsset({ ...good, status: "fallback", limitation: undefined }).some((p) => /limitación/.test(p)));
  assert.ok(assets.validateAsset({ ...good, attribution: null }).some((p) => /atribución/.test(p)), "CC BY needs a visible credit");
});

test("the Bogotazo vector scene is declared a fallback, not final art", () => {
  const asset = assets.assetFor("bogota-1948");
  assert.equal(asset.status, "fallback");
  assert.match(asset.limitation, /RESPALDO/);
  assert.equal(asset.format, "svg-procedural");
});

test("raster gate: explicit sizes, no stretching, PNG fallback, aspect kept, big enough for a 1918 px board", () => {
  const asset = { ...assets.assetFor("bogota-1948"), format: "raster-layered", status: "approved", limitation: undefined };
  const v = (width, format = "webp") => ({ width, height: Math.round(width * 620 / 1000), format, src: `/omegax-art/x/s-${width}.${format}` });
  const ok = { source: { width: 2560, height: 1587 }, composite: [v(640), v(1280), v(2560), v(1280, "png")], layers: [] };
  assert.deepEqual(assets.validateRaster(asset, ok), []);
  assert.ok(assets.validateRaster(asset, { ...ok, source: { width: 1700, height: 1054 } }).some((p) => /estirada/.test(p)));
  assert.ok(assets.validateRaster(asset, { ...ok, composite: [v(640), v(1280)] }).some((p) => /PNG/.test(p)));
  assert.ok(assets.validateRaster(asset, { ...ok, composite: [{ ...v(640), height: 640 }, v(1280, "png")] }).some((p) => /proporción/.test(p)));
  assert.ok(assets.validateRaster(asset, { ...ok, source: { width: 1000, height: 620 }, composite: [v(640), v(1000, "png")] }).some((p) => /demasiado pequeño/.test(p)));
});

test("variant choice: the smallest modern file that is sharp enough, else the largest", () => {
  const list = [{ width: 640, height: 400, format: "webp", src: "a" }, { width: 1280, height: 800, format: "webp", src: "b" }, { width: 2560, height: 1600, format: "webp", src: "c" }, { width: 1280, height: 800, format: "png", src: "p" }];
  assert.equal(assets.pickVariant(list, 500).src, "a");
  assert.equal(assets.pickVariant(list, 1000).src, "b");
  assert.equal(assets.pickVariant(list, 3836).src, "c", "a 1918 px board at 2x density takes the biggest, never a stretched small one");
  assert.equal(assets.pickVariant([list[3]], 900).src, "p");
});

test("build script: makes WebP variants and a PNG fallback without upscaling, layers on the same canvas, and rewrites the registry", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "omx-raster-"));
  const src = path.join(dir, "src", "fixture");
  await mkdir(path.join(src, "layers"), { recursive: true });
  const W = 1920, H = 1190;
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 230, g: 220, b: 200, alpha: 1 } } }).png().toFile(path.join(src, "scene.png"));
  const slice = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><circle cx="900" cy="500" r="200" fill="#c33"/></svg>`);
  await sharp(slice).png().toFile(path.join(src, "layers", "capitolio.png"));
  await writeFile(path.join(src, "layers.json"), JSON.stringify({ capitolio: ["capitolio"] }));
  const registry = path.join(dir, "registry.ts");
  await cp(new URL("../lib/ai/omegax-raster-art.ts", import.meta.url), registry);
  const out = path.join(dir, "out");
  execFileSync("node", [new URL("../scripts/art/build-raster.mjs", import.meta.url).pathname, "fixture", "--src", src, "--out", out, "--registry", registry], { stdio: "pipe" });
  const text = await readFile(registry, "utf8");
  const entry = JSON.parse(text.match(/"fixture": (\{.*\}),/)[1]);
  assert.deepEqual(entry.composite.map((variant) => variant.width), [640, 1280, 1920, 1280]);
  assert.ok(entry.composite.every((variant) => variant.width <= W), "nothing is wider than its source");
  assert.deepEqual(entry.layers[0].parts, ["capitolio"]);
  for (const variant of [...entry.composite, ...entry.layers[0].variants]) {
    const file = path.join(out, "fixture", path.basename(variant.src));
    assert.ok(existsSync(file), file);
    const meta = await sharp(file).metadata();
    assert.equal(meta.width, variant.width);
    assert.equal(meta.height, variant.height);
  }
  const png = path.join(out, "fixture", path.basename(entry.layers[0].variants.find((variant) => variant.format === "png").src));
  assert.equal((await sharp(png).metadata()).hasAlpha, true, "layers keep their transparency");
  const webp = path.join(out, "fixture", "scene-1280.webp");
  assert.ok(statSync(webp).size < statSync(path.join(out, "fixture", "scene-1280.png")).size * 1.5);
  // The generated record passes the gate for a key with this aspect (1000 × 620).
  const asset = { ...assets.assetFor("bogota-1948"), format: "raster-layered", status: "approved", limitation: undefined };
  assert.deepEqual(assets.validateRaster(asset, entry), []);
  // A canvas-size mismatch in a layer is refused.
  await sharp({ create: { width: 800, height: 400, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toFile(path.join(src, "layers", "mal.png"));
  assert.throws(() => execFileSync("node", [new URL("../scripts/art/build-raster.mjs", import.meta.url).pathname, "fixture", "--src", src, "--out", out, "--registry", registry], { stdio: "pipe" }));
  // A small source is refused.
  const small = path.join(dir, "src", "small");
  await mkdir(small, { recursive: true });
  await sharp({ create: { width: 900, height: 558, channels: 3, background: "#fff" } }).png().toFile(path.join(small, "scene.png"));
  assert.throws(() => execFileSync("node", [new URL("../scripts/art/build-raster.mjs", import.meta.url).pathname, "small", "--src", small, "--out", out, "--registry", registry], { stdio: "pipe" }));
});

test("the registry of curated rasters only holds assets that pass the gate", async () => {
  const { RASTER_ART } = await import("../lib/ai/omegax-raster-art.ts");
  for (const [key, raster] of Object.entries(RASTER_ART)) assert.deepEqual(assets.validateAsset({ ...assets.assetFor(key), format: "raster-layered" }, raster), [], key);
  const repo = await readFile(new URL("../lib/ai/omegax-raster-art.ts", import.meta.url), "utf8");
  assert.match(repo, /<generated>[\s\S]*<\/generated>/);
});

test("resource plan: each subject gets the technology it needs", () => {
  const p = (topic, subject) => plan.planResource({ topic, subject });
  const bogota = p("El Bogotazo", "Ciencias Sociales");
  assert.deepEqual([bogota.family, bogota.format, bogota.engine], ["escena-ilustrada", "hybrid", "runtime-image"]);
  assert.equal(bogota.fallbackKind, undefined, "a historical scene has no vector fallback: if the picture fails it is reported unavailable");
  assert.match(bogota.reason, /línea de tiempo/);
  const fn = p("la función cuadrática y su parábola", "Matemáticas");
  assert.deepEqual([fn.family, fn.format, fn.engine, fn.rasterAllowed], ["matematica", "svg", "plot", false]);
  assert.equal(p("estadística: la mediana y la moda", "Matemáticas").rasterAllowed, false);
  const circuit = p("el circuito eléctrico con un bombillo", "Ciencias Naturales");
  assert.deepEqual([circuit.family, circuit.format, circuit.rasterAllowed], ["diagrama-tecnico", "svg", false]);
  const cell = p("la célula animal", "Ciencias Naturales");
  assert.deepEqual([cell.family, cell.engine], ["ilustracion-cientifica", "painted-art"]);
  assert.equal(p("las fases de la mitosis", "Ciencias Naturales").family, "proceso-animado");
  assert.equal(p("el corazón y la circulación", "Ciencias Naturales").engine, "runtime-image");
  const reading = p("identificar la tesis y los argumentos del texto", "Lectura Crítica");
  assert.deepEqual([reading.family, reading.format, reading.engine, reading.rasterAllowed], ["analisis-texto", "text", "text-notes", false]);
  assert.match(plan.resourceDirective(reading), /nunca una imagen/);
  assert.equal(p("prepositions of place: on, under, next to", "Inglés").family, "escena-ilustrada");
  assert.equal(p("present perfect and past simple tenses", "Inglés").engine, "table");
  assert.equal(p("reading comprehension of a notice", "Inglés").engine, "text-notes");
  assert.equal(p("hola", undefined).engine, "none");
});

test("the planner keeps a historical scene as a picture and holds the vector reconstruction only as its fallback", () => {
  const state = modality.createPlanEnforcementState();
  const planned = modality.planVisualStrategy({ topic: "El Bogotazo" });
  const image = { a: "image", id: "esc1", mode: "scene", caption: "9 de abril de 1948: Bogotá en llamas", prompt: "disturbios del Bogotazo" };
  const out = modality.enforceVisualPlan(planned, image, state);
  assert.equal(out.action.a, "image", "never swapped for the schematic scene");
  assert.equal(out.adapted, undefined);
  assert.equal(out.fallback, undefined, "no geometric fallback is held back for a historical scene");
  const vector = modality.enforceVisualPlan(planned, { a: "science", id: "v1", kind: "history", step: 12 }, state);
  assert.equal(vector.action.a, "image", "a vector history scene is turned into a request for the picture");
  assert.equal(vector.action.mode, "scene");
  const sketch = modality.enforceVisualPlan(planned, { a: "sketch", id: "s1", title: "Bogotazo", parts: [] }, state);
  assert.equal(sketch.action.a, "sketch", "a freehand Bogotazo sketch is left to the misuse rule that turns it into a picture");
  assert.match(modality.visualPlanDirective(planned), /"image" mode scene/);
  assert.doesNotMatch(modality.visualPlanDirective(planned), /science kind "history"/);
  // Validated scientific art still wins over a generated picture.
  const cell = modality.enforceVisualPlan(modality.planVisualStrategy({ topic: "la célula animal" }), { a: "image", id: "c1", mode: "specimen", caption: "Célula animal", prompt: "célula animal" }, state);
  assert.equal(cell.action.a, "science");
});

test("the class wires fallback, resource directive and raster layer", async () => {
  const cls = await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8");
  assert.match(cls, /fallbackScienceRef/);
  assert.match(cls, /resourceDirective\(planResource\(/);
  const diagram = await readFile(new URL("../components/aprender/OmegaXScienceDiagram.tsx", import.meta.url), "utf8");
  assert.match(diagram, /RASTER_ART\[artKey\]/);
  assert.match(diagram, /pickVariant/);
});

test("coverage inventory is honest: curated means a validated asset; schematics and generated pictures are not counted as illustrations", async () => {
  const { coverageInventory } = await import("../lib/ai/omegax-coverage.ts");
  const rows = coverageInventory();
  const by = (topic) => rows.find((row) => row.topic === topic);
  assert.ok(rows.length >= 60);
  for (const row of rows.filter((item) => item.level === "curada")) assert.deepEqual(assets.validateAsset(assets.assetFor(row.asset)), [], row.topic);
  assert.equal(by("la célula animal").level, "curada");
  assert.equal(by("El Bogotazo").level, "generada", "no curated Bogotazo picture exists yet");
  assert.equal(by("El Bogotazo").needsArt, true);
  assert.equal(by("la estructura atómica").level, "esquema", "an atom made of shapes is a schematic, not an illustration");
  assert.equal(by("el circuito eléctrico con un bombillo").level, "calculada");
  assert.equal(by("el circuito eléctrico con un bombillo").animated, true);
  assert.equal(by("la parábola de la función cuadrática").level, "calculada");
  assert.equal(by("identificar la tesis y los argumentos del texto").level, "texto");
  assert.equal(by("la fotosíntesis").level, "diagrama");
  assert.equal(by("la tabla periódica").level, "sin-recurso", "no recipe, no claim");
  assert.ok(rows.filter((row) => row.level === "curada").length <= 5, "only the five painted pieces are illustration-grade");
});

test("reading passages stay whole: the directive asks for style quote, and quote notes are never condensed", async () => {
  const density = await import("../lib/ai/omegax-board-density.ts");
  const passage = "Los videojuegos no empobrecen la lectura: la amplían, porque exigen interpretar historias complejas y largas, con muchos personajes y giros. Sin embargo, solo lo logran cuando se juegan con criterio y acompañamiento.";
  assert.equal(density.condenseBoardNote(passage, "quote"), passage);
  assert.notEqual(density.condenseBoardNote(passage, "text"), passage, "a plain note is cut to its first sentence: that is why the directive asks for quote");
  const directive = plan.resourceDirective(plan.planResource({ topic: "identificar la tesis del texto", subject: "Lectura Crítica" }));
  assert.match(directive, /style "quote"/);
  assert.match(directive, /literal/);
});

test("the plot puts a point's label away from the legend (no overlap on the right side)", async () => {
  const source = await readFile(new URL("../components/aprender/OmegaXPrecise.tsx", import.meta.url), "utf8");
  // The legend left the graph (it is in the panel) and every label is placed against curves, axis numbers and other labels.
  assert.doesNotMatch(source, /omx-precise-formula/);
  assert.match(source, /placeLabels\(points\.map/);
});
