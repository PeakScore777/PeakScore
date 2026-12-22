import { ZONAS } from "./zonas";
import { SEA, campo, muestraNueva, LAGOS } from "./terreno";
import { hash2 } from "./ruido";
import { ESC } from "./objetos";
import type { Cam } from "./vista";
import type { Sprites } from "./sprites";

/**
 * Animales del mapa de clanes: manadas fijas (siempre las mismas, en el mismo
 * lugar) que pastan, caminan y descansan. No hay enemigos ni personajes: es
 * solo vida. La posición de cada animal es una función del tiempo, así que no
 * hay estado que guardar ni que simular fuera de pantalla.
 */

type Hoja = { image: string; fw: number; fh: number; pivot: [number, number]; anims: Record<string, { rows: Record<string, number>; frames: number; fps: number }> };
type Granja = Record<string, Record<string, { frames: number; fw: number; fh: number; sides: { left?: string; right?: string } }>>;
type ManifestoFauna = { fauna?: Record<string, Hoja>; village?: { animals?: Granja } };

const DIRS = ["down", "left", "right", "up"];
// Metros de ancho por píxel del arte; los bichos chicos se agrandan para que se vean en el mapa.
const FACTOR: Record<string, number> = { chicken: 2.2, rabbit: 2, frog: 2.4, crow: 2, cat: 1.7, duck: 1.6, fox: 1.25, dog: 1.5, deer: 1.1, boar: 1.2 };
const CELDA = 480;

type Bicho = { sp: string; hx: number; hy: number; R: number; seed: number; agua: boolean };
const cache = new Map<number, Bicho[]>();
const tmp = muestraNueva();

const ESPECIES: Record<string, [string, number][]> = {
  campo: [["cow", 3], ["sheep", 3], ["pig", 2], ["chicken", 3], ["horse", 2], ["rabbit", 2], ["deer", 1]],
  bosque: [["deer", 4], ["fox", 2], ["boar", 2], ["rabbit", 3], ["crow", 1], ["bear", 1]],
  sabana: [["horse", 3], ["deer", 3], ["cow", 2], ["crow", 1]],
  frio: [["bear", 1], ["fox", 2], ["rabbit", 3], ["deer", 1], ["crow", 1]],
  seco: [["crow", 2], ["fox", 1], ["rabbit", 1]],
  costa: [["crow", 3], ["duck", 2], ["rabbit", 1]],
  ruina: [["rabbit", 2], ["fox", 2], ["crow", 2]],
};
const HAB_ZONA: Record<string, keyof typeof ESPECIES> = {
  aldea: "campo", pradera: "campo", "valle-flores": "campo", cafetal: "campo", rio: "campo", puerto: "campo", laguna: "campo", campamento: "campo",
  bosque: "bosque", templo: "bosque", cueva: "bosque", torre: "bosque", cascada: "bosque", manglar: "costa", cementerio: "ruina", ruinas: "ruina", mina: "seco",
  sabana: "sabana", nevado: "frio", paramo: "frio", desierto: "seco", playa: "costa", "isla-tesoro": "costa", volcan: "seco",
};

/** Celdas que se pueden generar en este cuadro (el resto espera al siguiente: sin picos al entrar a zonas nuevas). */
const VACIO: Bicho[] = [];
let presupuesto = 2;
function manadas(ci: number, cj: number): Bicho[] {
  const key = (cj + 100) * 1000 + ci + 100;
  const hit = cache.get(key);
  if (hit) return hit;
  if (presupuesto <= 0) return VACIO;
  presupuesto--;
  const out: Bicho[] = [];
  cache.set(key, out);
  for (let a = 0; a < 3; a++) {
    const hx = ci * CELDA + hash2(ci, cj, 200 + a) * CELDA, hy = cj * CELDA + hash2(ci, cj, 210 + a) * CELDA;
    if (hx < 300 || hy < 300 || hx > 9700 || hy > 9700) continue;
    const m = campo(hx, hy, tmp);
    if (m.E < SEA + 0.03 || m.nieve > 0.7 || m.lava > 0.02 || m.bosque > 0.55 || m.agr > 0.3) continue;
    // Terreno firme en toda el área por donde se mueven.
    let seco = true;
    for (let k = 0; k < 8 && seco; k++) if (campo(hx + Math.cos(k * 0.785) * 34, hy + Math.sin(k * 0.785) * 34, tmp).E < SEA + 0.012) seco = false;
    if (!seco) continue;
    const zona = ZONAS[m.dom];
    const tabla = ESPECIES[HAB_ZONA[zona.id] ?? "campo"];
    const total = tabla.reduce((s, e) => s + e[1], 0);
    let r = hash2(ci, cj, 220 + a) * total;
    let sp = tabla[0][0];
    for (const [n, w] of tabla) { r -= w; if (r <= 0) { sp = n; break; } }
    const n = 2 + Math.floor(hash2(ci, cj, 230 + a) * (sp === "bear" || sp === "horse" ? 2 : 4));
    for (let k = 0; k < n; k++) out.push({ sp, hx: hx + (hash2(ci, cj, 240 + a * 9 + k) - 0.5) * 22, hy: hy + (hash2(ci, cj, 250 + a * 9 + k) - 0.5) * 22, R: 24, seed: Math.floor(hash2(ci, cj, 260 + a * 9 + k) * 1e6), agua: false });
  }
  return out;
}

