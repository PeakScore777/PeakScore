import type { ChestStatus, CollectionId, Look } from "@/lib/streak/catalog";
import type { FormId } from "./forms";
import type { PowerId } from "./powers";

/**
 * Contratos de lo que todavía NO está activo. Definen por dónde se conectará
 * cada sistema para no rehacer el motor; ninguna pantalla los presenta como
 * disponibles. Se implementan cuando existan sus datos en el servidor.
 */

/** Resonancia académica: premia participar y avanzar, nunca acertar más que otros. Solo la ve su dueño. */
export type Subject = "matematicas" | "fisica" | "quimica" | "biologia" | "ingles" | "lectura" | "sociales";
export interface Resonance {
  subject: Subject;
  /** Actividades completadas, contadas en el servidor. No guarda notas. */
  completed: number;
  level: 0 | 1 | 2 | 3;
}
export interface ResonanceSource {
  read: (userId: string) => Promise<readonly Resonance[]>;
}

/** Temporada: abre una colección un tiempo y siempre la vuelve a ofrecer después. */
export interface Season {
  id: string;
  name: string;
  /** Fechas ISO en hora de Bogotá. */
  opens: string;
  closes: string;
  collection: CollectionId;
  returns: true;
  status: (now: number) => "proxima" | "abierta" | "cerrada";
}

/** Tarjeta pública: lo único que otra persona podría ver, y solo si el dueño la comparte. */
export interface PublicCreature {
  name: string;
  tier: number;
  form: FormId | null;
  look: Look;
}
export interface SocialSettings {
  /** Privado por defecto. */
  visibility: "privada" | "enlace";
}

/** Sucesos que el motor y la interfaz ya emiten o emitirán, para analítica o retos. */
export type CreatureEvent =
  | { type: "power"; id: PowerId }
  | { type: "form"; id: FormId | null }
  | { type: "evolved"; tier: number }
  | { type: "chest"; day: number; status: ChestStatus };
