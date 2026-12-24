import { NCHUNK, NLOD, TEX, MPT, elegirLod, pintarChunk, setTerritorios, tamano, type Chunk } from "./pintor";
import type { Circulo } from "./territorio";
import { Versiones } from "./versiones";
import { Sprites, SPRITES_MUNDO, type ManifestoMapa } from "./sprites";

/**
 * Vista del mundo. El terreno se pinta en Web Workers (como hacen los motores de
 * mapas): el hilo principal solo dibuja bitmaps ya listos, así el dedo nunca
 * espera. Los pedazos se piden por prioridad (lo cercano y lo grueso primero),
 * se guardan en una caché con límite y, mientras uno fino no llega, se ve el más
 * lejano que ya existe, así que nunca hay huecos. Sin Worker (navegadores muy
 * viejos) cae al modo anterior, pintando unos milisegundos por cuadro.
 */

export type Cam = { x: number; y: number; z: number };
type Pedido = { lod: number; cx: number; cy: number; prio: number };

const CAPAS_MAX = 150;
const llave = (lod: number, cx: number, cy: number) => `${lod}:${cx}:${cy}`;

export class Vista {
  readonly sprites: Sprites;
  private chunks = new Map<string, Chunk>();
  private cola: Pedido[] = [];
  private enVuelo = new Set<string>();
  private pool: { w: Worker; libre: boolean }[] = [];
  private frame = 0;
  private manifiesto: ManifestoMapa;
  listo = false;
  private terr: Circulo[] = [];
  /** Pedazos que ya existen pero hay que repintar (cambió un territorio): se siguen viendo hasta que llega el nuevo. */
  private sucios = new Set<string>();
  private ver = new Versiones();
  /** Cambia cuando llega algo nuevo que dibujar. */
  version = 0;
  /** Tiempo medio que tarda un worker en pintar un pedazo (ms), para diagnóstico. */
  msChunk = 0;
  /** Resultados de workers que llegaron viejos y se rechazaron (diagnóstico y pruebas). */
  descartados = 0;

  constructor(m: ManifestoMapa) {
    this.manifiesto = m;
    this.sprites = new Sprites(m);
  }

  get modoWorker() {
    return this.pool.length > 0;
  }

  private crearPool(): Promise<void> {
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined") return Promise.resolve();
    const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
    const listos: Promise<void>[] = [];
    try {
      for (let i = 0; i < n; i++) {
        const w = new Worker(new URL("./mundo.worker.ts", import.meta.url), { type: "module" });
        const ent = { w, libre: false };
        listos.push(new Promise<void>((res) => {
          w.onmessage = (e: MessageEvent) => {
            const m = e.data;
            if (m.t === "listo") { ent.libre = true; res(); return; }
            if (m.t === "chunk") {
              const k = llave(m.lod, m.cx, m.cy);
              this.enVuelo.delete(k);
              ent.libre = true;
              const S = tamano(m.lod);
              // Resultado viejo: un territorio cambió en esa zona mientras el worker pintaba. Se descarta.
              if (!this.ver.vigente({ x0: m.cx * S, y0: m.cy * S, x1: (m.cx + 1) * S, y1: (m.cy + 1) * S }, m.v ?? 0)) {
                (m.canvas as ImageBitmap | undefined)?.close?.();
                (m.brillo as ImageBitmap | null | undefined)?.close?.();
                this.sucios.add(k);
                this.cola.unshift({ lod: m.lod, cx: m.cx, cy: m.cy, prio: 0 });
                this.descartados++;
                this.repartir();
                return;
              }
              this.sucios.delete(k);
              const previo = this.chunks.get(k);
              (previo?.canvas as ImageBitmap | undefined)?.close?.();
              (previo?.brillo as ImageBitmap | null | undefined)?.close?.();
              this.chunks.set(k, { lod: m.lod, cx: m.cx, cy: m.cy, canvas: m.canvas, brillo: m.brillo, uso: this.frame });
              this.msChunk = this.msChunk ? this.msChunk * 0.9 + m.ms * 0.1 : m.ms;
              this.version++;
              this.repartir();
            }
          };
          w.onerror = () => { ent.libre = false; res(); };
          w.postMessage({ t: "init", manifest: this.manifiesto });
          w.postMessage({ t: "terr", c: this.terr, v: this.ver.v });
        }));
        this.pool.push(ent);
      }
    } catch {
      for (const p of this.pool) p.w.terminate();
      this.pool = [];
      return Promise.resolve();
    }
    return Promise.all(listos).then(() => {
      // Un worker que falló al arrancar no sirve: si ninguno quedó, se usa el modo clásico.
      this.pool = this.pool.filter((p) => p.libre);
    });
  }

