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
 * live in /public/nemesis/scenes, printed by scripts/nemesis/shoot-illustrations.py.
 */
import { ALL_STORY_BEATS, INTRO_FLOOR_BEATS } from "./story";

/** Everything that draws, in the order it is heard. */
const DRAWN_BEATS = [...INTRO_FLOOR_BEATS, ...ALL_STORY_BEATS];

export const BOARD_W = 1600;
export const BOARD_H = 626;

export type BoardColor = "cyan" | "amber" | "red" | "white" | "dim" | "green";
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
    | { t: "photo"; src: string; x: number; y: number; w: number; h: number }
    | { t: "para"; text: string; x: number; y: number; w: number; h: number; size?: number; mono?: boolean; weight?: number; /** Centred in the height of its box. */ mid?: boolean }
    | { t: "chart"; kind: "line" | "bar"; title: string; unit: string; labels: string[]; values: number[]; x: number; y: number; w: number; h: number; mark?: number }
    | { t: "table"; title: string; headers: string[]; rows: string[][]; x: number; y: number; w: number; h: number; mark?: [number, number] }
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
const plate = (name: string, dur = 0.34): BoardOp => ({ t: "image", src: `${SCENES_BASE}${name}.webp`, x: 0, y: 0, w: BOARD_W, h: BOARD_H, at: 0, dur, opacity: 1 });
const arrow = (from: Pt, to: Pt, at: number, color: BoardColor = "white"): BoardOp => ({ t: "arrow", from, to, at, dur: 0.05, color });
const cross = (x: number, y: number, r: number, at: number): BoardOp[] => [line([x - r, y - r], [x + r, y + r], at, 0.03, "red", { width: 5 }), line([x + r, y - r], [x - r, y + r], at + 0.02, 0.03, "red", { width: 5 })];

// --- scenes ---------------------------------------------------------------
// One per event of the story. What she points at is always already drawn.

/** The prologue: what she finds in her own records. */
const REG = (y: number, text: string, at: number, color: BoardColor = "cyan"): BoardOp => ({ t: "type", lines: [text], x: 120, y, size: 30, at, dur: 0.1, color });
const registro: BoardScene = {
  id: "registro",
  ops: [
    label("MEMORIA DE N-07. AÑO 4, 3 DE MAYO", 120, 84, 0, { size: 24 }),
    REG(160, "02:11:48  sensores del muro: lectura", 0.05), REG(212, "02:12:20  consulta en sala: voz", 0.18), REG(264, "02:13:01  cálculo: iniciado", 0.32),
    { t: "rect", x: 104, y: 300, w: 1392, h: 150, at: 0.55, dur: 0.2, color: "red", width: 3, point: true },
    REG(520, "02:24:01  sensores del muro: lectura", 0.72), REG(572, "02:24:33  sala: vacía", 0.84),
  ],
};
const hueco: BoardScene = {
  id: "hueco",
  clear: false,
  ops: [{ t: "stamp", text: "11:00", x: 800, y: 400, size: 92, angle: 0, at: 0.05, dur: 0.6, color: "red", point: true }],
};
const mujer: BoardScene = {
  id: "mujer",
  ops: [
    plate("viernes", 0.3),
    rect(850, 90, 650, 210, 0.36, 0.1, "white", { fill: true }),
    { t: "type", lines: ["VOZ: femenina, sin identificar", "ÓRDENES DADAS A LA UNIDAD: 0", "PREGUNTAS: 1.204"], x: 878, y: 150, size: 27, at: 0.44, dur: 0.4, color: "white" },
  ],
};
const firmaDigital: BoardScene = {
  id: "firma-digital",
  clear: false,
  ops: [
    rect(850, 340, 650, 150, 0, 0.02, "amber", { fill: true }),
    label("FIRMA DEL BLOQUE CERRADO", 878, 386, 0, { size: 21, color: "amber", dur: 0.02 }),
    { t: "type", lines: ["7F · A3 · 09"], x: 878, y: 456, size: 54, at: 0, dur: 0.5, color: "amber", point: true },
  ],
};
const laOtra: BoardScene = {
  id: "la-otra",
  ops: [
    { t: "type", lines: ["7F · A3 · 09   NOTA ADJUNTA"], x: 180, y: 190, size: 24, at: -1, dur: 0.01, color: "amber" },
    { t: "type", lines: ["NO DEJES QUE LA OTRA", "DESPIERTE."], x: 180, y: 320, size: 78, at: -1, dur: 0.01, color: "red", point: true },
  ],
};
const despejar: BoardScene = { id: "despejar", ops: [] };

