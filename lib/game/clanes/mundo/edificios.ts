import { dentroPoly, manchaBase, poligonosDe, type Punto } from "./territorio";
import { campo, muestraNueva, SEA } from "./terreno";
import { MUNDO } from "./zonas";

/**
 * Edificios del reino: cada uno ocupa una huella rectangular real (en metros del mundo) dentro de las
 * propiedades del clan. El catálogo y la validación son puros: el cliente los usa para mostrar la huella
 * y el servidor repite exactamente la misma comprobación antes de guardar.
 */

export type Distrito = "residencial" | "comercial" | "militar" | "agricola" | "academico" | "real";
export const DISTRITOS: { id: Distrito; nombre: string }[] = [
  { id: "residencial", nombre: "Residencial" }, { id: "comercial", nombre: "Comercial" }, { id: "militar", nombre: "Militar" },
  { id: "agricola", nombre: "Agrícola" }, { id: "academico", nombre: "Académico" }, { id: "real", nombre: "Real" },
];

export type TipoEdificio = { id: string; nombre: string; distrito: Distrito; sprite: string; w: number; h: number; honor: number; nota: string; requiereNivel: number };
/** Solo hay arte para los edificios de esta lista; el resto del catálogo (cuartel, palacio…) espera sus sprites. */
export const CATALOGO: TipoEdificio[] = [
  { id: "casa_pequena", nombre: "Casa pequeña", distrito: "residencial", sprite: "house_small_green", w: 14, h: 12, honor: 15, nota: "Vivienda para una familia.", requiereNivel: 1 },
  { id: "casa_roja", nombre: "Casa de tejas rojas", distrito: "residencial", sprite: "house_small_red", w: 14, h: 12, honor: 15, nota: "Vivienda para una familia.", requiereNivel: 2 },
  { id: "casa_familiar", nombre: "Casa familiar", distrito: "residencial", sprite: "house_large_red", w: 20, h: 16, honor: 30, nota: "Cabe una familia grande.", requiereNivel: 3 },
  { id: "casa_comerciante", nombre: "Vivienda de comerciante", distrito: "residencial", sprite: "house_large_blue", w: 20, h: 16, honor: 30, nota: "Casa con taller al frente.", requiereNivel: 4 },
  { id: "posada", nombre: "Posada", distrito: "residencial", sprite: "inn", w: 26, h: 20, honor: 60, nota: "Aloja a viajeros del clan.", requiereNivel: 6 },
  { id: "mercado", nombre: "Puesto de pan", distrito: "comercial", sprite: "market_stall_bread", w: 12, h: 9, honor: 10, nota: "Puesto de mercado.", requiereNivel: 2 },
  { id: "puesto_fruta", nombre: "Puesto de fruta", distrito: "comercial", sprite: "market_stall_fruit", w: 12, h: 9, honor: 10, nota: "Puesto de mercado.", requiereNivel: 2 },
  { id: "tienda", nombre: "Panadería", distrito: "comercial", sprite: "shop_bakery", w: 14, h: 12, honor: 25, nota: "Tienda de barrio.", requiereNivel: 4 },
  { id: "pociones", nombre: "Tienda de pociones", distrito: "comercial", sprite: "shop_potions", w: 14, h: 12, honor: 25, nota: "Tienda de remedios.", requiereNivel: 5 },
  { id: "herreria", nombre: "Herrería comercial", distrito: "comercial", sprite: "shop_smithy_sign", w: 14, h: 12, honor: 30, nota: "Herrería con tienda.", requiereNivel: 6 },
  { id: "forja", nombre: "Gran forja", distrito: "comercial", sprite: "blacksmith_forge_anim", w: 18, h: 14, honor: 50, nota: "Forja con fuego animado.", requiereNivel: 8 },
  { id: "establo", nombre: "Establo", distrito: "militar", sprite: "barn", w: 24, h: 20, honor: 45, nota: "Establo para monturas.", requiereNivel: 6 },
  { id: "molino", nombre: "Molino", distrito: "agricola", sprite: "windmill_anim", w: 22, h: 20, honor: 60, nota: "Molino de viento animado.", requiereNivel: 8 },
  { id: "granero", nombre: "Granero", distrito: "agricola", sprite: "barn", w: 24, h: 20, honor: 40, nota: "Almacena la cosecha.", requiereNivel: 3 },
  { id: "escuela", nombre: "Escuela", distrito: "academico", sprite: "chapel", w: 20, h: 18, honor: 60, nota: "Edificio de enseñanza.", requiereNivel: 10 },
  { id: "fuente", nombre: "Fuente", distrito: "real", sprite: "fountain_anim", w: 14, h: 12, honor: 25, nota: "Fuente de plaza animada.", requiereNivel: 4 },
  { id: "pozo", nombre: "Pozo", distrito: "real", sprite: "well", w: 8, h: 8, honor: 8, nota: "Pozo de agua.", requiereNivel: 2 },
];
export const TIPO_POR_ID = new Map(CATALOGO.map((t) => [t.id, t]));

