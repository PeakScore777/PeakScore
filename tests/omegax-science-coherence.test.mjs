import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import ts from "typescript";

// Scientific coherence: what OmegaX is taught to say, what the checker rejects,
// and what the diagram of each stage actually draws must tell the same story.

const require = createRequire(import.meta.url);
const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
const text = async (path) => (await readFile(new URL(path, import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
const run = (code, deps = {}) => { const m = { exports: {} }; new Function("module", "exports", "require", code)(m, m.exports, (name) => deps[name] ?? require(name)); return m.exports; };
const palette = run(compile(await text("../lib/ai/omegax-palette.ts")));
const sci = run(compile(await text("../lib/ai/omegax-science-diagrams.ts")), { "./omegax-palette": palette });
const check = run(compile(await text("../lib/ai/omegax-science-check.ts")));
const protocol = await text("../lib/ai/omegax-stream-protocol.ts");

const stage = (name, variant) => sci.buildScienceScene({ kind: "mitosis", stage: name, variant }, { width: 600 });
const parts = (name, variant) => new Set(stage(name, variant).shapes.map((s) => s.part));
const labels = (name, variant) => stage(name, variant).labels.map((l) => (l.long ?? l.text).toLowerCase()).join(" | ");

test("the prompt never defines mitosis as 'produces two cells' alone: nucleus first, cytoplasm after, and cytokinesis may overlap late mitosis", () => {
  assert.match(protocol, /NUNCA defines la mitosis como 'produce dos células hijas' a secas/);
  assert.match(protocol, /mitosis \(división del NÚCLEO/);
  assert.match(protocol, /se solapa con el final de la mitosis/);
  assert.match(protocol, /ciclo celular, interfase, mitosis \(sus cuatro fases\) y citocinesis/);
  const facts = check.OMEGAX_SCIENCE_FACTS.join(" ");
  assert.match(facts, /Ciclo celular = interfase/);
  assert.match(facts, /solapa con el final de la mitosis/);
  assert.match(facts, /cromátidas hermanas/);
});

test("the checker rejects the confusions the audit found and lets the correct statements through", () => {
  const wrong = [
    "La mitosis divide el citoplasma de la célula.",
    "La citocinesis es una fase de la división del núcleo.",
    "En la anafase se duplican los cromosomas.",
    "En la profase se duplica el ADN.",
    "La interfase es la primera fase de la mitosis.",
    "En la anafase se separan los cromosomas homólogos.",
    "Los cinetocoros son los centrosomas.",
  ];
  for (const sentence of wrong) assert.ok(check.omegaXScienceError(sentence), sentence);
  const right = [
    "La mitosis reparte el núcleo y la citocinesis divide el citoplasma.",
    "La citocinesis completa la separación del citoplasma y puede empezar en la telofase.",
    "En la anafase se separan las cromátidas hermanas.",
    "Los cinetocoros son los puntos donde se unen las fibras del huso a cada cromosoma.",
    "El ADN se duplica en la fase S de la interfase.",
    "Al final se forman dos células hijas genéticamente idénticas.",
  ];
  for (const sentence of right) assert.equal(check.omegaXScienceError(sentence), null, sentence);
});

test("each diagram draws exactly what the explanation of that stage says", () => {
  // interphase: nucleus, nucleolus, loose chromatin, centrosome; NO condensed chromosomes or spindle
  assert.ok(["nucleo", "nucleolo", "cromatina", "centrosomas"].every((p) => parts("interfase").has(p)));
  assert.ok(!parts("interfase").has("cromosomas") && !parts("interfase").has("huso"));
  // prophase: condensed chromosomes with kinetochores, spindle forming, envelope dashed (breaking)
  assert.ok(["cromosomas", "cinetocoros", "huso", "centrosomas"].every((p) => parts("profase").has(p)));
  assert.match(labels("profase"), /se deshace/);
  // metaphase: spindle fibres bound to kinetochores, plate; the plate label says equatorial plane
  assert.ok(["placa", "huso", "cinetocoros", "cromosomas"].every((p) => parts("metafase").has(p)));
  assert.match(labels("metafase"), /plano ecuatorial/);
  assert.match(labels("metafase"), /cinetocoros/);
  // anaphase: sister chromatids already apart, one complete set per pole
  assert.ok(parts("anafase").has("cromatidas") && !parts("anafase").has("placa"));
  assert.match(labels("anafase"), /cromátidas hermanas ya separadas/);
  assert.match(labels("anafase"), /juego completo/);
  // telophase: two new nuclei and the furrow, chromosomes decondensing — never a spindle
  assert.match(labels("telofase"), /núcleo que se forma/);
  assert.match(labels("telofase"), /descondensan/);
  assert.ok(!parts("telofase").has("huso"));
  // cytokinesis: animal = membrane pinching; plant = cell plate growing; the labels name the right mechanism
  assert.match(labels("citocinesis"), /se estrangula|dos células hijas/);
  assert.match(labels("citocinesis", "vegetal"), /placa celular que crece/);
  assert.ok(!parts("citocinesis", "vegetal").has("surco"));
  // sister chromatids and kinetochores per chromosome: 6 chromosomes, 12 kinetochores in metaphase and anaphase
  for (const name of ["metafase", "anafase"]) assert.equal(stage(name).shapes.filter((s) => s.part === "cinetocoros").length, name === "metafase" ? 12 : 12);
});

test("no stage label contradicts the definition: nothing calls cytokinesis a phase of mitosis or interphase part of it", () => {
  for (const name of sci.MITOSIS_STAGES) for (const variant of ["animal", "vegetal"]) {
    for (const label of stage(name, variant).labels) assert.equal(check.omegaXScienceError(label.long ?? label.text), null, label.text);
  }
  const overview = sci.buildScienceScene({ kind: "mitosis-overview" }, { width: 600 });
  assert.equal(overview.title, "Interfase y mitosis");
  assert.equal(overview.captions.length, 6);
});