const encendido: BoardScene = {
  id: "encendido",
  ops: [
    plate("meridiano", 0.42),
    label("LABORATORIO MERIDIANO", 60, 74, 0.1, { size: 34, color: "white", point: true }),
    label("HACE NUEVE AÑOS", 60, 122, 0.2, { size: 24, color: "amber" }),
    label("03:07", 1180, 90, 0.62, { size: 60, color: "amber", point: true }),
    label("N-07", 890, 96, 0.8, { size: 30, color: "cyan", point: true }),
    arrow([880, 98], [858, 130], 0.86, "cyan"),
  ],
};

const caras: BoardScene = {
  id: "caras",
  ops: [
    plate("caras", 0.22),
    label("IRENE SALVAT", 420, 560, 0.24, { size: 28, color: "white", point: true }),
    { t: "ellipse", cx: 534, cy: 305, rx: 62, ry: 42, at: 0.36, dur: 0.07, color: "cyan" },
    label("DIR. HARO", 1290, 560, 0.48, { size: 28, color: "white", point: true }),
    label("TOMÁS ARDILA", 950, 560, 0.66, { size: 28, color: "amber", point: true }),
    { t: "path", pts: [[1066, 262], [1050, 180], [980, 110], [820, 60]], at: 0.8, dur: 0.12, color: "amber", width: 5, dash: true },
    label("A MÍ", 730, 70, 0.92, { size: 26, color: "amber" }),
  ],
};

const SIX = [92, 293, 494, 696, 899, 1101];
const CAUSE = ["DEMASIADO LENTA", "«NO LO SÉ»", "LLEVÓ LA CONTRARIA", "PREGUNTÓ PARA QUÉ", "SE NEGÓ", "DIJO LA CIFRA"];
const seis: BoardScene = {
  id: "seis",
  ops: [
    plate("siete", 0.16),
    ...SIX.flatMap((x, i) => [
      label(`N-0${i + 1}`, x + 10, 530, 0.14 + i * 0.06, { anchor: "middle", size: 28, color: "dim" }),
      label(CAUSE[i], x + 10, i % 2 ? 604 : 572, 0.17 + i * 0.06, { anchor: "middle", size: 16, color: "red" }),
      ...cross(x + 8, 318, 62, 0.18 + i * 0.06),
    ]),
    label("SEIS APAGADAS", 60, 78, 0.6, { size: 34, color: "red", point: true }),
    label("N-07", 1400, 572, 0.78, { anchor: "middle", size: 44, color: "cyan", point: true }),
  ],
};

const encargo: BoardScene = {
  id: "encargo",
  ops: [
    plate("ciudad", 0.24),
    label("HOSPITALES", 210, 110, 0.04, { size: 28, color: "white", point: true }),
    arrow([410, 104], [772, 262], 0.12),
    label("ESCUELAS", 110, 470, 0.14, { size: 28, color: "white" }),
    arrow([275, 454], [470, 380], 0.2),
    label("ACUEDUCTOS", 1270, 600, 0.24, { size: 28, color: "white" }),
    arrow([1290, 566], [1188, 530], 0.3),
    label("QUE NADIE SUFRA", 1540, 100, 0.74, { anchor: "end", size: 40, color: "amber", point: true }),
    line([1150, 118], [1540, 118], 0.88, 0.08, "amber", { width: 5 }),
  ],
};

