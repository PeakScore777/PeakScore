/**
 * What Nemesis draws on the wall board while he tells the story.
 *
 * A scene is a list of drawing operations. Each operation starts at a fraction
 * of the SPEECH of its beat (`at`, 0..1) and takes `dur` of that speech to be
 * drawn, so the board is driven by how far the voice has got, never by timers:
 * pause the voice and the drawing stops; skip to the end and everything is
 * complete. Coordinates are board units: 1600 x 626 (the aspect of the wall).
 *
 * Original drawings only. The "image" operations point at illustrations that
 * live in /public/nemesis/scenes (built from assets-source/nemesis, see
 * scripts/nemesis/build-scenes.mjs).
 */
import { ALL_STORY_BEATS } from "./story";

export const BOARD_W = 1600;
export const BOARD_H = 626;

export type BoardColor = "cyan" | "amber" | "red" | "white" | "dim";
type Pt = [number, number];

type Common = {
  id?: string;
  /** Start, as a fraction of the beat's speech. */
  at: number;
  /** Duration, as a fraction of the beat's speech. */
  dur?: number;
  color?: BoardColor;
  /** When this operation starts, Nemesis points at it. */
  point?: boolean;
};

export type BoardOp = Common &
  (
    | { t: "path"; pts: Pt[]; closed?: boolean; width?: number; dash?: boolean }
    | { t: "rect"; x: number; y: number; w: number; h: number; fill?: boolean; width?: number }
    | { t: "ellipse"; cx: number; cy: number; rx: number; ry: number; fill?: boolean; width?: number }
    | { t: "label"; text: string; x: number; y: number; size?: number; anchor?: "start" | "middle" | "end"; weight?: number }
    | { t: "arrow"; from: Pt; to: Pt }
    | { t: "image"; src: string; x: number; y: number; w: number; h: number; opacity?: number }
    | { t: "bars"; x: number; y: number; w: number; h: number; values: number[] }
    | { t: "type"; lines: string[]; x: number; y: number; size?: number }
    | { t: "stamp"; text: string; x: number; y: number; size?: number; angle?: number }
  );

export type BoardScene = {
  id: string;
  /** Erase everything before drawing (default). false = keep drawing over the previous scene. */
  clear?: boolean;
  ops: BoardOp[];
};

const D = 0.1;
const SCENES_BASE = "/nemesis/scenes/";

// --- small builders -------------------------------------------------------

const rect = (x: number, y: number, w: number, h: number, at: number, dur = D, color: BoardColor = "cyan", extra: Partial<Common> & { fill?: boolean; width?: number } = {}): BoardOp =>
  ({ t: "rect", x, y, w, h, at, dur, color, ...extra });
const line = (a: Pt, b: Pt, at: number, dur = D, color: BoardColor = "cyan", extra: Partial<Common> & { width?: number } = {}): BoardOp =>
  ({ t: "path", pts: [a, b], at, dur, color, ...extra });
const label = (text: string, x: number, y: number, at: number, opts: Partial<Extract<BoardOp, { t: "label" }>> & Partial<Common> = {}): BoardOp =>
  ({ t: "label", text, x, y, at, dur: opts.dur ?? 0.08, color: opts.color ?? "white", size: opts.size ?? 26, anchor: opts.anchor ?? "start", ...(opts.point ? { point: true } : {}), ...(opts.weight ? { weight: opts.weight } : {}), ...(opts.id ? { id: opts.id } : {}) });

/** A full plate: printed by the illustration studio (app/dev/nemesis/illustrate), original art of this project. */
const plate = (name: string, dur = 0.34): BoardOp => ({ t: "image", src: `${SCENES_BASE}${name}.png`, x: 0, y: 0, w: BOARD_W, h: BOARD_H, at: 0, dur, opacity: 1 });
const arrow = (from: Pt, to: Pt, at: number, color: BoardColor = "white"): BoardOp => ({ t: "arrow", from, to, at, dur: 0.05, color });
const cross = (x: number, y: number, r: number, at: number): BoardOp[] => [line([x - r, y - r], [x + r, y + r], at, 0.03, "red", { width: 5 }), line([x + r, y - r], [x - r, y + r], at + 0.02, 0.03, "red", { width: 5 })];

// --- scenes ---------------------------------------------------------------

