import test from "node:test";
import assert from "node:assert/strict";
import { CHALLENGES, orderChallenges, POINTS_PER_CHALLENGE } from "../lib/nemesis/challenges.ts";
import { evaluateLocally, weightedRatio, pointsFor, RUBRIC_WEIGHT, buildVerdict, combineAttempts } from "../lib/nemesis/evaluation.ts";
import { newRecord, advance, checkAnswer, receiveAnswer, receiveCounter, receiveSecond, issueVerdict, isStudentTurn } from "../lib/nemesis/debate.ts";
import { createCampaign, completeBeat, markIntroDone, finishChallenge, mergeCampaigns, isValidCampaign, unlockedRecords, describeProgress, firstOpenChallenge, isCampaignComplete } from "../lib/nemesis/campaign.ts";
import { STORY_CHAPTERS, ALL_STORY_BEATS } from "../lib/nemesis/story.ts";
import { CampaignStore, loadLocal, saveLocal, campaignStorageKey } from "../lib/nemesis/persistence.ts";
import { createEmotionState, stepEmotion, emotionDistance, emotionForVerdict, EMOTION_PROFILES } from "../lib/nemesis/emotion.ts";
import { RUBRIC_KEYS, CAMPAIGN_MAX_SCORE } from "../lib/nemesis/types.ts";

const STRONG = "Defiendo que la sociedad no debería aceptar ese modelo porque la autonomía y la participación en las decisiones tienen un valor que no se reduce a los resultados. Por ejemplo, el artículo 21 de la Declaración Universal de 1948 reconoce el derecho a participar en el gobierno. Aunque es cierto que el sistema elimina el hambre, un sistema sin posibilidad de error corregible por las personas concentra el poder y destruye la responsabilidad; por lo tanto la legitimidad no puede depender solo de la eficiencia. Sin embargo, reconozco que si la alternativa fuera la muerte masiva habría que ponderar derechos.";
const WEAK = "no se, depende de cada quien";

test("hay diez desafíos que suman exactamente 500 puntos y ninguno es una pregunta de opción múltiple", () => {
  assert.equal(CHALLENGES.length, 10);
  assert.equal(CHALLENGES.length * POINTS_PER_CHALLENGE, CAMPAIGN_MAX_SCORE);
  assert.equal(new Set(CHALLENGES.map((c) => c.id)).size, 10);
  for (const c of CHALLENGES) {
    const all = [c.context, c.provocation, c.position, c.fallbackCounter].join(" ");
    assert.doesNotMatch(all, /\b(opci[oó]n correcta|selecciona (la )?(opci[oó]n )?[A-D]\b|marca (A|B|C|D)\b)/i);
    assert.ok(c.provocation.length > 60 && c.context.length > 60);
    if (c.simulation) assert.match(c.context, /SIMULACI[ÓO]N/);
    for (const f of c.facts) assert.ok(f.source.length > 5, "cada hecho cita su fuente: " + c.id);
  }
  const areas = new Set(CHALLENGES.map((c) => c.area));
  assert.deepEqual([...areas].sort(), ["ciencias", "etica", "historia", "lectura", "sociales"]);
});

test("la dificultad crece a lo largo de la campaña", () => {
  const order = orderChallenges();
  const tiers = order.map((id) => CHALLENGES.find((c) => c.id === id).tier);
  assert.deepEqual([...tiers].sort(), tiers);
  assert.equal(tiers[0], 1);
  assert.equal(tiers.at(-1), 5);
});

