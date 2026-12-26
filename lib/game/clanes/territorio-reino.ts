/**
 * Territorio del Reino (6.0): la propiedad real del clan, vista desde la ciudad.
 *
 * El mapa guarda qué parcelas compró cada clan (ids 0–15) y cada parcela tiene un polígono en metros del mundo (`poligonosDe`). La ciudad
 * murada ya no crece "un 7 % hacia" la parcela: su perímetro es el CONTORNO de la unión del óvalo base y de todos los polígonos comprados.
 *
 *   mundo (m)  ──proyección radial──▶  escena (px, 1 celda = 16 px)
 *
 * Proyección: dentro del territorio base (radio `radioBase(nivel)`) se usa la misma escala que el mapa (px por metro = 1920 / anchoCiudad),
 * así lo que ya existe no se mueve. Fuera de ese radio la escala se comprime (una parcela a 345 m del centro cae a ~1700 px): conserva la
 * dirección, la forma y el tamaño relativo de cada parcela, y las parcelas contiguas siguen compartiendo borde (la proyección es continua
 * y monótona), de modo que sus fronteras internas desaparecen al hacer la unión.
 *
 * Todo es puro y determinista: la misma lista de parcelas, nivel y plaza producen siempre el mismo territorio.
 * Los polígonos dependen de la plaza del clan (ver `poligonosDe`); sin plaza se usa una canónica.
 */
import { dentroPoly, poligonosDe, radioBase, type Punto } from "@/lib/game/clanes/mundo/territorio";
import { anchoCiudad } from "@/lib/game/clanes/mundo/escala";

export const CELDA = 16;
/** Centro de la ciudad: en px de escena y en celdas. El núcleo ocupa 120 × 80 celdas (1920 × 1280 px) y no se mueve nunca. */
export const CENTRO_PX = { x: 960, y: 640 } as const;
export const CENTRO_CELDA = { x: 60, y: 40 } as const;
/** Semiejes del óvalo base (celdas): la muralla de un reino sin parcelas. */
export const OVALO = { a: 50.8, b: 29.6 } as const;
/** Radio de escena (px) al que llega el punto más lejano de todas las parcelas (a ~375 m del centro). */
const RADIO_MAX_PX = 1450, RADIO_MAX_M = 375;
/** Margen de celdas libres alrededor del territorio dentro de la rejilla: caben el foso y la segunda muralla. */
const MARGEN = 12;

export type Plaza = { x: number; y: number };
export const PLAZA_CANON: Plaza = { x: 5000, y: 5000 };

/** A qué se dedica cada parcela nueva (determinista, por dirección y anillo). */
export type Vocacion = "agricola" | "militar" | "residencial" | "comercial" | "noble" | "industrial";
const VOCACION_DIR: Vocacion[] = ["agricola", "militar", "residencial", "comercial", "agricola", "noble", "noble", "industrial"];
export const vocacionDe = (id: number): Vocacion => VOCACION_DIR[((id % 8) + 8) % 8];
/** Nombre legible de la dirección de una parcela (0 = este, ángulo creciente hacia el sur). */
export const DIRECCIONES = ["este", "sureste", "sur", "suroeste", "oeste", "noroeste", "norte", "noreste"] as const;

export type Proyeccion = {
  /** px de escena por metro dentro del territorio base */
  k: number;
  /** radio base en metros y su equivalente en px */
  R: number; Rpx: number;
  /** px de escena por metro fuera del territorio base */
  s: number;
  aEscena: (xm: number, ym: number) => [number, number];
  aMundo: (px: number, py: number) => [number, number];
};