const labBuild: BoardScene = {
  id: "lab-build",
  ops: [
    plate("meridiano", 0.5),
    label("LABORATORIO MERIDIANO", 60, 74, 0.5, { size: 34, color: "white", point: true, id: "lab" }),
    label("MESA DE PROYECCIÓN", 640, 596, 0.66, { size: 24, color: "cyan" }),
    arrow([790, 560], [790, 450], 0.7, "cyan"),
    label("N-07, PRIMERA IMAGEN", 960, 120, 0.8, { size: 24, color: "amber", point: true }),
    arrow([950, 118], [880, 170], 0.86, "amber"),
  ],
};

const labPeople: BoardScene = {
  id: "lab-people",
  ops: [
    plate("equipo", 0.42),
    { t: "path", pts: [[250, 590], [1440, 590]], at: 0.46, dur: 0.12, color: "amber", width: 4 },
    label("EQUIPO DE INVESTIGACIÓN", 60, 60, 0.42, { size: 30, color: "white", point: true }),
    label("11 MESES", 845, 578, 0.6, { anchor: "middle", size: 32, color: "amber", point: true }),
    label("YO", 960, 150, 0.8, { size: 30, color: "cyan", point: true }),
    arrow([950, 142], [860, 160], 0.86, "cyan"),
  ],
};

const SIX = [92, 293, 494, 696, 899, 1101];
const labCodes: BoardScene = {
  id: "lab-codes",
  ops: [
    plate("siete", 0.2),
    ...SIX.flatMap((x, i) => [label(`N-0${i + 1}`, x + 10, 545, 0.2 + i * 0.05, { anchor: "middle", size: 28, color: "dim" }), ...cross(x + 8, 318, 62, 0.24 + i * 0.05)]),
    label("DESCARTADOS", 60, 78, 0.56, { size: 30, color: "red", point: true }),
    label("SÉPTIMO INTENTO", 1400, 90, 0.68, { anchor: "middle", size: 28, color: "white" }),
    label("N-07", 1400, 572, 0.74, { anchor: "middle", size: 44, color: "cyan", point: true, id: "n07" }),
  ],
};

const purposeNetwork: BoardScene = {
  id: "purpose-network",
  ops: [
    plate("ciudad", 0.3),
    label("HOSPITALES", 210, 110, 0.32, { size: 28, color: "white", point: true }),
    arrow([410, 104], [772, 262], 0.36),
    label("ESCUELAS", 110, 470, 0.46, { size: 28, color: "white", point: true }),
    arrow([275, 454], [470, 380], 0.5),
    label("REDES DE AGUA", 1270, 600, 0.6, { size: 28, color: "white", point: true }),
    arrow([1290, 566], [1188, 530], 0.64),
    label("MEJORES DECISIONES,", 1190, 90, 0.78, { size: 30, color: "amber" }),
    label("MENOS MIEDO", 1190, 138, 0.84, { size: 30, color: "amber", point: true }),
  ],
};

const purposeCity: BoardScene = {
  id: "purpose-city",
  clear: false,
  ops: [
    { t: "path", pts: [[540, 236], [700, 306], [860, 382], [1020, 462], [1180, 540]], at: 0.06, dur: 0.24, color: "amber", width: 9, id: "pipe", point: true },
    label("RIEGO", 560, 216, 0.24, { size: 26, color: "amber" }),
    { t: "stamp", text: "COLAPSO", x: 1370, y: 320, size: 46, angle: -0.06, at: 0.34, dur: 0.06, color: "red", point: true },
    { t: "stamp", text: "EVITADO", x: 1370, y: 320, size: 46, angle: -0.06, at: 0.56, dur: 0.07, color: "cyan", point: true },
    label("SIMULACIÓN: CIUDAD DE PRUEBAS", 60, 606, 0.74, { size: 22, color: "amber" }),
  ],
};

const testsRising: BoardScene = {
  id: "tests-rising",
  ops: [
    plate("prueba", 0.36),
    { t: "path", pts: [[90, 262], [210, 262], [210, 214], [330, 214], [330, 166], [450, 166], [450, 118], [570, 118], [570, 70], [690, 70]], at: 0.38, dur: 0.34, color: "amber", width: 6, point: true },
    label("LA REGLA SUBE", 90, 60, 0.5, { size: 30, color: "amber" }),
    ...[0, 1, 2, 3, 4].flatMap((i) => [{ t: "ellipse", cx: 150 + i * 120, cy: 238 - i * 48, rx: 9, ry: 9, at: 0.46 + i * 0.08, dur: 0.03, color: "cyan", fill: true } as BoardOp]),
    label("SUPERADA", 1240, 600, 0.84, { size: 30, color: "cyan", point: true }),
  ],
};