// Patos y ranas en cada lago.
const lagos: Bicho[] = [];
for (let i = 0; i < LAGOS.length; i++) {
  const lg = LAGOS[i];
  const n = i === 0 ? 7 : 3;
  for (let k = 0; k < n; k++) {
    const a = hash2(i, k, 300) * Math.PI * 2, d = 0.15 + 0.4 * hash2(i, k, 301);
    lagos.push({ sp: "duck", hx: lg.x + Math.cos(a) * lg.rx * d, hy: lg.y + Math.sin(a) * lg.ry * d, R: Math.min(30, lg.ry * 0.3), seed: i * 100 + k, agua: true });
  }
}

export class FaunaMapa {
  private imgs = new Map<string, HTMLImageElement | null>();
  constructor(private m: ManifestoFauna) {
    // Precarga todas las hojas de animales al abrir el mapa.
    for (const h of Object.values(m.fauna ?? {})) this.img(h.image);
    for (const a of Object.values(m.village?.animals ?? {})) for (const an of [a.walk, a.idle, a.swim]) for (const src of Object.values(an?.sides ?? {})) if (src) this.img(src);
  }

  private img(src: string) {
    if (this.imgs.has(src)) return this.imgs.get(src) ?? null;
    if (typeof Image === "undefined") return null;
    this.imgs.set(src, null);
    const im = new Image();
    // Se decodifica antes de usarse: así el primer dibujo de cada animal no congela el cuadro.
    im.onload = () => { void (im.decode ? im.decode().catch(() => undefined) : Promise.resolve()).then(() => this.imgs.set(src, im)); };
    im.src = src;
    return null;
  }

  private anchos = new Map<string, number>();
  /** Ancho en metros de un animal (para no calcular ni dibujar los que serían menores de 3 px). */
  private anchoM(sp: string) {
    let a = this.anchos.get(sp);
    if (a === undefined) {
      const hoja = this.m.fauna?.[sp];
      const gr = this.m.village?.animals?.[sp];
      const fw = hoja ? hoja.fw : gr?.walk?.fw ?? gr?.idle?.fw ?? 0;
      a = fw * (FACTOR[sp] ?? 1) * ESC;
      this.anchos.set(sp, a);
    }
    return a;
  }

