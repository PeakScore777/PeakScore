import { NCHUNK, NLOD, TEX, MPT, elegirLod, pintarChunk, tamano, type Chunk } from "./pintor";
import { Sprites, SPRITES_MUNDO, type ManifestoMapa } from "./sprites";

/**
 * Vista del mundo: reparte el trabajo de pintar pedazos (unos milisegundos por
 * cuadro, sin trabar el dedo), guarda los últimos en memoria y dibuja la capa de
 * terreno bajo cualquier zoom. Mientras un pedazo fino no está listo se ve el
 * más lejano que ya existe, así nunca hay huecos.
 */

export type Cam = { x: number; y: number; z: number };

export class Vista {
  readonly sprites: Sprites;
  private chunks = new Map<string, Chunk>();
  private cola: { lod: number; cx: number; cy: number; prio: number }[] = [];
  private frame = 0;
  listo = false;

  constructor(m: ManifestoMapa) {
    this.sprites = new Sprites(m);
  }

  /** Carga sprites y pinta el nivel más lejano (el mapa entero). */
  async iniciar(progreso?: (p: number) => void) {
    await this.sprites.cargarTodo(SPRITES_MUNDO);
    const l = NLOD - 1;
    const total = NCHUNK[l] * NCHUNK[l];
    let hecho = 0;
    for (let cy = 0; cy < NCHUNK[l]; cy++) for (let cx = 0; cx < NCHUNK[l]; cx++) {
      this.chunks.set(`${l}:${cx}:${cy}`, pintarChunk(l, cx, cy, this.sprites));
      progreso?.(++hecho / total);
      await new Promise((r) => setTimeout(r, 0));
    }
    this.listo = true;
  }

  private visibles(lod: number, cam: Cam, W: number, H: number) {
    const S = tamano(lod);
    const x0 = cam.x - W / 2 / cam.z, x1 = cam.x + W / 2 / cam.z, y0 = cam.y - H / 2 / cam.z, y1 = cam.y + H / 2 / cam.z;
    const out: [number, number][] = [];
    const n = NCHUNK[lod];
    for (let cy = Math.max(0, Math.floor(y0 / S)); cy <= Math.min(n - 1, Math.floor(y1 / S)); cy++)
      for (let cx = Math.max(0, Math.floor(x0 / S)); cx <= Math.min(n - 1, Math.floor(x1 / S)); cx++) out.push([cx, cy]);
    return out;
  }

  /** Dibuja el terreno. Devuelve true si aún faltan pedazos por pintar. */
  dibujar(g: CanvasRenderingContext2D, cam: Cam, W: number, H: number, t: number): boolean {
    this.frame++;
    const target = elegirLod(cam.z);
    const capas = [...new Set([NLOD - 1, 3, Math.min(3, target + 1), target])].filter((l) => l >= target).sort((a, b) => b - a);
    let falta = false;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    const pulso = 0.5 + 0.42 * Math.sin(t / 750);
    for (const lod of capas) {
      const S = tamano(lod);
      for (const [cx, cy] of this.visibles(lod, cam, W, H)) {
        const key = `${lod}:${cx}:${cy}`;
        const ch = this.chunks.get(key);
        if (!ch) {
          if (lod <= 3) {
            falta = true;
            const c = { x: cx * S + S / 2 - cam.x, y: cy * S + S / 2 - cam.y };
            if (!this.cola.some((q) => q.lod === lod && q.cx === cx && q.cy === cy)) this.cola.push({ lod, cx, cy, prio: lod * 1e6 - Math.hypot(c.x, c.y) * -1 });
          }
          continue;
        }
        ch.uso = this.frame;
        const l = Math.floor((cx * S - cam.x) * cam.z + W / 2), tp = Math.floor((cy * S - cam.y) * cam.z + H / 2);
        const r = Math.ceil(((cx + 1) * S - cam.x) * cam.z + W / 2), b = Math.ceil(((cy + 1) * S - cam.y) * cam.z + H / 2);
        g.drawImage(ch.canvas, 0, 0, TEX, TEX, l, tp, r - l, b - tp);
        if (ch.brillo && lod <= 3) {
          g.globalAlpha = pulso * (lod >= 3 ? 0.6 : 1);
          g.drawImage(ch.brillo, 0, 0, TEX, TEX, l + Math.sin(t / 1700) * 1.2, tp, r - l, b - tp);
          g.globalAlpha = 1;
        }
      }
    }
    return falta;
  }

  /** Pinta pedazos pendientes dentro de un presupuesto de milisegundos. */
  procesar(ms: number, cam: Cam, W: number, H: number) {
    const target = elegirLod(cam.z);
    // Pide primero lo grueso (para que haya algo que ver) y luego lo fino.
    for (const lod of new Set([3, Math.min(3, target + 1), target])) {
      if (lod < target) continue;
      for (const [cx, cy] of this.visibles(lod, cam, W, H)) {
        if (this.chunks.has(`${lod}:${cx}:${cy}`) || this.cola.some((q) => q.lod === lod && q.cx === cx && q.cy === cy)) continue;
        const S = tamano(lod);
        this.cola.push({ lod, cx, cy, prio: lod * 1e6 + Math.hypot(cx * S + S / 2 - cam.x, cy * S + S / 2 - cam.y) });
      }
    }
    // Limpia lo que ya no se ve.
    const vis = new Set<string>();
    for (const lod of [3, target + 1, target]) if (lod >= target && lod <= 3) for (const [cx, cy] of this.visibles(lod, cam, W, H)) vis.add(`${lod}:${cx}:${cy}`);
    this.cola = this.cola.filter((q) => vis.has(`${q.lod}:${q.cx}:${q.cy}`) && !this.chunks.has(`${q.lod}:${q.cx}:${q.cy}`));
    this.cola.sort((a, b) => b.lod - a.lod || a.prio - b.prio);
    const t0 = performance.now();
    while (this.cola.length) {
      const q = this.cola.shift()!;
      this.chunks.set(`${q.lod}:${q.cx}:${q.cy}`, pintarChunk(q.lod, q.cx, q.cy, this.sprites));
      if (performance.now() - t0 > ms) break;
    }
    // Memoria: conserva el nivel más lejano y los pedazos usados hace poco.
    if (this.chunks.size > 150) {
      const old = [...this.chunks.entries()].filter(([, c]) => c.lod < 3).sort((a, b) => a[1].uso - b[1].uso);
      for (const [k] of old.slice(0, this.chunks.size - 120)) this.chunks.delete(k);
    }
  }

  get pendientes() {
    return this.cola.length;
  }
}

export { MPT };
