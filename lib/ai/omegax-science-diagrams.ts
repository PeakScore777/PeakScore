/**
 * Scientific diagrams built by CODE, not by an image model: exact coordinates,
 * stable ids, labels tied to their structures, progressive reveal by step,
 * purposeful motion, and a validator that rejects overlaps, crossed leader
 * lines and anything off the canvas. The same request and frame always yield
 * the same scene.
 *
 * Composition happens in REAL PIXELS of the container (`SciFrame`): the engine
 * picks the scale of each cell from the width and height it is given, reserves
 * the label gutters (or numbers the structures and writes a legend when the
 * column is narrow), and never shrinks a drawing to make labels fit. Text is
 * an absolute pixel size, so it is as legible on a phone as on a monitor.
 *
 * Recipes: MITOSIS (interfase → profase → metafase → anafase → telofase →
 * citocinesis, animal and plant cytokinesis) and the six-stage overview. A new
 * subject adds a recipe to RECIPES; nothing else changes.
 *
 * Motion: a shape may declare where it comes FROM (`from`, a pose in cell
 * units), a path it MORPHS from, or that it is DRAWN along its length. Nothing
 * moves without a reason: chromosomes condense, centrosomes migrate, the spindle
 * grows from the poles, chromosomes align, chromatids separate, nuclei form,
 * the membrane pinches, the cell plate grows.
 */
import { OMEGAX_PALETTE } from "./omegax-palette";
import { artKeyFor, artLayerOf, artLayersFor, artMetaFor, type ArtKey, type ArtMeta, type ArtReveal } from "./omegax-art";
import type { DrawOp } from "./drawing/free";

export type SciRole = "membrane" | "cytoplasm" | "nucleus" | "envelope" | "nucleolus" | "dna" | "kinetochore" | "spindle" | "centrosome" | "plate" | "wall"
  | "chromatid" | "centriole" | "base" | "basepair" | "lipid" | "protein" | "neuron" | "myelin" | "mitochondria" | "er" | "golgi" | "lysosome" | "vacuole" | "chloroplast" | "ribosome" | "gloss";
/** Position of a shape whose geometry is drawn around its own origin; sx/sy squash and stretch it (condensation). */
export type SciPose = { x: number; y: number; rot?: number; sx?: number; sy?: number };
type SciBase = {
  id: string; part: string; role: SciRole; step: number;
  /** Which cell of the scene it belongs to (the overview has six). */
  cell?: number;
  dashed?: boolean;
  /** Drawn as a hollow tube (a chromatid), not a thin line. */
  tube?: boolean;
  /** Stroke width in cell units; the role gives the default. */
  width?: number;
  pose?: SciPose;
  /** Where the shape enters from; it glides to `pose`. */
  from?: SciPose;
  /** Drawn along its length when it appears (spindle fibres, the cell plate). */
  draw?: boolean;
  /** A path with the same commands as `d` that the outline morphs from (a membrane that pinches). */
  morph?: string;
  /** Dashes that travel along the path (electric current: "fwd" with the path, "rev" against it, "electrons": round dots with the path); static in still frames. */
  flow?: "fwd" | "rev" | "electrons";
};
export type SciShape = SciBase & (
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number }
  | { kind: "path"; d: string; box: [number, number, number, number]; closed?: boolean }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number }
  /** A symbol that belongs ON the drawing (an element, a charge, a terminal sign); names stay in `labels`. Centred on (cx, cy). */
  | { kind: "text"; cx: number; cy: number; text: string; size: number }
);
/** `text` is what is written beside the drawing; `long` is what the legend says on a narrow screen. */
export type SciLabel = { part: string; text: string; long?: string; anchor: [number, number]; side: "left" | "right"; step: number };
export type SciCell = { ox: number; oy: number; s: number };
export type SciScene = {
  w: number; h: number;
  title: string;
  /** "inline": labels beside the drawing with leader lines. "legend": numbers on the structures and a list below. */
  mode: "inline" | "legend";
  cells: SciCell[];
  /** Cell units; each shape belongs to `cells[shape.cell ?? 0]`. */
  shapes: SciShape[];
  /** Anchors in cell units of `cells[0]`; use placeLabels for pixels. */
  labels: SciLabel[];
  captions: Array<{ text: string; x: number; y: number }>;
  /** Group headings of the overview (interfase / mitosis / citocinesis), each with a rule under it. */
  groups?: Array<{ title: string; x: number; y: number; x2: number }>;
  steps: number;
  /** An illustrated piece (omegax-art) drawn in place of generated shapes; its parts are labelled and pointed by id. */
  art?: ArtKey;
  /** A second piece in `cells[1]` (comparison: both drawn at the same height, each keeping its own proportions). */
  art2?: ArtKey;
  /** What was asked of `art` and `art2` (stage, variant, state, the tutor's own strokes): size and labels depend on it. */
  /** Window of the drawing that is framed (tall screens crop a wide scene). */
  view?: [number, number, number, number];
  artRequest?: ScienceRequest;
  /** How the piece enters: layers of the build order up to `layerStep` (build: the rest is absent; layers: the rest is ghosted). */
  reveal?: ArtReveal;
  layerStep?: number;
  credit?: string;
  /** A picture with depth carries its names as small paper tags beside each thing, not on lines that would cross the scene. */
  tags?: boolean;
  /** The list below says only the names, in two columns: with the explanations it would not fit under the drawing. */
  brief?: boolean;
  /** A phone lying down: the numbered names go beside the drawing, from this x, instead of under it. */
  aside?: number;
  /** Height of the legend list (HTML, below the SVG); 0 in inline mode. */
  legendHeight: number;
};
export type SciFrame = { width: number; maxHeight?: number };

export const MITOSIS_STAGES = ["interfase", "profase", "prometafase", "metafase", "anafase", "telofase", "citocinesis"] as const;
/** The overview shows the cycle in three groups: interfase | mitosis (four phases; prometafase is the end of prophase) | citocinesis. */
export const OVERVIEW_STAGES = ["interfase", "profase", "metafase", "anafase", "telofase", "citocinesis"] as const satisfies readonly (typeof MITOSIS_STAGES[number])[];
export const OVERVIEW_GROUPS = [
  { title: "Interfase", stages: ["interfase"] },
  { title: "Mitosis: núcleo", stages: ["profase", "metafase", "anafase", "telofase"] },
  { title: "Citocinesis: citoplasma", stages: ["citocinesis"] },
] as const;
export type MitosisStage = typeof MITOSIS_STAGES[number];
export const SCIENCE_KINDS = ["mitosis", "mitosis-overview", "cell", "nucleus", "mitochondria", "dna", "chromosome", "neuron", "membrane", "circuit", "wave", "atom", "molecule", "vector", "pythagoras", "timeline", "argument", "history", "trench", "scene", "drawing"] as const;
export type ScienceKind = typeof SCIENCE_KINDS[number];

/** Absolute text sizes in px: never scaled with the drawing. */
export const LABEL_FONT = 16;
export const TITLE_FONT = 22;
/** Names on the paper tags of a scene. */
export const TAG_FONT = 14;
const CHAR = LABEL_FONT * 0.54;
const LINE = LABEL_FONT * 1.2;
const LABEL_CHARS = 13;
const LABEL_BOX = Math.ceil(LABEL_CHARS * CHAR);
const LEAD = 16;
const GUTTER = LABEL_BOX + LEAD + 6;
/** Below this width the labels become numbers and a legend. */
/** Largest zoom of a diagram: big enough to read organelles and chromosomes, bounded by its frame. */
const MAX_SCALE = 2.6;
export const INLINE_MIN_WIDTH = 520;
const TITLE_H = 36;
const MARKER_R = 11;
const PAD = 10;
/** Room for the credit line under an adapted illustration. */
export const CREDIT_H = 26;

// ── geometry helpers ────────────────────────────────────────────────────────
const f = (value: number) => Math.round(value * 10) / 10;
const ellipsePoint = (rx: number, ry: number, degrees: number, cx = 0, cy = 0): [number, number] => [f(cx + rx * Math.cos((degrees * Math.PI) / 180)), f(cy + ry * Math.sin((degrees * Math.PI) / 180))];
type Geo = { d: string; box: [number, number, number, number] };

/**
 * Sister chromatids joined at the centromere, around the origin: two tubes that
 * cross. `top` and `bottom` are the arm lengths (a chromosome is rarely
 * symmetric); the centromere sits at (0, 0).
 */
function chromosomeX(top: number, bottom: number): Geo {
  const wt = top * 0.42;
  const wb = bottom * 0.42;
  return {
    d: `M ${f(-wt)} ${f(-top)} L ${f(wb)} ${f(bottom)} M ${f(wt)} ${f(-top)} L ${f(-wb)} ${f(bottom)}`,
    box: [-Math.max(wt, wb) - 5, -top - 5, Math.max(wt, wb) + 5, bottom + 5],
  };
}
/** One chromatid already pulled by its kinetochore: a V whose tip (0, 0) points to the pole (`toward`: -1 left, 1 right). */
function chromatidV(arm: number, reach: number, toward: -1 | 1): Geo {
  const back = -toward * reach;
  return { d: `M ${f(back)} ${f(-arm)} L 0 0 L ${f(back)} ${f(arm)}`, box: [Math.min(0, back) - 5, -arm - 5, Math.max(0, back) + 5, arm + 5] };
}
/** A rounded capsule centred on the origin: `half` is half its length, `width` its thickness (one sister chromatid, one centriole). */
function capsule(half: number, width: number): Geo {
  const r = width / 2;
  return {
    d: `M ${f(-r)} ${f(-half + r)} A ${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-half + r)} L ${f(r)} ${f(half - r)} A ${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(half - r)} Z`,
    box: [-r - 2, -half - 2, r + 2, half + 2],
  };
}
/** Two centrioles at right angles around the origin. */
function centriolePair(): Geo {
  return { d: "M -10 5 L 10 5 M 0 -15 L 0 -1", box: [-15, -20, 15, 10] };
}
/** Short astral rays around the origin: they belong to the centrosome. */
function aster(): Geo {
  const rays: string[] = [];
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4 + Math.PI / 8;
    rays.push(`M ${f(Math.cos(a) * 16)} ${f(Math.sin(a) * 16)} L ${f(Math.cos(a) * 25)} ${f(Math.sin(a) * 25)}`);
  }
  return { d: rays.join(" "), box: [-26, -26, 26, 26] };
}
/** Decondensed chromatin: a loose, wandering thread around the origin. */
function tangle(width: number, seed: number): Geo {
  const h = width / 2;
  const a = seed % 2 ? 1 : -1;
  return {
    d: `M ${f(-h)} ${f(2 * a)} C ${f(-h * 0.6)} ${f(-16 * a)} ${f(-h * 0.2)} ${f(14 * a)} ${f(h * 0.1)} ${f(-4 * a)} S ${f(h * 0.7)} ${f(-14 * a)} ${f(h)} ${f(5 * a)}`,
    box: [-h - 3, -18, h + 3, 18],
  };
}
/** A fibre from a pole to a kinetochore, bowed a little so a bundle reads as fibres, not as rulers. */
function fibre(x1: number, y1: number, x2: number, y2: number, bow: number): Geo {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const nx = -(y2 - y1);
  const ny = x2 - x1;
  const length = Math.hypot(nx, ny) || 1;
  const cx = mx + (nx / length) * bow;
  const cy = my + (ny / length) * bow;
  return { d: `M ${f(x1)} ${f(y1)} Q ${f(cx)} ${f(cy)} ${f(x2)} ${f(y2)}`, box: [Math.min(x1, x2, cx) - 2, Math.min(y1, y2, cy) - 2, Math.max(x1, x2, cx) + 2, Math.max(y1, y2, cy) + 2] };
}
/**
 * Outline of a cell that elongates and pinches: half-length `a`, half-height
 * `b`, and `waist` the half-height left at the middle (b = no pinch, ~0 =
 * two cells joined by a thread). Always 180 points, so two outlines morph.
 */
function outline(a: number, b: number, waist: number): Geo {
  const points: string[] = [];
  const sigma = a * 0.36;
  for (let k = 0; k < 180; k += 1) {
    const t = (k / 180) * Math.PI * 2;
    const x = a * Math.cos(t);
    const height = b - (b - waist) * Math.exp(-((x / sigma) ** 2));
    points.push(`${k === 0 ? "M" : "L"} ${f(x)} ${f(height * Math.sin(t))}`);
  }
  return { d: points.join(" ") + " Z", box: [-a, -b, a, b] };
}

/** The two sunk stretches of an `outline` around the equator, drawn over the membrane so the furrow is read as part of it. */
function furrow(a: number, b: number, waist: number, reach: number): SciShape[] {
  const sigma = a * 0.36;
  const y = (x: number) => (b - (b - waist) * Math.exp(-((x / sigma) ** 2))) * Math.sqrt(1 - (x / a) ** 2);
  return ([-1, 1] as const).map((sign) => {
    const points: string[] = [];
    for (let x = -reach; x <= reach; x += 4) points.push(`${x === -reach ? "M" : "L"} ${f(x)} ${f(sign * y(x))}`);
    const low = waist, high = y(reach);
    return S.path("surco-" + (sign < 0 ? "a" : "b"), "surco", "plate", 6, { d: points.join(" "), box: [-reach, sign < 0 ? -high : low, reach, sign < 0 ? -low : high] }, { width: 4.6 });
  });
}

type Build = { shapes: SciShape[]; labels: SciLabel[] };
const S = {
  ellipse: (id: string, part: string, role: SciRole, step: number, cx: number, cy: number, rx: number, ry: number, extra: Partial<SciBase> = {}): SciShape => ({ id, part, role, step, kind: "ellipse", cx, cy, rx, ry, ...extra }),
  path: (id: string, part: string, role: SciRole, step: number, geo: Geo, extra: Partial<SciBase> & { closed?: boolean } = {}): SciShape => ({ id, part, role, step, kind: "path", d: geo.d, box: geo.box, ...extra }),
  text: (id: string, part: string, role: SciRole, step: number, cx: number, cy: number, text: string, size: number): SciShape => ({ id, part, role, step, kind: "text", cx: f(cx), cy: f(cy), text, size }),
  line: (id: string, part: string, role: SciRole, step: number, x1: number, y1: number, x2: number, y2: number, extra: Partial<SciBase> = {}): SciShape => ({ id, part, role, step, kind: "line", x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2), ...extra }),
};

// Shared poses, so a structure that persists between two stages glides between exactly these.
const RX = 150;
const RY = 112;
/** Six chromosomes: long and short arms, so they read as different chromosomes. */
const ARMS: Array<[number, number]> = [[14, 12], [11, 11], [14, 14], [11, 12], [14, 12], [11, 11]];
const PLATE_Y = [-75, -45, -15, 15, 45, 75];
const PROPHASE_POSE: SciPose[] = [{ x: -30, y: -30, rot: 28 }, { x: 22, y: -34, rot: -22 }, { x: -34, y: 10, rot: -14 }, { x: 28, y: 18, rot: 34 }, { x: -4, y: -4, rot: 8 }, { x: 4, y: 34, rot: -30 }];
const PROMETAPHASE_POSE: SciPose[] = [{ x: -22, y: -52, rot: 14 }, { x: 14, y: -26, rot: -10 }, { x: -18, y: 4, rot: -6 }, { x: 16, y: 26, rot: 12 }, { x: -10, y: 48, rot: 4 }, { x: 8, y: 72, rot: -12 }];
const CENTROSOME = { a: { interfase: { x: -96, y: -60 }, profase: { x: -112, y: -44 }, prometafase: { x: -128, y: -16 }, metafase: { x: -134, y: 0 }, anafase: { x: -152, y: 0 }, telofase: { x: -156, y: 0 } }, b: { interfase: { x: -84, y: -50 }, profase: { x: 108, y: 44 }, prometafase: { x: 128, y: 16 }, metafase: { x: 134, y: 0 }, anafase: { x: 152, y: 0 }, telofase: { x: 156, y: 0 } } };

/** A pose displaced along the rotated axes of another: where a kinetochore sits on its chromosome. */
function offsetPose(pose: SciPose, dx: number, dy = 0): SciPose {
  const a = ((pose.rot ?? 0) * Math.PI) / 180;
  return { x: f(pose.x + dx * Math.cos(a) - dy * Math.sin(a)), y: f(pose.y + dx * Math.sin(a) + dy * Math.cos(a)), ...(pose.rot ? { rot: pose.rot } : {}) };
}
/** The two kinetochores of a chromosome, one facing each pole. */
function kinetochores(index: number, step: number, pose: SciPose, from?: SciPose): SciShape[] {
  const dot = (side: "a" | "b", dx: number) => S.ellipse("cinetocoro-" + side + (index + 1), "cinetocoros", "kinetochore", step, 0, 0, 2.6, 2.6, { pose: offsetPose(pose, dx), ...(from ? { from: { ...offsetPose(from, dx), ...(from.sx ? { sx: from.sx, sy: from.sy } : {}) } } : {}) });
  return [dot("a", -3.6), dot("b", 3.6)];
}

function centrosomes(stage: MitosisStage, step: number, from?: { a?: SciPose; b?: SciPose }): SciShape[] {
  const key = (stage === "citocinesis" ? "telofase" : stage) as keyof typeof CENTROSOME.a;
  const out: SciShape[] = [];
  for (const side of ["a", "b"] as const) {
    const pose = CENTROSOME[side][key];
    const previous = from?.[side];
    // A centrosome is two centrioles at right angles (a short cylinder and another one standing on it).
    const lying = (at: SciPose): SciPose => ({ ...at, rot: 90 });
    const standing = (at: SciPose): SciPose => ({ ...at, y: at.y - 12, rot: 0 });
    out.push(S.path("centrosoma-" + side, "centrosomas", "centriole", step, capsule(11, 6.5), { closed: true, pose: lying(pose), ...(previous ? { from: lying(previous) } : {}) }));
    out.push(S.path("centriolo-" + side, "centrosomas", "centriole", step, capsule(11, 6.5), { closed: true, pose: standing(pose), ...(previous ? { from: standing(previous) } : {}) }));
    out.push(S.path("aster-" + side, "centrosomas", "spindle", step, aster(), { pose, width: 1.4, ...(previous ? { from: previous } : {}) }));
  }
  return out;
}

