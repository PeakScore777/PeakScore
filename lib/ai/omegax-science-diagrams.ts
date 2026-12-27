/**
 * Scientific diagrams built by CODE, not by an image model: exact coordinates,
 * stable ids, labels tied to their structures, progressive reveal by step,
 * and a validator that rejects overlaps and off-canvas drawing. The same
 * request always yields the same scene.
 *
 * First recipe: MITOSIS (interfase → profase → metafase → anafase → telofase →
 * citocinesis, animal and plant cytokinesis), plus the six-stage overview.
 * New subjects add a recipe to RECIPES; nothing else changes.
 */
import { OMEGAX_PALETTE } from "./omegax-palette";

export type SciRole = "membrane" | "cytoplasm" | "nucleus" | "nucleolus" | "dna" | "spindle" | "centrosome" | "plate" | "wall";
export type SciShape =
  | { id: string; part: string; role: SciRole; step: number; kind: "ellipse"; cx: number; cy: number; rx: number; ry: number; dashed?: boolean }
  | { id: string; part: string; role: SciRole; step: number; kind: "path"; d: string; box: [number, number, number, number]; dashed?: boolean; closed?: boolean; transform?: string }
  | { id: string; part: string; role: SciRole; step: number; kind: "line"; x1: number; y1: number; x2: number; y2: number; dashed?: boolean };
export type SciLabel = { part: string; text: string; anchor: [number, number]; side: "left" | "right"; step: number };
export type SciScene = { w: number; h: number; title: string; shapes: SciShape[]; labels: SciLabel[]; captions: Array<{ text: string; x: number; y: number }>; steps: number };

export const MITOSIS_STAGES = ["interfase", "profase", "metafase", "anafase", "telofase", "citocinesis"] as const;
export type MitosisStage = typeof MITOSIS_STAGES[number];
export const SCIENCE_KINDS = ["mitosis", "mitosis-overview"] as const;
export type ScienceKind = typeof SCIENCE_KINDS[number];

export const LABEL_FONT = 17;
const CHAR = LABEL_FONT * 0.54;
const LEFT_EDGE = 140;
const RIGHT_EDGE = 500;
const LABEL_WIDTH = 140;
const WRAP = Math.floor(LABEL_WIDTH / CHAR);

// ── geometry helpers ────────────────────────────────────────────────────────
const f = (value: number) => Math.round(value * 10) / 10;
const ellipsePoint = (rx: number, ry: number, degrees: number): [number, number] => [f(rx * Math.cos((degrees * Math.PI) / 180)), f(ry * Math.sin((degrees * Math.PI) / 180))];

/** Sister chromatids joined at the centromere: an X. */
function chromosomeX(cx: number, cy: number, size: number, turn = 0): { d: string; box: [number, number, number, number] } {
  const a = (turn * Math.PI) / 180;
  const rot = (x: number, y: number): [number, number] => [f(cx + x * Math.cos(a) - y * Math.sin(a)), f(cy + x * Math.sin(a) + y * Math.cos(a))];
  const p = (x: number, y: number) => rot(x, y).join(" ");
  const d = `M ${p(-size * 0.5, -size)} Q ${p(0, 0)} ${p(size * 0.5, size)} M ${p(size * 0.5, -size)} Q ${p(0, 0)} ${p(-size * 0.5, size)}`;
  return { d, box: [cx - size * 0.7, cy - size * 1.05, cx + size * 0.7, cy + size * 1.05] };
}
/** One chromatid already pulled to a pole: a V pointing toward it (direction -1 left, 1 right). */
function chromatidV(cx: number, cy: number, size: number, toward: -1 | 1): { d: string; box: [number, number, number, number] } {
  const tip = [f(cx + toward * size * 0.45), cy];
  const d = `M ${f(cx - toward * size * 0.45)} ${f(cy - size * 0.8)} L ${tip[0]} ${tip[1]} L ${f(cx - toward * size * 0.45)} ${f(cy + size * 0.8)}`;
  return { d, box: [cx - size * 0.5, cy - size * 0.85, cx + size * 0.5, cy + size * 0.85] };
}
/** Decondensed chromatin: a thread that wanders. */
function thread(cx: number, cy: number, length: number, phase: number): { d: string; box: [number, number, number, number] } {
  const half = length / 2;
  const d = `M ${f(cx - half)} ${f(cy)} q ${f(length * 0.12)} ${f(-14 + phase)} ${f(length * 0.25)} 0 t ${f(length * 0.25)} 0 t ${f(length * 0.25)} 0 t ${f(length * 0.25)} 0`;
  return { d, box: [cx - half, cy - 12, cx + half, cy + 12] };
}
/** Two centrioles at right angles: the centrosome. */
function centrosome(cx: number, cy: number, turn = 0): { d: string; box: [number, number, number, number] } {
  const a = (turn * Math.PI) / 180;
  const r = (x: number, y: number) => `${f(cx + x * Math.cos(a) - y * Math.sin(a))} ${f(cy + x * Math.sin(a) + y * Math.cos(a))}`;
  return { d: `M ${r(-9, -3)} L ${r(9, -3)} M ${r(-3, -9)} L ${r(-3, 9)}`, box: [cx - 11, cy - 11, cx + 11, cy + 11] };
}

