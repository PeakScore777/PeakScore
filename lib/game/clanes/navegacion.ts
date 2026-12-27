/**
 * Royal Kingdom 6.1 — navegación real (pura y determinista, sin DOM).
 *
 * Rejilla de 8 px derivada de la propia capital: edificios y obstáculos con su huella de colisión, bloques del palacio, muralla, torres,
 * foso y agua. Los habitantes y los animales solo pisan celdas libres: las rutas se construyen con A* (con atajo por línea de visión) y se
 * suavizan; si no hay camino, el habitante se queda donde está en vez de atravesar nada. La rejilla se calcula UNA vez por capital
 * (la geometría solo cambia al cambiar de capital), nunca por cuadro.
 */
import { funcionDe, huellaPieza, metaDe, type Funcion, type Huella } from "@/lib/game/clanes/validador";

export const PASO = 8;
type P = readonly [number, number];
type Origen = {
  objs: readonly { id: string; x: number; y: number; e?: number; fn?: Funcion }[];
  lienzos: readonly { muro: readonly (readonly [number, number])[] }[];
  bloques: readonly { x0: number; y0: number; x1: number; y1: number }[];
  foso: readonly (readonly [number, number])[];
  suelos: readonly { id: string; celdas: readonly (readonly [number, number])[] }[];
  rejilla: { x0: number; y0: number; x1: number; y1: number };
};
export type Nav = { x0: number; y0: number; w: number; h: number; libre: Uint8Array };

/** Huella (px) en el suelo de un objeto: la de la tabla de la biblioteca o, si no consta, una estimada por su función. */
const POR_FUNCION: Partial<Record<Funcion, [number, number]>> = {
  vivienda: [40, 26], edificio_publico: [52, 30], comercio: [40, 26], panaderia: [34, 18], taberna: [48, 28], molino: [44, 28], granero: [48, 30],
  granja: [48, 28], establo: [48, 28], forja: [48, 30], taller: [44, 28], cuartel: [56, 32], torre_defensiva: [22, 14], puerta_muralla: [80, 16],
  puesto: [32, 14], carro: [26, 12], pozo: [16, 10], almacenaje: [12, 8], maquina_asedio: [34, 20], defensa_campo: [24, 8],
};
const ESTRUCTURA = /^(x:(keep|castle-tower|watchtower|castle-wall)|c:torre:|m:vigia|torre_madera)/;
function huellaNav(o: { id: string; x: number; y: number; e?: number; fn?: Funcion }): Huella | null {
  if (o.id === "c:porton" || o.id.startsWith("c:porton:")) return null; // se trata aparte (dos pilares y un paso central)
  if (o.id === "puente") return null;
  const f = funcionDe(o as never);
  if (metaDe(o.id)) return huellaPieza(o.id, o.x, o.y, o.e);
  const t = POR_FUNCION[f];
  if (t) return { x0: o.x - t[0] / 2, y0: o.y - t[1], x1: o.x + t[0] / 2, y1: o.y };
  if (ESTRUCTURA.test(o.id)) { const n = Number(o.id.split(":")[2]) || 40; const w = Math.min(60, n * 0.45 * (o.e ?? 1)); return { x0: o.x - w / 2, y0: o.y - 14, x1: o.x + w / 2, y1: o.y }; }
  if (/^(v:village-(oak|pine|tree)|m:arbol|a:tree)/.test(o.id)) return { x0: o.x - 4, y0: o.y - 5, x1: o.x + 4, y1: o.y }; // solo el tronco
  if (/^(k:(castle_fountain|statue|pillar|royal_well|planter)|m:estatua|p:estatua|p:fuente|v:village-(fountain|well))/.test(o.id)) return { x0: o.x - 9, y0: o.y - 9, x1: o.x + 9, y1: o.y };
  return null;
}

