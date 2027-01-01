import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = await readFile(new URL("../lib/ai/omegax-modality.ts", import.meta.url), "utf8");
const intent = await import("../lib/ai/omegax-topic-intent.ts");
const mod = { exports: {} };
new Function("module", "exports", "require", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports, (name) => (name === "@/lib/ai/omegax-topic-intent" ? intent : require(name)));
const { chooseModality, scienceKindFor, OMEGAX_MODALITY_PROMPT, planVisualStrategy, visualPlanDirective, createPlanEnforcementState, enforceVisualPlan } = mod.exports;

test("each kind of content maps to its modality", () => {
  assert.equal(chooseModality("las partes de la célula"), "illustration");
  assert.equal(chooseModality("las fases de la mitosis"), "process");
  assert.equal(chooseModality("la cadena trófica de un lago"), "diagram");
  assert.equal(chooseModality("la pendiente de una función lineal"), "graph");
  assert.equal(chooseModality("línea de tiempo de la independencia"), "timeline");
  assert.equal(chooseModality("haz otro dibujo"), "free");
});

test("definitions and reading get a purposeful visual anchor instead of a blank board", () => {
  assert.equal(chooseModality("qué es una metáfora"), "illustration");
  assert.equal(chooseModality("la idea principal del texto"), "illustration");
  const metaphor = planVisualStrategy({ topic: "qué es una metáfora" });
  assert.equal(metaphor.strategy, "complete-guided");
  assert.match(visualPlanDirective(metaphor), /image con spec/);
});

test("structure and process use the engine recipes instead of freehand", () => {
  assert.equal(scienceKindFor("la célula animal"), "cell");
  assert.equal(scienceKindFor("la mitosis paso a paso"), "mitosis");
  assert.equal(scienceKindFor("el ciclo completo de la mitosis"), "mitosis-overview");
  assert.equal(scienceKindFor("la función cuadrática"), null);
  assert.match(OMEGAX_MODALITY_PROMPT, /no dibujes solo porque haya espacio/);
});

const { planVisualStrategy, interpretStudentVisualRequest, enforceVisualPlan, createPlanEnforcementState, visualCueForNarration, actionsForStudentIntent, visualPlanDirective } = mod.exports;

test("strategy: the planner chooses how to teach, not only whether to draw", () => {
  // A — a structure the student already knows something about: complete illustration, then guided explanation.
  const a = planVisualStrategy({ topic: "la célula animal", prior: "algo" });
  assert.equal(a.strategy, "complete-guided"); assert.equal(a.kind, "cell"); assert.deepEqual(a.action, {});
  // B — starting from zero (or asking for it): built layer by layer.
  const b = planVisualStrategy({ topic: "la célula animal", prior: "ninguno", level: "basico" });
  assert.equal(b.strategy, "progressive-build"); assert.equal(b.action.reveal, "build");
  assert.equal(planVisualStrategy({ topic: "la célula animal", request: "dibújala por partes desde cero" }).strategy, "progressive-build");
  // C — advanced / "por dentro": whole piece, layers revealed.
  const c = planVisualStrategy({ topic: "la célula animal por dentro", level: "avanzado" });
  assert.equal(c.strategy, "layered-reveal"); assert.equal(c.action.reveal, "layers");
  // D — contrast.
  const d = planVisualStrategy({ topic: "célula animal frente a célula vegetal" });
  assert.equal(d.strategy, "compare"); assert.equal(d.action.variant, "compare"); assert.equal(d.kind, "cell");
  assert.equal(planVisualStrategy({ topic: "mitosis frente a meiosis" }).strategy, "compare");
  // E — change over time.
  assert.equal(planVisualStrategy({ topic: "las fases de la mitosis" }).strategy, "animated-process");
  assert.equal(planVisualStrategy({ topic: "un circuito eléctrico" }).strategy, "animated-process");
  // F — an exercise being solved.
  assert.equal(planVisualStrategy({ topic: "resuelve este problema de suma de vectores" }).strategy, "guided-solve");
  // A construction in mathematics is built; history opens with the whole context; a definition needs no drawing.
  assert.equal(planVisualStrategy({ topic: "el teorema de Pitágoras" }).strategy, "progressive-build");
  assert.equal(planVisualStrategy({ topic: "línea de tiempo de la independencia" }).strategy, "complete-guided");
  assert.equal(planVisualStrategy({ topic: "qué es una metáfora" }).strategy, "complete-guided");
  // The strategy is not a single recipe: the same topic gives different answers for different students.
  const strategies = new Set([a, b, c, d].map((plan) => plan.strategy));
  assert.equal(strategies.size, 4);
  for (const plan of [a, b, c, d]) assert.ok(plan.reason.length > 20 && plan.beats.length >= 3);
});