type Build = { shapes: SciShape[]; labels: SciLabel[] };
const shape = {
  ellipse: (id: string, part: string, role: SciRole, step: number, cx: number, cy: number, rx: number, ry: number, dashed = false): SciShape => ({ id, part, role, step, kind: "ellipse", cx, cy, rx, ry, ...(dashed ? { dashed } : {}) }),
  path: (id: string, part: string, role: SciRole, step: number, geometry: { d: string; box: [number, number, number, number] }, closed = false, dashed = false): SciShape => ({ id, part, role, step, kind: "path", d: geometry.d, box: geometry.box, ...(closed ? { closed } : {}), ...(dashed ? { dashed } : {}) }),
  line: (id: string, part: string, role: SciRole, step: number, x1: number, y1: number, x2: number, y2: number, dashed = false): SciShape => ({ id, part, role, step, kind: "line", x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2), ...(dashed ? { dashed } : {}) }),
};

/** One stage, in local coordinates centred on (0, 0); the cell is about 300 × 224. */
export function mitosisStage(stage: MitosisStage, variant: "animal" | "vegetal" = "animal"): Build {
  const shapes: SciShape[] = [];
  const labels: SciLabel[] = [];
  const add = (...items: SciShape[]) => shapes.push(...items);
  const label = (part: string, text: string, anchor: [number, number], side: "left" | "right", step: number) => labels.push({ part, text, anchor, side, step });
  const RX = 150;
  const RY = 112;
  const membrane = (rx = RX, ry = RY) => add(shape.ellipse("membrana", "membrana", "membrane", 1, 0, 0, rx, ry));

  if (stage === "interfase") {
    membrane();
    add(shape.ellipse("nucleo", "nucleo", "nucleus", 2, 0, 4, 62, 62), shape.ellipse("nucleolo", "nucleolo", "nucleolus", 2, 16, -8, 13, 13));
    add(shape.path("cromatina-1", "cromatina", "dna", 3, thread(-8, 10, 70, 0), false), shape.path("cromatina-2", "cromatina", "dna", 3, thread(-4, 32, 64, 6), false), shape.path("cromatina-3", "cromatina", "dna", 3, thread(2, -26, 60, -4), false));
    add(shape.path("centrosomas", "centrosomas", "centrosome", 4, centrosome(-100, -62, 20)));
    label("membrana", "Membrana plasmática", ellipsePoint(RX, RY, 190), "left", 1);
    label("centrosomas", "Centrosoma", [-100, -62], "left", 4);
    label("nucleo", "Núcleo con envoltura", [-62, 18], "left", 2);
    label("cromatina", "Cromatina (ADN)", [10, 34], "right", 3);
    label("nucleolo", "Nucléolo", [28, -8], "right", 2);
  }

  if (stage === "profase") {
    membrane();
    add(shape.ellipse("nucleo", "nucleo", "nucleus", 2, 0, 0, 66, 62, true));
    const X = [[-26, -26, 24], [22, -30, -18], [-30, 20, -14], [26, 22, 30], [0, -2, 8]];
    X.forEach(([x, y, turn], index) => add(shape.path("cromosoma-" + (index + 1), "cromosomas", "dna", 3, chromosomeX(x, y, 14, turn))));
    add(shape.path("centrosomas-1", "centrosomas", "centrosome", 4, centrosome(-104, -44, 10)), shape.path("centrosomas-2", "centrosomas", "centrosome", 4, centrosome(104, 44, 10)));
    for (const [x, y] of [[-72, -18], [-76, -50], [-62, -72]]) add(shape.line("huso-a" + x, "huso", "spindle", 5, -104, -44, x, y));
    for (const [x, y] of [[72, 18], [76, 50], [62, 72]]) add(shape.line("huso-b" + x, "huso", "spindle", 5, 104, 44, x, y));
    label("membrana", "Membrana plasmática", ellipsePoint(RX, RY, 225), "left", 1);
    label("centrosomas", "Centrosomas migrando", [-104, -44], "left", 4);
    label("nucleo", "Envoltura nuclear que se deshace", [-60, 24], "left", 2);
    label("cromosomas", "Cromosomas condensados", [26, 22], "right", 3);
    label("huso", "Huso mitótico que se forma", [76, 50], "right", 5);
  }

  if (stage === "metafase") {
    membrane();
    const ys = [-76, -38, 0, 38, 76];
    ys.forEach((y, index) => add(shape.path("cromosoma-" + (index + 1), "cromosomas", "dna", 3, chromosomeX(0, y, 15, 0))));
    add(shape.path("centrosomas-1", "centrosomas", "centrosome", 4, centrosome(-132, 0, 0)), shape.path("centrosomas-2", "centrosomas", "centrosome", 4, centrosome(132, 0, 0)));
    ys.forEach((y) => { add(shape.line("huso-a" + y, "huso", "spindle", 5, -122, 0, -13, y), shape.line("huso-b" + y, "huso", "spindle", 5, 122, 0, 13, y)); });
    add(shape.line("placa", "placa", "plate", 6, 0, -98, 0, 98, true));
    label("membrana", "Membrana plasmática", ellipsePoint(RX, RY, 215), "left", 1);
    label("centrosomas", "Centrosoma en un polo", [-132, 0], "left", 4);
    label("huso", "Fibras del huso", [-70, 0], "left", 5);
    label("cromosomas", "Cromosomas alineados", [13, -38], "right", 3);
    label("placa", "Placa metafásica", [0, 98], "right", 6);
  }

  if (stage === "anafase") {
    membrane(168, 100);
    const ys = [-70, -35, 0, 35, 70];
    ys.forEach((y, index) => add(shape.path("cromatida-i" + (index + 1), "cromosomas", "dna", 3, chromatidV(-62, y, 16, -1)), shape.path("cromatida-d" + (index + 1), "cromosomas", "dna", 3, chromatidV(62, y, 16, 1))));
    add(shape.path("centrosomas-1", "centrosomas", "centrosome", 4, centrosome(-150, 0)), shape.path("centrosomas-2", "centrosomas", "centrosome", 4, centrosome(150, 0)));
    ys.forEach((y) => { add(shape.line("huso-a" + y, "huso", "spindle", 5, -140, 0, -72, y), shape.line("huso-b" + y, "huso", "spindle", 5, 140, 0, 72, y)); });
    label("membrana", "Membrana plasmática", ellipsePoint(168, 100, 215), "left", 1);
    label("cromosomas", "Cromátidas hermanas separadas", [-62, -35], "left", 3);
    label("huso", "Fibras del huso que se acortan", [-110, 0], "left", 5);
    label("centrosomas", "Polo de la célula", [150, 0], "right", 4);
    label("cromosomas", "Cada polo recibe un juego completo", [62, 35], "right", 3);
  }

  if (stage === "telofase") {
    membrane(170, 96);
    for (const side of [-1, 1] as const) {
      const cx = side * 88;
      add(shape.ellipse(side < 0 ? "nucleo-i" : "nucleo-d", "nucleo", "nucleus", 2, cx, 0, 52, 56), shape.ellipse(side < 0 ? "nucleolo-i" : "nucleolo-d", "nucleolo", "nucleolus", 2, cx + 8, -6, 9, 9));
      add(shape.path("cromatina-" + side + "a", "cromatina", "dna", 3, thread(cx - 4, 8, 56, 0)), shape.path("cromatina-" + side + "b", "cromatina", "dna", 3, thread(cx + 2, -14, 50, 6)));
    }
    add(shape.line("surco-a", "surco", "plate", 6, 0, -96, 0, -62), shape.line("surco-b", "surco", "plate", 6, 0, 96, 0, 62));
    label("membrana", "Membrana plasmática", ellipsePoint(170, 96, 215), "left", 1);
    label("nucleo", "Núcleo que se reorganiza", [-88, 30], "left", 2);
    label("cromatina", "Cromosomas que se descondensan", [-70, 8], "left", 3);
    label("surco", "Inicio de la división del citoplasma", [0, -78], "right", 6);
    label("nucleolo", "Nucléolo que reaparece", [96, -6], "right", 2);
  }

  if (stage === "citocinesis") {
    if (variant === "vegetal") {
      add(shape.path("pared", "pared", "wall", 1, { d: "M -140 -100 H 140 V 100 H -140 Z", box: [-140, -100, 140, 100] }, true));
      add(shape.ellipse("nucleo-i", "nucleo", "nucleus", 2, -70, 0, 44, 52), shape.ellipse("nucleo-d", "nucleo", "nucleus", 2, 70, 0, 44, 52));
      add(shape.path("cromatina-i", "cromatina", "dna", 3, thread(-70, 6, 50, 0)), shape.path("cromatina-d", "cromatina", "dna", 3, thread(70, 6, 50, 0)));
      add(shape.line("placa-celular", "placa-celular", "plate", 6, 0, -100, 0, 100, true));
      label("pared", "Pared celular", [-140, -60], "left", 1);
      label("nucleo", "Núcleo hijo", [-70, 34], "left", 2);
      label("placa-celular", "Placa celular que crece", [0, -100], "right", 6);
      label("nucleo", "Núcleo hijo", [70, 34], "right", 2);
    } else {
      for (const side of [-1, 1] as const) {
        const cx = side * 80;
        add(shape.ellipse(side < 0 ? "membrana-i" : "membrana-d", "membrana", "membrane", 1, cx, 0, 74, 98));
        add(shape.ellipse(side < 0 ? "nucleo-i" : "nucleo-d", "nucleo", "nucleus", 2, cx, 0, 40, 46), shape.path("cromatina-" + side, "cromatina", "dna", 3, thread(cx, 6, 44, 0)));
      }
      label("membrana", "Dos células hijas idénticas", ellipsePoint(74, 98, 215).map((v, i) => i === 0 ? v - 80 : v) as [number, number], "left", 1);
      label("nucleo", "Cada una con su núcleo", [-80, 34], "left", 2);
      label("surco", "Citoplasma ya dividido", [0, 20], "right", 6);
      add(shape.line("surco", "surco", "plate", 6, 0, -80, 0, 80, true));
    }
  }
  return { shapes, labels };
}

