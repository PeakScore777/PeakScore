import { MUNDO, ZONAS, hexRGB, type Flora, type RGB } from "./zonas";
import { clamp, fbm, mix, smooth, vnoise } from "./ruido";

/**
 * Terreno del mundo de los clanes: una función pura (x, y en metros) que
 * devuelve altura, color de suelo, bosque, campos, nieve, lava, flores, etc.
 * No guarda nada: cada pedazo del mapa se calcula cuando hace falta.
 */

export const SEA = 0.32;

export type Muestra = {
  E: number;
  r: number;
  g: number;
  b: number;
  bosque: number;
  agr: number;
  nieve: number;
  lava: number;
  flores: number;
  duna: number;
  pantano: number;
  terraza: number;
  dom: number;
};
export const muestraNueva = (): Muestra => ({ E: 0, r: 0, g: 0, b: 0, bosque: 0, agr: 0, nieve: 0, lava: 0, flores: 0, duna: 0, pantano: 0, terraza: 0, dom: 0 });

const COL = ZONAS.map((z) => ({ a: hexRGB(z.col.a), b: hexRGB(z.col.b), c: hexRGB(z.col.c) }));
const IDX = Object.fromEntries(ZONAS.map((z, i) => [z.id, i])) as Record<string, number>;
const NEV = IDX.nevado;
const VOL = IDX.volcan;
const DES = IDX.desierto;
const CAF = IDX.cafetal;
const MAN = IDX.manglar;
const PLA = IDX.playa;
const ISL = IDX["isla-tesoro"];
const FLOR: Record<string, number> = { "valle-flores": 1, pradera: 0.5, aldea: 0.2, laguna: 0.22, cascada: 0.25, puerto: 0.1, templo: 0.12, rio: 0.15 };
const FLORAS: Flora[] = ZONAS.map((z) => z.flora);
export const floraDe = (dom: number): Flora => FLORAS[dom] ?? "roble";

type Lago = { x: number; y: number; rx: number; ry: number; prof: number; s: number };
export const LAGOS: Lago[] = [
  { x: 3900, y: 5800, rx: 560, ry: 360, prof: 0.2, s: 21 },
  { x: 2700, y: 2250, rx: 210, ry: 150, prof: 0.2, s: 22 },
  { x: 4800, y: 3780, rx: 170, ry: 115, prof: 0.2, s: 23 },
  { x: 8000, y: 6900, rx: 120, ry: 85, prof: 0.2, s: 24 },
  { x: 5650, y: 3050, rx: 80, ry: 55, prof: 0.24, s: 25 },
  { x: 8500, y: 4650, rx: 150, ry: 100, prof: 0.2, s: 26 },
  { x: 2100, y: 6350, rx: 170, ry: 120, prof: 0.2, s: 27 },
  { x: 3100, y: 7900, rx: 140, ry: 95, prof: 0.2, s: 28 },
  { x: 4500, y: 7650, rx: 130, ry: 85, prof: 0.2, s: 29 },
  { x: 7250, y: 5650, rx: 130, ry: 85, prof: 0.2, s: 30 },
  { x: 7250, y: 2150, rx: 230, ry: 150, prof: 0.22, s: 31 },
  { x: 4750, y: 2200, rx: 210, ry: 130, prof: 0.26, s: 32 },
];

