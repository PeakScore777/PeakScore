/**
 * Planificador urbano del Reino: un solo lugar donde se decide qué va dónde.
 *
 * Escala local del clan: lienzo de 1920 x 1280 px (120 x 80 celdas de 16 px), cuatro veces la superficie del diseño anterior, con los
 * sprites a escala nativa (no se amplía ningún sprite: se amplía el suelo). Es independiente de la cámara del mundo: el mapa solo
 * escala el lienzo entero al ancho en metros del territorio del clan (ver mundo/escala.ts), así que el territorio compartido, las plazas
 * de fundación y las parcelas guardadas no cambian.
 *
 * La ciudad es un óvalo amurallado (ver `geometria` en capital.ts) con la ciudadela en el centro geométrico y cuatro distritos a su
 * alrededor; las viviendas van en manzanas entre ellos:
 *
 *                    NORTE  distrito cultural (biblioteca, jardines geométricos, plaza de los monumentos)
 *      OESTE  comercial (mercado)        CIUDADELA          ESTE  industrial (herrería, talleres, depósitos, molino)
 *                    SUR    plaza de entrada, avenida, portón, cuartel y casas de la guardia
 *
 * Manzanas (de cuatro tipos): pequeña (una fila de casas con huerto), mediana (dos filas espalda con espalda), de mayor categoría
 * (casas grandes con jardín) y con patio comunitario (casas alrededor de un pozo y un parque). No se repite la misma composición.
 *
 * Todo es determinista: no hay azar ni estado. Las huellas de las casas se validan contra calles, plazas y distritos (`casasPlan`).
 * Nada llena el territorio por sí solo: un tramo de las manzanas queda siempre libre para construir después.
 */
export type Rect = { x0: number; y0: number; x1: number; y1: number };
const CELDA = 16;

export const CENTRO = { x: 960, y: 640 } as const;
/** Semiejes del espacio libre dentro de la muralla base (px): (A1 - 2,4) y (B1 - 2,4) celdas. Las casas deben caber en este óvalo. */
export const LIBRE = { rx: (50.8 - 2.4) * CELDA, ry: (29.6 - 2.4) * CELDA } as const;
const enOvalo = (x: number, y: number, f = 1) => ((x - CENTRO.x) / (LIBRE.rx * f)) ** 2 + ((y - CENTRO.y) / (LIBRE.ry * f)) ** 2 <= 1;

/** Recinto de piedra de la ciudadela, en celdas: 28 x 23 (3.1: complejo real ampliado) centrado en el centro geométrico (primera muralla). */
export const CIUDADELA: Rect = { x0: 46, y0: 28, x1: 73, y1: 50 };
/** Hueco del recinto hacia la plaza real (celdas, en la fila inferior del recinto). */
export const ENTRADA_CIUDADELA = { x0: 58, x1: 61, y: 50 } as const;
/** Plaza real: delante de la entrada de la ciudadela, de anillo a anillo. */
export const PLAZA_REAL: Rect = { x0: 42, y0: 51, x1: 77, y1: 60 };
/** Calles, en celdas. La avenida (x 58..61) se prolonga desde la plaza hasta el portón; su largo lo da la muralla. */
export const CALLES = {
  /** anillo vial alrededor de ciudadela y plaza real */
  anillo: [
    { x0: 40, y0: 26, x1: 79, y1: 27 }, // norte (separa la plaza cultural de la ciudadela)
    { x0: 40, y0: 26, x1: 41, y1: 64 }, // oeste
    { x0: 78, y0: 26, x1: 79, y1: 64 }, // este
    { x0: 40, y0: 63, x1: 79, y1: 64 }, // sur
  ] satisfies Rect[],
  bulevar: [{ x0: 12, y0: 39, x1: 39, y1: 40 }, { x0: 80, y0: 39, x1: 107, y1: 40 }] satisfies Rect[],
  /** calles entre manzanas */
  barrio: [
    { x0: 24, y0: 24, x1: 25, y1: 57 }, { x0: 94, y0: 24, x1: 95, y1: 57 }, // verticales
    { x0: 14, y0: 28, x1: 39, y1: 29 }, { x0: 80, y0: 28, x1: 106, y1: 29 }, // entre las manzanas del norte
    { x0: 14, y0: 50, x1: 39, y1: 51 }, { x0: 80, y0: 50, x1: 106, y1: 51 }, // entre mercado/taller y mercado/cuartel
    { x0: 30, y0: 60, x1: 39, y1: 61 }, // 6.0: calle sur de la manzana del suroeste (su fachada da al sur)
    // 6.0: calles interiores de las manzanas de 8 filas: la hilera de casas del norte mira a ellas (fila y0 + 3 de cada manzana)
    { x0: 26, y0: 23, x1: 37, y1: 23 }, { x0: 16, y0: 34, x1: 23, y1: 34 }, { x0: 16, y0: 44, x1: 23, y1: 44 }, { x0: 30, y0: 55, x1: 38, y1: 55 },
  ] satisfies Rect[],
  avenida: (yPortonPx: number): Rect => ({ x0: 58, y0: 61, x1: 61, y1: Math.floor(yPortonPx / CELDA) - 1 }),
} as const;

