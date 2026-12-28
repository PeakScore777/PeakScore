import { ART_LAYERS, ART_META, ART_REGIONS, type ArtKey } from "@/lib/ai/omegax-art";

/**
 * Asset catalogue and quality gate (OmegaX Visual Engine 2.0, phase 8).
 *
 * Every illustration the board can show has ONE record here: who made it, where it came from, under which licence (per
 * asset, never per library), what it is made of, which parts are interactive and where they are. The tests refuse an
 * asset that lacks provenance, an unknown licence, a raster that was stretched past its source, or an anchor outside
 * the picture. Nothing is "approved" because it loaded: `review` says who looked at it and how.
 */
export type AssetFormat = "svg-painted" | "svg-procedural" | "raster" | "raster-layered";
export type AssetStatus = "approved" | "fallback" | "fixture";
export type AssetLicense = "CC BY 4.0" | "CC BY 3.0" | "CC0" | "Propia (OmegaX)";
/** The only licences accepted without a conversation: a new one needs a row in docs/OMEGAX-ILLUSTRATION-PROVENANCE.md first. */
export const ACCEPTED_LICENSES: readonly AssetLicense[] = ["CC BY 4.0", "CC BY 3.0", "CC0", "Propia (OmegaX)"];

export type AssetReview = {
  /** How the picture was inspected (screenshots at four sizes) and what was checked automatically. */
  artistic: string;
  /** Scientific / historical correctness: what was checked and by whom. `expert: false` = no teacher or specialist has signed it yet. */
  scientific: { checked: string; expert: boolean } | null;
};

export type RasterVariant = { width: number; height: number; format: "webp" | "png" | "avif"; src: string };
export type RasterLayer = { id: string; /** `data-part` tokens this layer carries. */ parts: string[]; variants: RasterVariant[] };
/** A curated painted picture that replaces the vector markup of an existing art key (same ids, labels, regions and layers). */
export type RasterArt = {
  /** The whole picture in its original size: always viewable on its own. */
  composite: RasterVariant[];
  /** Full-canvas transparent slices (same size as the composite) for pointing, building and animating parts. */
  layers: RasterLayer[];
  /** Pixel size of the source file the variants came from: no variant may be wider. */
  source: { width: number; height: number };
};

export type AssetRecord = {
  id: string;
  subject: "ciencias" | "sociales" | "matematicas" | "lectura" | "ingles";
  topic: string;
  resourceType: "ilustracion-cientifica" | "escena-ilustrada" | "proceso-animado";
  format: AssetFormat;
  status: AssetStatus;
  /** Intrinsic size in the picture's own units (vector: the viewBox; raster: pixels of the source). */
  width: number;
  height: number;
  author: string;
  source: string;
  license: AssetLicense;
  attribution: string | null;
  addedAt: string;
  version: number;
  description: string;
  /** `data-part` ids that can be pointed, dimmed, zoomed or revealed. */
  interactive: string[];
  /** Normalised anchors (0..1 of the picture): they keep pointing at the right structure at any size. */
  anchors: Record<string, [number, number]>;
  animationStates: string[];
  review: AssetReview;
  /** Why this is not final art (fallback / fixture). */
  limitation?: string;
};

type Owner = Pick<AssetRecord, "subject" | "topic" | "resourceType" | "format" | "status" | "author" | "source" | "license" | "addedAt" | "version" | "description" | "review" | "animationStates"> & { limitation?: string };
const SWISS = { author: "Philippe Le Mercier, SIB Instituto Suizo de Bioinformática (SwissBioPics)", license: "CC BY 4.0" as AssetLicense };
const AUTOMATED = "Contención de cada estructura dentro de su contenedor y de cada ancla sobre su estructura (pruebas), más inspección visual en 1918×1032, 1366×768, 820×1180 y móvil el 27/12/2026.";

