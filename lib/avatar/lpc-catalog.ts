/**
 * Tipos y reglas del catálogo de avatares (recursos del Universal LPC
 * Spritesheet Character Generator). El catálogo se genera con
 * `node scripts/avatar/build-lpc-catalog.mjs` y vive en
 * `public/avatar-assets/lpc/catalog.json`.
 *
 * Este módulo no depende del navegador: lo usan tanto el editor como la API
 * que valida las configuraciones guardadas.
 */

export const LPC_BASE_URL = "/avatar-assets/lpc";
export const LPC_FRAME = 64;

export type BodyType = "male" | "female" | "muscular" | "teen" | "child" | "pregnant";
export type AvatarAnimation = "idle" | "walk" | "run";
/** 0 = espalda, 1 = izquierda, 2 = frente, 3 = derecha (filas LPC). */
export type AvatarDirection = 0 | 1 | 2 | 3;

export const BODY_TYPE_LABELS: Record<BodyType, string> = {
  male: "Masculina",
  female: "Femenina",
  muscular: "Atlética",
  teen: "Juvenil",
  child: "Infantil",
  pregnant: "Gestante",
};

export const ANIMATION_LABELS: Record<AvatarAnimation, string> = {
  idle: "Reposo",
  walk: "Caminar",
  run: "Correr",
};

/** Ciclos de fotogramas y duración por fotograma (ms), según el generador LPC. */
export const ANIMATION_TIMING: Record<AvatarAnimation, { cycle: number[]; ms: number }> = {
  idle: { cycle: [0, 0, 1], ms: 420 },
  walk: { cycle: [1, 2, 3, 4, 5, 6, 7, 8], ms: 105 },
  run: { cycle: [0, 1, 2, 3, 4, 5, 6, 7], ms: 85 },
};

const ANIM_BITS: Record<AvatarAnimation, number> = { idle: 1, walk: 2, run: 4 };

export type CatalogLayer = {
  /** Profundidad: las capas se dibujan de menor a mayor. */
  z: number;
  /** Ruta base por complexión (o una sola ruta si es igual para todas). */
  p: string | Partial<Record<BodyType, string>>;
  /** Animaciones disponibles por complexión (bits: 1 reposo, 2 caminar, 4 correr). */
  a: number | Partial<Record<BodyType, number>>;
  /** Hoja de caminar sobredimensionada (fotogramas de 128 px). */
  o?: 1;
};

export type CatalogChannel = {
  k: string;
  l: string;
  m: string;
  /** Canal global: sigue el tono de piel o el color de ojos. */
  g?: "skin" | "eyes";
  /** Colores pintados en el PNG. */
  s: string[];
  /** Índice en `paletteSets`. */
  o: number;
};

export type CatalogItem = {
  n: string;
  t: string;
  c: string;
  g: string;
  b: BodyType[];
  l: CatalogLayer[];
  v?: { id: string; n: string }[];
  ch?: CatalogChannel[];
  tg?: string[];
  rq?: string[];
  rp?: Record<string, Record<string, string>>;
  on?: string;
  /** Complemento: ranura que debe estar ocupada (p. ej. un ribete necesita "shield"). */
  nd?: string;
  /** Capas de ataque de armas (fotogramas de 128 o 192 px). Solo las usa el juego. */
  x?: { z: number; p: string | Partial<Record<BodyType, string>>; an: string; f: number }[];
};

export type LpcCatalog = {
  v: number;
  frame: number;
  bodyTypes: BodyType[];
  palettes: Record<string, { n: string; c: string[] }>;
  paletteSets: string[][];
  categories: { id: string; label: string; groups: { id: string; label: string; items: string[] }[] }[];
  items: Record<string, CatalogItem>;
};

export type CreditEntry = { f: string; a: string[]; l: string[]; u: string[]; n?: string };
export type LpcCredits = Record<string, CreditEntry[]>;

/** Pieza equipada. `colors` asigna una paleta a cada canal propio. */
export type EquippedPiece = {
  id: string;
  variant?: string;
  colors?: Record<string, string>;
};

export type AvatarConfig = {
  v: 1;
  bodyType: BodyType;
  skin: string;
  eyes: string;
  animation: AvatarAnimation;
  /** Una pieza por ranura (type_name del catálogo). */
  pieces: Record<string, EquippedPiece>;
};