/** Nuclear envelope: two membranes. `broken` draws it in pieces, as it is dismantled or rebuilt. */
function envelope(prefix: string, cx: number, cy: number, rx: number, ry: number, step: number, broken = false): SciShape[] {
  return [
    S.ellipse(prefix + "-ext", "nucleo", "nucleus", step, cx, cy, rx, ry, broken ? { dashed: true } : {}),
    S.ellipse(prefix + "-int", "nucleo", "envelope", step, cx, cy, rx - 5, ry - 5, broken ? { dashed: true } : {}),
  ];
}

/** One stage, in cell units centred on (0, 0); a cell is about 300 × 224. */
export function mitosisStage(stage: MitosisStage, variant: "animal" | "vegetal" = "animal"): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = (part: string, text: string, long: string | undefined, anchor: [number, number], side: "left" | "right", step: number) => labels.push({ part, text, ...(long ? { long } : {}), anchor, side, step });

  if (stage === "interfase") {
    add(S.ellipse("membrana", "membrana", "membrane", 1, 0, 0, RX, RY));
    add(...envelope("nucleo", 0, 4, 66, 62, 2), S.ellipse("nucleolo", "nucleolo", "nucleolus", 2, 18, -8, 13, 13));
    add(S.path("cromatina-1", "cromatina", "dna", 3, tangle(76, 1), { pose: { x: -8, y: 12 } }), S.path("cromatina-2", "cromatina", "dna", 3, tangle(66, 2), { pose: { x: -4, y: 34 } }), S.path("cromatina-3", "cromatina", "dna", 3, tangle(62, 3), { pose: { x: 2, y: -28 } }));
    add(...centrosomes("interfase", 4));
    label("membrana", "Membrana plasmática", undefined, ellipsePoint(RX, RY, 196), "left", 1);
    label("centrosomas", "Centrosoma", "Centrosoma (centriolos)", [-96, -60], "left", 4);
    label("nucleo", "Núcleo", "Núcleo con doble envoltura", [-66, 18], "left", 2);
    label("cromatina", "Cromatina (ADN)", "Cromatina: ADN sin condensar", [26, 36], "right", 3);
    label("nucleolo", "Nucléolo", undefined, [28, -8], "right", 2);
  }

  if (stage === "profase") {
    // Early prophase: the nuclear envelope is still whole; chromatin condenses into
    // duplicated chromosomes; the centrosomes separate and start short microtubules.
    // The spindle is NOT formed yet.
    add(S.ellipse("membrana", "membrana", "membrane", 1, 0, 0, RX, RY));
    add(...envelope("nucleo", 0, 0, 72, 66, 2));
    ARMS.forEach(([top, bottom], index) => {
      const pose = PROPHASE_POSE[index];
      add(S.path("cromosoma-" + (index + 1), "cromosomas", "dna", 3, chromosomeX(top * 0.8, bottom * 0.8), { tube: true, pose, from: { ...pose, sx: 0.4, sy: 2.4 } }));
      add(...kinetochores(index, 3, pose, { ...pose, sx: 0.4, sy: 2.4 }));
    });
    add(...centrosomes("profase", 4, { a: CENTROSOME.a.interfase, b: CENTROSOME.b.interfase }));
    const { a, b } = CENTROSOME;
    for (const [k, [dx, dy]] of ([[26, -6], [24, 10], [20, 24]] as Array<[number, number]>).entries()) add(S.path("microtubulo-a" + k, "microtubulos", "spindle", 5, fibre(a.profase.x + 12, a.profase.y + 6, a.profase.x + 12 + dx, a.profase.y + 6 + dy, 2), { draw: true, width: 1.5 }));
    for (const [k, [dx, dy]] of ([[26, -6], [24, 10], [20, 24]] as Array<[number, number]>).entries()) add(S.path("microtubulo-b" + k, "microtubulos", "spindle", 5, fibre(b.profase.x - 12, b.profase.y - 6, b.profase.x - 12 - dx, b.profase.y - 6 - dy, 2), { draw: true, width: 1.5 }));
    label("membrana", "Membrana plasmática", undefined, ellipsePoint(RX, RY, 232), "left", 1);
    label("centrosomas", "Centrosomas", "Centrosomas que se separan hacia los polos", [a.profase.x, a.profase.y], "left", 4);
    label("nucleo", "Envoltura nuclear", "Envoltura nuclear todavía completa", [-62, 36], "left", 2);
    label("cromosomas", "Cromosomas", "Cromatina condensada: cromosomas duplicados (dos cromátidas)", [28, 20], "right", 3);
    label("microtubulos", "Microtúbulos", "Microtúbulos que empiezan a formar el huso", [b.profase.x - 36, b.profase.y - 14], "right", 5);
  }

  if (stage === "prometafase") {
    // The envelope breaks into fragments; microtubules reach the chromosomes through
    // the old nucleus and attach to their kinetochores; chromosomes start to move.
    add(S.ellipse("membrana", "membrana", "membrane", 1, 0, 0, RX, RY));
    add(...envelope("nucleo", 0, 0, 72, 66, 2, true));
    ARMS.forEach(([top, bottom], index) => {
      const pose = PROMETAPHASE_POSE[index];
      add(S.path("cromosoma-" + (index + 1), "cromosomas", "dna", 3, chromosomeX(top * 0.8, bottom * 0.8), { tube: true, pose, from: PROPHASE_POSE[index] }));
      add(...kinetochores(index, 3, pose, PROPHASE_POSE[index]));
    });
    add(...centrosomes("prometafase", 4, { a: CENTROSOME.a.profase, b: CENTROSOME.b.profase }));
    const { a, b } = CENTROSOME;
    PROMETAPHASE_POSE.forEach((pose, k) => {
      // Fibres run from each pole to the kinetochore that faces it, crossing the broken envelope.
      add(S.path("huso-p-a" + k, "huso", "spindle", 5, fibre(a.prometafase.x + 14, a.prometafase.y, pose.x - 3.6, pose.y, k % 2 ? -4 : 4), { draw: true, width: 1.6 }));
      if (k % 2 === 0) add(S.path("huso-p-b" + k, "huso", "spindle", 5, fibre(b.prometafase.x - 14, b.prometafase.y, pose.x + 3.6, pose.y, k % 2 ? 4 : -4), { draw: true, width: 1.6 }));
    });
    label("membrana", "Membrana plasmática", undefined, ellipsePoint(RX, RY, 232), "left", 1);
    label("nucleo", "Envoltura nuclear", "Envoltura nuclear que se fragmenta", [-66, 30], "left", 2);
    label("centrosomas", "Centrosomas", "Centrosomas ya en los polos", [a.prometafase.x, a.prometafase.y], "left", 4);
    label("huso", "Microtúbulos", "Microtúbulos que entran y se unen a los cinetocoros", [-70, -30], "left", 5);
    label("cromosomas", "Cromosomas", "Cromosomas que empiezan a moverse", [8, 72], "right", 3);
  }

  if (stage === "metafase") {
    add(S.ellipse("membrana", "membrana", "membrane", 1, 0, 0, RX, RY));
    add(S.line("placa", "placa", "plate", 6, 0, -104, 0, 104, { dashed: true }));
    ARMS.forEach(([top, bottom], index) => {
      const y = PLATE_Y[index];
      // Two sister chromatids (filled capsules) crossing at the centromere; the plate is seen edge-on,
      // so the chromosomes alternate a little in depth instead of piling up in one line.
      const x = index % 2 ? 10.5 : -10.5;
      const half = Math.max(top, bottom) * 1.55;
      add(S.path("cromosoma-" + (index + 1), "cromosomas", "chromatid", 3, capsule(half, 9), { closed: true, pose: { x, y, rot: 11 }, from: PROMETAPHASE_POSE[index] }));
      add(S.path("cromosoma-" + (index + 1) + "-hermana", "cromosomas", "chromatid", 3, capsule(half, 9), { closed: true, pose: { x, y, rot: -11 }, from: PROMETAPHASE_POSE[index] }));
      add(...kinetochores(index, 3, { x, y }, PROMETAPHASE_POSE[index]));
    });
    add(...centrosomes("metafase", 4, { a: CENTROSOME.a.prometafase, b: CENTROSOME.b.prometafase }));
    const { a, b } = CENTROSOME;
    // Each pole sends a small bundle of microtubules to the kinetochore on ITS side of every chromosome.
    PLATE_Y.forEach((y, k) => {
      const x = k % 2 ? 10.5 : -10.5;
      add(S.path("huso-m-a" + k, "huso", "spindle", 5, fibre(a.metafase.x + 14, a.metafase.y, x - 4.4, y, k % 2 ? -5 : 5), { draw: true, width: 1.6 }));
      add(S.path("huso-m-a2" + k, "huso", "spindle", 5, fibre(a.metafase.x + 14, a.metafase.y + 6, x - 4.4, y + 1.5, k % 2 ? 9 : -9), { draw: true, width: 1 }));
      add(S.path("huso-m-b" + k, "huso", "spindle", 5, fibre(b.metafase.x - 14, b.metafase.y, x + 4.4, y, k % 2 ? 5 : -5), { draw: true, width: 1.6 }));
      add(S.path("huso-m-b2" + k, "huso", "spindle", 5, fibre(b.metafase.x - 14, b.metafase.y + 6, x + 4.4, y + 1.5, k % 2 ? -9 : 9), { draw: true, width: 1 }));
    });
    label("membrana", "Membrana plasmática", undefined, ellipsePoint(RX, RY, 218), "left", 1);
    label("centrosomas", "Centrosoma", "Centrosoma en un polo", [a.metafase.x, a.metafase.y], "left", 4);
    label("huso", "Fibras del huso", "Fibras del huso unidas a los cinetocoros", [-72, 20], "left", 5);
    label("cromosomas", "Cromosomas", "Cromosomas alineados en el ecuador", [10.5, -45], "right", 3);
    label("cromosomas", "Cromátidas", "Cromátidas hermanas: dos copias idénticas del cromosoma", [-10.5, -75], "right", 3);
    label("cinetocoros", "Cinetocoro", "Cinetocoro: aquí se une el huso", [-14.1, -15], "left", 3);
    label("placa", "Placa metafásica", "Plano ecuatorial (placa metafásica)", [0, 104], "right", 6);
  }

  if (stage === "anafase") {
    add(S.path("membrana", "membrana", "membrane", 1, outline(172, 100, 94), { closed: true, morph: outline(150, 112, 112).d }));
    ARMS.forEach(([top, bottom], index) => {
      const y = PLATE_Y[index];
      const arm = ((top + bottom) / 2) * 0.62;
      // Each sister leaves from the place its chromosome had in metaphase: the drawing continues, it does not restart.
      const x0 = index % 2 ? 10.5 : -10.5;
      add(S.path("cromatida-a" + (index + 1), "cromatidas", "dna", 3, chromatidV(arm, 11, -1), { tube: true, pose: { x: -70, y }, from: { x: x0, y } }));
      add(S.path("cromatida-b" + (index + 1), "cromatidas", "dna", 3, chromatidV(arm, 11, 1), { tube: true, pose: { x: 70, y }, from: { x: x0, y } }));
      add(S.ellipse("cinetocoro-a" + (index + 1), "cinetocoros", "kinetochore", 3, 0, 0, 2.6, 2.6, { pose: { x: -70, y }, from: { x: x0 - 3.6, y } }));
      add(S.ellipse("cinetocoro-b" + (index + 1), "cinetocoros", "kinetochore", 3, 0, 0, 2.6, 2.6, { pose: { x: 70, y }, from: { x: x0 + 3.6, y } }));
    });
    add(...centrosomes("anafase", 4, { a: CENTROSOME.a.metafase, b: CENTROSOME.b.metafase }));
    const { a, b } = CENTROSOME;
    PLATE_Y.forEach((y, k) => {
      add(S.path("huso-n-a" + k, "huso", "spindle", 5, fibre(a.anafase.x + 14, a.anafase.y, -72, y, k % 2 ? -4 : 4), { draw: true, width: 1.7 }));
      add(S.path("huso-n-b" + k, "huso", "spindle", 5, fibre(b.anafase.x - 14, b.anafase.y, 72, y, k % 2 ? 4 : -4), { draw: true, width: 1.7 }));
    });
    label("membrana", "Membrana plasmática", undefined, ellipsePoint(172, 100, 222), "left", 1);
    label("cromatidas", "Cromátidas separadas", "Cromátidas hermanas ya separadas", [-70, -45], "left", 3);
    label("huso", "Fibras del huso", "Fibras del huso que se acortan", [-112, 15], "left", 5);
    label("centrosomas", "Polo de la célula", undefined, [b.anafase.x, b.anafase.y], "right", 4);
    label("cromatidas", "Un juego completo", "Cada polo recibe un juego completo de cromosomas", [70, 45], "right", 3);
  }

  if (stage === "telofase") {
    add(S.path("membrana", "membrana", "membrane", 1, outline(178, 96, 60), { closed: true, morph: outline(172, 100, 94).d }));
    for (const side of [-1, 1] as const) {
      const cx = side * 88;
      const key = side < 0 ? "i" : "d";
      add(...envelope("nucleo-" + key, cx, 0, 54, 58, 2, true));
      add(S.ellipse("nucleolo-" + key, "nucleolo", "nucleolus", 2, cx + 8, -8, 9, 9));
      add(S.path("cromatina-" + key + "1", "cromatina", "dna", 3, tangle(60, 1), { pose: { x: cx - 2, y: 12 }, from: { x: side * 70, y: 6, sx: 0.4, sy: 0.4 } }));
      add(S.path("cromatina-" + key + "2", "cromatina", "dna", 3, tangle(54, 2), { pose: { x: cx + 2, y: -14 }, from: { x: side * 70, y: -6, sx: 0.4, sy: 0.4 } }));
    }
    add(...centrosomes("telofase", 4, { a: CENTROSOME.a.anafase, b: CENTROSOME.b.anafase }));
    if (variant === "animal") add(...furrow(178, 96, 60, 30));
    label("membrana", "Membrana plasmática", undefined, ellipsePoint(178, 96, 214), "left", 1);
    label("nucleo", "Núcleo nuevo", "Núcleo que se forma en cada polo", [-88, 36], "left", 2);
    label("cromatina", "Cromatina", "Cromosomas que se descondensan", [-70, -6], "left", 3);
    label("surco", "Surco de división", "Surco: inicio de la división del citoplasma", [0, -60], "right", 6);
    label("nucleolo", "Nucléolo", "Nucléolo que reaparece", [100, -12], "right", 2);
  }

  if (stage === "citocinesis") {
    if (variant === "vegetal") {
      // the plant cell: a rigid wall, the membrane just inside it, and cytoplasm filling both daughter cells
      // The SAME cell of the earlier stages (asPlant): it does not change size when it divides.
      add(...plantCell());
      for (const side of [-1, 1] as const) {
        const key = side < 0 ? "i" : "d";
        add(...envelope("nucleo-" + key, side * 88, 0, 50, 58, 2));
        add(S.ellipse("nucleolo-" + key, "nucleolo", "nucleolus", 2, side * 88 + 8, -8, 9, 9));
        add(S.path("cromatina-" + key + "1", "cromatina", "dna", 3, tangle(56, 1), { pose: { x: side * 88 - 2, y: 12 } }), S.path("cromatina-" + key + "2", "cromatina", "dna", 3, tangle(50, 2), { pose: { x: side * 88 + 2, y: -14 } }));
      }
      add(S.line("placa-celular-a", "placa-celular", "plate", 6, 0, 0, 0, -78, { draw: true, width: 6 }), S.line("placa-celular-b", "placa-celular", "plate", 6, 0, 0, 0, 78, { draw: true, width: 6 }));
      // Golgi vesicles carry the wall material to the middle and fuse into the plate
      // (the centre is already fused; the free vesicles are at its growing edges, up to the membrane)
      for (const y of [-102, -94, -86, 86, 94, 102]) add(S.ellipse("vesicula-" + y, "placa-celular", "centriole", 6, (Math.abs(y) === 94 ? -1 : 1) * 6, y, 6, 4.2, { width: 1.8 }));
      label("pared", "Pared celular", undefined, [-170, -70], "left", 1);
      label("nucleo", "Núcleo hijo", "Núcleo de la célula hija", [-88, 42], "left", 2);
      label("placa-celular", "Placa celular", "Placa celular que crece del centro hacia afuera", [0, -60], "right", 6);
      label("cromatina", "Cromatina", "Cromatina de la célula hija", [92, 14], "right", 3);
    } else {
      add(S.path("membrana", "membrana", "membrane", 1, outline(178, 96, 9), { closed: true, morph: outline(178, 96, 60).d }));
      for (const side of [-1, 1] as const) {
        const cx = side * 104;
        const key = side < 0 ? "i" : "d";
        add(...envelope("nucleo-" + key, cx, 0, 42, 48, 2));
        add(S.ellipse("nucleolo-" + key, "nucleolo", "nucleolus", 2, cx + 8, -8, 9, 9));
        add(S.path("cromatina-" + key + "1", "cromatina", "dna", 3, tangle(50, 1), { pose: { x: cx - 1, y: 12 } }), S.path("cromatina-" + key + "2", "cromatina", "dna", 3, tangle(46, 2), { pose: { x: cx + 1, y: -14 } }));
      }
      // The furrow itself: the membrane sunk at the equator, and the actin ring that tightens it, seen edge-on at the neck.
      add(...furrow(178, 96, 9, 44));
      add(S.ellipse("anillo", "anillo", "centriole", 6, 0, 0, 5, 12, { width: 3 }));
      const pull = (sign: -1 | 1) => `M 0 ${sign * 88} V ${sign * 44} M -8 ${sign * 55} L 0 ${sign * 43} L 8 ${sign * 55}`;
      add(S.path("contraccion-a", "surco", "plate", 6, { d: pull(-1), box: [-10, -88, 10, -43] }, { width: 3 }), S.path("contraccion-b", "surco", "plate", 6, { d: pull(1), box: [-10, 43, 10, 88] }, { width: 3 }));
      label("membrana", "Dos células hijas", "Dos células hijas, con el mismo número de cromosomas", ellipsePoint(178, 96, 214), "left", 1);
      label("nucleo", "Núcleo hijo", "Cada célula hija con su núcleo", [-104, 36], "left", 2);
      label("surco", "Surco de segmentación", "Surco de segmentación: la membrana se estrangula hacia adentro", [0, -44], "right", 6);
      label("anillo", "Anillo contráctil", "Anillo contráctil de actina y miosina: aprieta el ecuador", [4, 6], "right", 6);
      label("cromatina", "Cromatina", "Cromatina de cada núcleo", [112, 22], "right", 3);
    }
  }
  if (stage === "citocinesis" && variant === "animal") {
    // The daughter nuclei glide from their place in telophase to the centre of each daughter cell.
    for (const item of shapes) if (/^nucle/.test(item.id) && !item.pose) { const side = item.id.includes("-i") ? 1 : -1; item.pose = { x: 0, y: 0 }; item.from = { x: 16 * side, y: 0 }; }
  }
  return variant === "vegetal" && stage !== "citocinesis" ? asPlant(stage, { shapes, labels }) : { shapes, labels };
}

