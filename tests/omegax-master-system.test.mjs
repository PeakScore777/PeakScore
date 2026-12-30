import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
const cur = await import("../lib/ai/omegax-curriculum.ts");
const mas = await import("../lib/ai/omegax-mastery.ts");
const dir = await import("../lib/ai/omegax-class-director.ts");
const vis = await import("../lib/ai/omegax-data-visuals.ts");
const { placeLabels } = await import("../lib/ai/omegax-label-place.ts");
const { createPedagogy, startConcept } = await import("../lib/ai/omegax-pedagogy.ts");
const proto = await import("../lib/ai/omegax-stream-protocol.ts");
const { planResource } = await import("../lib/ai/omegax-resource-plan.ts");
const DAY = 86_400_000;

test("curriculum: official weights add up to 100 and every unit points at real competencies of its test", () => {
  for (const [subject, total] of Object.entries(dir.competencyTotals())) assert.equal(total, 100, subject);
  const ids = new Set();
  for (const u of cur.CURRICULUM) {
    assert.ok(!ids.has(u.id), u.id); ids.add(u.id);
    for (const c of u.competencies) assert.ok(cur.COMPETENCIES[u.subject].some((k) => k.id === c), u.id + " " + c);
    assert.ok(u.topics.length >= 5 && u.goal && u.mistake && u.context && u.prior.length, u.id);
  }
});
test("curriculum: every catalogued topic finds its own unit, and nothing is guessed", () => {
  const label = { matematicas: "Matemáticas", ciencias: "Ciencias Naturales", sociales: "Sociales y Ciudadanas", lectura: "Lectura Crítica", ingles: "Inglés" };
  for (const u of cur.CURRICULUM) for (const t of u.topics) assert.ok(cur.curriculumFor(t, label[u.subject]), t);
  assert.equal(cur.curriculumFor("La célula animal", "Ciencias Naturales").unit.id, "cie.celula");
  assert.equal(cur.curriculumFor("La Primera Guerra Mundial", "Sociales y Ciudadanas").unit.id, "soc.mundo-xx");
  assert.equal(cur.curriculumFor("Función cuadrática", "Matemáticas").unit.id, "mat.funciones");
  assert.equal(cur.curriculumFor("receta de arepas", "Matemáticas"), null);
});
test("director: the method and the competency change with the subject", () => {
  const d = (topic, subject, phase = "explicacion") => dir.classDirective({ topic, subject, phase, block: 0, book: {}, now: 0 });
  assert.match(d("Función cuadrática", "Matemáticas"), /comprobación e interpretación/);
  assert.match(d("El Bogotazo", "Sociales y Ciudadanas"), /sin decirle qué opinar/);
  assert.match(d("Mitosis", "Ciencias Naturales"), /interfase como una fase/);
  assert.match(d("Mitosis", "Ciencias Naturales", "icfes"), /PREGUNTA POR EVIDENCIAS/);
  assert.equal(d("algo desconocido", null), "");
});
test("mastery: one step per proof, guided success is not independence, mistakes are kept per concept", () => {
  const go = (book, phase, evidence, extra = {}) => mas.recordEvidence(book, { subject: "Matemáticas", concept: "dominio", phase, evidence, now: 10 * DAY, ...extra });
  const level = (b) => b[mas.conceptKey("Matemáticas", "dominio")].level;
  let b = {};
  for (let i = 0; i < 6; i += 1) b = go(b, "guiada", { kind: "answer", correct: true });
  assert.equal(level(b), 3);
  b = go(b, "recuperacion", { kind: "answer", correct: true }); assert.equal(level(b), 4);
  b = go(b, "icfes", { kind: "answer", correct: true }); b = go(b, "icfes", { kind: "answer", correct: true }); assert.equal(level(b), 5, "without a justification it stays at 5");
  b = go(b, "icfes", { kind: "answer", correct: true }, { justified: true }); assert.equal(level(b), 6);
  b = go(b, "icfes", { kind: "answer", correct: false }, { skill: "Argumentación" }); assert.equal(level(b), 5);
  assert.match(dir.classDirective({ topic: "Funciones", subject: "Matemáticas", concept: "dominio", phase: "guiada", block: 1, book: b, now: 10 * DAY }), /Falló antes en: Argumentación; refuerza eso, no todo el tema/);
  assert.equal(mas.dueReviews(b, "Matemáticas", 10 * DAY).length, 0);
  assert.equal(mas.dueReviews(b, "Matemáticas", 11 * DAY).length, 1);
  assert.equal(mas.dueReviews(b, "Inglés", 30 * DAY).length, 0, "subjects never mix");
  const seeded = startConcept(mas.seedPedagogy(createPedagogy(), b, "Matemáticas", "dominio"), "dominio");
  assert.equal(seeded.phase, "recuperacion", "a known concept is not taught from zero");
});
test("questions: repeated options and 'todas las anteriores' are detected", () => {
  assert.deepEqual(dir.questionDefects({ stem: "", context: "", options: { A: "2", B: "3", C: "2", D: "5" } }), ["opciones repetidas"]);
  assert.deepEqual(dir.questionDefects({ stem: "", context: "", options: { A: "uno", B: "dos", C: "tres", D: "Todas las anteriores" } }), ["todas/ninguna de las anteriores"]);
  assert.deepEqual(dir.questionDefects({ stem: "", context: "", options: { A: "-2", B: "2", C: "−3", D: "x²" } }), []);
});
test("maps: only real places, licensed source, true scale; the model cannot send coordinates", () => {
  for (const view of vis.MAP_VIEWS) {
    const file = new URL(`../public/omegax-maps/${view}.json`, import.meta.url);
    assert.ok(existsSync(file)); const m = JSON.parse(readFileSync(file, "utf8"));
    assert.match(m.source, /dominio público|CC BY 4\.0/); assert.ok(readFileSync(file).length < 160_000, view + " stays light");
    for (const [x, y] of Object.values(m.places)) assert.ok(x > 0 && y > 0 && x < m.w && y < m.h);
  }
  const col = JSON.parse(readFileSync(new URL("../public/omegax-maps/colombia.json", import.meta.url), "utf8"));
  const km = (a, b) => Math.hypot(col.places[a][0] - col.places[b][0], col.places[a][1] - col.places[b][1]) * (col.scale.km / col.scale.px);
  assert.ok(Math.abs(km("Bogotá", "Medellín") - 240) < 12, "Bogotá–Medellín ≈ 240 km in a straight line");
  const load = (v) => JSON.parse(readFileSync(new URL(`../public/omegax-maps/${v}.json`, import.meta.url), "utf8"));
  for (const p of Object.values(vis.MAP_PRESETS)) for (const moment of p.periods ?? [p]) {
    const m = load(moment.view);
    const members = moment.groups.flatMap((g) => g.members);
    assert.equal(new Set(members).size, members.length, "a country is in one bloc per period");
    for (const name of members) assert.ok(m.shapes.some((s) => s.name === name), moment.label ?? p.title + " " + name);
    for (const name of moment.places) assert.ok(m.places[name], name);
    for (const id of moment.fronts ?? []) assert.ok(m.fronts[id]?.d, id);
  }
  assert.equal(vis.MAP_PRESETS["regiones-colombia"].groups.length, 6);
  const a = proto.sanitizeOmegaXAction({ a: "map", id: "m", view: "colombia", places: ["Cali"], x: 3, coordinates: [1, 2] });
  assert.deepEqual(Object.keys(a).sort(), ["a", "groups", "id", "places", "rivers", "title", "view"]);
  assert.equal(proto.sanitizeOmegaXAction({ a: "map", id: "m", view: "narnia" }), null);
});
test("charts: statistics are computed and unreadable data is refused, never repaired", () => {
  assert.deepEqual(vis.describeData([2, 3, 3, 4, 5, 25]), { n: 6, mean: 7, median: 3.5, modes: [3], range: 23 });
  assert.deepEqual(vis.describeData([1, 2, 3]).modes, []);
  const data = [1, 2, 2, 3, 7, 9, 10, 10]; assert.equal(vis.histogramBins(data).reduce((n, b) => n + b.count, 0), data.length);
  assert.equal(proto.sanitizeOmegaXAction({ a: "chart", id: "c", type: "bar", labels: ["a", "b"], values: [1, "x"] }), null);
  assert.equal(proto.sanitizeOmegaXAction({ a: "chart", id: "c", type: "bar", labels: ["a"], values: [1, 2] }), null);
  assert.equal(proto.sanitizeOmegaXAction({ a: "chart", id: "c", type: "pie", labels: ["a", "b"], values: [1, -2] }), null);
});
test("First World War: Italy changes side by period and alliances of different years are never mixed", () => {
  const P = vis.MAP_PRESETS["primera-guerra"].periods;
  const bloc = (i, who) => P[i].groups.find((g) => g.members.includes(who))?.label ?? null;
  assert.deepEqual([0, 1, 2, 3].map((i) => bloc(i, "Italia")), ["Triple Alianza (1882)", "Italia: neutral", "Aliados", "Aliados (y EE. UU., fuera del mapa)"]);
  assert.equal(bloc(1, "Imperio otomano"), null); assert.equal(bloc(2, "Imperio otomano"), "Potencias Centrales");
  assert.equal(bloc(1, "Bulgaria"), null); assert.equal(bloc(2, "Bulgaria"), "Potencias Centrales");
  assert.match(bloc(4, "Imperio ruso"), /paz por separado/);
  assert.ok(P[2].fronts.length >= 8); assert.equal(P[5].view, "europa-1920");
  assert.equal(proto.sanitizeOmegaXAction({ a: "map", id: "g", preset: "primera-guerra", period: 99 }).period, 5);
});
test("timeline: positions are day counts, and the check is arithmetic", () => {
  const items = ["28 jun 1914 [detonante]: Sarajevo", "8 mar 1917 [revolucion]: Febrero", "11 nov 1918 [armisticio]: Compiègne", "28 jun 1919 [tratado]: Versalles"];
  const t = vis.timelineEvents(items);
  assert.equal(t.last - t.first, 1826, "28 Jun 1914 → 28 Jun 1919 = 5 × 365 + 1 leap day");
  assert.deepEqual(t.events.map((e) => e.day - t.first), [0, 984, 1597, 1826]);
  assert.ok(Math.abs(t.events[1].at - 984 / 1826) < 1e-12);
  assert.deepEqual(t.years.map((y) => y.year), [1915, 1916, 1917, 1918, 1919]);
  assert.equal(vis.parseEventDate("31 feb 1915"), null); assert.equal(vis.parseEventDate("29 feb 1916").precision, "day"); assert.equal(vis.parseEventDate("29 feb 1915"), null);
  assert.equal(vis.timelineEvents(["Antes", "Después"]).scaled, false);
});
test("labels never overlap; one with no room is reported", () => {
  const items = Array.from({ length: 6 }, () => ({ x: 100, y: 100, w: 60, h: 14 }));
  const placed = placeLabels(items, { w: 200, h: 200 });
  const boxes = placed.flatMap((p) => { if (!p) return []; const l = p.anchor === "start" ? p.x : p.anchor === "end" ? p.x - 60 : p.x - 30; return [[l, p.y - 14 * 0.78]]; });
  for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) assert.ok(Math.abs(boxes[i][0] - boxes[j][0]) >= 60 || Math.abs(boxes[i][1] - boxes[j][1]) >= 14);
});
test("resource plan: geography asks for a real map and statistics for a data chart", () => {
  assert.equal(planResource({ topic: "regiones naturales de Colombia", subject: "Ciencias Sociales" }).engine, "map");
  assert.equal(planResource({ topic: "media y mediana", subject: "Matemáticas" }).engine, "chart");
  assert.equal(planResource({ topic: "función cuadrática", subject: "Matemáticas" }).engine, "plot");
});
test("wiring: the live class sends the directive and stores the evidence; the server keeps its beginning", () => {
  const engine = readFileSync(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8");
  assert.match(engine, /classDirective\(\{ topic/); assert.match(engine, /recordEvidence\(before/); assert.match(engine, /seedPedagogy\(pedagogyRef\.current/);
  const route = readFileSync(new URL("../app/api/orby/studdy-stream/route.ts", import.meta.url), "utf8");
  assert.match(route, /clean\(value, Number\.MAX_SAFE_INTEGER\)\.slice\(0, max\)/);
});

// ── Correction round of 27 December (evening) ──
const { readFileSync: read27 } = await import("node:fs");
const lab27 = read27(new URL("../app/dev/omegax-board/page.tsx", import.meta.url), "utf8");
const list27 = (name) => JSON.parse("[" + lab27.match(new RegExp("const " + name + " = \\[([\\s\\S]*?),\\n\\];"))[1] + "]");
test("timeline cards: no text over text, no leader over a card, no crossed leaders, and every mark on its real day", () => {
  for (const items of [list27("GUERRA_FECHAS"), list27("TRATADOS")]) for (const [width, height, card] of [[1246, 370, 132], [1798, 600, 190]]) {
    const { events, first, last } = vis.timelineEvents(items);
    const layout = vis.timelineLayout(events, width, height, card);
    assert.ok(layout, "fits at " + width);
    assert.equal(layout.collisions, 0);
    assert.ok(layout.height <= height);
    layout.cards.forEach((c, i) => {
      assert.ok(Math.abs(c.from[0] - ((events[i].day - first) / (last - first)) * width) < 1e-6, "the mark never moves");
      assert.ok(c.x >= 0 && c.x + card <= width && c.y >= 0 && c.y + c.h <= layout.height);
    });
    assert.ok(new Set(layout.cards.map((c) => c.side)).size === 2, "cards above and below");
  }
  // The detector itself detects: two cards on the same spot.
  const c = { x: 0, y: 0, h: 40, side: "up", from: [10, 100], to: [10, 40] };
  assert.ok(vis.timelineCollisions([c, { ...c, x: 20 }], 132) > 0);
});
test("vertical timeline: whole cards in pages, none lost", () => {
  const { events } = vis.timelineEvents(list27("GUERRA_FECHAS"));
  const pages = vis.timelinePages(events, 350, 400);
  assert.ok(pages.length > 1); assert.deepEqual(pages.flat(), events.map((_, i) => i));
});
test("peace treaties: country and day; Lausanne replaces Sèvres; both calendars are 13 days apart; Italy's wars are separate", () => {
  const facts = vis.MAP_PRESETS["primera-guerra"].periods[5].facts.join(" ");
  for (const [name, day, who] of [["Versalles", "28 jun 1919", "Alemania"], ["Saint-Germain", "10 sep 1919", "Austria"], ["Neuilly", "27 nov 1919", "Bulgaria"], ["Trianon", "4 jun 1920", "Hungría"], ["Sèvres", "10 ago 1920", "Imperio otomano"]]) assert.ok(facts.includes(`${name}, ${day}: ${who}`), name);
  assert.match(vis.MAP_PRESETS["primera-guerra"].periods[5].note, /Sèvres nunca entró en vigor.*Lausana \(24 jul 1923\)/);
  const day = (s) => vis.parseEventDate(s).day;
  assert.equal(day("8 mar 1917") - day("23 feb 1917"), 13); assert.equal(day("7 nov 1917") - day("25 oct 1917"), 13);
  const war = list27("GUERRA_FECHAS").join("\n");
  assert.match(war, /3 ago 1914 \[neutral\]: Italia/); assert.match(war, /23 may 1915 \[guerra\]: Italia contra Austria-Hungría/); assert.match(war, /28 ago 1916 \[guerra\]: Italia contra Alemania/);
});
test("maps in the product carry no GPL data and name every country the lesson colours", () => {
  for (const view of ["europa-1914", "europa-1920"]) {
    const map = JSON.parse(read27(new URL(`../public/omegax-maps/${view}.json`, import.meta.url), "utf8"));
    assert.doesNotMatch(map.source, /GPL|historical-basemaps/); assert.match(map.source, /aproximadas/);
    const names = new Set(map.shapes.map((s) => s.name));
    for (const p of vis.MAP_PRESETS["primera-guerra"].periods.filter((q) => q.view === view)) {
      for (const g of p.groups) for (const m of g.members) assert.ok(names.has(m), m);
      for (const f of p.fronts) assert.ok(map.fronts[f]?.d, f);
      assert.ok(map.crops[p.crop]);
    }
  }
  assert.match(vis.MAP_PRESETS["regiones-colombia"].note, /didáctica aproximada.*no son límites oficiales/);
});
test("the trench is painted whole: neither the photograph nor the layered scene is placed", () => {
  const a = proto.sanitizeOmegaXAction({ a: "image", id: "f", photo: "trinchera-somme-1916" });
  assert.equal(a.a, "image"); assert.equal(a.photo, undefined); assert.match(a.scene, /First World War/);
  assert.equal(proto.sanitizeOmegaXAction({ a: "image", id: "f", photo: "inventada" }), null);
});
