import { ANIMAL_LABELS, ANIMAL_LAYERS, MITO_LAYERS, PLANT_LABELS, PLANT_LAYERS, animalCell, mitochondrion, plantCell } from "./scenes/cell";
import { BOGOTA_LABELS, BOGOTA_LAYERS, bogota1948 } from "./scenes/bogota";
import { CIRCUIT_LAYERS, circuitAt, circuitLabels } from "./scenes/circuit";
import { MITOSIS_LAYERS, STAGE_AT, mitosisAt, mitosisLabels, type Stage } from "./scenes/mitosis";
import { HEART_LABELS, HEART_LAYERS, heart } from "./scenes/heart";
import { NEURON_LABELS, NEURON_LAYERS, neuron } from "./scenes/neuron";
import { AFTER_LABELS, AFTER_LAYERS, GAITAN_LABELS, GAITAN_LAYERS, SEPTIMA_LABELS, SEPTIMA_LAYERS, bogotaAfter1948, gaitan1948, septima1948 } from "./scenes/bogotazo";
import { DOMINO_LAYERS, SARAJEVO_LABELS, SARAJEVO_LAYERS, SECTION_LABELS, SECTION_LAYERS, dominoLabels, dominoTime, dominoes, sarajevo1914, trenchSection } from "./scenes/wwi";
import { TRENCH_LABELS, TRENCH_LAYERS, trench1916 } from "./scenes/trench";
import { composeDrawing, type DrawOp, type FreeLabel } from "./free";
import { framedScene, isFramed, isPainted, paintedAnchor, paintedScene, paintedSize, pictureText } from "./painted";
import { boxOfPart, objectsOf, type DrawScene } from "./scene";
import { boxOf, lerp, within, type Box, type Pt } from "./kit";

/** Every drawing the class can make, all of them original: which scene, its size, its labels and its build order. */
export type LiveKey = "animal-cell" | "plant-cell" | "mitochondria" | "neuron" | "mitosis" | "circuit" | "bogota-1948" | "trench-1916" | SceneKey | "drawing";
/** The scenes asked for by name: kind "scene", items [name, moment]. */
export const SCENE_NAMES = { sarajevo: "sarajevo-1914", domino: "dominoes-1914", corte: "trench-section", gaitan: "gaitan-1948", septima: "septima-1948", ruinas: "bogota-after-1948", corazon: "heart", posguerra: "armistice-1918" } as const;
export type SceneName = keyof typeof SCENE_NAMES;
export type SceneKey = (typeof SCENE_NAMES)[SceneName];
export const isSceneName = (v: unknown): v is SceneName => typeof v === "string" && Object.hasOwn(SCENE_NAMES, v);
export type LiveRequest = { kind: string; stage?: string; variant?: string; items?: readonly string[]; ops?: readonly DrawOp[]; title?: string };
export type LiveMeta = { w: number; h: number; title: string; credit: string | null; labels: FreeLabel[] };
type Entry = { w: number; h: number; layers: DrawScene["layers"]; title: (r: LiveRequest) => string; credit: string | null; labels: (r: LiveRequest) => readonly { part: string; text: string; long: string; anchor: readonly [number, number]; side?: "left" | "right" }[]; scene: (r: LiveRequest) => DrawScene;
  /** A scene that is a function of one number: where a request stands and the drawing at any point between two requests. */
  time?: { at: (r: LiveRequest) => number; scene: (t: number, r: LiveRequest) => DrawScene; ms: number } };