/** Rigid wall with the membrane just inside: one size for every stage. */
function plantCell(): SciShape[] {
  return [
    S.path("pared", "pared", "wall", 1, { d: "M -170 -118 H 170 V 118 H -170 Z", box: [-170, -118, 170, 118] }, { closed: true }),
    S.path("membrana", "membrana", "membrane", 1, { d: "M -152 -110 H 152 Q 162 -110 162 -100 V 100 Q 162 110 152 110 H -152 Q -162 110 -162 100 V -100 Q -162 -110 -152 -110 Z", box: [-162, -110, 162, 110] }, { closed: true, width: 2.4 }),
  ];
}

/**
 * The same stage in a plant cell: rigid wall with the membrane inside, a spindle WITHOUT centrosomes (higher plants have no
 * centrioles) and no furrow. In telophase the vesicles already gather at the equator.
 */
function asPlant(stage: MitosisStage, { shapes, labels }: Build): Build {
  const kept = shapes.filter((item) => item.part !== "membrana" && item.part !== "centrosomas" && item.part !== "surco" && !item.id.startsWith("microtubulo-"));
  const wall = plantCell();
  const plate = stage === "telofase" ? [-30, -15, 0, 15, 30].map((y, k) => S.ellipse("vesicula-t" + k, "placa-celular", "centriole", 6, k % 2 ? 4 : -4, y, 6, 4.4, { width: 1.8 })) : [];
  const out = labels.filter((item) => !["membrana", "centrosomas", "surco", "microtubulos"].includes(item.part));
  out.unshift({ part: "pared", text: "Pared celular", anchor: [-170, -70], side: "left", step: 1 });
  if (plate.length) out.push({ part: "placa-celular", text: "Vesículas", long: "Vesículas de Golgi que empiezan la placa celular", anchor: [4, -15], side: "right", step: 6 });
  return { shapes: [...wall, ...kept, ...plate], labels: out };
}

// ── pose-aware boxes ────────────────────────────────────────────────────────
/** Bounding box of a shape in cell units, with its pose applied. */
export function shapeBox(item: SciShape): [number, number, number, number] {
  let box: [number, number, number, number];
  if (item.kind === "ellipse") box = [item.cx - item.rx, item.cy - item.ry, item.cx + item.rx, item.cy + item.ry];
  else if (item.kind === "line") box = [Math.min(item.x1, item.x2), Math.min(item.y1, item.y2), Math.max(item.x1, item.x2), Math.max(item.y1, item.y2)];
  else if (item.kind === "text") box = [item.cx - item.text.length * item.size * 0.3, item.cy - item.size * 0.5, item.cx + item.text.length * item.size * 0.3, item.cy + item.size * 0.5];
  else box = item.box;
  const pose = item.pose;
  if (!pose) return box;
  const a = ((pose.rot ?? 0) * Math.PI) / 180;
  const corners = [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]].map(([x, y]) => {
    const sx = x * (pose.sx ?? 1);
    const sy = y * (pose.sy ?? 1);
    return [pose.x + sx * Math.cos(a) - sy * Math.sin(a), pose.y + sx * Math.sin(a) + sy * Math.cos(a)];
  });
  return [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))];
}
/** Pixel box of a shape in a scene. */
export function shapePxBox(scene: SciScene, item: SciShape): [number, number, number, number] {
  const cell = scene.cells[item.cell ?? 0];
  const [l, t, r, b] = shapeBox(item);
  return [cell.ox + l * cell.s, cell.oy + t * cell.s, cell.ox + r * cell.s, cell.oy + b * cell.s];
}
const unionBox = (boxes: Array<[number, number, number, number]>): [number, number, number, number] =>
  boxes.length ? [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))] : [0, 0, 0, 0];

// ── labels ──────────────────────────────────────────────────────────────────
export type PlacedLabel = SciLabel & { lines: string[]; /** px */ x: number; y: number; width: number; height: number; anchorPx: [number, number]; leaderTo: [number, number] };

export function wrapLabel(text: string, limit = LABEL_CHARS): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (line && (line + " " + word).length > limit) { lines.push(line); line = word; } else line = line ? line + " " + word : word;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Labels beside the drawing, in pixels. Each side keeps the vertical order of
 * its anchors and is spread so no two boxes overlap; the leader line goes from
 * the structure to the nearest edge of its box.
 */
export function placeLabels(scene: SciScene): PlacedLabel[] {
  const cell = scene.cells[0];
  if (scene.tags) {
    const meta = sceneArt(scene), x0 = cell.ox + 4, x1 = cell.ox + meta.w * cell.s - 4, y0 = cell.oy + 4, y1 = cell.oy + meta.h * cell.s - 4, out: PlacedLabel[] = [];
    for (const label of scene.labels) {
      const anchorPx: [number, number] = [f(cell.ox + label.anchor[0] * cell.s), f(cell.oy + label.anchor[1] * cell.s)], width = label.text.length * TAG_FONT * 0.56 + 14, height = 22, x = Math.min(Math.max(anchorPx[0] - width / 2, x0), x1 - width);
      // Above the thing if there is room, below if not, and never over another tag.
      const spots = [anchorPx[1] - height - 12, anchorPx[1] + 12, anchorPx[1] - height - 42, anchorPx[1] + 42, anchorPx[1] - height - 72, anchorPx[1] - height - 102, anchorPx[1] + 72, anchorPx[1] - height - 132], clear = (y: number) => y >= y0 && y + height <= y1 && out.every((o) => o.x > x + width + 4 || o.x + o.width < x - 4 || o.y > y + height + 4 || o.y + o.height < y - 4), y = spots.find(clear) ?? Math.min(Math.max(spots[0], y0), y1 - height);
      out.push({ ...label, lines: [label.text], x: f(x), y: f(y), width, height, anchorPx, leaderTo: [f(Math.min(Math.max(anchorPx[0], x + 8), x + width - 8)), f(y < anchorPx[1] ? y + height : y)] });
    }
    return out;
  }
  // Beside an illustration the names stand next to it, not at the far edge of the board: short leaders are read at a glance.
  const edge = scene.art ? [cell.ox, cell.ox + sceneArt(scene).w * cell.s] : null;
  const left = edge ? Math.max(GUTTER - LEAD, edge[0] - 30) : GUTTER - LEAD;
  const right = edge ? Math.min(scene.w - GUTTER + LEAD, edge[1] + 30) : scene.w - GUTTER + LEAD;
  const placed: PlacedLabel[] = scene.labels.map((label) => {
    const lines = wrapLabel(label.text);
    const width = Math.max(...lines.map((line) => line.length)) * CHAR;
    const height = lines.length * LINE;
    const anchorPx: [number, number] = [f(cell.ox + label.anchor[0] * cell.s), f(cell.oy + label.anchor[1] * cell.s)];
    return { ...label, lines, x: label.side === "left" ? left : right, y: anchorPx[1] - height / 2, width, height, anchorPx, leaderTo: [0, 0] };
  });
  for (const side of ["left", "right"] as const) {
    const column = placed.filter((item) => item.side === side).sort((a, b) => a.anchorPx[1] - b.anchorPx[1] || a.anchorPx[0] - b.anchorPx[0]);
    const stack = () => {
      for (const item of column) item.y = Math.min(Math.max(item.anchorPx[1] - item.height / 2, scene.art ? cell.oy - 6 : TITLE_H), scene.h - item.height - 2);
      for (let index = 1; index < column.length; index += 1) column[index].y = Math.max(column[index].y, column[index - 1].y + column[index - 1].height + 6);
      // A column pushed past the bottom is pulled back up as a block.
      for (let index = column.length - 1; index >= 0; index -= 1) {
        const limit = index === column.length - 1 ? scene.h - 2 : column[index + 1].y - 6;
        if (column[index].y + column[index].height > limit) column[index].y = limit - column[index].height;
      }
      for (const item of column) item.leaderTo = [side === "left" ? left + 4 : right - 4, f(item.y + item.height / 2)];
    };
    stack();
    // Anchors far apart in x can make neighbours' leaders cross once the labels are stacked: swap the order of the pair and stack again.
    for (let round = 0; round < 24; round += 1) {
      let swapped = false;
      for (let i = 0; i < column.length && !swapped; i += 1) for (let j = i + 1; j < column.length && !swapped; j += 1) {
        if (cross(column[i].anchorPx, column[i].leaderTo, column[j].anchorPx, column[j].leaderTo)) {
          [column[i], column[j]] = [column[j], column[i]];
          swapped = true;
        }
      }
      if (!swapped) break;
      stack();
    }
  }
  return placed;
}

/** Narrow screens: numbers on the structures and a legend, numbered top to bottom, left to right. */
export function compactLegend(scene: SciScene): Array<{ number: number; part: string; text: string; anchorPx: [number, number]; marker: [number, number] }> {
  const cell = scene.cells[0];
  const items = scene.labels.map((label) => ({ label, anchorPx: [f(cell.ox + label.anchor[0] * cell.s), f(cell.oy + label.anchor[1] * cell.s)] as [number, number] }))
    // Names that already come numbered (a chain of facts) keep their order; the rest are read from top to bottom.
    .sort((a, b) => (/^\d+ /.test(a.label.text) ? 0 : a.anchorPx[1] - b.anchorPx[1] || a.anchorPx[0] - b.anchorPx[0]));
  const markers: Array<[number, number]> = [];
  return items.map(({ label, anchorPx }, index) => {
    // The number sits beside its dot, toward its side, and steps away from any marker already there.
    let x = anchorPx[0] + (label.side === "left" ? -(MARKER_R * 2 + 4) : MARKER_R * 2 + 4);
    let y = anchorPx[1];
    x = Math.min(Math.max(x, MARKER_R + 2), scene.w - MARKER_R - 2);
    // The nearest free height, up or down, always on the canvas.
    const step = MARKER_R * 2 + 4, free = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((k) => anchorPx[1] + k * step).find((at) => at >= MARKER_R && at <= scene.h - MARKER_R && !markers.some((m) => Math.hypot(m[0] - x, m[1] - at) < step));
    y = free ?? Math.min(Math.max(y, MARKER_R), scene.h - MARKER_R);
    markers.push([x, y]);
    return { number: index + 1, part: label.part, text: (label.long ?? label.text).replace(/^\d+ (?=[A-ZÁÉÍÓÚ])/, ""), anchorPx, marker: [f(x), f(y)] as [number, number] };
  });
}
export const MARKER_RADIUS = MARKER_R;

// ── composition ─────────────────────────────────────────────────────────────
/** What stays on the drawing and what the stage adds or takes away. The board shows it above the cell, with the cycle. */
export const MITOSIS_CHANGE: Record<MitosisStage, { keeps: string; change: string; plant?: string }> = {
  interfase: { keeps: "", change: "La célula crece y copia su ADN (fase S). Todavía no hay mitosis: el núcleo está entero y el ADN, sin condensar.", plant: "La célula crece y copia su ADN (fase S). Todavía no hay mitosis." },
  profase: { keeps: "la envoltura nuclear.", change: "la cromatina se condensa en 6 cromosomas de dos cromátidas, el nucléolo desaparece y los centrosomas se separan.", plant: "la cromatina se condensa en 6 cromosomas de dos cromátidas y el nucléolo desaparece; no hay centrosomas." },
  prometafase: { keeps: "los 6 cromosomas.", change: "la envoltura nuclear se rompe y los microtúbulos se unen a los cinetocoros." },
  metafase: { keeps: "cromosomas, cinetocoros y huso.", change: "los 6 cromosomas se alinean en el ecuador, cada uno unido a los dos polos." },
  anafase: { keeps: "huso y cinetocoros.", change: "las cromátidas hermanas se separan: 6 cromosomas viajan a cada polo." },
  telofase: { keeps: "un juego de 6 en cada polo.", change: "se forma un núcleo en cada polo y el huso se deshace. El surco que asoma es la citocinesis que empieza.", plant: "se forma un núcleo en cada polo y llegan vesículas al centro." },
  citocinesis: { keeps: "los dos núcleos hijos.", change: "un surco estrangula la membrana y divide el citoplasma. La mitosis, que reparte el núcleo, ya terminó.", plant: "las vesículas se fusionan en una placa que crece del centro a los bordes. La mitosis, que reparte el núcleo, ya terminó." },
};
/** Height kept above the cell for the cycle strip and its two lines. */
export const cycleHeight = (width: number) => (width < 700 ? 112 : width < 1000 ? 84 : 62);

const STAGE_TITLE: Record<MitosisStage, string> = {
  interfase: "Interfase", profase: "Profase (inicial)", prometafase: "Prometafase", metafase: "Metafase", anafase: "Anafase", telofase: "Telofase", citocinesis: "Citocinesis",
};
const CAPTION_H = 30;
/** Names in the overview captions: the stage name alone. */
const STAGE_TITLE_SHORT: Record<MitosisStage, string> = { interfase: "Interfase", profase: "Profase", prometafase: "Prometafase", metafase: "Metafase", anafase: "Anafase", telofase: "Telofase", citocinesis: "Citocinesis" };

function stageBox(build: Build): [number, number, number, number] {
  return unionBox(build.shapes.map(shapeBox));
}

/** Rows of the legend once wrapped to the width of the column (18 px text, about 9 px per character). */
function legendHeightFor(labels: readonly SciLabel[], width: number, columns = 1): number {
  if (!labels.length) return 0;
  // Two columns are the short names of an art piece: the class's letter measures 7.3 px per character there (measured in the browser), and
  // guessing 9 left a third of a phone page empty under the drawing.
  const perLine = Math.max(14, columns > 1 ? Math.floor((width / columns - 42) / 7.3) : Math.floor((width - 44) / 9));
  const rows = labels.reduce((total, label) => total + Math.ceil((label.long ?? label.text).length / perLine), 0);
  // Two columns balance to half the rows (plus the one that does not split evenly).
  const shown = columns > 1 ? Math.ceil(rows / columns) + (rows > labels.length ? 1 : 0) : rows;
  return shown * 23 + Math.ceil(labels.length / columns) * 3 + 12;
}
/** An art piece beside a wide column keeps its legend in two columns, so the painting gets the height. */
export const ART_LEGEND_TWO_COLUMNS_FROM = 520;

/**
 * One stage, as large as the frame allows. Two compositions compete: labels
 * beside the drawing (they cost two gutters of width) or numbers on the
 * structures with a legend below (they cost height). The bigger drawing wins,
 * and inline keeps the tie because labels next to the structure read faster.
 */
export function mitosisScene(stage: MitosisStage, variant: "animal" | "vegetal" = "animal", frame: SciFrame = { width: 640 }): SciScene {
  // The same scale for every stage: the cell does not jump in size when the stage changes.
  const universe = unionBox(MITOSIS_STAGES.map((id) => stageBox(mitosisStage(id, variant))));
  return composeStage(mitosisStage(stage, variant), universe, STAGE_TITLE[stage] + (variant === "vegetal" ? " (célula vegetal)" : stage === "citocinesis" ? " (célula animal)" : ""), frame);
}

/** One build placed in a frame as large as the frame allows (`universe`: the box every state of this diagram fits in). */
function composeStage(build: Build, universe: [number, number, number, number], title: string, frame: SciFrame, inlineMin = 1.1, legendColumns = 1, inlineRatio = 1.7, columnsFrom = ART_LEGEND_TWO_COLUMNS_FROM): SciScene {
  const box = stageBox(build);
  const maxHeight = frame.maxHeight ?? Infinity;
  const uw = universe[2] - universe[0];
  const uh = universe[3] - universe[1];
  const fit = (side: number, legend: number) => Math.min((frame.width - side) / uw, (maxHeight - TITLE_H - legend - PAD * 2) / uh, MAX_SCALE);
  const inline = { mode: "inline" as const, legend: 0, s: frame.width >= INLINE_MIN_WIDTH ? fit(GUTTER * 2, 0) : 0 };
  const legend = legendHeightFor(build.labels, frame.width, frame.width >= columnsFrom ? legendColumns : 1);
  const numbered = { mode: "legend" as const, legend, s: fit(PAD * 2, legend) };
  // Labels beside the drawing only while the drawing stays large: below ~1.1x it is too small to read, so a numbered legend (a bigger drawing) wins.
  const pick = inline.s >= inlineMin && inline.s * inlineRatio >= numbered.s ? inline : numbered;
  // The drawings of the library are drawn in large units: on a phone they are a fifth of their size, never wider than the screen.
  const s = Math.max(uw > 700 ? 0.12 : 0.3, Math.floor(pick.s * 1000) / 1000);
  const ox = f(frame.width / 2 - ((box[0] + box[2]) / 2) * s);
  const slotH = uh * s;
  const oy = f(TITLE_H + PAD + slotH / 2 - ((box[1] + box[3]) / 2) * s);
  const h = Math.ceil(TITLE_H + PAD * 2 + slotH);
  const steps = Math.max(...build.shapes.map((item) => item.step), ...build.labels.map((label) => label.step));
  return { w: Math.round(frame.width), h, title, mode: pick.mode, cells: [{ ox, oy, s }], shapes: build.shapes, labels: build.labels, captions: [], steps, legendHeight: pick.legend };
}