/** Distritos funcionales, en píxeles. Las casas nunca se colocan dentro. */
export const ZONAS = {
  /** norte: biblioteca, jardines geométricos y plaza de monumentos */
  cultural: { x0: 640, y0: 272, x1: 1280, y1: 416 },
  /** oeste: mercado y barrio comercial */
  mercado: { x0: 400, y0: 504, x1: 624, y1: 800 },
  /** este: herrería, talleres, depósitos y molino */
  taller: { x0: 1296, y0: 504, x1: 1520, y1: 800 },
  establos: { x0: 1528, y0: 672, x1: 1640, y1: 800 },
  /** sur-este: cuartel y patio de armas */
  militar: { x0: 1296, y0: 832, x1: 1500, y1: 940 },
} satisfies Record<string, Rect>;

export const aPx = (r: Rect): Rect => ({ x0: r.x0 * CELDA, y0: r.y0 * CELDA, x1: (r.x1 + 1) * CELDA, y1: (r.y1 + 1) * CELDA });
const choca = (a: Rect, b: Rect, m = 0) => !(a.x1 + m <= b.x0 || a.x0 - m >= b.x1 || a.y1 + m <= b.y0 || a.y0 - m >= b.y1);

/** Huella de una vivienda (centro de la base en x, y). */
export const HUELLA_CASA = { w: 44, h: 52 } as const;
export const huellaDe = (x: number, y: number, w: number = HUELLA_CASA.w, h: number = HUELLA_CASA.h): Rect => ({ x0: x - w / 2, y0: y - h, x1: x + w / 2, y1: y });

/** Largo base de la avenida: la fila de celdas bajo el óvalo de la muralla sin parcelas (ver `geometria([]).yPorton`). */
export const YPORTON_BASE = 1136;
/** Todo lo que no es vivienda y ocupa suelo de forma permanente (en px). El portón fija el largo de la avenida. */
export function reservas(yPortonPx: number = YPORTON_BASE): Rect[] {
  return [
    aPx(CIUDADELA), aPx(PLAZA_REAL), aPx(CALLES.avenida(yPortonPx)), ...CALLES.anillo.map(aPx), ...CALLES.bulevar.map(aPx), ...CALLES.barrio.map(aPx),
    ...Object.values(ZONAS),
  ];
}

export type TipoManzana = "pequena" | "mediana" | "mayor" | "patio";
export type Manzana = { r: Rect; tipo: TipoManzana };
/**
 * Manzanas residenciales (celdas): rectángulos limitados por calles. Cada tipo distribuye sus casas de forma distinta (ver `casasPlan`).
 * Las manzanas siguen el óvalo: donde la muralla deja poco fondo (esquinas del norte) solo caben las medianas del interior; los flancos
 * oeste y este del bulevar llevan manzanas distintas a cada lado (mediana y pequeña al oeste, de mayor categoría al este).
 */
export const MANZANAS: Manzana[] = [
  { r: { x0: 26, y0: 20, x1: 37, y1: 27 }, tipo: "mediana" },
  { r: { x0: 82, y0: 20, x1: 93, y1: 27 }, tipo: "patio" },
  { r: { x0: 16, y0: 31, x1: 23, y1: 38 }, tipo: "mediana" },
  { r: { x0: 16, y0: 41, x1: 23, y1: 48 }, tipo: "pequena" },
  { r: { x0: 96, y0: 31, x1: 106, y1: 37 }, tipo: "mayor" },
  { r: { x0: 30, y0: 52, x1: 38, y1: 59 }, tipo: "mediana" },
];