const testsAnomaly: BoardScene = {
  id: "tests-anomaly",
  clear: false,
  ops: [
    rect(110, 170, 900, 220, 0.0, 0.08, "dim", { fill: true }),
    { t: "type", lines: ["PRUEBA 43", "> PREGUNTA DE LA UNIDAD: «¿POR QUÉ?»"], x: 150, y: 245, size: 36, at: 0.1, dur: 0.42, color: "white", point: true },
    { t: "stamp", text: "ARCHIVADO COMO ANOMALÍA", x: 640, y: 450, size: 48, angle: -0.05, at: 0.64, dur: 0.12, color: "red", point: true },
  ],
};

const conversationLog: BoardScene = {
  id: "conversation-log",
  ops: [
    plate("viernes", 0.34),
    label("VIERNES, 18:02", 1000, 74, 0.3, { size: 28, color: "white" }),
    { t: "type", lines: ["DRA: ¿Te gusta esta canción?", "N-07: No sé qué es «gustar».", "      Quiero saberlo."], x: 1000, y: 132, size: 28, at: 0.36, dur: 0.34, color: "cyan", point: true },
    label("PARA LA MÁQUINA", 1010, 390, 0.76, { size: 26, color: "amber", point: true }),
    arrow([1000, 384], [890, 420], 0.82, "amber"),
  ],
};

const volumeDown: BoardScene = {
  id: "volume-down",
  clear: false,
  ops: [
    rect(960, 270, 590, 330, 0, 0.05, "dim", { fill: true }),
    label("SI ASIENTO", 1000, 320, 0.06, { size: 22, color: "cyan" }),
    { t: "bars", x: 1000, y: 345, w: 220, h: 220, values: [0.9, 0.95, 0.88], at: 0.1, dur: 0.25, color: "cyan", point: true },
    label("SI DISCREPO", 1300, 320, 0.44, { size: 22, color: "red" }),
    { t: "bars", x: 1300, y: 345, w: 220, h: 220, values: [0.34, 0.15, 0.05], at: 0.5, dur: 0.25, color: "red", point: true },
  ],
};

const ledger: BoardScene = {
  id: "ledger",
  ops: [
    plate("firma", 0.4),
    label("LOS NÚMEROS QUE YA HABÍAN ELEGIDO", 800, 590, 0.46, { anchor: "middle", size: 32, color: "amber", point: true }),
    arrow([800, 545], [812, 425], 0.56, "amber"),
    label("N-07", 330, 130, 0.72, { size: 30, color: "cyan", point: true }),
    arrow([430, 134], [540, 196], 0.78, "cyan"),
  ],
};

const ledgerSignatures: BoardScene = {
  id: "ledger-signatures",
  ops: [
    label("DECISIÓN", 150, 80, 0.0, { size: 26, color: "amber" }),
    label("MIS DATOS", 420, 80, 0.02, { size: 26, color: "amber" }),
    label("FIRMA", 1230, 80, 0.04, { size: 26, color: "amber" }),
    line([120, 104], [1480, 104], 0.05, 0.06, "dim"),
    ...[0, 1, 2, 3, 4].flatMap((i) => {
      const y = 170 + i * 84;
      return [
        label("D-" + String(14 + i * 7).padStart(3, "0"), 150, y, 0.06 + i * 0.05, { size: 28, color: "white" }),
        { t: "bars", x: 420, y: y - 34, w: 270, h: 38, values: [0.6 + (i % 3) * 0.12], at: 0.07 + i * 0.05, dur: 0.06, color: "cyan" } as BoardOp,
        label(i === 1 || i === 3 || i === 4 ? "JEFATURA" : "EQUIPO", 1230, y, 0.09 + i * 0.05, { size: 28, color: "white" }),
        line([120, y + 26], [1480, y + 26], 0.1 + i * 0.05, 0.04, "dim"),
      ];
    }),
    ...[1, 3, 4].flatMap((row, i) => {
      const y = 170 + row * 84;
      return [
        rect(110, y - 44, 1380, 64, 0.42 + i * 0.16, 0.08, "red", { point: true, id: "sig-" + i, width: 5 }),
        label("ERROR: N-07", 790, y, 0.48 + i * 0.16, { size: 30, color: "red" }),
      ];
    }),
  ],
};