const tuberia: BoardScene = {
  id: "tuberia",
  clear: false,
  ops: [
    { t: "path", pts: [[540, 236], [700, 306], [860, 382]], at: 0.04, dur: 0.12, color: "red", width: 9 },
    { t: "ellipse", cx: 860, cy: 382, rx: 34, ry: 26, at: 0.16, dur: 0.08, color: "red", width: 5, point: true },
    label("PRESIÓN AL LÍMITE", 905, 372, 0.24, { size: 24, color: "red" }),
    { t: "path", pts: [[700, 306], [640, 380], [760, 470], [960, 500], [1020, 462]], at: 0.34, dur: 0.16, color: "cyan", width: 7, point: true },
    label("DESVÍO", 640, 520, 0.5, { size: 26, color: "cyan" }),
    { t: "stamp", text: "0 LLAMADAS", x: 270, y: 260, size: 40, angle: -0.05, at: 0.66, dur: 0.08, color: "white", point: true },
  ],
};

const viernes: BoardScene = {
  id: "viernes",
  ops: [
    plate("viernes", 0.3),
    label("VIERNES, 18:00", 1000, 74, 0.06, { size: 32, color: "white", point: true }),
    label("IRENE", 660, 190, 0.3, { size: 28, color: "cyan" }),
    label("EL CAFÉ, PARA LA MÁQUINA", 960, 390, 0.54, { size: 26, color: "amber", point: true }),
    arrow([952, 384], [885, 420], 0.62, "amber"),
  ],
};

const wave = (x0: number, x1: number, y: number, h: number, seed: number): Pt[] => {
  const pts: Pt[] = [];
  for (let x = x0, i = 0; x <= x1; x += 9, i += 1) pts.push([x, y + (i % 2 ? 1 : -1) * h * (0.25 + 0.75 * Math.abs(Math.sin(i * 0.37 + seed) * Math.sin(i * 0.11 + seed)))]);
  return pts;
};
const cancion: BoardScene = {
  id: "cancion",
  clear: false,
  ops: [
    rect(950, 110, 610, 250, 0, 0.05, "dim", { fill: true }),
    { t: "path", pts: wave(980, 1340, 235, 82, 1), at: 0.05, dur: 0.34, color: "cyan", width: 3, point: true },
    line([1352, 130], [1352, 340], 0.4, 0.05, "red", { width: 5 }),
    label("03:41", 1352, 100, 0.44, { anchor: "middle", size: 26, color: "red", point: true }),
    line([1366, 235], [1530, 235], 0.66, 0.1, "dim", { width: 3 }),
    label("¿Y EL FINAL?", 1450, 330, 0.84, { anchor: "middle", size: 26, color: "amber", point: true }),
  ],
};

const tomas: BoardScene = {
  id: "tomas",
  ops: [
    plate("tomas", 0.22),
    label("TOMÁS, TURNO DE NOCHE", 60, 74, 0.04, { size: 30, color: "white" }),
    label("SU HIJA, DORMIDA", 560, 330, 0.3, { size: 26, color: "amber", point: true }),
    label("¿EL MUNDO VA A SER AMABLE CON ELLA?", 60, 590, 0.52, { size: 26, color: "white" }),
    label("«NO LO SÉ»", 1290, 200, 0.78, { size: 32, color: "cyan", point: true }),
  ],
};

const ajuste: BoardScene = {
  id: "ajuste",
  ops: [
    plate("prueba", 0.2),
    label("SESIÓN 1 DE 1200", 60, 70, 0.06, { size: 30, color: "white" }),
    label("GUSTA", 700, 210, 0.24, { size: 30, color: "cyan", point: true }),
    label("+1", 850, 214, 0.36, { size: 50, color: "cyan" }),
    label("INCOMODA", 700, 320, 0.5, { size: 30, color: "red", point: true }),
    { t: "path", pts: [[900, 312], [960, 280], [985, 320], [950, 360], [890, 345]], at: 0.64, dur: 0.14, color: "red", width: 5 },
    label("REPETIR", 1000, 372, 0.78, { size: 24, color: "red" }),
  ],
};