// ── label layout (deterministic, no overlaps) ───────────────────────────────
export type PlacedLabel = SciLabel & { lines: string[]; x: number; y: number; width: number; height: number; leaderTo: [number, number] };

export function wrapLabel(text: string, limit = WRAP): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && (line + " " + word).length > limit) { lines.push(line); line = word; } else line = line ? line + " " + word : word;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/** Labels sit in the side margins, spread so their boxes never overlap. */
export function layoutLabels(labels: readonly SciLabel[], origin: [number, number]): PlacedLabel[] {
  const lineHeight = LABEL_FONT * 1.2;
  const placed: PlacedLabel[] = labels.map((label) => {
    const lines = wrapLabel(label.text);
    const width = Math.max(...lines.map((line) => line.length)) * CHAR;
    const height = lines.length * lineHeight;
    const ay = origin[1] + label.anchor[1];
    const edge = label.side === "left" ? LEFT_EDGE : RIGHT_EDGE;
    return { ...label, lines, x: edge, y: ay - height / 2, width, height, leaderTo: [label.side === "left" ? LEFT_EDGE + 6 : RIGHT_EDGE - 6, ay] };
  });
  for (const side of ["left", "right"] as const) {
    const column = placed.filter((item) => item.side === side).sort((a, b) => a.y - b.y);
    for (let index = 1; index < column.length; index += 1) column[index].y = Math.max(column[index].y, column[index - 1].y + column[index - 1].height + 6);
    for (const item of column) item.leaderTo = [item.leaderTo[0], item.y + item.height / 2];
  }
  return placed;
}