/**
 * The cycle in three labelled groups, top to bottom: Interfase, Mitosis (its
 * four phases) and Citocinesis. Cells flow left to right inside a group; the
 * number of columns is the one that makes each cell as large as the frame allows.
 */
export function mitosisOverviewScene(frame: SciFrame = { width: 640 }): SciScene {
  const builds = new Map(OVERVIEW_STAGES.map((stage) => [stage, mitosisStage(stage)] as const));
  const universe = unionBox([...builds.values()].map(stageBox));
  const uw = universe[2] - universe[0];
  const uh = universe[3] - universe[1];
  const maxHeight = frame.maxHeight ?? Infinity;
  const GROUP_H = 30;
  const options = ([1, 2, 3, 4] as const).map((columns) => {
    const rowsOf = (count: number) => Math.ceil(count / Math.min(columns, count || 1));
    const rows = OVERVIEW_GROUPS.reduce((total, group) => total + rowsOf(group.stages.length), 0);
    const cellW = (frame.width - PAD * 2) / Math.max(1, Math.min(columns, 4));
    const fixed = TITLE_H + OVERVIEW_GROUPS.length * (GROUP_H + PAD) + rows * (CAPTION_H + PAD);
    const s = Math.min((cellW - PAD * 2) / uw, (maxHeight - fixed) / (rows * uh), 1.6);
    return { columns, rows, cellW, s, fixed };
  });
  const best = options.reduce((winner, option) => option.s > winner.s * 1.04 ? option : winner);
  const s = Math.max(0.25, Math.floor(best.s * 100) / 100);
  const cellH = uh * s + CAPTION_H + PAD;
  const cells: SciCell[] = [];
  const shapes: SciShape[] = [];
  const captions: SciScene["captions"] = [];
  const groups: SciScene["groups"] = [];
  let top = TITLE_H;
  let number = 0;
  for (const group of OVERVIEW_GROUPS) {
    groups.push({ title: group.title, x: PAD, y: f(top + LABEL_FONT), x2: f(frame.width - PAD) });
    top += GROUP_H + PAD / 2;
    const perRow = Math.min(best.columns, group.stages.length);
    group.stages.forEach((stage, index) => {
      const row = Math.floor(index / perRow);
      const col = index % perRow;
      const inRow = Math.min(perRow, group.stages.length - row * perRow);
      // A row with fewer cells than columns is centred.
      const left = PAD + (frame.width - PAD * 2 - inRow * best.cellW) / 2;
      const cx = left + best.cellW * col + best.cellW / 2;
      const y0 = top + row * cellH;
      const cell = cells.length;
      cells.push({ ox: f(cx - ((universe[0] + universe[2]) / 2) * s), oy: f(y0 + (uh * s) / 2 - ((universe[1] + universe[3]) / 2) * s), s });
      for (const item of builds.get(stage)!.shapes) shapes.push({ ...item, id: stage + "-" + item.id, part: stage + "-" + item.part, cell, from: undefined, morph: undefined, draw: undefined });
      number += 1;
      captions.push({ text: number + ". " + STAGE_TITLE_SHORT[stage], x: f(cx), y: f(y0 + uh * s + LABEL_FONT + 6) });
    });
    top += Math.ceil(group.stages.length / perRow) * cellH + PAD / 2;
  }
  const h = Math.ceil(top);
  return { w: Math.round(frame.width), h, title: "El ciclo celular", mode: "inline", cells, shapes, labels: [], captions, groups, steps: Math.max(...shapes.map((item) => item.step)), legendHeight: 0 };
}


// ── The cell: a large, detailed organelle-level illustration ────────────────
/** A mitochondrion around its own origin: outer membrane and the folds of the inner one (cristae). */
const mitochondrionCristae = (): Geo => ({ d: "M -15 -7 Q -12 0 -15 6 M -7 8 Q -4 1 -7 -6 M 1 -8 Q 4 0 1 7 M 9 7 Q 12 0 9 -6", box: [-17, -10, 12, 10] });
/** Rough endoplasmic reticulum: folded flat sacs (a wavy band) next to the nucleus. */
function reticulum(width: number, rows: number): Geo {
  const lines: string[] = [];
  for (let r = 0; r < rows; r += 1) {
    const y = r * 11;
    lines.push(`M ${f(-width / 2)} ${y} C ${f(-width / 4)} ${y - 7} ${f(-width / 8)} ${y + 7} 0 ${y} S ${f(width / 3)} ${y - 7} ${f(width / 2)} ${y}`);
  }
  return { d: lines.join(" "), box: [-width / 2 - 3, -12, width / 2 + 3, rows * 11 + 8] };
}
/** Golgi apparatus: curved flat cisternae stacked. */
function golgiStack(): Geo {
  const bands = [0, 1, 2, 3].map((k) => `M ${-24 + k * 2} ${k * 9} Q 0 ${k * 9 - 12} ${24 - k * 2} ${k * 9}`);
  return { d: bands.join(" "), box: [-27, -14, 27, 33] };
}
/** A chloroplast's grana: three short stacks of coins. */
const grana = (): Geo => ({ d: "M -12 -4 H -6 M -12 0 H -6 M -12 4 H -6 M -3 -4 H 3 M -3 0 H 3 M -3 4 H 3 M 6 -4 H 12 M 6 0 H 12 M 6 4 H 12", box: [-14, -7, 14, 7] });


/** Animal and plant cell; every structure has its own id and enters at its own step. */
export function cellStage(variant: "animal" | "vegetal"): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = (part: string, text: string, long: string | undefined, anchor: [number, number], side: "left" | "right", step: number) => labels.push({ part, text, ...(long ? { long } : {}), anchor, side, step });
  const plant = variant === "vegetal";
  // 1 — boundary
  if (plant) {
    add(S.path("pared", "pared", "wall", 1, { d: "M -150 -100 Q -150 -112 -138 -112 H 138 Q 150 -112 150 -100 V 100 Q 150 112 138 112 H -138 Q -150 112 -150 100 Z", box: [-152, -114, 152, 114] }, { closed: true, width: 7 }));
    add(S.path("membrana", "membrana", "membrane", 1, { d: "M -141 -92 Q -141 -103 -130 -103 H 130 Q 141 -103 141 -92 V 92 Q 141 103 130 103 H -130 Q -141 103 -141 92 Z", box: [-143, -105, 143, 105] }, { closed: true, width: 2.4 }));
  } else {
    add(S.ellipse("membrana", "membrana", "membrane", 1, 0, 0, 160, 118, { width: 3.6 }));
  }
  add(S.ellipse("citoplasma", "citoplasma", "cytoplasm", 1, 0, 0, plant ? 138 : 154, plant ? 100 : 112, { width: 0 }));
  add(S.ellipse("brillo-celula", "citoplasma", "gloss", 1, plant ? -60 : -70, plant ? -84 : -86, 52, 9, { pose: { x: 0, y: 0, rot: -10 } }));
  // 2 — nucleus with double envelope, pores, nucleolus and chromatin
  const nx = plant ? 62 : 30;
  const ny = plant ? -34 : -8;
  add(S.ellipse("nucleo-ext", "nucleo", "nucleus", 2, nx, ny, 52, 48, { width: 2.8 }), S.ellipse("nucleo-int", "nucleo", "envelope", 2, nx, ny, 46, 42));
  for (let k = 0; k < 10; k += 1) { const a = (k / 10) * Math.PI * 2; add(S.ellipse("poro-" + k, "nucleo", "ribosome", 2, nx + 49 * Math.cos(a), ny + 45 * Math.sin(a), 1.7, 1.7)); }
  add(S.ellipse("nucleolo", "nucleolo", "nucleolus", 2, nx + 12, ny - 8, 11, 11));
  add(S.path("cromatina-1", "cromatina", "dna", 2, tangle(46, 1), { pose: { x: nx - 12, y: ny + 12 } }), S.path("cromatina-2", "cromatina", "dna", 2, tangle(40, 2), { pose: { x: nx - 6, y: ny + 28 } }));
  // 3 — mitochondria
  const mitos: Array<[number, number, number]> = plant ? [[-4, 82, 8]] : [[-110, 72, 20], [76, 84, -8], [-10, 96, 0]];
  mitos.forEach(([x, y, rot], k) => {
    add(S.ellipse("mito-" + k, "mitocondrias", "mitochondria", 3, 0, 0, 25, 13, { pose: { x, y, rot }, width: 2.2 }));
    add(S.path("mito-crestas-" + k, "mitocondrias", "mitochondria", 3, mitochondrionCristae(), { pose: { x, y, rot }, width: 1.5 }));
  });
  // 4 — rough ER with ribosomes beside the nucleus
  const ex = plant ? -22 : -72;
  const ey = plant ? 6 : ny + 6;
  add(S.path("reticulo", "reticulo", "er", 4, reticulum(plant ? 44 : 54, 4), { pose: { x: ex, y: ey }, width: 3.4 }));
  for (let k = 0; k < 10; k += 1) add(S.ellipse("ribosoma-r" + k, "ribosomas", "ribosome", 4, ex - 22 + k * 5, ey - 5 + (k % 4) * 11 + (k % 2) * 3, 1.9, 1.9));
  // 5 — Golgi
  add(S.path("golgi", "golgi", "golgi", 5, golgiStack(), { pose: { x: plant ? -24 : 118, y: plant ? -74 : 14 }, width: 5.2 }));
  // 6 — type-specific organelles
  if (plant) {
    add(S.ellipse("vacuola", "vacuola", "vacuole", 6, -92, 8, 38, 64, { width: 2.8 }), S.ellipse("brillo-vacuola", "vacuola", "gloss", 6, -102, -24, 13, 5, { pose: { x: 0, y: 0, rot: -60 } }));
    for (const [x, y, rot, k] of [[116, 62, -18, 0], [52, 78, 6, 1]] as Array<[number, number, number, number]>) {
      add(S.ellipse("cloroplasto-" + k, "cloroplastos", "chloroplast", 6, 0, 0, 26, 14, { pose: { x, y, rot }, width: 2.2 }), S.path("grana-" + k, "cloroplastos", "chloroplast", 6, grana(), { pose: { x, y, rot }, width: 1.6 }));
    }
  } else {
    for (const [x, y, k] of [[-122, -34, 0], [126, -40, 1], [-52, 99, 2]] as Array<[number, number, number]>) add(S.ellipse("lisosoma-" + k, "lisosomas", "lysosome", 6, x, y, 9, 9, { width: 2 }));
    add(...[-1, 1].map((side) => S.path("centriolo-" + side, "centrosoma", "centrosome", 6, centriolePair(), { pose: { x: 20 + side * 6, y: 70 + side * 5, rot: side * 20 }, width: 3 })));
  }
  // labels, balanced on both sides
  label("membrana", "Membrana plasmática", undefined, plant ? [-141, -40] : ellipsePoint(160, 118, 200), "left", 1);
  if (plant) label("pared", "Pared celular", "Pared celular (celulosa)", [150, 40], "right", 1);
  label("nucleo", "Núcleo", "Núcleo con su doble envoltura y poros", [nx + 40, ny - 24], "right", 2);
  label("nucleolo", "Nucléolo", "Nucléolo: se arman los ribosomas", [nx + 12, ny - 8], "right", 2);
  label("cromatina", "Cromatina", "Cromatina: ADN sin condensar", [nx - 12, ny + 12], "left", 2);
  label("mitocondrias", "Mitocondria", "Mitocondria: produce la energía (ATP)", [mitos[0][0], mitos[0][1]], plant ? "right" : "left", 3);
  label("reticulo", "Retículo rugoso", "Retículo endoplasmático rugoso con ribosomas", [ex, ey + 12], "left", 4);
  label("ribosomas", "Ribosomas", "Ribosomas: fabrican proteínas", [ex - 22 + 5 * 5, ey - 5 + 1 * 11 + 3], "left", 4);
  label("golgi", "Aparato de Golgi", "Aparato de Golgi: empaqueta y envía", plant ? [-24, -64] : [118, 22], plant ? "left" : "right", 5);
  if (plant) {
    label("vacuola", "Vacuola", "Vacuola central: guarda agua y sales", [-92, 8], "left", 6);
    label("cloroplastos", "Cloroplasto", "Cloroplasto: realiza la fotosíntesis", [116, 62], "right", 6);
  } else {
    label("lisosomas", "Lisosoma", "Lisosoma: digiere desechos", [126, -40], "right", 6);
    label("centrosoma", "Centrosoma", "Centrosoma: organiza el huso al dividirse", [20, 70], "right", 6);
  }
  // Each label goes to the side its structure is on, so leader lines stay short and do not cross the drawing.
  return { shapes, labels: labels.map((item) => ({ ...item, side: item.anchor[0] < 0 ? "left" as const : "right" as const })) };
}

export function cellScene(variant: "animal" | "vegetal" = "animal", frame: SciFrame = { width: 640 }): SciScene {
  return composeStage(cellStage(variant), unionBox([stageBox(cellStage(variant))]), variant === "vegetal" ? "Célula vegetal" : "Célula animal", frame);
}


// ── structure recipes: nucleus, mitochondrion, DNA, chromosome, neuron, membrane ──
// Each one has its own composition (never the same cell recoloured): organic
// outlines, folded membranes, a helix with depth, a neuron 600 units long.
const ring = (cx: number, cy: number, rx: number, ry: number, count: number, phase = 0): Array<[number, number, number]> =>
  Array.from({ length: count }, (_, k) => { const a = phase + (k / count) * Math.PI * 2; return [f(cx + rx * Math.cos(a)), f(cy + ry * Math.sin(a)), a] as [number, number, number]; });
const finish = (shapes: SciShape[], labels: SciLabel[]): Build => ({ shapes, labels: labels.map((item) => ({ ...item, side: item.anchor[0] < 0 ? "left" as const : "right" as const })) });
const labeller = (labels: SciLabel[]) => (part: string, text: string, long: string, anchor: [number, number], step: number) => { labels.push({ part, text, long, anchor, side: "right", step }); };

/** The nucleus: double envelope with pores, nucleolus, chromatin, and the rough ER that continues from the outer membrane. */
export function nucleusStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  // 1 — envelope (two membranes) and its pores
  add(S.ellipse("nucleo-ext", "envoltura", "nucleus", 1, 0, 0, 124, 108, { width: 3.2 }), S.ellipse("nucleo-int", "envoltura", "envelope", 1, 0, 0, 112, 96, { width: 2 }));
  add(S.ellipse("brillo-nucleo", "envoltura", "gloss", 1, -52, -78, 44, 8, { pose: { x: 0, y: 0, rot: -22 } }));
  ring(0, 0, 118, 102, 18, 0.2).forEach(([x, y], k) => add(S.ellipse("poro-" + k, "poros", "ribosome", 1, x, y, 4.2, 4.2)));
  // 2 — nucleolus (a dense body with granules)
  add(S.ellipse("nucleolo", "nucleolo", "nucleolus", 2, 34, -22, 28, 25, { width: 2.2 }), S.ellipse("nucleolo-nucleo", "nucleolo", "envelope", 2, 40, -26, 11, 10, { width: 1.8 }));
  // 3 — chromatin: threads of different length, loose (euchromatin) and dense knots (heterochromatin)
  [[-58, 20, 90, 1], [-40, 58, 84, 2], [18, 52, 96, 1], [-62, -34, 70, 2], [-4, 14, 64, 1]].forEach(([x, y, w, seed], k) => add(S.path("cromatina-" + k, "cromatina", "dna", 3, tangle(w, seed), { pose: { x, y, rot: k * 17 - 30 }, width: 2.8 })));
  [[-84, -6], [66, 44], [-10, -58]].forEach(([x, y], k) => add(S.ellipse("heterocromatina-" + k, "cromatina", "dna", 3, x, y, 9, 6, { width: 5 })));
  // 4 — rough ER continuous with the outer membrane: sheets that hug the envelope, ribosomes on the outside
  const arc = (rx: number, ry: number, from: number, to: number): string => Array.from({ length: 13 }, (_, k) => { const [x, y] = ellipsePoint(rx, ry, from + ((to - from) * k) / 12); return `${k === 0 ? "M" : "L"} ${x} ${y}`; }).join(" ");
  add(S.path("reticulo", "reticulo", "er", 4, { d: arc(129, 113, 124, 236) + " " + arc(142, 125, 130, 230), box: [-150, -104, -80, 104] }, { width: 4.4 }));
  const dots: Array<[number, number]> = [];
  for (let k = 0; k < 13; k += 1) dots.push(ellipsePoint(152, 134, 132 + k * 8));
  dots.forEach(([x, y], k) => add(S.ellipse("ribosoma-" + k, "ribosomas", "ribosome", 4, x, y, 3.4, 3.4)));
  label("envoltura", "Envoltura nuclear", "Envoltura nuclear: dos membranas", ellipsePoint(124, 108, 250), 1);
  label("poros", "Poros", "Poros nucleares: dejan pasar el ARN", ring(0, 0, 118, 102, 18, 0.2)[2].slice(0, 2) as [number, number], 1);
  label("nucleolo", "Nucléolo", "Nucléolo: arma los ribosomas", [34, -22], 2);
  label("cromatina", "Cromatina", "Cromatina: ADN con proteínas", [-58, 20], 3);
  label("reticulo", "Retículo rugoso", "Retículo rugoso: continúa la envoltura", ellipsePoint(135, 119, 150), 4);
  label("ribosomas", "Ribosomas", "Ribosomas: fabrican proteínas", ellipsePoint(152, 134, 188), 4);
  return finish(shapes, labels);
}