test("raster requests are not silently converted into generic science SVGs by keyword", () => {
  const state = createPlanEnforcementState();
  const atom = enforceVisualPlan(
    planVisualStrategy({ topic: "Modelo del átomo" }),
    { a: "image", id: "atom", caption: "Modelo del átomo", prompt: "Ilustración editorial de un átomo" },
    state
  );
  assert.equal(atom.action.a, "image", "un átomo no se convierte en geometría SVG genérica");
  const molecule = enforceVisualPlan(
    planVisualStrategy({ topic: "Molécula de agua" }),
    { a: "image", id: "water", caption: "Molécula de agua", prompt: "Ilustración editorial molecular" },
    state
  );
  assert.equal(molecule.action.a, "image");
  const cell = enforceVisualPlan(
    planVisualStrategy({ topic: "Célula vegetal" }),
    { a: "image", id: "plant", caption: "Célula vegetal", prompt: "Ilustración de célula vegetal" },
    state
  );
  assert.equal(cell.action.a, "science", "la célula conserva el renderizador existente");
  assert.equal(cell.action.kind, "cell");
  const circuit = enforceVisualPlan(
    planVisualStrategy({ topic: "Circuito eléctrico" }),
    { a: "image", id: "circuit", caption: "Circuito eléctrico", prompt: "Ilustración de circuito" },
    state
  );
  assert.equal(circuit.action.a, "science", "el circuito conserva su geometría exacta");
});

test("non-3D concepts get raster illustration while validated scientific recipes and exact graphs stay native", () => {
  const history = planVisualStrategy({ topic: "La Segunda Guerra Mundial" });
  assert.equal(history.strategy, "complete-guided");
  assert.match(visualPlanDirective(history), /image con spec/);
  const concept = planVisualStrategy({ topic: "Qué es la metáfora" });
  assert.match(visualPlanDirective(concept), /image con spec/);
  const cell = planVisualStrategy({ topic: "La célula vegetal" });
  assert.equal(cell.kind, "cell");
  assert.equal(cell.strategy, "progressive-build");
  const mitosis = planVisualStrategy({ topic: "La mitosis" });
  assert.equal(mitosis.kind, "mitosis");
  assert.equal(mitosis.strategy, "animated-process");
  const graph = planVisualStrategy({ topic: "La pendiente de una función lineal" });
  assert.equal(graph.strategy, "guided-solve");
  assert.match(graph.reason, /plot|gráfica exacta/);
});

test("strategy: the six things a student can ask of the board map to one intent each", () => {
  assert.deepEqual(interpretStudentVisualRequest("quiero ver la ilustración completa"), { intent: "show-complete" });
  assert.deepEqual(interpretStudentVisualRequest("dibújala por partes"), { intent: "build-by-parts" });
  assert.deepEqual(interpretStudentVisualRequest("muéstrame la siguiente etapa"), { intent: "next-stage" });
  assert.deepEqual(interpretStudentVisualRequest("acércame el núcleo"), { intent: "zoom", part: "nucleo" });
  assert.deepEqual(interpretStudentVisualRequest("acerca las crestas de la mitocondria"), { intent: "zoom", part: "crestas" });
  assert.deepEqual(interpretStudentVisualRequest("vuelve a la vista general"), { intent: "overview" });
  assert.deepEqual(interpretStudentVisualRequest("explícame el aparato de Golgi otra vez"), { intent: "explain-again", part: "golgi" });
  assert.equal(interpretStudentVisualRequest("gracias"), null);
  assert.match(mod.exports.OMEGAX_MODALITY_PROMPT, /no dibujes solo porque haya espacio/);
  assert.match(mod.exports.OMEGAX_MODALITY_PROMPT, /ilustraci[oó]n completa y luego explicaci[oó]n guiada/);
});

// ── The planner is the authority: the model asks, the plan decides ──
test("the plan fixes the strategy of each class: cell, construction, comparison, DNA, mitosis, circuit and Bogotazo", () => {
  // A cell is built from its parts while it is explained; with solid knowledge, or if he asks for it whole, it is drawn complete first. A neuron is drawn complete.
  assert.equal(planVisualStrategy({ topic: "La célula animal" }).strategy, "progressive-build");
  assert.equal(planVisualStrategy({ topic: "La célula animal", prior: "solido" }).strategy, "complete-guided");
  assert.equal(planVisualStrategy({ topic: "La célula animal", request: "muéstrame la célula completa" }).strategy, "complete-guided");
  assert.equal(planVisualStrategy({ topic: "La neurona" }).strategy, "complete-guided");
  assert.equal(planVisualStrategy({ topic: "Construimos una célula" }).strategy, "progressive-build");
  assert.equal(planVisualStrategy({ topic: "Construimos una célula" }).action.reveal, "build");
  assert.equal(planVisualStrategy({ topic: "Célula animal frente a vegetal" }).strategy, "compare");
  assert.equal(planVisualStrategy({ topic: "ADN: la doble hélice" }).strategy, "complete-guided");
  assert.equal(planVisualStrategy({ topic: "Mitosis" }).strategy, "animated-process");
  assert.equal(planVisualStrategy({ topic: "Un circuito eléctrico" }).strategy, "animated-process");
  const bogota = planVisualStrategy({ topic: "El Bogotazo" });
  assert.equal(bogota.kind, null, "history has no recipe of the board"); assert.match(visualPlanDirective(bogota), /"spec"/);
  assert.notEqual(bogota.kind, "timeline");
  assert.match(visualPlanDirective(bogota), /obligatoria/);
});

