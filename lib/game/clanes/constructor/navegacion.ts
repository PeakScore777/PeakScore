import { rejillaAbierta, celdaLibre, componenteDe, elegirParadas, rutaPatrulla, posicionEnRuta, type Rejilla, type RutaPatrulla } from "../fortaleza-capas";
import type { PiezaColocada } from "./colocar";
import { PIEZA_POR_ID } from "./catalogo";

/**
 * Navegación del reino: NO es un segundo motor. Traduce las piezas colocadas a la misma `Rejilla` que ya usa
 * la fortaleza (fortaleza-capas) y deja el trabajo de rutas a `rutaEntre` / `rutaPatrulla`.
 *
 * Reglas de clase de obstáculo:
 *  - muros, empalizadas, postes, torres, edificios y decoración con volumen: bloquean toda su huella.
 *  - caminos y escaleras: se pisan.
 *  - foso: bloquea a pie (hay que cruzarlo por el puente levadizo).
 *  - portones y puente levadizo: bloquean si están cerrados y se pisan si están abiertos.
 *  - casa de guardia: bloquea, salvo la franja central que atraviesa el arco (la entrada).
 */
const PISABLES = new Set(["camino_adoquin", "camino_losas", "camino_ladrillo", "escalera_muro", "escalera_patio"]);
const PORTONES = new Set(["porton_empalizada", "puente_levadizo"]);
const CASA_GUARDIA = /^casa_guardia/;

export type OpcionesNav = { portonesAbiertos: boolean };

/** Celdas (relativas al mundo, en celdas) que cada pieza bloquea con la puerta en el estado dado. */
export function celdasBloqueadas(q: PiezaColocada, abierto: boolean): [number, number][] {
  if (PISABLES.has(q.pieza)) return [];
  if (PORTONES.has(q.pieza) && abierto) return [];
  const out: [number, number][] = [];
  const pasaje = CASA_GUARDIA.test(q.pieza) && abierto;
  const horizontal = q.w >= q.h; // el arco atraviesa por la dimensión corta
  for (let i = 0; i < q.w; i++) for (let j = 0; j < q.h; j++) {
    if (pasaje && (horizontal ? i === Math.floor(q.w / 2) : j === Math.floor(q.h / 2))) continue;
    out.push([q.gx + i, q.gy + j]);
  }
  return out;
}

export type RejillaReino = Rejilla & { ox: number; oy: number };

/** Rejilla cuadrada de (2·radio+1) celdas centrada en la celda `centro`; ox/oy convierten celda de reino ↔ celda de rejilla. */
export function rejillaDePiezas(piezas: PiezaColocada[], centro: { gx: number; gy: number }, radio: number, op: OpcionesNav): RejillaReino {
  const ox = centro.gx - radio, oy = centro.gy - radio, n = radio * 2 + 1;
  const bloques: { x: number; y: number; w: number; h: number }[] = [];
  for (const q of piezas) {
    if (!PIEZA_POR_ID.has(q.pieza)) continue;
    for (const [cx, cy] of celdasBloqueadas(q, op.portonesAbiertos)) bloques.push({ x: (cx - ox) * 16, y: (cy - oy) * 16, w: 16, h: 16 });
  }
  return { ...rejillaAbierta(n, n, bloques), ox, oy };
}

export const transitable = (r: RejillaReino, gx: number, gy: number) => celdaLibre(r, gx - r.ox, gy - r.oy);

/** Ruta de patrulla cerrada que sale de `inicio` (celda de reino) y solo pisa celdas libres; null si no hay donde caminar. */
export function patrullaDelReino(r: RejillaReino, inicio: { gx: number; gy: number }, paradas: number, semilla: number): RutaPatrulla | null {
  const sx = inicio.gx - r.ox, sy = inicio.gy - r.oy;
  if (!celdaLibre(r, sx, sy)) return null;
  const comp = componenteDe(r, [sx, sy]);
  const pts = elegirParadas(r, comp, (x, y) => Math.abs(x - sx) + Math.abs(y - sy) <= 18, paradas, semilla);
  return rutaPatrulla(r, [[sx, sy], ...pts]);
}

/** Posición (en celdas de reino) de un soldado a `distancia` celdas del inicio de su ruta. */
export function posicionPatrulla(r: RejillaReino, ruta: RutaPatrulla, distancia: number) {
  const p = posicionEnRuta(ruta, distancia);
  return { ...p, x: p.x + r.ox, y: p.y + r.oy };
}
