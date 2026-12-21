// @ts-check
/**
 * Memoria de los NPC y del mundo.
 *
 * Cada NPC guarda lo que vivió con el jugador: cuántas veces hablaron, su
 * reputación con él y recuerdos importantes (lo ayudó, cumplió su encargo,
 * lo vio pelear por la aldea…). Los recuerdos tienen tope y peso: se olvidan
 * primero los menos importantes.
 *
 * Los acontecimientos del mundo (un jefe derrotado, una cueva liberada) no
 * los conoce todo el mundo de inmediato: los NPC que lo presenciaron lo saben
 * al instante; los demás de esa región se enteran como rumor después de un
 * rato; los de otras regiones, más tarde todavía.
 */

export const MEMORY_VERSION = 1;
const MAX_RECUERDOS = 12;
const MAX_EVENTOS = 40;
export const RUMOR_REGION_MS = 2 * 60_000;
export const RUMOR_LEJOS_MS = 30 * 60_000;

/** Tipos de recuerdo y cuánto mueven la reputación. */
export const RECUERDOS = {
  conocio: { peso: 1, rep: 0 },
  ayudo: { peso: 3, rep: 6 },
  mision: { peso: 5, rep: 20 },
  aprendio: { peso: 1, rep: 2 },
  compro: { peso: 1, rep: 1 },
  forjo: { peso: 2, rep: 4 },
  abandono: { peso: 4, rep: -15 },
};

/** @typedef {keyof typeof RECUERDOS} TipoRecuerdo */
/** @typedef {{ tipo: TipoRecuerdo; t: number }} Recuerdo */
/** @typedef {{ visitas: number; ultima: number; rep: number; recuerdos: Recuerdo[]; sabe: string[] }} MemNpc */
/** @typedef {{ id: string; region: string; t: number; testigos: string[] }} EventoMundo */
/** @typedef {{ v: number; npcs: Record<string, MemNpc>; eventos: EventoMundo[] }} Memoria */

/** @returns {Memoria} */
export function newMemory() {
  return { v: MEMORY_VERSION, npcs: {}, eventos: [] };
}

const ID = /^[a-z0-9-]{2,40}$/;

/** @param {any} raw @returns {Memoria} */
export function sanitizeMemory(raw) {
  const m = newMemory();
  if (!raw || typeof raw !== "object" || raw.v !== MEMORY_VERSION) return m;
  for (const [id, n] of Object.entries(raw.npcs ?? {})) {
    if (!ID.test(id) || !n || typeof n !== "object") continue;
    const recuerdos = Array.isArray(n.recuerdos)
      ? n.recuerdos.filter((/** @type {any} */ r) => r && r.tipo in RECUERDOS && Number.isFinite(r.t)).slice(-MAX_RECUERDOS).map((/** @type {any} */ r) => ({ tipo: r.tipo, t: r.t }))
      : [];
    m.npcs[id] = {
      visitas: Math.max(0, Math.min(1e6, Math.floor(Number(n.visitas) || 0))),
      ultima: Number.isFinite(n.ultima) ? n.ultima : 0,
      rep: Math.max(-100, Math.min(100, Math.round(Number(n.rep) || 0))),
      recuerdos,
      sabe: Array.isArray(n.sabe) ? n.sabe.filter((/** @type {unknown} */ s) => typeof s === "string" && ID.test(s)).slice(-MAX_EVENTOS) : [],
    };
  }
  if (Array.isArray(raw.eventos)) {
    for (const e of raw.eventos.slice(-MAX_EVENTOS)) {
      if (!e || !ID.test(e.id) || typeof e.region !== "string" || !Number.isFinite(e.t)) continue;
      m.eventos.push({ id: e.id, region: e.region, t: e.t, testigos: Array.isArray(e.testigos) ? e.testigos.filter((/** @type {unknown} */ x) => typeof x === "string" && ID.test(x)) : [] });
    }
  }
  return m;
}

/** @param {Memoria} m @param {string} id @returns {MemNpc} */
function npcOf(m, id) {
  return m.npcs[id] ?? { visitas: 0, ultima: 0, rep: 0, recuerdos: [], sabe: [] };
}

/**
 * El NPC recuerda algo del jugador. No muta.
 * @param {Memoria} m @param {string} npc @param {TipoRecuerdo} tipo @param {number} now
 */
export function remember(m, npc, tipo, now) {
  const n = npcOf(m, npc);
  let recuerdos = [...n.recuerdos, { tipo, t: now }];
  if (recuerdos.length > MAX_RECUERDOS) {
    // Se olvida el recuerdo menos importante y más viejo.
    let drop = 0;
    for (let i = 1; i < recuerdos.length - 1; i++) {
      const a = RECUERDOS[recuerdos[i].tipo].peso;
      const b = RECUERDOS[recuerdos[drop].tipo].peso;
      if (a < b || (a === b && recuerdos[i].t < recuerdos[drop].t)) drop = i;
    }
    recuerdos = recuerdos.filter((_, i) => i !== drop);
  }
  const rep = Math.max(-100, Math.min(100, n.rep + RECUERDOS[tipo].rep));
  return { ...m, npcs: { ...m.npcs, [npc]: { ...n, recuerdos, rep } } };
}