/** Kit inicial gratuito (ropa gastada). Debe coincidir con STARTER_AVATAR de la tienda. */
export const DEFAULT_AVATAR: AvatarConfig = {
  v: 1,
  bodyType: "male",
  skin: "body.ulpc.light",
  eyes: "eye.ulpc.brown",
  animation: "idle",
  pieces: {
    shadow: { id: "shadow" },
    body: { id: "body" },
    head: { id: "heads_human_male" },
    expression: { id: "face_neutral" },
    hair: { id: "hair_unkempt", colors: { color_1: "hair.ulpc.dark_brown" } },
    clothes: { id: "torso_clothes_shortsleeve", colors: { color_1: "cloth.ulpc.walnut" } },
    legs: { id: "legs_shorts", colors: { color_1: "cloth.ulpc.leather" } },
    belt: { id: "belt_loose", variant: "brown" },
  },
};

/** Ranuras que siempre deben existir para que el personaje no quede incompleto. */
export const REQUIRED_SLOTS = ["body", "head"] as const;

/** Ranuras que visten el torso y las piernas: el avatar siempre lleva ropa. */
export const TORSO_SLOTS = ["clothes", "armour", "dress", "jacket", "chainmail"] as const;
export const LEG_SLOTS = ["legs", "dress"] as const;

/** Cuerpos que no son de piel (esqueleto, zombi): no necesitan ropa para no verse desnudos. */
const BARE_BODIES = new Set(["body_skeleton", "body_zombie"]);

/** ¿Lleva algo en el torso y en las piernas? */
export function isDressed(config: AvatarConfig) {
  if (BARE_BODIES.has(config.pieces.body?.id ?? "")) return true;
  const has = (slots: readonly string[]) => slots.some((slot) => Boolean(config.pieces[slot]));
  return has(TORSO_SLOTS) && has(LEG_SLOTS);
}

/** Se puede quitar esta ranura sin dejar al avatar desnudo ni sin cuerpo/cabeza. */
export function canRemoveSlot(config: AvatarConfig, slot: string) {
  if ((REQUIRED_SLOTS as readonly string[]).includes(slot)) return false;
  const pieces = { ...config.pieces };
  delete pieces[slot];
  return isDressed({ ...config, pieces });
}

export function layerPath(layer: CatalogLayer, bodyType: BodyType): string | null {
  if (typeof layer.p === "string") return layer.p;
  return layer.p[bodyType] ?? null;
}

export function layerMask(layer: CatalogLayer, bodyType: BodyType): number {
  if (typeof layer.a === "number") return layer.a;
  return layer.a[bodyType] ?? 0;
}

export function supportsAnimation(mask: number, animation: AvatarAnimation) {
  return (mask & ANIM_BITS[animation]) !== 0;
}

/** Etiquetas que aportan las piezas equipadas (p. ej. "human" para expresiones). */
export function equippedTags(catalog: LpcCatalog, config: AvatarConfig) {
  const tags = new Set<string>();
  for (const piece of Object.values(config.pieces)) {
    for (const tag of catalog.items[piece.id]?.tg ?? []) tags.add(tag);
  }
  return tags;
}

/**
 * Lo que le falta a una pieza para poder ponerse: etiquetas (p. ej. "human") o,
 * en los complementos, la pieza base ("slot:shield").
 */
export function missingRequirements(catalog: LpcCatalog, config: AvatarConfig, itemId: string) {
  const item = catalog.items[itemId];
  if (!item) return [];
  const missing: string[] = [];
  if (item.nd && !config.pieces[item.nd]) missing.push(`slot:${item.nd}`);
  if (item.rq) {
    const tags = equippedTags(catalog, config);
    for (const tag of item.rq) if (!tags.has(tag)) missing.push(tag);
  }
  return missing;
}

/** Nombre de la pieza base que necesita un complemento. */
export const BASE_SLOT_LABELS: Record<string, string> = {
  wings: "unas alas", shoes: "un calzado", hair: "un peinado", ears: "unas orejas", expression: "una expresión",
  facial_left: "el monóculo izquierdo", facial_right: "el monóculo derecho", bandana: "una bandana", hairtie: "un lazo",
  headcover: "una diadema", hat: "un sombrero o casco", legs: "un pantalón o falda", sash: "un fajín", belt: "un cinturón",
  backpack: "una mochila", cape: "una capa", dress: "un vestido", dress_sleeves: "unas mangas de kimono",
  jacket: "un abrigo", clothes: "una camisa", shield: "un escudo", weapon: "un báculo",
};

const TAG_LABELS: Record<string, string> = {
  human: "una cabeza humana",
  heater: "un escudo heráldico",
  monocle_left: "el monóculo izquierdo",
  monocle_right: "el monóculo derecho",
  santa_hat: "el gorro navideño",
  basket: "un canasto",
};