  /**
   * Cambia los territorios de clanes (donde se talan los árboles). Solo se repintan los pedazos
   * que tocan un círculo nuevo o modificado; el resto de la caché sigue valiendo.
   */
  setTerritorios(nuevos: Circulo[]) {
    const kk = (c: Circulo) => `${c.x}:${c.y}:${c.r}:${c.lote ?? ""}:${c.poly ? c.poly.length : 0}:${c.limpio ? 1 : 0}`;
    const antes = new Set(this.terr.map(kk)), ahora = new Set(nuevos.map(kk));
    const cambiados = [...this.terr.filter((c) => !ahora.has(kk(c))), ...nuevos.filter((c) => !antes.has(kk(c)))];
    this.terr = nuevos;
    setTerritorios(nuevos);
    if (!cambiados.length) {
      for (const p of this.pool) p.w.postMessage({ t: "terr", c: nuevos, v: this.ver.v });
      return;
    }
    // Las copas de árboles pueden sobresalir del polígono aunque su tronco esté fuera.
    // Al despejar, invalida también los chunks vecinos que contienen esas copas.
    const margenSprites = 64;
    const zonas = cambiados.map((c) => ({ x0: c.x - c.r - margenSprites, y0: c.y - c.r - margenSprites, x1: c.x + c.r + margenSprites, y1: c.y + c.r + margenSprites }));
    const v = this.ver.registrar(zonas);
    for (const p of this.pool) p.w.postMessage({ t: "terr", c: nuevos, v });
    // Solo se ensucian los pedazos que tocan una zona cambiada (los de otras zonas siguen valiendo).
    for (const [k, ch] of this.chunks) {
      const S = tamano(ch.lod);
      if (this.ver.tocado({ x0: ch.cx * S, y0: ch.cy * S, x1: (ch.cx + 1) * S, y1: (ch.cy + 1) * S }, v - 1)) this.sucios.add(k);
    }
    this.version++;
  }

