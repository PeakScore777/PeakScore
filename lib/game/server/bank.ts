import "server-only";

import { SABER11_CONCEPTOS, SABER11_RETOS, SABER11_TEMAS } from "./saber11-extension.mjs";
import { SABER11_AMPLIACION_CONCEPTOS, SABER11_AMPLIACION_RETOS } from "./saber11-ampliacion.mjs";
import { SABER11_PROFUNDIDAD_CONCEPTOS, SABER11_PROFUNDIDAD_RETOS, SABER11_PROFUNDIDAD_TEMAS } from "./saber11-profundidad.mjs";
import { SABER11_EXTREMO_CONCEPTOS, SABER11_EXTREMO_RETOS, SABER11_EXTREMO_TEMAS } from "./saber11-extremo.mjs";
import { SABER11_PASAJES_CONCEPTOS, SABER11_PASAJES_RETOS, SABER11_PASAJES_TEMAS } from "./saber11-pasajes.mjs";
import { SABER11_TRAMPAS_RETOS } from "./saber11-trampas.mjs";
import { competenciaOf, topicOf } from "../curriculum/mapa.mjs";
import { narrarConceptoSaber11 } from "./saber11-lore.mjs";

/**
 * Banco de cartas del juego. Las respuestas viven solo aquí, en el servidor:
 * el navegador recibe preguntas con las opciones barajadas y pregunta si
 * acertó. Así una carta nunca trae su respuesta escondida.
 */

export type ZoneId = "selva";

type Concept = (typeof SABER11_CONCEPTOS)[number] | (typeof SABER11_AMPLIACION_CONCEPTOS)[number] | (typeof SABER11_PROFUNDIDAD_CONCEPTOS)[number] | (typeof SABER11_EXTREMO_CONCEPTOS)[number] | (typeof SABER11_PASAJES_CONCEPTOS)[number];
type Apply = ((typeof SABER11_RETOS)[number] | (typeof SABER11_AMPLIACION_RETOS)[number] | (typeof SABER11_PROFUNDIDAD_RETOS)[number] | (typeof SABER11_EXTREMO_RETOS)[number] | (typeof SABER11_PASAJES_RETOS)[number] | (typeof SABER11_TRAMPAS_RETOS)[number]) & { pasaje?: string; pasajeTitulo?: string; npc?: string[]; dificultad?: number };

// El contenido activo del mundo abierto es exclusivamente de nivel Saber 11.
// Los bancos de calentamiento antiguos se conservan como archivos históricos,
// pero no se mezclan en combates, flashcards ni diagnóstico.
const CONCEPTOS_ACTIVOS = [...SABER11_CONCEPTOS, ...SABER11_AMPLIACION_CONCEPTOS, ...SABER11_PROFUNDIDAD_CONCEPTOS, ...SABER11_EXTREMO_CONCEPTOS, ...SABER11_PASAJES_CONCEPTOS].map((concept) => ({ ...concept, reverso: narrarConceptoSaber11(concept) }));
const RETOS_ACTIVOS = [...SABER11_RETOS, ...SABER11_AMPLIACION_RETOS, ...SABER11_PROFUNDIDAD_RETOS, ...SABER11_EXTREMO_RETOS, ...SABER11_PASAJES_RETOS, ...SABER11_TRAMPAS_RETOS];
const TEMAS_ACTIVOS = { ...SABER11_TEMAS, ...SABER11_PROFUNDIDAD_TEMAS, ...SABER11_EXTREMO_TEMAS, ...SABER11_PASAJES_TEMAS };

const ZONES: Record<ZoneId, { nombre: string; temas: Record<string, string>; conceptos: Concept[]; aplicar: Apply[] }> = {
  selva: { nombre: "La Selva", temas: TEMAS_ACTIVOS, conceptos: CONCEPTOS_ACTIVOS, aplicar: RETOS_ACTIVOS },
};

export const CARD_ID = /^[a-z0-9-]{2,40}$/;

export function isZone(value: unknown): value is ZoneId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(ZONES, value);
}

