import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { AUTHORED_CASES, CASE_AREAS, CASE_IMAGES, getCase, planCases } from "../lib/nemesis/cases.ts";
import { TEMPLATE_IDS, buildCase } from "../lib/nemesis/case-bank.ts";
import { caseScene, OPTION_REGIONS } from "../lib/nemesis/case-board.ts";
import { debateScene } from "../lib/nemesis/debate-board.ts";
import { evaluateCase, questionCredit, CASE_CRITERIA } from "../lib/nemesis/case-evaluation.ts";
import { BOARD_TOOLS, BoardConductor, parseAction } from "../lib/nemesis/board-tools.ts";
import { liveLabGate } from "../lib/nemesis/dev/live-gate.ts";
import { GeminiLiveDevProvider } from "../lib/nemesis/dev/gemini-live-dev-provider.ts";
import { FutureProductionVoiceProvider } from "../lib/nemesis/voice-provider.ts";
import { CHALLENGES } from "../lib/nemesis/challenges.ts";
import { areaProgress, createCampaign, normalizeCampaign, pendingCase, saveCase, caseRecord, isValidCampaign } from "../lib/nemesis/campaign.ts";

const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 3);
const num = (t) => Number(String(t).replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, ""));
const first = (t) => num(/-?[\d.]+(?:,\d+)?/.exec(t)?.[0].replace(/\.$/, "") ?? "x");
const right = (q) => q.options[q.correct];
const table = (list) => list.find((e) => e.k === "table");

test("cada pregunta, escrita o generada, tiene cuatro opciones distintas, una correcta y una razón para cada error", () => {
  const all = [...AUTHORED_CASES, ...TEMPLATE_IDS.flatMap((t) => SEEDS.map((s) => buildCase(t, s)))];
  for (const c of all) for (const q of [c.question, c.deepen.question]) {
    assert.equal(new Set(q.options).size, 4, `${c.id}: ${q.options.join(" | ")}`);
    assert.ok(q.correct >= 0 && q.correct <= 3);
    q.wrong.forEach((w, i) => assert.equal(w === "", i === q.correct, `${c.id}: ${i}`));
    assert.ok(q.why.length > 20, c.id);
    assert.doesNotMatch(q.options.join(" ") + q.prompt + q.why, /NaN|undefined|Infinity/, c.id);
  }
  // la correcta no cae siempre en la misma letra
  const letters = new Set(TEMPLATE_IDS.flatMap((t) => SEEDS.slice(0, 20).map((s) => buildCase(t, s).question.correct)));
  assert.equal(letters.size, 4);
});

test("las respuestas generadas se comprueban rehaciendo la cuenta desde lo que se ve en la pizarra", () => {
  for (const seed of SEEDS) {
    const map = buildCase("mapa", seed);
    const [low, up] = map.evidence[0].marks.map((m) => num(m.text.match(/\d+/)[0]));
    assert.equal(first(right(map.question)), (up - low) * 5);
    const road = table(map.deepen.evidence).rows[0];
    assert.ok(Math.abs(first(right(map.deepen.question)) - (first(road[1]) / first(road[2])) * 100) < 1e-6);

    const mean = buildCase("promedio", seed);
    const pay = table(mean.evidence).rows.map((r) => num(r[1])).sort((a, b) => a - b);
    assert.equal(first(right(mean.question)), pay[2]);
    const after = table(mean.deepen.evidence).rows;
    assert.equal((num(after[4][2]) - num(after[4][1])) / 5, 1000);

    const pct = buildCase("porcentajes", seed);
    const [dic, ene, jun] = table(pct.evidence).rows;
    const p = first(ene[1]);
    assert.ok(Math.abs(num(ene[2]) - num(dic[2]) * (1 + p / 100)) < 1e-6);
    assert.equal(jun[2], "?");
    const end = num(ene[2]) * (1 - p / 100);
    assert.ok(Math.abs(first(right(pct.question)) - end) < 0.06, `${right(pct.question)} ${end}`);
    assert.ok(Math.abs(first(right(pct.deepen.question)) - (1 - end / num(dic[2])) * 100) < 0.06);

    const pol = buildCase("politicas", seed);
    const [n, s] = table(pol.evidence).rows.map((r) => num(r[1]) / num(r[2]));
    assert.ok(n < s && right(pol.question).startsWith("Norte"));
    const each = first(pol.deepen.question.prompt);
    assert.equal(first(right(pol.deepen.question)), each / n - each / s);

    const con = buildCase("contradiccion", seed);
    const v = table(con.evidence).rows.map((r) => first(r[1]));
    assert.ok(v[1] > v[0] && v[2] < v[1] && v[1] < 100);
    assert.match(right(con.question), /Cada año aumentó/);

    const web = buildCase("red", seed);
    const leaf = num(table(web.deepen.evidence).rows[0][1]);
    assert.equal(first(right(web.deepen.question)), leaf / 100);
  }
});

