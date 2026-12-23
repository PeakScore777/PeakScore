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
  { p: 0.55, v: 6, alfa: 0.2, n: 16, escala: 1.5 },
  { p: 0.8, v: 12, alfa: 0.27, n: 14, escala: 1.0 },
  { p: 1.05, v: 20, alfa: 0.34, n: 10, escala: 0.65 },
];

export type Nube = { capa: number; x: number; y: number; w: number; h: number; sprite: number };

/** Nubes fijas por semilla: el mismo cielo para todos los usuarios. */
export function generarNubes(seed = 20261223): Nube[] {
  const r = mulberry32(seed);
  const out: Nube[] = [];
  CAPAS.forEach((c, capa) => {
    for (let i = 0; i < c.n; i++) {
      const w = (500 + r() * 1700) * c.escala;
      out.push({ capa, x: r() * MUNDO, y: r() * MUNDO, w, h: w * (0.38 + r() * 0.18), sprite: Math.floor(r() * 5) });
    }
  });
  return out;
}

let SPRITES: { nube: HTMLCanvasElement; sombra: HTMLCanvasElement }[] | null = null;

/** Cinco siluetas distintas, pintadas una sola vez con bordes suaves (sin degradados por cuadro). */
export function spritesNube() {
  if (SPRITES) return SPRITES;
  SPRITES = [0, 1, 2, 3, 4].map((k) => {
    const r = mulberry32(900 + k * 77);
    const nube = document.createElement("canvas");
    nube.width = 320; nube.height = 160;
    const g = nube.getContext("2d")!;
    const n = 6 + k * 2;
    const largo = k === 4 ? 0.8 : 0.55 + k * 0.08;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const cx = 50 + t * 220 * largo + (r() - 0.5) * 20 + (1 - largo) * 80;
      const cy = 82 - Math.sin(t * Math.PI) * (18 + r() * 22) + (r() - 0.5) * 14;
      const rad = 22 + Math.sin(t * Math.PI) * 26 + r() * 14;
      const gr = g.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.6, "rgba(255,255,255,0.85)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
    }
    const sombra = document.createElement("canvas");
    sombra.width = 320; sombra.height = 160;
    const s = sombra.getContext("2d")!;
    s.drawImage(nube, 0, 0);
    s.globalCompositeOperation = "source-in";
    s.fillStyle = "#1c2a12";
    s.fillRect(0, 0, 320, 160);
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
  // De cerca se desvanecen para no tapar edificios y parcelas; de lejos dan la vista desde el cielo.
  const vis = z < 0.25 ? 1 : Math.max(0.25, 1 - (z - 0.25) * 0.9);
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
      g.globalAlpha = c.alfa * vis * 0.3;
      g.drawImage(s.sombra, sx - w / 2 + w * 0.06, sy - h / 2 + h * 0.1, w, h);
    }
    g.globalAlpha = c.alfa * vis;
    g.drawImage(s.nube, sx - w / 2, sy - h / 2, w, h);
  }
  g.globalAlpha = 1;
}
