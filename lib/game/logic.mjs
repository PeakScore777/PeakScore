// Lógica pura del juego "El Dorado: Los Saberes Perdidos".
//
// Nada aquí toca el navegador ni la red: así se puede probar con node --test.
// - Repaso espaciado (cajas de Leitner): qué concepto toca y cuándo vuelve.
// - Plan de partida: qué cartas salen en combate, en flashcards y con el guardián.
// - Mapa de la zona y daño en combate.

export const PROGRESS_VERSION = 1;

/** @typedef {{ box: number, due: number, right: number, wrong: number }} CardProgress */
/** @typedef {{ v: number, cards: Record<string, CardProgress>, runs: number, wins: number, bestStreak: number }} Progress */

/** Cuánto espera un concepto para volver, según su caja (0 = nunca visto). */
export const BOX_WAIT_MS = [0, 0, 1 * 86_400_000, 3 * 86_400_000, 7 * 86_400_000, 16 * 86_400_000];
export const MAX_BOX = 5;
/** Caja desde la que un concepto se considera dominado (esquirla dorada). */
export const MASTERED_BOX = 4;

/** Generador pseudoaleatorio con semilla (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ---------------------------------------------------------------------------
// Progreso
// ---------------------------------------------------------------------------

/** @returns {Progress} */
export function newProgress() {
  return { v: PROGRESS_VERSION, cards: {}, runs: 0, wins: 0, bestStreak: 0 };
}

/**
 * Acepta lo que venga del almacenamiento y devuelve un progreso válido.
 * @param {any} raw
 * @returns {Progress}
 */
export function sanitizeProgress(raw) {
  const clean = newProgress();
  if (!raw || typeof raw !== "object" || raw.v !== PROGRESS_VERSION) return clean;
  const num = (n, min, max) => (Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : min);
  clean.runs = num(raw.runs, 0, 1e6);
  clean.wins = num(raw.wins, 0, 1e6);
  clean.bestStreak = num(raw.bestStreak, 0, 1e4);
  if (raw.cards && typeof raw.cards === "object") {
    for (const [id, c] of Object.entries(raw.cards)) {
      if (!/^[a-z0-9-]{2,40}$/.test(id) || !c || typeof c !== "object") continue;
      clean.cards[id] = {
        box: num(c.box, 0, MAX_BOX),
        due: num(c.due, 0, 8.64e15),
        right: num(c.right, 0, 1e6),
        wrong: num(c.wrong, 0, 1e6),
      };
    }
  }
  return clean;
}

/**
 * Registra una respuesta. Devuelve un progreso nuevo (no muta el anterior).
 * @param {Progress} progress @param {string} id @param {boolean} correct @param {number} now
 * @returns {Progress}
 */
export function review(progress, id, correct, now) {
  const prev = progress.cards[id] ?? { box: 0, due: 0, right: 0, wrong: 0 };
  // Solo sube de caja si ya le tocaba: acertar 5 veces seguidas el mismo día no es
  // recordar a largo plazo. Así una esquirla dorada exige acertar en días distintos.
  const isDue = prev.box === 0 || prev.due <= now;
  const box = correct ? (isDue ? Math.min(MAX_BOX, Math.max(1, prev.box) + 1) : prev.box) : 1;
  const card = {
    box,
    due: correct ? (isDue ? now + BOX_WAIT_MS[box] : prev.due) : now,
    right: prev.right + (correct ? 1 : 0),
    wrong: prev.wrong + (correct ? 0 : 1),
  };
  return { ...progress, cards: { ...progress.cards, [id]: card } };
}

/** Caja de un concepto (0 si nunca se ha visto). */
export function boxOf(progress, id) {
  return progress.cards[id]?.box ?? 0;
}

export function masteredCount(progress, ids) {
  return ids.filter((id) => boxOf(progress, id) >= MASTERED_BOX).length;
}

// ---------------------------------------------------------------------------
// Plan de partida
// ---------------------------------------------------------------------------