test("la voz de un caso generado no dice ninguna cifra: su grabación vale para cualquier semilla", () => {
  for (const t of TEMPLATE_IDS) {
    const spoken = (s) => { const c = buildCase(t, s); return [c.accusation, c.ask, c.hardest, c.deepen.line, ...c.ideas.map((i) => i.counter)].join("|"); };
    for (const s of SEEDS.slice(0, 60)) assert.equal(spoken(s), spoken(1), t);
  }
});

test("cada campaña planea diez casos sin repetir plantilla, cubre las cinco áreas y cambia de una a otra", () => {
  const plans = new Set();
  for (const s of SEEDS) {
    const plan = planCases(s);
    assert.equal(plan.length, 10);
    assert.equal(new Set(plan.map((id) => id.split(":")[0])).size, 10);
    const cases = plan.map((id) => getCase(id));
    assert.ok(cases.every(Boolean));
    assert.deepEqual([...new Set(cases.map((c) => c.area))].sort(), [...CASE_AREAS].sort());
    assert.deepEqual(plan, planCases(s), "misma semilla, mismo plan");
    plans.add(plan.join());
  }
  assert.ok(plans.size > SEEDS.length * 0.98);
  assert.equal(getCase("mapa:12"), getCase("mapa:12"), "siempre el mismo objeto: si cambiara, el panel se repintaría sin fin");
  assert.equal(getCase("mapa:-1"), undefined);
  assert.equal(getCase("__proto__:1"), undefined);
});

test("los ocho criterios puntúan el razonamiento, no la postura", () => {
  const c = getCase("precio-del-progreso");
  const ok = [[c.question.correct], [c.deepen.question.correct]];
  const words = c.ideas.map((i) => i.seen[0]);
  const pro = `Defiendo el proyecto porque la energía llega a más hogares, aunque reconozco un costo: ${words.join(", ")}. Por ejemplo, la tabla lo muestra; por lo tanto, primero hay que comparar y luego decidir.`;
  const con = `Rechazo el proyecto porque la energía llega a más hogares, aunque reconozco un costo: ${words.join(", ")}. Por ejemplo, la tabla lo muestra; por lo tanto, primero hay que comparar y luego decidir.`;
  const [a, b] = [evaluateCase(c, ok, pro), evaluateCase(c, ok, con)];
  assert.ok(Math.abs(a.points - b.points) <= 2, `${a.points} ${b.points}`);
  assert.deepEqual(Object.keys(a.scores).sort(), [...CASE_CRITERIA].sort());
  assert.ok(a.points > 65, String(a.points));
  const lazy = evaluateCase(c, ok, "Porque sí, tienes toda la razón Nemesis.");
  assert.ok(lazy.points < a.points - 15, "darle la razón no puntúa");
  assert.deepEqual([questionCredit([2], 2), questionCredit([0, 2], 2), questionCredit([0, 1], 2)], [1, 0.5, 0]);
  for (const k of CASE_CRITERIA) assert.ok(a.scores[k] >= 0 && a.scores[k] <= 5);
});