test("a freehand sketch or generated image of something with a validated recipe becomes that recipe", () => {
  const plan = planVisualStrategy({ topic: "La célula animal" });
  const state = createPlanEnforcementState();
  const sketch = { a: "sketch", id: "s1", title: "Célula animal", parts: [{ id: "p1", shape: "circle", label: "núcleo" }] };
  const out = enforceVisualPlan(plan, sketch, state);
  assert.equal(out.action.a, "science");
  assert.equal(out.action.kind, "cell");
  assert.match(out.adapted, /sketch→science/);
  const image = enforceVisualPlan(plan, { a: "image", id: "i1", caption: "Mitocondria", prompt: "la mitocondria con sus crestas", mode: "scene" }, state);
  assert.equal(image.action.kind, "mitochondria");
  // an object with no recipe is left alone
  assert.equal(enforceVisualPlan(plan, { a: "sketch", id: "s2", title: "Una casa", parts: [] }, state).action.a, "sketch");
});

test("the strategy decides reveal and variant; a progressive build never jumps ahead of the explanation", () => {
  const build = planVisualStrategy({ topic: "Construimos una célula" });
  const state = createPlanEnforcementState();
  // the model forgets the reveal: the plan puts it back
  assert.equal(enforceVisualPlan(build, { a: "science", id: "c", kind: "cell", step: 1 }, state).action.reveal, "build");
  // and wants to jump from layer 1 to 6: it advances one layer
  assert.equal(enforceVisualPlan(build, { a: "science", id: "c", kind: "cell", reveal: "build", step: 6 }, state).action.step, 2);
  assert.equal(enforceVisualPlan(build, { a: "science", id: "c", kind: "cell", reveal: "build", step: 3 }, state).action.step, 3);
  // a complete-guided class never hides layers
  const whole = planVisualStrategy({ topic: "La neurona" });
  assert.equal(enforceVisualPlan(whole, { a: "science", id: "w", kind: "neuron", reveal: "build", step: 1 }, createPlanEnforcementState()).action.reveal, undefined);
  // a comparison is always the compare scene
  const compare = planVisualStrategy({ topic: "Célula animal frente a vegetal" });
  assert.equal(enforceVisualPlan(compare, { a: "science", id: "k", kind: "cell", variant: "animal", step: 5 }, createPlanEnforcementState()).action.variant, "compare");
});

test("what a sentence names lights up in the same segment, and 'regresemos a la escena completa' restores the overview", () => {
  const parts = ["nucleo", "nucleolo", "mitocondria", "capitolio", "tranvia", "multitud"];
  assert.deepEqual(visualCueForNarration("Observa el núcleo.", "c", parts), { a: "point", target: "c", part: "nucleo" });
  assert.deepEqual(visualCueForNarration("Dentro encontramos el nucléolo.", "c", parts), { a: "point", target: "c", part: "nucleolo" });
  assert.equal(visualCueForNarration("Ahora regresemos a la célula completa.", "c", parts).part, "vista-general");
  assert.equal(visualCueForNarration("Ahora regresemos a la escena completa.", "c", parts).part, "vista-general");
  assert.equal(visualCueForNarration("Observa el Capitolio Nacional.", "h", parts).part, "capitolio");
  assert.equal(visualCueForNarration("Acerquemos la mitocondria.", "c", parts).zoom, true);
  assert.equal(visualCueForNarration("La multitud llenó las calles y los tranvías ardieron.", "h", parts).part, "multitud", "the structure named first wins");
  assert.equal(visualCueForNarration("El Golgi empaqueta proteínas.", "c", parts), null, "a part the piece does not have is never pointed at");
});

test("the student's requests on the board become actions on the SAME drawing", () => {
  const art = { id: "c", kind: "cell", step: 3, reveal: "build" };
  assert.deepEqual(actionsForStudentIntent({ intent: "overview" }, art), [{ a: "point", target: "c", part: "vista-general" }]);
  assert.deepEqual(actionsForStudentIntent({ intent: "zoom", part: "nucleo" }, art), [{ a: "point", target: "c", part: "nucleo", zoom: true }]);
  assert.equal(actionsForStudentIntent({ intent: "next-stage" }, art)[0].step, 4);
  assert.equal(actionsForStudentIntent({ intent: "next-stage" }, art)[0].id, "c", "no new drawing is created");
  assert.equal(actionsForStudentIntent({ intent: "build-by-parts" }, art)[0].reveal, "build");
  assert.deepEqual(actionsForStudentIntent({ intent: "zoom", part: "nucleo" }, null), []);
});
