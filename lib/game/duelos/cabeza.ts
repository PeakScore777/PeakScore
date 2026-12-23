import { drawActor, type ActorSprites } from "@/lib/game/sprites";

/**
 * Cabeza y accesorios de la cabeza de un avatar LPC (mismo sprite que se ve en la plaza),
 * recortada del cuadro "idle" mirando de frente. Se guarda por sprite para no repintar.
 */
const cache = new WeakMap<ActorSprites, HTMLCanvasElement>();
export const CABEZA_TAM = 32;

export function cabezaDe(sprites: ActorSprites): HTMLCanvasElement {
  const hit = cache.get(sprites);
  if (hit) return hit;
  const completo = document.createElement("canvas");
  completo.width = 64; completo.height = 64;
  const gc = completo.getContext("2d")!;
  gc.imageSmoothingEnabled = false;
  drawActor(gc, sprites, "idle", 0, 2, 0, 0, 1);
  // Se mide dónde está de verdad la cabeza (pelo, gorros y orejas incluidos) para no cortarla.
  const px = gc.getImageData(0, 0, 64, 64).data;
  const lleno = (x: number, y: number) => px[(y * 64 + x) * 4 + 3] > 24;
  let top = 0;
  topLoop: for (; top < 64; top++) for (let x = 0; x < 64; x++) if (lleno(x, top)) break topLoop;
  const alto = 26;
  let izq = 64, der = 0;
  for (let y = top; y < Math.min(64, top + alto); y++) for (let x = 0; x < 64; x++) if (lleno(x, y)) { if (x < izq) izq = x; if (x > der) der = x; }
  if (der < izq) { izq = 16; der = 48; top = 4; }
  const lado = Math.min(64, Math.max(der - izq + 1, alto) + 4);
  const x0 = Math.max(0, Math.min(64 - lado, Math.round((izq + der) / 2 - lado / 2)));
  const y0 = Math.max(0, Math.min(64 - lado, top - 2));
  const out = document.createElement("canvas");
  out.width = CABEZA_TAM; out.height = CABEZA_TAM;
  const g = out.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.drawImage(completo, x0, y0, lado, lado, 0, 0, CABEZA_TAM, CABEZA_TAM);
  cache.set(sprites, out);
  return out;
}
