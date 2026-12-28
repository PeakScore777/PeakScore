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
const artMeta = run(compile(await text("../lib/ai/omegax-art.ts")));
const artMarkup = run(compile(await text("../lib/ai/omegax-art-markup.ts")));
const sci = run(compile(await text("../lib/ai/omegax-science-diagrams.ts")), { "./omegax-palette": palette, "./omegax-art": artMeta });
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
  // early prophase: condensed duplicated chromosomes, envelope STILL WHOLE (solid), centrosomes separating, short microtubules, NO formed spindle
  assert.ok(["cromosomas", "cinetocoros", "microtubulos", "centrosomas", "nucleo"].every((p) => parts("profase").has(p)));
  assert.ok(!parts("profase").has("huso"));
  assert.ok(stage("profase").shapes.filter((s) => s.part === "nucleo").every((s) => !s.dashed), "envelope intact in early prophase");
  assert.match(labels("profase"), /todavía completa/);
  assert.match(labels("profase"), /empiezan a formar el huso/);
  // prometaphase: envelope fragmenting (dashed), microtubules reach the kinetochores
  assert.ok(stage("prometafase").shapes.filter((s) => s.part === "nucleo").every((s) => s.dashed));
  assert.ok(["huso", "cinetocoros", "cromosomas"].every((p) => parts("prometafase").has(p)));
  assert.match(labels("prometafase"), /se fragmenta/);
  assert.match(labels("prometafase"), /se unen a los cinetocoros/);
  // the spindle fibres of prometaphase are fewer than in metaphase (still forming)
  assert.ok(stage("prometafase").shapes.filter((s) => s.part === "huso").length < stage("metafase").shapes.filter((s) => s.part === "huso").length);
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
  assert.equal(overview.captions.length, 6);
  assert.deepEqual(overview.groups.map((g) => g.title), ["Interfase", "Mitosis: núcleo", "Citocinesis: citoplasma"]);
  // citocinesis and interfase are never inside the mitosis group
  const mitosisTop = overview.groups[1].y, cytoTop = overview.groups[2].y;
  const nameY = (name) => overview.captions.find((c) => c.text.includes(name)).y;
  assert.ok(nameY("Interfase") < mitosisTop && nameY("Citocinesis") > cytoTop);
  for (const phase of ["Profase", "Metafase", "Anafase", "Telofase"]) assert.ok(nameY(phase) > mitosisTop && nameY(phase) < cytoTop, phase);
});

test("27/12 audit: the envelope does not vanish when prophase starts; interphase/cytokinesis are not mitosis phases; no 'they break and the cell dies'", () => {
  const wrong = [
    "Al comenzar la profase la envoltura nuclear desaparece.",
    "Apenas empieza la profase, la membrana nuclear se desintegra.",
    "La envoltura nuclear desaparece al empezar la profase.",
    "La citocinesis es una de las fases de la mitosis.",
    "Si los cromosomas se separan enredados se rompen y la célula muere.",
  ];
  for (const sentence of wrong) assert.ok(check.omegaXScienceError(sentence), sentence);
  const right = [
    "La envoltura nuclear sigue completa en la profase inicial y se fragmenta al final de la profase, en la prometafase.",
    "Al fragmentarse la envoltura, los microtúbulos llegan a los cromosomas y se unen a los cinetocoros.",
    "Si los cromosomas no se reparten bien, una célula hija puede recibir cromosomas de más o de menos.",
    "El ciclo celular comprende la interfase y la fase M; la fase M incluye la mitosis y la citocinesis.",
  ];
  for (const sentence of right) assert.equal(check.omegaXScienceError(sentence), null, sentence);
  assert.match(protocol, /NUNCA digas que la envoltura desaparece al comenzar la profase/);
  assert.match(protocol, /PREGUNTAS VARIADAS Y DEFENDIBLES/);
  assert.match(protocol, /errores de segregación/);
  assert.match(protocol, /Una sola pregunta activa a la vez/);
});