export const RUN_SIZE = { combate: 24, recordar: 10, aplicar: 4, nuevos: 12, intro: 3 };

/**
 * Elige las cartas de una partida:
 *  1. Lo que toca repasar (vencido), primero lo más débil.
 *  2. Conceptos nuevos, máximo 12 por partida: más que eso no se aprende, se apila.
 *  3. Si falta, refuerzo de lo visto con caja baja.
 * Las flashcards prefieren lo que más se ha fallado y lo nuevo de esta partida
 * (primero se aprende, luego se pone a prueba). A quien juega por primera vez
 * el Sabio le enseña 3 conceptos antes del primer combate (`intro`).
 */
export function planRun(index, progress, now, random) {
  const ids = index.conceptos.map((c) => c.id);
  const seen = ids.filter((id) => progress.cards[id]);
  const freshPool = index.conceptos.filter((c) => !progress.cards[c.id]);
  // El contenido contextual de Saber 11 (prioridad 2) aparece antes que los
  // fundamentos antiguos. Dentro de cada nivel se conserva la aleatoriedad.
  const priorities = [...new Set(freshPool.map((c) => c.prioridad ?? 1))].sort((a, b) => b - a);
  const fresh = priorities.flatMap((priority) =>
    shuffle(freshPool.filter((c) => (c.prioridad ?? 1) === priority).map((c) => c.id), random),
  );

  const due = seen
    .filter((id) => progress.cards[id].due <= now)
    .sort((a, b) => progress.cards[a].box - progress.cards[b].box || progress.cards[a].due - progress.cards[b].due);
  const weakest = shuffle(seen, random).sort((a, b) => boxOf(progress, a) - boxOf(progress, b));

  const picked = [];
  const add = (id) => { if (!picked.includes(id) && picked.length < RUN_SIZE.combate) picked.push(id); };
  due.forEach(add);
  fresh.slice(0, RUN_SIZE.nuevos).forEach(add);
  weakest.forEach(add);
  // Solo si de verdad faltan cartas (casi nada visto), se abren más conceptos nuevos.
  if (picked.length < RUN_SIZE.nuevos) fresh.slice(RUN_SIZE.nuevos).forEach(add);

  const newThisRun = picked.filter((id) => !progress.cards[id]);
  const intro = seen.length === 0 ? newThisRun.slice(0, RUN_SIZE.intro) : [];

  const weak = [...seen].sort((a, b) => (progress.cards[b].wrong - progress.cards[b].right) - (progress.cards[a].wrong - progress.cards[a].right));
  const recordar = [];
  const addCard = (id) => { if (!recordar.includes(id) && recordar.length < RUN_SIZE.recordar) recordar.push(id); };
  weak.filter((id) => boxOf(progress, id) <= 2).forEach(addCard);
  newThisRun.filter((id) => !intro.includes(id)).forEach(addCard);
  picked.filter((id) => !intro.includes(id)).forEach(addCard);

  // Preguntas de aplicar: las que más tocan conceptos de esta partida.
  const inRun = new Set(picked);
  const aplicar = shuffle(index.aplicar, random)
    .map((a) => ({ id: a.id, score: a.conceptos.filter((c) => inRun.has(c)).length, priority: a.prioridad ?? 1 }))
    .sort((a, b) => b.score - a.score || b.priority - a.priority)
    .slice(0, RUN_SIZE.aplicar)
    .map((a) => a.id);

  // Orden de combate: primero lo que enseñó el Sabio, luego lo vencido y al final lo nuevo.
  const combate = [
    ...intro,
    ...shuffle(picked.filter((id) => progress.cards[id]), random),
    ...shuffle(newThisRun.filter((id) => !intro.includes(id)), random),
  ];
  return { combate, recordar, aplicar, intro };
}

/**
 * Cola de combate: saca cartas en orden y, si se falla una, la vuelve a meter
 * unas cartas más adelante (la revancha). Nunca se queda vacía.
 */