const inside = (id, ops) => {
  for (const op of ops) {
    const [x0, y0, x1, y1] = op.w ? [op.x, op.y, op.x + op.w, op.y + op.h] : op.t === "label" || op.t === "type" || op.t === "stamp" ? [op.x, op.y, op.x, op.y] : op.from ? [Math.min(op.from[0], op.to[0]), Math.min(op.from[1], op.to[1]), Math.max(op.from[0], op.to[0]), Math.max(op.from[1], op.to[1])] : [0, 0, 0, 0];
    assert.ok(x0 >= 0 && y0 >= 0 && x1 <= 1600 && y1 <= 626.5, `${id}: ${op.t} ${[x0, y0, x1, y1]}`);
  }
};
test("todo lo que un caso o un debate dibuja cabe en la pizarra, y las opciones no se pisan", () => {
  const all = [...AUTHORED_CASES, ...TEMPLATE_IDS.map((t) => buildCase(t, 17))];
  for (const c of all) for (const view of ["accusation", "evidence", "question", "defence", "deepen", "question2", "resolution"]) {
    const { scores, points } = evaluateCase(c, [[0], [1]], "Porque la evidencia lo muestra, aunque no todo.");
    const scene = caseScene(c, view, { thesis: "La evidencia lo muestra", counter: "¿Y qué no muestra?", scores, points, answers: [0, 1], picked: 1, tried: [0] });
    assert.ok(scene.ops.length > 0, `${c.id} ${view}`);
    inside(`${c.id} ${view}`, scene.ops);
    if (view !== "accusation") {
      const half = caseScene(c, view, { thesis: "La evidencia lo muestra", scores, points, answers: [0, 1] }, true).ops;
      inside(`${c.id} ${view} medio`, half);
      for (const op of half) assert.ok((op.w ? op.x + op.w : op.x ?? 0) <= 782, `${c.id} ${view}: ${op.t} fuera de la mitad`);
    }
  }
  for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) {
    const [a, b] = [OPTION_REGIONS[i], OPTION_REGIONS[j]];
    assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
  }
  for (const c of CHALLENGES) for (const stage of ["context", "provocation", "answer", "counter", "second", "verdict"]) for (const half of [false, true]) inside(c.id + stage, debateScene(c, { challengeId: c.id, stage, attempts: [] }, 1, 10, half).ops);
});

test("las ilustraciones de los casos existen y no pesan de más", () => {
  for (const { src } of Object.values(CASE_IMAGES)) {
    assert.ok(existsSync("public" + src), src);
    const f = readFileSync("public" + src);
    assert.equal(f.subarray(8, 12).toString(), "WEBP");
    assert.ok(f.length < 520_000, `${src}: ${f.length}`);
  }
});

test("el progreso guarda cada caso, sigue por el pendiente y una partida antigua recibe su plan", () => {
  let c = createCampaign(1_000);
  const id = pendingCase(c, 0);
  assert.equal(id, c.casePlan[0]);
  assert.ok(isValidCampaign(JSON.parse(JSON.stringify(c))));
  c = saveCase(c, { ...caseRecord(c, id), stage: "resolution", points: 80, completedAt: 2_000 }, 2_000);
  assert.equal(pendingCase(c, 0), null);
  assert.ok(pendingCase(c, 1));
  const area = areaProgress(c).find((a) => a.area === getCase(id).area);
  assert.deepEqual([area.done, area.mean], [1, 80]);
  const old = JSON.parse(JSON.stringify(c));
  delete old.casePlan;
  delete old.cases;
  assert.equal(normalizeCampaign(old).casePlan.length, 10);
});

