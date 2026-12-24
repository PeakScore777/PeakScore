/**
 * Lógica pura de la fortaleza por capas: qué sectores del castillo existen según los niveles reales,
 * rejilla de colisiones y rutas de patrulla. No toca el DOM, así que se prueba con node:test.
 *
 * El arte sale de public/game/el-dorado/clanes/fortress/capas/ (ver scripts/fortaleza/extraer-capas.py):
 * allí solo hay estructura (muros, torres, escaleras, suelos de piedra). El terreno exterior es del mapa de Clanes.
 */

export const CELDA = 16;
export type Sector = "sur" | "torreO" | "torreNE" | "norte";
export const SECTORES: readonly Sector[] = ["sur", "torreO", "torreNE", "norte"];
type Celda = [number, number];

export type MapaCapas = {
  c: number;
  cols: number;
  filas: number;
  /** '.' exterior · 'p' patio libre · 'o' objeto en el patio · 'F' suelo de piedra transitable · 'S' sólido (muro, torre, parapeto). */
  tipo: string[];
  patio: Celda[];
  /** Patios interiores: se ven con su tierra y objetos solo cuando todos los sectores que los rodean existen. */
  patios: { celdas: Celda[]; borde: Celda[]; requiere: Sector[] }[];
  sectores: Record<Sector, Celda[]>;
  porton: Celda;
  hueco: Celda[];
  cofres: Celda[];
  antorchas: Celda[];
  escaleras: [number, number, number, number];
  /** Celdas de piedra pegadas al patio con huecos (almenas): por ahí se ve la tierra del patio. */
  patioBorde: Celda[];
};

export type Rect = { x: number; y: number; w: number; h: number };

const nivelSeguro = (niveles: Record<string, number>, clave: string) => {
  const n = Math.floor(Number(niveles[clave] ?? 0));
  return Number.isFinite(n) ? Math.max(0, Math.min(40, n)) : 0;
};

/**
 * Etapa visual por el nivel real de las murallas (0 a 40). No depende del nivel global del clan:
 * una fortaleza solo muestra lo que sus murallas ya permiten.
 *  0 casa sola · 1-7 empalizada de madera · 8-15 muralla de piedra · 16-27 fortaleza con torres · 28+ ciudadela.
 */
export function etapaPorMurallas(nivel: number): 1 | 2 | 3 | 4 | 5 {
  const n = Math.max(0, Math.min(40, Math.floor(Number.isFinite(nivel) ? nivel : 0)));
  if (n >= 28) return 5;
  if (n >= 16) return 4;
  if (n >= 8) return 3;
  if (n >= 1) return 2;
  return 1;
}

/** Cuántas secciones de empalizada existen (de 0 a 1): crece con los niveles 1 a 4 de las murallas. */
export function avanceEmpalizada(nivelMurallas: number): number {
  const n = Math.max(0, Math.min(40, Math.floor(Number.isFinite(nivelMurallas) ? nivelMurallas : 0)));
  if (n <= 0) return 0;
  return Math.min(1, n / 4);
}

/** Sectores del castillo de piedra que ya existen. Cada uno exige el nivel de su estructura: nada se adelanta. */
export function sectoresVisibles(niveles: Record<string, number>): Sector[] {
  const murallas = nivelSeguro(niveles, "murallas");
  const torres = nivelSeguro(niveles, "torres");
  const visibles: Sector[] = [];
  if (murallas >= 8) visibles.push("sur");
  if (murallas >= 8 && torres >= 1) visibles.push("torreO");
  if (murallas >= 16 && torres >= 9) visibles.push("torreNE");
  if (murallas >= 28) visibles.push("norte");
  return visibles;
}

/** Índices de los patios que ya están rodeados por todos los sectores que los encierran. */
export function patiosCerrados(mapa: MapaCapas, visibles: readonly Sector[]): number[] {
  return mapa.patios.flatMap((p, i) => (p.requiere.every((s) => visibles.includes(s)) ? [i] : []));
}

