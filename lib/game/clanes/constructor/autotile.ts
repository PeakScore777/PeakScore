import { WANG47 } from "./wang47";

/**
 * Auto-conexión de piezas de muro, foso, camino y empedrado (autotile "blob" de 47 piezas de CastleKingdom).
 * Puro y sin DOM: el cliente lo usa para pintar y las pruebas lo usan para comprobar que cada celda elige la pieza correcta.
 */

export type Celda = readonly [number, number];
const clave = (x: number, y: number) => `${x},${y}`;

/** Máscara de 8 bits en el orden de Tiled (N, NE, E, SE, S, SO, O, NO); la esquina solo cuenta si sus dos bordes también están. */
export function mascara(hay: (x: number, y: number) => boolean, x: number, y: number): string {
  const n = hay(x, y - 1), e = hay(x + 1, y), s = hay(x, y + 1), o = hay(x - 1, y);
  const ne = n && e && hay(x + 1, y - 1), se = s && e && hay(x + 1, y + 1), so = s && o && hay(x - 1, y + 1), no = n && o && hay(x - 1, y - 1);
  return [n, ne, e, se, s, so, o, no].map((b) => (b ? "1" : "2")).join("");
}

const POR_MASCARA = new Map<string, number>();
// El tile 47 repite la máscara vacía (es el suelo liso): el 0 es la pieza aislada.
WANG47.forEach((m, i) => { if (!POR_MASCARA.has(m)) POR_MASCARA.set(m, i); });

/** Índice del tile (0..46) que corresponde a una máscara; null si la combinación no existe en la hoja (no debería ocurrir). */
export const tilePorMascara = (m: string): number | null => POR_MASCARA.get(m) ?? null;

export type TileColocado = { x: number; y: number; tile: number };

/** Elige la pieza de cada celda según sus vecinas. Un conjunto de celdas en → un tile por celda. */
export function autotile(celdas: Iterable<Celda>): TileColocado[] {
  const set = new Set<string>();
  const lista: Celda[] = [];
  for (const c of celdas) { const k = clave(c[0], c[1]); if (!set.has(k)) { set.add(k); lista.push(c); } }
  const hay = (x: number, y: number) => set.has(clave(x, y));
  return lista.map(([x, y]) => {
    const t = tilePorMascara(mascara(hay, x, y));
    if (t == null) throw new Error(`Máscara sin pieza en ${x},${y}`);
    return { x, y, tile: t };
  });
}

/** Línea de celdas entre dos puntos, 4-conectada (sin diagonales sueltas, para que los muros no tengan huecos). */
export function lineaCeldas(a: Celda, b: Celda): Celda[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], nx = Math.abs(dx), ny = Math.abs(dy);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  let x = a[0], y = a[1], ix = 0, iy = 0;
  const out: Celda[] = [[x, y]];
  while (ix < nx || iy < ny) {
    // Se avanza en el eje cuya fracción recorrida queda más atrás: la línea nunca se aparta más de media celda del trazo ideal.
    if (iy >= ny || (ix < nx && (0.5 + ix) * ny < (0.5 + iy) * nx)) { x += sx; ix++; } else { y += sy; iy++; }
    out.push([x, y]);
  }
  return out;
}

/** Perímetro rectangular de celdas (herramienta de recinto): cuatro puntos → anillo continuo con sus esquinas. */
export function recinto(a: Celda, b: Celda): Celda[] {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
  const out: Celda[] = [];
  for (let x = x0; x <= x1; x++) { out.push([x, y0]); if (y1 !== y0) out.push([x, y1]); }
  for (let y = y0 + 1; y < y1; y++) { out.push([x0, y]); if (x1 !== x0) out.push([x1, y]); }
  return out;
}