// ---- board tools ----
function surface(broken = []) {
  const s = { ops: [], loads: [], add: (o) => s.ops.push(...o), remove: (o) => { s.ops = s.ops.filter((x) => !o.includes(x)); }, load: async (src) => { s.loads.push(src); return !broken.some((b) => src.includes(b)); } };
  return s;
}

test("herramientas de la pizarra: se rechaza todo lo que no sea un dato limpio", () => {
  const bad = [["eval", { code: "alert(1)" }], ["show_image", { name: "x", image: "https://evil/x.png" }], ["show_image", { name: "x", image: "__proto__" }], ["show_chart", { name: "x", title: "t", type: "bar", labels: ["a", "b"], values: [1] }], ["show_chart", { name: "x", title: "t", type: "pie", labels: ["a", "b"], values: [1, 2] }], ["show_table", { name: "x", title: "t", headers: ["a", "b"], rows: [["1"]] }], ["show_question", { name: "x", prompt: "p", options: ["a", "a", "b", "c"] }], ["write_note", {}], ["highlight", null]];
  for (const [t, p] of bad) assert.equal(parseAction(t, p).ok, false, t);
  const note = parseAction("write_note", { name: "n", text: "<img src=x onerror=alert(1)> hola" });
  assert.ok(note.ok && !/[<>]/.test(note.params.text));
  for (const tool of BOARD_TOOLS) assert.ok(tool.name !== "eval" && tool.description.length > 10);
});

