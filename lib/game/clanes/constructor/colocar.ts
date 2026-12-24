import { dentroPoly, manchaBase, poligonosDe, type Punto } from "@/lib/game/clanes/mundo/territorio";
import { campo, muestraNueva, SEA } from "@/lib/game/clanes/mundo/terreno";
import { MUNDO } from "@/lib/game/clanes/mundo/zonas";
import { celdasPrefabGirada, huellaGirada, PIEZA_POR_ID, type Pieza } from "./catalogo";

/**
 * Reglas de colocación del constructor. Este archivo lo usan el editor (para pintar el fantasma verde/rojo) y la ruta del
 * servidor (que repite exactamente la misma comprobación antes de guardar): lo que mande el cliente no cuenta.
 * Cuadrícula: 1 celda = 4 m del mundo. La celda (gx, gy) cubre [gx*4, gx*4+4) × [gy*4, gy*4+4).
 */
export const M_CELDA = 4;
export const MAX_PIEZAS = 2000;
export const MAX_LOTE = 400;
export const celdaDeMundo = (v: number) => Math.floor(v / M_CELDA);
export const centroCelda = (g: number) => (g + 0.5) * M_CELDA;

export type PiezaColocada = { id: string; pieza: string; variante: string; gx: number; gy: number; rot: number; w: number; h: number };
export type Resultado = { ok: true; avisos: string[] } | { ok: false; motivo: string };
export type Peticion = { pieza: string; variante?: string; gx: number; gy: number; rot: number };

/** Rectángulo viejo de los edificios por metros (el sistema anterior) para no pisarlos mientras conviven. */
export type EdificioViejo = { x: number; y: number; w: number; h: number };

export type Contexto = {
  plaza: { x: number; y: number };
  nivel: number;
  lotes: number[];
  piezas: PiezaColocada[];
  edificiosViejos?: EdificioViejo[];
};

const tmp = muestraNueva();

/** Plaza fundacional: el estandarte del clan queda en el centro (3×3 celdas) y nada se construye encima. El resto del terreno es libre. */
export const RESERVA_PLAZA = { x0: -6, y0: -6, x1: 6, y1: 6 };

const clave = (x: number, y: number) => x + "," + y;

/** Coordenadas ocupadas de una pieza; los recintos no bloquean su patio interior. */
export function celdasOcupadas(p: Pieza, rot: number): [number, number][] {
  if (p.prefab) return celdasPrefabGirada(p, rot);
  const [w, h] = huellaGirada(p, rot);
  const out: [number, number][] = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) out.push([x, y]);
  return out;
}

/** Mapa de ocupación: celda → ID de pieza. */
export function ocupacion(piezas: PiezaColocada[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const q of piezas) {
    const p = PIEZA_POR_ID.get(q.pieza);
    const celdas = p ? celdasOcupadas(p, q.rot) : null;
    if (celdas) for (const [x, y] of celdas) m.set(clave(q.gx + x, q.gy + y), q.id);
    else for (let x = 0; x < q.w; x++) for (let y = 0; y < q.h; y++) m.set(clave(q.gx + x, q.gy + y), q.id);
  }
  return m;
}

/** Zonas de terreno del clan: mancha base + parcelas compradas. */
export function zonasDelClan(plaza: { x: number; y: number }, nivel: number, lotes: number[]): Punto[][] {
  const zonas: Punto[][] = [manchaBase(plaza.x, plaza.y, nivel)];
  const polis = poligonosDe(plaza);
  for (const l of lotes) if (polis[l]) zonas.push(polis[l]);
  return zonas;
}

export type Huella = { gx: number; gy: number; w: number; h: number };
export function huellaDe(p: Pieza, pet: Peticion): Huella {
  const [w, h] = huellaGirada(p, pet.rot);
  return { gx: pet.gx, gy: pet.gy, w, h };
}

export function motivoCelda(ctx: Contexto, zonas: Punto[][], gx: number, gy: number): string | null {
  const cx = centroCelda(gx), cy = centroCelda(gy);
  if (cx < 200 || cy < 200 || cx > MUNDO - 200 || cy > MUNDO - 200) return "Eso queda fuera del mapa.";
  if (!zonas.some((z) => dentroPoly(z, cx, cy))) return "Todo debe quedar dentro de tus propiedades.";
  const m = campo(cx, cy, tmp, 0);
  if (m.E < SEA + 0.012) return "No se puede construir sobre agua.";
  if (m.lava > 0.02 || m.nieve > 0.85) return "Ese suelo es de lava o hielo.";
  const dx = cx - ctx.plaza.x, dy = cy - ctx.plaza.y, R = RESERVA_PLAZA;
  if (dx > R.x0 - M_CELDA && dx < R.x1 + M_CELDA && dy > R.y0 - M_CELDA && dy < R.y1 + M_CELDA) return "Ahí está la plaza fundacional del clan.";
  for (const e of ctx.edificiosViejos ?? []) if (Math.abs(cx - e.x) < e.w / 2 + 2 && Math.abs(cy - e.y) < e.h / 2 + 2) return "Ya hay un edificio ahí.";
  return null;
}

/**
 * Valida una pieza suelta contra el contexto. `ocup` permite validar lotes: se reutiliza el mapa de ocupación y se le suman las piezas aceptadas.
 */