const PROY = new Map<number, Proyeccion>();
/** Proyección del nivel `nivel` y de la plaza dada (la plaza solo traslada: no cambia la escala). */
export function proyeccion(nivel: number, plaza: Plaza = PLAZA_CANON): Proyeccion {
  const n = Math.max(1, Math.min(40, Math.floor(Number(nivel) || 1)));
  const base = PROY.get(n) ?? (() => {
    const k = 1920 / anchoCiudad(n), R = radioBase(n), Rpx = k * R;
    const s = (RADIO_MAX_PX - Rpx) / (RADIO_MAX_M - R);
    const p: Proyeccion = { k, R, Rpx, s, aEscena: () => [0, 0], aMundo: () => [0, 0] };
    PROY.set(n, p);
    return p;
  })();
  const gr = (r: number) => (r <= base.R ? r * base.k : base.Rpx + (r - base.R) * base.s);
  const gi = (rp: number) => (rp <= base.Rpx ? rp / base.k : base.R + (rp - base.Rpx) / base.s);
  return {
    ...base,
    aEscena: (xm, ym) => {
      const dx = xm - plaza.x, dy = ym - plaza.y, r = Math.hypot(dx, dy) || 1e-9, g = gr(r) / r;
      return [CENTRO_PX.x + dx * g, CENTRO_PX.y + dy * g];
    },
    aMundo: (px, py) => {
      const dx = px - CENTRO_PX.x, dy = py - CENTRO_PX.y, r = Math.hypot(dx, dy) || 1e-9, g = gi(r) / r;
      return [plaza.x + dx * g, plaza.y + dy * g];
    },
  };
}

export type Territorio = {
  ids: number[];
  nivel: number;
  /** Rejilla extendida en celdas: esquina (x0, y0) —puede ser negativa— y tamaño. El núcleo 0..120 × 0..80 siempre cabe dentro. */
  x0: number; y0: number; w: number; h: number;
  /** 1 = celda dentro del territorio (óvalo base ∪ parcelas ∪ el tramo de territorio base que las une con la ciudad) */
  dentro: Uint8Array;
  /** parcela dueña de cada celda de extensión (−1 = óvalo base / sin dueño) */
  lote: Int8Array;
  /** distancia (celdas) de una celda interior al exterior más cercano, y de una exterior al interior más cercano */
  dIn: Float32Array; dOut: Float32Array;
  /** parcelas que no se tocan con el territorio principal: no se amurallan (ver `aislados`) */
  aislados: number[];
  /** Caja de la escena en px (siempre incluye el núcleo 0..1920 × 0..1280). */
  bbox: { x0: number; y0: number; x1: number; y1: number };
  /** celdas de la extensión (dentro, fuera del óvalo base): donde se planifican los barrios nuevos */
  extension: number;
  /** por parcela: celdas, caja en celdas y centroide (px) */
  lotes: { id: number; celdas: number; cx: number; cy: number; x0: number; y0: number; x1: number; y1: number; area: number }[];
};

const enOvalo = (cx: number, cy: number, f = 1) => {
  const u = (cx + 0.5 - CENTRO_CELDA.x) / (OVALO.a * f), v = (cy + 0.5 - CENTRO_CELDA.y) / (OVALO.b * f);
  return u * u + v * v <= 1;
};

/** Transformada de distancia euclídea (Felzenszwalb): distancia de cada celda a la más cercana donde `mask[i] === valor`. */
function distancia(mask: Uint8Array, w: number, h: number, valor: number): Float32Array {
  const INF = 1e12, f = new Float64Array(Math.max(w, h)), d = new Float64Array(Math.max(w, h)), v = new Int32Array(Math.max(w, h)), z = new Float64Array(Math.max(w, h) + 1);
  const g = new Float64Array(w * h);
  const pasar = (n: number) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = mask[y * w + x] === valor ? 0 : INF;
    pasar(h);
    for (let y = 0; y < h; y++) g[y * w + x] = d[y];
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x];
    pasar(w);
    for (let x = 0; x < w; x++) out[y * w + x] = Math.sqrt(d[x]);
  }
  return out;
}

const CACHE = new Map<string, Territorio>();

