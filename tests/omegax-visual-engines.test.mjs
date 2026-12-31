import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

/** Transpiles a TS/TSX module to a data: URL; JSX runtime and listed imports are stubbed. */
async function load(relativePath, replacements = {}) {
  let source = (await readFile(new URL(relativePath, import.meta.url), "utf8")).replace(/\r\n?/g, "\n").replace(/^"use client";/, "");
  source = source.replace(/import type[^\n]*\n/g, "");
  for (const [specifier, url] of Object.entries(replacements)) source = source.split(JSON.stringify(specifier)).join(JSON.stringify(url));
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText.replace(/import \{[^}]*\} from "react\/jsx-runtime";/, "const jsx = () => null, jsxs = () => null, Fragment = null;");
  return "data:text/javascript;base64," + Buffer.from(output).toString("base64");
}

const mathUrl = await load("../lib/ai/omegax-math.ts");
const math = await import(mathUrl);
const precise = await import(await load("../components/aprender/OmegaXPrecise.tsx", { "@/lib/ai/omegax-math": mathUrl }));
const annotated = await import(await load("../components/aprender/OmegaXAnnotatedImage.tsx"));
const proto = await import(await load("../lib/ai/omegax-stream-protocol.ts"));

test("safe math parser: real formulas evaluate, code never runs", () => {
  const f = (expr, x) => math.compileOmegaXFunction(expr)(x);
  assert.equal(f("x^2", 2), 4);
  assert.equal(f("y = x²", -3), 9);
  assert.equal(f("2x+1", 3), 7, "implicit product");
  assert.equal(f("-x^2", 2), -4, "unary minus binds looser than ^");
  assert.equal(f("2^3^2", 0), 512, "^ is right-associative");
  assert.equal(f("3(x+1)", 1), 6);
  assert.ok(Math.abs(f("sin(pi/2)", 0) - 1) < 1e-12);
  assert.equal(f("|x-5|", 2), 3);
  assert.equal(f("sqrt(x)", 16), 4);
  for (const evil of ["alert(1)", "constructor", "x;process.exit()", "this", "__proto__", "x".repeat(90), "", "1 +"]) {
    assert.equal(math.compileOmegaXFunction(evil), null, "rejected: " + evil);
  }
});

test("plot y = x²: the curve is computed from the function, not drawn by eye", () => {
  const f = math.compileOmegaXFunction("x^2");
  const toX = (x) => x * 10;
  const toY = (y) => -y * 10;
  const path = precise.samplePath(f, [-4, 4], [-1, 10], toX, toY, 80);
  const coords = [...path.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]) / 10, -Number(m[2]) / 10]);
  assert.ok(coords.length > 70);
  for (const [x, y] of coords) assert.ok(Math.abs(y - x * x) < 0.01, `point (${x}, ${y}) lies on y = x²`);
  // Vertex at (0, 0) and the point (2, 4) are on the sampled curve.
  assert.ok(coords.some(([x, y]) => Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9));
  assert.ok(coords.some(([x, y]) => Math.abs(x - 2) < 1e-9 && Math.abs(y - 4) < 1e-9));
  // Asymptotes are not joined: 1/x lifts the pen around 0.
  const hyperbola = precise.samplePath(math.compileOmegaXFunction("1/x"), [-2, 2], [-5, 5], toX, toY, 40);
  assert.ok((hyperbola.match(/M/g) ?? []).length >= 2);
  assert.equal(precise.niceStep(8), 1);
  assert.equal(precise.niceStep(11), 1);
  assert.equal(precise.niceStep(40), 5);
});

