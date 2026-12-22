import { MUNDO, ZONAS, ZONA_POR_ID, centroDe } from "./zonas";
import { LAGOS, SEA, alturaEn } from "./terreno";
import { fbm, hash2, hashStr } from "./ruido";

/**
 * Ríos, caminos, puentes y plazas de clan. Todo sale de listas fijas de puntos
 * suavizadas con curvas: no se guarda nada y es igual en todos los dispositivos.
 */

export type Pt = [number, number];
export type Linea = { id: string; pts: Pt[]; ancho: number[]; principal?: boolean };
export type Puente = { x: number; y: number; ang: number; largo: number; ancho: number };

function catmull(p: Pt[], paso: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)];
    const n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / paso));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

/** Serpentea una línea: desplaza cada punto de lado con ruido suave, sin tocar los extremos. */
function serpentear(l: Pt[], amp: number, escala: number, semilla: number): Pt[] {
  let s = 0;
  return l.map((p, i) => {
    if (i > 0) s += Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]);
    const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const taper = Math.min(1, i / 6, (l.length - 1 - i) / 6);
    const o = (fbm(s / escala, semilla, semilla, 3) - 0.5) * 2 * amp * taper;
    return [p[0] - (dy / len) * o, p[1] + (dx / len) * o] as Pt;
  });
}

/** Mueve un extremo del río a `dest` repartiendo el desplazamiento en los 12 puntos vecinos (sin pico). */
function anclar(pts: Pt[], dest: Pt, inicio: boolean): Pt[] {
  const n = pts.length, i0 = inicio ? 0 : n - 1;
  const dx = dest[0] - pts[i0][0], dy = dest[1] - pts[i0][1];
  const K = 12;
  return pts.map((p, i) => {
    const k = inicio ? i : n - 1 - i;
    if (k >= K) return p;
    const f = 1 - k / K;
    return [p[0] + dx * f, p[1] + dy * f] as Pt;
  });
}

function cercano(pts: Pt[], q: Pt): Pt {
  let best = pts[0], bd = Infinity;
  for (const p of pts) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < bd) { bd = d; best = p; } }
  return best;
}

/** `ini`: índice del lago de donde nace. `fin`: índice de lago o id de otro río donde desemboca (si no, llega al mar). */
const RIOS: { id: string; pts: Pt[]; w0: number; w1: number; mar: boolean; ini?: number; fin?: number | string }[] = [
  { id: "funza", pts: [[4750, 2200], [5000, 2500], [5350, 2750], [5650, 3050], [5900, 3500], [6250, 3900], [6450, 4500], [6550, 5100], [6350, 5700], [6150, 6200], [6250, 6900], [6000, 7600], [5900, 8300]], w0: 12, w1: 34, mar: true, ini: 11 },
  { id: "paramo", pts: [[7250, 2150], [7300, 3000], [7050, 3800], [6700, 4400], [6450, 4520]], w0: 10, w1: 22, mar: false, ini: 10, fin: "funza" },
  { id: "bosque", pts: [[2700, 2250], [3100, 3000], [3500, 3600], [3550, 4300], [3700, 5100], [3900, 5800]], w0: 10, w1: 22, mar: false, ini: 1, fin: 0 },
  { id: "laguna", pts: [[3900, 5800], [3300, 6050], [2750, 6400], [2100, 6350], [1500, 6600], [1000, 6750]], w0: 16, w1: 30, mar: true, ini: 0 },
  { id: "cafetal", pts: [[4500, 7650], [4650, 8300], [4750, 8900]], w0: 10, w1: 22, mar: true, ini: 8 },
  { id: "campamento", pts: [[8500, 4650], [8800, 5000], [9100, 5150]], w0: 10, w1: 20, mar: true, ini: 5 },
  { id: "tributario-sur", pts: [[3100, 7900], [2700, 8250], [2300, 8550]], w0: 9, w1: 18, mar: true, ini: 7 },
  { id: "tributario-este", pts: [[8000, 6900], [8500, 7050], [9000, 7150]], w0: 9, w1: 18, mar: true, ini: 3 },
  { id: "tributario-medio", pts: [[7250, 5650], [6900, 5600], [6560, 5400]], w0: 9, w1: 16, mar: false, ini: 9, fin: "funza" },
  { id: "tributario-oeste", pts: [[4800, 3780], [5250, 3650], [5900, 3500]], w0: 8, w1: 14, mar: false, ini: 2, fin: "funza" },
];