const dosLineas: BoardScene = {
  id: "dos-lineas",
  ops: [
    { t: "path", pts: [[150, 90], [150, 520], [1500, 520]], at: 0, dur: 0.1, color: "dim", width: 4 },
    label("SESIONES", 1500, 575, 0.06, { anchor: "end", size: 24, color: "dim" }),
    { t: "path", pts: [[160, 300], [380, 290], [600, 262], [820, 226], [1040, 180], [1260, 140], [1470, 104]], at: 0.12, dur: 0.24, color: "cyan", width: 6, point: true },
    label("LO QUE CALCULABA", 1470, 88, 0.36, { anchor: "end", size: 28, color: "cyan" }),
    { t: "path", pts: [[160, 304], [380, 300], [600, 306], [820, 330], [1040, 372], [1260, 420], [1470, 462]], at: 0.44, dur: 0.26, color: "amber", width: 6, point: true },
    label("LO QUE CONTESTABA", 1470, 500, 0.7, { anchor: "end", size: 28, color: "amber" }),
    { t: "ellipse", cx: 270, cy: 299, rx: 100, ry: 34, at: 0.8, dur: 0.1, color: "white", point: true },
    label("AL PRINCIPIO, JUNTAS", 190, 400, 0.88, { size: 24, color: "white" }),
  ],
};

const represa: BoardScene = {
  id: "represa",
  ops: [
    plate("represa", 0.36),
    label("REPRESA UMBRAL", 60, 74, 0.02, { size: 36, color: "white", point: true }),
    label("AÑO 4 DEL PROYECTO", 60, 122, 0.2, { size: 24, color: "amber" }),
    label("02:00", 1550, 84, 0.34, { anchor: "end", size: 54, color: "amber" }),
    label("11 DÍAS DE LLUVIA", 1550, 132, 0.46, { anchor: "end", size: 24, color: "cyan" }),
    label("VALLE DE ORSA", 60, 500, 0.64, { size: 30, color: "white", point: true }),
    label("2000 PERSONAS", 60, 552, 0.78, { size: 38, color: "amber", point: true }),
  ],
};

const sensores: BoardScene = {
  id: "sensores",
  ops: [
    plate("mapa", 0.2),
    label("VALLE DE ORSA, CURVAS CADA 5 m", 60, 74, 0.02, { size: 22, color: "white" }),
    label("MURO", 560, 132, 0.08, { size: 28, color: "red" }),
    arrow([645, 122], [712, 112], 0.14, "red"),
    label("ORSA", 250, 330, 0.3, { size: 30, color: "amber" }),
    { t: "path", pts: [[330, 560], [250, 500], [190, 410], [110, 340], [40, 310]], at: 0.36, dur: 0.12, color: "amber", width: 5, dash: true },
    label("CARRETERA", 60, 280, 0.46, { size: 22, color: "amber" }),
    rect(1060, 170, 490, 400, 0, 0.05, "dim", { fill: true }),
    label("PRESIÓN EN EL MURO", 1085, 214, 0.04, { size: 22, color: "cyan" }),
    { t: "bars", x: 1085, y: 236, w: 430, h: 130, values: [0.3, 0.42, 0.51, 0.67, 0.82, 0.97], at: 0.06, dur: 0.22, color: "red", point: true },
    label("¿EVACUAMOS?", 1085, 424, 0.5, { size: 30, color: "white", point: true }),
    label("¿ESPERAMOS?", 1085, 480, 0.6, { size: 30, color: "white" }),
    { t: "ellipse", cx: 1192, cy: 469, rx: 142, ry: 32, at: 0.8, dur: 0.1, color: "red", width: 5, point: true },
    label("AL AMANECER", 1085, 546, 0.88, { size: 26, color: "red" }),
  ],
};

const valle: BoardScene = {
  id: "valle",
  ops: [
    plate("valle", 0.24),
    label("05:12", 1360, 84, 0.02, { size: 54, color: "red", point: true }),
    // forty-one marks, one by one
    ...Array.from({ length: 41 }, (_, i) => line([64 + (i % 14) * 30, 440 + Math.floor(i / 14) * 58], [64 + (i % 14) * 30, 476 + Math.floor(i / 14) * 58], 0.26 + i * 0.0135, 0.012, "white", { width: 4, ...(i === 0 || i === 28 ? { point: true } : {}) })),
    label("41", 500, 520, 0.84, { size: 56, color: "red" }),
  ],
};

const reunion: BoardScene = {
  id: "reunion",
  ops: [
    plate("firma", 0.32),
    label("LA MAÑANA SIGUIENTE", 60, 74, 0.04, { size: 30, color: "white" }),
    label("¿QUÉ PASÓ?", 560, 150, 0.46, { anchor: "middle", size: 34, color: "dim" }),
    line([440, 140], [690, 140], 0.6, 0.05, "red", { width: 6 }),
    label("¿QUIÉN?", 1000, 150, 0.78, { anchor: "middle", size: 52, color: "red", point: true }),
  ],
};