/** Territorio de un clan con las parcelas `ids` (0–15) en el nivel dado. Con `ids` vacío es el óvalo base. */
export function territorioDe(ids: number[], nivel: number, plaza: Plaza = PLAZA_CANON): Territorio {
  const lim = [...new Set(ids.filter((i) => Number.isInteger(i) && i >= 0 && i < 16))].sort((p, q) => p - q);
  const n = Math.max(1, Math.min(40, Math.floor(Number(nivel) || 1)));
  const clave = `${lim.join(",")}|${n}|${Math.round(plaza.x)},${Math.round(plaza.y)}`;
  const hit = CACHE.get(clave);
  if (hit) return hit;

  const P = proyeccion(n, plaza), polis = lim.length ? poligonosDe(plaza) : [];
  // Cada parcela vista desde la plaza: caja en el mundo y abanico de ángulos que ocupa (para el tramo del territorio base que la une con la ciudad).
  const info = lim.map((id) => {
    const poly = polis[id] as Punto[];
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const [x, y] of poly) { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
    // Ángulo central = el del centro de la parcela; el abanico es el máximo desvío angular de sus vértices.
    const cx = (bx0 + bx1) / 2 - plaza.x, cy = (by0 + by1) / 2 - plaza.y, ac = Math.atan2(cy, cx);
    let span = 0;
    for (const [x, y] of poly) { let d = Math.atan2(y - plaza.y, x - plaza.x) - ac; d = Math.atan2(Math.sin(d), Math.cos(d)); span = Math.max(span, Math.abs(d)); }
    return { id, poly, bx0, by0, bx1, by1, ac, span: Math.min(span, Math.PI / 3) };
  });

  // Caja de la escena: núcleo + parcelas (cada vértice proyectado) + margen.
  let x0 = 0, y0 = 0, x1 = 1920, y1 = 1280;
  for (const q of info) for (const [mx, my] of q.poly) { const [sx, sy] = P.aEscena(mx, my); x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy); }
  // Los tramos del territorio base hacia cada parcela llegan hasta el radio base: también entran en la caja.
  for (const q of info) for (let t = -1; t <= 1; t += 0.25) { const a = q.ac + t * q.span; x0 = Math.min(x0, CENTRO_PX.x + Math.cos(a) * P.Rpx); y0 = Math.min(y0, CENTRO_PX.y + Math.sin(a) * P.Rpx); x1 = Math.max(x1, CENTRO_PX.x + Math.cos(a) * P.Rpx); y1 = Math.max(y1, CENTRO_PX.y + Math.sin(a) * P.Rpx); }
  const gx0 = Math.floor(x0 / CELDA) - MARGEN, gy0 = Math.floor(y0 / CELDA) - MARGEN;
  const gx1 = Math.ceil(x1 / CELDA) + MARGEN, gy1 = Math.ceil(y1 / CELDA) + MARGEN;
  // Sin parcelas la rejilla es exactamente el núcleo.
  const base = lim.length === 0;
  const X0 = base ? 0 : Math.min(0, gx0), Y0 = base ? 0 : Math.min(0, gy0);
  const W = (base ? 120 : Math.max(120, gx1)) - X0, H = (base ? 80 : Math.max(80, gy1)) - Y0;

  const dentro = new Uint8Array(W * H), lote = new Int8Array(W * H).fill(-1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const cx = X0 + i, cy = Y0 + j;
    if (enOvalo(cx, cy)) { dentro[j * W + i] = 1; continue; }
    if (!info.length) continue;
    const px = cx * CELDA + CELDA / 2, py = cy * CELDA + CELDA / 2;
    const rpx = Math.hypot(px - CENTRO_PX.x, py - CENTRO_PX.y);
    if (rpx > RADIO_MAX_PX + 60) continue;
    const [mx, my] = P.aMundo(px, py);
    for (const q of info) {
      if (mx >= q.bx0 && mx <= q.bx1 && my >= q.by0 && my <= q.by1 && dentroPoly(q.poly, mx, my)) { dentro[j * W + i] = 1; lote[j * W + i] = q.id; break; }
      // Tramo del territorio base entre el óvalo y la parcela: dentro del radio base y en el abanico angular de la parcela.
      if (rpx <= P.Rpx) {
        let d = Math.atan2(py - CENTRO_PX.y, px - CENTRO_PX.x) - q.ac; d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) <= q.span * 0.92) { dentro[j * W + i] = 1; lote[j * W + i] = q.id; break; }
      }
    }
  }

  // Cierre morfológico de 2,5 celdas (rellena grietas entre parcelas contiguas) y relleno de huecos: el territorio no tiene lagunas interiores.
  if (info.length) {
    const dO = distancia(dentro, W, H, 1);
    const grande = new Uint8Array(W * H);
    for (let k = 0; k < W * H; k++) grande[k] = dentro[k] || dO[k] <= 2.5 ? 1 : 0;
    const dI = distancia(grande, W, H, 0);
    for (let k = 0; k < W * H; k++) if (!dentro[k] && grande[k] && dI[k] > 2.5) { dentro[k] = 1; if (lote[k] < 0) lote[k] = -2; }
    // Huecos: las celdas no incluidas que no se alcanzan desde el borde de la rejilla.
    const fuera = new Uint8Array(W * H), q: number[] = [];
    for (let i = 0; i < W; i++) for (const j of [0, H - 1]) { const k = j * W + i; if (!dentro[k] && !fuera[k]) { fuera[k] = 1; q.push(k); } }
    for (let j = 0; j < H; j++) for (const i of [0, W - 1]) { const k = j * W + i; if (!dentro[k] && !fuera[k]) { fuera[k] = 1; q.push(k); } }
    for (let h = 0; h < q.length; h++) {
      const c = q[h], cx = c % W, cy = (c / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = ny * W + nx;
        if (!dentro[k] && !fuera[k]) { fuera[k] = 1; q.push(k); }
      }
    }
    for (let k = 0; k < W * H; k++) if (!dentro[k] && !fuera[k]) { dentro[k] = 1; lote[k] = -2; }
    // Las celdas añadidas (−2) heredan la parcela más cercana de su fila para la vocación; sin vecino se quedan como base.
    for (let j = 0; j < H; j++) { let ult = -1; for (let i = 0; i < W; i++) { const k = j * W + i; if (lote[k] >= 0) ult = lote[k]; else if (lote[k] === -2) lote[k] = ult; } }
    for (let k = 0; k < W * H; k++) if (lote[k] === -2) lote[k] = -1;
  }
  // Un solo territorio: se queda con la componente conexa del centro; el resto (parcelas sueltas) queda como aislado.
  const comp = new Uint8Array(W * H);
  const cola: number[] = [];
  const ic = (CENTRO_CELDA.y - Y0) * W + (CENTRO_CELDA.x - X0);
  if (dentro[ic]) { comp[ic] = 1; cola.push(ic); }
  for (let q = 0; q < cola.length; q++) {
    const c = cola[q], cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const k = ny * W + nx;
      if (dentro[k] && !comp[k]) { comp[k] = 1; cola.push(k); }
    }
  }
  const aislados: number[] = [];
  for (const q of info) {
    let propios = 0, enComp = 0;
    for (let k = 0; k < W * H; k++) if (lote[k] === q.id) { propios++; if (comp[k]) enComp++; }
    if (propios && !enComp) aislados.push(q.id);
  }
  let extension = 0;
  const celdasPorLote = new Map<number, { n: number; sx: number; sy: number; x0: number; y0: number; x1: number; y1: number }>();
  for (let k = 0; k < W * H; k++) {
    if (dentro[k] && !comp[k]) { dentro[k] = 0; lote[k] = -1; continue; }
    if (!dentro[k]) continue;
    const cx = X0 + (k % W), cy = Y0 + ((k / W) | 0);
    if (lote[k] >= 0 && !enOvalo(cx, cy)) {
      extension++;
      const r = celdasPorLote.get(lote[k]) ?? { n: 0, sx: 0, sy: 0, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
      r.n++; r.sx += cx; r.sy += cy; r.x0 = Math.min(r.x0, cx); r.y0 = Math.min(r.y0, cy); r.x1 = Math.max(r.x1, cx); r.y1 = Math.max(r.y1, cy);
      celdasPorLote.set(lote[k], r);
    }
  }
  const dIn = distancia(dentro, W, H, 0), dOut = distancia(dentro, W, H, 1);
  const T: Territorio = {
    ids: lim, nivel: n, x0: X0, y0: Y0, w: W, h: H, dentro, lote, dIn, dOut, aislados,
    bbox: { x0: X0 * CELDA, y0: Y0 * CELDA, x1: (X0 + W) * CELDA, y1: (Y0 + H) * CELDA },
    extension,
    lotes: lim.map((id) => { const r = celdasPorLote.get(id); return r ? { id, celdas: r.n, cx: (r.sx / r.n) * CELDA + CELDA / 2, cy: (r.sy / r.n) * CELDA + CELDA / 2, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, area: r.n * CELDA * CELDA } : { id, celdas: 0, cx: 0, cy: 0, x0: 0, y0: 0, x1: 0, y1: 0, area: 0 }; }),
  };
  CACHE.set(clave, T);
  if (CACHE.size > 24) CACHE.delete(CACHE.keys().next().value as string);
  return T;
}

