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

export type SciRole = "membrane" | "cytoplasm" | "nucleus" | "envelope" | "nucleolus" | "dna" | "kinetochore" | "spindle" | "centrosome" | "plate" | "wall"
  | "chromatid" | "centriole" | "mitochondria" | "er" | "golgi" | "lysosome" | "vacuole" | "chloroplast" | "ribosome" | "gloss";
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
};
export type SciShape = SciBase & (
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number }
  | { kind: "path"; d: string; box: [number, number, number, number]; closed?: boolean }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number }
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
export const SCIENCE_KINDS = ["mitosis", "mitosis-overview", "cell"] as const;
export type ScienceKind = typeof SCIENCE_KINDS[number];

/** Absolute text sizes in px: never scaled with the drawing. */
export const LABEL_FONT = 16;
export const TITLE_FONT = 22;
const CHAR = LABEL_FONT * 0.54;
const LINE = LABEL_FONT * 1.2;
const LABEL_CHARS = 12;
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
 * two cells joined by a thread). Always 72 points, so two outlines morph.
 */
function outline(a: number, b: number, waist: number): Geo {
  const points: string[] = [];
  const sigma = a * 0.36;
  for (let k = 0; k < 72; k += 1) {
    const t = (k / 72) * Math.PI * 2;
    const x = a * Math.cos(t);
    const height = b - (b - waist) * Math.exp(-((x / sigma) ** 2));
    points.push(`${k === 0 ? "M" : "L"} ${f(x)} ${f(height * Math.sin(t))}`);
  }
  return { d: points.join(" ") + " Z", box: [-a, -b, a, b] };
}