const cache = new WeakMap<object, Nav>();
export function navegacionDe(c: Origen): Nav {
  const hit = cache.get(c);
  if (hit) return hit;
  const R = c.rejilla;
  const x0 = Math.floor(R.x0 / PASO) * PASO, y0 = Math.floor(R.y0 / PASO) * PASO;
  const w = Math.ceil((R.x1 - x0) / PASO), h = Math.ceil((R.y1 - y0) / PASO);
  const libre = new Uint8Array(w * h).fill(1);
  const idx = (cx: number, cy: number) => cy * w + cx;
  const bloquear = (hu: Huella) => {
    // la huella se acorta 1 px por abajo: el punto de apoyo (la puerta, el pie) queda en una celda libre
    const ax = Math.floor((hu.x0 - x0) / PASO), bx = Math.floor((hu.x1 - 0.01 - x0) / PASO), ay = Math.floor((hu.y0 - y0) / PASO), by = Math.floor((hu.y1 - 1.5 - y0) / PASO);
    for (let cy = Math.max(0, ay); cy <= Math.min(h - 1, by); cy++) for (let cx = Math.max(0, ax); cx <= Math.min(w - 1, bx); cx++) libre[idx(cx, cy)] = 0;
  };
  const celda16 = ([cx, cy]: P) => bloquear({ x0: cx * 16, y0: cy * 16, x1: cx * 16 + 16, y1: cy * 16 + 16 + 1.5 });
  for (const l of c.lienzos) for (const q of l.muro) celda16(q);
  for (const b of c.bloques) for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) celda16([x, y]);
  // el foso es agua: no se pisa salvo bajo el puente del portón (la franja del hueco)
  for (const q of c.foso) if (q[0] < 58 || q[0] > 61) celda16(q);
  for (const s of c.suelos) if (s.id === "agua_hay") for (const q of s.celdas) celda16(q);
  for (const o of c.objs) {
    if (o.id.startsWith("c:porton")) {
      // casa de guardia de 80 px: dos macizos laterales y el paso central libre
      bloquear({ x0: o.x - 40, y0: o.y - 20, x1: o.x - 14, y1: o.y }); bloquear({ x0: o.x + 14, y0: o.y - 20, x1: o.x + 40, y1: o.y });
      continue;
    }
    const hu = huellaNav(o);
    if (hu) bloquear(hu);
  }
  const nav = { x0, y0, w, h, libre };
  cache.set(c, nav);
  return nav;
}

const celdaDe = (n: Nav, x: number, y: number) => [Math.floor((x - n.x0) / PASO), Math.floor((y - n.y0) / PASO)] as const;
export function transitable(n: Nav, x: number, y: number) {
  const [cx, cy] = celdaDe(n, x, y);
  return cx >= 0 && cy >= 0 && cx < n.w && cy < n.h && n.libre[cy * n.w + cx] === 1;
}

/** Comprueba el espacio que ocupa el cuerpo, no solo el punto central. Radio en píxeles de escena. */
export function transitableConRadio(n: Nav, x: number, y: number, radio: number) {
  if (!transitable(n, x, y)) return false;
  if (radio <= 0) return true;
  const pasos = Math.max(12, Math.ceil(radio * 2));
  for (const factor of [0.55, 1]) for (let i = 0; i < pasos; i++) {
    const a = (i / pasos) * Math.PI * 2;
    if (!transitable(n, x + Math.cos(a) * radio * factor, y + Math.sin(a) * radio * factor)) return false;
  }
  return true;
}

/** Línea de paso con volumen: ningún borde del cuerpo puede rozar una casa, torre, muro o agua. */
export function lineaLibreConRadio(n: Nav, a: P, b: P, radio: number) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(d / 2));
  for (let i = 0; i <= k; i++) if (!transitableConRadio(n, a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k, radio)) return false;
  return true;
}