const CAMINOS: [string, string, boolean?][] = [
  ["aldea", "pradera", true], ["aldea", "valle-flores", true], ["aldea", "laguna", true], ["aldea", "rio", true], ["aldea", "ruinas", true], ["aldea", "mina", true], ["aldea", "cafetal", true],
  ["pradera", "cueva"], ["pradera", "laguna"], ["pradera", "valle-flores"], ["valle-flores", "torre"], ["valle-flores", "cascada"], ["torre", "bosque"], ["torre", "nevado"], ["nevado", "cascada"],
  ["cascada", "rio"], ["cascada", "paramo"], ["rio", "ruinas"], ["rio", "campamento"], ["campamento", "volcan"], ["paramo", "volcan"], ["ruinas", "desierto"], ["mina", "desierto"],
  ["mina", "puerto"], ["cafetal", "puerto"], ["cafetal", "sabana"], ["sabana", "templo"], ["templo", "laguna"], ["templo", "manglar"], ["manglar", "cueva"], ["manglar", "cementerio"],
  ["cementerio", "bosque"], ["cementerio", "cueva"], ["puerto", "playa"], ["desierto", "playa"], ["laguna", "cafetal"], ["cueva", "torre"],
];

type Indice = { segs: Float32Array; ancho: Float32Array; celdas: Map<number, number[]> };
const CELDA = 256;
function indexar(lineas: Linea[]): Indice {
  const segs: number[] = [];
  const ancho: number[] = [];
  const celdas = new Map<number, number[]>();
  for (const l of lineas) {
    for (let i = 0; i < l.pts.length - 1; i++) {
      const [ax, ay] = l.pts[i], [bx, by] = l.pts[i + 1];
      const id = segs.length / 4;
      segs.push(ax, ay, bx, by);
      ancho.push((l.ancho[i] + l.ancho[i + 1]) / 2);
      const x0 = Math.floor(Math.min(ax, bx) / CELDA), x1 = Math.floor(Math.max(ax, bx) / CELDA);
      const y0 = Math.floor(Math.min(ay, by) / CELDA), y1 = Math.floor(Math.max(ay, by) / CELDA);
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        const k = cy * 1000 + cx;
        const a = celdas.get(k);
        if (a) a.push(id); else celdas.set(k, [id]);
      }
    }
  }
  return { segs: new Float32Array(segs), ancho: new Float32Array(ancho), celdas };
}

/** Distancia (m) al borde de la línea más cercana (negativa si estás encima). */
function distancia(ix: Indice, x: number, y: number, max = 120): number {
  const cx = Math.floor(x / CELDA), cy = Math.floor(y / CELDA);
  let best = Infinity;
  const r = Math.ceil(max / CELDA);
  for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++) {
    const a = ix.celdas.get(j * 1000 + i);
    if (!a) continue;
    for (const id of a) {
      const ax = ix.segs[id * 4], ay = ix.segs[id * 4 + 1], bx = ix.segs[id * 4 + 2], by = ix.segs[id * 4 + 3];
      const dx = bx - ax, dy = by - ay;
      const l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t)) - ix.ancho[id] / 2;
      if (d < best) best = d;
    }
  }
  return best;
}

function cruce(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const r: Pt = [b[0] - a[0], b[1] - a[1]], s: Pt = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-6) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
}

export type Redes = {
  descartados: string[];
  rios: Linea[];
  caminos: Linea[];
  puentes: Puente[];
  distRio: (x: number, y: number, max?: number) => number;
  distCamino: (x: number, y: number, max?: number) => number;
};