const OWNERS: Record<ArtKey, Owner> = {
  "animal-cell": { subject: "ciencias", topic: "Célula animal", resourceType: "ilustracion-cientifica", format: "svg-painted", status: "approved", ...SWISS, source: "SwissBioPics, Animal_cells.svg", addedAt: "2026-12-27", version: 1, description: "Célula animal eucariota completa con núcleo, nucléolo, retículos, Golgi, mitocondrias, lisosomas y ribosomas.", animationStates: [], review: { artistic: AUTOMATED, scientific: { checked: "Estructuras y posiciones relativas verificadas contra el original de SwissBioPics y las pruebas de contención.", expert: false } } },
  "plant-cell": { subject: "ciencias", topic: "Célula vegetal", resourceType: "ilustracion-cientifica", format: "svg-painted", status: "approved", ...SWISS, source: "SwissBioPics, Plant_cells.svg", addedAt: "2026-12-27", version: 1, description: "Célula vegetal con pared, vacuola central, cloroplastos, núcleo y orgánulos.", animationStates: [], review: { artistic: AUTOMATED, scientific: { checked: "Igual que la célula animal; la pared y la vacuola solo existen en esta pieza.", expert: false } } },
  neuron: { subject: "ciencias", topic: "La neurona", resourceType: "ilustracion-cientifica", format: "svg-painted", status: "approved", ...SWISS, source: "SwissBioPics, Neuron_cells.svg", addedAt: "2026-12-27", version: 1, description: "Neurona mielínica con dendritas, soma, axón, vaina de mielina, nodos de Ranvier y terminales; flecha del impulso añadida por OmegaX.", animationStates: [], review: { artistic: AUTOMATED, scientific: { checked: "Dirección del impulso soma → terminales comprobada; nodos entre segmentos de mielina.", expert: false } } },
  mitochondria: { subject: "ciencias", topic: "La mitocondria", resourceType: "ilustracion-cientifica", format: "svg-painted", status: "approved", author: "Servier Medical Art (smart.servier.com)", license: "CC BY 3.0", source: "Servier Medical Art, mitochondrium-1.svg (vía Bioicons)", addedAt: "2026-12-27", version: 1, description: "Mitocondria con membranas externa e interna, crestas, matriz, ADN mitocondrial y ribosomas.", animationStates: [], review: { artistic: AUTOMATED, scientific: { checked: "Dos membranas, crestas como pliegues de la interna, ADN y ribosomas en la matriz.", expert: false } } },
  metaphase: { subject: "ciencias", topic: "Mitosis: metafase", resourceType: "proceso-animado", format: "svg-painted", status: "approved", author: "OmegaX (dibujo original, script propio)", license: "Propia (OmegaX)", source: "scripts/art (generador propio)", addedAt: "2026-12-27", version: 1, description: "Célula en metafase: cromosomas alineados en la placa, cinetocoros, huso bipolar y centrosomas con centriolos.", animationStates: ["congresion"], review: { artistic: AUTOMATED, scientific: { checked: "Cromosomas duplicados con dos cromátidas unidas por el centrómero; microtúbulos de cinetocoro de ambos polos.", expert: false } } },
  "bogota-1948": { subject: "sociales", topic: "El Bogotazo (9 de abril de 1948)", resourceType: "escena-ilustrada", format: "svg-procedural", status: "fallback", author: "OmegaX (generador propio, scripts/art/bogota-1948.py)", license: "Propia (OmegaX)", source: "scripts/art/bogota-1948.py", addedAt: "2026-12-28", version: 1, description: "Reconstrucción esquemática: Capitolio, Catedral, tranvía, multitud, humo y cerros de Bogotá.", animationStates: [], limitation: "Está hecha con formas vectoriales: es un RESPALDO, no una ilustración editorial. La escena principal es una imagen pintada (generada en la clase o un PNG curado en RASTER_ART) y esta solo aparece si esa imagen no se puede producir.", review: { artistic: "Inspeccionada en cuatro tamaños: legible, pero esquemática (figuras genéricas). No cumple la dirección de arte de escena histórica.", scientific: { checked: "Fechas 30/03/1948, 09/04/1948, 1948–1958 y 1958 verificadas; sin personas reales representadas.", expert: false } } },
};

/** Normalised anchor of every labelled part: x / width, y / height. */
export function normalizedAnchors(key: ArtKey): Record<string, [number, number]> {
  const meta = ART_META[key];
  const out: Record<string, [number, number]> = {};
  for (const label of meta.labels) out[label.part] = [Math.round((label.anchor[0] / meta.w) * 10_000) / 10_000, Math.round((label.anchor[1] / meta.h) * 10_000) / 10_000];
  return out;
}

export function assetFor(key: ArtKey): AssetRecord {
  const meta = ART_META[key];
  const owner = OWNERS[key];
  return {
    id: key, ...owner, width: meta.w, height: meta.h,
    attribution: meta.credit,
    interactive: Object.keys(ART_REGIONS[key] ?? {}),
    anchors: normalizedAnchors(key),
  };
}
export const ASSET_KEYS = Object.keys(OWNERS) as ArtKey[];
export const ASSETS: AssetRecord[] = ASSET_KEYS.map(assetFor);