/** Calcula todos los campos del terreno en un punto. */
export function campo(x: number, y: number, o: Muestra, q = 1): Muestra {
  let L = -1;
  let sw = 0, sAlt = 0, sArb = 0, sFlo = 0;
  let ar = 0, ag = 0, ab = 0, br = 0, bg = 0, bb = 0, cr = 0, cg = 0, cb = 0;
  let agr = 0, best = 0, bw = -1;
  let wNev = 0, wVol = 0, wDes = 0, wCaf = 0, wMan = 0;
  let dNev = 9, dVol = 9;
  for (let i = 0; i < ZONAS.length; i++) {
    const z = ZONAS[i];
    const dx = x - z.x;
    const dy = y - z.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const cone = 1 - d / (z.r * 1.42);
    if (cone > L) L = cone;
    const w0 = 1 - d / (z.r * 1.9);
    if (w0 <= 0) continue;
    const w = w0 * w0;
    sw += w;
    sAlt += w * z.alt;
    sArb += w * z.arbol;
    const k = COL[i];
    ar += w * k.a[0]; ag += w * k.a[1]; ab += w * k.a[2];
    br += w * k.b[0]; bg += w * k.b[1]; bb += w * k.b[2];
    cr += w * k.c[0]; cg += w * k.c[1]; cb += w * k.c[2];
    const f = FLOR[z.id];
    if (f) sFlo += w * f;
    if (w > bw) { bw = w; best = i; }
    if (z.campos) {
      const q = d / z.r;
      const a = z.campos * smooth(0.3, 0.5, q) * (1 - smooth(0.72, 1.05, q));
      if (a > agr) agr = a;
    }
    if (i === NEV) { wNev = w; dNev = d / z.r; }
    else if (i === VOL) { wVol = w; dVol = d / z.r; }
    else if (i === DES) wDes = w;
    else if (i === CAF) wCaf = w;
    else if (i === MAN) wMan = w;
    else if (i === PLA || i === ISL) wDes += w * 0.25;
  }
  if (sw <= 0) { sw = 1; ar = 127; ag = 192; ab = 74; br = 160; bg = 200; bb = 100; cr = 79; cg = 143; cb = 53; }

  // Forma de la isla: unión de las zonas + ruido de costa + océano en los bordes.
  const ex = Math.abs(x - MUNDO / 2) / (MUNDO / 2);
  const ey = Math.abs(y - MUNDO / 2) / (MUNDO / 2);
  const edge = (1 - Math.pow(ex * ex * ex + ey * ey * ey, 1 / 3)) * (MUNDO / 2);
  let v = L + (fbm(x / 1300, y / 1300, 11, q ? 6 : 4) - 0.5) * 0.9 + (fbm(x / 300, y / 300, 12, q ? 3 : 2) - 0.5) * 0.14;
  v -= (1 - smooth(0, 900, edge)) * 0.8;
  const s0 = clamp(v - 0.1, -1.2, 0.2);
  let E = SEA + (s0 < 0 ? s0 * 0.12 : s0 * 0.3);

  // Relieve: colinas por zona + picos del nevado y del volcán.
  const rid = fbm(x / 650, y / 650, 13, q ? 5 : 3);
  const alt = sAlt / sw;
  let rel = alt * (0.25 + 0.9 * rid) * 0.3;
  if (dNev < 0.95) { const p = 1 - dNev / 0.95; rel += 0.34 * p * p * (0.7 + 0.6 * rid); }
  let lava = 0;
  if (dVol < 1.1) {
    const p = Math.max(0, 1 - dVol / 0.9);
    rel += 0.36 * Math.pow(p, 1.15);
    rel -= 0.2 * smooth(0.2, 0.05, dVol);
    lava = smooth(0.13, 0.06, dVol);
    const rg = 1 - Math.abs(2 * fbm(x / 260, y / 260, 18, q ? 3 : 2) - 1);
    lava = Math.max(lava, smooth(0.95, 0.985, rg) * smooth(0.95, 0.4, dVol) * smooth(0.1, 0.2, dVol));
  }
  E += rel * smooth(0.1, 0.24, v);

  // Lagos.
  for (let i = 0; i < LAGOS.length; i++) {
    const lg = LAGOS[i];
    const dx = (x - lg.x) / lg.rx;
    const dy = (y - lg.y) / lg.ry;
    if (dx > 1.6 || dx < -1.6 || dy > 1.6 || dy < -1.6) continue;
    const dd = 1 - Math.sqrt(dx * dx + dy * dy) + (vnoise(x / 120, y / 120, lg.s) - 0.5) * 0.45;
    if (dd > 0) E -= lg.prof * smooth(0, 0.35, dd);
  }

  // Manglar: tierra a ras del agua con charcos.
  const pant = clamp(wMan / sw * 1.6);
  if (pant > 0.02) E = mix(E, SEA + 0.016 + (fbm(x / 90, y / 90, 14, q ? 3 : 2) - 0.5) * 0.07, pant * smooth(0.12, 0.2, v));

  // Colores del suelo.
  const inv = 1 / sw;
  const rockMix = clamp((E - 0.43) * 3.2) * smooth(0.08, 0.5, alt);
  let r = mix(ar * inv, br * inv, rockMix);
  let g = mix(ag * inv, bg * inv, rockMix);
  let b = mix(ab * inv, bb * inv, rockMix);
  const m2 = smooth(0.55, 0.8, fbm(x / 180, y / 180, 15, q ? 3 : 2)) * 0.5;
  r = mix(r, cr * inv, m2); g = mix(g, cg * inv, m2); b = mix(b, cb * inv, m2);

  const nieve = clamp(wNev * inv * 1.4) * smooth(0.5, 0.58, E + (fbm(x / 140, y / 140, 19, q ? 3 : 2) - 0.5) * 0.06);
  const clear = smooth(0.58, 0.7, vnoise(x / 140, y / 140, 16));
  const bos = (sArb * inv) * (0.55 + 0.9 * fbm(x / 300, y / 300, 17, q ? 3 : 2)) * (1 - clear * 0.92) * (1 - agr * 0.95);

  o.E = E; o.r = r; o.g = g; o.b = b;
  o.bosque = clamp(bos);
  o.agr = agr;
  o.nieve = nieve;
  o.lava = lava;
  o.flores = clamp(sFlo * inv);
  o.duna = clamp(wDes * inv * 1.3);
  o.pantano = pant;
  o.terraza = clamp(wCaf * inv * 1.2);
  o.dom = best;
  return o;
}