  dibujar(g: CanvasRenderingContext2D, cam: Cam, W: number, H: number, t: number) {
    const x0 = cam.x - W / 2 / cam.z - 40, x1 = cam.x + W / 2 / cam.z + 40, y0 = cam.y - H / 2 / cam.z - 40, y1 = cam.y + H / 2 / cam.z + 40;
    const lista: { b: Bicho; x: number; y: number; dir: number; mueve: boolean }[] = [];
    presupuesto = 2;
    const ci0 = Math.floor(x0 / CELDA), ci1 = Math.floor(x1 / CELDA), cj0 = Math.floor(y0 / CELDA), cj1 = Math.floor(y1 / CELDA);
    // Una celda de margen: se generan por adelantado, antes de que entren en pantalla.
    for (let cj = cj0 - 1; cj <= cj1 + 1; cj++) for (let ci = ci0 - 1; ci <= ci1 + 1; ci++) {
      const dentro = ci >= ci0 && ci <= ci1 && cj >= cj0 && cj <= cj1;
      const lote = manadas(ci, cj);
      if (!dentro) continue;
      for (const b of lote) {
        if (this.anchoM(b.sp) * cam.z < 3) continue;
        const p = this.pos(b, t);
        if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1) lista.push({ b, ...p });
      }
    }
    for (const b of lagos) {
      if (b.hx < x0 - 60 || b.hx > x1 + 60 || b.hy < y0 - 60 || b.hy > y1 + 60) continue;
      if (this.anchoM(b.sp) * cam.z < 3) continue;
      const p = this.pos(b, t);
      if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1) lista.push({ b, ...p });
    }
    lista.sort((a, b) => a.y - b.y);
    g.imageSmoothingEnabled = true;
    for (const it of lista) this.uno(g, it.b, it.x, it.y, it.dir, it.mueve, t, cam, W, H);
  }

  /** Posición de un animal en el instante t: camina entre puntos de su zona y se detiene a descansar. */
  private pos(b: Bicho, t: number) {
    const T = (14 + (b.seed % 9)) * 1000;
    const tt = t + b.seed * 977;
    const k = Math.floor(tt / T);
    const u = (tt - k * T) / T;
    const wp = (n: number) => {
      const a = hash2(b.seed, n, 7) * Math.PI * 2, r = b.R * Math.sqrt(hash2(b.seed, n, 8));
      return [b.hx + Math.cos(a) * r, b.hy + Math.sin(a) * r];
    };
    const A = wp(k), B = wp(k + 1);
    const walk = 0.5;
    if (u < walk) {
      const e = u / walk;
      const s = e * e * (3 - 2 * e);
      const dx = B[0] - A[0], dy = B[1] - A[1];
      const dir = Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0;
      return { x: A[0] + dx * s, y: A[1] + dy * s, dir, mueve: true };
    }
    const dx = B[0] - A[0], dy = B[1] - A[1];
    return { x: B[0], y: B[1], dir: Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0, mueve: false };
  }

  private uno(g: CanvasRenderingContext2D, b: Bicho, wx: number, wy: number, dir: number, mueve: boolean, t: number, cam: Cam, W: number, H: number) {
    const sx = (wx - cam.x) * cam.z + W / 2, sy = (wy - cam.y) * cam.z + H / 2;
    const f = (FACTOR[b.sp] ?? 1) * ESC * cam.z;
    const hoja = this.m.fauna?.[b.sp];
    if (hoja) {
      const an = mueve ? hoja.anims.walk ?? hoja.anims.hop ?? hoja.anims.fly ?? hoja.anims.idle : hoja.anims.idle;
      const im = this.img(hoja.image);
      if (!an || !im) return;
      const col = Math.floor((t * an.fps) / 1000 + b.seed) % an.frames;
      const row = an.rows[DIRS[dir]] ?? 0;
      const w = hoja.fw * f, h = hoja.fh * f;
      if (w < 3) return;
      g.fillStyle = "rgba(10,24,12,0.25)";
      g.beginPath();
      g.ellipse(sx, sy, w * 0.3, w * 0.09, 0, 0, Math.PI * 2);
      g.fill();
      g.drawImage(im, col * hoja.fw, row * hoja.fh, hoja.fw, hoja.fh, sx - hoja.pivot[0] * f, sy - hoja.pivot[1] * f, w, h);
      return;
    }
    const gr = this.m.village?.animals?.[b.sp];
    if (!gr) return;
    const an = (b.agua ? gr.swim : null) ?? (mueve ? gr.walk : gr.idle) ?? gr.idle;
    if (!an) return;
    const lado = dir === 1 ? "left" : dir === 2 ? "right" : (b.seed % 2 ? "left" : "right");
    const src = an.sides[lado] ?? an.sides.left ?? an.sides.right;
    const im = src ? this.img(src) : null;
    if (!im) return;
    const w = an.fw * f, h = an.fh * f;
    if (w < 3) return;
    const col = Math.floor((t * (mueve ? 8 : 4)) / 1000 + b.seed) % an.frames;
    if (!b.agua) {
      g.fillStyle = "rgba(10,24,12,0.25)";
      g.beginPath();
      g.ellipse(sx, sy, w * 0.3, w * 0.09, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.drawImage(im, col * an.fw, 0, an.fw, an.fh, sx - w / 2, sy - h + 4 * f, w, h);
  }
}
