import type { GarmentSlot, Look, SlotId } from "@/lib/streak/catalog";

/**
 * Regiones donde se ancla cada pieza y reglas de cobertura. Una prenda ocupa la
 * región de su ranura y, si es grande, también cubre otras.
 */
export type Region = "HeadTop" | "HeadSides" | "HeadBack" | "HeadSpark" | "Face" | "Neck" | "BodyAttachment" | "LeftHand" | "RightHand" | "LeftFoot" | "RightFoot" | "Back";

const BY_SLOT: Record<GarmentSlot, readonly Region[]> = {
  hat: ["HeadTop"], face: ["Face"], neck: ["Neck"], top: ["BodyAttachment"], hands: ["LeftHand", "RightHand"], feet: ["LeftFoot", "RightFoot"], back: ["Back"],
};
const FULL_HELMET = /^(race|kart|moto|neon|champ|space)_helmet$/;
const OPEN_HELMET = /^(rally|bmx|aero|fire|samurai|knight)_helmet$|^hard_hat$|^swim_cap$/;
const CROWN = /^(crown|champion_crown|laurel|fut_band|leaf_crown|ocean_crown)$|headphones$|headset$/;

export function regionsOf(slot: GarmentSlot, id: string): readonly Region[] {
  if (slot === "hat" && FULL_HELMET.test(id)) return ["HeadTop", "HeadSides", "HeadBack", "HeadSpark", "Face", "Neck"];
  if (slot === "hat" && OPEN_HELMET.test(id)) return ["HeadTop", "HeadSides", "HeadBack", "HeadSpark"];
  if (slot === "hat" && !CROWN.test(id)) return ["HeadTop", "HeadSpark"];
  return BY_SLOT[slot];
}

export interface Conflict {
  /** Ranura que cede. */
  drop: SlotId;
  keep: SlotId;
  reason: string;
  /** Ropa sugerida que conserva la prenda que cede. */
  alternative: Look;
  alternativeLabel: string;
}

const EYEWEAR = "Las gafas y máscaras no caben bajo la visera de un casco cerrado.";
const NECKWEAR = "La mentonera del casco ocupa el cuello.";
/** El collarín de seguridad se diseñó para el casco: es la excepción. */
const UNDER_HELMET = new Set(["hans", "medal", "gold_boot"]);

/** Busca la primera pieza que no puede convivir con `changed`, la que se acaba de elegir. */
export function findConflict(look: Look, changed: SlotId): Conflict | null {
  const { hat } = look;
  if (!hat || !FULL_HELMET.test(hat)) return null;
  for (const slot of ["face", "neck"] as const) {
    const id = look[slot];
    if (!id || (slot === "neck" && UNDER_HELMET.has(id))) continue;
    const drop = changed === slot ? "hat" : slot;
    return {
      drop, keep: drop === "hat" ? slot : "hat", reason: slot === "face" ? EYEWEAR : NECKWEAR,
      alternative: slot === "face" ? { ...look, hat: "rally_helmet" } : { ...look, hat: "pit_headset" },
      alternativeLabel: slot === "face" ? "Usar un casco abierto" : "Usar auriculares",
    };
  }
  return null;
}

/** Aplica una elección y resuelve lo que no puede convivir. Nunca deja piezas atravesadas. */
export function equip(look: Look, slot: SlotId, id: string | undefined): { look: Look; conflict: Conflict | null } {
  const next: Look = { ...look, [slot]: id };
  const conflict = id ? findConflict(next, slot) : null;
  return conflict ? { look: { ...next, [conflict.drop]: undefined }, conflict } : { look: next, conflict: null };
}

/** Limpia un conjunto entero, por ejemplo el que propone "Sorpréndeme". */
export function settle(look: Look): Look {
  let next = look;
  for (let i = 0; i < 2; i += 1) {
    const conflict = findConflict(next, "hat");
    if (!conflict) break;
    next = { ...next, [conflict.drop]: undefined };
  }
  return next;
}

/** Accesorio de cabeza que también puede llevar una mascota mítica: coronas, laureles y bandas, nunca cascos ni sombreros. */
export const petCrown = (look: Look): string | undefined => (look.hat && /^(crown|champion_crown|laurel|fut_band|leaf_crown|ocean_crown)$/.test(look.hat) ? look.hat : undefined);

/* ---------- sinergias ---------- */

export type SynergyId = "salida" | "solar" | "fiesta" | "ruta" | "estadio";
export interface Synergy {
  id: SynergyId;
  name: string;
  about: string;
}
const has = (value: string | undefined, pattern: RegExp) => pattern.test(value ?? "");
const RULES: readonly (Synergy & { test: (look: Look) => boolean })[] = [
  { id: "salida", name: "Salida de carrera", about: "Casco, mono y guantes: calienta motores y sale disparada.", test: (l) => has(l.hat, FULL_HELMET) && has(l.top, /_suit$|champ_racing/) && has(l.hands, /_gloves$/) && has(l.feet, /boots|shoes/) },
  { id: "solar", name: "Resplandor solar", about: "Alas, corona y fuego dorado: brota un destello de fénix.", test: (l) => has(l.back, /^wings_gold$/) && has(l.hat, /crown|laurel/) && l.color === "gold" },
  { id: "fiesta", name: "Fiesta colombiana", about: "Sombrero, ruana y mochila: baila entre confeti tricolor.", test: (l) => has(l.hat, /^(vueltiao|cumbia|aguadeno)$/) && has(l.top, /^(ruana|cumbiero|tricolor)$/) && has(l.back, /^mochila$/) },
  { id: "ruta", name: "Escapada en la montaña", about: "Casco, maillot y zapatillas: pedalea hasta la cima.", test: (l) => has(l.hat, /^(aero|bmx)_helmet$/) && has(l.top, /maillot|escalador|bmx_kit/) && has(l.hands, /bike_gloves|moto_gloves/) },
  { id: "estadio", name: "Tarde de estadio", about: "Camiseta, guayos y balón: patea y celebra.", test: (l) => has(l.top, /^fut_/) && has(l.feet, /^fut_boots/) && has(l.hands, /^(fut_ball|fut_cup)$/) },
];
export const synergyFor = (look: Look): Synergy | null => RULES.find((rule) => rule.test(look)) ?? null;