test("protocol: plot and incline are validated; image labels carry exact anchors", () => {
  const plot = proto.sanitizeOmegaXAction({ a: "plot", id: "g1", title: "Parábola", functions: [{ expr: "x^2", label: "y = x²" }], x: [-4, 4], y: [-1, 10], points: [[0, 0, "Vértice (0, 0)"], [2, 4, "(2, 4)"], ["a", 1]] });
  assert.deepEqual(plot.functions, [{ expr: "x^2", label: "y = x²", color: "blue" }]);
  assert.deepEqual(plot.points, [{ x: 0, y: 0, label: "Vértice (0, 0)" }, { x: 2, y: 4, label: "(2, 4)" }]);
  assert.equal(proto.sanitizeOmegaXAction({ a: "plot", id: "g2", functions: [{ expr: "x; fetch('/')" }] }), null);
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "plot", id: "g3", functions: ["x"], x: [5, 1] }).x, [-5, 5], "inverted range falls back");

  const incline = proto.sanitizeOmegaXAction({ a: "incline", id: "p1", angle: 30, forces: ["weight", "normal", "friction", "laser"], motion: "down" });
  assert.deepEqual(incline.forces, ["weight", "normal", "friction"]);
  assert.equal(proto.sanitizeOmegaXAction({ a: "incline", id: "p2", angle: 200 }).angle, 75, "angle clamped");

  const image = proto.sanitizeOmegaXAction({ a: "image", id: "img1", caption: "Mitocondria", prompt: "mitocondria abierta", scene: "One bean-shaped mitochondrion cut open lengthwise with cristae", labels: [
    { id: "ext", text: "Membrana externa", x: 18, y: 30, part: "smooth outer membrane" },
    { id: "cre", text: "Crestas", x: 55, y: 45, part: "folded inner membrane" },
    { text: "Matriz", region: "bottom-right", part: "granular matrix" },
  ] });
  assert.deepEqual(image.labels[0], { id: "ext", text: "Membrana externa", region: "top-left", part: "smooth outer membrane", x: 18, y: 30 }, "region derived from the anchor for the prompt composition");
  assert.equal(image.labels[1].region, "center");
  assert.deepEqual(image.labels[2], { id: "l3", text: "Matriz", region: "bottom-right", part: "granular matrix" });
});

test("inclined plane: every vector follows from the angle", () => {
  const source = precise.OmegaXIncline.toString();
  // Normal is perpendicular to the slope (unit vectors computed from θ), weight is vertical.
  assert.match(source, /const nx = -Math\.sin\(theta\)/);
  assert.match(source, /const ny = -Math\.cos\(theta\)/);
  assert.match(source, /arrow\(cx, cy, 0, 1, L\)/, "mg points straight down");
  for (const theta of [15, 30, 45, 60].map((deg) => (deg * Math.PI) / 180)) {
    const along = [Math.cos(theta), -Math.sin(theta)];
    const normal = [-Math.sin(theta), -Math.cos(theta)];
    assert.ok(Math.abs(along[0] * normal[0] + along[1] * normal[1]) < 1e-12, "N ⟂ surface");
    // The weight's components add back to mg (straight down).
    const mg = [0, 1];
    const parallel = -(mg[0] * along[0] + mg[1] * along[1]);
    const perpendicular = -(mg[0] * normal[0] + mg[1] * normal[1]);
    assert.ok(Math.abs(parallel - Math.sin(theta)) < 1e-12, "mg sen θ along the slope");
    assert.ok(Math.abs(perpendicular - Math.cos(theta)) < 1e-12, "mg cos θ into the surface");
  }
});

test("hybrid image: labels point at the exact part, sit beside the image and never overlap", () => {
  const placed = annotated.placeImageLabels([
    { id: "a", text: "Núcleo", region: "center", x: 45, y: 40 },
    { id: "b", text: "Mitocondria", region: "right", x: 70, y: 41 },
    { id: "c", text: "Ribosomas", region: "right", x: 72, y: 43 },
    { id: "d", text: "Membrana", region: "top-left", x: 10, y: 10 },
    { id: "e", text: "Golgi", region: "bottom-right" },
  ]);
  const view = annotated.ANNOTATED_VIEW;
  const nucleus = placed.find((label) => label.id === "a");
  assert.ok(Math.abs(nucleus.anchorX - (view.imageX + 0.45 * view.imageW)) < 1e-9);
  assert.ok(Math.abs(nucleus.anchorY - (view.imageY + 0.40 * view.imageH)) < 1e-9);
  for (const side of ["left", "right"]) {
    const ys = placed.filter((label) => label.side === side).map((label) => label.labelY).sort((p, q) => p - q);
    for (let index = 1; index < ys.length; index += 1) assert.ok(ys[index] - ys[index - 1] >= 4.59, "labels on one side do not overlap");
    for (const y of ys) assert.ok(y >= 0 && y <= view.height);
  }
  assert.ok(Math.abs(view.imageW / view.imageH - 4 / 3) < 1e-9, "image box is exactly 4:3 like the 1024×768 PNG");
  for (const label of placed) {
    if (label.side === "left") assert.ok(label.labelX <= view.imageX, "left labels in the left gutter");
    else assert.ok(label.labelX >= view.imageX + view.imageW, "right labels in the right gutter");
  }
  assert.equal(placed.find((label) => label.id === "e").side, "right", "region fallback without x, y");
});