/** The mitochondrion: smooth outer membrane, deeply folded inner membrane (cristae), matrix with its own DNA and ribosomes. */
export function mitochondrionStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  const outer = "M -150 0 C -150 -64 -88 -84 0 -84 C 88 -84 150 -64 150 0 C 150 64 88 84 0 84 C -88 84 -150 64 -150 0 Z";
  const inner = "M -134 0 C -134 -50 -80 -66 0 -66 C 80 -66 134 -50 134 0 C 134 50 80 66 0 66 C -80 66 -134 50 -134 0 Z";
  add(S.path("mito-externa", "membrana-externa", "mitochondria", 1, { d: outer, box: [-152, -86, 152, 86] }, { closed: true, width: 3.4 }));
  add(S.path("mito-interna", "matriz", "cytoplasm", 2, { d: inner, box: [-136, -68, 136, 68] }, { closed: true, width: 0 }));
  add(S.ellipse("brillo-mito", "membrana-externa", "gloss", 1, -70, -64, 46, 7, { pose: { x: 0, y: 0, rot: -8 } }));
  // cristae: closed folds of the inner membrane that push into the matrix, alternating top and bottom
  for (let k = 0; k < 6; k += 1) {
    const x = -96 + k * 38;
    const dir = k % 2 === 0 ? 1 : -1;
    const y0 = -dir * 64;
    add(S.path("cresta-" + k, "crestas", "mitochondria", 3, { d: `M ${x - 5} ${y0} C ${x - 6} ${y0 + dir * 10} ${x - 24} ${y0 + dir * 22} ${x - 20} ${y0 + dir * 42} C ${x - 16} ${y0 + dir * 62} ${x + 16} ${y0 + dir * 62} ${x + 20} ${y0 + dir * 42} C ${x + 24} ${y0 + dir * 22} ${x + 6} ${y0 + dir * 10} ${x + 5} ${y0} Z`, box: [x - 26, Math.min(y0, y0 + dir * 64) - 2, x + 26, Math.max(y0, y0 + dir * 64) + 2] }, { closed: true, width: 2.4 }));
  }
  add(S.path("adn-mito", "adn", "dna", 4, { d: "M -16 -8 C -16 -22 16 -22 16 -8 C 16 6 -16 6 -16 -8 Z", box: [-18, -22, 18, 8] }, { pose: { x: -20, y: 4 }, closed: false, width: 2.8 }));
  Array.from({ length: 6 }, (_, k) => k).forEach((k) => add(S.ellipse("ribosoma-m" + k, "ribosomas", "ribosome", 5, 40 + (k % 3) * 14, -8 + Math.floor(k / 3) * 16, 3, 3)));
  label("membrana-externa", "Membrana externa", "Membrana externa: lisa, deja pasar moléculas", [-140, -26], 1);
  label("matriz", "Matriz", "Matriz: líquido interior con enzimas", [-46, 40], 2);
  label("crestas", "Crestas", "Crestas: pliegues de la membrana interna, ahí se produce el ATP", [94, 36], 3);
  label("adn", "ADN propio", "ADN mitocondrial propio", [-20, -4], 4);
  label("ribosomas", "Ribosomas", "Ribosomas propios", [54, -8], 5);
  return finish(shapes, labels);
}

/** The double helix: two sugar-phosphate backbones that cross with depth (the nearer half is thicker and drawn over the base pairs), joined by base pairs (A–T, G–C). */
export function dnaStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  const x0 = -180;
  const x1 = 180;
  const turns = 2.2;
  const amp = 46;
  const angle = (x: number, phase: number) => ((x - x0) / (x1 - x0)) * turns * Math.PI * 2 + phase;
  const at = (x: number, phase: number): number => f(Math.sin(angle(x, phase)) * amp);
  // A strand is cut where it passes from the near half to the far half; each piece is its own path with its own depth.
  const pieces = (phase: number): Array<{ d: string; near: boolean; from: number; to: number }> => {
    const out: Array<{ d: string; near: boolean; from: number; to: number }> = [];
    let current: string[] = [];
    let near = Math.cos(angle(x0, phase)) > 0;
    let start = x0;
    for (let x = x0; x <= x1; x += 4) {
      const isNear = Math.cos(angle(x, phase)) > 0;
      if (isNear !== near) { out.push({ d: current.join(" "), near, from: start, to: x }); current = [`M ${x - 4} ${at(x - 4, phase)}`]; near = isNear; start = x - 4; }
      current.push(`${current.length ? "L" : "M"} ${x} ${at(x, phase)}`);
    }
    out.push({ d: current.join(" "), near, from: start, to: x1 });
    return out;
  };
  const box: [number, number, number, number] = [x0 - 6, -amp - 8, x1 + 6, amp + 8];
  const strands = [0, Math.PI].map((phase, strand) => pieces(phase).map((piece, k) => ({ ...piece, id: "hebra-" + (strand + 1) + "-" + k })));
  // 1 — the far halves first (thin and light), then the base pairs, then the near halves over everything
  strands.forEach((list) => list.filter((piece) => !piece.near).forEach((piece) => add(S.path(piece.id, "esqueleto", "dna", 1, { d: piece.d, box }, { width: 4.2 }))));
  const pairs = 22;
  for (let k = 0; k < pairs; k += 1) {
    const x = x0 + 8 + (k * (x1 - x0 - 16)) / (pairs - 1);
    const ya = at(x, 0);
    const yb = at(x, Math.PI);
    const mid = f((ya + yb) / 2);
    add(S.line("par-a-" + k, "bases", "base", 2, x, ya, x, mid, { width: 4.4 }), S.line("par-b-" + k, "bases", "basepair", 2, x, mid, x, yb, { width: 4.4 }));
  }
  strands.forEach((list) => list.filter((piece) => piece.near).forEach((piece) => add(S.path(piece.id, "esqueleto", "dna", 3, { d: piece.d, box }, { width: 8.4 }))));
  // 2 — one full turn, marked under the helix
  const turnW = (x1 - x0) / turns;
  add(S.path("giro", "giro", "plate", 4, { d: `M ${f(x0)} ${amp + 22} V ${amp + 30} H ${f(x0 + turnW)} V ${amp + 22}`, box: [x0 - 2, amp + 20, x0 + turnW + 2, amp + 32] }, { width: 2.4 }));
  const px = x0 + 8 + (9 * (x1 - x0 - 16)) / (pairs - 1);
  // 5 — one nucleotide pair, drawn over the helix so the student can zoom into it: phosphate + sugar on each backbone and the base
  // pair between them (A with T: two hydrogen bonds). Same position as the labelled rung, so zooming lands on a real rung.
  {
    const ya = at(px, 0);
    const yb = at(px, Math.PI);
    const mid = f((ya + yb) / 2);
    const sign = yb > ya ? 1 : -1;
    add(
      S.ellipse("nucleotido-fosfato-a", "nucleotido", "lysosome", 5, px, ya, 6.5, 6.5, { width: 2 }),
      S.ellipse("nucleotido-fosfato-b", "nucleotido", "lysosome", 5, px, yb, 6.5, 6.5, { width: 2 }),
      S.ellipse("nucleotido-azucar-a", "nucleotido", "myelin", 5, px, f(ya + sign * 13), 5.5, 5.5, { width: 2 }),
      S.ellipse("nucleotido-azucar-b", "nucleotido", "myelin", 5, px, f(yb - sign * 13), 5.5, 5.5, { width: 2 }),
      S.line("nucleotido-base-a", "nucleotido", "base", 5, px, f(ya + sign * 19), px, f(mid - sign * 3), { width: 9 }),
      S.line("nucleotido-base-t", "nucleotido", "basepair", 5, px, f(mid + sign * 3), px, f(yb - sign * 19), { width: 9 }),
      S.line("nucleotido-puente-1", "nucleotido", "plate", 5, px - 6, f(mid - 1), px + 6, f(mid - 1), { width: 1.6 }),
      S.line("nucleotido-puente-2", "nucleotido", "plate", 5, px - 6, f(mid + 1), px + 6, f(mid + 1), { width: 1.6 }),
    );
    label("nucleotido", "Nucleótido", "Nucleótido: fosfato, azúcar y base; aquí A con T, unidas por dos puentes de hidrógeno", [px, ya], 5);
  }
  label("esqueleto", "Esqueleto", "Esqueleto de azúcar y fosfato", [x0 + 60, at(x0 + 60, 0)], 1);
  label("bases", "Pares de bases", "Pares de bases: A con T, G con C", [px, (at(px, 0) + at(px, Math.PI)) / 2 + 6], 2);
  label("esqueleto", "Hebra opuesta", "Hebra complementaria: corre en sentido contrario", [x1 - 60, at(x1 - 60, Math.PI)], 2);
  label("giro", "Un giro", "Un giro completo: unos 10 pares de bases", [x0 + turnW / 2, amp + 30], 4);
  return finish(shapes, labels);
}

/** From the thread to the chromosome: DNA around histones (nucleosomes), the coiled fibre, and the condensed chromosome with two chromatids. */
export function chromosomeStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  // 1 — beads on a string: nucleosomes (histone core + DNA wrapped twice)
  add(S.path("hilo", "adn", "dna", 1, { d: "M -250 40 C -226 40 -214 14 -190 14 S -158 56 -132 56 S -104 24 -78 30", box: [-252, 8, -76, 62] }, { width: 2.6 }));
  [[-214, 24], [-168, 34], [-122, 44], [-92, 28]].forEach(([x, y], k) => {
    add(S.ellipse("histona-" + k, "nucleosomas", "chromatid", 1, x, y, 15, 15, { width: 2.2 }), S.ellipse("histona-nucleo-" + k, "nucleosomas", "centriole", 1, x, y, 7, 7, { width: 1.6 }));
    add(S.ellipse("adn-vuelta-" + k, "nucleosomas", "dna", 1, x, y, 18, 18, { width: 2 }));
  });
  // 2 — the coiled fibre: a spring
  const coil: string[] = [];
  for (let k = 0; k < 10; k += 1) coil.push(`${k === 0 ? "M" : "S"} ${f(-48 + k * 11)} ${k % 2 ? -26 : 26} ${f(-42 + k * 11)} 0`);
  add(S.path("fibra", "fibra", "dna", 2, { d: "M -54 0 " + Array.from({ length: 10 }, (_, k) => `C ${f(-50 + k * 11)} ${-34} ${f(-40 + k * 11)} ${34} ${f(-44 + k * 11 + 11)} 0`).join(" "), box: [-58, -36, 66, 36] }, { pose: { x: -8, y: 0 }, width: 6 }));
  add(S.path("fibra-brillo", "fibra", "gloss", 2, { d: "M -54 0 " + Array.from({ length: 10 }, (_, k) => `C ${f(-50 + k * 11)} ${-34} ${f(-40 + k * 11)} ${34} ${f(-44 + k * 11 + 11)} 0`).join(" "), box: [-58, -36, 66, 36] }, { pose: { x: -8, y: 0 }, width: 0 }));
  // 3 — the condensed chromosome: two chromatids joined at the centromere, telomeres at the tips
  add(S.path("cromatida-1", "cromatidas", "chromatid", 3, capsule(80, 27), { pose: { x: 174, y: 0, rot: 5 }, closed: true, width: 2.6 }), S.path("cromatida-2", "cromatidas", "chromatid", 3, capsule(80, 27), { pose: { x: 198, y: 0, rot: -5 }, closed: true, width: 2.6 }));
  add(S.ellipse("centromero", "centromero", "kinetochore", 3, 186, 0, 7, 7));
  [[174, -78], [198, -78], [174, 78], [198, 78]].forEach(([x, y], k) => add(S.ellipse("telomero-" + k, "telomeros", "plate", 3, x, y, 8, 6, { width: 3 })));
  // arrows that say "gets wound up into": DNA → fibre → chromosome
  add(S.path("flecha-1", "fibra", "plate", 2, { d: "M -66 -46 H -40 M -48 -52 L -40 -46 L -48 -40", box: [-68, -54, -38, -38] }, { width: 2.4 }), S.path("flecha-2", "cromatidas", "plate", 3, { d: "M 76 -46 H 102 M 94 -52 L 102 -46 L 94 -40", box: [74, -54, 104, -38] }, { width: 2.4 }));
  add(S.ellipse("margen-c", "margen", "gloss", 3, 250, 0, 1, 1), S.ellipse("margen-d", "margen", "gloss", 1, -272, 0, 1, 1));
  label("adn", "ADN", "ADN: la molécula con la información", [-190, 14], 1);
  label("nucleosomas", "Nucleosoma", "Nucleosoma: ADN enrollado en histonas", [-122, 44], 1);
  label("fibra", "Fibra", "Fibra de cromatina enrollada", [-52, -2], 2);
  label("cromatidas", "Cromátida", "Cromátida: una de las dos copias idénticas", [174, -40], 3);
  label("centromero", "Centrómero", "Centrómero: une las dos cromátidas", [186, 0], 3);
  label("telomeros", "Telómero", "Telómero: protege los extremos", [198, -78], 3);
  return finish(shapes, labels);
}

/** The neuron: dendrites that branch, soma with nucleus, a long axon wrapped in myelin with nodes of Ranvier, and terminal buttons. */
export function neuronStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  const branch = (x: number, y: number, dx: number, dy: number, depth: number): string => {
    const x2 = x + dx;
    const y2 = y + dy;
    const own = `M ${f(x)} ${f(y)} Q ${f(x + dx * 0.45)} ${f(y + dy * 0.9)} ${f(x2)} ${f(y2)}`;
    if (depth === 0) return own;
    return own + " " + branch(x2, y2, dx * 0.72, dy * 0.62 - 12, depth - 1) + " " + branch(x2, y2, dx * 0.7, dy * 0.7 + 22, depth - 1);
  };
  // 1 — dendrites (left)
  const dend = [branch(-130, -22, -56, -38, 2), branch(-134, 2, -84, 2, 2), branch(-130, 24, -52, 36, 2)].join(" ");
  add(S.path("dendritas", "dendritas", "neuron", 1, { d: dend, box: [-300, -140, -120, 150] }, { width: 5.2 }));
  // 2 — soma with nucleus
  add(S.path("soma", "soma", "neuron", 2, { d: "M -134 -40 C -128 -72 -70 -82 -44 -56 C -16 -36 -18 30 -46 54 C -76 78 -130 66 -136 30 C -142 8 -140 -20 -134 -40 Z", box: [-144, -84, -12, 80] }, { closed: true, width: 3 }));
  add(S.ellipse("nucleo-neurona", "nucleo", "nucleus", 2, -84, -2, 24, 22, { width: 2.4 }), S.ellipse("nucleolo-neurona", "nucleo", "nucleolus", 2, -78, -6, 8, 8, { width: 1.6 }));
  add(S.ellipse("brillo-soma", "soma", "gloss", 2, -92, -56, 22, 6, { pose: { x: 0, y: 0, rot: -18 } }));
  // 3 — axon hillock + axon (a long thin line to the right)
  add(S.path("axon", "axon", "neuron", 3, { d: "M -28 0 C -12 -4 0 -2 14 0 H 326", box: [-30, -6, 328, 6] }, { width: 5 }));
  // 4 — myelin sheaths (segments) with nodes of Ranvier between them
  [[18, 76], [108, 76], [198, 76], [288, 40]].forEach(([x, w], k) => {
    const x2 = x + w - 4;
    add(S.path("mielina-" + k, "mielina", "myelin", 4, { d: `M ${x + 10} -15 H ${x2 - 10} Q ${x2 + 4} -15 ${x2 + 4} 0 Q ${x2 + 4} 15 ${x2 - 10} 15 H ${x + 10} Q ${x - 4} 15 ${x - 4} 0 Q ${x - 4} -15 ${x + 10} -15 Z`, box: [x - 6, -17, x2 + 6, 17] }, { closed: true, width: 2.2 }));
  });
  // 5 — terminal branches with synaptic buttons
  add(S.path("terminales", "terminales", "neuron", 5, { d: "M 326 0 Q 350 -12 372 -34 M 326 0 Q 352 2 376 4 M 326 0 Q 350 14 372 40", box: [322, -48, 380, 50] }, { width: 3.6 }));
  [[374, -36], [380, 4], [374, 42]].forEach(([x, y], k) => add(S.ellipse("boton-" + k, "terminales", "neuron", 5, x, y, 9, 9, { width: 2.2 })));
  label("dendritas", "Dendritas", "Dendritas: reciben los mensajes", [-186, -30], 1);
  label("soma", "Cuerpo celular", "Cuerpo celular (soma)", [-70, 44], 2);
  label("nucleo", "Núcleo", "Núcleo de la neurona", [-84, -2], 2);
  label("axon", "Axón", "Axón: lleva el impulso eléctrico", [-8, -1], 3);
  label("mielina", "Mielina", "Vaina de mielina: aísla y acelera el impulso", [140, -15], 4);
  label("terminales", "Terminales", "Terminales: entregan el mensaje a otra célula", [374, 42], 5);
  return finish(shapes, labels);
}

