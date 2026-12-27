import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Internal tokens must never reach the board, the voice or the subtitles.
// Regression: the mitosis recording showed "[key:ciclo celular]", "[key:profase]",
// "[key:plano ecuatorial]" and "[key:citocinesis]" written on the board.
// The real guard, the real protocol sanitizer and the real ink parser run here
// (the alias hook of tests/helpers resolves the guard import).

globalThis.__omegaxLeakLog = [];
const load = async (path) => {
  const source = (await readFile(new URL(path, import.meta.url), "utf8")).replace(/^import type[^\n]*\n/gm, "").replace(/^import \{ type [^\n]*\n/gm, "");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
};
const guard = await load("../lib/ai/omegax-text-guard.ts");
const ink = await load("../lib/ai/omegax-ink.ts");
const proto = await load("../lib/ai/omegax-stream-protocol.ts");
const { guardOmegaXText, safeOmegaXText, hasOmegaXLeak } = guard;

const RECORDING_CASES = [
  ["[key:ciclo celular]", "ciclo celular"],
  ["[key:profase]", "profase"],
  ["[key:plano ecuatorial]", "plano ecuatorial"],
  ["[key:citocinesis]", "citocinesis"],
];

test("the four tokens of the recording are resolved to their words, as concept ink", () => {
  for (const [token, words] of RECORDING_CASES) {
    const note = `Concepto clave: ${token} ocurre antes de la mitosis.`;
    const safe = safeOmegaXText(note);
    assert.equal(hasOmegaXLeak(safe), false, safe);
    assert.ok(!safe.includes("[key:"), safe);
    const parsed = ink.parseOmegaXInk(note);
    assert.equal(parsed.text, `Concepto clave: ${words} ocurre antes de la mitosis.`);
    assert.equal(parsed.inks.length, 1);
    assert.equal(parsed.inks[0].color, "orange");
    assert.equal(parsed.text.slice(parsed.inks[0].start, parsed.inks[0].end), words);
    // The voice and the subtitles read the plain words.
    assert.equal(ink.stripOmegaXInk(note), parsed.text);
  }
});

test("the protocol never lets a token through, in any text field of any action", () => {
  const leaky = "La [key:profase] viene después de la [clave:interfase] {{phase}} (omegax.fase.metafase) %s";
  // Every string of the action, however deep (JSON punctuation is not content).
  const strings = (value) => typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
  const check = (value, label) => {
    for (const text of strings(value)) {
      assert.equal(hasOmegaXLeak(text), false, `${label}: ${text}`);
      assert.ok(!/\[(?:key|clave|concepto):/.test(text), `${label}: ${text}`);
    }
  };
  const actions = [
    { a: "say", text: leaky },
    { a: "ask", text: "¿Qué pasa en la [key:anafase]? {{x}}" },
    { a: "write", id: "n1", style: "key", text: leaky },
    { a: "write", id: "n2", style: "list", text: `1. [key:ciclo celular]\n2. [concepto:citocinesis]\n3. board.title` },
    { a: "circle", target: "n1", words: "[key:profase]" },
    { a: "highlight", target: "n1", words: "[key:profase]" },
    { a: "sketch", id: "s1", parts: [{ id: "p1", shape: "circle", x: 50, y: 30, w: 20, h: 20, color: "blue", label: "[key:núcleo]" }] },
    { a: "image", id: "i1", prompt: "Célula en [key:metafase] con huso mitótico", caption: "[key:metafase]", scene: "Una célula animal en metafase con los cromosomas alineados en el plano ecuatorial.", labels: [{ text: "[key:huso]", part: "fibras del huso", region: "left" }] },
    { a: "plan", goal: "Explicar [key:mitosis]", outline: ["[key:interfase]", "[key:profase]"] },
    { a: "table", id: "t1", title: "[key:fases]", headers: ["Fase", "{{col}}"], rows: [["[key:profase]", "se condensan"]] },
    { a: "diagram", id: "d1", title: "[key:ciclo]", nodes: [{ id: "a", label: "[key:G1]" }, { id: "b", label: "S" }], edges: [{ from: "a", to: "b" }] },
  ];
  for (const action of actions) {
    const sanitized = proto.sanitizeOmegaXAction(action);
    assert.ok(sanitized, JSON.stringify(action).slice(0, 60));
    check(sanitized, action.a);
  }
});

test("every kind of internal token is resolved, not only [key:…]", () => {
  const cases = [
    ["Mira la [Key: profase] ahora", "Mira la [naranja:profase] ahora"],
    ["[concepto:citocinesis] divide el citoplasma", "[naranja:citocinesis] divide el citoplasma"],
    ["[foo:bar] y [x_y.z:baz qux]", "bar y baz qux"],
    ["Hola {{studentName}}, bienvenido", "Hola, bienvenido"],
    ["Total: ${total} células", "Total: células"],
    ["Etapa $t(omegax.stage.title) lista", "Etapa lista"],
    ["Valor %s y %1$d", "Valor y"],
    ["<<fase>> uno", "uno"],
    ["Fase omegax.fase.profase del ciclo", "Fase profase del ciclo"],
    ["Título board.title", "Título"],
    ["El ciclo_celular.fases.mitosis es", "El mitosis es"],
    ["Resultado [object Object] aquí", "Resultado aquí"],
    ["Valor undefined y NaN", "Valor y"],
    ["[rojo:[key:profase]] es la primera", "[rojo:profase] es la primera"],
  ];
  for (const [input, expected] of cases) {
    const out = guardOmegaXText(input);
    assert.equal(out.text, expected, input);
    assert.equal(hasOmegaXLeak(out.text), false, out.text);
    assert.ok(out.leaks.length >= 1, input);
  }
});

test("a token cut by a length limit loses its opening instead of showing half a tag", () => {
  const cut = safeOmegaXText("La fase siguiente es [key:plano ecuato");
  assert.equal(cut, "La fase siguiente es plano ecuato");
  assert.equal(hasOmegaXLeak(cut), false);
  assert.equal(safeOmegaXText("Ver [key:]"), "Ver");
  assert.equal(safeOmegaXText("[key:]"), "");
});

test("legitimate text is left exactly as written", () => {
  const fine = [
    "Liberales [rojo:Gaitán] y [azul:Conservadores]",
    "Ver la figura [1] y la nota [2]",
    "El intervalo [1, 5] incluye 3.14 y 2.5",
    "Llega a las 10:30 y sale a las 11:45",
    "Visita https://www.icfes.gov.co/saber-11 o www.icfes.gov.co",
    "Es decir, p. ej. la mitosis, etc. Sigue la meiosis.",
    "f(x) = 2x + 1 y g(x) = x^2",
    "Fase 3: metafase. Fase 4: anafase.",
    "Dato clave: la interfase NO es una fase de la mitosis",
    "Correo: ayuda@peakscore.co",
    "El conjunto {1, 2, 3} tiene tres elementos",
  ];
  for (const text of fine) {
    assert.equal(safeOmegaXText(text), text, text);
    assert.equal(hasOmegaXLeak(text), false, text);
  }
});

test("idempotent: guarding twice changes nothing more", () => {
  for (const sample of ["[key:a b] {{x}} omegax.fase.profase", "[rojo:[key:profase]] y [foo:bar]", "Hola [key:", "texto normal"]) {
    const once = safeOmegaXText(sample);
    assert.equal(safeOmegaXText(once), once, sample);
  }
});

test("generated leaks: no tag/payload combination survives", () => {
  const tags = ["key", "KEY", "Key", "clave", "concepto", "concept", "term", "termino", "keyword", "label", "tag", "foo", "x1", "nota", "def"];
  const payloads = ["ciclo celular", "profase", "plano ecuatorial", "citocinesis", "huso mitótico", "ADN", "núcleo", "a b c d e f"];
  let count = 0;
  for (const tag of tags) for (const payload of payloads) {
    for (const wrap of [(t) => t, (t) => `Antes ${t} después.`, (t) => `[rojo:${t}]`, (t) => `${t}${t}`]) {
      const sample = wrap(`[${tag}:${payload}]`);
      const safe = safeOmegaXText(sample);
      assert.equal(hasOmegaXLeak(safe), false, `${sample} → ${safe}`);
      assert.ok(safe.includes(payload), `${sample} → ${safe}`);
      count += 1;
    }
  }
  assert.ok(count >= 400);
});

test("what leaked is logged for development and is never part of the student's text", () => {
  globalThis.__omegaxLeakLog.length = 0;
  const safe = safeOmegaXText("Mira [key:profase] y {{x}}");
  assert.ok(globalThis.__omegaxLeakLog.length >= 2);
  assert.ok(globalThis.__omegaxLeakLog.some((leak) => leak.kind === "concept-tag" && leak.token === "[key:profase]"));
  assert.ok(!/token|error|undefined|key|\{\{/i.test(safe), safe);
  globalThis.__omegaxLeakLog.length = 0;
  safeOmegaXText("Texto limpio sin nada raro");
  assert.equal(globalThis.__omegaxLeakLog.length, 0);
});

test("the prompt tells the model which brackets exist, and the class paints through the guarded parser", async () => {
  const prompt = await readFile(new URL("../lib/ai/omegax-stream-protocol.ts", import.meta.url), "utf8");
  assert.match(prompt, /NUNCA escribas \[key:…\], \[clave:…\]/);
  const inkSource = await readFile(new URL("../lib/ai/omegax-ink.ts", import.meta.url), "utf8");
  assert.match(inkSource, /safeOmegaXText\(input\)/);
  const classSource = await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8");
  assert.match(classSource, /parseOmegaXInk\(action\.text\)/);
});