/**
 * Narrow screens: labels become numbers on the structures and a legend written
 * as ordinary text below. Numbered top to bottom, left to right, so the order
 * never depends on which labels happen to be on screen.
 */
export function compactLegend(labels: readonly SciLabel[]): Array<{ number: number; part: string; text: string; anchor: [number, number]; side: "left" | "right" }> {
  return [...labels]
    .sort((a, b) => a.anchor[1] - b.anchor[1] || a.anchor[0] - b.anchor[0])
    .map((label, index) => ({ number: index + 1, part: label.part, text: label.text, anchor: label.anchor, side: label.side }));
}

/** Where the number of a compact label sits: beside its dot, on the side of its label, never on top of the structure. */
export function markerPosition(entry: { anchor: [number, number]; side?: "left" | "right" }): [number, number] {
  const side = entry.side ?? "right";
  return [entry.anchor[0] + (side === "left" ? -26 : 26), entry.anchor[1]];
}

// ── scenes ──────────────────────────────────────────────────────────────────
const STAGE_TITLE: Record<MitosisStage, string> = {
  interfase: "Interfase (ciclo celular)", profase: "Profase", metafase: "Metafase", anafase: "Anafase", telofase: "Telofase", citocinesis: "Citocinesis",
};

export function mitosisScene(stage: MitosisStage, variant: "animal" | "vegetal" = "animal"): SciScene {
  const build = mitosisStage(stage, variant);
  const origin: [number, number] = [320, 160];
  const shapes = build.shapes.map((item) => translate(item, origin[0], origin[1]));
  const labels = build.labels.map((label) => ({ ...label, anchor: [label.anchor[0] + origin[0], label.anchor[1] + origin[1]] as [number, number] }));
  const steps = Math.max(...shapes.map((item) => item.step), ...labels.map((label) => label.step));
  return { w: 640, h: 310, title: STAGE_TITLE[stage], shapes, labels, captions: [], steps };
}