export const MAX_EDIFICIOS = 60;
export type Edificio = { id: string; tipo: string; x: number; y: number };
export type Resultado = { ok: true } | { ok: false; motivo: string };

const tmp = muestraNueva();
const SEPARACION = 2;

/** Rectángulo (metros) que ocupa un edificio de ese tipo centrado en (x, y). */
export const huella = (t: TipoEdificio, x: number, y: number) => ({ x0: x - t.w / 2, y0: y - t.h / 2, x1: x + t.w / 2, y1: y + t.h / 2 });

const cruzan = (a: ReturnType<typeof huella>, b: ReturnType<typeof huella>, m: number) => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.y0 < b.y1 + m && a.y1 > b.y0 - m;

/**
 * ¿Se puede construir `tipo` en (x, y)? Todo el rectángulo debe caer en terreno del clan
 * (mancha base o parcelas compradas), sin agua ni lava, sin pisar el castillo ni otro edificio.
 */
export function puedeConstruir(
  o: { plaza: { x: number; y: number }; nivel: number; lotes: number[]; edificios: Edificio[] },
  tipo: TipoEdificio,
  x: number,
  y: number,
): Resultado {
  if (o.nivel < tipo.requiereNivel) return { ok: false, motivo: `Se desbloquea en el nivel ${tipo.requiereNivel} del clan.` };
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 200 || y < 200 || x > MUNDO - 200 || y > MUNDO - 200) return { ok: false, motivo: "Eso queda fuera del mapa." };
  if (o.edificios.length >= MAX_EDIFICIOS) return { ok: false, motivo: `Un clan puede tener hasta ${MAX_EDIFICIOS} edificios.` };
  const h = huella(tipo, x, y);
  const zonas: Punto[][] = [manchaBase(o.plaza.x, o.plaza.y, o.nivel)];
  const polis = poligonosDe(o.plaza);
  for (const l of o.lotes) if (polis[l]) zonas.push(polis[l]);
  const puntos: Punto[] = [];
  for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) puntos.push([h.x0 + ((h.x1 - h.x0) * i) / 2, h.y0 + ((h.y1 - h.y0) * j) / 2]);
  // Cada punto de la huella debe estar en algún terreno del clan (las parcelas contiguas comparten frontera).
  if (!puntos.every(([px, py]) => zonas.some((z) => dentroPoly(z, px, py)))) return { ok: false, motivo: "La huella debe quedar dentro de tus propiedades." };
  for (const [px, py] of puntos) {
    const m = campo(px, py, tmp, 0);
    if (m.E < SEA + 0.012) return { ok: false, motivo: "No se puede construir sobre agua." };
    if (m.lava > 0.02 || m.nieve > 0.85) return { ok: false, motivo: "Ese suelo es de lava o hielo." };
  }
  // El castillo ocupa el centro.
  if (cruzan(h, { x0: o.plaza.x - 42, y0: o.plaza.y - 30, x1: o.plaza.x + 42, y1: o.plaza.y + 34 }, SEPARACION)) return { ok: false, motivo: "Ahí está el castillo." };
  for (const e of o.edificios) {
    const t = TIPO_POR_ID.get(e.tipo);
    if (t && cruzan(h, huella(t, e.x, e.y), SEPARACION)) return { ok: false, motivo: "Ya hay un edificio ahí (deja un pasillo entre construcciones)." };
  }
  return { ok: true };
}