/** The plasma membrane, fluid-mosaic style: phospholipid bilayer, channel protein, peripheral protein, cholesterol and a glycoprotein. */
export function membraneStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  const x0 = -200;
  const step = 22;
  const count = 18;
  const gaps = new Set([7, 8, 9]);
  const top = -34;
  const bottom = 34;
  // 1 — phospholipids: round hydrophilic head + two wavy hydrophobic tails, top layer facing out, bottom layer facing in
  for (let k = 0; k < count; k += 1) {
    if (gaps.has(k)) continue;
    const x = x0 + k * step;
    add(S.path("cola-s-" + k, "colas", "lipid", 1, { d: `M ${x - 4} ${top + 8} q -4 10 0 20 t 0 14 M ${x + 4} ${top + 8} q 4 10 0 20 t 0 14`, box: [x - 10, top + 6, x + 10, top + 46] }, { width: 2 }));
    add(S.path("cola-i-" + k, "colas", "lipid", 1, { d: `M ${x - 4} ${bottom - 8} q -4 -10 0 -20 t 0 -14 M ${x + 4} ${bottom - 8} q 4 -10 0 -20 t 0 -14`, box: [x - 10, bottom - 46, x + 10, bottom - 6] }, { width: 2 }));
  }
  for (let k = 0; k < count; k += 1) {
    if (gaps.has(k)) continue;
    const x = x0 + k * step;
    add(S.ellipse("cabeza-s-" + k, "cabezas", "membrane", 1, x, top, 9.5, 9.5, { width: 2.2 }), S.ellipse("cabeza-i-" + k, "cabezas", "membrane", 1, x, bottom, 9.5, 9.5, { width: 2.2 }));
  }
  // 2 — channel protein spanning both layers (two halves, a pore between them)
  const cx = x0 + 8 * step;
  add(S.path("canal-izq", "canal", "protein", 2, { d: `M ${cx - 36} ${top - 18} Q ${cx - 40} 0 ${cx - 36} ${bottom + 18} H ${cx - 10} Q ${cx - 16} 0 ${cx - 10} ${top - 18} Z`, box: [cx - 42, top - 20, cx - 8, bottom + 20] }, { closed: true, width: 2.4 }));
  add(S.path("canal-der", "canal", "protein", 2, { d: `M ${cx + 36} ${top - 18} Q ${cx + 40} 0 ${cx + 36} ${bottom + 18} H ${cx + 10} Q ${cx + 16} 0 ${cx + 10} ${top - 18} Z`, box: [cx + 8, top - 20, cx + 42, bottom + 20] }, { closed: true, width: 2.4 }));
  // 3 — cholesterol between the tails
  [[x0 + 3 * step + 11, 0], [x0 + 13 * step + 11, 4], [x0 + 16 * step + 11, -3]].forEach(([x, y], k) => add(S.path("colesterol-" + k, "colesterol", "mitochondria", 3, { d: "M -8 -7 L 0 -11 L 8 -7 L 8 3 L 0 7 L -8 3 Z M 8 -2 L 17 -1", box: [-10, -13, 19, 9] }, { pose: { x, y, rot: k * 20 - 20 }, closed: false, width: 2 })));
  // 4 — peripheral protein inside, glycoprotein outside (a protein with a branched carbohydrate chain)
  add(S.ellipse("proteina-perif", "proteina-periferica", "protein", 4, x0 + 12 * step, bottom + 28, 22, 13, { width: 2.2 }));
  const gx = x0 + 14.5 * step;
  add(S.path("glicoproteina", "glicoproteina", "protein", 4, { d: `M ${gx - 8} ${top - 8} Q ${gx - 12} ${top - 30} ${gx - 6} ${top - 38} Q ${gx + 6} ${top - 38} ${gx + 8} ${top - 8} Z`, box: [gx - 14, top - 40, gx + 10, top - 6] }, { closed: true, width: 2.2 }));
  add(S.path("glucidos", "glicoproteina", "lipid", 4, { d: `M ${gx} ${top - 38} V ${top - 52} M ${gx} ${top - 46} L ${gx - 10} ${top - 56} M ${gx} ${top - 46} L ${gx + 10} ${top - 56}`, box: [gx - 12, top - 58, gx + 12, top - 36] }, { width: 3 }));
  add(S.ellipse("glucido-1", "glicoproteina", "lysosome", 4, gx - 11, top - 58, 4.5, 4.5, { width: 1.6 }), S.ellipse("glucido-2", "glicoproteina", "lysosome", 4, gx + 11, top - 58, 4.5, 4.5, { width: 1.6 }));
  // 5 — the two sides of the membrane, named by arrows of text-less guides (dashed lines)
  add(S.line("lado-ext", "exterior", "plate", 5, x0 - 6, top - 62, x0 + count * step - 6, top - 62, { dashed: true, width: 1.4 }), S.line("lado-int", "interior", "plate", 5, x0 - 6, bottom + 50, x0 + count * step - 6, bottom + 50, { dashed: true, width: 1.4 }));
  // breathing room around the drawing, so numbered markers on a narrow column stay inside the canvas
  add(S.ellipse("margen-a", "margen", "gloss", 5, x0 - 30, top - 80, 1, 1), S.ellipse("margen-b", "margen", "gloss", 5, x0 + count * step + 30, bottom + 76, 1, 1));
  label("cabezas", "Cabezas", "Cabezas: aman el agua (hidrofílicas)", [x0 + 12 * step, top], 1);
  label("colas", "Colas", "Colas: rehúyen el agua (hidrofóbicas)", [x0 + 4 * step, top + 28], 1);
  label("canal", "Proteína canal", "Proteína de canal: deja pasar sustancias", [cx + 24, -14], 2);
  label("colesterol", "Colesterol", "Colesterol: da firmeza a la membrana", [x0 + 13 * step + 11, 4], 3);
  label("proteina-periferica", "Proteína periférica", "Proteína periférica (cara interna)", [x0 + 12 * step, bottom + 28], 4);
  label("glicoproteina", "Proteína con glúcidos", "Glicoproteína: identifica a la célula", [gx, top - 24], 4);
  label("exterior", "Exterior", "Exterior de la célula", [x0 + 1 * step, top - 62], 5);
  label("interior", "Citoplasma", "Interior: citoplasma", [x0 + 4 * step, bottom + 50], 5);
  return finish(shapes, labels);
}

type StructureKind = "nucleus" | "mitochondria" | "dna" | "chromosome" | "neuron" | "membrane" | "circuit" | "wave" | "atom" | "molecule" | "vector" | "pythagoras" | "timeline" | "argument";
const STRUCTURES: Record<StructureKind, { build: (items: readonly string[]) => Build; title: string }> = {
  nucleus: { build: nucleusStage, title: "El núcleo" },
  mitochondria: { build: mitochondrionStage, title: "La mitocondria" },
  dna: { build: dnaStage, title: "ADN: la doble hélice" },
  chromosome: { build: chromosomeStage, title: "Del ADN al cromosoma" },
  neuron: { build: neuronStage, title: "La neurona" },
  membrane: { build: membraneStage, title: "Membrana celular" },
  circuit: { build: circuitStage, title: "Circuito eléctrico en serie" },
  wave: { build: waveStage, title: "Partes de una onda" },
  atom: { build: atomStage, title: "El átomo" },
  molecule: { build: moleculeStage, title: "La molécula de agua" },
  vector: { build: vectorStage, title: "Suma de vectores" },
  pythagoras: { build: pythagorasStage, title: "Teorema de Pitágoras" },
  timeline: { build: timelineStage, title: "Línea de tiempo" },
  argument: { build: argumentStage, title: "Mapa del argumento" },
};
const CIRCUIT_TITLES = ["Circuito cerrado: hay corriente", "Circuito abierto: no hay corriente"];
export function structureScene(kind: StructureKind, frame: SciFrame, items: readonly string[] = []): SciScene {
  const { build, title } = STRUCTURES[kind];
  const named = kind === "circuit" ? CIRCUIT_TITLES[items.some((item) => /^abierto$/i.test(item)) ? 1 : 0] : title;
  return composeStage(build(items), unionBox([stageBox(build(items))]), named, frame);
}


// ── other subjects: physics, chemistry, mathematics, social studies, critical reading ──
// The same engine, the same palette and shading: only the geometry changes. A
// request may carry `items` (short phrases from the tutor) for the recipes whose
// content is the student's topic (a timeline of events, an argument's parts).
const clip = (text: string, max: number) => (text.length > max ? text.slice(0, max - 1) + "…" : text);

/**
 * A series circuit: battery, switch, resistor and bulb. Conventional current leaves the + terminal (top of the battery) and goes
 * clockwise (+ → resistor → bulb → switch → −); electrons move the other way. `items: ["abierto"]` draws the switch open: no
 * current, the bulb off. Closed, the current is a flow of dashes that the renderer animates (still frames show it static).
 */
export function circuitStage(items: readonly string[] = []): Build {
  const open = items.some((item) => /^abierto$/i.test(item));
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...list: SciShape[]) => shapes.push(...list);
  const label = labeller(labels);
  // Wires: a closed loop, or the same loop broken at the switch (the gap is real: nothing connects the two ends).
  add(S.path("cable", "cable", "wall", 1, { d: open ? "M -28 76 H -130 V -76 H 130 V 76 H 28" : "M -130 -76 H 130 V 76 H -130 Z", box: [-132, -78, 132, 78] }, { width: 4 }));
  // Battery on the left: + terminal (with its cap) on top, − terminal at the bottom.
  add(S.path("borne-mas", "pila", "myelin", 2, { d: "M -138 -34 H -122 V -28 H -138 Z", box: [-138, -34, -122, -28] }, { closed: true, width: 2.2 }), S.path("pila", "pila", "myelin", 2, { d: "M -148 -28 H -112 V 30 H -148 Z", box: [-149, -29, -111, 31] }, { closed: true, width: 2.6 }));
  add(S.text("pila-mas", "pila", "kinetochore", 2, -130, -13, "+", 27), S.text("pila-menos", "pila", "kinetochore", 2, -130, 15, "−", 27));
  add(S.path("resistencia", "resistencia", "dna", 3, { d: "M -42 -76 L -35 -89 L -21 -63 L -7 -89 L 7 -63 L 21 -89 L 35 -63 L 42 -76", box: [-43, -91, 43, -61] }, { width: 4.4 }));
  // Bulb on the right wire: it only shines while current passes.
  add(S.ellipse("bombillo", "bombillo", open ? "neuron" : "myelin", 4, 130, 0, 24, 24, { width: 2.8 }), S.path("filamento", "bombillo", "kinetochore", 4, { d: "M 130 -24 V -8 L 122 -3 L 138 3 L 130 8 V 24", box: [121, -24, 139, 24] }, { width: 2.2 }));
  if (!open) add(S.path("rayos", "bombillo", "dna", 4, { d: "M 158 -16 L 170 -23 M 161 0 H 175 M 158 16 L 170 23", box: [157, -24, 176, 24] }, { width: 3 }));
  // Switch at the bottom: the blade closes the gap, or is raised away from the right terminal.
  add(S.path("interruptor", "interruptor", "plate", 5, { d: open ? "M -28 76 L 20 44" : "M -28 76 L 28 76", box: open ? [-30, 42, 22, 78] : [-30, 72, 30, 80] }, { width: 5.4 }), S.ellipse("borne-1", "interruptor", "ribosome", 5, -28, 76, 5.4, 5.4), S.ellipse("borne-2", "interruptor", "ribosome", 5, 28, 76, 5.4, 5.4));
  if (!open) {
    const head = (x: number, y: number, dx: number, dy: number, k = 10) => `M ${x - dx * k - dy * k * 0.7} ${y - dy * k - dx * k * 0.7} L ${x} ${y} L ${x - dx * k + dy * k * 0.7} ${y - dy * k + dx * k * 0.7}`;
    // Conventional current: on the wire, leaves + and returns to − (top →, right ↓, bottom ←, left ↑). Never drawn over a component.
    add(S.path("flujo", "corriente", "mitochondria", 6, { d: "M -130 -34 V -76 H -42 M 42 -76 H 130 V -24 M 130 24 V 76 H 28 M -28 76 H -130 V 30", box: [-132, -78, 132, 78] }, { width: 4, flow: "fwd" }));
    add(S.path("corriente", "corriente", "mitochondria", 6, { d: [head(-74, -76, 1, 0), head(94, -76, 1, 0), head(130, -44, 0, 1), head(130, 56, 0, 1), head(70, 76, -1, 0), head(-86, 76, -1, 0), head(-130, 46, 0, -1)].join(" "), box: [-139, -85, 139, 85] }, { width: 4.4 }));
    // Electrons: their own inner track, − → + through the wire. The path runs that way (left ↓, bottom →, right ↑, top ←) and so does the flow.
    add(S.path("electrones", "electrones", "nucleus", 7, { d: "M -96 -48 V 48 H 92 V -48 Z", box: [-98, -50, 94, 50] }, { width: 6, flow: "electrons" }));
    add(S.path("electrones-sentido", "electrones", "nucleus", 7, { d: [head(-96, 8, 0, 1), head(6, 48, 1, 0), head(92, -8, 0, -1), head(-6, -48, -1, 0)].join(" "), box: [-104, -56, 100, 56] }, { width: 4 }));
  }
  label("pila", "Pila", "Pila: borne + arriba y borne − abajo", [-148, 6], 2);
  label("resistencia", "Resistencia", "Resistencia: limita la corriente", [7, -72], 3);
  label("bombillo", open ? "Bombillo apagado" : "Bombillo encendido", open ? "Bombillo apagado: no pasa corriente" : "Bombillo: transforma energía eléctrica en luz y calor", [146, 0], 4);
  label("interruptor", open ? "Interruptor abierto" : "Interruptor cerrado", open ? "Interruptor abierto: el circuito está roto" : "Interruptor cerrado: completa el camino", [open ? 20 : 28, open ? 44 : 76], 5);
  if (!open) {
    label("corriente", "Corriente +→−", "Corriente convencional, en rojo: por el cable va del borne + al −", [-86, -76], 6);
    label("electrones", "Electrones −→+", "Electrones, en azul: por el cable van del borne − al +", [-96, 34], 7);
  }
  return finish(shapes, labels);
}

/** A transverse wave with its crest, trough, amplitude and wavelength drawn on it. */
export function waveStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  const x0 = -200;
  const x1 = 200;
  const A = 50;
  const L = 160;
  const y = (x: number) => f(-A * Math.sin(((x - x0) / L) * Math.PI * 2));
  const pts: string[] = [];
  for (let x = x0; x <= x1; x += 4) pts.push(`${x === x0 ? "M" : "L"} ${x} ${y(x)}`);
  add(S.line("eje", "equilibrio", "plate", 1, x0 - 10, 0, x1 + 10, 0, { dashed: true, width: 1.8 }));
  add(S.path("onda", "onda", "neuron", 2, { d: pts.join(" "), box: [x0 - 2, -A - 4, x1 + 2, A + 4] }, { width: 6 }));
  const cx = x0 + L / 4;
  add(S.ellipse("cresta", "cresta", "mitochondria", 3, cx, -A, 8, 8, { width: 2.4 }), S.ellipse("valle", "valle", "mitochondria", 3, x0 + (3 * L) / 4, A, 8, 8, { width: 2.4 }));
  add(S.path("amplitud", "amplitud", "kinetochore", 4, { d: `M ${cx + 22} 0 V ${-A} M ${cx + 16} ${-A + 8} L ${cx + 22} ${-A} L ${cx + 28} ${-A + 8} M ${cx + 16} -8 L ${cx + 22} 0 L ${cx + 28} -8`, box: [cx + 12, -A - 2, cx + 32, 2] }, { width: 2.4 }));
  add(S.path("longitud", "longitud", "base", 5, { d: `M ${cx} ${A + 34} H ${cx + L} M ${cx + 8} ${A + 28} L ${cx} ${A + 34} L ${cx + 8} ${A + 40} M ${cx + L - 8} ${A + 28} L ${cx + L} ${A + 34} L ${cx + L - 8} ${A + 40}`, box: [cx - 2, A + 26, cx + L + 2, A + 42] }, { width: 2.4 }));
  add(S.ellipse("margen-w", "margen", "gloss", 5, 0, A + 98, 1, 1), S.ellipse("margen-w2", "margen", "gloss", 1, 0, -A - 24, 1, 1));
  label("onda", "Onda", "Onda: una perturbación que viaja", [x0 + 20, y(x0 + 20)], 2);
  label("cresta", "Cresta", "Cresta: el punto más alto", [cx, -A], 3);
  label("valle", "Valle", "Valle: el punto más bajo", [x0 + (3 * L) / 4, A], 3);
  label("amplitud", "Amplitud", "Amplitud: altura desde el equilibrio", [cx + 22, -A / 2], 4);
  label("longitud", "Longitud de onda", "Longitud de onda: distancia entre dos crestas", [cx + L / 2, A + 34], 5);
  return finish(shapes, labels);
}

/** A carbon-like atom (Bohr model): nucleus of protons and neutrons, two electron shells with electrons. */
export function atomStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  add(S.ellipse("capa-2", "capas", "envelope", 1, 0, 0, 104, 104, { width: 2.2, dashed: true }), S.ellipse("capa-1", "capas", "envelope", 1, 0, 0, 62, 62, { width: 2.2, dashed: true }));
  const nuc: Array<[number, number, "p" | "n"]> = [[-9, -8, "p"], [9, -8, "n"], [-14, 6, "n"], [2, 3, "p"], [16, 8, "p"], [-4, 16, "n"]];
  nuc.forEach(([x, y, kind], k) => add(S.ellipse("nucleon-" + k, kind === "p" ? "protones" : "neutrones", kind === "p" ? "mitochondria" : "nucleus", 2, x, y, 11, 11, { width: 2 })));
  ring(0, 0, 62, 62, 2, 0.5).forEach(([x, y], k) => add(S.ellipse("e1-" + k, "electrones", "centriole", 3, x, y, 6.5, 6.5, { width: 2 })));
  ring(0, 0, 104, 104, 4, 0.2).forEach(([x, y], k) => add(S.ellipse("e2-" + k, "electrones", "centriole", 3, x, y, 6.5, 6.5, { width: 2 })));
  const e0 = ring(0, 0, 104, 104, 4, 0.2)[0];
  label("protones", "Protones", "Protones: carga positiva, dentro del núcleo", [-9, -8], 2);
  label("neutrones", "Neutrones", "Neutrones: sin carga, dentro del núcleo", [9, -8], 2);
  label("capas", "Capas", "Capas de energía: órbitas de los electrones", ellipsePoint(62, 62, 200), 1);
  label("electrones", "Electrones", "Electrones: carga negativa, giran alrededor", [e0[0], e0[1]], 3);
  return finish(shapes, labels);
}