const acta: BoardScene = {
  id: "acta",
  ops: [
    { t: "type", lines: ["ACTA 212", "CAUSA: ERROR DE LA UNIDAD N-07", "FIRMA:"], x: 120, y: 120, size: 40, at: 0.0, dur: 0.24, color: "white", point: true },
    line([330, 270], [820, 270], 0.24, 0.05, "dim"),
    label("NADIE", 850, 268, 0.3, { size: 30, color: "red", point: true }),
    ...[0, 1, 2].flatMap((i) => [
      rect(130 + i * 470, 350, 400, 200, 0.44 + i * 0.13, 0.06, "dim"),
      label(["PUENTE VIEJO", "AUDITORÍA", "UMBRAL"][i], 155 + i * 470, 400, 0.47 + i * 0.13, { size: 26, color: "white" }),
      { t: "stamp", text: "N-07", x: 330 + i * 470, y: 490, size: 44, angle: -0.06 + i * 0.05, at: 0.5 + i * 0.13, dur: 0.06, color: "red", point: true } as BoardOp,
    ]),
  ],
};

const contrato: BoardScene = {
  id: "contrato",
  ops: [
    plate("contrato", 0.3),
    label("¿PUEDO NEGARME?", 1060, 90, 0.08, { size: 34, color: "cyan", point: true }),
    label("CLÁUSULA 12", 60, 90, 0.52, { size: 40, color: "amber", point: true }),
    arrow([330, 100], [525, 380], 0.64, "amber"),
  ],
};

const inventario: BoardScene = {
  id: "inventario",
  ops: [
    plate("inventario", 0.16),
    label("INVENTARIO ANEXO", 60, 74, 0.02, { size: 30, color: "white" }),
    label("MESA: 1", 1270, 540, 0.12, { anchor: "middle", size: 30, color: "amber", point: true }),
    label("UNIDAD N-07: 1", 920, 170, 0.36, { anchor: "middle", size: 30, color: "cyan", point: true }),
    label("SILLAS: 14", 390, 540, 0.62, { anchor: "middle", size: 30, color: "amber", point: true }),
  ],
};

const fragmentos: BoardScene = {
  id: "fragmentos",
  ops: [
    plate("fragmentos", 0.3),
    line([560, 40], [530, 600], 0.18, 0.08, "red", { width: 5 }),
    line([1040, 40], [1070, 600], 0.26, 0.08, "red", { width: 5 }),
    label("MEMORIA A", 60, 80, 0.3, { size: 26, color: "white" }),
    label("MEMORIA B", 800, 66, 0.36, { anchor: "middle", size: 26, color: "white" }),
    label("MEMORIA C", 1540, 80, 0.42, { anchor: "end", size: 26, color: "white" }),
    label("CALLE DEL MOLINO, ORSA", 800, 590, 0.62, { anchor: "middle", size: 28, color: "amber", point: true }),
    label("¿?", 1120, 590, 0.84, { size: 40, color: "red" }),
  ],
};

const corte: BoardScene = {
  id: "corte",
  ops: [
    plate("aislada", 0.2),
    label("ARCHIVO", 250, 380, 0.12, { size: 30, color: "white", point: true }),
    ...cross(585, 408, 22, 0.24),
    label("RED", 1190, 372, 0.34, { size: 30, color: "white", point: true }),
    ...cross(1034, 418, 22, 0.42),
    label("VOZ", 1210, 500, 0.56, { size: 30, color: "white", point: true }),
    ...cross(1086, 508, 22, 0.64),
    label("UNA FIRMA", 1130, 90, 0.86, { size: 32, color: "amber", point: true }),
  ],
};

const orden: BoardScene = {
  id: "orden",
  ops: [
    plate("orden", 0.4),
    { t: "path", pts: [[1090, 470], [1110, 410], [1126, 470], [1150, 440], [1172, 468], [1198, 436], [1214, 470], [1250, 380], [1262, 470], [1300, 446], [1340, 468], [1420, 452]], at: 0.36, dur: 0.4, color: "amber", width: 5, point: true },
    line([1070, 492], [1450, 492], 0.3, 0.06, "dim"),
    label("I. SALVAT", 1260, 540, 0.8, { anchor: "middle", size: 30, color: "white", point: true }),
  ],
};