/** Everything wrong with a record, in words (empty = it passes the gate). */
export function validateAsset(asset: AssetRecord, raster?: RasterArt): string[] {
  const problems: string[] = [];
  const need = (ok: unknown, message: string) => { if (!ok) problems.push(asset.id + ": " + message); };
  need(asset.id && /^[a-z0-9-]+$/.test(asset.id), "id inválido");
  for (const field of ["topic", "author", "source", "description", "addedAt"] as const) need(String(asset[field] ?? "").trim(), "falta " + field);
  need(ACCEPTED_LICENSES.includes(asset.license), "licencia no aceptada: " + asset.license);
  need(/^\d{4}-\d{2}-\d{2}$/.test(asset.addedAt), "fecha de incorporación inválida");
  need(Number.isInteger(asset.version) && asset.version >= 1, "versión inválida");
  need(asset.width > 0 && asset.height > 0, "sin resolución");
  need(asset.interactive.length > 0, "sin componentes interactivos");
  need(Object.keys(asset.anchors).length > 0, "sin puntos de anclaje");
  need(asset.review.artistic.trim(), "sin revisión artística");
  if (asset.subject === "ciencias" || asset.subject === "sociales") need(asset.review.scientific?.checked, "sin validación científica/histórica");
  if (asset.license.startsWith("CC BY")) need(asset.attribution && /CC BY/.test(asset.attribution) || asset.attribution === null && asset.license === "Propia (OmegaX)", "una licencia CC BY exige atribución visible");
  if (asset.license === "Propia (OmegaX)") need(!asset.attribution || /OmegaX/.test(asset.attribution), "atribución de obra propia incoherente");
  if (asset.status !== "approved") need(asset.limitation, "un activo no aprobado debe decir su limitación");
  for (const [part, [x, y]] of Object.entries(asset.anchors)) need(x >= 0 && x <= 1 && y >= 0 && y <= 1, `ancla «${part}» fuera de la ilustración (${x}, ${y})`);
  const layerParts = new Set(ART_LAYERS[asset.id as ArtKey]?.flatMap((layer) => layer.parts) ?? []);
  for (const part of Object.keys(asset.anchors)) need(layerParts.has(part) || [...layerParts].some((token) => part.startsWith(token)) || layerParts.size === 0, `ancla «${part}» sin capa que la introduzca`);
  if (raster) problems.push(...validateRaster(asset, raster));
  else need(asset.format === "svg-painted" || asset.format === "svg-procedural", "formato raster sin archivos");
  return problems;
}

/** The raster half of the gate: explicit sizes, no upscaling, a lossless-or-universal fallback, layers on the same canvas. */
export function validateRaster(asset: AssetRecord, raster: RasterArt): string[] {
  const problems: string[] = [];
  const need = (ok: unknown, message: string) => { if (!ok) problems.push(asset.id + ": " + message); };
  const aspect = asset.width / asset.height;
  const check = (variants: RasterVariant[], what: string) => {
    need(variants.length > 0, what + " sin variantes");
    need(variants.some((variant) => variant.format === "webp" || variant.format === "avif"), what + " sin variante moderna (WebP/AVIF)");
    need(variants.some((variant) => variant.format === "png"), what + " sin respaldo PNG");
    for (const variant of variants) {
      need(variant.width > 0 && variant.height > 0, what + " variante sin dimensiones explícitas");
      need(Math.abs(variant.width / variant.height - aspect) / aspect < 0.01, what + ` variante ${variant.width}×${variant.height} no conserva la proporción`);
      need(variant.width <= raster.source.width, what + ` variante ${variant.width}px más ancha que su original (${raster.source.width}px): estirada`);
      need(/^\/omegax-art\//.test(variant.src), what + " ruta fuera de /omegax-art/");
    }
  };
  check(raster.composite, "composite");
  for (const layer of raster.layers) { check(layer.variants, "capa " + layer.id); need(layer.parts.length > 0, "capa " + layer.id + " sin partes"); }
  need(raster.source.width >= 1600, "original demasiado pequeño para un tablero de 1918 px (mínimo 1600 px de ancho)");
  return problems;
}

/** The smallest variant that is at least `needPx` wide (device pixels), else the largest; modern format first. */
export function pickVariant(variants: readonly RasterVariant[], needPx: number): RasterVariant {
  const rank = (variant: RasterVariant) => (variant.format === "png" ? 1 : 0);
  const sorted = [...variants].sort((a, b) => rank(a) - rank(b) || a.width - b.width);
  const modern = sorted.filter((variant) => variant.format !== "png");
  const pool = modern.length ? modern : sorted;
  return pool.find((variant) => variant.width >= needPx) ?? pool[pool.length - 1];
}