/** The water molecule: one oxygen, two hydrogens with covalent bonds, and the partial charges that make it polar. */
/** H–O–H angle of water in the gas phase, degrees. */
export const WATER_ANGLE = 104.5;
export function moleculeStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  // Oxygen at the origin; each hydrogen at half the angle from the downward axis, at the same bond length.
  const half = ((WATER_ANGLE / 2) * Math.PI) / 180;
  const BOND = 112;
  const at = (radius: number, angle: number): [number, number] => [f(radius * Math.sin(angle)), f(radius * Math.cos(angle))];
  const h1 = at(BOND, -half), h2 = at(BOND, half);
  add(S.line("enlace-1", "enlaces", "base", 1, 0, 0, h1[0], h1[1], { width: 9 }), S.line("enlace-2", "enlaces", "base", 1, 0, 0, h2[0], h2[1], { width: 9 }));
  add(S.ellipse("oxigeno", "oxigeno", "mitochondria", 2, 0, 0, 46, 46, { width: 3 }), S.ellipse("hidrogeno-1", "hidrogenos", "nucleus", 2, h1[0], h1[1], 31, 31, { width: 3 }), S.ellipse("hidrogeno-2", "hidrogenos", "nucleus", 2, h2[0], h2[1], 31, 31, { width: 3 }));
  add(S.text("simbolo-o", "oxigeno", "kinetochore", 2, -8, 2, "O", 40), S.text("simbolo-h1", "hidrogenos", "kinetochore", 2, h1[0] - 8, h1[1] + 2, "H", 29), S.text("simbolo-h2", "hidrogenos", "kinetochore", 2, h2[0] - 8, h2[1] + 2, "H", 29));
  // Two lone pairs on the side of oxygen away from the hydrogens: two dots each, touching the atom they belong to.
  for (const side of [-1, 1] as const) {
    const angle = Math.PI + side * ((52 * Math.PI) / 180);
    const [cx, cy] = at(57, angle);
    const tangent = [Math.cos(angle), -Math.sin(angle)];
    for (const k of [-1, 1] as const) add(S.ellipse("par-" + (side < 0 ? "d" : "i") + (k < 0 ? "1" : "2"), "pares-libres", "kinetochore", 3, f(cx + tangent[0] * 8 * k), f(cy + tangent[1] * 8 * k), 4.6, 4.6));
  }
  // The partial charge is written ON the atom that has it.
  add(S.text("delta-o", "cargas", "chromatid", 4, 21, -15, "δ−", 21), S.text("delta-h1", "cargas", "neuron", 4, h1[0] + 12, h1[1] - 11, "δ+", 16), S.text("delta-h2", "cargas", "neuron", 4, h2[0] + 12, h2[1] - 11, "δ+", 16));
  const [ax, ay] = at(70, half);
  add(S.path("angulo", "angulo", "plate", 5, { d: `M ${-ax} ${ay} A 70 70 0 0 0 ${ax} ${ay}`, box: [-ax, ay, ax, 70] }, { width: 2.4 }), S.text("angulo-valor", "angulo", "kinetochore", 5, 0, 86, "104,5°", 19));
  label("oxigeno", "Oxígeno (δ−)", "Oxígeno: atrae más los electrones; carga parcial negativa δ−", [34, 24], 2);
  label("hidrogenos", "Hidrógeno (δ+)", "Dos hidrógenos: carga parcial positiva δ+", [h2[0] + 20, h2[1] + 12], 2);
  label("enlaces", "Enlace covalente", "Dos enlaces covalentes O–H: cada uno comparte un par de electrones", [f(h1[0] * 0.55), f(h1[1] * 0.55)], 1);
  label("pares-libres", "Par de electrones libre", "Dos pares libres del oxígeno: empujan los enlaces y cierran el ángulo", [f(at(57, Math.PI + (52 * Math.PI) / 180)[0]), f(at(57, Math.PI + (52 * Math.PI) / 180)[1])], 3);
  return finish(shapes, labels);
}

/** Two vectors and their resultant (parallelogram rule), with the components of the resultant. */
export function vectorStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  const arrow = (id: string, part: string, role: SciRole, step: number, x1: number, y1: number, x2: number, y2: number, width: number): SciShape[] => {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const head = (da: number): string => `${f(x2 - 14 * Math.cos(a + da))} ${f(y2 - 14 * Math.sin(a + da))}`;
    return [S.path(id, part, role, step, { d: `M ${x1} ${y1} L ${x2} ${y2} M ${head(0.45)} L ${x2} ${y2} L ${head(-0.45)}`, box: [Math.min(x1, x2) - 10, Math.min(y1, y2) - 10, Math.max(x1, x2) + 10, Math.max(y1, y2) + 10] }, { width })];
  };
  add(S.line("eje-x", "ejes", "plate", 1, -40, 90, 220, 90, { width: 2 }), S.line("eje-y", "ejes", "plate", 1, -40, 90, -40, -100, { width: 2 }));
  add(...arrow("vector-a", "vector-a", "mitochondria", 2, -40, 90, 100, 90 - 10, 5), ...arrow("vector-b", "vector-b", "neuron", 2, -40, 90, 40, -50, 5));
  add(S.line("paralela-a", "paralelogramo", "base", 3, 40, -50, 180, -60, { dashed: true, width: 2 }), S.line("paralela-b", "paralelogramo", "base", 3, 100, 80, 180, -60, { dashed: true, width: 2 }));
  add(...arrow("resultante", "resultante", "kinetochore", 4, -40, 90, 180, -60, 6));
  add(S.line("componente-x", "componentes", "base", 5, -40, 100, 180, 100, { width: 3 }), S.line("componente-y", "componentes", "base", 5, 192, 90, 192, -60, { width: 3 }));
  label("vector-a", "Vector A", "Vector A: tiene magnitud y dirección", [40, 85], 2);
  label("vector-b", "Vector B", "Vector B", [0, 20], 2);
  label("resultante", "Resultante", "Resultante: la suma A + B (regla del paralelogramo)", [90, 15], 4);
  label("paralelogramo", "Lados paralelos", "Los lados paralelos completan la suma", [140, -55], 3);
  label("componentes", "Componentes", "Componentes: lo que avanza en x y en y", [192, 15], 5);
  return finish(shapes, labels);
}

/** A right triangle with the squares on its sides: a² + b² = c². */
export function pythagorasStage(): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = labeller(labels);
  const a = 90; // horizontal leg
  const b = 120; // vertical leg
  const c = Math.hypot(a, b);
  add(S.path("triangulo", "triangulo", "neuron", 1, { d: `M 0 0 H ${a} L 0 ${-b} Z`, box: [-2, -b - 2, a + 2, 2] }, { closed: true, width: 3 }));
  add(S.path("angulo-recto", "triangulo", "plate", 1, { d: "M 14 0 V -14 H 0", box: [-2, -16, 16, 2] }, { width: 2 }));
  add(S.path("cuadrado-a", "cuadrado-a", "mitochondria", 2, { d: `M 0 0 H ${a} V ${a} H 0 Z`, box: [-2, -2, a + 2, a + 2] }, { closed: true, width: 2.6 }));
  add(S.path("cuadrado-b", "cuadrado-b", "protein", 3, { d: `M 0 0 V ${-b} H ${-b} V 0 Z`, box: [-b - 2, -b - 2, 2, 2] }, { closed: true, width: 2.6 }));
  const ux = (-b) / c;
  const uy = (-a) / c; // outward normal of the hypotenuse (up-right)
  const nx = b / c;
  const ny = -a / c;
  add(S.path("cuadrado-c", "cuadrado-c", "myelin", 4, { d: `M ${a} 0 L 0 ${-b} L ${f(nx * c)} ${f(-b + ny * c)} L ${f(a + nx * c)} ${f(ny * c)} Z`, box: [-2, -b + ny * c - 2, a + nx * c + 2, 2] }, { closed: true, width: 2.6 }));
  void ux; void uy;
  label("triangulo", "Triángulo rectángulo", "Triángulo rectángulo: tiene un ángulo de 90°", [a / 2 - 8, -b / 3], 1);
  label("cuadrado-a", "a²", "a²: el cuadrado del cateto horizontal", [a / 2, a / 2], 2);
  label("cuadrado-b", "b²", "b²: el cuadrado del cateto vertical", [-b / 2, -b / 2], 3);
  label("cuadrado-c", "c²", "c²: el cuadrado de la hipotenusa, igual a a² + b²", [a / 2 + (nx * c) / 2, -b / 2 + (ny * c) / 2], 4);
  return finish(shapes, labels);
}

/** A timeline: an arrow, a dot per event, in the tutor's order. `items` are "año: hecho". */
export function timelineStage(items: readonly string[]): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...list: SciShape[]) => shapes.push(...list);
  const events = (items.length ? items : ["Antes", "Durante", "Después"]).slice(0, 6);
  const span = 400;
  add(S.path("linea", "linea", "plate", 1, { d: `M -220 0 H ${span - 180} M ${span - 192} -8 L ${span - 180} 0 L ${span - 192} 8`, box: [-222, -10, span - 178, 10] }, { width: 4 }));
  events.forEach((text, k) => {
    const x = events.length === 1 ? 0 : -190 + (k * (span - 40)) / (events.length - 1);
    add(S.ellipse("hito-" + k, "hito-" + k, k % 2 ? "protein" : "neuron", 2 + k, x, 0, 13, 13, { width: 3 }));
    add(S.line("tallo-" + k, "hito-" + k, "plate", 2 + k, x, k % 2 ? 14 : -14, x, k % 2 ? 40 : -40, { width: 2 }));
    labels.push({ part: "hito-" + k, text: clip(text, 26), long: clip(text, 90), anchor: [x, 0], side: x < 0 ? "left" : "right", step: 2 + k });
  });
  return { shapes, labels };
}

/** An argument map: the thesis on top, its supports below joined by arrows. `items[0]` is the thesis. */
export function argumentStage(items: readonly string[]): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...list: SciShape[]) => shapes.push(...list);
  const parts = (items.length ? items : ["Tesis", "Argumento 1", "Argumento 2"]).slice(0, 5);
  const [thesis, ...supports] = parts;
  add(S.path("tesis", "tesis", "myelin", 1, { d: "M -90 -92 H 90 Q 102 -92 102 -80 V -52 Q 102 -40 90 -40 H -90 Q -102 -40 -102 -52 V -80 Q -102 -92 -90 -92 Z", box: [-104, -94, 104, -38] }, { closed: true, width: 3 }));
  labels.push({ part: "tesis", text: clip(thesis, 26), long: "Tesis: " + clip(thesis, 90), anchor: [0, -66], side: "right", step: 1 });
  supports.forEach((text, k) => {
    const x = supports.length === 1 ? 0 : -170 + (k * 340) / (supports.length - 1);
    add(S.path("flecha-" + k, "apoyo-" + k, "plate", 2 + k, { d: `M ${x} 40 V 6 M ${x - 7} 14 L ${x} 6 L ${x + 7} 14`, box: [x - 9, 4, x + 9, 42] }, { width: 2.6 }));
    add(S.path("apoyo-" + k, "apoyo-" + k, k % 2 ? "protein" : "neuron", 2 + k, { d: `M ${x - 70} 44 H ${x + 70} V 92 H ${x - 70} Z`, box: [x - 72, 42, x + 72, 94] }, { closed: true, width: 2.6 }));
    labels.push({ part: "apoyo-" + k, text: clip(text, 26), long: "Argumento " + (k + 1) + ": " + clip(text, 90), anchor: [x, 68], side: x < 0 ? "left" : "right", step: 2 + k });
  });
  return finishItems(shapes, labels);
}
const finishItems = (shapes: SciShape[], labels: SciLabel[]): Build => ({ shapes, labels });

// ── validation ──────────────────────────────────────────────────────────────
export type SciProblem = {
  code: "duplicate-id" | "off-canvas" | "label-target" | "label-pointer" | "label-overlap" | "label-off-canvas" | "label-on-drawing" | "leader-crossing" | "marker-overlap"
    | "part-overlap" | "illegible" | "caption-overlap" | "cells-too-close" | "caption-on-drawing" | "too-small";
  detail: string;
};
const overlap = (a: [number, number, number, number], b: [number, number, number, number], margin = 0) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > margin && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > margin;
const cross = (p: [number, number], q: [number, number], r: [number, number], t: [number, number]) => {
  const side = (a: [number, number], b: [number, number], c: [number, number]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return side(p, q, r) * side(p, q, t) < 0 && side(r, t, p) * side(r, t, q) < 0;
};

/** Size, title and labels of the drawing in a cell of the scene. */
export const sceneArt = (scene: SciScene, index = 0): ArtMeta => { const meta = artMetaFor((index ? scene.art2 : scene.art)!, index ? undefined : scene.artRequest); return scene.view && !index ? { ...meta, w: scene.view[2], h: scene.view[3] } : meta; };
export function validateScene(scene: SciScene): SciProblem[] {
  const problems: SciProblem[] = [];
  const ids = new Set<string>();
  for (const item of scene.shapes) {
    if (ids.has(item.id)) problems.push({ code: "duplicate-id", detail: item.id });
    ids.add(item.id);
    const [l, t, r, b] = shapePxBox(scene, item);
    if (l < -1 || t < -1 || r > scene.w + 1 || b > scene.h + 1) problems.push({ code: "off-canvas", detail: item.id });
  }
  // Distinct organelles never overlap each other (their boxes, with a 2 px tolerance).
  const ORGANELLES = new Set<SciRole>(Object.values(STRUCTURES).some((entry) => entry.title === scene.title) || CIRCUIT_TITLES.includes(scene.title) ? [] : ["mitochondria", "er", "golgi", "lysosome", "vacuole", "chloroplast", "nucleus"]);
  const solids = new Map<string, [number, number, number, number]>();
  for (const item of scene.shapes) {
    if (!ORGANELLES.has(item.role) || (item.cell ?? 0) !== 0) continue;
    const key = item.part + (item.part === "mitocondrias" || item.part === "cloroplastos" || item.part === "lisosomas" ? ":" + item.id.replace(/-(crestas|)\d*$/, "").replace(/\D+$/, "") + item.id.match(/\d+$/)?.[0] : "");
    const [l, t, r, b] = shapePxBox(scene, item);
    const old = solids.get(key);
    solids.set(key, old ? [Math.min(old[0], l), Math.min(old[1], t), Math.max(old[2], r), Math.max(old[3], b)] : [l, t, r, b]);
  }
  const entries = [...solids.entries()];
  for (let i = 0; i < entries.length; i += 1) for (let j = i + 1; j < entries.length; j += 1) if (overlap(entries[i][1], entries[j][1], 2)) problems.push({ code: "part-overlap", detail: entries[i][0] + " / " + entries[j][0] });
  if (LABEL_FONT < 14) problems.push({ code: "illegible", detail: "font " + LABEL_FONT });
  const parts = new Set(scene.shapes.map((item) => item.part));
  if (!scene.art) for (const label of scene.labels) if (!parts.has(label.part)) problems.push({ code: "label-target", detail: label.part });
  const cell = scene.cells[0];
  // An illustrated piece occupies the box its markup declares; its own parts are checked against the markup in the tests.
  const drawing = scene.art ? ([cell.ox, cell.oy, cell.ox + sceneArt(scene).w * cell.s, cell.oy + sceneArt(scene).h * cell.s] as [number, number, number, number]) : unionBox(scene.shapes.map((item) => shapePxBox(scene, item)));

  // Each pointer must land ON the structure it names (box of that part, a few px of tolerance).
  for (const label of scene.labels) {
    const px: [number, number] = [cell.ox + label.anchor[0] * cell.s, cell.oy + label.anchor[1] * cell.s];
    if (scene.art) { if (px[0] < drawing[0] || px[0] > drawing[2] || px[1] < drawing[1] || px[1] > drawing[3]) problems.push({ code: "label-pointer", detail: label.text }); continue; }
    const own = scene.shapes.filter((item) => item.part === label.part).map((item) => shapePxBox(scene, item));
    if (!own.some((box) => px[0] >= box[0] - 8 && px[0] <= box[2] + 8 && px[1] >= box[1] - 8 && px[1] <= box[3] + 8)) problems.push({ code: "label-pointer", detail: label.text });
  }

  if (scene.mode === "inline") {
    const placed = placeLabels(scene);
    const boxes = placed.map((item) => ({ item, box: scene.tags ? [item.x, item.y, item.x + item.width, item.y + item.height] as [number, number, number, number] : [item.side === "left" ? item.x - item.width : item.x, item.y, item.side === "left" ? item.x : item.x + item.width, item.y + item.height] as [number, number, number, number] }));
    for (const { item, box } of boxes) {
      if (box[0] < 0 || box[2] > scene.w || box[1] < 0 || box[3] > scene.h) problems.push({ code: "label-off-canvas", detail: item.text });
      if (!scene.tags && overlap(box, drawing, -4)) problems.push({ code: "label-on-drawing", detail: item.text });
    }
    for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) if (overlap(boxes[i].box, boxes[j].box)) problems.push({ code: "label-overlap", detail: boxes[i].item.text + " / " + boxes[j].item.text });
    // Leader lines never cross each other.
    for (let i = 0; i < placed.length; i += 1) for (let j = i + 1; j < placed.length; j += 1) {
      if (cross(placed[i].anchorPx, placed[i].leaderTo, placed[j].anchorPx, placed[j].leaderTo)) problems.push({ code: "leader-crossing", detail: placed[i].text + " / " + placed[j].text });
    }
  } else {
    const legend = compactLegend(scene);
    for (const entry of legend) {
      if (entry.marker[0] < MARKER_R || entry.marker[0] > scene.w - MARKER_R || entry.marker[1] < MARKER_R || entry.marker[1] > scene.h - MARKER_R) problems.push({ code: "label-off-canvas", detail: entry.text });
    }
    for (let i = 0; i < legend.length; i += 1) for (let j = i + 1; j < legend.length; j += 1) {
      if (Math.hypot(legend[i].marker[0] - legend[j].marker[0], legend[i].marker[1] - legend[j].marker[1]) < MARKER_R * 2) problems.push({ code: "marker-overlap", detail: legend[i].text + " / " + legend[j].text });
    }
  }

  // The overview: cells apart from each other, captions inside the canvas and clear of the drawings.
  if (scene.cells.length > 1) {
    const artOf = (index: number) => (index === 0 ? scene.art : scene.art2);
    const cellBoxes = scene.cells.map((cell, index) => artOf(index) ? ([cell.ox, cell.oy, cell.ox + sceneArt(scene, index).w * cell.s, cell.oy + sceneArt(scene, index).h * cell.s] as [number, number, number, number]) : unionBox(scene.shapes.filter((item) => (item.cell ?? 0) === index).map((item) => shapePxBox(scene, item))));
    for (let i = 0; i < cellBoxes.length; i += 1) for (let j = i + 1; j < cellBoxes.length; j += 1) if (overlap(cellBoxes[i], cellBoxes[j], -12)) problems.push({ code: "cells-too-close", detail: i + 1 + " / " + (j + 1) });
    const captionBox = (c: { text: string; x: number; y: number }): [number, number, number, number] => [c.x - c.text.length * CHAR / 2, c.y - LABEL_FONT, c.x + c.text.length * CHAR / 2, c.y + 5];
    for (const c of scene.captions) {
      const box = captionBox(c);
      if (box[0] < 0 || box[2] > scene.w || box[3] > scene.h) problems.push({ code: "label-off-canvas", detail: c.text });
      if (cellBoxes.some((cellBox) => overlap(box, cellBox, 1))) problems.push({ code: "caption-on-drawing", detail: c.text });
    }
    for (let i = 0; i < scene.captions.length; i += 1) for (let j = i + 1; j < scene.captions.length; j += 1) if (overlap(captionBox(scene.captions[i]), captionBox(scene.captions[j]))) problems.push({ code: "caption-overlap", detail: scene.captions[i].text + " / " + scene.captions[j].text });
    for (const g of scene.groups ?? []) {
      const box: [number, number, number, number] = [g.x, g.y - LABEL_FONT, g.x + g.title.length * CHAR, g.y + 4];
      if (box[2] > scene.w) problems.push({ code: "label-off-canvas", detail: g.title });
      if (cellBoxes.some((cellBox) => overlap(box, cellBox, 1))) problems.push({ code: "caption-on-drawing", detail: g.title });
    }
    if (cellBoxes.some((box) => box[2] - box[0] < 80)) problems.push({ code: "too-small", detail: "overview cell narrower than 80 px" });
  } else if (drawing[2] - drawing[0] < Math.min(scene.w * 0.4, 200)) {
    problems.push({ code: "too-small", detail: "drawing " + Math.round(drawing[2] - drawing[0]) + " px wide" });
  }
  return problems;
}

