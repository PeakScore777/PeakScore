/**
 * Sprites del juego: los mismos personajes LPC del editor, pero con todas las
 * animaciones de combate (espadazo, estocada, hechizo, disparo, daño, salto…).
 *
 * El catálogo guarda en bits aparte qué capas tienen cada animación de combate
 * y, para las armas, sus capas de ataque de 128 o 192 px. Si una pieza no tiene
 * la animación pedida, se dibuja quieta (primer fotograma de caminar) para que
 * nunca desaparezca a mitad de un ataque.
 */
import {
  LPC_FRAME,
  layerMask,
  layerPath,
  missingRequirements,
  placeholderValues,
  resolvePlaceholders,
  type AvatarConfig,
  type AvatarDirection,
  type BodyType,
  type CatalogItem,
  type LpcCatalog,
} from "@/lib/avatar/lpc-catalog";
import { colorMapping, loadSheet, type Sheet } from "@/lib/avatar/lpc-renderer";

export type GameAnim =
  | "idle"
  | "walk"
  | "run"
  | "slash"
  | "thrust"
  | "spellcast"
  | "shoot"
  | "hurt"
  | "jump"
  | "backslash"
  | "halfslash"
  | "combat_idle"
  | "emote";

/** Bits del catálogo: los tres primeros son los del editor. */
const BITS: Record<GameAnim, number> = {
  idle: 1,
  walk: 2,
  run: 4,
  slash: 8,
  thrust: 16,
  spellcast: 32,
  shoot: 64,
  hurt: 128,
  jump: 256,
  backslash: 512,
  halfslash: 1024,
  combat_idle: 2048,
  emote: 4096,
};

export type AnimSpec = {
  /** Columnas de la hoja, en orden. */
  frames: number[];
  /** Milisegundos por fotograma. */
  ms: number;
  loop: boolean;
  /** Filas de la hoja: 4 direcciones, o 1 (la de daño solo mira al frente). */
  rows: 1 | 4;
};

export const ANIM: Record<GameAnim, AnimSpec> = {
  idle: { frames: [0, 0, 1], ms: 420, loop: true, rows: 4 },
  walk: { frames: [1, 2, 3, 4, 5, 6, 7, 8], ms: 100, loop: true, rows: 4 },
  run: { frames: [0, 1, 2, 3, 4, 5, 6, 7], ms: 70, loop: true, rows: 4 },
  slash: { frames: [0, 1, 2, 3, 4, 5], ms: 70, loop: false, rows: 4 },
  thrust: { frames: [0, 1, 2, 3, 4, 5, 6, 7], ms: 60, loop: false, rows: 4 },
  spellcast: { frames: [0, 1, 2, 3, 4, 5, 6], ms: 75, loop: false, rows: 4 },
  shoot: { frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], ms: 45, loop: false, rows: 4 },
  hurt: { frames: [0, 1, 2, 3, 4, 5], ms: 95, loop: false, rows: 1 },
  jump: { frames: [0, 1, 2, 3, 4], ms: 95, loop: false, rows: 4 },
  backslash: { frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], ms: 40, loop: false, rows: 4 },
  halfslash: { frames: [0, 1, 2, 3, 4, 5], ms: 70, loop: false, rows: 4 },
  combat_idle: { frames: [0, 1], ms: 380, loop: true, rows: 4 },
  emote: { frames: [0, 1, 2, 2, 2], ms: 160, loop: false, rows: 4 },
};

/** Columna del fotograma de "impacto" de cada ataque (cuando el golpe toca). */
export const IMPACT_FRAME: Partial<Record<GameAnim, number>> = {
  slash: 3,
  thrust: 4,
  spellcast: 5,
  shoot: 9,
  backslash: 6,
  halfslash: 3,
};

export type AttackAnim = "slash" | "thrust" | "spellcast" | "shoot" | "halfslash" | "backslash";

type Layer = {
  sheet: Sheet;
  z: number;
  order: number;
  /** Tamaño del fotograma en la hoja: 64, 128 o 192. */
  size: number;
  /** Animación de la hoja (si no es la pedida, se dibuja quieta). */
  sheetAnim: GameAnim;
  own: boolean;
};

export type ActorSprites = {
  config: AvatarConfig;
  layers: Partial<Record<GameAnim, Layer[]>>;
};

const isOversizeWalk = (layer: CatalogItem["l"][number]) => layer.o === 1;

function hasBit(mask: number, anim: GameAnim) {
  return (mask & BITS[anim]) !== 0;
}

function pathOf(p: string | Partial<Record<BodyType, string>>, bodyType: BodyType) {
  return typeof p === "string" ? p : p[bodyType] ?? null;
}

/** Arma equipada (la pieza en la ranura "weapon", si hay). */
function weaponOf(catalog: LpcCatalog, config: AvatarConfig) {
  const piece = config.pieces.weapon;
  const item = piece ? catalog.items[piece.id] : undefined;
  return piece && item ? { piece, item } : null;
}

/**
 * El ataque que mejor le queda al personaje según su arma: espadas con su
 * espadazo, lanzas y bastones con estocada, magia con hechizo, arcos con
 * disparo. Sin arma, ataca con un hechizo de saber.
 */