/** Casa: centro de la base (x, y), tipo de manzana y escala del sprite (0,58 es la casa normal). */
export type Casa = [number, number, "residencial", TipoManzana, number];
/** Plazoletas de las manzanas con patio: pozo, bancos y árboles en una plaza, no sueltos en el césped. */
export type Patio = { x: number; y: number; tipo: TipoManzana };
const MEDIDAS: Record<TipoManzana, { w: number; h: number; paso: number; e: number }> = {
  pequena: { w: 36, h: 46, paso: 56, e: 0.52 },
  mediana: { w: 44, h: 52, paso: 54, e: 0.58 },
  mayor: { w: 60, h: 68, paso: 80, e: 0.74 },
  patio: { w: 44, h: 52, paso: 54, e: 0.6 },
};
let PLAN: Casa[] | null = null;
let PATIOS: Patio[] = [];
/** Plazoletas de manzana (se calculan junto con las casas). */
export function patiosPlan(): Patio[] { casasPlan(); return PATIOS; }
/**
 * Viviendas en manzanas: se acepta una casa solo si su huella cabe en el óvalo libre y no pisa calles, plazas ni distritos. El orden
 * de llenado va de la ciudadela hacia afuera, así la ciudad crece de forma simétrica y siempre quedan solares libres en la periferia.
 */
export function casasPlan(): Casa[] {
  if (PLAN) return PLAN;
  const res = reservas();
  const cand: { x: number; y: number; d: number; tipo: TipoManzana }[] = [];
  const patios: Patio[] = [];
  for (const { r: mz, tipo } of MANZANAS) {
    const b = aPx(mz), ancho = b.x1 - b.x0, m = MEDIDAS[tipo];
    const n = Math.max(1, Math.floor((ancho - 6) / m.paso)), paso = ancho / n;
    // 6.0: una sola hilera por manzana, con la fachada (sur) a la calle; detrás va el huerto o la plazoleta. Una segunda hilera daría la espalda
    // a la calle y la fachada a los tejados de la primera: sin acceso, y el validador la rechaza.
    // Las manzanas de 8 filas o más llevan además una calle interior (fila y0 + 3, ver CALLES.barrio): la hilera norte da a ella y la sur a la calle de abajo.
    const filas = tipo !== "patio" && mz.y1 - mz.y0 >= 7 ? [b.y1 - 6, (mz.y0 + 3) * CELDA - 4] : [b.y1 - 6];
    for (let i = 0; i < n; i++) {
      // Con patio comunitario la columna central queda libre: ahí va el patio.
      if (tipo === "patio" && n >= 3 && i === Math.floor(n / 2)) continue;
      // Irregularidad planificada (3.1): cada casa se corre unos píxeles según su solar (hash de la posición, sin azar), así dos manzanas
      // nunca forman la misma hilera recta ni un reflejo exacto; la huella se valida igual más abajo.
      const base = Math.round(b.x0 + paso * (i + 0.5));
      const h0 = Math.abs(Math.sin(base * 12.9898 + b.y0 * 78.233) * 43758.5453) % 1;
      const cx = tipo === "patio" ? base : base + Math.round((h0 - 0.5) * 10);
      for (const y0 of filas) { const y = tipo === "patio" ? y0 : y0 + Math.round((((h0 * 7.13) % 1) - 0.5) * 6); cand.push({ x: cx, y, tipo, d: Math.hypot(cx - CENTRO.x, (y - CENTRO.y) * 1.6) }); }
    }
    if (tipo === "patio") patios.push({ x: Math.round((b.x0 + b.x1) / 2), y: Math.round((b.y0 + b.y1) / 2) - 18, tipo });
    // Detrás de cada hilera va un huerto o jardín: no se rellena con más casas.
    if (tipo !== "patio") patios.push({ x: Math.round((b.x0 + b.x1) / 2), y: b.y0 + 34, tipo });
  }
  cand.sort((p, q) => p.d - q.d || p.x - q.x || p.y - q.y);
  const out: Casa[] = [];
  for (const { x, y, tipo } of cand) {
    const m = MEDIDAS[tipo];
    const h = huellaDe(x, y, m.w, m.h);
    // El pie de la casa cae dentro del óvalo que capital.ts usa como límite (0,938) y las esquinas altas dentro del suelo libre.
    // Los accesorios de la casa (jardinera, buzón, humo, tendedero) también deben quedar dentro del límite.
    if (![[x - 30, y - 10], [x + 36, y - 24], [x + 8, y - 56]].every(([px, py]) => enOvalo(px, py, 0.938))) continue;
    if (!enOvalo(x, y - 10, 0.938) || ![[h.x0, h.y0], [h.x1, h.y0], [h.x0, h.y1], [h.x1, h.y1]].every(([px, py]) => enOvalo(px, py, 1))) continue;
    if (res.some((r) => choca(h, r, 2))) continue;
    if (out.some(([ox, oy, , ot]) => choca(h, huellaDe(ox, oy, MEDIDAS[ot].w, MEDIDAS[ot].h), 4))) continue;
    out.push([x, y, "residencial", tipo, m.e]);
  }
  PLAN = out;
  PATIOS = patios.filter((p) => [-70, 0, 70].every((dx) => enOvalo(p.x + dx, p.y + 20, 0.93)));
  return out;
}