// ── registry ────────────────────────────────────────────────────────────────
export type ScienceRequest = { kind: ScienceKind; stage?: MitosisStage; variant?: "animal" | "vegetal" | "compare"; step?: number; /** Short phrases from the tutor for the recipes built on the topic's own content (timeline, argument). */ items?: string[]; /** Draw the illustrated piece when there is one for this request (the board sets it; plain requests keep the generated drawing). */ art?: boolean; /** The tutor's own strokes (kind drawing, or over any drawing) and their title. */ ops?: DrawOp[]; title?: string; /** With art: how the piece teaches (see ArtReveal); with variant "compare" on kind cell, both cells side by side. */ reveal?: ArtReveal };
const RECIPES: Record<ScienceKind, (request: ScienceRequest, frame: SciFrame) => SciScene> = {
  // The illustrated scene is the board's `art`; without it a history request falls back to the plain timeline.
  history: (request, frame) => structureScene("timeline", frame, request.items),
  scene: (request, frame) => structureScene("timeline", frame, request.items),
  trench: (request, frame) => structureScene("timeline", frame, request.items),
  drawing: (request, frame) => structureScene("timeline", frame, request.items),
  mitosis: (request, frame) => mitosisScene(request.stage ?? "interfase", request.variant === "vegetal" ? "vegetal" : undefined, frame),
  "mitosis-overview": (_request, frame) => mitosisOverviewScene(frame),
  cell: (request, frame) => cellScene(request.variant === "vegetal" ? "vegetal" : "animal", frame),
  nucleus: (_request, frame) => structureScene("nucleus", frame),
  mitochondria: (_request, frame) => structureScene("mitochondria", frame),
  dna: (_request, frame) => structureScene("dna", frame),
  chromosome: (_request, frame) => structureScene("chromosome", frame),
  neuron: (_request, frame) => structureScene("neuron", frame),
  membrane: (_request, frame) => structureScene("membrane", frame),
  circuit: (request, frame) => structureScene("circuit", frame, request.items),
  wave: (_request, frame) => structureScene("wave", frame),
  atom: (_request, frame) => structureScene("atom", frame),
  molecule: (_request, frame) => structureScene("molecule", frame),
  vector: (_request, frame) => structureScene("vector", frame),
  pythagoras: (_request, frame) => structureScene("pythagoras", frame),
  timeline: (request, frame) => structureScene("timeline", frame, request.items ?? []),
  argument: (request, frame) => structureScene("argument", frame, request.items ?? []),
};
/** The scene for a request and a frame, with only the parts up to `step` (progressive drawing). */
/** The illustrated piece in a frame: the drawing as large as the frame allows, labels beside it (or a numbered legend on a narrow screen). */
/** On a tall screen a wide scene is framed 4:3 over its centre of interest: bigger people and buildings instead of an empty half screen. */
const TALL_VIEW: Partial<Record<ArtKey, number>> = { "bogota-1948": 60, "trench-1916": 150, "sarajevo-1914": 300, "dominoes-1914": 210, "trench-section": 300, "gaitan-1948": 120, "septima-1948": 170, "bogota-after-1948": 150 };
/** Scenes with depth: names are tags beside each thing and the picture takes the whole slot. */
const TAGGED: ReadonlySet<ArtKey> = new Set(Object.keys(TALL_VIEW) as ArtKey[]);
export function artScene(key: ArtKey, frame: SciFrame, request?: ScienceRequest): SciScene {
  const full = artMetaFor(key, request), x0 = TALL_VIEW[key];
  const view: [number, number, number, number] | undefined = x0 !== undefined && frame.maxHeight && frame.maxHeight >= frame.width * 0.75 + CREDIT_H ? [x0, 0, Math.round(full.h * 4 / 3), full.h]
    // The dividing cell never reaches the ends of its canvas: on a narrow screen that margin is size.
    : key === "mitosis" && frame.width < 900 ? [74, 0, 952, full.h] : undefined;
  const meta: ArtMeta = view ? { ...full, w: view[2], labels: full.labels.filter((l) => l.anchor[0] > view[0] + 14 && l.anchor[0] < view[0] + view[2] - 14).map((l) => ({ ...l, anchor: [l.anchor[0] - view[0], l.anchor[1]] as [number, number] })) } : full;
  const toLabels = (from: ArtMeta): SciLabel[] => {
    // Labels go to the side their anchor is on; the busier side hands one over.
    const centre = meta.w / 2;
    const labels: SciLabel[] = from.labels.map((item, index) => ({ part: item.part, text: item.text, long: item.long, anchor: item.anchor, side: item.side ?? (item.anchor[0] < centre ? "left" : "right"), step: index + 1 }));
    const count = (side: "left" | "right") => labels.filter((label) => label.side === side).length;
    while (!from.labels.some((item) => item.side) && Math.abs(count("left") - count("right")) > 2) {
      const busy = count("left") > count("right") ? "left" : "right";
      const edge = labels.filter((label) => label.side === busy).sort((a, b) => (busy === "left" ? b.anchor[0] - a.anchor[0] : a.anchor[0] - b.anchor[0]))[0];
      edge.side = busy === "left" ? "right" : "left";
    }
    return labels;
  };
  const labels = toLabels(meta);
  // A drawing that changes in time is composed for its fullest moment: the cell never changes size between two stages.
  const others = key === "mitosis" ? MITOSIS_STAGES.map((stage) => toLabels(artMetaFor(key, { kind: "mitosis", stage, variant: request?.variant }))) : key === "circuit" ? [toLabels(artMetaFor(key, { kind: "circuit" }))] : [];
  const weight = (list: SciLabel[]) => legendHeightFor(list, frame.width, frame.width >= ART_LEGEND_TWO_COLUMNS_FROM ? 2 : 1);
  const fullest = [labels, ...others].sort((a, b) => weight(b) - weight(a) || b.length - a.length)[0];
  const placeholder: SciShape = { kind: "path", id: "arte", part: "arte", role: "gloss", step: 1, d: "M 0 0", box: [0, 0, meta.w, meta.h] };
  const room: SciFrame = meta.credit && frame.maxHeight ? { ...frame, maxHeight: frame.maxHeight - CREDIT_H } : frame;
  const tagged = TAGGED.has(key), untitled = key !== "circuit" && key !== "drawing", lift = TITLE_H - 4;
  // The heading of the board already says what it is (and the strip, the stage of a mitosis): that line is given to the drawing. A circuit
  // keeps its title because it states whether there is current.
  // A scene needs no title over it (its name goes with the credit) and no gutters: all of the slot is picture.
  const wide: SciFrame = untitled ? { width: room.width, ...(room.maxHeight ? { maxHeight: room.maxHeight + lift } : {}) } : room;
  let scene = composeStage({ shapes: [placeholder], labels: fullest }, [0, 0, meta.w, meta.h], meta.title, wide, 300 / meta.w, 2, 1.2);
  let brief = false;
  if (scene.mode === "legend" && scene.h + scene.legendHeight > (wide.maxHeight ?? Infinity) - 4 || (scene.mode === "legend" && meta.w * scene.cells[0].s < frame.width * 0.8)) {
    brief = true;
    const short = (list: SciLabel[]) => list.map((label) => ({ ...label, long: label.text }));
    scene = composeStage({ shapes: [placeholder], labels: short(fullest) }, [0, 0, meta.w, meta.h], meta.title, wide, 340 / meta.w, 2, 1.2, 0);
    labels.forEach((label) => { label.long = label.text; });
  }
  // One column of a two-column board (520–900 px): names on both sides leave the drawing half as wide as it could be. With numbers and short
  // names under it the drawing grows; it is taken only when it is clearly bigger.
  if (untitled && !tagged && scene.mode === "inline" && frame.width >= 520 && frame.width < 900) {
    const under = composeStage({ shapes: [placeholder], labels: fullest.map((label) => ({ ...label, long: label.text })) }, [0, 0, meta.w, meta.h], meta.title, wide, Infinity, 2, 0);
    if (under.cells[0].s > scene.cells[0].s * 1.12 && under.h + under.legendHeight <= (wide.maxHeight ?? Infinity)) { brief = true; scene = under; labels.forEach((label) => { label.long = label.text; }); }
  }
  if (untitled) {
    const free = Math.floor(Math.min((frame.width - 4) / meta.w, ((wide.maxHeight ?? Infinity) - TITLE_H - PAD * 2) / meta.h, MAX_SCALE) * 100) / 100;
    if (tagged && meta.w * free >= 560) scene = { ...scene, mode: "inline", tags: true, legendHeight: 0, cells: [{ ox: f((frame.width - meta.w * free) / 2), oy: TITLE_H + PAD, s: free }], h: Math.ceil(TITLE_H + PAD * 2 + meta.h * free) };
    scene = { ...scene, h: scene.h - lift, cells: scene.cells.map((cell) => ({ ...cell, oy: cell.oy - lift })) };
  }
  if (frame.maxHeight && frame.maxHeight < 520 && frame.width >= 520 && frame.width < 900 && !tagged) {
    const k = Math.min((frame.maxHeight - 10 - (meta.credit ? CREDIT_H : 0)) / meta.h, frame.width * 0.6 / meta.w, (frame.width - 324) / meta.w); 
    // Names beside it when that is what makes the drawing bigger (little height), never by habit.
    if (k > scene.cells[0].s * (scene.mode === "legend" ? 1 : 1.12)) { labels.forEach((label) => { label.long = label.text; }); scene = { ...scene, mode: "legend", legendHeight: 0, cells: [{ ox: 34, oy: 4, s: Math.floor(k * 1000) / 1000 }], h: Math.ceil(meta.h * k + 8), aside: Math.round(34 + meta.w * k + 40) }; }
  }
  return { ...scene, ...(brief && scene.mode === "legend" ? { brief } : {}), labels, shapes: [], art: key, ...(view ? { view } : {}), artRequest: request, credit: meta.credit ? meta.credit : undefined, steps: Math.max(1, labels.length) };
}

/**
 * Animal and plant cell, both at the same displayed height (each keeps its own proportions), sharing part ids so one
 * "point" lights both. Side by side on a wide column; stacked (one above the other) when a half would be too narrow to read.
 */
export const ART_COMPARE_SIDE_FROM = 520;
export function artCompareScene(frame: SciFrame): SciScene {
  const keys = ["animal-cell", "plant-cell"] as const;
  const metas = keys.map((key) => artMetaFor(key));
  const distinct = ["Sin pared · con lisosomas", "Pared · vacuola · cloroplastos"];
  const side = frame.width >= ART_COMPARE_SIDE_FROM;
  const GAP = side ? 20 : 12;
  const CAPTION_H = 50;
  const avail = (frame.maxHeight ?? 10_000) - TITLE_H - CREDIT_H - PAD * 2;
  if (side) {
    const cellW = (frame.width - GAP) / 2;
    const H = Math.max(60, Math.min(avail - CAPTION_H, ...metas.map((meta) => (cellW * meta.h) / meta.w)));
    const cells = metas.map((meta, index) => { const s = H / meta.h; return { ox: f(index * (cellW + GAP) + (cellW - meta.w * s) / 2), oy: TITLE_H + PAD, s: Math.round(s * 10_000) / 10_000 }; });
    const captions = metas.flatMap((meta, index) => { const x = f(index * (cellW + GAP) + cellW / 2); return [{ text: meta.title, x, y: TITLE_H + PAD + H + 20 }, { text: distinct[index], x, y: TITLE_H + PAD + H + 44 }]; });
    return { w: Math.round(frame.width), h: Math.ceil(TITLE_H + PAD + H + CAPTION_H + PAD), title: "Célula animal y célula vegetal", mode: "inline", cells, shapes: [], labels: [], captions, steps: 1, legendHeight: 0, art: keys[0], art2: keys[1], credit: metas[0].credit ?? undefined };
  }
  // Stacked: each cell gets half of the height; the caption sits under it.
  const H = Math.max(50, Math.min((avail - CAPTION_H * 2 - GAP) / 2, ...metas.map((meta) => (frame.width * meta.h) / meta.w)));
  const cells = metas.map((meta, index) => { const s = H / meta.h; return { ox: f((frame.width - meta.w * s) / 2), oy: TITLE_H + PAD + index * (H + CAPTION_H + GAP), s: Math.round(s * 10_000) / 10_000 }; });
  const captions = metas.flatMap((meta, index) => { const top = TITLE_H + PAD + index * (H + CAPTION_H + GAP) + H; return [{ text: meta.title, x: f(frame.width / 2), y: top + 20 }, { text: distinct[index], x: f(frame.width / 2), y: top + 44 }]; });
  return { w: Math.round(frame.width), h: Math.ceil(TITLE_H + PAD + 2 * H + 2 * CAPTION_H + GAP + PAD), title: "Célula animal y célula vegetal", mode: "inline", cells, shapes: [], labels: [], captions, steps: 1, legendHeight: 0, art: keys[0], art2: keys[1], credit: metas[0].credit ?? undefined };
}

export function buildScienceScene(request: ScienceRequest, frame: SciFrame = { width: 640 }): SciScene {
  if (request.art && request.kind === "cell" && request.variant === "compare") return artCompareScene(frame);
  const artKey = request.art ? artKeyFor(request) : undefined;
  if (artKey) {
    const art = artScene(artKey, frame, request);
    const layers = artLayersFor(artKey, request).length;
    // A circuit and a free drawing are always built: their steps are layers.
    const reveal = request.reveal ?? (artKey === "circuit" || artKey === "drawing" ? "build" : undefined);
    if (reveal) {
      // Layered teaching: a label enters with the layer of its structure, and the picture keeps its place and size.
      const layerStep = Math.max(1, Math.min(layers, request.step ?? layers));
      return { ...art, reveal, layerStep, labels: art.labels.filter((label) => artLayerOf(artKey, label.part, request) < layerStep), steps: layers };
    }
    // A scene is shown whole: all its names are there from the start (step counts names only in a diagram).
    const upTo = art.credit ? art.steps : request.step ?? art.steps;
    return { ...art, labels: art.labels.filter((label) => label.step <= upTo) };
  }
  const scene = RECIPES[request.kind](request, frame);
  const step = request.step ?? scene.steps;
  return { ...scene, shapes: scene.shapes.filter((item) => item.step <= step), labels: scene.labels.filter((label) => label.step <= step) };
}
/**
 * The height to reserve on the board for a diagram: the tallest scene it may
 * show (a stage change never makes the slot grow after the student saw it).
 */
export function scienceReservedHeight(kind: ScienceKind, frame: SciFrame, items: readonly string[] = [], art?: boolean, request?: Omit<ScienceRequest, "kind" | "stage" | "variant"> & { stage?: string; variant?: string }): number {
  // The cycle strip of a mitosis stage takes its own room above the cell.
  if (kind === "mitosis") { const strip = cycleHeight(frame.width); return strip + sceneReservedHeight(kind, { ...frame, ...(frame.maxHeight ? { maxHeight: frame.maxHeight - strip } : {}) }, items, art, request); }
  return sceneReservedHeight(kind, frame, items, art, request);
}
function sceneReservedHeight(kind: ScienceKind, frame: SciFrame, items: readonly string[] = [], art?: boolean, request?: Omit<ScienceRequest, "kind" | "stage" | "variant"> & { stage?: string; variant?: string }): number {
  const artKey = art ? artKeyFor({ kind, ...request }) : undefined;
  if (artKey && request?.variant === "compare") return Math.ceil(artCompareScene(frame).h + CREDIT_H);
  if (artKey) { const scene = artScene(artKey, frame, { ...request, kind } as ScienceRequest); return Math.ceil(scene.h + scene.legendHeight + (scene.credit ? CREDIT_H : 0)); }
  if (kind in STRUCTURES) { const scene = structureScene(kind as StructureKind, frame, items); return Math.ceil(scene.h + scene.legendHeight); }
  const heights = kind === "mitosis-overview"
    ? [mitosisOverviewScene(frame)].map((scene) => scene.h)
    : kind === "cell"
      ? (["animal", "vegetal"] as const).map((variant) => { const scene = cellScene(variant, frame); return scene.h + scene.legendHeight; })
      : MITOSIS_STAGES.flatMap((stage) => (["animal", "vegetal"] as const).map((variant) => { const scene = mitosisScene(stage, variant, frame); return scene.h + scene.legendHeight; }));
  return Math.ceil(Math.max(...heights));
}

export { OMEGAX_PALETTE };