type Build = { shapes: SciShape[]; labels: SciLabel[] };
const S = {
  ellipse: (id: string, part: string, role: SciRole, step: number, cx: number, cy: number, rx: number, ry: number, extra: Partial<SciBase> = {}): SciShape => ({ id, part, role, step, kind: "ellipse", cx, cy, rx, ry, ...extra }),
  path: (id: string, part: string, role: SciRole, step: number, geo: Geo, extra: Partial<SciBase> & { closed?: boolean } = {}): SciShape => ({ id, part, role, step, kind: "path", d: geo.d, box: geo.box, ...extra }),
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
      add(S.path("cromatida-a" + (index + 1), "cromatidas", "dna", 3, chromatidV(arm, 11, -1), { tube: true, pose: { x: -70, y }, from: { x: 0, y } }));
      add(S.path("cromatida-b" + (index + 1), "cromatidas", "dna", 3, chromatidV(arm, 11, 1), { tube: true, pose: { x: 70, y }, from: { x: 0, y } }));
      add(S.ellipse("cinetocoro-a" + (index + 1), "cinetocoros", "kinetochore", 3, 0, 0, 2.6, 2.6, { pose: { x: -70, y }, from: { x: -3.6, y } }));
      add(S.ellipse("cinetocoro-b" + (index + 1), "cinetocoros", "kinetochore", 3, 0, 0, 2.6, 2.6, { pose: { x: 70, y }, from: { x: 3.6, y } }));
    });
    add(...centrosomes("anafase", 4, { a: CENTROSOME.a.metafase, b: CENTROSOME.b.metafase }));
    const { a, b } = CENTROSOME;
    PLATE_Y.forEach((y, k) => {
      add(S.path("huso-n-a" + k, "huso", "spindle", 5, fibre(a.anafase.x + 14, a.anafase.y, -72, y, k % 2 ? -4 : 4), { draw: true, width: 1.7 }));
      add(S.path("huso-n-b" + k, "huso", "spindle", 5, fibre(b.anafase.x - 14, b.anafase.y, 72, y, k % 2 ? 4 : -4), { draw: true, width: 1.7 }));
    });
    label("membrana", "Membrana plasmática", undefined, ellipsePoint(172, 100, 222), "left", 1);
    label("cromatidas", "Cromátidas hermanas", "Cromátidas hermanas ya separadas", [-70, -45], "left", 3);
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
    add(S.path("surco-a", "surco", "plate", 6, { d: "M -9 -84 L 0 -72 L 9 -84", box: [-11, -86, 11, -70] }), S.path("surco-b", "surco", "plate", 6, { d: "M -9 84 L 0 72 L 9 84", box: [-11, 70, 11, 86] }));
    label("membrana", "Membrana plasmática", undefined, ellipsePoint(178, 96, 214), "left", 1);
    label("nucleo", "Núcleo nuevo", "Núcleo que se forma en cada polo", [-88, 36], "left", 2);
    label("cromatina", "Cromatina", "Cromosomas que se descondensan", [-70, -6], "left", 3);
    label("surco", "Surco de división", "Surco: inicio de la división del citoplasma", [0, -76], "right", 6);
    label("nucleolo", "Nucléolo", "Nucléolo que reaparece", [100, -12], "right", 2);
  }

  if (stage === "citocinesis") {
    if (variant === "vegetal") {
      add(S.path("pared", "pared", "wall", 1, { d: "M -140 -100 H 140 V 100 H -140 Z", box: [-140, -100, 140, 100] }, { closed: true }));
      for (const side of [-1, 1] as const) {
        const key = side < 0 ? "i" : "d";
        add(...envelope("nucleo-" + key, side * 72, 0, 46, 54, 2));
        add(S.path("cromatina-" + key, "cromatina", "dna", 3, tangle(50, 1), { pose: { x: side * 72, y: 8 } }));
      }
      add(S.line("placa-celular-a", "placa-celular", "plate", 6, 0, 0, 0, -100, { draw: true, width: 3 }), S.line("placa-celular-b", "placa-celular", "plate", 6, 0, 0, 0, 100, { draw: true, width: 3 }));
      for (const y of [-80, -50, -20, 20, 50, 80]) add(S.ellipse("vesicula-" + y, "placa-celular", "plate", 6, 0, y, 4, 4));
      label("pared", "Pared celular", undefined, [-140, -64], "left", 1);
      label("nucleo", "Núcleo hijo", "Núcleo de la célula hija", [-72, 40], "left", 2);
      label("placa-celular", "Placa celular", "Placa celular que crece del centro hacia afuera", [0, -100], "right", 6);
      label("cromatina", "Cromatina", "Cromatina de la célula hija", [72, 10], "right", 3);
    } else {
      add(S.path("membrana", "membrana", "membrane", 1, outline(178, 96, 9), { closed: true, morph: outline(178, 96, 60).d }));
      for (const side of [-1, 1] as const) {
        const cx = side * 88;
        const key = side < 0 ? "i" : "d";
        add(...envelope("nucleo-" + key, cx, 0, 54, 58, 2));
        add(S.ellipse("nucleolo-" + key, "nucleolo", "nucleolus", 2, cx + 8, -8, 9, 9));
        add(S.path("cromatina-" + key + "1", "cromatina", "dna", 3, tangle(60, 1), { pose: { x: cx - 2, y: 12 } }), S.path("cromatina-" + key + "2", "cromatina", "dna", 3, tangle(54, 2), { pose: { x: cx + 2, y: -14 } }));
      }
      add(S.path("surco-a", "surco", "plate", 6, { d: "M -9 -46 L 0 -34 L 9 -46", box: [-11, -48, 11, -32] }), S.path("surco-b", "surco", "plate", 6, { d: "M -9 46 L 0 34 L 9 46", box: [-11, 32, 11, 48] }));
      label("membrana", "Dos células hijas", "Dos células hijas idénticas", ellipsePoint(178, 96, 214), "left", 1);
      label("nucleo", "Núcleo hijo", "Cada célula hija con su núcleo", [-88, 40], "left", 2);
      label("surco", "Constricción", "Membrana que se estrangula y divide el citoplasma", [0, -34], "right", 6);
      label("cromatina", "Cromatina", "Cromatina de cada núcleo", [90, 12], "right", 3);
    }
  }
  return { shapes, labels };
}

