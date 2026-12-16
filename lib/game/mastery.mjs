// @ts-check
/**
 * Dominio académico de El Dorado.
 *
 * Acertar no es dominar. Cada respuesta deja una evidencia con su modalidad
 * (reconocer, definir, aplicar, relacionar, detectar error, recordar con
 * autoevaluación) y su contexto (combate, élite, jefe, NPC, repaso…). Un
 * concepto avanza por cinco estados solo cuando hay evidencias distintas:
 *
 *   1. Descubierto  — lo vio por primera vez.
 *   2. Reconocido   — lo identificó entre opciones.
 *   3. Recordado    — lo recuperó sin ver la respuesta (definir) en dos sesiones distintas.
 *   4. Comprendido  — lo usó en una situación (aplicar, relacionar o detectar un error).
 *   5. Dominado     — además: dos modalidades, dos contextos y una comprobación
 *                     diferida (acierto al menos 3 días después de otro acierto),
 *                     sin errores en sus dos últimas evidencias.
 *
 * Acertar cinco veces seguidas el mismo día no da dominio: las evidencias del
 * mismo concepto con menos de 10 minutos de diferencia cuentan como una sola sesión.
 *
 * Este módulo es puro (sin DOM ni red) para poder probarlo y usarlo igual en
 * el cliente y en el servidor.
 */

export const MASTERY_VERSION = 1;
export const ESTADOS = ["Sin ver", "Descubierto", "Reconocido", "Recordado", "Comprendido", "Dominado"];
export const MODOS = ["reconocer", "definir", "aplicar", "relacionar", "error", "autoeval"];
export const CONTEXTOS = ["combate", "elite", "jefe", "npc", "repaso", "diagnostico", "simulador", "exploracion"];

const SESSION_GAP = 10 * 60_000;
const DELAY = 3 * 86_400_000;
const MAX_LOG = 24;

/** @typedef {{ t: number; m: string; c: string; ok: boolean; k?: string }} Evidencia */
const COMP_ID = /^[a-z]+\.[a-z0-9-]+$/;
/** @typedef {{ log: Evidencia[]; first: number; wrong: number; refuerzo: boolean; retenido: boolean }} Registro */
/** @typedef {{ v: number; conceptos: Record<string, Registro>; inicio: number; diagnostico: Record<string, number> | null }} Dominio */

/** @returns {Dominio} */
export function newMastery(now = 0) {
  return { v: MASTERY_VERSION, conceptos: {}, inicio: now, diagnostico: null };
}

/**
 * Acepta lo que venga del almacenamiento. Si no hay registro previo pero el
 * jugador traía cajas Leitner (partidas viejas), se conserva su progreso:
 * una caja 4+ ya demostró recuerdo espaciado, así que entra como "Recordado"
 * con retención comprobada, pero no como "Dominado" (le falta aplicar).
 * @param {any} raw @param {{ cards?: Record<string, { box: number; right: number; wrong: number }> }} [legacy]
 * @returns {Dominio}
 */