const RECONSTRUCTION = "Reconstrucción ilustrativa de OmegaX. No es una fotografía: la posición de personas y objetos es aproximada.";
const MITO_LABELS = [
  { part: "membrana-externa", text: "Membrana externa", long: "Membrana externa", anchor: [68, 380], side: "left" }, { part: "espacio-intermembranoso", text: "Espacio entre membranas", long: "Espacio intermembranoso: aquí se acumulan protones", anchor: [98, 300], side: "left" }, { part: "membrana-interna", text: "Membrana interna", long: "Membrana interna", anchor: [1000, 345], side: "right" },
  { part: "crestas", text: "Crestas", long: "Crestas: pliegues que aumentan la superficie donde se produce ATP", anchor: [757, 170], side: "right" }, { part: "matriz", text: "Matriz", long: "Matriz: ciclo de Krebs", anchor: [860, 440], side: "right" }, { part: "adn-mitocondrial", text: "ADN mitocondrial", long: "ADN mitocondrial, circular", anchor: [485, 392], side: "left" }, { part: "ribosomas", text: "Ribosomas", long: "Ribosomas propios", anchor: [312, 482], side: "left" },
] as const;
const open = (r: LiveRequest) => Boolean(r.items?.some((item) => /abiert/i.test(item))), stage = (r: LiveRequest): Stage => (r.stage && r.stage in STAGE_AT ? (r.stage as Stage) : "interfase"), plant = (r: LiveRequest) => r.variant === "vegetal";
const PEACE_LAYERS = [{ title: "El campo vuelve a crecer", parts: ["campo", "amapolas"] }, { title: "Lo que quedó", parts: ["cruces", "iglesia"] }, { title: "Quienes regresan", parts: ["regreso"] }];
const PEACE_LABELS = [
  { part: "cruces", text: "Cruces sin nombre", long: "Cruces: murieron cerca de diez millones de soldados", anchor: [300, 600], side: "left" }, { part: "iglesia", text: "Iglesia en ruinas", long: "Iglesia en ruinas: pueblos enteros quedaron destruidos", anchor: [330, 380], side: "left" },
  { part: "amapolas", text: "Amapolas", long: "Amapolas: brotaron en la tierra removida y hoy recuerdan a los muertos", anchor: [1200, 760], side: "right" }, { part: "regreso", text: "El regreso", long: "Quienes regresan: heridas, duelo y hambre siguieron después del armisticio", anchor: [760, 560], side: "right" },
] as const;
const LIB: Record<Exclude<LiveKey, "drawing">, Entry> = {
  "animal-cell": { w: 1100, h: 790, layers: ANIMAL_LAYERS, title: () => "Célula animal", credit: null, labels: () => ANIMAL_LABELS, scene: animalCell },
  "plant-cell": { w: 1100, h: 790, layers: PLANT_LAYERS, title: () => "Célula vegetal", credit: null, labels: () => PLANT_LABELS, scene: plantCell },
  mitochondria: { w: 1100, h: 620, layers: MITO_LAYERS, title: () => "La mitocondria", credit: null, labels: () => MITO_LABELS, scene: mitochondrion },
  neuron: { w: 1280, h: 600, layers: NEURON_LAYERS, title: () => "La neurona", credit: null, labels: () => NEURON_LABELS, scene: neuron },
  mitosis: { w: 1100, h: 600, layers: MITOSIS_LAYERS, title: (r) => { const name = stage(r); return (name === "interfase" ? "Interfase (antes de la mitosis)" : name[0].toUpperCase() + name.slice(1)) + (plant(r) ? " en célula vegetal" : ""); }, credit: null, labels: (r) => mitosisLabels(stage(r), plant(r)), scene: (r) => mitosisAt(STAGE_AT[stage(r)], plant(r)), time: { at: (r) => STAGE_AT[stage(r)], scene: (t, r) => mitosisAt(t, plant(r)), ms: 2600 } },
  circuit: { w: 1100, h: 640, layers: CIRCUIT_LAYERS, title: (r) => (open(r) ? "Circuito abierto: no hay corriente" : "Circuito cerrado: hay corriente"), credit: null, labels: (r) => circuitLabels(!open(r)), scene: (r) => circuitAt(open(r) ? 0 : 1), time: { at: (r) => (open(r) ? 0 : 1), scene: (t) => circuitAt(t), ms: 900 } },
  "bogota-1948": { w: 1500, h: 900, layers: BOGOTA_LAYERS, title: () => "Bogotá, 9 de abril de 1948", credit: RECONSTRUCTION, labels: () => BOGOTA_LABELS, scene: bogota1948 },
  heart: { w: 1000, h: 880, layers: HEART_LAYERS, title: () => "El corazón por dentro", credit: null, labels: () => HEART_LABELS, scene: heart },
  "sarajevo-1914": { w: 1500, h: 900, layers: SARAJEVO_LAYERS, title: () => "Sarajevo, 28 de junio de 1914", credit: RECONSTRUCTION, labels: () => SARAJEVO_LABELS, scene: sarajevo1914 },
  "dominoes-1914": { w: 1500, h: 760, layers: DOMINO_LAYERS, title: () => "El efecto dominó de 1914", credit: null, labels: (r) => dominoLabels(dominoTime(r)), scene: (r) => dominoes(dominoTime(r)), time: { at: dominoTime, scene: (t) => dominoes(t), ms: 1300 } },
  "trench-section": { w: 1500, h: 900, layers: SECTION_LAYERS, title: () => "Un sistema de trincheras, en corte", credit: RECONSTRUCTION, labels: () => SECTION_LABELS, scene: trenchSection },
  "gaitan-1948": { w: 1500, h: 900, layers: GAITAN_LAYERS, title: () => "Gaitán ante la multitud", credit: RECONSTRUCTION, labels: () => GAITAN_LABELS, scene: gaitan1948 },
  "septima-1948": { w: 1500, h: 900, layers: SEPTIMA_LAYERS, title: () => "La carrera Séptima, 9 de abril de 1948", credit: RECONSTRUCTION, labels: () => SEPTIMA_LABELS, scene: septima1948 },
  "bogota-after-1948": { w: 1500, h: 900, layers: AFTER_LAYERS, title: () => "El centro de Bogotá, después del 9 de abril", credit: RECONSTRUCTION, labels: () => AFTER_LABELS, scene: bogotaAfter1948 },
  "armistice-1918": { w: 1500, h: 900, layers: PEACE_LAYERS, title: () => "Después de la guerra, 1918", credit: RECONSTRUCTION, labels: () => PEACE_LABELS, scene: () => paintedScene("armistice-1918", { concept: "Después de la guerra", family: "historica", layers: PEACE_LAYERS }) },
  "trench-1916": { w: 1500, h: 900, layers: TRENCH_LAYERS, title: () => "Una trinchera del frente occidental, hacia 1916", credit: RECONSTRUCTION, labels: () => TRENCH_LABELS, scene: trench1916 },
};
export const LIBRARY_KEYS = Object.keys(LIB) as Array<Exclude<LiveKey, "drawing">>;
/**
 * Where each name touches its structure: the point (among all the copies of it) from which a straight line leaves the drawing
 * crossing the fewest other structures, with the names of a side kept apart. The geometry decides, not a hand-typed coordinate.
 */