const idx = (T: Territorio, x: number, y: number) => (y - T.y0) * T.w + (x - T.x0);
const fuera = (T: Territorio, x: number, y: number) => x < T.x0 || y < T.y0 || x >= T.x0 + T.w || y >= T.y0 + T.h;
/** ¿La celda (x, y) está dentro del territorio? */
export const celdaDentro = (T: Territorio, x: number, y: number) => !fuera(T, x, y) && T.dentro[idx(T, x, y)] === 1;
/** Distancia (celdas) de una celda interior a la frontera del territorio (0 fuera). */
export const hondura = (T: Territorio, x: number, y: number) => (celdaDentro(T, x, y) ? T.dIn[idx(T, x, y)] : 0);
/** ¿Cae el punto (px) dentro del territorio con al menos `margen` px hasta la frontera? */
export const puntoDentro = (T: Territorio, px: number, py: number, margen = 0) => {
  const cx = Math.floor(px / CELDA), cy = Math.floor(py / CELDA);
  return celdaDentro(T, cx, cy) && (hondura(T, cx, cy) - 0.5) * CELDA >= margen;
};
/**
 * Región desplazada: t > 0 la encoge t celdas (interior), t < 0 la agranda |t| celdas (exterior: foso, segunda muralla).
 * Con el óvalo base equivale a `dentro(x, y, A1 − t, B1 − t)` de la muralla clásica, hasta la discretización de la celda.
 */