export function sanitizeMastery(raw, legacy, now = 0) {
  const clean = newMastery(now);
  if (raw && typeof raw === "object" && raw.v === MASTERY_VERSION && raw.conceptos && typeof raw.conceptos === "object") {
    clean.inicio = Number.isFinite(raw.inicio) ? raw.inicio : now;
    for (const [id, r] of Object.entries(raw.conceptos)) {
      if (!/^[a-z0-9-]{2,40}$/.test(id) || !r || !Array.isArray(r.log)) continue;
      const log = r.log
        .filter((/** @type {any} */ e) => e && Number.isFinite(e.t) && MODOS.includes(e.m) && CONTEXTOS.includes(e.c))
        .slice(-MAX_LOG)
        .map((/** @type {any} */ e) => ({ t: e.t, m: e.m, c: e.c, ok: e.ok === true, ...(typeof e.k === "string" && COMP_ID.test(e.k) ? { k: e.k } : {}) }));
      clean.conceptos[id] = { log, first: Number.isFinite(r.first) ? r.first : log[0]?.t ?? now, wrong: Math.max(0, Math.floor(Number(r.wrong) || 0)), refuerzo: r.refuerzo === true, retenido: r.retenido === true };
    }
    if (raw.diagnostico && typeof raw.diagnostico === "object") {
      clean.diagnostico = {};
      for (const [k, v] of Object.entries(raw.diagnostico)) if (typeof v === "number" && v >= 0 && v <= 1) clean.diagnostico[k] = v;
    }
    return clean;
  }
  // Migración desde las cajas Leitner.
  for (const [id, c] of Object.entries(legacy?.cards ?? {})) {
    if (!/^[a-z0-9-]{2,40}$/.test(id)) continue;
    /** @type {Evidencia[]} */
    const log = [];
    if (c.right > 0) log.push({ t: now - DELAY - SESSION_GAP, m: "reconocer", c: "combate", ok: true });
    if (c.box >= 3) log.push({ t: now - DELAY, m: "definir", c: "combate", ok: true });
    if (c.box >= 4) log.push({ t: now, m: "definir", c: "repaso", ok: true });
    clean.conceptos[id] = { log, first: now, wrong: c.wrong ?? 0, refuerzo: c.box <= 1 && (c.wrong ?? 0) > 0, retenido: c.box >= 4 };
  }
  return clean;
}

/** Agrupa evidencias muy cercanas: cuentan como una sola sesión. */
/** @param {Evidencia[]} log */
function sessions(log) {
  /** @type {Evidencia[][]} */
  const out = [];
  for (const e of log) {
    const last = out[out.length - 1];
    if (last && e.t - last[last.length - 1].t < SESSION_GAP) last.push(e);
    else out.push([e]);
  }
  return out;
}

/**
 * Registra una evidencia. No muta el dominio recibido.
 * @param {Dominio} d @param {string} id @param {{ modo: string; contexto: string; correcta: boolean; now: number; competencia?: string | null }} e
 * @returns {Dominio}
 */
export function recordEvidence(d, id, { modo, contexto, correcta, now, competencia }) {
  if (!MODOS.includes(modo) || !CONTEXTOS.includes(contexto)) return d;
  const prev = d.conceptos[id] ?? { log: [], first: now, wrong: 0, refuerzo: false, retenido: false };
  const log = [...prev.log, { t: now, m: modo, c: contexto, ok: correcta, ...(competencia && COMP_ID.test(competencia) ? { k: competencia } : {}) }].slice(-MAX_LOG);
  // Retención diferida: acierta y ya había acertado hace 3 días o más.
  const earlierOk = prev.log.filter((x) => x.ok);
  const retenido = prev.retenido || (correcta && earlierOk.some((x) => now - x.t >= DELAY));
  // Un error deja el concepto en refuerzo. Se libera solo con un acierto en
  // otra modalidad o en otra sesión, no repitiendo la misma pregunta enseguida.
  let refuerzo = prev.refuerzo;
  if (!correcta) refuerzo = true;
  else if (prev.refuerzo) {
    const lastWrong = [...prev.log].reverse().find((x) => !x.ok);
    if (lastWrong && (lastWrong.m !== modo || now - lastWrong.t >= SESSION_GAP)) refuerzo = false;
  }
  return { ...d, conceptos: { ...d.conceptos, [id]: { log, first: prev.first, wrong: prev.wrong + (correcta ? 0 : 1), refuerzo, retenido } } };
}

/**
 * Estado (0–5) de un concepto según sus evidencias.
 * @param {Registro | undefined} r
 */
