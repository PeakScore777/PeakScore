/**
 * Progreso del mundo abierto: niveles, experiencia, fuerza de los enemigos,
 * botín y la partida guardada. Sin DOM: se prueba con node --test.
 *
 * Las PeakCoins y los accesorios NO salen de aquí: esos los decide el servidor.
 * Esto solo maneja lo que vive en el navegador (nivel, oro del juego, misiones).
 */
import { AMULETS, boxOf, shuffle } from "./logic.mjs";
import { sanitizeGear } from "./rpg/items.mjs";
import { newMemory, sanitizeMemory } from "./npc/memoria.mjs";

export const SAVE_VERSION = 1;
export const MAX_LEVEL = 40;
export const HERO_BASE_HP = 100;

// ---------------------------------------------------------------------------
// Niveles
// ---------------------------------------------------------------------------

/** Experiencia para pasar del nivel `level` al siguiente. */
export function xpToNext(level) {
  return 100 + level * 90;
}

/**
 * Suma experiencia. Devuelve el nivel y la experiencia nuevos y cuántos niveles subió.
 * @param {{ level: number, xp: number }} state @param {number} amount
 */
export function addXp(state, amount) {
  let level = state.level;
  let xp = state.xp + Math.max(0, Math.round(amount));
  let gained = 0;
  while (level < MAX_LEVEL && xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level += 1;
    gained += 1;
  }
  if (level >= MAX_LEVEL) xp = Math.min(xp, xpToNext(MAX_LEVEL) - 1);
  return { level, xp, gained };
}

/** Vida máxima y fuerza del héroe según su nivel. */
export function heroStats(level) {
  return { maxHp: HERO_BASE_HP + (level - 1) * 10, power: 1 + (level - 1) * 0.08 };
}

/** Un enemigo de nivel `level` a partir de su ficha base. */
export function enemyStats(def, level) {
  return {
    hp: Math.round(def.hp * (0.45 + 0.13 * level)),
    atk: Math.round(def.atk * (0.75 + 0.08 * level)),
  };
}

/** Experiencia y oro por ganar un combate. */
export function winRewards(level, kind, random) {
  const mult = kind === "jefe" ? 6 : kind === "elite" ? 2 : 1;
  const xp = Math.round((20 + level * 8) * mult);
  const oro = Math.round((3 + level * 2 + Math.floor(random() * (2 + level))) * mult);
  return { xp, oro };
}

/** Experiencia por cada acierto, según el tipo de pregunta. */
export function xpForAnswer(tipo) {
  return tipo === "aplicar" ? 18 : tipo === "definir" ? 9 : 6;
}

// ---------------------------------------------------------------------------
// Preguntas para un combate
// ---------------------------------------------------------------------------

/**
 * Cartas para un combate del mundo abierto:
 *  - primero lo que toca repasar (lo más débil antes),
 *  - luego conceptos nuevos (pocos: más no se aprende, se apila),
 *  - si falta, refuerzo de lo ya visto.
 * Lo nuevo se pregunta como "reconocer"; lo que ya se vio puede salir al revés
 * ("definir": te dan la definición y eliges el concepto), que exige más.
 */