/** Registra una visita (hablar con el NPC). @param {Memoria} m @param {string} npc @param {number} now */
export function visit(m, npc, now) {
  const n = npcOf(m, npc);
  const first = n.visitas === 0;
  const next = { ...m, npcs: { ...m.npcs, [npc]: { ...n, visitas: n.visitas + 1, ultima: now } } };
  return first ? remember(next, npc, "conocio", now) : next;
}

/**
 * Un acontecimiento del mundo. Si ya existe, no se duplica.
 * @param {Memoria} m @param {string} id @param {string} region @param {string[]} testigos @param {number} now
 */
export function worldEvent(m, id, region, testigos, now) {
  if (m.eventos.some((e) => e.id === id)) return m;
  return { ...m, eventos: [...m.eventos, { id, region, t: now, testigos }].slice(-MAX_EVENTOS) };
}

/**
 * ¿El NPC ya sabe del acontecimiento? Lo sabe si lo vio, si es de su región y
 * ya corrió el rumor, o si pasó mucho tiempo.
 * @param {Memoria} m @param {string} npc @param {string} npcRegion @param {string} eventId @param {number} now
 */
export function knows(m, npc, npcRegion, eventId, now) {
  const e = m.eventos.find((x) => x.id === eventId);
  if (!e) return false;
  if (e.testigos.includes(npc) || npcOf(m, npc).sabe.includes(eventId)) return true;
  const age = now - e.t;
  return e.region === npcRegion ? age >= RUMOR_REGION_MS : age >= RUMOR_LEJOS_MS;
}

/** Nivel de relación para elegir diálogos. @param {number} rep */
export function relation(rep) {
  if (rep <= -20) return "desconfia";
  if (rep >= 40) return "aprecia";
  if (rep >= 10) return "amable";
  return "neutral";
}

/**
 * Elige la línea de saludo que corresponde según memoria y mundo. Las líneas
 * van en orden de prioridad: gana la primera cuyas condiciones se cumplen.
 * Devuelve null si ninguna aplica (y el juego usa los saludos de siempre).
 * Se llama ANTES de registrar la visita actual.
 * @param {import("./dialogos.mjs").Linea[]} lineas
 * @param {Memoria} m @param {string} npc
 * @param {{ region: string; noche: boolean; now: number; flags: Record<string, boolean> }} ctx
 */
export function pickLine(lineas, m, npc, ctx) {
  const n = npcOf(m, npc);
  /** @type {Set<string>} */
  const tipos = new Set(n.recuerdos.map((r) => r.tipo));
  for (const l of lineas) {
    if (l.npc !== npc) continue;
    const c = l.si ?? {};
    if (c.primeraVez === true && n.visitas > 0) continue;
    if (c.primeraVez === false && n.visitas === 0) continue;
    if (c.relacion && relation(n.rep) !== c.relacion) continue;
    if (c.recuerdo && !tipos.has(c.recuerdo)) continue;
    if (c.evento && !knows(m, npc, ctx.region, c.evento, ctx.now)) continue;
    if (c.flag && !ctx.flags[c.flag]) continue;
    if (c.sinFlag && ctx.flags[c.sinFlag]) continue;
    if (c.noche !== undefined && c.noche !== ctx.noche) continue;
    if (c.ausencia && (n.ultima === 0 || ctx.now - n.ultima < c.ausencia)) continue;
    return l;
  }
  return null;
}

/**
 * Une dos memorias (la de este dispositivo y la guardada en el servidor) sin
 * perder nada importante: por NPC se queda la versión más reciente y se suman
 * los recuerdos de ambas (sin repetir); los acontecimientos se unen por id.
 * @param {Memoria} a @param {Memoria} b @returns {Memoria}
 */
export function mergeMemory(a, b) {
  const A = sanitizeMemory(a);
  const B = sanitizeMemory(b);
  const out = newMemory();
  for (const id of new Set([...Object.keys(A.npcs), ...Object.keys(B.npcs)])) {
    const x = A.npcs[id];
    const y = B.npcs[id];
    if (!x || !y) { out.npcs[id] = x ?? y; continue; }
    const base = x.ultima >= y.ultima ? x : y;
    const seen = new Set();
    const recuerdos = [...x.recuerdos, ...y.recuerdos]
      .sort((p, q) => p.t - q.t)
      // "Conocerse" pasa una sola vez: se queda el primero.
      .filter((r) => { const k = r.tipo === "conocio" ? "conocio" : `${r.tipo}:${r.t}`; if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(-MAX_RECUERDOS);
    out.npcs[id] = { ...base, visitas: Math.max(x.visitas, y.visitas), recuerdos, sabe: [...new Set([...x.sabe, ...y.sabe])].slice(-MAX_EVENTOS) };
  }
  const eventos = new Map();
  for (const e of [...A.eventos, ...B.eventos]) if (!eventos.has(e.id)) eventos.set(e.id, e);
  out.eventos = [...eventos.values()].sort((p, q) => p.t - q.t).slice(-MAX_EVENTOS);
  return out;
}
