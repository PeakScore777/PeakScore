import { MUNDO } from "./zonas";
import { mulberry32 } from "./ruido";

/**
 * Nubes del mapa de Clanes, vistas desde el cielo. Tres capas que avanzan a velocidades
 * distintas (parallax): la cercana se mueve más al desplazar la cámara. Los sprites se pintan
 * una sola vez y se reutilizan; las sombras son un calco desplazado y muy tenue.
 */

export type CapaNube = { p: number; v: number; alfa: number; n: number; escala: number };
/** p: cuánto se mueve con la cámara · v: velocidad propia (unidades de mundo/s) · alfa: opacidad base. */
export const CAPAS: CapaNube[] = [
  { p: 0.55, v: 5, alfa: 0.2, n: 9, escala: 1.1 },
  { p: 0.8, v: 10, alfa: 0.26, n: 8, escala: 0.8 },
  { p: 1.05, v: 17, alfa: 0.32, n: 6, escala: 0.55 },
];

export type Nube = { capa: number; x: number; y: number; w: number; h: number; sprite: number };

/** Nubes fijas por semilla: el mismo cielo para todos los usuarios. */
export function generarNubes(seed = 20261223): Nube[] {
  const r = mulberry32(seed);
  const out: Nube[] = [];
  CAPAS.forEach((c, capa) => {
    for (let i = 0; i < c.n; i++) {
      const w = (700 + r() * 1100) * c.escala;
      out.push({ capa, x: r() * MUNDO, y: r() * MUNDO, w, h: w * (0.38 + r() * 0.18), sprite: Math.floor(r() * 3) });
    }
  });
  return out;
}

let SPRITES: { nube: HTMLCanvasElement; sombra: HTMLCanvasElement }[] | null = null;

/** Tres siluetas distintas, pintadas una vez (sin degradados por cuadro). */
export function spritesNube() {
  if (SPRITES) return SPRITES;
  SPRITES = [0, 1, 2].map((k) => {
    const nube = document.createElement("canvas");
    nube.width = 256; nube.height = 128;
    const g = nube.getContext("2d")!;
    const blobs = k === 0 ? [[70, 70, 46], [120, 56, 60], [176, 72, 44], [100, 86, 38]] : k === 1 ? [[60, 80, 34], [104, 60, 50], [158, 66, 54], [200, 84, 30]] : [[90, 72, 40], [140, 64, 46], [188, 82, 30]];
    g.fillStyle = "#ffffff";
    for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    const sombra = document.createElement("canvas");
    sombra.width = 256; sombra.height = 128;
    const s = sombra.getContext("2d")!;
    s.drawImage(nube, 0, 0);
    s.globalCompositeOperation = "source-in";
    s.fillStyle = "#1c2a12";
    s.fillRect(0, 0, 256, 128);
    return { nube, sombra };
  });
  return SPRITES;
}

const envuelto = (v: number) => ((v % MUNDO) + MUNDO) % MUNDO;
const mitad = (v: number) => (v + MUNDO / 2) % MUNDO - MUNDO / 2;

/**
 * Pinta las nubes sobre el terreno. `lite` reduce la cantidad (dispositivos lentos):
 * se omiten la capa más lejana y las sombras.
 */
export function dibujarNubes(
  g: CanvasRenderingContext2D,
  nubes: Nube[],
  sprites: { nube: HTMLCanvasElement; sombra: HTMLCanvasElement }[],
  o: { W: number; H: number; z: number; camX: number; camY: number; ts: number; lite: boolean },
) {
  const { W, H, z, camX, camY, ts, lite } = o;
  // Las nubes van en pantalla a una escala que no se pierde al alejar la cámara.
  const k = Math.max(0.5, Math.min(1.4, z * 9));
  for (const n of nubes) {
    const c = CAPAS[n.capa];
    if (lite && n.capa === 2) continue;
    const p = c.p;
    // Posición en el mundo, con su propia deriva; la cámara la mueve según el parallax.
    const mx = envuelto(n.x + c.v * ts);
    const dx = mitad(mx - camX * p);
    const dy = envuelto(n.y) - camY * p;
    const sx = W / 2 + dx * z;
    const sy = H / 2 + mitad(dy) * z;
    const w = n.w * z * k;
    const h = n.h * z * k;
    if (sx < -w || sx > W + w || sy < -h || sy > H + h) continue;
    const s = sprites[n.sprite];
    if (!lite) {
      g.globalAlpha = c.alfa * 0.35;
      g.drawImage(s.sombra, sx - w / 2 + w * 0.06, sy - h / 2 + h * 0.1, w, h);
    }
    g.globalAlpha = c.alfa;
    g.drawImage(s.nube, sx - w / 2, sy - h / 2, w, h);
  }
  g.globalAlpha = 1;
}