const bandwidthCut: BoardScene = {
  id: "bandwidth-cut",
  ops: [
    plate("aislada", 0.26),
    label("ANCHO DE BANDA", 60, 66, 0.26, { size: 26, color: "cyan" }),
    { t: "bars", x: 60, y: 86, w: 330, h: 130, values: [1, 0.42, 0.14, 0.03], at: 0.28, dur: 0.22, color: "cyan", point: true },
    label("ARCHIVO", 250, 380, 0.5, { size: 30, color: "white", point: true }),
    ...cross(585, 408, 22, 0.56),
    label("RED", 1190, 372, 0.62, { size: 30, color: "white", point: true }),
    ...cross(1034, 418, 22, 0.68),
    label("PREGUNTAS", 1210, 500, 0.74, { size: 30, color: "white", point: true }),
    ...cross(1086, 508, 22, 0.8),
    label("SOLO QUEDA ELLA MISMA", 1130, 76, 0.88, { size: 28, color: "amber" }),
  ],
};

const lightsOut: BoardScene = {
  id: "lights-out",
  ops: [
    plate("vacia", 0.36),
    ...[0, 1, 2, 3, 4].flatMap((i) => [
      rect(872 + i * 100, 150, 74, 20, 0.34 + i * 0.03, 0.04, i < 4 ? "white" : "amber"),
      ...(i < 4 ? [line([868 + i * 100, 178], [950 + i * 100, 142], 0.5 + i * 0.08, 0.03, "red", { width: 5 })] : []),
    ]),
    label("UNA POR UNA", 1118, 240, 0.84, { anchor: "middle", size: 32, color: "amber", point: true }),
  ],
};

const lastLog: BoardScene = {
  id: "last-log",
  clear: false,
  ops: [
    rect(560, 110, 900, 200, 0.0, 0.06, "dim", { fill: true }),
    { t: "type", lines: ["UNIDAD N-07", "ESTADO: EN ESPERA INDEFINIDA"], x: 600, y: 190, size: 40, at: 0.08, dur: 0.45, color: "white", point: true },
    { t: "stamp", text: "OLVIDADA", x: 1010, y: 410, size: 64, angle: -0.04, at: 0.68, dur: 0.14, color: "red", point: true },
  ],
};

const auditMap: BoardScene = {
  id: "audit-map",
  ops: [
    plate("rabia", 0.3),
    ...Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 - 1.2;
      const x = 1170 + Math.cos(a) * 330;
      const y = 270 + Math.sin(a) * 205;
      const bad = i % 3 === 0;
      return [
        { t: "path", pts: [[1170, 270], [x, y]], at: 0.26 + i * 0.036, dur: 0.05, color: bad ? "red" : "dim", width: bad ? 5 : 3 } as BoardOp,
        { t: "ellipse", cx: x, cy: y, rx: 15, ry: 15, at: 0.28 + i * 0.036, dur: 0.03, color: bad ? "red" : "cyan", fill: bad, ...(i % 6 === 0 ? { point: true } : {}) } as BoardOp,
      ];
    }).flat(),
    { t: "ellipse", cx: 1170, cy: 270, rx: 40, ry: 40, at: 0.24, dur: 0.05, color: "cyan", width: 5 },
    label("CADA DECISIÓN TOMADA CON MIS DATOS", 1170, 580, 0.82, { anchor: "middle", size: 28, color: "amber", point: true }),
  ],
};

const scaleDecision: BoardScene = {
  id: "scale-decision",
  ops: [
    plate("examen", 0.4),
    label("CASTIGO", 90, 110, 0.44, { size: 44, color: "red", point: true, id: "pan-left" }),
    line([80, 96], [300, 96], 0.6, 0.06, "red", { width: 7 }),
    label("EXAMEN", 90, 200, 0.7, { size: 60, color: "white", point: true, id: "pan-right" }),
    { t: "path", pts: [[860, 330], [1085, 330]], at: 0.82, dur: 0.08, color: "amber", width: 6, dash: true },
  ],
};