export function validarPieza(ctx: Contexto, pet: Peticion, ocup: Map<string, string> = ocupacion(ctx.piezas), zonas: Punto[][] = zonasDelClan(ctx.plaza, ctx.nivel, ctx.lotes)): Resultado {
  const p = PIEZA_POR_ID.get(pet.pieza);
  if (!p) return { ok: false, motivo: "Pieza desconocida." };
  if (!Number.isInteger(pet.gx) || !Number.isInteger(pet.gy) || !Number.isInteger(pet.rot) || pet.rot < 0 || pet.rot > 3) return { ok: false, motivo: "Posición no válida." };
  if (p.tipo === "lineal" && pet.rot > 1) return { ok: false, motivo: "Ese tramo solo se gira en horizontal o vertical." };
  const h = huellaDe(p, pet);
  if (h.gx < 0 || h.gy < 0 || h.gx + h.w > 2500 || h.gy + h.h > 2500) return { ok: false, motivo: "Eso queda fuera del mapa." };
  if (ctx.piezas.length >= MAX_PIEZAS) return { ok: false, motivo: `Un reino admite hasta ${MAX_PIEZAS} piezas.` };
  for (const [dx, dy] of celdasOcupadas(p, pet.rot)) {
    const gx = h.gx + dx, gy = h.gy + dy;
    if (ocup.has(clave(gx, gy))) return { ok: false, motivo: "Ya hay una pieza ahí." };
    const mal = motivoCelda(ctx, zonas, gx, gy);
    if (mal) return { ok: false, motivo: mal };
  }
  const avisos: string[] = [];
  // Acceso: un edificio necesita al menos una celda libre pegada a su perímetro (por donde se entra).
  if (p.categoria === "edificios") {
    let libre = false;
    const prueba = (x: number, y: number) => { if (!libre && !ocup.has(clave(x, y)) && !motivoCelda(ctx, zonas, x, y)) libre = true; };
    for (let i = -1; i <= h.w; i++) { prueba(h.gx + i, h.gy - 1); prueba(h.gx + i, h.gy + h.h); }
    for (let j = 0; j < h.h; j++) { prueba(h.gx - 1, h.gy + j); prueba(h.gx + h.w, h.gy + j); }
    if (!libre) return { ok: false, motivo: "El edificio necesita al menos una celda libre al lado para acceder a él." };
  }
  // Los portones solo funcionan pegados a un muro; no es un error, pero se avisa.
  if (p.id.startsWith("porton") || p.id.startsWith("casa_guardia")) {
    let toca = false;
    for (let i = -1; i <= h.w && !toca; i++) for (const y of [h.gy + h.h - 1]) { if (ocup.has(clave(h.gx + i, y)) && (i < 0 || i >= h.w)) toca = true; }
    if (!toca) avisos.push("Un portón se conecta mejor pegado a un tramo de muralla por cada lado.");
  }
  return { ok: true, avisos };
}

/** Valida un lote completo (todo o nada), acumulando la ocupación para que las piezas del mismo lote no se pisen entre sí. */
export function validarLote(ctx: Contexto, items: Peticion[]): { ok: true; honor: number; huellas: Huella[]; avisos: string[] } | { ok: false; motivo: string; indice: number } {
  if (items.length < 1 || items.length > MAX_LOTE) return { ok: false, motivo: `Un lote admite de 1 a ${MAX_LOTE} piezas.`, indice: 0 };
  const ocup = ocupacion(ctx.piezas);
  const zonas = zonasDelClan(ctx.plaza, ctx.nivel, ctx.lotes);
  const huellas: Huella[] = [];
  const avisos: string[] = [];
  let honor = 0;
  for (let k = 0; k < items.length; k++) {
    const v = validarPieza({ ...ctx, piezas: [...ctx.piezas, ...huellas.map((h, i) => ({ id: "n" + i, pieza: "", variante: "", rot: 0, ...h }))] }, items[k], ocup, zonas);
    if (!v.ok) return { ok: false, motivo: v.motivo, indice: k };
    avisos.push(...v.avisos);
    const p = PIEZA_POR_ID.get(items[k].pieza)!;
    const h = huellaDe(p, items[k]);
    huellas.push(h);
    honor += p.honor;
    for (const [dx, dy] of celdasOcupadas(p, items[k].rot)) ocup.set(clave(h.gx + dx, h.gy + dy), "n" + k);
  }
  return { ok: true, honor, huellas, avisos: [...new Set(avisos)] };
}

/** Clasificación de cada celda para pintar el suelo del editor: 0 fuera · 1 construible · 2 agua o lava · 3 castillo/edificio viejo. */
export function mapaSuelo(ctx: Contexto, g0x: number, g0y: number, ancho: number, alto: number): Uint8Array {
  const zonas = zonasDelClan(ctx.plaza, ctx.nivel, ctx.lotes);
  const out = new Uint8Array(ancho * alto);
  for (let j = 0; j < alto; j++) for (let i = 0; i < ancho; i++) {
    const mal = motivoCelda(ctx, zonas, g0x + i, g0y + j);
    out[j * ancho + i] = mal === null ? 1 : mal.startsWith("Todo debe") || mal.startsWith("Eso queda fuera") ? 0 : /agua|lava/.test(mal) ? 2 : 3;
  }
  return out;
}
