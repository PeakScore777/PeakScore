/**
 * Compositor de avatares en el navegador.
 *
 * Dibuja las capas de cada pieza equipada en orden de profundidad (zPos),
 * aplicando las paletas de color sobre los colores originales del sprite.
 * Las hojas se cargan bajo demanda y se guardan en caché (imagen original y
 * cada versión recoloreada), así que cambiar de animación o dirección no
 * vuelve a pedir archivos.
 */
import {
  ANIMATION_TIMING,
  LPC_BASE_URL,
  LPC_FRAME,
  layerMask,
  layerPath,
  missingRequirements,
  placeholderValues,
  resolvePlaceholders,
  supportsAnimation,
  type AvatarAnimation,
  type AvatarConfig,
  type AvatarDirection,
  type CatalogItem,
  type EquippedPiece,
  type LpcCatalog,
  type LpcCredits,
} from "./lpc-catalog";

// ---------------------------------------------------------------------------
// Carga del catálogo
// ---------------------------------------------------------------------------
let catalogPromise: Promise<LpcCatalog> | null = null;
let creditsPromise: Promise<LpcCredits> | null = null;

export function loadCatalog() {
  if (!catalogPromise) {
    catalogPromise = fetch(`${LPC_BASE_URL}/catalog.json?v=2026121501`, { cache: "force-cache" }).then((res) => {
      if (!res.ok) throw new Error("No se pudo cargar el catálogo de avatares.");
      return res.json() as Promise<LpcCatalog>;
    });
    catalogPromise.catch(() => { catalogPromise = null; });
  }
  return catalogPromise;
}

export function loadCredits() {
  if (!creditsPromise) {
    creditsPromise = fetch(`${LPC_BASE_URL}/credits.json`, { cache: "force-cache" }).then((res) => {
      if (!res.ok) throw new Error("No se pudieron cargar los créditos.");
      return res.json() as Promise<LpcCredits>;
    });
    creditsPromise.catch(() => { creditsPromise = null; });
  }
  return creditsPromise;
}

// ---------------------------------------------------------------------------
// Imágenes y recoloreado
// ---------------------------------------------------------------------------
export type Sheet = HTMLImageElement | HTMLCanvasElement;

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
const recolorCache = new Map<string, Promise<Sheet | null>>();

function spriteUrl(relativePath: string) {
  return `${LPC_BASE_URL}/spritesheets/${relativePath.split("/").map(encodeURIComponent).join("/")}`;
}

function loadImage(relativePath: string) {
  let pending = imageCache.get(relativePath);
  if (!pending) {
    pending = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = spriteUrl(relativePath);
    });
    imageCache.set(relativePath, pending);
  }
  return pending;
}

function hexToRgb(hex: string) {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255] as const;
}

/** Devuelve la hoja con los colores sustituidos (o la original si no hay cambios). */
export function loadSheet(relativePath: string, mapping: [string, string][]) {
  const effective = mapping.filter(([from, to]) => from.toLowerCase() !== to.toLowerCase());
  if (effective.length === 0) return loadImage(relativePath);
  const key = `${relativePath}|${effective.map(([a, b]) => a + b).join("")}`;
  let pending = recolorCache.get(key);
  if (!pending) {
    pending = loadImage(relativePath).then((img) => {
      if (!img) return null;
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return img;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const lookup = new Map<number, readonly [number, number, number]>();
      for (const [from, to] of effective) {
        const [r, g, b] = hexToRgb(from);
        lookup.set((r << 16) | (g << 8) | b, hexToRgb(to));
      }
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] === 0) continue;
        const target = lookup.get((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
        if (target) {
          px[i] = target[0];
          px[i + 1] = target[1];
          px[i + 2] = target[2];
        }
      }
      ctx.putImageData(data, 0, 0);
      return canvas;
    });
    recolorCache.set(key, pending);
  }
  return pending;
}

// ---------------------------------------------------------------------------
// Resolución de capas
// ---------------------------------------------------------------------------
export type DrawCall = {
  z: number;
  order: number;
  file: string;
  /** Animación cuya hoja se usa (puede diferir de la pedida si la pieza no la tiene). */
  sheetAnimation: AvatarAnimation;
  oversize: boolean;
  mapping: [string, string][];
};

