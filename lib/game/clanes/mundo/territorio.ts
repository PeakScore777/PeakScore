import { SEA, campo, muestraNueva } from "./terreno";
import { MUNDO } from "./zonas";

/**
 * Territorio de un clan: un círculo base que crece con el nivel de la fortaleza
 * más los lotes que compre alrededor. Todo sale de funciones puras (la base de datos
 * solo guarda qué lotes compró cada clan), así servidor y cliente ven lo mismo.
 */

export type Circulo = { x: number; y: number; r: number };
export type TerritorioClan = Circulo & { clan: string; color: string; lote?: number };

/** Radio del territorio base en metros: 50 m al fundar, 112 m en el nivel 40 (las plazas están a ≥250 m: nunca chocan). */
export const radioBase = (nivel: number) => Math.round(48 + Math.max(1, Math.min(40, nivel)) * 1.6);

export const LOTE_R = 55;
const ANILLOS = [{ dist: 135, mult: 1 }, { dist: 225, mult: 1.5 }];
/** Precio en PeakCoins por metro cuadrado: despejar un bosque cuesta el doble. */
export const PRECIO_M2 = { llanura: 0.008, bosque: 0.016 } as const;
export const NLOTES = ANILLOS.length * 8;

export type TipoLote = keyof typeof PRECIO_M2;
export type Bloqueo = "agua" | "ocupado" | "fuera" | "hostil" | "cadena";
export type Lote = Circulo & { id: number; dir: number; anillo: number; tipo: TipoLote; area: number; precio: number; bloqueo: Bloqueo | null };

const tmp = muestraNueva();

/** Geometría fija del lote `id` (0–7 primer anillo, 8–15 segundo) alrededor de una fortaleza. */
export function geometriaLote(plaza: { x: number; y: number }, id: number): Circulo & { dir: number; anillo: number } {
  const anillo = Math.floor(id / 8), dir = id % 8;
  const a = dir * (Math.PI / 4) + anillo * (Math.PI / 8);
  const d = ANILLOS[anillo].dist;
  return { x: Math.round(plaza.x + Math.cos(a) * d), y: Math.round(plaza.y + Math.sin(a) * d), r: LOTE_R, dir, anillo };
}

/** Tipo de suelo del lote según el terreno real (cinco muestras) y qué tan hostil es. */
function suelo(c: Circulo) {
  let bosque = 0, agua = 0, hostil = 0;
  const pts: [number, number][] = [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]];
  for (const [dx, dy] of pts) {
    const m = campo(c.x + dx * c.r, c.y + dy * c.r, tmp, 0);
    bosque += m.bosque;
    if (m.E < SEA + 0.012) agua++;
    if (m.lava > 0.02 || m.nieve > 0.85) hostil++;
  }
  return { bosque: bosque / pts.length, agua: agua / pts.length, hostil: hostil / pts.length };
}

const choca = (a: Circulo, b: Circulo, hueco = 0) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + hueco;

/**
 * Lotes comprables de una fortaleza.
 * - `propios`: ids ya comprados por el clan.
 * - `ajenos`: territorios de otros clanes (base + lotes) y centros de plazas libres que no se pueden pisar.
 */
export function lotesDe(plaza: { x: number; y: number }, propios: Iterable<number>, ajenos: Circulo[]): Lote[] {
  const mios = new Set(propios);
  const out: Lote[] = [];
  for (let id = 0; id < NLOTES; id++) {
    const g = geometriaLote(plaza, id);
    const s = suelo(g);
    const tipo: TipoLote = s.bosque > 0.4 ? "bosque" : "llanura";
    const area = Math.round(Math.PI * g.r * g.r);
    const base = Math.round((area * PRECIO_M2[tipo] * ANILLOS[g.anillo].mult) / 10) * 10;
    let bloqueo: Bloqueo | null = null;
    if (g.x < 200 || g.y < 200 || g.x > MUNDO - 200 || g.y > MUNDO - 200) bloqueo = "fuera";
    else if (s.agua > 0.4) bloqueo = "agua";
    else if (s.hostil > 0.4) bloqueo = "hostil";
    else if (ajenos.some((o) => choca(g, o))) bloqueo = "ocupado";
    // El segundo anillo exige tener el lote de adentro, en la misma dirección.
    else if (g.anillo === 1 && !mios.has(g.dir)) bloqueo = "cadena";
    out.push({ id, ...g, tipo, area, precio: base, bloqueo: mios.has(id) ? null : bloqueo });
  }
  return out;
}

/** Territorios de todos los clanes conocidos: círculo base + lotes comprados. */
export function territoriosDe(
  clanes: { id: string; color: string; px: number; py: number; nivel: number }[],
  lotes: Map<string, number[]> | Record<string, number[]>,
): TerritorioClan[] {
  const get = (id: string) => (lotes instanceof Map ? lotes.get(id) : lotes[id]) ?? [];
  const out: TerritorioClan[] = [];
  for (const c of clanes) {
    out.push({ clan: c.id, color: c.color, x: c.px, y: c.py, r: radioBase(c.nivel) });
    for (const id of get(c.id)) {
      if (id < 0 || id >= NLOTES) continue;
      const g = geometriaLote({ x: c.px, y: c.py }, id);
      out.push({ clan: c.id, color: c.color, x: g.x, y: g.y, r: g.r, lote: id });
    }
  }
  return out;
}

export const dentroDe = (t: Circulo[], x: number, y: number, margen = 0) => t.some((c) => (x - c.x) ** 2 + (y - c.y) ** 2 < (c.r + margen) ** 2);