export type Rejilla = { cols: number; filas: number; libre: Uint8Array };
export const dentro = (r: Rejilla, x: number, y: number) => x >= 0 && y >= 0 && x < r.cols && y < r.filas;
export const celdaLibre = (r: Rejilla, x: number, y: number) => dentro(r, x, y) && r.libre[y * r.cols + x] === 1;

export type OpcionesRejilla = {
  /** El portón existe y se abre: sus celdas dejan de ser pared. */
  portonPasable: boolean;
  /** Edificios, vallas y demás objetos dibujados (en píxeles del lienzo). */
  bloques: readonly Rect[];
};

/**
 * Rejilla de colisiones de una fortaleza con castillo. Lo no construido es suelo libre; lo construido bloquea
 * (muros, torres, parapetos, objetos del patio, edificios). Escaleras y suelos de piedra se pueden pisar.
 */
export function rejillaCastillo(mapa: MapaCapas, visibles: readonly Sector[], opciones: OpcionesRejilla): Rejilla {
  const { cols, filas } = mapa;
  const libre = new Uint8Array(cols * filas).fill(1);
  const sector = new Map<string, Sector>();
  for (const s of SECTORES) for (const [x, y] of mapa.sectores[s]) sector.set(x + "," + y, s);
  const cerrados = new Set(patiosCerrados(mapa, visibles));
  const patioDe = new Map<string, number>();
  mapa.patios.forEach((p, i) => p.celdas.forEach(([x, y]) => patioDe.set(x + "," + y, i)));
  for (let y = 0; y < filas; y++) {
    for (let x = 0; x < cols; x++) {
      const t = mapa.tipo[y][x];
      const s = sector.get(x + "," + y);
      let bloqueada = false;
      if (s) bloqueada = visibles.includes(s) && (t === "S" || t === "o");
      else if (t === "o") bloqueada = cerrados.has(patioDe.get(x + "," + y) ?? -1);
      libre[y * cols + x] = bloqueada ? 0 : 1;
    }
  }
  // El hueco del arco del portón es pared mientras no haya portón que abra.
  if (visibles.includes("sur") && !opciones.portonPasable) for (const [x, y] of mapa.hueco) libre[y * cols + x] = 0;
  aplicarBloques({ cols, filas, libre }, opciones.bloques);
  return { cols, filas, libre };
}

/** Rejilla de una aldea o fortín (sin castillo de piedra): todo libre salvo lo dibujado. */
export function rejillaAbierta(cols: number, filas: number, bloques: readonly Rect[]): Rejilla {
  const r: Rejilla = { cols, filas, libre: new Uint8Array(cols * filas).fill(1) };
  aplicarBloques(r, bloques);
  return r;
}

function aplicarBloques(r: Rejilla, bloques: readonly Rect[]) {
  for (const b of bloques) {
    const x0 = Math.max(0, Math.floor(b.x / CELDA));
    const x1 = Math.min(r.cols - 1, Math.floor((b.x + b.w - 1) / CELDA));
    const y0 = Math.max(0, Math.floor(b.y / CELDA));
    const y1 = Math.min(r.filas - 1, Math.floor((b.y + b.h - 1) / CELDA));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) r.libre[y * r.cols + x] = 0;
  }
}