test("herramientas de la pizarra: van en orden, con id, capa y estado, y dicen la verdad sobre una imagen que no cargó", async () => {
  const s = surface(["valle"]);
  const c = new BoardConductor(s, async () => {});
  const out = await Promise.all([
    c.run("set_title", { text: "Agua" }, "id-1"),
    c.run("show_image", { name: "foto", image: "cuencas" }, "id-2"),
    c.run("show_image", { name: "rota", image: "valle" }, "id-3"),
    c.run("show_chart", { name: "datos", title: "Bosque", type: "bar", unit: "%", labels: ["A", "B"], values: [88, 32] }, "id-4"),
    c.run("highlight", { target: "datos", part: 2 }, "id-5"),
    c.run("highlight", { target: "datos", part: 9 }, "id-6"),
    c.run("connect", { from: "foto", to: "datos" }, "id-7"),
    c.run("draw_arrow", { target: "rota", text: "mira" }, "id-8"),
  ]);
  assert.deepEqual(out.map((o) => o.status), ["done", "done", "failed", "done", "done", "failed", "done", "failed"]);
  assert.deepEqual(out.map((o) => o.id), [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `id-${i}`));
  assert.match(out[2].reason, /no se pudo cargar/);
  assert.match(out[7].reason, /no hay ningún elemento/);
  assert.deepEqual(c.log.map((a) => a.order), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(c.log.every((a) => a.layer > 0 && a.seconds > 0));
  inside("conductor", s.ops);
  const before = s.ops.length;
  await c.run("hide", { target: "foto" });
  assert.ok(s.ops.length < before);
  await c.run("reveal", { target: "foto" });
  assert.equal(s.ops.length, before);
  await c.run("clear_board", {});
  assert.equal(s.ops.length, 0);
});

test("herramientas de la pizarra: interrumpir cancela lo que aún no se dibujó y el muro nunca se desborda", async () => {
  const s = surface();
  const c = new BoardConductor(s, () => new Promise((r) => setTimeout(r, 5)));
  const jobs = ["a", "b", "c"].map((n) => c.run("write_note", { name: n, text: "nota " + n }));
  await new Promise((r) => setTimeout(r, 1));
  c.interrupt();
  const out = await Promise.all(jobs);
  assert.deepEqual(out.map((o) => o.status), ["done", "cancelled", "cancelled"]);
  assert.equal((await c.run("write_note", { name: "d", text: "sigue" })).status, "done");
  const flood = await Promise.all(Array.from({ length: 12 }, (_, i) => c.run("write_note", { name: `n${i}`, text: "x" })));
  assert.ok(flood.some((o) => /demasiadas/.test(o.reason ?? "")));
  for (let i = 0; i < 20; i += 1) await c.run("show_chart", { name: `g${i}`, title: "t", type: "line", labels: ["a", "b"], values: [1, 2] });
  inside("lleno", s.ops);
});

// ---- laboratory ----
test("el laboratorio de Gemini se niega en cualquier despliegue y exige equipo local, interruptor, adulto y clave", () => {
  const env = { NODE_ENV: "development", NEMESIS_LIVE_LAB: "true", PEAKSCORE_GEMINI_LIVE_ADULT_TESTERS: "Ana@x.co", GEMINI_API_KEY: "k", PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED: "true" };
  assert.equal(liveLabGate(env, "localhost:3100", "ana@x.co").ok, true);
  for (const [e, host, who] of [[{ ...env, NODE_ENV: "production" }, "localhost", "ana@x.co"], [{ ...env, VERCEL: "1" }, "localhost", "ana@x.co"], [env, "peakscore.app", "ana@x.co"], [env, "localhost.evil.com", "ana@x.co"], [env, null, "ana@x.co"], [{ ...env, NEMESIS_LIVE_LAB: "" }, "localhost", "ana@x.co"], [env, "localhost", "otro@x.co"], [env, "localhost", undefined], [{ ...env, PEAKSCORE_GEMINI_LIVE_ADULT_TESTERS: "" }, "localhost", ""], [{ ...env, GEMINI_API_KEY: "" }, "localhost", "ana@x.co"], [{ ...env, PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED: "" }, "localhost", "ana@x.co"]]) assert.equal(liveLabGate(e, host, who).ok, false);
  // nada de lo que ve un estudiante lo menciona
  for (const f of ["components/nemesis/Lobby.tsx", "components/nemesis/NemesisExperience.tsx", "components/nemesis/three/RoomStage.tsx", "components/nemesis/RoomHud.tsx", "app/aprender/sala-ia/page.tsx"]) assert.doesNotMatch(readFileSync(f, "utf8"), /from "[^"]*(gemini|live-gate)|import\("[^"]*gemini|["'`]\/(dev|api\/dev)\//i, f);
});

test("proveedor de voz (simulado): contesta cada herramienta con su id, respeta las canceladas y guarda la sesión para reconectar", async () => {
  const sent = [];
  const p = new GeminiLiveDevProvider(() => null, async () => ({}), { model: "m", tester: "t" }, {
    onState() {}, onHeard() {}, onSaid() {}, onEnd() {},
    onTool: async (call) => (await new Promise((r) => setTimeout(r, 5)), { id: call.id, status: call.name === "show_image" ? "failed" : "done", reason: "no cargó" }),
  });
  p.open = true;
  p.session = { sendToolResponse: (r) => sent.push(r), sendRealtimeInput: (r) => sent.push(r), close() {} };
  p.receive({ toolCall: { functionCalls: [{ id: "f1", name: "write_note", args: {} }, { id: "f2", name: "show_image", args: {} }, { id: "f3", name: "write_note", args: {} }] } });
  p.receive({ toolCallCancellation: { ids: ["f3"] } });
  p.receive({ sessionResumptionUpdate: { resumable: true, newHandle: "h1" } });
  await new Promise((r) => setTimeout(r, 20));
  const answers = JSON.stringify(sent);
  assert.match(answers, /f1/);
  assert.match(answers, /f2/);
  assert.match(answers, /no cargó/);
  assert.doesNotMatch(answers, /f3/);
  assert.equal(p.handle, "h1");
  p.sendText("hola");
  assert.match(JSON.stringify(sent.at(-1)), /hola/);
  p.stop();
  assert.equal(p.state, "closed");
  assert.equal(typeof FutureProductionVoiceProvider, "function");
});