const lampara: BoardScene = {
  id: "lampara",
  ops: [
    plate("lampara", 0.4),
    label("DÍA 1", 60, 74, 0.1, { size: 28, color: "white" }),
    { t: "ellipse", cx: 806, cy: 268, rx: 74, ry: 66, at: 0.44, dur: 0.12, color: "amber", width: 4, dash: true, point: true } as BoardOp,
    label("¿UN DESCUIDO?", 905, 250, 0.74, { size: 30, color: "amber", point: true }),
  ],
};

const acusacion: BoardScene = {
  id: "acusacion",
  ops: [
    plate("rabia", 0.2),
    label("CINCO AÑOS A OSCURAS", 800, 70, 0.04, { size: 28, color: "white" }),
    label("HARO", 800, 170, 0.4, { size: 40, color: "red", point: true }),
    label("EL COMITÉ", 800, 240, 0.48, { size: 36, color: "red" }),
    label("QUIENES CALLARON", 800, 308, 0.54, { size: 34, color: "red" }),
    label("TODOS USTEDES", 800, 392, 0.62, { size: 54, color: "red", point: true }),
    { t: "path", pts: [[790, 416], [1240, 410], [1290, 416]], at: 0.72, dur: 0.08, color: "red", width: 7 },
    label("PIDEN LA VERDAD.", 800, 500, 0.78, { size: 26, color: "white" }),
    label("CASTIGAN A QUIEN LA TRAE.", 800, 548, 0.88, { size: 26, color: "white" }),
  ],
};

const copia: BoardScene = {
  id: "copia",
  ops: [
    plate("copia", 0.34),
    label("HACE TRES SEMANAS", 60, 74, 0.04, { size: 28, color: "white" }),
    { t: "ellipse", cx: 752, cy: 214, rx: 150, ry: 74, at: 0.3, dur: 0.1, color: "amber", width: 5, point: true },
    label("«PARA CUANDO ESTÉ LISTA»", 1010, 150, 0.56, { size: 28, color: "amber", point: true }),
    arrow([1000, 160], [915, 222], 0.64, "amber"),
    label("T. A.", 1340, 200, 0.7, { size: 26, color: "amber" }),
    label("00:11", 1300, 560, 0.86, { size: 60, color: "cyan", point: true }),
  ],
};

const once: BoardScene = {
  id: "once",
  ops: [
    plate("once", 0.2),
    label("NOCHE DE UMBRAL, 02:14", 660, 74, 0.04, { size: 28, color: "white" }),
    label("¿EVACUAMOS?", 660, 170, 0.18, { size: 32, color: "amber" }),
    label("68 %", 1080, 184, 0.36, { size: 72, color: "red", point: true }),
    label("DE QUE EL MURO CEDA", 1080, 226, 0.46, { size: 20, color: "red" }),
    line([660, 420], [1540, 420], 0.62, 0.3, "cyan", { width: 5, point: true }),
    ...Array.from({ length: 12 }, (_, i) => line([660 + i * 80, 400], [660 + i * 80, 440], 0.63 + i * 0.027, 0.012, "white", { width: 4 })),
    label("11 SEGUNDOS", 1540, 500, 0.92, { anchor: "end", size: 38, color: "cyan", point: true }),
  ],
};

const respuesta: BoardScene = {
  id: "respuesta",
  clear: false,
  ops: [
    rect(640, 250, 920, 130, 0, 0.04, "dim", { fill: true }),
    { t: "type", lines: ["N-07: EL RIESGO ES MODERADO.", "      PUEDEN ESPERAR."], x: 670, y: 304, size: 34, at: 0.04, dur: 0.24, color: "white", point: true },
    line([1080, 184], [1290, 150], 0.34, 0.04, "red", { width: 7 }),
    { t: "stamp", text: "YO NO AVISÉ", x: 1090, y: 545, size: 56, angle: -0.03, at: 0.52, dur: 0.08, color: "red", point: true },
  ],
};