/** @param {any} index @param {any} progress @param {number} now @param {() => number} random @param {{ size?: number; nuevos?: number; aplicar?: number; refuerzo?: string[] }} [opts] */
export function planBatch(index, progress, now, random, { size = 10, nuevos = 4, aplicar = 0, refuerzo = [] } = {}) {
  const ids = index.conceptos.map((c) => c.id);
  const seen = ids.filter((id) => progress.cards[id]);
  const freshPool = index.conceptos.filter((c) => !progress.cards[c.id]);
  // Los contenidos de prioridad alta salen primero; dentro del mismo nivel se mezclan.
  const priorities = [...new Set(freshPool.map((c) => c.prioridad ?? 1))].sort((a, b) => b - a);
  const fresh = priorities.flatMap((priority) =>
    shuffle(freshPool.filter((c) => (c.prioridad ?? 1) === priority).map((c) => c.id), random),
  );
  const due = seen
    .filter((id) => progress.cards[id].due <= now)
    .sort((a, b) => progress.cards[a].box - progress.cards[b].box || progress.cards[a].due - progress.cards[b].due);
  const weakest = shuffle(seen, random).sort((a, b) => boxOf(progress, a) - boxOf(progress, b));

  const picked = [];
  const add = (id) => { if (!picked.includes(id) && picked.length < size) picked.push(id); };
  // Primero, hasta un tercio del lote para lo que falló: se vuelve a comprobar
  // con otra forma de pregunta (definir o aplicar), no con la misma carta.
  const known = new Set(ids);
  const retest = refuerzo.filter((id) => known.has(id)).slice(0, Math.max(1, Math.floor(size / 3)));
  retest.forEach(add);
  due.forEach(add);
  fresh.slice(0, nuevos).forEach(add);
  weakest.forEach(add);
  fresh.slice(nuevos).forEach(add);

  const reconocer = [];
  const definir = [];
  for (const id of picked) {
    const box = boxOf(progress, id);
    // Definir no debe dominar el combate: se usa como recuperación espaciada
    // ocasional, mientras la mayor parte de las cartas exige reconocer y aplicar.
    if ((retest.includes(id) && random() < 0.25) || (box >= 2 && random() < 0.18)) definir.push(id);
    else reconocer.push(id);
  }

  const pickedSet = new Set(picked);
  const retestSet = new Set(retest);
  // Aplicación: primero situaciones nuevas sobre lo que falló, luego sobre lo del lote.
  const score = (a) => 2 * Number(a.conceptos.some((c) => retestSet.has(c))) + Number(a.conceptos.some((c) => pickedSet.has(c)));
  const applyIds = shuffle(index.aplicar, random)
    .sort((a, b) => score(b) - score(a))
    .slice(0, aplicar)
    .map((a) => a.id);

  return { reconocer, definir, aplicar: applyIds, nuevos: picked.filter((id) => !progress.cards[id]) };
}

// ---------------------------------------------------------------------------
// Partida guardada
// ---------------------------------------------------------------------------

/** Etapas de la misión principal, en orden. */
export const QUESTS = [
  "hablar-sabio",
  "olvidadizos",
  "visitar-iraca",
  "buscar-tomas",
  "calaveras",
  "cueva",
  "templo",
  "puerto",
  "paramo",
  "fortaleza",
  "libre",
];

export const ITEMS = ["pocion", "pluma"];
export const MAX_STACK = { pocion: 9, pluma: 9 };

/**
 * @typedef {{
 *   v: number, x: number, y: number, level: number, xp: number, hp: number, oro: number,
 *   pocion: number, pluma: number, amuletos: string[], quest: number, counter: number,
 *   side: Record<string, number>, flags: Record<string, boolean>, chests: string[],
 *   defeated: Record<string, number>, clock: number, respawn: { x: number, y: number },
 *   totals: { aciertos: number, fallos: number, victorias: number, monedas: number },
 *   inv: Record<string, number>, forjados: string[],
 *   gear: { arma: string | null, armadura: string | null, accesorio: string | null },
 *   bestiario: Record<string, number>,
 *   mem: import("./npc/memoria.mjs").Memoria,
 * }} WorldSave
 */

/** @param {{ x: number, y: number }} start @returns {WorldSave} */
export function newSave(start) {
  return {
    v: SAVE_VERSION,
    x: start.x,
    y: start.y,
    level: 1,
    xp: 0,
    hp: HERO_BASE_HP,
    oro: 0,
    pocion: 2,
    pluma: 1,
    amuletos: [],
    quest: 0,
    counter: 0,
    side: {},
    flags: {},
    chests: [],
    defeated: {},
    clock: 8 * 60,
    respawn: { x: start.x, y: start.y },
    totals: { aciertos: 0, fallos: 0, victorias: 0, monedas: 0 },
    inv: {},
    forjados: [],
    gear: { arma: null, armadura: null, accesorio: null },
    bestiario: {},
    mem: newMemory(),
  };
}