export function colorMapping(catalog: LpcCatalog, item: CatalogItem, piece: EquippedPiece, config: AvatarConfig) {
  const mapping: [string, string][] = [];
  for (const channel of item.ch ?? []) {
    const paletteId = channel.g === "skin" ? config.skin : channel.g === "eyes" ? config.eyes : piece.colors?.[channel.k];
    const target = paletteId ? catalog.palettes[paletteId]?.c : undefined;
    if (!target) continue;
    channel.s.forEach((from, index) => {
      const to = target[Math.min(index, target.length - 1)];
      if (to) mapping.push([from, to]);
    });
  }
  return mapping;
}

function pickSheetAnimation(mask: number, wanted: AvatarAnimation): AvatarAnimation | null {
  if (supportsAnimation(mask, wanted)) return wanted;
  if (supportsAnimation(mask, "walk")) return "walk";
  if (supportsAnimation(mask, "idle")) return "idle";
  if (supportsAnimation(mask, "run")) return "run";
  return null;
}

/**
 * Animación con la que se dibuja TODO el personaje.
 *
 * Cuerpo, ropa y arma tienen que usar exactamente la misma hoja y el mismo
 * fotograma: si el cuerpo corre con la hoja de correr y la túnica o la lanza
 * usan la de caminar, la ropa se deforma y el arma queda flotando lejos de la
 * mano. Por eso, si alguna pieza equipada no tiene la animación pedida, todo
 * el personaje baja a una que todas tengan:
 * - correr → caminar (al ritmo de correr),
 * - reposo → de pie (primer fotograma de caminar, quieto).
 * Las armas grandes (lanzas, katanas, arcos) solo traen hoja de caminar.
 */
export type ResolvedAnimation = { anim: AvatarAnimation; still: boolean };

export function resolveAnimation(catalog: LpcCatalog, config: AvatarConfig, wanted: AvatarAnimation, only?: string[]): ResolvedAnimation {
  const values = placeholderValues(catalog, config);
  const pieces = only ? only.map((id) => Object.values(config.pieces).find((p) => p.id === id) ?? { id }) : Object.values(config.pieces);
  let all = true;
  let allWalk = true;
  for (const piece of pieces) {
    const item = catalog.items[piece.id];
    if (!item || !item.b.includes(config.bodyType)) continue;
    if (!only && missingRequirements(catalog, config, piece.id).length > 0) continue;
    for (const layer of item.l) {
      const rawPath = layerPath(layer, config.bodyType);
      if (!rawPath || !resolvePlaceholders(item, rawPath, values)) continue;
      // Una capa grande es una sola hoja de caminar, diga lo que diga su máscara.
      const mask = layer.o ? 2 : layerMask(layer, config.bodyType);
      if (mask === 0) continue;
      if (!supportsAnimation(mask, wanted)) all = false;
      if (!supportsAnimation(mask, "walk")) allWalk = false;
    }
  }
  if (all || !allWalk) return { anim: wanted, still: false };
  if (wanted === "run") return { anim: "walk", still: false };
  if (wanted === "idle") return { anim: "walk", still: true };
  return { anim: wanted, still: false };
}

/** Lista de dibujos para una configuración y una animación. */
export function buildDrawCalls(
  catalog: LpcCatalog,
  config: AvatarConfig,
  animation: AvatarAnimation,
  only?: string[],
): DrawCall[] {
  const calls: DrawCall[] = [];
  const values = placeholderValues(catalog, config);
  const pieces = only
    ? only.map((id) => Object.values(config.pieces).find((p) => p.id === id) ?? { id })
    : Object.values(config.pieces);

  pieces.forEach((piece, pieceIndex) => {
    const item = catalog.items[piece.id];
    if (!item || !item.b.includes(config.bodyType)) return;
    if (!only && missingRequirements(catalog, config, piece.id).length > 0) return;
    const mapping = colorMapping(catalog, item, piece, config);
    const variant = (piece.variant ?? item.v?.[0]?.id ?? "").replaceAll(" ", "_");

    item.l.forEach((layer, layerIndex) => {
      const rawPath = layerPath(layer, config.bodyType);
      if (!rawPath) return;
      const base = resolvePlaceholders(item, rawPath, values);
      if (!base) return;
      const mask = layerMask(layer, config.bodyType);
      const sheetAnimation = pickSheetAnimation(mask, animation);
      if (!sheetAnimation) return;

      let file: string;
      if (layer.o) file = `${base}${variant}.png`;
      else if (item.v) file = `${base}${sheetAnimation}/${variant}.png`;
      else file = `${base}${sheetAnimation}.png`;

      calls.push({
        z: layer.z,
        order: pieceIndex * 16 + layerIndex,
        file,
        sheetAnimation: layer.o ? "walk" : sheetAnimation,
        oversize: Boolean(layer.o),
        mapping,
      });
    });
  });

  return calls.sort((a, b) => a.z - b.z || a.order - b.order);
}