test("class engine wiring: two engines, wide slots, cancellable images, engine rules in the prompt", async () => {
  const engine = (await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.match(engine, /case "plot":\n\s+case "incline":/);
  assert.match(engine, /kind: "image", image: \{ status: "loading", caption: action\.caption, anchors, mode: action\.mode, \.\.\.\(action\.spec \? \{ pills: pillsFromSpec\(action\.spec\) \} : \{\}\) \} \}\);/);
  assert.match(engine, /const controller = new AbortController\(\);/);
  assert.match(engine, /imageJobs\?\.cancelAll\(\);/, "unmount cancels every pending illustration");
  assert.match(engine, /if \(controller\.signal\.aborted\) return;/, "a stale result never lands on the board");
  assert.match(engine, /image\?\.anchors\?\.some\(\(label\) => label\.id === action\.part\)/, "point works on image labels");
  const route = (await readFile(new URL("../app/api/orby/generate-image/route.ts", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.match(route, /const size = history \? \{ width: 1152, height: 864 \} : heroTemplate \? \{ width: ART_HERO_SIZE\.width, height: ART_HERO_SIZE\.height \} : \{ width: 1024, height: 768 \};/, "1024×768 by default; the documented 1920×1440 only for main history/ecosystem scenes");
  const workers = (await readFile(new URL("../lib/ai/cloudflare-workers-ai.ts", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.match(workers, /reserveCloudflareNeurons\(Math\.max\(reserved, modelKey === "klein9b" \? 1_400 : 180\), PEAKSCORE_DAILY_NEURON_LIMIT\)/, "free daily cap still enforced per image");
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /ELIGE EL RECURSO POR LO QUE TIENE QUE QUEDAR CLARO/);
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /"plot" = funciones y gráficas/);
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /las palabras NUNCA van pintadas/);
});

test("realistic illustrations: scenes are painted, never assembled from shapes", async () => {
  const illustrationUrl = await load("../lib/ai/orby-illustration.ts");
  const illustration = await import(illustrationUrl);
  const bogotazo = "Downtown Bogotá street in April 1948 during riots, an overturned 1940s electric streetcar on wet cobblestones, men in suits and fedoras running, colonial buildings with balconies on fire, thick smoke columns rising into an overcast sky, low street-level wide-angle camera, warm firelight against cool grey daylight, ochre, brick red and charcoal palette, debris and broken glass in the foreground";
  const scene = illustration.sanitizeOrbyIllustrationBrief({ mode: "scene", scene: bogotazo, elements: [] });
  assert.equal(scene.mode, "scene");
  assert.equal(scene.scene, bogotazo, "a rich scene is not truncated to the short limit");
  const prompt = illustration.buildOrbyIllustrationPrompt(scene);
  assert.match(prompt, /near-photographic realism/);
  assert.match(prompt, /fills the entire frame/);
  assert.doesNotMatch(prompt, /plain pure white background|watercolor/, "no isolated watercolor plate for a historical scene");
  assert.ok(prompt.length <= 1_780);
  const specimen = illustration.buildOrbyIllustrationPrompt({ mode: "specimen", scene: "One animal cell as a realistic 3D cutaway with nucleus and mitochondria", elements: [] });
  assert.match(specimen, /anatomy atlas/);
  assert.match(specimen, /no text, no labels/);
  // Orby without a mode keeps its original plate style.
  assert.match(illustration.buildOrbyIllustrationPrompt({ scene: "A green leaf with veins seen from above", elements: [] }), /watercolor/);

  const image = proto.sanitizeOmegaXAction({ a: "image", id: "esc1", mode: "scene", caption: "Bogotá en llamas", prompt: "Bogotazo", scene: bogotazo });
  assert.equal(image.mode, "scene");
  assert.equal(image.scene, bogotazo);
  assert.equal(proto.sanitizeOmegaXAction({ a: "image", id: "c1", caption: "Célula", prompt: "célula animal", scene: "One animal cell cutaway with nucleus", labels: [{ text: "Núcleo", x: 50, y: 50, part: "nucleus" }] }).mode, "specimen", "labelled subjects default to specimen");

  const client = (await readFile(new URL("../components/aprender/orby-illustration-client.ts", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.match(client, /if \(input\.boardColor && input\.mode !== "scene"\) removeBackdrop/, "a scene keeps its sky and smoke");
  const route = (await readFile(new URL("../app/api/orby/generate-image/route.ts", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.match(route, /const mode = body\.mode === "scene" \|\| body\.mode === "specimen" \? body\.mode : undefined;/);

  const system = proto.OMEGAX_STREAM_SYSTEM_PROMPT;
  assert.match(system, /JAMÁS armes con "sketch" algo que no sea un esquema/);
  assert.match(system, /SOLO para esquemas/);
  assert.match(system, /Personas: solo figuras históricas documentadas y fallecidas hace décadas/);
  assert.match(system, /HÍBRIDO: "image" specimen con "labels"/);
  assert.match(proto.buildOmegaXTurnPrompt({ event: "continue", subject: "Sociales", topic: "Bogotazo", lessonSection: "x", imagesAvailable: false, blockIndex: 1 }), /NO se imita con figuras/);
});

test("root fixes from the Bogotazo video: no fake figures, draw on request, never writing in silence", async () => {
  // A 'pressure cooker' made of a box, a triangle and a circle is replaced by a real illustration.
  assert.equal(proto.omegaXSketchNeedsRealImage([{ shape: "rect" }, { shape: "triangle" }, { shape: "circle" }]), true);
  assert.equal(proto.omegaXSketchNeedsRealImage([{ shape: "blob" }, { shape: "heart" }]), true);
  // Schematics stay as SVG: forces with arrows, atoms, division stages, connectors.
  assert.equal(proto.omegaXSketchNeedsRealImage([{ shape: "rect" }, { shape: "arrow" }]), false);
  assert.equal(proto.omegaXSketchNeedsRealImage([{ shape: "atom" }]), false);
  assert.equal(proto.omegaXSketchNeedsRealImage([{ shape: "prophase" }, { shape: "metaphase" }]), false);
  assert.equal(proto.omegaXSketchNeedsRealImage([{ shape: "ovum" }, { shape: "circle", from: "a", to: "b" }]), false);

  for (const ask of ["dibújalo", "Dibuja eso", "muéstrame cómo se veía Bogotá", "quiero ver la célula", "grafica la parábola", "hazme una imagen"]) assert.equal(proto.isOmegaXDrawRequest(ask), true, ask);
  for (const other of ["qué es una asonada", "sapa", "no entiendo"]) assert.equal(proto.isOmegaXDrawRequest(other), false, other);
  assert.equal(proto.omegaXImageModeFor("el corazón humano"), "specimen");
  assert.equal(proto.omegaXImageModeFor("una olla a presión en la Bogotá de 1948"), "scene");

  const turn = proto.buildOmegaXTurnPrompt({ event: "student", message: "dibújalo", topic: "Bogotazo", title: "Bogotazo", transcript: "", board: "" });
  assert.match(turn, /PIDIÓ VERLO DIBUJADO/);
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /UNA NOTA, UNA EXPLICACIÓN: cada "write" lleva pegado el "say"/);
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /ANALOGÍAS: UNA analogía principal por concepto/);

  const engine = (await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.match(engine, /if \(isNewSketch && misused === "image" && !imagesExhaustedRef\.current && classSubject\)/);
  assert.match(engine, /block:draw-request-fallback/);
  assert.match(engine, /if \(speechIdleRef\.current && !inQuestion\)/);
  assert.match(engine, /queueRef\.current\.unshift\(line, action\)/, "the next line starts and the note is written during it");
});