export function stateOf(r) {
  if (!r || r.log.length === 0) return r ? 1 : 0;
  const ok = r.log.filter((e) => e.ok);
  if (ok.length === 0) return 1;
  let state = 2;
  const recallSessions = sessions(ok.filter((e) => e.m === "definir"));
  if (recallSessions.length >= 2 || (recallSessions.length >= 1 && r.retenido)) state = 3;
  const deep = ok.some((e) => e.m === "aplicar" || e.m === "relacionar" || e.m === "error");
  // Aplicar sin poder recuperarlo todavía no cuenta como comprendido: queda registrado y suma cuando lo recuerde.
  if (state >= 3 && deep) state = 4;
  if (state === 4) {
    const modos = new Set(ok.map((e) => e.m).filter((m) => m !== "autoeval"));
    const ctx = new Set(ok.map((e) => e.c));
    const lastTwo = r.log.slice(-2);
    if (modos.size >= 2 && ctx.size >= 2 && r.retenido && lastTwo.every((e) => e.ok)) state = 5;
  }
  return state;
}

/** Concepto con esquirla dorada: dominio real. @param {Dominio} d @param {string} id */
export function isMastered(d, id) {
  return stateOf(d.conceptos[id]) === 5;
}

/** Conceptos que necesitan refuerzo, del más fallado al menos. @param {Dominio} d @returns {string[]} */
export function needsReinforcement(d) {
  return Object.entries(d.conceptos)
    .filter(([, r]) => r.refuerzo)
    .sort((a, b) => b[1].wrong - a[1].wrong)
    .map(([id]) => id);
}

/**
 * Perfil académico: por prueba y competencia, cuántas evidencias hay y qué
 * tan bien le va, más fortalezas y debilidades. `tagOf` dice el tema y la
 * competencia de cada evidencia (viene de curriculum/mapa.mjs).
 * Solo describe lo que el estudiante hizo aquí: no es un puntaje Icfes.
 * @param {Dominio} d
 * @param {(id: string, modo: string) => { topic: string; competencia: string | null } | null} tagOf
 */
export function profile(d, tagOf) {
  /** @type {Record<string, { ok: number; total: number; recientes: boolean[] }>} */
  const comp = {};
  /** @type {Record<string, { estados: number[] }>} */
  const pruebas = {};
  const estados = [0, 0, 0, 0, 0, 0];
  let retenidos = 0;
  let aplicados = 0;
  for (const [id, r] of Object.entries(d.conceptos)) {
    const s = stateOf(r);
    estados[s] += 1;
    if (r.retenido) retenidos += 1;
    if (r.log.some((e) => e.ok && e.m === "aplicar")) aplicados += 1;
    const base = tagOf(id, "reconocer");
    if (base) {
      const p = base.topic.split(".")[0];
      (pruebas[p] ??= { estados: [0, 0, 0, 0, 0, 0] }).estados[s] += 1;
    }
    for (const e of r.log) {
      if (e.m === "autoeval") continue;
      const k = e.k ?? tagOf(id, e.m)?.competencia;
      if (!k) continue;
      const c = (comp[k] ??= { ok: 0, total: 0, recientes: [] });
      c.total += 1;
      if (e.ok) c.ok += 1;
      c.recientes.push(e.ok);
    }
  }
  const competencias = Object.entries(comp).map(([id, c]) => ({
    id,
    total: c.total,
    acierto: c.total ? c.ok / c.total : 0,
    // Tendencia: aciertos de las 10 últimas evidencias frente a las anteriores.
    tendencia: trend(c.recientes),
  }));
  // Solo se juzga con al menos 6 evidencias: menos que eso es ruido.
  const juzgables = competencias.filter((c) => c.total >= 6);
  const fortalezas = [...juzgables].sort((a, b) => b.acierto - a.acierto).slice(0, 3).filter((c) => c.acierto >= 0.6);
  const debilidades = [...juzgables].sort((a, b) => a.acierto - b.acierto).slice(0, 3).filter((c) => c.acierto < 0.75);
  return { estados, pruebas, competencias, fortalezas, debilidades, retenidos, aplicados, refuerzo: needsReinforcement(d).length };
}

/** @param {boolean[]} list */
function trend(list) {
  if (list.length < 12) return 0;
  const recent = list.slice(-10);
  const before = list.slice(0, -10);
  const rate = (/** @type {boolean[]} */ l) => l.filter(Boolean).length / l.length;
  return rate(recent) - rate(before);
}