export type PreparedLayer = DrawCall & { sheet: Sheet };

/** Carga (o toma de la caché) todas las hojas necesarias. */
export async function prepareLayers(calls: DrawCall[]): Promise<PreparedLayer[]> {
  const sheets = await Promise.all(calls.map((call) => loadSheet(call.file, call.mapping)));
  return calls.flatMap((call, index) => (sheets[index] ? [{ ...call, sheet: sheets[index] as Sheet }] : []));
}

/** Columna de la hoja para un paso del ciclo de la animación pedida. */
function frameColumn(layer: PreparedLayer, animation: AvatarAnimation, step: number, still: boolean) {
  // De pie: todas las capas en el primer fotograma de su hoja (el mismo para todas).
  if (still) return 0;
  if (layer.sheetAnimation === animation) {
    const { cycle } = ANIMATION_TIMING[animation];
    return cycle[step % cycle.length];
  }
  // Pieza sin esta animación: se reutiliza su hoja de caminar.
  if (animation === "idle") return 0;
  const walk = ANIMATION_TIMING.walk.cycle;
  return walk[step % walk.length];
}

/** Dibuja un fotograma de 64×64 en (dx, dy) con escala entera. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  layers: PreparedLayer[],
  animation: AvatarAnimation,
  direction: AvatarDirection,
  step: number,
  dx = 0,
  dy = 0,
  scale = 1,
  still = false,
) {
  ctx.imageSmoothingEnabled = false;
  for (const layer of layers) {
    const column = frameColumn(layer, animation, step, still);
    if (layer.oversize) {
      const size = LPC_FRAME * 2;
      ctx.drawImage(layer.sheet, column * size, direction * size, size, size, dx - 32 * scale, dy - 32 * scale, size * scale, size * scale);
    } else {
      ctx.drawImage(layer.sheet, column * LPC_FRAME, direction * LPC_FRAME, LPC_FRAME, LPC_FRAME, dx, dy, LPC_FRAME * scale, LPC_FRAME * scale);
    }
  }
}

/** Dirección que mejor muestra una pieza en su miniatura. */
export function thumbnailDirection(item: CatalogItem): AvatarDirection {
  if (["wings", "cape", "backpack", "quiver", "tail", "cargo", "wings_dots", "wings_edge", "cape_trim", "backpack_straps"].includes(item.t)) return 0;
  if (item.c === "equipo" && item.g !== "escudos") return 3;
  return 2;
}

/**
 * Miniatura de una pieza sola, recortada a su contenido y centrada.
 * Devuelve false si la pieza no tiene píxeles visibles en ese ángulo.
 */
export async function renderThumbnail(
  canvas: HTMLCanvasElement,
  catalog: LpcCatalog,
  config: AvatarConfig,
  itemId: string,
  colorsOverride?: { variant?: string; colors?: Record<string, string> },
) {
  const item = catalog.items[itemId];
  if (!item) return false;
  const piece: EquippedPiece = { id: itemId, ...(colorsOverride ?? {}) };
  const preview: AvatarConfig = { ...config, pieces: { ...config.pieces, [item.t]: piece } };
  const plan = resolveAnimation(catalog, preview, "idle", [itemId]);
  const calls = buildDrawCalls(catalog, preview, plan.anim, [itemId]);
  const layers = await prepareLayers(calls);
  if (layers.length === 0) return false;

  const work = document.createElement("canvas");
  work.width = 128;
  work.height = 128;
  const wctx = work.getContext("2d", { willReadFrequently: true });
  if (!wctx) return false;
  drawFrame(wctx, layers, plan.anim, thumbnailDirection(item), 0, 32, 32, 1, plan.still);

  const { data } = wctx.getImageData(0, 0, 128, 128);
  let minX = 128, minY = 128, maxX = -1, maxY = -1;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      if (data[(y * 128 + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return false;

  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const scale = Math.max(1, Math.floor(Math.min(canvas.width / w, canvas.height / h)));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(work, minX, minY, w, h, Math.floor((canvas.width - w * scale) / 2), Math.floor((canvas.height - h * scale) / 2), w * scale, h * scale);
  return true;
}