test("el evaluador local distingue un argumento sólido de una evasiva y es determinista", () => {
  const ch = CHALLENGES.find((c) => c.id === "administrador-perfecto");
  const strong = evaluateLocally(STRONG, ch);
  const weak = evaluateLocally(WEAK, ch);
  assert.deepEqual(evaluateLocally(STRONG, ch), strong);
  assert.ok(weightedRatio(strong.scores) > 0.6, "ratio fuerte " + weightedRatio(strong.scores));
  assert.ok(weightedRatio(weak.scores) < 0.25, "ratio débil " + weightedRatio(weak.scores));
  assert.equal(weak.evasive, true);
  assert.equal(strong.evasive, false);
  for (const key of RUBRIC_KEYS) assert.ok(strong.scores[key] >= 0 && strong.scores[key] <= 5);
  assert.ok(Math.abs(Object.values(RUBRIC_WEIGHT).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test("copiar la provocación no cuenta como argumento", () => {
  const ch = CHALLENGES.find((c) => c.id === "administrador-perfecto");
  const parrot = evaluateLocally(ch.provocation + " " + ch.context, ch);
  assert.ok(parrot.evasive || weightedRatio(parrot.scores) < 0.45);
});

test("el flujo de un desafío recorre las ocho etapas en orden y solo se escribe en 'answer' y 'second'", () => {
  const ch = CHALLENGES[0];
  const seen = [];
  let rec = newRecord(ch.id);
  seen.push(rec.stage);
  rec = advance(rec); seen.push(rec.stage);
  rec = advance(rec); seen.push(rec.stage);
  rec = advance(rec); seen.push(rec.stage);
  assert.equal(isStudentTurn(rec.stage), true);
  const first = evaluateLocally(STRONG, ch);
  rec = receiveAnswer(rec, STRONG, first.scores); seen.push(rec.stage);
  rec = receiveCounter(rec, "contra", "pruebas?");
  rec = advance(rec); seen.push(rec.stage);
  assert.equal(rec.stage, "evidence");
  rec = advance(rec); seen.push(rec.stage);
  assert.equal(isStudentTurn(rec.stage), true);
  const second = evaluateLocally(STRONG + " Además, según estudios de gobernanza, la participación mejora el cumplimiento.", ch, { revised: true });
  rec = receiveSecond(rec, "texto", second.scores);
  const result = issueVerdict(rec, second.notes, 0);
  seen.push(result.record.stage);
  assert.deepEqual(seen, ["context", "provocation", "position", "answer", "counter", "evidence", "second", "verdict"]);
  assert.ok(result.record.points > 0 && result.record.points <= POINTS_PER_CHALLENGE);
  // no se puede saltar la respuesta
  assert.equal(advance({ ...newRecord("x"), stage: "answer" }).stage, "answer");
});

test("las respuestas demasiado cortas o vacías se rechazan sin consumir el intento", () => {
  assert.equal(checkAnswer("").ok, false);
  assert.equal(checkAnswer("ok ok ok").ok, false);
  assert.equal(checkAnswer("x".repeat(1600)).ok, false);
  assert.equal(checkAnswer(STRONG).ok, true);
});

test("el veredicto pondera ambos intentos, explica lo fuerte y lo débil y fija la emoción por el resultado", () => {
  const ch = CHALLENGES[0];
  const a = evaluateLocally(STRONG, ch).scores;
  const b = evaluateLocally(WEAK, ch).scores;
  const combined = combineAttempts(a, b);
  for (const k of RUBRIC_KEYS) assert.ok(combined[k] >= (a[k] + b[k]) / 2 - 0.01 && combined[k] <= Math.max(a[k], b[k]) + 0.01);
  const v = buildVerdict({ first: a, second: undefined, grudges: 0 });
  assert.match(v.summary, /Lo más sólido/);
  assert.match(v.summary, /Lo más débil/);
  assert.equal(v.points, pointsFor(a));
  const bad = buildVerdict({ first: b, grudges: 3, evasive: true });
  assert.equal(bad.emotion, "vengeance");
  assert.equal(bad.grudgeDelta, 1);
  assert.equal(emotionForVerdict({ ratio: 0.9, grudges: 5 }), "remorse");
});

test("la campaña guarda el progreso de cada escena y desbloquea registros capítulo a capítulo", () => {
  let st = createCampaign(1000);
  assert.equal(st.score, 0);
  assert.equal(st.maxScore, 500);
  assert.equal(unlockedRecords(st).length, 0);
  st = markIntroDone(st, 1001);
  let now = 1002;
  for (const chapter of STORY_CHAPTERS) for (const beat of chapter.beats) st = completeBeat(st, beat.id, now++);
  assert.equal(st.phase, "challenges");
  assert.equal(st.seenBeats.length, ALL_STORY_BEATS.length);
  assert.equal(unlockedRecords(st).length, 10);
  assert.equal(st.currentChallenge, orderChallenges()[0]);
  // eventos obsoletos no mueven el cursor
  const before = JSON.stringify(st);
  assert.equal(JSON.stringify(completeBeat(st, "c1b1", now++)), before);
});

test("completar un beat fuera de turno se ignora", () => {
  const st = createCampaign(5);
  assert.equal(completeBeat(st, "c5b3", 6), st);
  const next = completeBeat(st, "c1b1", 6);
  assert.equal(next.beatIndex, 1);
});

test("un desafío cerrado suma puntos, recuerda el argumento y abre el siguiente", () => {
  let st = createCampaign(10);
  const id = orderChallenges()[0];
  const ch = CHALLENGES.find((c) => c.id === id);
  let rec = { ...newRecord(id), stage: "second" };
  const s1 = evaluateLocally(STRONG, ch).scores;
  rec = { ...rec, attempts: [{ text: STRONG, at: 1, scores: s1 }] };
  const out = issueVerdict(rec, undefined, st.grudges);
  st = finishChallenge(st, out.record, STRONG, out.verdict.grudgeDelta, 20);
  assert.equal(st.score, out.record.points);
  assert.equal(st.argumentMemory.length, 1);
  assert.ok(st.argumentMemory[0].position.length <= 240);
  assert.notEqual(st.currentChallenge, id);
  assert.equal(firstOpenChallenge(st), st.currentChallenge);
  assert.equal(isCampaignComplete(st), false);
});

test("guardar es idempotente y valida la forma del estado", () => {
  const st = createCampaign(1);
  assert.equal(isValidCampaign(st), true);
  assert.equal(isValidCampaign({ ...st, version: 2 }), false);
  assert.equal(isValidCampaign(null), false);
  assert.equal(isValidCampaign({ ...st, chapterIndex: 99 }), false);
  assert.equal(isValidCampaign(JSON.parse(JSON.stringify(st))), true);
});

test("la fusión entre dispositivos nunca pierde progreso", () => {
  const base = createCampaign(100);
  let a = base;
  for (const id of ["c1b1", "c1b2"]) a = completeBeat(a, id, a.seq + 1);
  const b = { ...base, seq: base.seq + 500 }; // más reciente pero con menos avance
  assert.equal(mergeCampaigns(a, b), a);
  const fresh = createCampaign(9999);
  assert.equal(mergeCampaigns(a, fresh), fresh, "una campaña nueva sustituye a la anterior (decisión explícita)");
  assert.equal(mergeCampaigns(null, a), a);
  assert.equal(mergeCampaigns(a, null), a);
});

test("describeProgress muestra datos reales de la campaña, no inventados", () => {
  assert.equal(describeProgress(null).label, "PRIMER ACCESO");
  let st = createCampaign(1);
  assert.equal(describeProgress(st).label, "ACTIVACIÓN PENDIENTE");
  st = markIntroDone(st, 2);
  st = completeBeat(st, "c1b1", 3);
  const d = describeProgress(st);
  assert.match(d.label, /CAPÍTULO 1/);
  assert.match(d.detail, /^1\/\d+ escenas vistas$/);
});

// ---- persistencia ----

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), _m: m };
}
const okFetch = (store) => async (url, init = {}) => {
  const method = init.method ?? "GET";
  if (method === "PUT") { store.item = { seq: JSON.parse(init.body).seq, data: JSON.parse(init.body).data }; return { ok: true, status: 200, json: async () => ({ ok: true }) }; }
  if (method === "DELETE") { store.item = null; return { ok: true, status: 200, json: async () => ({}) }; }
  return { ok: true, status: 200, json: async () => ({ item: store.item }) };
};

test("el guardado local está separado por cuenta y sobrevive a una escritura corrupta (copia de respaldo)", () => {
  const storage = memoryStorage();
  const a = createCampaign(1);
  const b = completeBeat(a, "c1b1", 2);
  assert.ok(saveLocal(storage, "user-a", a));
  assert.ok(saveLocal(storage, "user-a", b));
  assert.equal(loadLocal(storage, "user-b"), null, "otra cuenta no ve este progreso");
  assert.equal(loadLocal(storage, "user-a").beatIndex, 1);
  storage.setItem(campaignStorageKey("user-a"), "{corrupto");
  assert.equal(loadLocal(storage, "user-a").beatIndex, 0, "recupera la copia de respaldo");
});

test("CampaignStore: sincroniza, no pierde datos si la red falla y reintenta", async () => {
  const storage = memoryStorage();
  const remote = { item: null };
  let online = false;
  const fetchImpl = async (url, init) => (online ? okFetch(remote)(url, init) : Promise.reject(new Error("offline")));
  const store = new CampaignStore("u1", storage, fetchImpl, 1);
  const statuses = [];
  store.subscribe((s) => statuses.push(s));
  assert.equal(await store.load(), null);
  const st = completeBeat(createCampaign(5), "c1b1", 6);
  store.save(st);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(loadLocal(storage, "u1").beatIndex, 1, "el avance quedó guardado en local aunque no haya red");
  assert.ok(statuses.includes("offline"));
  online = true;
  store.retryNow();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(remote.item?.data.beatIndex, 1, "se sincroniza al volver la red");
  assert.equal(statuses.at(-1), "saved");
  // otro dispositivo con la copia remota
  const other = new CampaignStore("u1", memoryStorage(), okFetch(remote), 1);
  assert.equal((await other.load()).beatIndex, 1);
  store.dispose(); other.dispose();
});

test("CampaignStore: si la tabla aún no existe, el progreso sigue en local y se avisa 'local-only'", async () => {
  const storage = memoryStorage();
  const fetchImpl = async () => ({ ok: false, status: 503, json: async () => ({ error: "NO_TABLE" }) });
  const store = new CampaignStore("u2", storage, fetchImpl, 1);
  const seen = [];
  store.subscribe((s, d) => seen.push([s, d.remote]));
  await store.load();
  store.save(createCampaign(9));
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(seen.at(-1), ["local-only", "no-table"]);
  assert.ok(loadLocal(storage, "u2"));
  store.dispose();
});

test("'nueva campaña' solo borra tras wipe() explícito", async () => {
  const storage = memoryStorage();
  const remote = { item: null };
  const store = new CampaignStore("u3", storage, okFetch(remote), 1);
  store.save(createCampaign(1));
  await new Promise((r) => setTimeout(r, 15));
  assert.ok(remote.item && loadLocal(storage, "u3"));
  await store.wipe();
  assert.equal(remote.item, null);
  assert.equal(loadLocal(storage, "u3"), null);
  store.dispose();
});

// ---- emociones ----

test("la ira se propaga: los ojos reaccionan antes que el cuerpo y el cambio es progresivo", () => {
  const st = createEmotionState("neutral");
  const eyeStart = st.eyeIntensity;
  stepEmotion(st, "angry", 0.1);
  assert.ok(st.eyeIntensity > eyeStart);
  assert.ok(st.redSpread < 0.2, "el cuerpo aún no es rojo");
  assert.ok(st.redSpread > 0);
  const eyeProgress = (st.eyeIntensity - eyeStart) / (EMOTION_PROFILES.angry.eyeIntensity - eyeStart);
  assert.ok(eyeProgress > st.redSpread);
  for (let i = 0; i < 400; i += 1) stepEmotion(st, "angry", 1 / 60);
  assert.ok(emotionDistance(st, "angry") < 0.02);
  assert.ok(st.body[0] > 0.9 && st.body[2] < 0.3, "el cuerpo terminó rojo");
  assert.ok(st.tension > 0.8);
});

test("la transición no depende de la tasa de cuadros", () => {
  const a = createEmotionState("neutral");
  const b = createEmotionState("neutral");
  for (let i = 0; i < 60; i += 1) stepEmotion(a, "sad", 1 / 60);
  for (let i = 0; i < 30; i += 1) stepEmotion(b, "sad", 1 / 30);
  assert.ok(Math.abs(a.energy - b.energy) < 1e-6);
  assert.ok(Math.abs(a.body[1] - b.body[1]) < 1e-6);
});

test("tristeza y remordimiento son más tenues y desaturados que el neutral; venganza pulsa", () => {
  const n = EMOTION_PROFILES.neutral, s = EMOTION_PROFILES.sad, r = EMOTION_PROFILES.remorse, v = EMOTION_PROFILES.vengeance;
  assert.ok(s.energy < n.energy && r.energy < s.energy);
  assert.ok(r.desaturation > s.desaturation && s.desaturation > n.desaturation);
  assert.ok(v.pulseHz > 1 && v.pulseDepth > EMOTION_PROFILES.angry.pulseDepth);
  assert.ok(s.headDrop > 0 && r.headDrop > s.headDrop);
});