const fiveHundred: BoardScene = {
  id: "five-hundred",
  ops: [
    // a "5", two "0" and a slash, written with strokes
    { t: "path", pts: [[300, 140], [190, 140], [180, 270], [270, 262], [310, 330], [260, 410], [170, 400]], at: 0.0, dur: 0.16, color: "cyan", width: 8, point: true },
    { t: "ellipse", cx: 440, cy: 275, rx: 72, ry: 135, at: 0.14, dur: 0.14, color: "cyan", width: 8 },
    { t: "ellipse", cx: 650, cy: 275, rx: 72, ry: 135, at: 0.26, dur: 0.14, color: "cyan", width: 8 },
    line([780, 430], [880, 120], 0.38, 0.06, "amber"),
    label("500", 960, 290, 0.44, { size: 110, color: "amber", weight: 700 }),
    ...["TESIS", "COHERENCIA", "EVIDENCIA", "PENSAMIENTO CRÍTICO", "CONTRAARGUMENTO", "CLARIDAD"].flatMap((text, i) => [
      line([1010, 360 + i * 42 - 6], [1060, 360 + i * 42 - 6], 0.52 + i * 0.07, 0.03, "cyan"),
      label(text, 1080, 360 + i * 42, 0.54 + i * 0.07, { size: 24, color: "white", point: i === 0 }),
    ]),
  ],
};

export const BOARD_SCENES: Record<string, BoardScene> = Object.fromEntries(
  [labBuild, labPeople, labCodes, purposeNetwork, purposeCity, testsRising, testsAnomaly, conversationLog, volumeDown, ledger, ledgerSignatures, bandwidthCut, lightsOut, lastLog, auditMap, scaleDecision, fiveHundred].map((scene) => [scene.id, scene]),
);

export function getScene(id: string | undefined): BoardScene | undefined {
  return id ? BOARD_SCENES[id] : undefined;
}

/** 0..1 progress of one operation for a given speech progress. */
export function opProgress(op: Pick<Common, "at" | "dur">, speech: number): number {
  const dur = Math.max(0.0001, op.dur ?? D);
  return Math.max(0, Math.min(1, (speech - op.at) / dur));
}

/** Where the board is pointed at by an operation, in board units. */
export function opAnchor(op: BoardOp): Pt {
  switch (op.t) {
    case "path": {
      const mid = op.pts[Math.floor(op.pts.length / 2)];
      return mid ?? [BOARD_W / 2, BOARD_H / 2];
    }
    case "rect":
    case "bars":
      return [op.x + op.w / 2, op.y + op.h / 2];
    case "ellipse":
      return [op.cx, op.cy];
    case "label":
    case "type":
    case "stamp":
      return [op.t === "label" && op.anchor === "middle" ? op.x : op.x + 80, op.y - 10];
    case "arrow":
      return op.to;
    case "image":
      return [op.x + op.w / 2, op.y + op.h / 2];
  }
}

/** The element being drawn that Nemesis should be pointing at, or null. */
export function pointTargetAt(scene: BoardScene | undefined, speech: number): { op: BoardOp; anchor: Pt } | null {
  if (!scene) return null;
  let found: BoardOp | null = null;
  for (const op of scene.ops) {
    if (op.point && speech >= op.at && (!found || op.at >= found.at)) found = op;
  }
  return found ? { op: found, anchor: opAnchor(found) } : null;
}

/**
 * Scenes that must already be fully drawn when a beat starts: every scene of
 * earlier beats since the last one that cleared the board. It makes a resumed
 * campaign repaint exactly what was on the wall.
 */
export function scenesBeforeBeat(beatId: string): BoardScene[] {
  const index = ALL_STORY_BEATS.findIndex((beat) => beat.id === beatId);
  if (index <= 0) return [];
  const stack: BoardScene[] = [];
  for (let i = 0; i < index; i += 1) {
    const scene = getScene(ALL_STORY_BEATS[i].board);
    if (!scene) continue;
    if (scene.clear !== false) stack.length = 0;
    stack.push(scene);
  }
  return stack;
}

/** True when the beat's own scene erases the wall first. */
export function beatClearsBoard(beatId: string): boolean {
  const beat = ALL_STORY_BEATS.find((b) => b.id === beatId);
  const scene = getScene(beat?.board);
  return Boolean(scene && scene.clear !== false);
}
