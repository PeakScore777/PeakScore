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
  const out = document.createElement("canvas");
  out.width = CABEZA_TAM; out.height = CABEZA_TAM;
  const g = out.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.drawImage(completo, 16, 0, 32, 32, 0, 0, CABEZA_TAM, CABEZA_TAM);
  cache.set(sprites, out);
  return out;
}
