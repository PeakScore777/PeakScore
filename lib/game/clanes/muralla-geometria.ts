/**
 * Royal Kingdom 6.1 — geometría de la muralla con volumen (pura, sin DOM).
 *
 * La "masa" del lienzo (celdas de 16 px que ocupa el muro en planta) deja de pintarse como suelo. Cada celda es una losa de adarve
 * ELEVADA sobre el terreno; donde la celda del sur no es muro, bajo la losa se ve la repisa y la cara de sillería hasta el suelo.
 * Los lados libres (norte, este, oeste) llevan su parapeto. Esta función solo decide QUÉ lleva cada celda; el dibujo está en
 * components/game/clanes/muralla-dibujo.ts.
 */
type C = readonly [number, number];

/** Altura (px) de cada parte. La losa se levanta `cara + repisa` sobre el suelo y el parapeto de almenas sube otros `parapeto`. */
export type PerfilMuro = { cara: number; repisa: number; parapeto: number };
export const PERFILES_MURO: readonly PerfilMuro[] = [
  { cara: 19, repisa: 5, parapeto: 12 }, // muralla exterior
  { cara: 12, repisa: 5, parapeto: 12 }, // segunda muralla (más baja)
  { cara: 31, repisa: 5, parapeto: 12 }, // cuerpo principal del palacio (dos pisos de sillería)
  { cara: 21, repisa: 5, parapeto: 12 }, // alas del palacio
];
export const elevacionMuro = (p: PerfilMuro) => p.cara + p.repisa;
export const alturaTotalMuro = (p: PerfilMuro) => p.cara + p.repisa + p.parapeto;

export type CeldaMuro = {
  x: number; y: number;
  /** true = en ese lado NO hay muro (el lado queda al aire y lleva parapeto / cara). */
  n: boolean; s: boolean; e: boolean; o: boolean;
  /** Variante estable de sillería (hash de la celda, nunca azar). */
  v: number;
};

const k = (x: number, y: number) => `${x},${y}`;
const mezcla = (x: number, y: number) => { let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

export function celdasMuro(masa: readonly C[]): CeldaMuro[] {
  const set = new Set(masa.map(([x, y]) => k(x, y)));
  return masa.map(([x, y]) => ({
    x, y,
    n: !set.has(k(x, y - 1)), s: !set.has(k(x, y + 1)), e: !set.has(k(x + 1, y)), o: !set.has(k(x - 1, y)),
    v: mezcla(x, y),
  }));
}

export type FilaMuro = { y: number; celdas: CeldaMuro[] };
/** Agrupa por fila de planta (orden de profundidad): cada fila se dibuja de una vez, intercalada con edificios y habitantes. */
export function filasMuro(cs: CeldaMuro[]): FilaMuro[] {
  const m = new Map<number, CeldaMuro[]>();
  for (const c of cs) (m.get(c.y) ?? m.set(c.y, []).get(c.y)!).push(c);
  return [...m].sort((p, q) => p[0] - q[0]).map(([y, celdas]) => ({ y, celdas: celdas.sort((p, q) => p.x - q.x) }));
}

/** Celdas que llevan cara visible frontal (su vecina del sur no es muro). */
export const celdasConCara = (cs: CeldaMuro[]) => cs.filter((c) => c.s);
/** Celdas cuyo lienzo vertical necesita fachada de piedra lateral, no solo el canto de 3 px del adarve. */
export const celdasConCaraLateral = (cs: CeldaMuro[]) => cs.filter((c) => !c.s && (c.e || c.o));

/** Tramos continuos de cara (celdas de una misma fila consecutivas en x). */
export function tramosCara(cs: CeldaMuro[]): { y: number; x0: number; x1: number }[] {
  const por = new Map<number, number[]>();
  for (const c of cs) if (c.s) (por.get(c.y) ?? por.set(c.y, []).get(c.y)!).push(c.x);
  const out: { y: number; x0: number; x1: number }[] = [];
  for (const [y, xs] of por) {
    xs.sort((a, b) => a - b);
    let ini = 0;
    for (let i = 1; i <= xs.length; i++) {
      if (i < xs.length && xs[i] === xs[i - 1] + 1) continue;
      out.push({ y, x0: xs[ini], x1: xs[i - 1] });
      ini = i;
    }
  }
  return out.sort((p, q) => p.y - q.y || p.x0 - q.x0);
}

/** Contrafuertes: uno cada 6 celdas dentro de un tramo de cara de 5 celdas o más, sin tocar los extremos (que son esquinas). */
export function contrafuertesMuro(cs: CeldaMuro[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const t of tramosCara(cs)) {
    if (t.x1 - t.x0 + 1 < 5) continue;
    for (let x = t.x0 + 2; x <= t.x1 - 2; x += 6) out.push({ x, y: t.y });
  }
  return out;
}

/** Sombra de contacto sobre el suelo, justo fuera de la planta del muro: debajo de cada cara y al este de los lados libres. */
export function sombrasMuro(cs: CeldaMuro[]): { x: number; y: number; w: number; h: number }[] {
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (const c of cs) {
    if (c.s) out.push({ x: c.x * 16, y: (c.y + 1) * 16, w: 16, h: 6 });
    if (c.e) out.push({ x: (c.x + 1) * 16, y: c.y * 16 + 6, w: 6, h: 16 });
  }
  return out;
}