function bestAnchors(scene: DrawScene, labels: LiveMeta["labels"]): LiveMeta["labels"] {
  const up = new Map(scene.objects.map((o) => [o.id, o])), wraps = (outer: string, inner: string) => { for (let o = up.get(inner), n = 0; o?.inside && n < 9; o = up.get(o.inside), n += 1) if (o.inside === outer) return true; return false; };
  const solids = scene.objects.filter((o) => !/membrana|citoplasma|pared|ribosomas|cromatina|matriz|espacio/.test(o.id)), taken: Array<{ side: string; y: number }> = [];
  // Those with least freedom choose first.
  // A mesh, a net or a contour has a hull full of holes: its label is anchored by hand on the stroke itself.
  const PINNED = new Set(["citoesqueleto", "reticulo-liso", "membrana", "golgi", "aorta", "arteria-pulmonar", "vena-cava", "venas-pulmonares", "valvulas", "ventriculo-derecho", "miocardio"]);
  const order = [...labels].sort((a, b) => Number(PINNED.has(b.part)) - Number(PINNED.has(a.part)) || objectsOf(scene, a.part).length - objectsOf(scene, b.part).length), done = new Map<string, FreeLabel>();
  for (const label of order) {
    if (PINNED.has(label.part)) { taken.push({ side: label.side ?? "right", y: label.anchor[1] }); done.set(label.part, label); continue; }
    let best: { cost: number; anchor: [number, number]; side: "left" | "right" } | null = null;
    for (const own of objectsOf(scene, label.part)) {
      const b = boxOf(own.hull);
      for (const side of ["left", "right"] as const) for (let k = 1; k < 12; k += 1) {
        const y = lerp(b[1], b[3], k / 12), end = side === "left" ? 0 : scene.w, row: Pt[] = Array.from({ length: 40 }, (_, i): Pt => [side === "left" ? lerp(b[0], b[2], (i + 0.5) / 40) : lerp(b[2], b[0], (i + 0.5) / 40), y]), at = row.filter((p) => within(p, own.hull) && !solids.some((o) => o !== own && !wraps(o.id, own.id) && within(p, o.hull) && scene.objects.indexOf(o) > scene.objects.indexOf(own)))[Math.min(1, row.length - 1)]; if (!at) continue;
        const crossed = solids.filter((o) => o !== own && !wraps(o.id, own.id) && !wraps(own.id, o.id) && Array.from({ length: 30 }, (_, i) => within([lerp(at[0], end, (i + 0.5) / 30), y], o.hull)).some(Boolean)).length;
        const near = taken.filter((t) => t.side === side && Math.abs(t.y - y) < scene.h * 0.075).length, crowd = taken.filter((t) => t.side === side).length, cost = crossed * 10 + near * 14 + Math.max(0, crowd - labels.length / 2 + 0.5) * 9 + Math.abs(at[0] - end) / scene.w * 3 + (side === label.side ? 0 : 0.6);
        if (!best || cost < best.cost) best = { cost, anchor: [Math.round(at[0]), Math.round(y)], side };
      }
    }
    if (best) taken.push({ side: best.side, y: best.anchor[1] });
    done.set(label.part, best ? { ...label, anchor: best.anchor, side: best.side } : label);
  }
  return labels.map((label) => done.get(label.part)!);
}
const placed = new Map<string, LiveMeta["labels"]>();
const cache = new Map<string, DrawScene>();
/** The sequence of a scene that changes, when it has been sculpted. */
const timed = (key: Exclude<LiveKey, "drawing">, r: LiveRequest, t: number, scene: DrawScene): DrawScene => { const own = key === "mitosis" && plant(r) ? "mitosis-vegetal" : key; return isFramed(own) ? framedScene(own, scene, t, ["surco", "impulso"]) : scene; };
function base(key: Exclude<LiveKey, "drawing">, r: LiveRequest): DrawScene {
  const id = [key, LIB[key].time ? LIB[key].time!.at(r) : "", key === "mitosis" && plant(r)].join(); let scene = cache.get(id);
  if (!scene) { const e = LIB[key]; scene = isPainted(key) ? paintedScene(key, { concept: e.title(r), family: e.credit ? "historica" : "cientifica", layers: e.layers }) : timed(key, r, e.time?.at(r) ?? 0, e.scene(r)); cache.set(id, scene); }
  return scene;
}
const over = new WeakMap<readonly DrawOp[], { key: string; value: ReturnType<typeof composeDrawing> }>();
function composed(key: LiveKey, r: LiveRequest) {
  const ops = r.ops ?? [], id = key + (key === "drawing" ? r.title ?? "" : LIB[key].time?.at(r) ?? ""), hit = over.get(ops); if (hit?.key === id) return hit.value;
  const value = composeDrawing(key, key === "drawing" ? r.title ?? "" : "", ops, key === "drawing" ? undefined : base(key, r)); over.set(ops, { key: id, value }); return value;
}
export const liveScene = (key: LiveKey, r: LiveRequest): DrawScene => (key === "drawing" || r.ops?.length ? composed(key, r).scene : base(key, r));
/** The drawing at a moment of its own time (null when it does not change in time). */
const clocks = new Map<LiveKey, Entry["time"]>();
export function liveTime(key: LiveKey): Entry["time"] {
  if (key === "drawing") return undefined; const time = LIB[key].time; if (!time) return undefined;
  if (!clocks.has(key)) clocks.set(key, { ...time, scene: (t, r) => timed(key, r, t, time.scene(t, r)) }); return clocks.get(key);
}
export function liveMeta(key: LiveKey, r: LiveRequest): LiveMeta {
  if (key === "drawing") { const c = composed(key, r); return { w: c.scene.w, h: c.scene.h, title: r.title ?? "", credit: null, labels: c.labels }; }
  const e = LIB[key]; let own: LiveMeta["labels"] = placed.get(key) ?? e.labels(r).filter((l) => !isPainted(key) || paintedAnchor(key, l.part)).map((l) => { const at = paintedAnchor(key, l.part); return { ...l, long: pictureText(key, l.part) ?? l.long, anchor: at ?? ([l.anchor[0], l.anchor[1]] as [number, number]), ...(at && isPainted(key) ? { side: at[0] < paintedSize(key).w / 2 ? ("left" as const) : ("right" as const) } : {}) }; });
  if (!e.time && e.credit === null && !placed.has(key)) { own = bestAnchors(base(key, r), own); placed.set(key, own); }
  const size = isPainted(key) ? paintedSize(key) : e;
  return { w: size.w, h: size.h, title: e.title(r), credit: e.credit, labels: r.ops?.length ? [...own, ...composed(key, r).labels] : own };
}
export function liveLayers(key: LiveKey, r: LiveRequest): DrawScene["layers"] {
  if (key === "drawing" || r.ops?.length) return composed(key, r).scene.layers;
  return key === "mitosis" && plant(r) ? base(key, r).layers : LIB[key].layers;
}
/** Measured box of a structure in the units of its drawing. */
export const liveRegion = (key: LiveKey, r: LiveRequest, part: string): Box | null => boxOfPart(liveScene(key, r), part);