const num = (v, min, max, fallback) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);
const ID = /^[a-z0-9-]{1,40}$/;

/**
 * Limpia una partida guardada (puede venir alterada o de otra versión).
 * @param {any} raw @param {{ x: number, y: number }} start @param {{ w: number, h: number }} mapPx
 * @returns {WorldSave}
 */
export function sanitizeSave(raw, start, mapPx) {
  const base = newSave(start);
  if (!raw || typeof raw !== "object" || raw.v !== SAVE_VERSION) return base;
  const level = Math.round(num(raw.level, 1, MAX_LEVEL, 1));
  const { maxHp } = heroStats(level);
  const flags = {};
  if (raw.flags && typeof raw.flags === "object") {
    for (const [k, v] of Object.entries(raw.flags)) if (ID.test(k) && v === true) flags[k] = true;
  }
  const side = {};
  if (raw.side && typeof raw.side === "object") {
    for (const [k, v] of Object.entries(raw.side)) if (ID.test(k)) side[k] = Math.round(num(v, 0, 99, 0));
  }
  const defeated = {};
  if (raw.defeated && typeof raw.defeated === "object") {
    for (const [k, v] of Object.entries(raw.defeated)) if (ID.test(k)) defeated[k] = num(v, 0, 8.64e15, 0);
  }
  const point = (p, fallback) => (p && typeof p === "object"
    ? { x: num(p.x, 0, mapPx.w, fallback.x), y: num(p.y, 0, mapPx.h, fallback.y) }
    : fallback);
  const totals = raw.totals && typeof raw.totals === "object" ? raw.totals : {};
  const pos = point(raw, start);
  return {
    v: SAVE_VERSION,
    x: pos.x,
    y: pos.y,
    level,
    xp: Math.round(num(raw.xp, 0, xpToNext(level) - 1, 0)),
    hp: Math.round(num(raw.hp, 1, maxHp, maxHp)),
    oro: Math.round(num(raw.oro, 0, 99_999, 0)),
    pocion: Math.round(num(raw.pocion, 0, MAX_STACK.pocion, 0)),
    pluma: Math.round(num(raw.pluma, 0, MAX_STACK.pluma, 0)),
    amuletos: Array.isArray(raw.amuletos) ? [...new Set(raw.amuletos.filter((a) => typeof a === "string" && a in AMULETS))] : [],
    quest: Math.round(num(raw.quest, 0, QUESTS.length - 1, 0)),
    counter: Math.round(num(raw.counter, 0, 99, 0)),
    side,
    flags,
    chests: Array.isArray(raw.chests) ? [...new Set(raw.chests.filter((c) => typeof c === "string" && ID.test(c)))] : [],
    defeated,
    clock: num(raw.clock, 0, 24 * 60 - 1, 8 * 60),
    respawn: point(raw.respawn, start),
    totals: {
      aciertos: Math.round(num(totals.aciertos, 0, 1e7, 0)),
      fallos: Math.round(num(totals.fallos, 0, 1e7, 0)),
      victorias: Math.round(num(totals.victorias, 0, 1e7, 0)),
      monedas: Math.round(num(totals.monedas, 0, 1e7, 0)),
    },
    // Campos nuevos: las partidas viejas no los traen y arrancan vacíos.
    ...sanitizeGear(raw),
    bestiario: Object.fromEntries(Object.entries(raw.bestiario && typeof raw.bestiario === "object" ? raw.bestiario : {}).filter(([k, v]) => ID.test(k) && typeof v === "number" && v > 0).map(([k, v]) => [k, Math.min(1e6, Math.floor(/** @type {number} */ (v)))])),
    mem: sanitizeMemory(raw.mem),
  };
}