/** Ajusta el centro del animal al punto más cercano con espacio libre alrededor del cuerpo. */
export function ajustarPuntoConRadio(n: Nav, p: P, max = 8, radio = 4): [number, number] | null {
  if (transitableConRadio(n, p[0], p[1], radio)) return [p[0], p[1]];
  const [cx, cy] = celdaDe(n, p[0], p[1]);
  for (let r = 1; r <= max; r++) {
    let mejor: [number, number] | null = null, md = Infinity;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= n.w || y >= n.h) continue;
      const px = n.x0 + x * PASO + PASO / 2, py = n.y0 + y * PASO + PASO / 2;
      if (!transitableConRadio(n, px, py, radio)) continue;
      const d = Math.hypot(px - p[0], py - p[1]);
      if (d < md) { md = d; mejor = [px, py]; }
    }
    if (mejor) return mejor;
  }
  return null;
}

/** ¿El segmento a→b no cruza ninguna celda bloqueada? (muestreo cada 2 px: más fino que la celda). */
export function lineaLibre(n: Nav, a: P, b: P) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(d / 2));
  for (let i = 0; i <= k; i++) if (!transitable(n, a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k)) return false;
  return true;
}
/**
 * 6.2: ¿cabe el CUERPO entero (círculo de `radio` px alrededor de los pies) en terreno libre? Se comprueba el centro y ocho puntos del
 * contorno, así un caballo no pasa rozando con la grupa una pared aunque su centro esté libre.
 */
export function cuerpoLibre(n: Nav, x: number, y: number, radio: number) {
  if (!transitable(n, x, y)) return false;
  if (radio <= 0.5) return true;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    if (!transitable(n, x + Math.cos(a) * radio, y + Math.sin(a) * radio * 0.7)) return false;
  }
  return true;
}
/** ¿El segmento a→b se recorre con el cuerpo entero libre? (muestreo cada 2 px). */
export function tramoCuerpoLibre(n: Nav, a: P, b: P, radio: number) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(d / 2));
  for (let i = 0; i <= k; i++) if (!cuerpoLibre(n, a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k, radio)) return false;
  return true;
}
/** Punto cercano donde cabe el cuerpo entero (anillos crecientes de 4 px); null si no hay ninguno a ≤ `max` px. */
export function ajustarCuerpo(n: Nav, p: P, radio: number, max = 48): [number, number] | null {
  if (cuerpoLibre(n, p[0], p[1], radio)) return [p[0], p[1]];
  for (let r = 4; r <= max; r += 4) {
    const pasos = Math.max(8, Math.round((r * Math.PI * 2) / 4));
    for (let i = 0; i < pasos; i++) {
      const a = (i / pasos) * Math.PI * 2, x = Math.round(p[0] + Math.cos(a) * r), y = Math.round(p[1] + Math.sin(a) * r);
      if (cuerpoLibre(n, x, y, radio)) return [x, y];
    }
  }
  return null;
}

/** El punto transitable más cercano (anillos crecientes de celdas); null si no hay ninguno a menos de `max` celdas. */
export function ajustarPunto(n: Nav, p: P, max = 8): [number, number] | null {
  if (transitable(n, p[0], p[1])) return [p[0], p[1]];
  const [cx, cy] = celdaDe(n, p[0], p[1]);
  for (let r = 1; r <= max; r++) {
    let mejor: [number, number] | null = null, md = Infinity;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= n.w || y >= n.h || !n.libre[y * n.w + x]) continue;
      const px = n.x0 + x * PASO + PASO / 2, py = n.y0 + y * PASO + PASO / 2, d = Math.hypot(px - p[0], py - p[1]);
      if (d < md) { md = d; mejor = [px, py]; }
    }
    if (mejor) return mejor;
  }
  return null;
}

