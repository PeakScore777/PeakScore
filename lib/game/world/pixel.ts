/**
 * Utilidades para pintar pixel art con código: ruido, tramado (dithering),
 * esferas sombreadas y contornos. Todo se pinta a 1x y el mundo lo escala
 * con píxeles enteros, así cada píxel se ve nítido.
 */

export type Canvas2D = { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D };

export function makeCanvas(w: number, h: number): Canvas2D {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("Este navegador no puede pintar el mundo.");
  g.imageSmoothingEnabled = false;
  return { canvas, g };
}

/** Generador pseudoaleatorio con semilla (mulberry32). */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Número entre 0 y 1 fijo para cada (x, y, semilla). */
export function hash2(x: number, y: number, seed = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Ruido de valor suave. */
export function noise2(x: number, y: number, seed = 0) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Ruido fractal (varias octavas), entre 0 y 1. */
export function fbm(x: number, y: number, seed = 0, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x * freq, y * freq, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/** Matriz de Bayer 4×4 para tramado ordenado (valores 0..1). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export function bayer(x: number, y: number) {
  return BAYER[(y & 3) * 4 + (x & 3)];
}

/** Elige un color de la paleta según un valor 0..1, con tramado entre escalones. */
export function dither<T>(palette: T[], value: number, x: number, y: number): T {
  const v = Math.min(0.9999, Math.max(0, value)) * (palette.length - 1);
  const i = Math.floor(v);
  return v - i > bayer(x, y) ? palette[Math.min(palette.length - 1, i + 1)] : palette[i];
}

export function hex(color: string): [number, number, number] {
  const n = parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgb(r: number, g: number, b: number) {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Mezcla dos colores hex. */
export function mix(a: string, b: string, t: number) {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  return rgb(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export function px(g: CanvasRenderingContext2D, x: number, y: number, color: string, w = 1, h = 1) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

/**
 * Esfera sombreada con luz desde arriba a la izquierda. `palette` va de la
 * sombra más oscura a la luz más clara. Sirve para copas, rocas y arbustos.
 */
export function blob(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, palette: string[], seed = 0, rough = 0.12) {
  const x0 = Math.floor(cx - rx - 2);
  const x1 = Math.ceil(cx + rx + 2);
  const y0 = Math.floor(cy - ry - 2);
  const y1 = Math.ceil(cy + ry + 2);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const wobble = 1 + (noise2(x * 0.35, y * 0.35, seed) - 0.5) * rough * 2;
      const d = Math.sqrt(nx * nx + ny * ny) / wobble;
      if (d > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - d * d));
      const light = -nx * 0.45 - ny * 0.65 + nz * 0.55;
      const v = (light + 0.65) / 1.55 + (hash2(x, y, seed) - 0.5) * 0.12;
      px(g, x, y, dither(palette, v, x, y));
    }
  }
}

/** Dibuja un contorno de 1 px alrededor de todo lo opaco del lienzo. */
export function outline(c: Canvas2D, color: string, onlyBelowAlpha = 1) {
  const { canvas, g } = c;
  const { width: w, height: h } = canvas;
  const img = g.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const [r, gg, b] = hex(color);
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] >= 128 * onlyBelowAlpha;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3] >= 128) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
        img.data[i] = r;
        img.data[i + 1] = gg;
        img.data[i + 2] = b;
        img.data[i + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
}

/** Sombra elíptica suave bajo un objeto (se dibuja cada cuadro, barata). */
export function shadowSprite(w: number, h: number) {
  const c = makeCanvas(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x + 0.5 - w / 2) / (w / 2);
      const ny = (y + 0.5 - h / 2) / (h / 2);
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      if (bayer(x, y) < 0.75 - d * 0.5) px(c.g, x, y, "#0b1a0c");
    }
  }
  return c.canvas;
}