// ── pose-aware boxes ────────────────────────────────────────────────────────
/** Bounding box of a shape in cell units, with its pose applied. */
export function shapeBox(item: SciShape): [number, number, number, number] {
  let box: [number, number, number, number];
  if (item.kind === "ellipse") box = [item.cx - item.rx, item.cy - item.ry, item.cx + item.rx, item.cy + item.ry];
  else if (item.kind === "line") box = [Math.min(item.x1, item.x2), Math.min(item.y1, item.y2), Math.max(item.x1, item.x2), Math.max(item.y1, item.y2)];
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
  const left = GUTTER - LEAD;
  const right = scene.w - GUTTER + LEAD;
  const placed: PlacedLabel[] = scene.labels.map((label) => {
    const lines = wrapLabel(label.text);
    const width = Math.max(...lines.map((line) => line.length)) * CHAR;
    const height = lines.length * LINE;
    const anchorPx: [number, number] = [f(cell.ox + label.anchor[0] * cell.s), f(cell.oy + label.anchor[1] * cell.s)];
    return { ...label, lines, x: label.side === "left" ? left : right, y: anchorPx[1] - height / 2, width, height, anchorPx, leaderTo: [0, 0] };
  });
  for (const side of ["left", "right"] as const) {
    const column = placed.filter((item) => item.side === side).sort((a, b) => a.anchorPx[1] - b.anchorPx[1] || a.anchorPx[0] - b.anchorPx[0]);
    for (const item of column) item.y = Math.min(Math.max(item.y, TITLE_H), scene.h - item.height - 2);
    for (let index = 1; index < column.length; index += 1) column[index].y = Math.max(column[index].y, column[index - 1].y + column[index - 1].height + 6);
    // A column pushed past the bottom is pulled back up as a block.
    for (let index = column.length - 1; index >= 0; index -= 1) {
      const limit = index === column.length - 1 ? scene.h - 2 : column[index + 1].y - 6;
      if (column[index].y + column[index].height > limit) column[index].y = limit - column[index].height;
    }
    for (const item of column) item.leaderTo = [side === "left" ? left + 4 : right - 4, f(item.y + item.height / 2)];
  }
  return placed;
}

/** Narrow screens: numbers on the structures and a legend, numbered top to bottom, left to right. */
export function compactLegend(scene: SciScene): Array<{ number: number; part: string; text: string; anchorPx: [number, number]; marker: [number, number] }> {
  const cell = scene.cells[0];
  const items = scene.labels.map((label) => ({ label, anchorPx: [f(cell.ox + label.anchor[0] * cell.s), f(cell.oy + label.anchor[1] * cell.s)] as [number, number] }))
    .sort((a, b) => a.anchorPx[1] - b.anchorPx[1] || a.anchorPx[0] - b.anchorPx[0]);
  const markers: Array<[number, number]> = [];
  return items.map(({ label, anchorPx }, index) => {
    // The number sits beside its dot, toward its side, and steps away from any marker already there.
    let x = anchorPx[0] + (label.side === "left" ? -(MARKER_R * 2 + 4) : MARKER_R * 2 + 4);
    let y = anchorPx[1];
    for (let guard = 0; guard < 6 && markers.some((m) => Math.hypot(m[0] - x, m[1] - y) < MARKER_R * 2 + 4); guard += 1) y += MARKER_R * 2 + 4;
    x = Math.min(Math.max(x, MARKER_R + 2), scene.w - MARKER_R - 2);
    markers.push([x, y]);
    return { number: index + 1, part: label.part, text: label.long ?? label.text, anchorPx, marker: [f(x), f(y)] as [number, number] };
  });
}
export const MARKER_RADIUS = MARKER_R;

// ── composition ─────────────────────────────────────────────────────────────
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
function legendHeightFor(labels: readonly SciLabel[], width: number): number {
  if (!labels.length) return 0;
  const perLine = Math.max(14, Math.floor((width - 44) / 9));
  const rows = labels.reduce((total, label) => total + Math.ceil((label.long ?? label.text).length / perLine), 0);
  return rows * 23 + labels.length * 3 + 12;
}

/**
 * One stage, as large as the frame allows. Two compositions compete: labels
 * beside the drawing (they cost two gutters of width) or numbers on the
 * structures with a legend below (they cost height). The bigger drawing wins,
 * and inline keeps the tie because labels next to the structure read faster.
 */
export function mitosisScene(stage: MitosisStage, variant: "animal" | "vegetal" = "animal", frame: SciFrame = { width: 640 }): SciScene {
  // The same scale for every stage: the cell does not jump in size when the stage changes.
  const universe = unionBox(MITOSIS_STAGES.map((id) => stageBox(mitosisStage(id, variant))));
  return composeStage(mitosisStage(stage, variant), universe, STAGE_TITLE[stage], frame);
}

