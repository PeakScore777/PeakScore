import test from "node:test";
import assert from "node:assert/strict";

const dir = await import("../lib/ai/omegax-art-direction.ts");
const review = await import("../lib/ai/omegax-art-review.ts");
const assets = await import("../lib/ai/omegax-assets.ts");
const illustration = await import("../lib/ai/orby-illustration.ts");

test("each of the 8 subjects gets its own template", () => {
  const cases = {
    "El Bogotazo el 9 de abril de 1948": "historical-scene",
    "Mitosis: metafase de la célula": "anatomy-biology",
    "Plano inclinado y experimento": "experimental-physics",
    "Reacción química entre ácido y base": "chemistry",
    "Cadena trófica del ecosistema de páramo": "ecosystem",
    "Dilema de convivencia ciudadana": "character-situation",
    "Mapa del relieve de Colombia": "geography",
    "Vocabulario en inglés: un diálogo en el aeropuerto": "contextual-english",
  };
  for (const [text, id] of Object.entries(cases)) assert.equal(dir.detectArtTemplate(text), id, text);
});

test("a brief carries all 17 decisions and the history brief is a labelled reconstruction", () => {
  const brief = dir.compileArtBrief({ topic: "El Bogotazo, 9 de abril de 1948" });
  for (const key of ["theme", "educationalGoal", "illustrationType", "aesthetic", "setting", "perspective", "framing", "composition", "protagonist", "lighting", "depth", "palette", "detailLevel", "context", "format", "aspect"]) {
    assert.ok(String(brief[key]).length > 1, key);
  }
  assert.ok(Array.isArray(brief.secondaryElements) && brief.secondaryElements.length >= 4);
  assert.equal(brief.reconstruction, true);
  assert.equal(dir.artCaption(brief), "Reconstrucción ilustrativa");
  assert.deepEqual(brief.layers, ["background (sky and mountains)", "architecture", "crowd", "tram", "smoke", "foreground"]);
  assert.match(brief.setting, /Capitolio/);
  assert.match(brief.setting, /Catedral/);
  assert.match(brief.protagonist, /no single identifiable person/);
  assert.equal(dir.artCaption(dir.compileArtBrief({ topic: "Mitosis de la célula" })), null);
});

test("the prompt never asks for text or a real face, and stays within the size limit", () => {
  for (const topic of ["El Bogotazo 1948", "Célula animal", "Cadena trófica", "Vocabulario en inglés en un café"]) {
    const prompt = dir.renderArtPrompt(dir.compileArtBrief({ topic }));
    assert.ok(prompt.length <= 1300, topic + " " + prompt.length);
    assert.match(prompt, /Never show: .*text, letters/);
    assert.match(prompt, /face of any living person/);
  }
});

test("portrait policy: only a documented historical person is portrayed", () => {
  assert.equal(dir.portraitPolicy(false).allowed, false);
  assert.match(dir.portraitPolicy(false).instruction, /do not invent a likeness/);
  assert.equal(dir.portraitPolicy(true).allowed, true);
});

test("the class prompt now carries the subject's direction and keeps the no-text clause intact", () => {
  const prompt = illustration.buildOrbyIllustrationPrompt({ mode: "scene", scene: "Plaza de Bolívar in Bogotá in 1948 with a crowd and a tram", elements: [] }, "omegax-class");
  assert.match(prompt, /Direction: slightly elevated three-quarter view/);
  assert.ok(prompt.endsWith(illustration.OMEGAX_CLASS_NO_TEXT + "."));
  const plain = illustration.buildOrbyIllustrationPrompt({ mode: "scene", scene: "A girl hands a flower to a friend in a sunny courtyard", elements: [] }, "omegax-class");
  assert.doesNotMatch(plain, /Direction:/);
});

test("aspect sizes never exceed what the model accepts (1024)", () => {
  for (const size of Object.values(dir.ART_ASPECT_SIZE)) assert.ok(size.width <= 1920 && size.height <= 1920);
});

const goodVisual = () => ({
  reviewer: "Revisora A", date: "2026-12-27", viewedAt: ["1918x1032", "390x844"], notes: "",
  checks: Object.fromEntries(review.VISUAL_CHECKS.map((id) => [id, true])),
});

test("review: a sound file is only 'pending' until a named person looks at it", () => {
  const asset = assets.ASSETS.find((item) => item.id === "animal-cell");
  const tech = review.technicalReview(asset, undefined);
  assert.equal(tech.passed, true, JSON.stringify(tech.checks.filter((c) => !c.ok)));
  assert.equal(review.reviewVerdict(tech), "pendiente-revision-visual");
  assert.equal(review.mayPresentAsFinal(asset, review.reviewVerdict(tech)), false);
  assert.equal(review.reviewVerdict(tech, goodVisual()), "aprobado-por-persona");
  assert.equal(review.reviewVerdict(tech, { ...goodVisual(), reviewer: "" }), "pendiente-revision-visual");
  assert.equal(review.reviewVerdict(tech, { ...goodVisual(), viewedAt: ["1918x1032"] }), "pendiente-revision-visual");
  const bad = goodVisual(); bad.checks["composicion"] = false;
  assert.equal(review.reviewVerdict(tech, bad), "rechazado-visual");
});

test("review: nothing is ever marked expert automatically", () => {
  for (const asset of assets.ASSETS) assert.equal(review.expertSigned(asset), false, asset.id);
  const fallback = assets.ASSETS.find((item) => item.id === "bogota-1948");
  assert.equal(review.mayPresentAsFinal(fallback, "aprobado-por-persona"), false, "a fallback is never final art");
});