/** Fracción del camino que corre a menos de ~un ancho de río de la corriente (ir "por encima" del río). */
function pegadoARio(road: Pt[], rios: Linea[]): number {
  let n = 0, mal = 0;
  for (let i = 0; i < road.length; i += 3) {
    n++;
    const [x, y] = road[i];
    let hit = false;
    for (const r of rios) {
      for (let j = 0; j < r.pts.length && !hit; j += 2) {
        const dx = r.pts[j][0] - x, dy = r.pts[j][1] - y;
        const lim = r.ancho[j] + 14;
        if (dx * dx + dy * dy < lim * lim) hit = true;
      }
      if (hit) break;
    }
    if (hit) mal++;
  }
  return n ? mal / n : 0;
}

let cache: Redes | null = null;
export function redes(): Redes {
  if (cache) return cache;
  const hechos: Linea[] = [];
  const rios: Linea[] = RIOS.map((r, k) => {
    let pts = catmull(r.pts, 30);
    if (r.mar) {
      // Alarga el río en línea recta hasta que entre al mar.
      const a = pts[pts.length - 2], b = pts[pts.length - 1];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      let p: Pt = b;
      for (let i = 0; i < 40 && alturaEn(p[0], p[1]) > SEA - 0.02; i++) { p = [p[0] + ((b[0] - a[0]) / l) * 30, p[1] + ((b[1] - a[1]) / l) * 30]; pts.push(p); }
    }
    pts = serpentear(pts, 55, 320, 40 + k);
    // Los extremos se fijan a mano: el meandro no puede separar el río del lago, de otro río o de la orilla.
    if (r.ini !== undefined) pts = anclar(pts, [LAGOS[r.ini].x, LAGOS[r.ini].y], true);
    if (typeof r.fin === "number") pts = anclar(pts, [LAGOS[r.fin].x, LAGOS[r.fin].y], false);
    else if (typeof r.fin === "string") {
      const dest = hechos.find((q) => q.id === r.fin);
      if (dest) pts = anclar(pts, cercano(dest.pts, pts[pts.length - 1]), false);
    }
    const n = pts.length;
    const lin = { id: r.id, pts, ancho: pts.map((_, i) => r.w0 + (r.w1 - r.w0) * Math.pow(i / (n - 1), 0.8)) };
    hechos.push(lin);
    return lin;
  });

  const caminos: Linea[] = [];
  const descartados: string[] = [];
  const pasos = (A: Pt, B: Pt, off: number): Pt[] => {
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const nx = -(B[1] - A[1]) / len, ny = (B[0] - A[0]) / len;
    const mx = (A[0] + B[0]) / 2 + nx * off, my = (A[1] + B[1]) / 2 + ny * off;
    const k = Math.max(2, Math.round(len / 420));
    const base: Pt[] = [];
    for (let i = 0; i <= k; i++) {
      const t = i / k;
      // Curva cuadrática A -> (mx, my) -> B.
      const px = (1 - t) * (1 - t) * A[0] + 2 * (1 - t) * t * (2 * mx - (A[0] + B[0]) / 2) + t * t * B[0];
      const py = (1 - t) * (1 - t) * A[1] + 2 * (1 - t) * t * (2 * my - (A[1] + B[1]) / 2) + t * t * B[1];
      base.push([px, py]);
    }
    return base;
  };
  const aguaDe = (p: Pt[]) => {
    let agua = 0;
    for (let i = 0; i < p.length; i += 2) if (alturaEn(p[i][0], p[i][1]) < SEA + 0.006) agua++;
    return agua / Math.ceil(p.length / 2);
  };
  for (const [a, b, principal] of CAMINOS) {
    const A = centroDe(ZONA_POR_ID.get(a)!), B = centroDe(ZONA_POR_ID.get(b)!);
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    let mejor: Pt[] | null = null;
    // Si el camino recto cruza un lago o el mar, prueba rodeos hacia un lado y otro.
    // Además evita ir pegado a un río (solo debe cruzarlo, con puente); si no hay rodeo limpio, acepta el seco.
    let seco: Pt[] | null = null;
    for (const off of [0, 260, -260, 520, -520, 850, -850, 1250, -1250]) {
      const sm = serpentear(catmull(pasos(A, B, off), 40), Math.min(140, len * 0.09), 420, 80 + (hashStr(a + b) % 90));
      if (aguaDe(sm) > 0.02) continue;
      seco ??= sm;
      if (pegadoARio(sm, rios) <= 0.04) { mejor = sm; break; }
    }
    mejor ??= seco;
    if (!mejor) { descartados.push(`${a}-${b}`); continue; }
    caminos.push({ id: `${a}-${b}`, pts: mejor, ancho: mejor.map(() => (principal ? 9 : 6.5)), principal });
  }

  const puentes: Puente[] = [];
  for (const c of caminos) for (let i = 0; i < c.pts.length - 1; i++) for (const r of rios) for (let j = 0; j < r.pts.length - 1; j++) {
    const p = cruce(c.pts[i], c.pts[i + 1], r.pts[j], r.pts[j + 1]);
    if (!p) continue;
    if (puentes.some((q) => Math.hypot(q.x - p[0], q.y - p[1]) < 60)) continue;
    puentes.push({ x: p[0], y: p[1], ang: Math.atan2(c.pts[i + 1][1] - c.pts[i][1], c.pts[i + 1][0] - c.pts[i][0]), largo: r.ancho[j] + 16, ancho: (c.ancho[i] ?? 6.5) + 3 });
  }

  const ir = indexar(rios), ic = indexar(caminos);
  cache = { descartados, rios, caminos, puentes, distRio: (x, y, m) => distancia(ir, x, y, m), distCamino: (x, y, m) => distancia(ic, x, y, m) };
  return cache;
}