const VECINOS: readonly Celda[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Celdas alcanzables desde `inicio` caminando en 4 direcciones. */
export function componenteDe(r: Rejilla, inicio: Celda): Set<number> {
  const visto = new Set<number>();
  if (!celdaLibre(r, inicio[0], inicio[1])) return visto;
  const pila: Celda[] = [inicio];
  visto.add(inicio[1] * r.cols + inicio[0]);
  while (pila.length) {
    const [x, y] = pila.pop() as Celda;
    for (const [dx, dy] of VECINOS) {
      const nx = x + dx, ny = y + dy;
      if (!celdaLibre(r, nx, ny)) continue;
      const k = ny * r.cols + nx;
      if (visto.has(k)) continue;
      visto.add(k);
      pila.push([nx, ny]);
    }
  }
  return visto;
}

/** Camino más corto entre dos celdas libres (BFS en 4 direcciones), incluyendo ambos extremos. */
export function rutaEntre(r: Rejilla, a: Celda, b: Celda): Celda[] | null {
  if (!celdaLibre(r, a[0], a[1]) || !celdaLibre(r, b[0], b[1])) return null;
  const inicio = a[1] * r.cols + a[0];
  const meta = b[1] * r.cols + b[0];
  const previo = new Int32Array(r.cols * r.filas).fill(-2);
  previo[inicio] = -1;
  const cola = [inicio];
  for (let i = 0; i < cola.length; i++) {
    const k = cola[i];
    if (k === meta) break;
    const x = k % r.cols, y = (k - x) / r.cols;
    for (const [dx, dy] of VECINOS) {
      const nx = x + dx, ny = y + dy;
      if (!celdaLibre(r, nx, ny)) continue;
      const nk = ny * r.cols + nx;
      if (previo[nk] !== -2) continue;
      previo[nk] = k;
      cola.push(nk);
    }
  }
  if (previo[meta] === -2) return null;
  const camino: Celda[] = [];
  for (let k = meta; k !== -1; k = previo[k]) camino.push([k % r.cols, Math.floor(k / r.cols)]);
  return camino.reverse();
}

export function mulberry32(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type RutaPatrulla = { puntos: Celda[]; acum: number[]; total: number };

/** Ruta cerrada que pasa por todas las paradas, unidas con caminos que respetan la rejilla. Null si alguna no se alcanza. */
export function rutaPatrulla(r: Rejilla, paradas: readonly Celda[]): RutaPatrulla | null {
  if (paradas.length < 2) return null;
  const puntos: Celda[] = [];
  for (let i = 0; i < paradas.length; i++) {
    const tramo = rutaEntre(r, paradas[i], paradas[(i + 1) % paradas.length]);
    if (!tramo) return null;
    puntos.push(...(i === 0 ? tramo : tramo.slice(1)));
  }
  // El último tramo termina en la primera parada: se quita el duplicado para que el bucle sea continuo.
  if (puntos.length > 1 && puntos[0][0] === puntos[puntos.length - 1][0] && puntos[0][1] === puntos[puntos.length - 1][1]) puntos.pop();
  const acum = [0];
  for (let i = 1; i <= puntos.length; i++) {
    const a = puntos[i - 1], b = puntos[i % puntos.length];
    acum.push(acum[i - 1] + Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]));
  }
  return { puntos, acum, total: acum[acum.length - 1] };
}

/** Posición (en celdas, con decimales) tras recorrer `distancia` celdas; `dx` indica hacia dónde mira. */
export function posicionEnRuta(ruta: RutaPatrulla, distancia: number): { x: number; y: number; dx: number; dy: number } {
  const total = Math.max(1, ruta.total);
  const d = ((distancia % total) + total) % total;
  let i = 0;
  while (i < ruta.acum.length - 2 && ruta.acum[i + 1] <= d) i++;
  const a = ruta.puntos[i], b = ruta.puntos[(i + 1) % ruta.puntos.length];
  const largo = Math.max(1e-9, ruta.acum[i + 1] - ruta.acum[i]);
  const f = (d - ruta.acum[i]) / largo;
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dx: Math.sign(b[0] - a[0]), dy: Math.sign(b[1] - a[1]) };
}

/** Escoge `n` celdas del conjunto que cumplan el filtro, siempre las mismas para una misma semilla. */
export function elegirParadas(r: Rejilla, conjunto: Set<number>, filtro: (x: number, y: number) => boolean, n: number, semilla: number): Celda[] {
  const candidatas: Celda[] = [];
  for (const k of conjunto) {
    const x = k % r.cols, y = Math.floor(k / r.cols);
    if (filtro(x, y)) candidatas.push([x, y]);
  }
  candidatas.sort((p, q) => p[1] - q[1] || p[0] - q[0]);
  if (candidatas.length === 0) return [];
  const azar = mulberry32(semilla);
  const out: Celda[] = [];
  for (let i = 0; i < n; i++) out.push(candidatas[Math.floor(azar() * candidatas.length)]);
  return out;
}