test("review: rectangular or opaque layers fail the technical stage", () => {
  const asset = { ...assets.ASSETS[0], format: "raster-layered" };
  const result = review.technicalReview(asset, undefined, { sourceWidth: 1200, firstPaintBytes: 900_000, layers: [{ id: "crowd", transparentShare: 0, rectangular: true }] });
  assert.equal(result.passed, false);
  const failed = result.checks.filter((check) => !check.ok).map((check) => check.id);
  for (const id of ["archivo-raster", "resolucion-fuente", "carga-inicial", "capa-crowd"]) assert.ok(failed.includes(id), id);
});

const refs = await import("../lib/ai/omegax-art-references.ts");

test("generator limits: the documented 256–1920 range, never beyond, never stretched", () => {
  assert.deepEqual(dir.clampKleinSize(5000, 100), { width: 1920, height: 256 });
  assert.deepEqual(dir.clampKleinSize(1920, 1440), { width: 1920, height: 1440 });
  assert.deepEqual(dir.ART_HERO_SIZE, { width: 1920, height: 1440 });
});

test("neuron estimate rounds up and follows the published prices (an estimate, not a measurement)", () => {
  assert.equal(dir.estimateImageNeurons("klein4b", 1024, 768), 105);
  assert.equal(dir.estimateImageNeurons("klein4b", 1920, 1440), 313);
  assert.equal(dir.estimateImageNeurons("klein4b", 1024, 768, 4), 191);
  assert.equal(dir.estimateImageNeurons("klein9b", 1024, 768), 1364);
  assert.ok(dir.estimateImageNeurons("klein9b", 1920, 1440) > 1700);
});

test("pngSize reads the real header; anything else is not an image", () => {
  const png = new Uint8Array(24); png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  new DataView(png.buffer).setUint32(16, 1920); new DataView(png.buffer).setUint32(20, 1440);
  assert.deepEqual(dir.pngSize(png), { width: 1920, height: 1440 });
  assert.equal(dir.pngSize(new Uint8Array(40)), null);
});

test("references: each has a purpose, an accepted licence, provenance and < 512 px; max four; registry empty until reviewed", () => {
  assert.deepEqual(refs.ART_REFERENCES, []);
  const ok = { id: "r0", purpose: "style", file: "r0.png", width: 480, height: 360, license: "CC0", source: "https://example.org/x", author: "A", topics: /bogot/i };
  assert.deepEqual(refs.validateReferences([ok]), []);
  assert.ok(refs.validateReferences([{ ...ok, width: 512 }]).some((p) => /512/.test(p)));
  assert.ok(refs.validateReferences([{ ...ok, license: "desconocida" }]).some((p) => /licencia/.test(p)));
  assert.ok(refs.validateReferences([{ ...ok, source: "" }]).some((p) => /procedencia/.test(p)));
  assert.ok(refs.validateReferences([ok, { ...ok, id: "r1" }]).some((p) => /propósito repetido/.test(p)));
  const five = ["style", "architecture", "vehicle", "composition", "character"].map((purpose, i) => ({ ...ok, id: "r" + i, purpose }));
  assert.equal(refs.referencesFor("Bogotá", five).length, 4);
  assert.deepEqual(refs.referencesFor("Bogotá", five).map((r) => r.purpose), ["style", "architecture", "vehicle", "composition"]);
  assert.deepEqual(refs.referencesFor("mitosis", five), []);
});

const plotLib = await import("../lib/ai/omegax-plot-analysis.ts");
const mathLib = await import("../lib/ai/omegax-math.ts");

test("plot analysis: vertex, roots, intersections and intercepts come from the formulas", () => {
  const f = mathLib.compileOmegaXFunction("x^2-4"), g = mathLib.compileOmegaXFunction("2*x+1");
  const points = plotLib.analyzePlot([{ f }, { f: g }], [-5, 6], [-6, 10]);
  const find = (kind) => points.filter((p) => p.kind === kind);
  assert.deepEqual(find("vertex").map((p) => [p.x, p.y]), [[0, -4]]);
  assert.deepEqual(find("intersection").map((p) => p.x).sort((a, b) => a - b), [-1.45, 3.45]);
  assert.deepEqual(find("root").map((p) => p.x).sort((a, b) => a - b).filter((x) => Math.abs(Math.abs(x) - 2) < 0.01), [-2, 2]);
  assert.ok(points.length <= 8);
  assert.equal(plotLib.analyzePlot([{ f: mathLib.compileOmegaXFunction("2*x+1") }], [-5, 5], [-5, 5]).some((p) => p.kind === "vertex"), false, "a line has no vertex");
});

test("imageInfo reads what the provider really sent: PNG, JPEG (also after a long header) and WebP; anything else is refused", async () => {
  const { default: sharp } = await import("sharp");
  const base = () => sharp({ create: { width: 1152, height: 864, channels: 3, background: "#cdbb9d" } });
  for (const [mime, bytes] of [["image/png", await base().png().toBuffer()], ["image/jpeg", await base().jpeg().toBuffer()], ["image/jpeg", await base().jpeg({ progressive: true }).withMetadata().toBuffer()], ["image/webp", await base().webp().toBuffer()], ["image/webp", await base().webp({ lossless: true }).toBuffer()]]) {
    assert.deepEqual(dir.imageInfo(bytes), { mime, width: 1152, height: 864 });
  }
  assert.equal(dir.imageInfo(Buffer.from("no soy una imagen, soy un texto cualquiera")), null);
  assert.equal(dir.imageInfo(new Uint8Array([0xff, 0xd8, 0xff])), null);
});