/** The six stages side by side (3 × 2) with their names under each cell. */
export function mitosisOverviewScene(): SciScene {
  const scale = 0.5;
  const shapes: SciShape[] = [];
  const captions: SciScene["captions"] = [];
  MITOSIS_STAGES.forEach((stage, index) => {
    const col = index % 3;
    const row = Math.floor(index / 3);
    const cx = 110 + col * 210;
    const cy = 100 + row * 190;
    for (const item of mitosisStage(stage).shapes) shapes.push(translate(scaleShape({ ...item, id: stage + "-" + item.id, part: stage + "-" + item.part }, scale), cx, cy));
    captions.push({ text: (index + 1) + ". " + (stage === "interfase" ? "Interfase" : STAGE_TITLE[stage]), x: cx, y: cy + 112 * scale + 24 });
  });
  return { w: 640, h: 400, title: "Interfase y mitosis", shapes, labels: [], captions, steps: Math.max(...shapes.map((item) => item.step)) };
}

function translate(item: SciShape, dx: number, dy: number): SciShape {
  if (item.kind === "ellipse") return { ...item, cx: f(item.cx + dx), cy: f(item.cy + dy) };
  if (item.kind === "line") return { ...item, x1: f(item.x1 + dx), y1: f(item.y1 + dy), x2: f(item.x2 + dx), y2: f(item.y2 + dy) };
  return { ...item, box: [item.box[0] + dx, item.box[1] + dy, item.box[2] + dx, item.box[3] + dy], transform: `translate(${f(dx)} ${f(dy)})${item.transform ? " " + item.transform : ""}` };
}
function scaleShape(item: SciShape, s: number): SciShape {
  if (item.kind === "ellipse") return { ...item, cx: f(item.cx * s), cy: f(item.cy * s), rx: f(item.rx * s), ry: f(item.ry * s) };
  if (item.kind === "line") return { ...item, x1: f(item.x1 * s), y1: f(item.y1 * s), x2: f(item.x2 * s), y2: f(item.y2 * s) };
  return { ...item, box: item.box.map((v) => v * s) as [number, number, number, number], transform: `scale(${s})` };
}