// ---------------------------------------------------------------- Plazas de clan

export type Plaza = { i: number; x: number; y: number };
const plazasCache = new Map<string, Plaza[]>();

/** Parcelas fijas donde se puede fundar un clan en una región (siempre las mismas, en el mismo orden). */
export function plazasDe(id: string): Plaza[] {
  const hit = plazasCache.get(id);
  if (hit) return hit;
  const z = ZONA_POR_ID.get(id);
  if (!z) return [];
  const R = redes();
  const out: Plaza[] = [];
  const idx = ZONAS.indexOf(z);
  const dentro = (x: number, y: number) => {
    // Pertenece a la región más cercana (en radios) para no invadir a la vecina.
    let best = 0, bd = Infinity;
    for (let k = 0; k < ZONAS.length; k++) { const d = Math.hypot(x - ZONAS[k].x, y - ZONAS[k].y) / ZONAS[k].r; if (d < bd) { bd = d; best = k; } }
    return best === idx;
  };
  const GOLD = 2.399963;
  for (let n = 0; n < 900 && out.length < z.plazas; n++) {
    const rr = z.r * (0.22 + 0.78 * Math.sqrt(n / 900)) * 0.95;
    const a = n * GOLD + hash2(n, idx, 5) * 0.4;
    const x = Math.round(z.x + Math.cos(a) * rr), y = Math.round(z.y + Math.sin(a) * rr);
    if (x < 200 || y < 200 || x > MUNDO - 200 || y > MUNDO - 200) continue;
    const E = alturaEn(x, y);
    if (E < SEA + (id === "manglar" ? 0.02 : 0.035) || E > 0.62) continue;
    if (!dentro(x, y)) continue;
    // Terreno llano en un radio de 45 m y sin agua cerca.
    let llano = true;
    const hum = id === "manglar" || id === "isla-tesoro";
    const rad = hum ? 26 : 60;
    for (let k = 0; k < 8 && llano; k++) {
      const e = alturaEn(x + Math.cos(k * 0.785) * rad, y + Math.sin(k * 0.785) * rad);
      if (e < SEA + (hum ? 0.002 : 0.012) || Math.abs(e - E) > (hum ? 0.05 : 0.02)) llano = false;
    }
    if (!llano) continue;
    if (R.distRio(x, y, 120) < 80 || R.distCamino(x, y, 80) < 45) continue;
    const [cx0, cy0] = centroDe(z);
    if (Math.hypot(x - cx0, y - cy0) < 190) continue;
    if (out.some((p) => Math.hypot(p.x - x, p.y - y) < 250)) continue;
    out.push({ i: out.length, x, y });
  }
  plazasCache.set(id, out);
  return out;
}
