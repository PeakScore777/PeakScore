import "server-only";

import { APLICAR, CONCEPTOS, TEMAS } from "./zona-selva.mjs";

/**
 * Banco de cartas del juego. Las respuestas viven solo aquí, en el servidor:
 * el navegador recibe preguntas con las opciones barajadas y pregunta si
 * acertó. Así una carta nunca trae su respuesta escondida.
 */

export type ZoneId = "selva";

type Concept = (typeof CONCEPTOS)[number];
type Apply = (typeof APLICAR)[number];

const ZONES: Record<ZoneId, { nombre: string; temas: Record<string, string>; conceptos: Concept[]; aplicar: Apply[] }> = {
  selva: { nombre: "La Selva", temas: TEMAS, conceptos: CONCEPTOS, aplicar: APLICAR },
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
    conceptos: z.conceptos.map((c) => ({ id: c.id, tema: c.tema })),
    aplicar: z.aplicar.map((a) => ({ id: a.id, conceptos: a.conceptos })),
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

export type QuestionCard = { id: string; tipo: "reconocer" | "aplicar"; tema: string; pregunta: string; opciones: string[] };
export type FlashCard = { id: string; tema: string; frente: string; reverso: string };

/** Cartas de combate (sin la respuesta) y flashcards de repaso. */
export function buildCards(zone: ZoneId, reconocer: string[], recordar: string[], aplicar: string[]) {
  const z = ZONES[zone];
  const byId = new Map(z.conceptos.map((c) => [c.id, c]));
  const applyById = new Map(z.aplicar.map((a) => [a.id, a]));

  const questions: QuestionCard[] = [];
  for (const id of reconocer) {
    const c = byId.get(id);
    if (c) questions.push({ id: c.id, tipo: "reconocer", tema: c.tema, pregunta: c.pregunta, opciones: shuffle([c.correcta, ...c.distractores]) });
  }
  const applies: QuestionCard[] = [];
  for (const id of aplicar) {
    const a = applyById.get(id);
    if (a) applies.push({ id: a.id, tipo: "aplicar", tema: byId.get(a.conceptos[0])?.tema ?? "", pregunta: a.pregunta, opciones: shuffle([a.correcta, ...a.distractores]) });
  }
  const flashcards: FlashCard[] = [];
  for (const id of recordar) {
    const c = byId.get(id);
    if (c) flashcards.push({ id: c.id, tema: c.tema, frente: c.frente, reverso: c.reverso });
  }
  return { questions, applies, flashcards };
}

/** Revisa una respuesta. null si la carta no existe. */
export function checkAnswer(zone: ZoneId, id: string, option: string) {
  const z = ZONES[zone];
  const card = z.conceptos.find((c) => c.id === id) ?? z.aplicar.find((a) => a.id === id);
  if (!card) return null;
  const options = [card.correcta, ...card.distractores];
  if (!options.includes(option)) return { valid: false as const };
  const conceptos = "conceptos" in card ? card.conceptos : [card.id];
  return { valid: true as const, correct: option === card.correcta, answer: card.correcta, explanation: card.explicacion, conceptos };
}