export function shapeBox(item: SciShape): [number, number, number, number] {
  if (item.kind === "ellipse") return [item.cx - item.rx, item.cy - item.ry, item.cx + item.rx, item.cy + item.ry];
  if (item.kind === "line") return [Math.min(item.x1, item.x2), Math.min(item.y1, item.y2), Math.max(item.x1, item.x2), Math.max(item.y1, item.y2)];
  return item.box;
}

// ── validation ──────────────────────────────────────────────────────────────
export type SciProblem = { code: "duplicate-id" | "off-canvas" | "label-target" | "label-overlap" | "label-off-canvas" | "label-on-drawing" | "illegible" | "caption-overlap"; detail: string };
const overlap = (a: [number, number, number, number], b: [number, number, number, number], margin = 0) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > margin && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > margin;

export function validateScene(scene: SciScene): SciProblem[] {
  const problems: SciProblem[] = [];
  const ids = new Set<string>();
  for (const item of scene.shapes) {
    if (ids.has(item.id)) problems.push({ code: "duplicate-id", detail: item.id });
    ids.add(item.id);
    const [l, t, r, b] = shapeBox(item);
    if (l < -1 || t < -1 || r > scene.w + 1 || b > scene.h + 1) problems.push({ code: "off-canvas", detail: item.id });
  }
  const parts = new Set(scene.shapes.map((item) => item.part));
  for (const label of scene.labels) if (!parts.has(label.part)) problems.push({ code: "label-target", detail: label.part });
  if (LABEL_FONT < 14) problems.push({ code: "illegible", detail: "font " + LABEL_FONT });
  const placed = layoutLabels(scene.labels, [0, 0]);
  const drawing: [number, number, number, number] = scene.shapes.length
    ? [Math.min(...scene.shapes.map((s) => shapeBox(s)[0])), Math.min(...scene.shapes.map((s) => shapeBox(s)[1])), Math.max(...scene.shapes.map((s) => shapeBox(s)[2])), Math.max(...scene.shapes.map((s) => shapeBox(s)[3]))]
    : [0, 0, 0, 0];
  const boxes = placed.map((item) => ({ item, box: [item.side === "left" ? item.x - item.width : item.x, item.y, item.side === "left" ? item.x : item.x + item.width, item.y + item.height] as [number, number, number, number] }));
  for (const { item, box } of boxes) {
    if (box[0] < 0 || box[2] > scene.w || box[1] < 0 || box[3] > scene.h) problems.push({ code: "label-off-canvas", detail: item.text });
    if (overlap(box, drawing, -6)) problems.push({ code: "label-on-drawing", detail: item.text });
  }
  for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) if (overlap(boxes[i].box, boxes[j].box)) problems.push({ code: "label-overlap", detail: boxes[i].item.text + " / " + boxes[j].item.text });
  for (const c of scene.captions) if (c.x - c.text.length * CHAR / 2 < 0 || c.x + c.text.length * CHAR / 2 > scene.w || c.y + 4 > scene.h) problems.push({ code: "label-off-canvas", detail: c.text });
  for (let i = 0; i < scene.captions.length; i += 1) for (let j = i + 1; j < scene.captions.length; j += 1) {
    const a = scene.captions[i]; const b = scene.captions[j];
    const box = (c: { text: string; x: number; y: number }): [number, number, number, number] => [c.x - c.text.length * CHAR / 2, c.y - LABEL_FONT, c.x + c.text.length * CHAR / 2, c.y + 4];
    if (overlap(box(a), box(b))) problems.push({ code: "caption-overlap", detail: a.text + " / " + b.text });
  }
  return problems;
}

// ── registry ────────────────────────────────────────────────────────────────
export type ScienceRequest = { kind: ScienceKind; stage?: MitosisStage; variant?: "animal" | "vegetal"; step?: number };
const RECIPES: Record<ScienceKind, (request: ScienceRequest) => SciScene> = {
  mitosis: (request) => mitosisScene(request.stage ?? "interfase", request.variant),
  "mitosis-overview": () => mitosisOverviewScene(),
};
/** The scene for a request, with only the parts up to `step` (progressive drawing). */
export function buildScienceScene(request: ScienceRequest): SciScene {
  const scene = RECIPES[request.kind](request);
  const step = request.step ?? scene.steps;
  return { ...scene, shapes: scene.shapes.filter((item) => item.step <= step), labels: scene.labels.filter((label) => label.step <= step) };
}

export { OMEGAX_PALETTE };
