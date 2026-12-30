/**
 * The drawings of the class and how they are built, for the code that lays out, points, labels and stores them. The drawings
 * themselves are made in lib/ai/drawing (original, from geometry); nothing here is a picture taken from somewhere else.
 */
import { LIBRARY_KEYS, SCENE_NAMES, isSceneName, liveLayers, liveMeta, liveRegion, type LiveKey, type LiveMeta, type LiveRequest } from "./drawing/library";
import type { DrawScene } from "./drawing/scene";

export type ArtKey = LiveKey;
export type ArtLabel = LiveMeta["labels"][number];
export type ArtMeta = LiveMeta;
export type ArtBox = [number, number, number, number];
export type ArtLayer = DrawScene["layers"][number];
/** What a request with no details of its own means for each drawing. */
const PLAIN: Record<Exclude<ArtKey, "drawing">, LiveRequest> = { "animal-cell": { kind: "cell" }, "plant-cell": { kind: "cell", variant: "vegetal" }, mitochondria: { kind: "mitochondria" }, neuron: { kind: "neuron" }, mitosis: { kind: "mitosis", stage: "metafase" }, circuit: { kind: "circuit" }, "bogota-1948": { kind: "history" }, "trench-1916": { kind: "trench" },
  heart: { kind: "scene", items: ["corazon"] }, "sarajevo-1914": { kind: "scene", items: ["sarajevo"] }, "dominoes-1914": { kind: "scene", items: ["domino"] }, "trench-section": { kind: "scene", items: ["corte"] }, "gaitan-1948": { kind: "scene", items: ["gaitan"] }, "septima-1948": { kind: "scene", items: ["septima"] }, "bogota-after-1948": { kind: "scene", items: ["ruinas"] }, "armistice-1918": { kind: "scene", items: ["posguerra"] } };
export const ART_KEYS = LIBRARY_KEYS;
export const ART_META = Object.fromEntries(LIBRARY_KEYS.map((key) => [key, liveMeta(key, PLAIN[key])])) as Record<Exclude<ArtKey, "drawing">, ArtMeta>;
/**
 * Build order of every drawing: each layer is a group of structures that enters together, stroke by stroke. A layer is a valid
 * composition on its own (nothing is drawn outside its container and nothing already on the board moves).
 */
export const ART_LAYERS = Object.fromEntries(LIBRARY_KEYS.map((key) => [key, liveLayers(key, PLAIN[key])])) as Record<Exclude<ArtKey, "drawing">, ArtLayer[]>;

/** The drawing that answers a science request, when there is one. */
export function artKeyFor(request: { kind: string; stage?: string; variant?: string; items?: readonly string[] }): ArtKey | undefined {
  switch (request.kind) {
    case "history": return "bogota-1948";
    case "scene": { const name = request.items?.[0]; return isSceneName(name) ? SCENE_NAMES[name] : undefined; }
    case "trench": return "trench-1916";
    case "cell": return request.variant === "vegetal" ? "plant-cell" : "animal-cell";
    case "neuron": case "mitochondria": case "mitosis": case "circuit": case "drawing": return request.kind;
    default: return undefined;
  }
}
/** Size, title and labels of the drawing for this exact request (a mitosis stage has its own labels, in their own places). */
export const artMetaFor = (key: ArtKey, request?: LiveRequest): ArtMeta => (request || key === "drawing" ? liveMeta(key, request ?? { kind: key }) : ART_META[key]);
export const artLayersFor = (key: ArtKey, request?: LiveRequest): ArtLayer[] => (request || key === "drawing" ? liveLayers(key, request ?? { kind: key }) : ART_LAYERS[key]);
/** Index of the layer a structure enters with (the last one when no layer names it). Tokens of a multi-part node: the earliest. */
export function artLayerOf(key: ArtKey, part: string, request?: LiveRequest): number {
  const layers = artLayersFor(key, request);
  let best = layers.length - 1;
  for (const token of part.split(/\s+/).filter(Boolean)) { const at = layers.findIndex((layer) => layer.parts.includes(token)); if (at >= 0 && at < best) best = at; }
  return best;
}
/** How the picture teaches: "complete" (whole piece, labels and pointing by step), "build" (layers enter one by one), "layers" (whole piece, the next layers ghosted). */
export type ArtReveal = "build" | "layers";
/** Box of a structure, computed from its own geometry. */
export const artRegion = (key: Exclude<ArtKey, "drawing">, part: string): ArtBox | null => liveRegion(key, PLAIN[key], part);