const tmp = muestraNueva();
export function alturaEn(x: number, y: number) {
  return campo(x, y, tmp).E;
}
export const esTierra = (x: number, y: number) => campo(x, y, tmp).E >= SEA + 0.004;
export function zonaMasCercana(x: number, y: number) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < ZONAS.length; i++) {
    const d = Math.hypot(x - ZONAS[i].x, y - ZONAS[i].y) / ZONAS[i].r;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

/** Cuadrícula de muestras de un pedazo (con una muestra extra por lado para el sombreado). */
export type Cuadricula = {
  n: number;
  paso: number;
  x0: number;
  y0: number;
  E: Float32Array; r: Float32Array; g: Float32Array; b: Float32Array;
  bos: Float32Array; agr: Float32Array; nie: Float32Array; lav: Float32Array; flo: Float32Array; dun: Float32Array; pan: Float32Array; ter: Float32Array;
  dom: Uint8Array;
};
export function nuevaCuadricula(n: number): Cuadricula {
  const f = () => new Float32Array(n * n);
  return { n, paso: 1, x0: 0, y0: 0, E: f(), r: f(), g: f(), b: f(), bos: f(), agr: f(), nie: f(), lav: f(), flo: f(), dun: f(), pan: f(), ter: f(), dom: new Uint8Array(n * n) };
}
export function llenarCuadricula(c: Cuadricula, x0: number, y0: number, paso: number, q = 1) {
  c.x0 = x0; c.y0 = y0; c.paso = paso;
  const m = muestraNueva();
  for (let j = 0; j < c.n; j++) {
    for (let i = 0; i < c.n; i++) {
      campo(x0 + i * paso, y0 + j * paso, m, q);
      const k = j * c.n + i;
      c.E[k] = m.E; c.r[k] = m.r; c.g[k] = m.g; c.b[k] = m.b;
      c.bos[k] = m.bosque; c.agr[k] = m.agr; c.nie[k] = m.nieve; c.lav[k] = m.lava; c.flo[k] = m.flores; c.dun[k] = m.duna; c.pan[k] = m.pantano; c.ter[k] = m.terraza;
      c.dom[k] = m.dom;
    }
  }
}

export type { RGB };