  /** Carga sprites y pinta el nivel más lejano (el mapa entero). */
  async iniciar(progreso?: (p: number) => void) {
    await Promise.all([this.sprites.cargarTodo(SPRITES_MUNDO), this.crearPool()]);
    const l = NLOD - 1;
    const total = NCHUNK[l] * NCHUNK[l];
    let hecho = 0;
    if (this.modoWorker) {
      const pedidos: Promise<void>[] = [];
      for (let cy = 0; cy < NCHUNK[l]; cy++) for (let cx = 0; cx < NCHUNK[l]; cx++) {
        this.cola.push({ lod: l, cx, cy, prio: 0 });
        pedidos.push(this.esperar(l, cx, cy).then(() => progreso?.(++hecho / total)));
      }
      this.repartir();
      await Promise.all(pedidos);
    } else {
      for (let cy = 0; cy < NCHUNK[l]; cy++) for (let cx = 0; cx < NCHUNK[l]; cx++) {
        this.chunks.set(llave(l, cx, cy), pintarChunk(l, cx, cy, this.sprites));
        progreso?.(++hecho / total);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    this.listo = true;
    this.version++;
  }

  private esperar(lod: number, cx: number, cy: number) {
    const k = llave(lod, cx, cy);
    return new Promise<void>((res) => {
      const t = setInterval(() => { if (this.chunks.has(k)) { clearInterval(t); res(); } }, 16);
    });
  }

  /** Manda el siguiente pedido de la cola a cada worker libre. */
  private repartir() {
    for (const p of this.pool) {
      while (p.libre && this.cola.length) {
        const q = this.cola.shift()!;
        const k = llave(q.lod, q.cx, q.cy);
        if ((this.chunks.has(k) && !this.sucios.has(k)) || this.enVuelo.has(k)) continue;
        p.libre = false;
        this.enVuelo.add(k);
        p.w.postMessage({ t: "chunk", lod: q.lod, cx: q.cx, cy: q.cy });
      }
    }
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

  private vigente(k: string) {
    return this.chunks.has(k) && !this.sucios.has(k);
  }

  /** Capas que hacen falta, de la más lejana a la más fina. */
  private capas(target: number) {
    return [...new Set([NLOD - 1, 3, Math.min(3, target + 1), target])].filter((l) => l >= target).sort((a, b) => b - a);
  }

  /**
   * Dibuja el terreno. Solo se pinta desde la capa más fina que ya está completa:
   * en reposo es una sola pasada, no tres encimadas.
   */
  dibujar(g: CanvasRenderingContext2D, cam: Cam, W: number, H: number, t: number, brillar = true): boolean {
    this.frame++;
    const target = elegirLod(cam.z);
    const capas = this.capas(target);
    const vis = new Map<number, [number, number][]>();
    let desde = 0;
    for (let i = capas.length - 1; i >= 0; i--) {
      const lod = capas[i];
      const lista = this.visibles(lod, cam, W, H);
      vis.set(lod, lista);
      if (lista.every(([cx, cy]) => this.vigente(llave(lod, cx, cy)))) { desde = i; break; }
    }
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "low";
    const pulso = 0.5 + 0.42 * Math.sin(t / 750);
    let falta = false;
    for (let i = desde; i < capas.length; i++) {
      const lod = capas[i];
      const S = tamano(lod);
      const lista = vis.get(lod) ?? this.visibles(lod, cam, W, H);
      for (const [cx, cy] of lista) {
        const k = llave(lod, cx, cy);
        const ch = this.chunks.get(k);
        if (!ch) { if (lod <= 3) falta = true; continue; }
        // Un pedazo viejo (su terreno cambió) no se dibuja encima de los demás: se ve el nivel más grueso
        // que sí está al día. Solo si no hay otra cosa (primera capa) se usa como último recurso.
        if (this.sucios.has(k)) { falta = true; if (i > desde) continue; }
        ch.uso = this.frame;
        const l = Math.floor((cx * S - cam.x) * cam.z + W / 2), tp = Math.floor((cy * S - cam.y) * cam.z + H / 2);
        const r = Math.ceil(((cx + 1) * S - cam.x) * cam.z + W / 2), b = Math.ceil(((cy + 1) * S - cam.y) * cam.z + H / 2);
        g.drawImage(ch.canvas, 0, 0, TEX, TEX, l, tp, r - l, b - tp);
        if (brillar && ch.brillo && lod <= 3) {
          g.globalAlpha = pulso * (lod >= 3 ? 0.6 : 1);
          g.drawImage(ch.brillo, 0, 0, TEX, TEX, l + Math.sin(t / 1700) * 1.2, tp, r - l, b - tp);
          g.globalAlpha = 1;
        }
      }
    }
    return falta;
  }

  /** ¿Hay agua con destellos a la vista? (si no, no hace falta animar nada). */
  hayBrillo(cam: Cam, W: number, H: number) {
    const target = elegirLod(cam.z);
    if (target > 3) return false;
    return this.visibles(target, cam, W, H).some(([cx, cy]) => this.chunks.get(llave(target, cx, cy))?.brillo);
  }

  /**
   * Decide qué pedir (lo cercano y grueso primero) y, en modo clásico, pinta un
   * poco dentro de un presupuesto de milisegundos.
   */
  procesar(ms: number, cam: Cam, W: number, H: number) {
    const target = elegirLod(cam.z);
    const vis = new Set<string>();
    const nuevos: Pedido[] = [];
    for (const lod of new Set([3, Math.min(3, target + 1), target])) {
      if (lod < target) continue;
      const S = tamano(lod);
      for (const [cx, cy] of this.visibles(lod, cam, W, H)) {
        const k = llave(lod, cx, cy);
        vis.add(k);
        if ((this.chunks.has(k) && !this.sucios.has(k)) || this.enVuelo.has(k)) continue;
        nuevos.push({ lod, cx, cy, prio: Math.hypot(cx * S + S / 2 - cam.x, cy * S + S / 2 - cam.y) });
      }
    }
    // La cola se rehace cada vez: lo que ya no se ve se descarta y el orden sigue a la cámara.
    this.cola = nuevos.sort((a, b) => b.lod - a.lod || a.prio - b.prio);
    if (this.modoWorker) this.repartir();
    else {
      const t0 = performance.now();
      while (this.cola.length) {
        const q = this.cola.shift()!;
        this.chunks.set(llave(q.lod, q.cx, q.cy), pintarChunk(q.lod, q.cx, q.cy, this.sprites));
        this.sucios.delete(llave(q.lod, q.cx, q.cy));
        this.version++;
        if (performance.now() - t0 > ms) break;
      }
    }
    this.limpiar();
  }

  /** Memoria: conserva el nivel más lejano y los pedazos usados hace poco. */
  private limpiar() {
    if (this.chunks.size <= CAPAS_MAX) return;
    const viejos = [...this.chunks.entries()].filter(([, c]) => c.lod < 3).sort((a, b) => a[1].uso - b[1].uso);
    for (const [k, c] of viejos.slice(0, this.chunks.size - 120)) {
      (c.canvas as ImageBitmap).close?.();
      (c.brillo as ImageBitmap | null)?.close?.();
      this.chunks.delete(k);
    }
  }

  get pendientes() {
    return this.cola.length + this.enVuelo.size;
  }

  destruir() {
    for (const p of this.pool) p.w.terminate();
    this.pool = [];
  }
}

export { MPT };