/** One build placed in a frame as large as the frame allows (`universe`: the box every state of this diagram fits in). */
function composeStage(build: Build, universe: [number, number, number, number], title: string, frame: SciFrame): SciScene {
  const box = stageBox(build);
  const maxHeight = frame.maxHeight ?? Infinity;
  const uw = universe[2] - universe[0];
  const uh = universe[3] - universe[1];
  const fit = (side: number, legend: number) => Math.min((frame.width - side) / uw, (maxHeight - TITLE_H - legend - PAD * 2) / uh, MAX_SCALE);
  const inline = { mode: "inline" as const, legend: 0, s: frame.width >= INLINE_MIN_WIDTH ? fit(GUTTER * 2, 0) : 0 };
  const legend = legendHeightFor(build.labels, frame.width);
  const numbered = { mode: "legend" as const, legend, s: fit(PAD * 2, legend) };
  // Labels beside the drawing only while the drawing stays large: below ~1.1x it is too small to read, so a numbered legend (a bigger drawing) wins.
  const pick = inline.s >= 1.1 && inline.s * 1.7 >= numbered.s ? inline : numbered;
  const s = Math.max(0.3, Math.floor(pick.s * 100) / 100);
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
  const ORGANELLES = new Set<SciRole>(["mitochondria", "er", "golgi", "lysosome", "vacuole", "chloroplast", "nucleus"]);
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
  for (const label of scene.labels) if (!parts.has(label.part)) problems.push({ code: "label-target", detail: label.part });
  const drawing = unionBox(scene.shapes.map((item) => shapePxBox(scene, item)));

  // Each pointer must land ON the structure it names (box of that part, a few px of tolerance).
  const cell = scene.cells[0];
  for (const label of scene.labels) {
    const own = scene.shapes.filter((item) => item.part === label.part).map((item) => shapePxBox(scene, item));
    const px: [number, number] = [cell.ox + label.anchor[0] * cell.s, cell.oy + label.anchor[1] * cell.s];
    if (!own.some((box) => px[0] >= box[0] - 8 && px[0] <= box[2] + 8 && px[1] >= box[1] - 8 && px[1] <= box[3] + 8)) problems.push({ code: "label-pointer", detail: label.text });
  }

  if (scene.mode === "inline") {
    const placed = placeLabels(scene);
    const boxes = placed.map((item) => ({ item, box: [item.side === "left" ? item.x - item.width : item.x, item.y, item.side === "left" ? item.x : item.x + item.width, item.y + item.height] as [number, number, number, number] }));
    for (const { item, box } of boxes) {
      if (box[0] < 0 || box[2] > scene.w || box[1] < 0 || box[3] > scene.h) problems.push({ code: "label-off-canvas", detail: item.text });
      if (overlap(box, drawing, -4)) problems.push({ code: "label-on-drawing", detail: item.text });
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
    const cellBoxes = scene.cells.map((_, index) => unionBox(scene.shapes.filter((item) => (item.cell ?? 0) === index).map((item) => shapePxBox(scene, item))));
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
export type ScienceRequest = { kind: ScienceKind; stage?: MitosisStage; variant?: "animal" | "vegetal"; step?: number };
const RECIPES: Record<ScienceKind, (request: ScienceRequest, frame: SciFrame) => SciScene> = {
  mitosis: (request, frame) => mitosisScene(request.stage ?? "interfase", request.variant, frame),
  "mitosis-overview": (_request, frame) => mitosisOverviewScene(frame),
  cell: (request, frame) => cellScene(request.variant, frame),
};
/** The scene for a request and a frame, with only the parts up to `step` (progressive drawing). */
export function buildScienceScene(request: ScienceRequest, frame: SciFrame = { width: 640 }): SciScene {
  const scene = RECIPES[request.kind](request, frame);
  const step = request.step ?? scene.steps;
  return { ...scene, shapes: scene.shapes.filter((item) => item.step <= step), labels: scene.labels.filter((label) => label.step <= step) };
}
/**
 * The height to reserve on the board for a diagram: the tallest scene it may
 * show (a stage change never makes the slot grow after the student saw it).
 */
export function scienceReservedHeight(kind: ScienceKind, frame: SciFrame): number {
  const heights = kind === "mitosis-overview"
    ? [mitosisOverviewScene(frame)].map((scene) => scene.h)
    : kind === "cell"
      ? (["animal", "vegetal"] as const).map((variant) => { const scene = cellScene(variant, frame); return scene.h + scene.legendHeight; })
      : MITOSIS_STAGES.flatMap((stage) => (["animal", "vegetal"] as const).map((variant) => { const scene = mitosisScene(stage, variant, frame); return scene.h + scene.legendHeight; }));
  return Math.ceil(Math.max(...heights));
}

export { OMEGAX_PALETTE };
