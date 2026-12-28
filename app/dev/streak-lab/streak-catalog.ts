/** Catálogo del armario: cada prenda se desbloquea al alcanzar `days` de racha. */

export const SLOTS = [
  { id: "color", label: "Color" },
  { id: "hat", label: "Cabeza" },
  { id: "face", label: "Cara" },
  { id: "top", label: "Ropa" },
  { id: "neck", label: "Cuello" },
  { id: "back", label: "Espalda" },
  { id: "feet", label: "Pies" },
] as const;

export type SlotId = (typeof SLOTS)[number]["id"];
export type GarmentSlot = Exclude<SlotId, "color">;
export type Look = Partial<Record<SlotId, string>>;

export interface WardrobeItem {
  id: string;
  slot: SlotId;
  name: string;
  days: number;
}

const item = (slot: SlotId, id: string, name: string, days: number): WardrobeItem => ({ slot, id, name, days });

export const WARDROBE: readonly WardrobeItem[] = [
  item("color", "mint", "Menta", 5),
  item("color", "ocean", "Océano", 14),
  item("color", "gum", "Chicle", 21),
  item("color", "night", "Medianoche", 75),
  item("color", "gold", "Oro", 150),
  item("color", "rainbow", "Arcoíris", 365),
  item("hat", "cap", "Gorra", 3),
  item("hat", "beanie", "Gorro de lana", 10),
  item("hat", "grad", "Birrete", 30),
  item("hat", "vueltiao", "Vueltiao", 60),
  item("hat", "crown", "Corona", 100),
  item("face", "round", "Gafas redondas", 5),
  item("face", "shades", "Gafas de sol", 14),
  item("face", "hearts", "Corazones", 45),
  item("face", "visor", "Visor gamer", 120),
  item("top", "tee", "Camiseta", 1),
  item("top", "hoodie", "Buzo", 21),
  item("top", "suit", "Traje", 45),
  item("top", "hero", "Superhéroe", 100),
  item("neck", "scarf", "Bufanda", 7),
  item("neck", "bow", "Corbatín", 25),
  item("neck", "medal", "Medalla", 50),
  item("back", "bag", "Mochila", 14),
  item("back", "cape", "Capa", 75),
  item("back", "jetpack", "Jetpack", 200),
  item("feet", "sneakers", "Tenis", 2),
  item("feet", "boots", "Botas", 40),
  item("feet", "skates", "Patines", 90),
];

export const isUnlocked = (entry: WardrobeItem, streak: number) => streak >= entry.days;

/** Quita del conjunto lo que esa racha todavía no ha desbloqueado. */
export function allowedLook(look: Look, streak: number): Look {
  const result: Look = {};
  for (const entry of WARDROBE) {
    if (look[entry.slot] === entry.id && isUnlocked(entry, streak)) result[entry.slot] = entry.id;
  }
  return result;
}

export const rewardsAt = (streak: number) => WARDROBE.filter((entry) => entry.days === streak);

/** Próximo premio y avance (0–1) desde el anterior. */
export function nextReward(streak: number): { item: WardrobeItem; progress: number } | null {
  const pending = WARDROBE.filter((entry) => entry.days > streak).sort((a, b) => a.days - b.days);
  if (pending.length === 0) return null;
  const previous = Math.max(0, ...WARDROBE.filter((entry) => entry.days <= streak).map((entry) => entry.days));
  return { item: pending[0], progress: (streak - previous) / (pending[0].days - previous) };
}