export function attackAnimFor(catalog: LpcCatalog, config: AvatarConfig): AttackAnim {
  const weapon = weaponOf(catalog, config);
  if (!weapon) return "spellcast";
  const { item } = weapon;
  const bt = config.bodyType;
  const attackLayers = (item.x ?? []).filter((layer) => pathOf(layer.p, bt));
  if (attackLayers.some((layer) => layer.an === "slash")) return "slash";
  if (attackLayers.some((layer) => layer.an === "thrust")) return "thrust";
  const masks = item.l.filter((layer) => layerPath(layer, bt)).map((layer) => layerMask(layer, bt));
  // Basta con que el arma dibuje esa animación: arco dispara, bastón lanza hechizo.
  const has = (anim: GameAnim) => masks.some((mask) => hasBit(mask, anim));
  if (has("shoot")) return "shoot";
  if (has("spellcast")) return "spellcast";
  if (has("thrust")) return "thrust";
  if (has("slash")) return "slash";
  return "spellcast";
}

/** Animaciones de estar de pie o desplazarse (no ataques ni reacciones). */
const LOCOMOTION = new Set<GameAnim>(["idle", "walk", "run", "combat_idle"]);

/**
 * Para estar de pie o moverse, cuerpo, ropa y arma deben usar la MISMA hoja y
 * el mismo fotograma; si no, la ropa se deforma y el arma flota lejos de la
 * mano (las armas grandes solo traen hoja de caminar; muchas prendas no
 * tienen correr ni reposo). Si alguna pieza no tiene la animación pedida,
 * todo el personaje baja junto: correr → caminar; reposo → de pie (caminar,
 * fotograma 0, quieto).
 */
function locomotionPlan(catalog: LpcCatalog, config: AvatarConfig, anim: GameAnim): { sheet: GameAnim; still: boolean } | null {
  if (!LOCOMOTION.has(anim)) return null;
  const values = placeholderValues(catalog, config);
  const bt = config.bodyType;
  let all = true;
  let allWalk = true;
  let allIdle = true;
  for (const piece of Object.values(config.pieces)) {
    const item = catalog.items[piece.id];
    if (!item || !item.b.includes(bt)) continue;
    if (missingRequirements(catalog, config, piece.id).length > 0) continue;
    for (const layer of item.l) {
      const rawPath = layerPath(layer, bt);
      if (!rawPath || !resolvePlaceholders(item, rawPath, values)) continue;
      const mask = isOversizeWalk(layer) ? BITS.walk : layerMask(layer, bt);
      if (mask === 0) continue;
      if (!hasBit(mask, anim)) all = false;
      if (!hasBit(mask, "walk")) allWalk = false;
      if (!hasBit(mask, "idle")) allIdle = false;
    }
  }
  if (all) return null;
  // Guardia de combate sin hoja propia en alguna prenda: el reposo normal (respira).
  if (anim === "combat_idle" && allIdle) return { sheet: "idle", still: false };
  if (!allWalk) return null;
  return anim === "walk" || anim === "run" ? { sheet: "walk", still: false } : { sheet: "walk", still: true };
}