/** A* de 8 vecinos sin cortar esquinas; devuelve los puntos (px) del camino ya suavizados, o null si no hay camino. */
export function rutaA(n: Nav, a: P, b: P): [number, number][] | null {
  if (lineaLibre(n, a, b)) return [[a[0], a[1]], [b[0], b[1]]];
  const [sx, sy] = celdaDe(n, a[0], a[1]), [tx, ty] = celdaDe(n, b[0], b[1]);
  if (!transitable(n, a[0], a[1]) || !transitable(n, b[0], b[1])) return null;
  const W = n.w, N = n.w * n.h, s = sy * W + sx, t = ty * W + tx;
  const g = new Float32Array(N).fill(Infinity), previo = new Int32Array(N).fill(-1), cerrado = new Uint8Array(N);
  const heap: number[] = [], f = new Float32Array(N);
  const push = (i: number) => { heap.push(i); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[heap[k]]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l; if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  const hh = (i: number) => { const dx = Math.abs((i % W) - tx), dy = Math.abs(Math.floor(i / W) - ty); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  g[s] = 0; f[s] = hh(s); push(s);
  let hecho = false, pasos = 0;
  while (heap.length && pasos++ < 60000) {
    const i = pop();
    if (cerrado[i]) continue;
    cerrado[i] = 1;
    if (i === t) { hecho = true; break; }
    const cx = i % W, cy = Math.floor(i / W);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= n.h) continue;
      const j = ny * W + nx;
      if (!n.libre[j] || cerrado[j]) continue;
      if (dx && dy && (!n.libre[cy * W + nx] || !n.libre[ny * W + cx])) continue;
      const c = g[i] + (dx && dy ? 1.414 : 1);
      if (c < g[j]) { g[j] = c; previo[j] = i; f[j] = c + hh(j); push(j); }
    }
  }
  if (!hecho) return null;
  const celdas: number[] = [];
  for (let i = t; i !== -1; i = previo[i]) celdas.push(i);
  celdas.reverse();
  const pts: [number, number][] = celdas.map((i, k) => k === 0 ? [a[0], a[1]] : k === celdas.length - 1 ? [b[0], b[1]] : [n.x0 + (i % W) * PASO + PASO / 2, n.y0 + Math.floor(i / W) * PASO + PASO / 2]);
  // suavizado por línea de visión: se salta todo punto intermedio que el segmento directo permita
  const out: [number, number][] = [pts[0]];
  let ancla = 0;
  for (let k = 2; k < pts.length; k++) if (!lineaLibre(n, pts[ancla], pts[k])) { out.push(pts[k - 1]); ancla = k - 1; }
  out.push(pts[pts.length - 1]);
  return out;
}

export type RutaAjustada = { ruta: [number, number][]; mapa: number[]; ok: boolean };
/**
 * Convierte una ruta cíclica de puntos (que antes se unían en línea recta) en una ruta segura: cada punto se lleva a la celda libre más
 * próxima y cada tramo bloqueado se rodea con A*. `mapa[i]` es la posición nueva del punto original i (para conservar las paradas).
 */
export function rutaSegura(n: Nav, original: readonly P[]): RutaAjustada {
  const pts: [number, number][] = [];
  const idx = original.map((p) => ajustarPunto(n, p));
  if (idx.every((p) => p === null)) return { ruta: original.map((p) => [p[0], p[1]] as [number, number]), mapa: original.map((_, i) => i), ok: false };
  const validos = idx.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
  const mapa: number[] = new Array(original.length).fill(0);
  let ok = true;
  validos.forEach((i, k) => {
    const p = idx[i]!;
    mapa[i] = pts.length;
    pts.push(p);
    const sig = idx[validos[(k + 1) % validos.length]]!;
    if (validos.length === 1) return;
    const r = rutaA(n, p, sig);
    if (!r) { ok = false; return; }
    for (const q of r.slice(1, -1)) pts.push(q);
  });
  // los puntos descartados (sin celda libre cerca) apuntan al válido anterior
  for (let i = 0; i < original.length; i++) if (idx[i] === null) { let j = i; while (j > 0 && idx[j] === null) j--; mapa[i] = mapa[j]; }
  return { ruta: pts, mapa, ok };
}