export function createQueue(ids) {
  return { pending: [...ids], used: [], all: [...ids] };
}

export function nextCard(queue) {
  if (queue.pending.length === 0) {
    // Se acabaron: vuelve a empezar con lo de la partida, en otro orden.
    const recycled = queue.all.filter((id) => !queue.used.slice(-3).includes(id));
    queue.pending.push(...(recycled.length ? recycled : queue.all));
  }
  const id = queue.pending.shift();
  queue.used.push(id);
  return id;
}

/** La carta fallada vuelve tras `gap` cartas. */
export function requeue(queue, id, gap = 3) {
  queue.pending = queue.pending.filter((x) => x !== id);
  queue.pending.splice(Math.min(gap, queue.pending.length), 0, id);
}

// ---------------------------------------------------------------------------
// Mapa de la zona
// ---------------------------------------------------------------------------

export const NODE_TYPES = ["combate", "elite", "cofre", "explorador", "fuente", "chamana", "guardian"];

/** Filas del camino. Cada nodo de una fila conecta con todos los de la siguiente. */
const ZONE_ROWS = [
  ["combate"],
  ["combate", "cofre"],
  ["explorador"],
  ["elite", "fuente"],
  ["combate", "cofre"],
  ["chamana"],
  ["guardian"],
];

export function buildMap(enemyIds, random) {
  const rows = ZONE_ROWS.map((types, r) =>
    shuffle(types, random).map((type, c) => ({
      id: `n${r}-${c}`,
      row: r,
      type,
      enemy: type === "combate" ? enemyIds.normal[Math.floor(random() * enemyIds.normal.length)] : type === "elite" ? enemyIds.elite : type === "guardian" ? enemyIds.guardian : null,
    })),
  );
  return { rows };
}

/** Nodos a los que se puede ir: los de la fila siguiente (o la primera fila al empezar). */
export function choices(map, currentRow) {
  const next = currentRow + 1;
  return next < map.rows.length ? map.rows[next] : [];
}

// ---------------------------------------------------------------------------
// Combate
// ---------------------------------------------------------------------------

export const HERO = { maxHp: 100, potionHeal: 35, maxPotions: 3 };
export const TIMER_MS = 30_000;
export const CRIT_MS = 8_000;
export const DESTELLO_STREAK = 3;

export const AMULETS = {
  colmillo: { nombre: "Colmillo de jaguar", texto: "Tus ataques hacen 25 % más de daño." },
  pluma: { nombre: "Pluma de colibrí", texto: "Tienes 5 segundos más para dar golpes críticos." },
  corteza: { nombre: "Escudo de corteza", texto: "Bloquea el primer golpe de cada combate." },
  semilla: { nombre: "Semilla de vida", texto: "Recuperas 12 de vida al ganar cada combate." },
};

export function critWindow(amulets) {
  return CRIT_MS + (amulets.includes("pluma") ? 5_000 : 0);
}

/** Daño del héroe por un acierto. */
export function heroDamage({ crit, destello, streak, applies, amulets }) {
  let d = 12;
  if (applies) d *= 1.6;
  if (crit) d *= 1.25;
  if (destello) d *= 1.8;
  d *= 1 + Math.min(Math.max(streak, 0), 5) * 0.04;
  if (amulets.includes("colmillo")) d *= 1.25;
  return Math.round(d);
}

/** Daño que recibe el héroe por un fallo (0 si lo bloquea la corteza). */
export function enemyDamage(enemy, { blocked }) {
  return blocked ? 0 : enemy.atk;
}

export function clampHp(hp, max = HERO.maxHp) {
  return Math.min(max, Math.max(0, Math.round(hp)));
}

/** Opciones del cofre: dos amuletos que no tengas, o una poción si ya los tienes todos. */
export function chestOffer(amulets, random) {
  const missing = Object.keys(AMULETS).filter((id) => !amulets.includes(id));
  return shuffle(missing, random).slice(0, 2);
}