async function layersFor(catalog: LpcCatalog, config: AvatarConfig, anim: GameAnim): Promise<Layer[]> {
  const values = placeholderValues(catalog, config);
  const bt = config.bodyType;
  const jobs: Promise<Layer | null>[] = [];
  const plan = locomotionPlan(catalog, config, anim);
  if (plan) {
    // Todo el personaje con la hoja de caminar: moviéndose (correr) o quieto (de pie).
    Object.values(config.pieces).forEach((piece, pieceIndex) => {
      const item = catalog.items[piece.id];
      if (!item || !item.b.includes(bt)) return;
      if (missingRequirements(catalog, config, piece.id).length > 0) return;
      const mapping = colorMapping(catalog, item, piece, config);
      const variant = (piece.variant ?? item.v?.[0]?.id ?? "").replaceAll(" ", "_");
      item.l.forEach((layer, layerIndex) => {
        const rawPath = layerPath(layer, bt);
        if (!rawPath) return;
        const base = resolvePlaceholders(item, rawPath, values);
        if (!base) return;
        const oversize = isOversizeWalk(layer);
        if (oversize && plan.sheet !== "walk") return;
        if (!oversize && !hasBit(layerMask(layer, bt), plan.sheet)) return;
        const file = oversize ? `${base}${variant}.png` : item.v ? `${base}${plan.sheet}/${variant}.png` : `${base}${plan.sheet}.png`;
        const size = oversize ? LPC_FRAME * 2 : LPC_FRAME;
        jobs.push(loadSheet(file, mapping).then((sheet) => (sheet ? { sheet, z: layer.z, order: pieceIndex * 32 + layerIndex, size, sheetAnim: plan.sheet, own: !plan.still } : null)));
      });
    });
    const list = (await Promise.all(jobs)).filter((layer): layer is Layer => layer !== null);
    return list.sort((a, b) => a.z - b.z || a.order - b.order);
  }

  Object.values(config.pieces).forEach((piece, pieceIndex) => {
    const item = catalog.items[piece.id];
    if (!item || !item.b.includes(bt)) return;
    if (missingRequirements(catalog, config, piece.id).length > 0) return;
    const mapping = colorMapping(catalog, item, piece, config);
    const variant = (piece.variant ?? item.v?.[0]?.id ?? "").replaceAll(" ", "_");
    const attackLayers = (item.x ?? []).filter((layer) => layer.an === anim && pathOf(layer.p, bt));

    // Capas de ataque propias del arma (fotogramas grandes).
    attackLayers.forEach((layer, index) => {
      const base = pathOf(layer.p, bt);
      if (!base) return;
      const file = `${base}${variant}.png`;
      jobs.push(loadSheet(file, mapping).then((sheet) => (sheet ? { sheet, z: layer.z, order: pieceIndex * 32 + 16 + index, size: layer.f, sheetAnim: anim, own: true } : null)));
    });

    item.l.forEach((layer, layerIndex) => {
      const rawPath = layerPath(layer, bt);
      if (!rawPath) return;
      const base = resolvePlaceholders(item, rawPath, values);
      if (!base) return;
      // Si el arma trae su capa de ataque, su capa normal sobra durante el ataque.
      if (attackLayers.length > 0) return;
      const mask = layerMask(layer, bt);
      const order = pieceIndex * 32 + layerIndex;

      if (isOversizeWalk(layer)) {
        const file = `${base}${variant}.png`;
        // Es una sola hoja de caminar: solo "camina" de verdad cuando se pide caminar.
        const sheetAnim: GameAnim = "walk";
        // Tirado en el suelo, una pieza de pie quedaría flotando: mejor no dibujarla.
        if (anim === "hurt") return;
        jobs.push(loadSheet(file, mapping).then((sheet) => (sheet ? { sheet, z: layer.z, order, size: LPC_FRAME * 2, sheetAnim, own: anim === "walk" } : null)));
        return;
      }

      // La animación pedida si la tiene; si no, quieta en la pose de caminar o de reposo.
      const sheetAnim: GameAnim | null = hasBit(mask, anim) ? anim : hasBit(mask, "walk") ? "walk" : hasBit(mask, "idle") ? "idle" : null;
      if (!sheetAnim) return;
      // Ojos, sombreros o accesorios sin pose de caída flotarían en el aire.
      if (anim === "hurt" && sheetAnim !== anim) return;
      const file = item.v ? `${base}${sheetAnim}/${variant}.png` : `${base}${sheetAnim}.png`;
      jobs.push(loadSheet(file, mapping).then((sheet) => (sheet ? { sheet, z: layer.z, order, size: LPC_FRAME, sheetAnim, own: sheetAnim === anim } : null)));
    });
  });

  const layers = (await Promise.all(jobs)).filter((layer): layer is Layer => layer !== null);
  return layers.sort((a, b) => a.z - b.z || a.order - b.order);
}

/** Carga (con caché del renderizador) las hojas de las animaciones pedidas. */
export async function prepareActor(catalog: LpcCatalog, config: AvatarConfig, anims: GameAnim[]): Promise<ActorSprites> {
  const unique = [...new Set(anims)];
  const lists = await Promise.all(unique.map((anim) => layersFor(catalog, config, anim)));
  const layers: ActorSprites["layers"] = {};
  unique.forEach((anim, index) => { layers[anim] = lists[index]; });
  return { config, layers };
}

/** Número de pasos de una animación de una sola vez. */
export function animLength(anim: GameAnim) {
  return ANIM[anim].frames.length;
}

/**
 * Dibuja un fotograma. (x, y) es la esquina superior izquierda del cuadro de
 * 64 px ya escalado. Las capas de 128/192 px se centran sobre ese cuadro.
 */
export function drawActor(
  ctx: CanvasRenderingContext2D,
  sprites: ActorSprites,
  anim: GameAnim,
  step: number,
  direction: AvatarDirection,
  x: number,
  y: number,
  scale: number,
) {
  const layers = sprites.layers[anim] ?? sprites.layers.idle ?? sprites.layers.walk;
  if (!layers) return;
  const spec = ANIM[anim];
  const index = spec.loop ? ((step % spec.frames.length) + spec.frames.length) % spec.frames.length : Math.min(Math.max(step, 0), spec.frames.length - 1);
  ctx.imageSmoothingEnabled = false;
  for (const layer of layers) {
    let column: number;
    let row: number;
    if (layer.own) {
      column = ANIM[layer.sheetAnim].frames[index];
      row = ANIM[layer.sheetAnim].rows === 1 ? 0 : direction;
    } else {
      // Pieza sin esta animación: quieta, mirando a donde mira el resto del cuerpo.
      column = layer.sheetAnim === "walk" ? 0 : 0;
      row = spec.rows === 1 ? 2 : direction;
    }
    const size = layer.size;
    const offset = ((size - LPC_FRAME) / 2) * scale;
    ctx.drawImage(layer.sheet, column * size, row * size, size, size, Math.round(x - offset), Math.round(y - offset), size * scale, size * scale);
  }
}