/** Lo que el navegador necesita para planear el repaso: ids y temas, sin contenido. */
export function zoneIndex(zone: ZoneId) {
  const z = ZONES[zone];
  return {
    id: zone,
    nombre: z.nombre,
    temas: z.temas,
    // Prioridad 2 = material contextual y avanzado de Saber 11; prioridad 1 = fundamentos.
    conceptos: z.conceptos.map((c) => ({ id: c.id, tema: c.tema, prioridad: c.prioridad ?? 1 })),
    aplicar: z.aplicar.map((a) => ({ id: a.id, conceptos: a.conceptos, prioridad: a.prioridad ?? 1, dificultad: a.dificultad ?? 1, npc: a.npc ?? [], ...(a.competencia ? { competencia: a.competencia } : {}) })),
  };
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export type QuestionTipo = "reconocer" | "definir" | "aplicar";
export type QuestionCard = { id: string; tipo: QuestionTipo; tema: string; pregunta: string; opciones: string[]; pasaje?: string; pasajeTitulo?: string };

/** Las cartas "definir" muestran la definición y piden el concepto: id def-<concepto>. */
const DEF_PREFIX = "def-";
export type FlashCard = { id: string; tema: string; frente: string; reverso: string };

/** Día de Bogotá (UTC-5, sin horario de verano) en formato AAAA-MM-DD. */
export function bogotaDay(now = Date.now(), offsetDays = 0) {
  return new Date(now - 5 * 3_600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

/** Barajado con semilla (FNV-1a + mulberry32): mismo resultado para la misma semilla. */
function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const next = () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Las cuatro opciones de una carta "definir" para un día. Son deterministas
 * (semilla: carta + día de Bogotá), así el servidor puede demostrar después
 * que unas opciones son exactamente las que entregó, sin guardarlas. Cambian
 * cada día para que no se memorice la posición de los distractores.
 */
function definirSet(zone: ZoneId, c: Concept, day: string): string[] {
  const z = ZONES[zone];
  const topic = topicOf(c.id, c.tema);
  const component = topic?.split(".").slice(0, 2).join(".");
  const subject = topic?.split(".")[0];
  const candidates = z.conceptos.filter((o) => o.id !== c.id && o.frente !== c.frente);
  const byTopic = candidates.filter((o) => topic && topicOf(o.id, o.tema) === topic);
  const byComponent = candidates.filter((o) => {
    const other = topicOf(o.id, o.tema);
    return component && other?.split(".").slice(0, 2).join(".") === component;
  });
  const bySubject = candidates.filter((o) => topic && topicOf(o.id, o.tema)?.split(".")[0] === subject);
  // Primero conceptos cercanos; si faltan, misma competencia y luego misma prueba.
  // Así no se mezclan acertijos de otra materia por compartir una etiqueta antigua.
  const pools = [
    seededShuffle(byTopic, `${c.id}:${day}:topic`),
    seededShuffle(byComponent, `${c.id}:${day}:component`),
    seededShuffle(bySubject, `${c.id}:${day}:subject`),
  ];
  const others: string[] = [];
  for (const pool of pools) {
    for (const candidate of pool) {
      if (!others.includes(candidate.frente)) others.push(candidate.frente);
      if (others.length === 3) break;
    }
    if (others.length === 3) break;
  }
  // Respaldo para futuras materias con un banco pequeño.
  if (others.length < 3) {
    const fallback = seededShuffle(candidates, `${c.id}:${day}:fallback`);
    for (const candidate of fallback) {
      if (!others.includes(candidate.frente)) others.push(candidate.frente);
      if (others.length === 3) break;
    }
  }
  return [c.frente, ...others];
}

/** Conjuntos válidos de "definir": el de hoy y el de ayer (una carta pedida a las 11:59 p. m.). */
function definirSets(zone: ZoneId, c: Concept, now = Date.now()) {
  return [definirSet(zone, c, bogotaDay(now)), definirSet(zone, c, bogotaDay(now, -1))];
}

function definirCard(zone: ZoneId, c: Concept): QuestionCard {
  return { id: `${DEF_PREFIX}${c.id}`, tipo: "definir", tema: c.tema, pregunta: c.reverso, opciones: shuffle(definirSet(zone, c, bogotaDay())) };
}

/** Cartas de combate (sin la respuesta) y flashcards de repaso. */
export function buildCards(zone: ZoneId, reconocer: string[], recordar: string[], aplicar: string[], definir: string[] = []) {
  const z = ZONES[zone];
  const byId = new Map(z.conceptos.map((c) => [c.id, c]));
  const applyById = new Map(z.aplicar.map((a) => [a.id, a]));

  const questions: QuestionCard[] = [];
  for (const id of reconocer) {
    const c = byId.get(id);
    if (c) questions.push({ id: c.id, tipo: "reconocer", tema: c.tema, pregunta: c.pregunta, opciones: shuffle([c.correcta, ...c.distractores]) });
  }
  for (const id of definir) {
    const c = byId.get(id);
    if (c) questions.push(definirCard(zone, c));
  }
  const applies: QuestionCard[] = [];
  for (const id of aplicar) {
    const a = applyById.get(id);
    if (a) applies.push({ id: a.id, tipo: "aplicar", tema: byId.get(a.conceptos[0])?.tema ?? "", pregunta: a.pregunta, opciones: shuffle([a.correcta, ...a.distractores]), ...(a.pasaje ? { pasaje: a.pasaje } : {}), ...(a.pasajeTitulo ? { pasajeTitulo: a.pasajeTitulo } : {}) });
  }
  const flashcards: FlashCard[] = [];
  for (const id of recordar) {
    const c = byId.get(id);
    if (c) flashcards.push({ id: c.id, tema: c.tema, frente: c.frente, reverso: c.reverso });
  }
  return { questions, applies, flashcards };
}

/**
 * Cartas asignadas a un combate, con su respuesta (solo para guardarla en la
 * base, nunca para el navegador). Las pide el plan de repaso del jugador, pero
 * el servidor valida cada id, quita repetidas, pone topes y mezcla cartas que
 * elige él mismo al azar, para que un plan amañado no sirva para "farmear".
 */
export function buildCombatCards(zone: ZoneId, plan: { reconocer: string[]; definir: string[]; aplicar: string[] }, random = Math.random) {
  const z = ZONES[zone];
  const conceptIds = new Set(z.conceptos.map((c) => c.id));
  const applyIds = new Set(z.aplicar.map((a) => a.id));
  const uniq = (ids: string[], ok: Set<string>, max: number) => [...new Set(ids.filter((id) => ok.has(id)))].slice(0, max);
  const reconocer = uniq(plan.reconocer, conceptIds, 18);
  const definir = uniq(plan.definir, conceptIds, 8);
  const aplicar = uniq(plan.aplicar, applyIds, 4);
  // Si el plan pidió aplicación, al menos un enemigo debe exigir lectura de un texto real.
  // El servidor selecciona el pasaje y conserva la respuesta únicamente en la asignación segura.
  const pasajes = z.aplicar.filter((a) => !a.npc?.length && a.pasaje && a.pasajeTitulo);
  const idsPasaje = new Set(pasajes.map((a) => a.id));
  if (aplicar.length > 0 && !aplicar.some((id) => idsPasaje.has(id))) {
    const disponibles = pasajes.filter((a) => !aplicar.includes(a.id));
    if (disponibles.length) {
      const elegido = disponibles[Math.floor(random() * disponibles.length)];
      if (aplicar.length >= 4) aplicar[aplicar.length - 1] = elegido.id;
      else aplicar.push(elegido.id);
    }
  }
  // Un tercio de las cartas de reconocer las escoge el servidor.
  const extra = Math.max(1, Math.floor(reconocer.length / 3));
  const highPriorityPool = z.conceptos.filter((c) => (c.prioridad ?? 1) > 1 && !reconocer.includes(c.id)).map((c) => c.id);
  const foundationPool = z.conceptos.filter((c) => (c.prioridad ?? 1) <= 1 && !reconocer.includes(c.id)).map((c) => c.id);
  const pool = [...seededShuffle(highPriorityPool, "server-priority"), ...seededShuffle(foundationPool, "server-foundation")];
  for (let i = 0; i < extra && pool.length; i++) {
    const k = Math.floor(random() * pool.length);
    const pick = pool.splice(k, 1)[0];
    if (reconocer.length >= 18) reconocer[Math.floor(random() * reconocer.length)] = pick;
    else reconocer.push(pick);
  }
  // Mínimo 4 preguntas por combate (un jefe pide 2 aciertos): si el plan trae
  // pocas (p. ej. acertijos sin cartas), el servidor completa con las suyas.
  while (reconocer.length + definir.length + aplicar.length < 4 && pool.length) {
    reconocer.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  }
  const built = buildCards(zone, [...new Set(reconocer)], [], aplicar, definir);
  const withAnswer = (q: QuestionCard) => {
    const right = q.opciones.find((o) => checkAnswer(zone, q.id, o)?.valid && (checkAnswer(zone, q.id, o) as { correct: boolean }).correct);
    return right ? { id: q.id, opciones: q.opciones, correcta: right } : null;
  };
  const asignadas = [...built.questions, ...built.applies].map(withAnswer).filter((x): x is { id: string; opciones: string[]; correcta: string } => x !== null);
  return { questions: built.questions, applies: built.applies, asignadas };
}

/** Modalidad de aprendizaje que evidencia la respuesta (ver lib/game/mastery.mjs). */
export type Modo = "reconocer" | "definir" | "aplicar" | "relacionar" | "error";
type Checked =
  | { valid: false }
  | { valid: true; correct: boolean; answer: string; explanation: string; conceptos: string[]; tipo: QuestionTipo; modo: Modo; competencia: string | null; porque: string | null };

/** Competencia oficial que evidencia una respuesta, calculada aquí y no en el navegador. */
function competenciaDe(conceptId: string, modo: Modo, explicit?: string) {
  if (explicit) return explicit;
  const c = ZONES.selva.conceptos.find((x) => x.id === conceptId);
  const topic = topicOf(conceptId, c?.tema ?? "");
  return topic ? competenciaOf(topic, modo === "relacionar" || modo === "error" ? "aplicar" : modo, conceptId) : null;
}

/** Revisa una respuesta. null si la carta no existe. */
export function checkAnswer(zone: ZoneId, id: string, option: string): Checked | null {
  const z = ZONES[zone];
  if (id.startsWith(DEF_PREFIX)) {
    const c = z.conceptos.find((x) => x.id === id.slice(DEF_PREFIX.length));
    if (!c) return null;
    // Solo valen las opciones que el servidor entregó para esta carta (hoy o ayer).
    if (!definirSets(zone, c).some((set) => set.includes(option))) return { valid: false };
    return { valid: true, correct: option === c.frente, answer: c.frente, explanation: `${c.frente}: ${c.reverso}`, conceptos: [c.id], tipo: "definir", modo: "definir", competencia: competenciaDe(c.id, "definir"), porque: null };
  }
  const apply = z.aplicar.find((a) => a.id === id);
  const card = z.conceptos.find((c) => c.id === id) ?? apply;
  if (!card) return null;
  const options = [card.correcta, ...card.distractores];
  if (!options.includes(option)) return { valid: false };
  const conceptos = "conceptos" in card ? card.conceptos : [card.id];
  const modo: Modo = apply ? apply.modo ?? "aplicar" : "reconocer";
  // Si eligió un distractor que tiene explicación, se le dice qué error representa.
  const wrongIndex = card.distractores.indexOf(option);
  const porque = apply && wrongIndex >= 0 ? apply.porque?.[wrongIndex] ?? null : null;
  return { valid: true, correct: option === card.correcta, answer: card.correcta, explanation: card.explicacion, conceptos, tipo: apply ? "aplicar" : "reconocer", modo, competencia: competenciaDe(conceptos[0], modo, apply?.competencia), porque };
}

/** Respuesta y explicación de una carta (para cuando se agota el tiempo). */
export function revealCard(zone: ZoneId, id: string) {
  const z = ZONES[zone];
  const answer = id.startsWith(DEF_PREFIX)
    ? z.conceptos.find((x) => x.id === id.slice(DEF_PREFIX.length))?.frente
    : (z.conceptos.find((c) => c.id === id) ?? z.aplicar.find((a) => a.id === id))?.correcta;
  if (!answer) return null;
  const r = checkAnswer(zone, id, answer);
  return r && r.valid ? r : null;
}

/**
 * ¿Son estas las cuatro opciones que el servidor entregó para la carta?
 * Exactamente cuatro, sin repetir e iguales al conjunto asignado: el del banco
 * en "reconocer" y "aplicar", y el conjunto determinista del día en "definir".
 */
export function validOptions(zone: ZoneId, id: string, shown: unknown): shown is string[] {
  if (!Array.isArray(shown) || shown.length !== 4) return false;
  if (!shown.every((o) => typeof o === "string" && o.length > 0 && o.length <= 200)) return false;
  if (new Set(shown).size !== 4) return false;
  const z = ZONES[zone];
  if (id.startsWith(DEF_PREFIX)) {
    const c = z.conceptos.find((x) => x.id === id.slice(DEF_PREFIX.length));
    if (!c) return false;
    return definirSets(zone, c).some((set) => set.length === 4 && shown.every((o) => set.includes(o)));
  }
  const card = z.conceptos.find((c) => c.id === id) ?? z.aplicar.find((a) => a.id === id);
  if (!card) return false;
  const legit = new Set([card.correcta, ...card.distractores]);
  return legit.size === 4 && shown.every((o) => legit.has(o));
}

/**
 * Pluma del búho: de las opciones que ve el jugador, dos que NO son la
 * respuesta. null si la carta no existe o las opciones no son de ella.
 * Siempre las mismas dos para la misma carta y las mismas opciones; además el
 * servidor guarda la primera pista del día y devuelve esa (ver la ruta), así
 * que mandar otras listas no revela la tercera incorrecta.
 */
export function hintFor(zone: ZoneId, id: string, shown: string[]): string[] | null {
  if (!validOptions(zone, id, shown)) return null;
  const results = shown.map((o) => checkAnswer(zone, id, o));
  if (results.some((r) => !r || !r.valid)) return null;
  const wrong = shown.filter((_, i) => {
    const r = results[i];
    return r && r.valid && !r.correct;
  });
  if (wrong.length !== 3) return null;
  const rank = (o: string) => {
    let h = 2166136261;
    for (const ch of `${id}:${o}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return h;
  };
  return [...wrong].sort((a, b) => rank(a) - rank(b)).slice(0, 2);
}

// ---------------------------------------------------------------- Preguntas de arena (honor, guerras y PvP)

const MATERIAS: Record<string, string> = {
  matematicas: "Matemáticas",
  lectura: "Lectura Crítica",
  sociales: "Sociales y Ciudadanas",
  ciencias: "Ciencias Naturales",
  ingles: "Inglés",
};
export type ArenaQuestion = { id: string; enunciado: string; pasaje?: string; pasajeTitulo?: string; opciones: string[]; correcta: string; materia: string; dificultad: 1 | 2 | 3 };

type ArenaSource = { id: string; tema?: string; conceptos?: string[]; competencia?: string; correcta: string; distractores: string[]; pregunta?: string; frente?: string; contexto?: string; pasaje?: string; pasajeTitulo?: string; dificultad?: number };

function materiaDe(a: ArenaSource): string {
  const conceptId = a.conceptos?.[0] ?? a.id;
  const concept = ZONES.selva.conceptos.find((c) => c.id === conceptId);
  const topic = topicOf(conceptId, concept?.tema ?? a.tema ?? "") ?? (a.competencia ?? "");
  return MATERIAS[topic.split(".")[0]] ?? "Saber 11";
}

/** Retos de aplicar (dificultad del banco) y conceptos de reconocer (dificultad 1), todos de nivel Saber 11. */
function arenaPool(): ArenaSource[] {
  const z = ZONES.selva;
  return [...(z.aplicar as unknown as ArenaSource[]), ...(z.conceptos as unknown as ArenaSource[]).map((c) => ({ ...c, dificultad: 1 }))]
    .filter((a) => Array.isArray(a.distractores) && a.distractores.length >= 3 && typeof a.correcta === "string" && (a.pregunta || a.frente));
}

/**
 * Una pregunta de nivel Saber 11 elegida por el servidor para clanes, guerras
 * y PvP. Devuelve también la correcta: la ruta la guarda en la base (tabla
 * privada) y al navegador solo le manda enunciado y opciones.
 */
export function arenaQuestion(exclude: Set<string>, random = Math.random, materia?: string): ArenaQuestion | null {
  const pool = arenaPool().filter((a) => !exclude.has(a.id) && (!materia || materiaDe(a) === materia));
  if (!pool.length) return null;
  const a = pool[Math.floor(random() * pool.length)];
  const opciones = [a.correcta, ...a.distractores.slice(0, 3)];
  for (let i = opciones.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [opciones[i], opciones[j]] = [opciones[j], opciones[i]];
  }
  const dif = Math.min(3, Math.max(1, Math.round(a.dificultad ?? 2))) as 1 | 2 | 3;
  return {
    id: a.id,
    enunciado: a.pregunta ? [a.contexto, a.pregunta].filter(Boolean).join("\n\n") : `¿Qué concepto corresponde a esta descripción? ${(a as { reverso?: string }).reverso ?? ""}`.trim(),
    ...(a.pasaje ? { pasaje: a.pasaje, pasajeTitulo: a.pasajeTitulo } : {}),
    opciones,
    correcta: a.correcta,
    materia: materiaDe(a),
    dificultad: dif,
  };
}

/** Cuántas preguntas de arena hay por materia (para documentar y para pruebas). */
export function arenaStats() {
  const out: Record<string, number> = {};
  for (const a of arenaPool()) out[materiaDe(a)] = (out[materiaDe(a)] ?? 0) + 1;
  return out;
}
