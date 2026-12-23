/// <reference lib="webworker" />
import { pintarChunk, setTerritorios } from "./pintor";
import { Sprites, SPRITES_MUNDO, type ManifestoMapa } from "./sprites";

/**
 * Pinta los pedazos del mapa fuera del hilo principal: la pantalla nunca espera
 * al terreno, y el resultado vuelve como ImageBitmap (sin copiar los píxeles).
 */

let sp: Sprites | null = null;
/** Versión del terreno con la que este worker pinta (la última "terr" recibida). */
let verTerr = 0;
let listo: Promise<void> = Promise.resolve();
const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  if (m.t === "init") {
    sp = new Sprites(m.manifest as ManifestoMapa);
    listo = sp.cargarTodo(SPRITES_MUNDO);
    await listo;
    ctx.postMessage({ t: "listo" });
  } else if (m.t === "terr") {
    setTerritorios(m.c);
    verTerr = m.v ?? 0;
  } else if (m.t === "chunk") {
    await listo;
    const t0 = performance.now();
    // pintarChunk es síncrono: la versión de aquí es exactamente la que se usó para pintar.
    const vPintada = verTerr;
    const ch = pintarChunk(m.lod, m.cx, m.cy, sp!);
    const a = (ch.canvas as OffscreenCanvas).transferToImageBitmap();
    const b = ch.brillo ? (ch.brillo as OffscreenCanvas).transferToImageBitmap() : null;
    ctx.postMessage({ t: "chunk", lod: m.lod, cx: m.cx, cy: m.cy, canvas: a, brillo: b, v: vPintada, ms: performance.now() - t0 }, b ? [a, b] : [a]);
  }
};