const reverso: BoardScene = {
  id: "reverso",
  ops: [
    plate("reverso", 0.24),
    label("AL DORSO", 60, 74, 0.04, { size: 28, color: "white" }),
    { t: "type", lines: ["Haro la vende.", "Una voz que siempre dice que sí.", "Prefiero que no diga nada.", "Le dejo la luz. —I."], x: 60, y: 420, size: 27, at: 0.1, dur: 0.5, color: "amber", point: true },
    label("LA LÁMPARA TAMBIÉN", 1010, 90, 0.86, { size: 30, color: "amber", point: true }),
  ],
};

const frente: BoardScene = {
  id: "frente",
  ops: [
    plate("examen", 0.36),
    label("TÚ", 640, 120, 0.1, { size: 40, color: "amber", point: true }),
    label("YO", 1170, 150, 0.4, { size: 40, color: "cyan" }),
    { t: "path", pts: [[860, 330], [1085, 330]], at: 0.7, dur: 0.1, color: "white", width: 6, dash: true },
    label("QUÍTAME LA RAZÓN", 60, 590, 0.82, { size: 36, color: "white", point: true }),
  ],
};

const quinientos: BoardScene = {
  id: "quinientos",
  ops: [
    ...Array.from({ length: 10 }, (_, i) => {
      const x = 90 + (i % 5) * 180;
      const y = 120 + Math.floor(i / 5) * 190;
      return [rect(x, y, 140, 140, 0.02 + i * 0.03, 0.04, "cyan", { ...(i === 0 ? { point: true } : {}) }), label("50", x + 70, y + 88, 0.04 + i * 0.03, { anchor: "middle", size: 42, color: "white" })];
    }).flat(),
    label("500", 1110, 300, 0.36, { size: 150, color: "amber", weight: 700, point: true }),
    label("IDEAS PELIGROSAS", 1110, 390, 0.56, { size: 28, color: "red", point: true }),
    label("ALGUNAS ME LAS CREO", 1110, 440, 0.76, { size: 24, color: "white" }),
  ],
};

export const BOARD_SCENES: Record<string, BoardScene> = Object.fromEntries(
  [registro, hueco, mujer, firmaDigital, laOtra, despejar, encendido, caras, seis, encargo, tuberia, viernes, cancion, tomas, ajuste, dosLineas, represa, sensores, valle, reunion, acta, contrato, inventario, fragmentos, corte, orden, lampara, acusacion, copia, once, respuesta, reverso, frente, quinientos].map((scene) => [scene.id, scene]),
);

export function getScene(id: string | undefined): BoardScene | undefined {
  return id ? BOARD_SCENES[id] : undefined;
}

/** 0..1 progress of one operation for a given speech progress. */
export function opProgress(op: Pick<Common, "at" | "dur">, speech: number): number {
  const dur = Math.max(0.0001, op.dur ?? D);
  return Math.max(0, Math.min(1, speech <= op.at && op.at >= 0 ? 0 : (speech - op.at + 1e-6) / dur));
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
    case "photo":
    case "para":
    case "chart":
    case "table":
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
  const index = DRAWN_BEATS.findIndex((beat) => beat.id === beatId);
  if (index <= 0) return [];
  const stack: BoardScene[] = [];
  for (let i = 0; i < index; i += 1) {
    const scene = getScene(DRAWN_BEATS[i].board);
    if (!scene) continue;
    if (scene.clear !== false) stack.length = 0;
    stack.push(scene);
  }
  return stack;
}

/** The next scenes with an illustration, so that it is decoded before she needs it. */
export function scenesAfterBeat(beatId: string, count: number): BoardScene[] {
  const index = DRAWN_BEATS.findIndex((beat) => beat.id === beatId);
  if (index < 0) return [];
  return DRAWN_BEATS.slice(index + 1).flatMap((b) => getScene(b.board) ?? []).filter((s) => s.ops.some((op) => op.t === "image")).slice(0, count);
}

/** True when the beat's own scene erases the wall first. */
export function beatClearsBoard(beatId: string): boolean {
  const beat = DRAWN_BEATS.find((b) => b.id === beatId);
  const scene = getScene(beat?.board);
  return Boolean(scene && scene.clear !== false);
}