/** "Va sobre un escudo": para piezas que se colocan encima de otra (ribetes, mangas, bolsillos…). */
export function addonLabel(item: CatalogItem) {
  return item.nd ? `Va sobre ${BASE_SLOT_LABELS[item.nd] ?? "otra pieza"}` : null;
}

export function requirementLabel(requirement: string) {
  if (requirement.startsWith("slot:")) return BASE_SLOT_LABELS[requirement.slice(5)] ?? "otra pieza";
  return TAG_LABELS[requirement] ?? requirement;
}

/** Nombre original de las piezas a las que otras hacen referencia (p. ej. la cabeza). */
export function placeholderValues(catalog: LpcCatalog, config: AvatarConfig) {
  const values: Record<string, string> = {};
  for (const piece of Object.values(config.pieces)) {
    const item = catalog.items[piece.id];
    if (item?.on) values[item.t] = item.on;
  }
  return values;
}

/** Sustituye `${head}` y similares; devuelve null si la combinación no existe. */
export function resolvePlaceholders(item: CatalogItem, path: string, values: Record<string, string>) {
  if (!path.includes("${")) return path;
  let resolved = path;
  for (const [typeName, table] of Object.entries(item.rp ?? {})) {
    const token = "${" + typeName + "}";
    if (!resolved.includes(token)) continue;
    const replacement = table[values[typeName] ?? ""];
    if (!replacement) return null;
    resolved = resolved.split(token).join(replacement);
  }
  return resolved.includes("${") ? null : resolved;
}

/** Comprueba y normaliza una configuración (también se usa en el servidor). */
export function sanitizeAvatarConfig(catalog: LpcCatalog, input: unknown): AvatarConfig | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Partial<AvatarConfig>;
  const bodyType = catalog.bodyTypes.includes(raw.bodyType as BodyType) ? (raw.bodyType as BodyType) : null;
  if (!bodyType) return null;
  const animation = (["idle", "walk", "run"] as const).includes(raw.animation as AvatarAnimation)
    ? (raw.animation as AvatarAnimation)
    : "idle";
  const skinOptions = catalog.paletteSets[catalog.items.body?.ch?.[0]?.o ?? -1] ?? [];
  const eyeOptions = catalog.paletteSets[catalog.items.heads_human_male?.ch?.find((c) => c.g === "eyes")?.o ?? -1] ?? [];
  const skin = typeof raw.skin === "string" && skinOptions.includes(raw.skin) ? raw.skin : DEFAULT_AVATAR.skin;
  const eyes = typeof raw.eyes === "string" && eyeOptions.includes(raw.eyes) ? raw.eyes : DEFAULT_AVATAR.eyes;

  const pieces: Record<string, EquippedPiece> = {};
  const rawPieces = raw.pieces && typeof raw.pieces === "object" ? raw.pieces : {};
  const entries = Object.entries(rawPieces);
  if (entries.length > 40) return null;

  for (const [slot, value] of entries) {
    if (!value || typeof value !== "object") continue;
    const piece = value as EquippedPiece;
    const item = typeof piece.id === "string" ? catalog.items[piece.id] : undefined;
    if (!item || item.t !== slot || !item.b.includes(bodyType)) continue;

    const clean: EquippedPiece = { id: piece.id };
    if (item.v) {
      const variant = item.v.find((v) => v.id === piece.variant)?.id ?? item.v[0].id;
      clean.variant = variant;
    }
    if (item.ch && piece.colors && typeof piece.colors === "object") {
      const colors: Record<string, string> = {};
      for (const channel of item.ch) {
        if (channel.g) continue;
        const chosen = (piece.colors as Record<string, unknown>)[channel.k];
        if (typeof chosen === "string" && catalog.paletteSets[channel.o]?.includes(chosen)) colors[channel.k] = chosen;
      }
      if (Object.keys(colors).length > 0) clean.colors = colors;
    }
    pieces[slot] = clean;
  }

  // Cuerpo y cabeza siempre presentes y compatibles con la complexión (p. ej. la infantil).
  for (const slot of REQUIRED_SLOTS) {
    if (pieces[slot]) continue;
    const preferred = DEFAULT_AVATAR.pieces[slot];
    const fallback = catalog.items[preferred.id]?.b.includes(bodyType)
      ? preferred.id
      : Object.keys(catalog.items).find((id) => catalog.items[id].t === slot && catalog.items[id].b.includes(bodyType) && !catalog.items[id].rq);
    if (fallback) pieces[slot] = { id: fallback };
  }

  return { v: 1, bodyType, skin, eyes, animation, pieces };
}