export function dentroDesp(T: Territorio, x: number, y: number, t: number): boolean {
  if (fuera(T, x, y)) return false;
  const k = idx(T, x, y);
  if (t >= 0) return T.dentro[k] === 1 && T.dIn[k] - 0.5 >= t;
  return T.dentro[k] === 1 || T.dOut[k] - 0.5 <= -t;
}

/** Contorno ordenado (celdas de la corona interior, de grosor `g`) desde el ángulo del portón y en sentido horario. */
export function corona(T: Territorio, aExt: number, grosor: number, hueco: (x: number, y: number) => boolean): [number, number][] {
  // `aExt` > 0 agranda (para foso y 2ª muralla) y `aExt` < 0 es interior; la corona es la banda entre `aExt` y `aExt + grosor` hacia adentro.
  const out: { c: [number, number]; k: number }[] = [];
  for (let y = T.y0; y < T.y0 + T.h; y++) for (let x = T.x0; x < T.x0 + T.w; x++) {
    if (!dentroDesp(T, x, y, -aExt) || dentroDesp(T, x, y, -aExt + grosor) || hueco(x, y)) continue;
    const ang = (Math.atan2(y + 0.5 - CENTRO_CELDA.y, x + 0.5 - CENTRO_CELDA.x) * 180) / Math.PI;
    out.push({ c: [x, y], k: (ang - 90 + 360) % 360 });
  }
  return out.sort((p, q) => p.k - q.k).map((q) => q.c);
}

/** Distancia (celdas) del centro al borde del territorio en el ángulo dado (grados, 0 = este, 90 = sur), por el tramo continuo desde el centro. */
export function radioContorno(T: Territorio, ang: number): number {
  const r = (ang * Math.PI) / 180, cx = Math.cos(r), cy = Math.sin(r);
  let ult = 0;
  for (let t = 0; t < 400; t += 0.5) {
    const x = Math.floor(CENTRO_CELDA.x + 0.5 + cx * t), y = Math.floor(CENTRO_CELDA.y + 0.5 + cy * t);
    if (!celdaDentro(T, x, y)) break;
    ult = t;
  }
  return ult;
}
/** Radio del óvalo base en el mismo ángulo (celdas). */
export const radioOvalo = (ang: number) => { const r = (ang * Math.PI) / 180; return 1 / Math.sqrt((Math.cos(r) / OVALO.a) ** 2 + (Math.sin(r) / OVALO.b) ** 2); };

/** Dirección en la que conviene comprar el siguiente terreno si hace falta espacio: la primera libre en el orden norte, sur, este, oeste, diagonales. */
export function sugerirParcela(ids: number[]): { id: number; direccion: string } | null {
  const ya = new Set(ids);
  const orden = [6, 2, 0, 4, 7, 3, 1, 5];
  const id = orden.find((d) => !ya.has(d));
  return id === undefined ? null : { id, direccion: DIRECCIONES[id] };
}
