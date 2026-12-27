/**
 * Planificador de la extensión territorial (Royal Kingdom 6.0).
 *
 * Cuando el clan compra parcelas, el reino no recibe un parche: este módulo diseña primero la ciudad (calles, manzanas, solares, campos,
 * plazas) sobre el territorio real y solo después coloca piezas. Todo es determinista: sale de las parcelas, del nivel y de hashes fijos,
 * así que recargar la página reproduce la misma ciudad.
 *
 *   territorio → celdas útiles (`ext`) → troncales desde la ciudad hasta cada parcela → cuadrícula de calles global (E–O cada 7 celdas,
 *   N–S cada 18) → solares de ancho fijo → vocación de la parcela (agrícola, militar, residencial, comercial, noble, industrial) →
 *   piezas validadas una a una con `validarObjeto` → reserva sin edificar convertida en jardines (o campos si la parcela es agrícola) y bosquecillos, nunca en hierba vacía.
 *
 * Los solares tienen tamaño fijo para que subir de nivel no mueva lo ya construido: lo que cambia es cuántos están edificados y de qué
 * clase (I humilde, II urbana, III noble o comercial) es cada casa.
 */
import type { Distrito, Obj, Suelo } from "@/lib/game/clanes/capital";
import { CELDA, CENTRO_CELDA, OVALO, vocacionDe, type Territorio, type Vocacion } from "@/lib/game/clanes/territorio-reino";
import { EDIFICIOS, OBSTACULOS, META, entorno, funcionDe, huellaPieza, validarObjeto, type Funcion, type Huella } from "@/lib/game/clanes/validador";
import { hash32 } from "@/lib/game/clanes/medieval";

type C = [number, number];
export type CtxExt = {
  T: Territorio; ids: number[];
  /** nivel medio de las 12 estructuras (0–40) y suma total */
  nm: number; suma: number; era: number; piedra: boolean;
  /** suelos ya trazados por la ciudad base (calles que sirven de puerto a las troncales) y objetos ya colocados (se respetan) */
  suelos: Suelo[]; objs: Obj[]; foso: readonly (readonly [number, number])[]; yPorton: number;
  /** coloca una pieza ya validada (no se recorta contra el óvalo base) */
  poner: (id: string, x: number, y: number, d: Distrito, extra?: Partial<Obj>) => void;
  /** 6.1: estilo arquitectónico del clan (0–7, sale del id persistente): cambia el ritmo de las calles N–S y el reparto de clases de casa. */
  estilo?: number;
};
export type RutaExt = { lote: number; voc: Vocacion; puntos: [number, number][] };
export type ResultadoExt = {
  rutas: RutaExt[];
  /** solares / piezas de la extensión: cuántos se pidieron, cuántos se colocaron y cuántos rechazó el validador (con su motivo) */
  stats: { solares: number; edificados: number; rechazados: Record<string, number>; calles: number; huertos: number; jardines: number; campos: number; conectadas: boolean };
  /** celdas útiles de la extensión por parcela */
  utiles: Record<number, number>;
  /** rutas de trabajo (px) por las calles de las parcelas agrícolas: los campesinos nunca cruzan una casa ni un muro */
  campesinos: [number, number][][];
};

/** Cuadrícula global: calles E–O (las fachadas miran al sur) cada 7 celdas, fase 4 → la fila 39 del bulevar existente es una de ellas; N–S cada 18, fase 6. */
export const PASO_E_O = 7, FASE_E_O = 4;
/** Ancho fijo de un solar (celdas, 80 px): cabe una casa de clase III (76 px) y deja aire a las de clase I y II. */
const SOLAR = 5;
const mod = (a: number, b: number) => ((a % b) + b) % b;
const fr = (...n: number[]) => hash32(...n) / 4294967296;

export const CLASES: Record<"I" | "II" | "III", { ids: string[] }> = {
  I: { ids: ["m:casa_hay_1", "d:sr:casa_verde_3", "d:sr:casa_roja_3", "d:sr:casa_azul_3", "v:village-cottage-a"] },
  II: { ids: ["m:casa_hay_2", "d:sr:casa_verde_5", "d:sr:casa_roja_5", "d:sr:casa_azul_5"] },
  III: { ids: ["m:casa_hay_3", "m:casa_hay_4"] },
};
/** Reparto de clases según el nivel medio del reino y la vocación del barrio: en una capital de nivel 40 las casas humildes no dominan. */
export function pesosClase(nm: number, voc: Vocacion): [number, number, number] {
  let p3 = Math.max(0, Math.min(0.55, (nm - 12) / 40)), p1 = Math.max(0.05, Math.min(1, 1 - nm / 30));
  if (voc === "noble") { p3 = Math.min(0.9, p3 * 1.6 + 0.1 * Number(nm >= 10)); p1 = Math.max(0, p1 * 0.4); }
  if (voc === "residencial") { p1 = Math.min(1, p1 * 1.25); p3 *= 0.7; }
  if (voc === "comercial") { p3 = Math.min(0.8, p3 * 1.4); p1 *= 0.6; }
  const s = Math.max(1e-6, p1 + p3), p2 = Math.max(0, 1 - s);
  return [p1, p2, p3];
}
const claseDe = (u: number, w: [number, number, number]): "I" | "II" | "III" => (u < w[0] ? "I" : u < w[0] + w[1] ? "II" : "III");

type Banda = { lote: number; r: number; a: number; b: number };
type Solar = { lote: number; x: number; y: number; ly: number; dist: number; u: number; clave: number; rol: string };

export function planificarExtension(c: CtxExt): ResultadoExt {
  const { T } = c;
  // 6.1: cada estilo de reino tiene su propio ritmo de callejones N–S (manzanas estrechas o anchas) y su fase; la cuadrícula E–O sigue atada al bulevar.
  const ES = ((c.estilo ?? 0) % 8 + 8) % 8, PASO_N_S = [18, 14, 22, 16, 20, 15, 24, 17][ES];
  const W = T.w, H = T.h, N = W * H;
  const I = (x: number, y: number) => (y - T.y0) * W + (x - T.x0);
  const dentroRej = (x: number, y: number) => x >= T.x0 && y >= T.y0 && x < T.x0 + W && y < T.y0 + H;
  const ecx = CENTRO_CELDA.x, ecy = CENTRO_CELDA.y, ia = OVALO.a - 2.4, ib = OVALO.b - 2.4;
  const enBase = (x: number, y: number) => ((x + 0.5 - ecx) / ia) ** 2 + ((y + 0.5 - ecy) / ib) ** 2 <= 0.8801;
  const stats: ResultadoExt["stats"] = { solares: 0, edificados: 0, rechazados: {}, calles: 0, huertos: 0, jardines: 0, campos: 0, conectadas: true };
  const rutas: RutaExt[] = [], utiles: Record<number, number> = {};
  // Cada parcela tiene su PROPIA trama (fases independientes), no la rejilla del núcleo: una expansión norte o diagonal no depende de que
  // ambas coincidan por casualidad. Las fases salen del número de parcela y del estilo, NUNCA del centroide ni del nivel: el centroide
  // crece con el territorio y movería todos los solares una celda al subir de nivel (lo ya construido no se mueve).
  const tramas = new Map<number, { pasoY: number; faseY: number; pasoX: number; faseX: number; faseSolar: number }>(T.lotes.map((l) => {
    return [l.id, { pasoY: PASO_E_O, faseY: mod(l.id * 3 + 1 + [0, 1, -1, 0, 1, -1, 0, 1][ES], PASO_E_O), pasoX: PASO_N_S, faseX: mod(l.id * 7 + 2 + [0, 2, -2, 1, -1, 2, 0, -2][ES], PASO_N_S), faseSolar: mod(l.id * 2 + 3, SOLAR) }];
  }));
  const trama = (lote: number) => tramas.get(lote);
  if (!T.ids.length) return { rutas, stats, utiles, campesinos: [] };

  // ---- 1. Dueño de cada celda: la parcela dueña, o la más cercana a menos de 6 celdas (el tramo de unión con la ciudad base) ----
  const dueno = new Int8Array(N).fill(-1);
  const cola: number[] = [];
  for (let k = 0; k < N; k++) if (T.dentro[k] && T.lote[k] >= 0) { dueno[k] = T.lote[k]; cola.push(k); }
  const dist = new Int8Array(N).fill(-1);
  for (const k of cola) dist[k] = 0;
  for (let h = 0; h < cola.length; h++) {
    const k = cola[h]; if (dist[k] >= 6) continue;
    const x = k % W, y = (k / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const q = ny * W + nx; if (!T.dentro[q] || dist[q] >= 0) continue;
      dist[q] = dist[k] + 1; dueno[q] = dueno[k]; cola.push(q);
    }
  }
  // Celdas útiles: dentro del territorio, a ≥ 5,5 celdas del contorno (muro, foso y camino de ronda) y fuera de la ciudad base.
  const ext = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    if (!T.dentro[k] || dueno[k] < 0 || T.dIn[k] < 5.5) continue;
    const x = T.x0 + (k % W), y = T.y0 + ((k / W) | 0);
    if (!enBase(x, y)) { ext[k] = 1; utiles[dueno[k]] = (utiles[dueno[k]] ?? 0) + 1; }
  }

  // ---- 2. Ocupación: huellas de lo que ya existe y calles de la ciudad base ----
  const ocu = new Uint8Array(N), via = new Uint8Array(N);
  const marca = (hh: Huella, m = 0, v = 1) => {
    for (let y = Math.floor((hh.y0 - m) / CELDA); y <= Math.floor((hh.y1 - 1 + m) / CELDA); y++)
      for (let x = Math.floor((hh.x0 - m) / CELDA); x <= Math.floor((hh.x1 - 1 + m) / CELDA); x++) if (dentroRej(x, y)) ocu[I(x, y)] = v;
  };
  for (const o of c.objs) {
    const fn = funcionDe(o), duro = EDIFICIOS.includes(fn) || OBSTACULOS.includes(fn) || fn === "torre_defensiva" || fn === "puente";
    marca(huellaPieza(o.id, o.x, o.y, o.e), 0, duro ? 1 : 3);
  }
  const CALLE = new Set(["camino_adoquin", "camino_losas", "camino_ladrillo", "camino_hay", "tierra", "ladrillo_real"]);
  for (const s of c.suelos) if (CALLE.has(s.id)) for (const [x, y] of s.celdas) if (dentroRej(x, y)) via[I(x, y)] = 9; // 9 = calle de la ciudad base

  // ---- 3. Troncales: de un puerto de la ciudad base al nudo de la cuadrícula más cercano al centro de cada parcela ----
  const PUERTOS: C[] = [[108, 39], [79, 64], [60, 62], [40, 64], [11, 39], [40, 26], [78, 26]];
  const troncal: C[][] = [];
  const orden = [...T.lotes].sort((p, q) => (p.id >> 3) - (q.id >> 3) || p.id - q.id);
  for (const lt of orden) {
    if (T.aislados.includes(lt.id)) continue;
    const cx = Math.round(lt.cx / CELDA - 0.5), cy = Math.round(lt.cy / CELDA - 0.5);
    // nudo de la cuadrícula (fila ≡ fase mod 7, columna ≡ fase mod 18) útil y de esta parcela más cercano al centroide
    let tx = 0, ty = 0, best = Infinity;
    for (let y = lt.y0; y <= lt.y1; y++) for (let x = lt.x0; x <= lt.x1; x++) {
      const tr = trama(lt.id);
      if (!tr || mod(y - tr.faseY, tr.pasoY) !== 0 || mod(x - tr.faseX, tr.pasoX) > 1) continue;
      if (!dentroRej(x, y)) continue;
      const k = I(x, y); if (!ext[k] || dueno[k] !== lt.id || T.dIn[k] < 8 || ocu[k]) continue;
      const d = Math.hypot(x - cx, y - cy); if (d < best) { best = d; tx = x; ty = y; }
    }
    if (!isFinite(best)) continue;
    // puerto: el más cercano al nudo; las parcelas del anillo exterior se enganchan a lo ya trazado (descuento en calles existentes)
    const pu = PUERTOS.reduce((m, p) => (Math.hypot(p[0] - tx, p[1] - ty) < Math.hypot(m[0] - tx, m[1] - ty) ? p : m));
    const ruta = camino(pu, [tx, ty], lt.id >= 8);
    if (!ruta) continue;
    troncal.push(ruta);
    for (const [x, y] of ruta) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const xx = x + dx, yy = y + dy; if (!dentroRej(xx, yy)) continue;
      const k = I(xx, yy); if (ocu[k] !== 1 && T.dentro[k] && T.dIn[k] >= 4 && !via[k]) via[k] = 1;
    }
    const puntos = ruta.filter((_, i) => i % 3 === 0);
    const fin = ruta[ruta.length - 1];
    if (puntos[puntos.length - 1] !== fin) puntos.push(fin);
    rutas.push({ lote: lt.id, voc: vocacionDe(lt.id), puntos: puntos.map(([x, y]) => [x * CELDA + 8, y * CELDA + 8] as [number, number]) });
  }

  /** Dijkstra con penalización por giro: prefiere tramos rectos, reutiliza calles existentes y esquiva edificios. */
  function camino(a: C, b: C, reusar: boolean): C[] | null {
    if (!dentroRej(a[0], a[1]) || !dentroRej(b[0], b[1])) return null;
    const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
    const coste = new Float64Array(N * 4).fill(Infinity), prev = new Int32Array(N * 4).fill(-1);
    const heap: [number, number][] = [];
    const push = (p: number, s: number) => { heap.push([p, s]); let i = heap.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
    const pop = () => { const t = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a2 = 2 * i + 1, b2 = a2 + 1; let m = i; if (a2 < heap.length && heap[a2][0] < heap[m][0]) m = a2; if (b2 < heap.length && heap[b2][0] < heap[m][0]) m = b2; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    const k0 = I(a[0], a[1]);
    for (let d = 0; d < 4; d++) { coste[k0 * 4 + d] = 0; push(0, k0 * 4 + d); }
    const meta = I(b[0], b[1]);
    let fin = -1;
    while (heap.length) {
      const [g, s] = pop(); if (g > coste[s]) continue;
      const k = (s / 4) | 0, d = s % 4;
      if (k === meta) { fin = s; break; }
      const x = k % W, y = (k / W) | 0;
      for (let nd = 0; nd < 4; nd++) {
        if (nd === (d + 2) % 4) continue;
        const nx = x + DX[nd], ny = y + DY[nd]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx; if (!T.dentro[q] || T.dIn[q] < 4) continue;
        // No se enruta por edificios, decoraciones ni solares reservados: solo puede reutilizar una calle existente.
        if (ocu[q] && !via[q] && q !== meta) continue;
        let cc = 1;
        if (via[q]) cc = reusar || via[q] === 9 ? 0.3 : 0.45;
        if (nd !== d) cc += 2.5;
        const ns = q * 4 + nd, ng = g + cc;
        if (ng < coste[ns]) { coste[ns] = ng; prev[ns] = s; push(ng, ns); }
      }
    }
    if (fin < 0) return null;
    const out: C[] = [];
    for (let s = fin; s >= 0; s = prev[s]) { const k = (s / 4) | 0; out.push([T.x0 + (k % W), T.y0 + ((k / W) | 0)]); }
    return out.reverse();
  }

  // ---- 4. Cuadrícula global: calles E–O (bandas de solares) y conectores N–S, solo sobre suelo útil de cada parcela ----
  const bandas: Banda[] = [];
  for (let y = T.y0; y < T.y0 + H; y++) {
    let x = T.x0;
    while (x < T.x0 + W) {
      const k = dentroRej(x, y) ? I(x, y) : -1;
      if (k < 0 || !ext[k] || ocu[k] && !via[k]) { x++; continue; }
      const lote = dueno[k], tr = trama(lote); if (!tr || mod(y - tr.faseY, tr.pasoY) !== 0) { x++; continue; } let b = x;
      while (b + 1 < T.x0 + W && ext[I(b + 1, y)] && dueno[I(b + 1, y)] === lote && !(ocu[I(b + 1, y)] && !via[I(b + 1, y)])) b++;
      if (b - x + 1 >= 14 && !T.aislados.includes(lote)) bandas.push({ lote, r: y, a: x, b });
      x = b + 1;
    }
  }
  for (const bd of bandas) for (let x = bd.a; x <= bd.b; x++) { const k = I(x, bd.r); if (!via[k]) via[k] = 2; }
  for (let x = T.x0; x < T.x0 + W; x++) {
    let y = T.y0;
    while (y < T.y0 + H) {
      const k = I(x, y);
      if (!ext[k] || ocu[k] && !via[k]) { y++; continue; }
      const lote = dueno[k], tr = trama(lote); if (!tr || mod(x - tr.faseX, tr.pasoX) > 1) { y++; continue; } let b = y;
      while (b + 1 < T.y0 + H && ext[I(x, b + 1)] && dueno[I(x, b + 1)] === lote && !(ocu[I(x, b + 1)] && !via[I(x, b + 1)])) b++;
      if (b - y + 1 >= 10 && !T.aislados.includes(lote)) for (let yy = y; yy <= b; yy++) { const q = I(x, yy); if (!via[q]) via[q] = 3; }
      y = b + 1;
    }
  }
  // Conectividad: lo que no toca la red de la ciudad base se une con un tramo recto o, si no se puede, con el camino más corto.
  conectar();
  function conectar() {
    const comp = new Int32Array(N).fill(-1);
    const comps: number[][] = [];
    for (let k0 = 0; k0 < N; k0++) {
      if (!via[k0] || comp[k0] >= 0) continue;
      const lista: number[] = [k0]; comp[k0] = comps.length;
      for (let h = 0; h < lista.length; h++) {
        const k = lista[h], x = k % W, y = (k / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const q = ny * W + nx; if (via[q] && comp[q] < 0) { comp[q] = comps.length; lista.push(q); }
        }
      }
      comps.push(lista);
    }
    // la red principal: cualquier red que contenga calles de la ciudad base (via = 9); lo demás debe unirse a una de ellas
    const esBase = comps.map((l) => l.some((k) => via[k] === 9));
    if (!esBase.some(Boolean)) return;
    for (let i = 0; i < comps.length; i++) {
      if (esBase[i]) continue;
      // el tramo más corto, en línea recta, entre una celda de esta red y una de la principal
      const lista = comps[i]; let mejor: { from: number; to: number; n: number } | null = null;
      for (const k of lista) {
        const x = k % W, y = (k / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          let n = 0, xx = x, yy = y, ok = true;
          for (; n < 40; n++) {
            xx += dx; yy += dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) { ok = false; break; }
            const q = yy * W + xx;
            if (comp[q] >= 0 && esBase[comp[q]]) break;
            if (comp[q] === i) { ok = false; break; }
            if (!T.dentro[q] || T.dIn[q] < 4 || ocu[q] && !via[q]) { ok = false; break; }
          }
          if (ok && n < 40 && (!mejor || n < mejor.n)) mejor = { from: k, to: yy * W + xx, n };
        }
      }
      if (!mejor) {
        // Si las fases locales de dos parcelas no coinciden, no dejamos una calle colgando: unimos la red con A* por suelo libre.
        const bases = comps.flatMap((l, ci) => esBase[ci] ? l : []);
        let origen = -1, destino = -1, distancia = Infinity;
        for (const k of lista) for (const q of bases) {
          const d = Math.abs((k % W) - (q % W)) + Math.abs(((k / W) | 0) - ((q / W) | 0));
          if (d < distancia) { distancia = d; origen = k; destino = q; }
        }
        const rutaA = origen >= 0 && destino >= 0
          ? camino([T.x0 + (origen % W), T.y0 + ((origen / W) | 0)], [T.x0 + (destino % W), T.y0 + ((destino / W) | 0)], true)
          : null;
        if (rutaA && rutaA.length > 1) {
          for (const [x, y] of rutaA) { const q = I(x, y); if (via[q] !== 9) via[q] = 3; }
          esBase[i] = true;
          continue;
        }
        // Solo se descartan islas diminutas; una calle importante sin conexión queda marcada como error de planificación.
        if (lista.length < 24) for (const k of lista) via[k] = 0;
        else stats.conectadas = false;
        continue;
      }
      let x = mejor.from % W, y = (mejor.from / W) | 0; const tx = mejor.to % W, ty = (mejor.to / W) | 0;
      const dx = Math.sign(tx - x), dy = Math.sign(ty - y);
      while (x !== tx || y !== ty) { x += dx; y += dy; const q = y * W + x; if (!via[q]) via[q] = 3; comp[q] = i; }
      esBase[i] = true;
    }
  }

  // ---- 5. Solares: ancho fijo, en la cara norte de cada calle E–O (la fachada mira al sur y da a la calle) ----
  const solares: Solar[] = [];
  const clave = (l: number, x: number, y: number) => hash32(l * 977 + 13, x, y);
  for (const bd of bandas) {
    const ly = bd.r, alto = 5;
    // Alineados a la trama de esta parcela, no al origen global: aprovecha los lóbulos norte y diagonales.
    const faseSolar = trama(bd.lote)?.faseSolar ?? 0;
    for (let sx = bd.a + mod(faseSolar - bd.a, SOLAR); sx + SOLAR - 1 <= bd.b; sx += SOLAR) {
      let ok = true;
      for (let y = ly - alto; y <= ly - 1 && ok; y++) for (let x = sx; x < sx + SOLAR; x++) { if (!dentroRej(x, y)) { ok = false; break; } const k = I(x, y); if (!ext[k] || ocu[k] || via[k] || dueno[k] !== bd.lote) { ok = false; break; } }
      if (!ok) continue;
      const x = sx * CELDA + (SOLAR * CELDA) / 2, y = ly * CELDA - 2;
      solares.push({ lote: bd.lote, x, y, ly, dist: Math.hypot(sx + SOLAR / 2 - ecx, ly - ecy), u: fr(clave(bd.lote, sx, ly)), clave: clave(bd.lote, sx, ly), rol: "" });
      for (let yy = ly - alto; yy <= ly - 1; yy++) for (let xx = sx; xx < sx + SOLAR; xx++) ocu[I(xx, yy)] = 2; // 2 = solar reservado (se edifica o se cultiva)
    }
  }
  stats.solares = solares.length;

  // ---- 6. Vocaciones: qué se construye en cada solar y cuántos solares están edificados con este nivel ----
  const p = Math.min(1, c.suma / (12 * 40));
  const f = Math.max(0.3, Math.min(1, 0.3 + 0.7 * p));
  const porLote = new Map<number, Solar[]>();
  for (const s of solares) porLote.set(s.lote, [...(porLote.get(s.lote) ?? []), s]);
  type Plan = { s: Solar; voc: Vocacion; edificado: boolean; clase: "I" | "II" | "III"; rol: string };
  const plan: Plan[] = [];
  for (const [lote, lista] of porLote) {
    const voc = vocacionDe(lote), w = pesosClase(c.nm, voc);
    lista.sort((q, r) => q.dist - r.dist || q.x - r.x);
    const cuantos = Math.min(lista.length, Math.max(Math.min(lista.length, 5), Math.round(lista.length * f)));
    lista.forEach((s, i) => {
      const edificado = i < cuantos;
      let rol = "casa";
      // 6.1: una parcela no es un solo barrio. Por distancia a la ciudad: lo más cercano al centro se abre a la calle comercial, el tramo medio
      // es el barrio de la vocación y el extremo lejano se reserva a un uso propio (granjas, jardines, patio de armas): distritos ordenados.
      const fr0 = lista.length > 1 ? i / (lista.length - 1) : 0.5;
      let vocS: Vocacion = voc;
      if (lista.length >= 10 && c.nm >= 12) {
        // el estilo del clan inclina el reparto: comercial (calle de mercado más larga), militar (cuarteles al fondo), agrícola (granjas desde la mitad)
        if (voc === "residencial" && ES === 4) vocS = fr0 < 0.38 ? "comercial" : voc;
        if (voc === "residencial" && ES === 5) vocS = fr0 > 0.7 ? "militar" : voc;
        if (voc === "residencial" && ES === 6) vocS = fr0 > 0.55 ? "residencial" : voc;
        if (vocS === voc) {
        if (voc === "residencial") vocS = fr0 < 0.18 ? "comercial" : fr0 > 0.82 ? "residencial" : voc;
        else if (voc === "noble") vocS = fr0 > 0.8 ? "noble" : fr0 < 0.12 ? "comercial" : voc;
        else if (voc === "comercial") vocS = fr0 > 0.75 ? "residencial" : voc;
        else if (voc === "militar") vocS = voc;
        else if (voc === "industrial") vocS = fr0 < 0.1 ? "comercial" : voc;
        }
      }
      if (voc === "noble" && lista.length >= 10 && c.nm >= 12 && fr0 > 0.8) rol = i % 3 === 0 ? "jardin" : i % 3 === 1 ? "casa" : "monumento";
      if (rol !== "casa") { /* rol cultural ya fijado */ }
      else if (vocS === "agricola") rol = i % 4 === 0 ? "granja" : i % 4 === 1 ? "granero" : i % 4 === 2 ? "establo" : i % 8 === 3 ? "molino" : "campo";
      else if (vocS === "militar") rol = i % 5 === 0 ? "cuartel" : i % 5 === 1 ? "patio" : i % 5 === 2 ? "cuartel" : i % 5 === 3 ? "entrenamiento" : "tienda";
      else if (vocS === "industrial") rol = i % 4 === 0 ? "forja" : i % 4 === 1 ? "taller" : i % 4 === 2 ? "deposito" : "taller";
      else if (vocS === "comercial") rol = s.ly === lista[0].ly || i < 10 ? (i % 5 === 2 ? "taberna" : i % 5 === 4 ? "puestos" : "tienda") : "casa";
      plan.push({ s, voc: vocS, edificado, clase: claseDe(s.u, w), rol });
    });
  }

  // ---- 7. Suelos: calles (según la era), plazas, huertos en solares sin edificar y campos ----
  const callesPorId = { troncal: [] as C[], lane: [] as C[], via: [] as C[] };
  for (let k = 0; k < N; k++) {
    if (via[k] === 1) callesPorId.troncal.push([T.x0 + (k % W), T.y0 + ((k / W) | 0)]);
    else if (via[k] === 2 || via[k] === 3) callesPorId.lane.push([T.x0 + (k % W), T.y0 + ((k / W) | 0)]);
  }
  stats.calles = callesPorId.troncal.length + callesPorId.lane.length;
  const idTroncal: Suelo["id"] = c.piedra ? "camino_ladrillo" : "camino_hay", idLane: Suelo["id"] = c.piedra ? "camino_adoquin" : "tierra";
  const nuevos: Suelo[] = [{ id: idTroncal, celdas: callesPorId.troncal }, { id: idLane, celdas: callesPorId.lane }];
  // 6.2: DOS suelos distintos. `campos` (cultivo) solo en parcelas agrícolas; `jardines` (césped cuidado con flores) en solares y patios
  // de barrios residenciales, comerciales, nobles, militares o industriales. Un patio trasero residencial nunca lleva cosecha.
  const jardines: C[] = [], campos: C[] = [];
  // Solares sin edificar: huerto (se reemplaza por la casa cuando el nivel la pide). En parcelas agrícolas los solares libres son campo.
  for (const q of plan) {
    if (q.edificado && q.rol !== "campo") continue;
    const sx = Math.round(q.s.x / CELDA - SOLAR / 2);
    for (let y = q.s.ly - 5; y <= q.s.ly - 1; y++) for (let x = sx; x < sx + SOLAR; x++) (q.voc === "agricola" ? campos : jardines).push([x, y]);
  }
  // Patios traseros: lo que queda detrás de cada casa construida (entre su tejado y la calle de atrás) es campo de la granja en parcelas
  // agrícolas y JARDÍN en todas las demás (flores, setos, árboles, un banco): nunca cultivo detrás de cada casa de la ciudad.
  for (const q of plan) {
    if (!q.edificado || q.rol !== "casa") continue;
    const modelo = CLASES[q.clase].ids[q.s.clave % CLASES[q.clase].ids.length], alto = META[modelo]?.h ?? 48;
    const tope = Math.floor((q.s.y - alto) / CELDA), sx = Math.round(q.s.x / CELDA - SOLAR / 2);
    for (let y = q.s.ly - 5; y < tope; y++) for (let x = sx; x < sx + SOLAR; x++) (q.voc === "agricola" ? campos : jardines).push([x, y]);
  }
  // Parcelas agrícolas: franjas de cultivo entre calles (las cinco filas al norte de cada calle, con un seto de una columna cada 12), no un tapiz continuo.
  const agr = new Set(T.ids.filter((id) => vocacionDe(id) === "agricola"));
  const yaCampo = new Set(campos.map(([x, y]) => `${x},${y}`));
  for (let k = 0; k < N; k++) {
    if (!ext[k] || via[k] || ocu[k] === 1 || dueno[k] < 0 || !agr.has(dueno[k]) || T.lote[k] !== dueno[k] || T.dIn[k] < 6) continue;
    const x = T.x0 + (k % W), y = T.y0 + ((k / W) | 0);
    const tr = trama(dueno[k]);
    if (!tr) continue;
    const fila = mod(y - tr.faseY, tr.pasoY);
    if (fila < 2 || mod(x, 12) === 11) continue;
    if (!yaCampo.has(`${x},${y}`)) campos.push([x, y]);
  }
  // Todo suelo vivo pertenece a una parcela comprada: ni campos ni jardines en celdas sin dueño (el relleno entre parcelas no es parcela).
  const propia = ([x, y]: C, agricola: boolean) => { if (!dentroRej(x, y)) return false; const l = T.lote[(y - T.y0) * W + (x - T.x0)]; return l >= 0 && (vocacionDe(l) === "agricola") === agricola; };
  for (let i = campos.length - 1; i >= 0; i--) if (!propia(campos[i], true)) campos.splice(i, 1);
  for (let i = jardines.length - 1; i >= 0; i--) if (!propia(jardines[i], false)) jardines.splice(i, 1);
  stats.huertos = 0; stats.jardines = jardines.length; stats.campos = campos.length;
  if (jardines.length) nuevos.push({ id: "jardin", celdas: jardines });
  if (campos.length) nuevos.push({ id: "cultivo", celdas: campos });
  for (const s of nuevos) c.suelos.push(s);

  // ---- 8. Piezas: cada una se valida contra las reglas funcionales antes de entrar ----
  const env = entorno({ suelos: c.suelos, foso: c.foso as [number, number][] });
  const otros: { fn: Funcion; huella: Huella; id: string }[] = [];
  for (const o of c.objs) { const fn = funcionDe(o); if (EDIFICIOS.includes(fn) || OBSTACULOS.includes(fn)) otros.push({ fn, huella: huellaPieza(o.id, o.x, o.y, o.e), id: o.id }); }
  const rechaza = (m: string) => { stats.rechazados[m] = (stats.rechazados[m] ?? 0) + 1; };
  const colocar = (o: Obj): boolean => {
    const r = validarObjeto(o, { suelos: c.suelos, foso: c.foso as [number, number][], T, yPorton: c.yPorton }, env, otros);
    if (r) { rechaza(r.regla); return false; }
    c.poner(o.id, o.x, o.y, o.d, { ...(o.e ? { e: o.e } : {}), ...(o.fn ? { fn: o.fn } : {}), ...(o.anim ? { anim: o.anim } : {}) });
    const fn = funcionDe(o);
    if (EDIFICIOS.includes(fn) || OBSTACULOS.includes(fn)) otros.push({ fn, huella: huellaPieza(o.id, o.x, o.y, o.e), id: o.id });
    return true;
  };
  const edif = (id: string, x: number, y: number, d: Distrito, fn?: Funcion, e?: number) => colocar({ id, x: Math.round(x), y: Math.round(y), d, e: e ?? META[id]?.e, ...(fn ? { fn } : {}) });
  const deco = (id: string, x: number, y: number, d: Distrito, e?: number) => { c.poner(id, Math.round(x), Math.round(y), d, e ? { e } : {}); };

  const ultimoModelo = new Map<number, string>();
  for (const q of plan) {
    if (!q.edificado) continue;
    const { s } = q, h = fr(s.clave, 5), cx = s.x + Math.round((h - 0.5) * 8);
    let ok = false;
    if (q.rol === "jardin" || q.rol === "monumento") {
      // distrito cultural: jardín con fuente, setos y flores, o plaza con monumento; sin edificios, pero con huella de colisión en la fuente
      ok = true;
      if (q.rol === "jardin") { deco("k:castle_fountain", s.x, s.y - 14, "plaza", 0.8); deco("p:jardinera_topiario", s.x - 40, s.y - 6, "plaza"); deco("p:jardinera_topiario", s.x + 40, s.y - 6, "plaza"); deco("d:sv:flowers_mixed", s.x - 30, s.y - 40, "plaza"); deco("d:sv:bush_flowers_pink", s.x + 30, s.y - 40, "plaza"); }
      else { deco("x:knight-statue:48", s.x, s.y - 8, "plaza"); deco("m:banco_1", s.x - 36, s.y + 6, "plaza", 1.1); deco("m:banco_1", s.x + 36, s.y + 6, "plaza", 1.1); deco("m:farola_hay", s.x + 40, s.y - 30, "plaza", 0.7); }
    } else if (q.voc === "agricola") {
      if (q.rol === "granja") { ok = edif("m:casa_hay_1", cx, s.y, "agricola", "granja"); if (ok) { deco("m:pozo_hay", s.x + 38, s.y + 20, "agricola", 0.7); deco("v:village-scarecrow", s.x - 34, s.y + 22, "agricola"); } }
      else if (q.rol === "granero") { ok = edif("m:casa_hay_2", cx, s.y, "agricola", "granero"); if (ok) deco(h < 0.5 ? "v:village-haystack" : "m:heno", s.x + 30, s.y + 22, "agricola"); }
      else if (q.rol === "establo") { ok = edif("v:village-stable", cx, s.y, "agricola"); if (ok) deco("p:barandal_caballos", s.x + 30, s.y + 20, "agricola"); }
      else if (q.rol === "molino") { ok = edif("v:village-windmill", cx, s.y, "agricola"); }
    } else if (q.voc === "militar") {
      if (q.rol === "cuartel") { ok = edif("m:casa_hay_2", cx, s.y, "militar", "cuartel"); if (ok && h < 0.6) deco("bandera", s.x + 34, s.y - 40, "militar"); }
      else if (q.rol === "entrenamiento") { ok = colocar({ id: "v:village-scarecrow", x: s.x - 20, y: s.y - 6, d: "militar", fn: "maniqui" }); if (ok) { colocar({ id: "v:village-scarecrow", x: s.x + 20, y: s.y - 6, d: "militar", fn: "maniqui" }); deco("p:barandal_caballos", s.x, s.y - 28, "militar"); } }
      else if (q.rol === "tienda") { ok = true; deco(c.nm >= 18 ? "k:tent_command" : "k:tent_soldier", s.x, s.y - 4, "militar", c.nm >= 18 ? 1.1 : 1); deco("m:fogata_anim", s.x + 34, s.y + 10, "militar", 1); }
      else { ok = true; deco("m:fogata_anim", s.x, s.y - 6, "militar", 1); deco("k:war_drum", s.x + 30, s.y - 2, "militar", 1.3); }
    } else if (q.voc === "industrial") {
      if (q.rol === "forja") { ok = edif("m:forja", cx, s.y, "taller", "forja", 0.4); if (ok) { deco("m:hogar", s.x + 34, s.y - 18, "taller"); deco("m:barril", s.x - 34, s.y + 14, "taller", 1); } }
      else if (q.rol === "taller") { ok = edif(h < 0.5 ? "m:casa_hay_1" : "v:village-blacksmith", cx, s.y, "taller", h < 0.5 ? "taller" : "forja"); if (ok) deco("d:sv:woodpile", s.x + 34, s.y - 4, "taller", 0.62); }
      else { ok = colocar({ id: "v:village-cart", x: s.x - 22, y: s.y - 14, d: "taller" }); if (ok) { colocar({ id: "m:caja_grande", x: s.x + 6, y: s.y - 10, d: "taller" }); colocar({ id: "m:barril", x: s.x + 30, y: s.y - 12, d: "taller" }); } }
    } else if (q.voc === "comercial" && q.rol !== "casa") {
      if (q.rol === "tienda") { ok = edif(h < 0.5 ? "m:casa_hay_3" : "m:casa_hay_4", cx, s.y, "mercado", "comercio"); }
      else if (q.rol === "taberna") { ok = edif(`m:taberna_${1 + (s.clave % 4)}`, cx, s.y, "mercado", "taberna", 0.34); if (ok) { deco("m:mesa", s.x + 30, s.y + 18, "mercado", 0.5); deco("m:barril", s.x - 38, s.y + 8, "mercado", 1); } }
      else { // puestos temporales: dos, con el paso libre en medio y nada delante de las puertas de las tiendas vecinas
        ok = colocar({ id: `m:puesto_${1 + (s.clave % 3)}`, x: s.x - 28, y: s.y - 2, d: "mercado", e: 0.33, fn: "puesto" });
        if (ok) colocar({ id: `m:puesto_${1 + ((s.clave >>> 3) % 3)}`, x: s.x + 28, y: s.y - 2, d: "mercado", e: 0.33, fn: "puesto" });
      }
    } else {
      // 6.1: dos solares seguidos de la misma calle nunca repiten modelo (la clase se respeta: solo cambia de modelo dentro de ella).
      const ids = CLASES[q.clase].ids, d: Distrito = "barrio", prev = ultimoModelo.get(s.ly);
      let modelo = ids[s.clave % ids.length];
      if (modelo === prev) modelo = ids[(s.clave + 1) % ids.length];
      ultimoModelo.set(s.ly, modelo);
      ok = edif(modelo, cx, s.y, d, "vivienda");
      if (ok) {
        // detrás de la casa, un arbusto o un huerto; delante, una farola cada tres solares y, en barrios nobles, un seto
        if (h < 0.55) deco(`m:arbusto_${1 + (s.clave % 7)}`, s.x + (h < 0.3 ? -26 : 26), s.y - 52, d, 0.9);
        if (s.clave % 3 === 0 && c.era >= 3) deco("m:farola_hay", s.x + 40, s.y + 12, "plaza", 0.7);
        if (q.voc === "noble") { deco(h < 0.5 ? "d:sv:flowers_mixed" : "d:sv:bush_flowers_pink", s.x + (h < 0.5 ? -28 : 28), s.y - 56, d); if (c.nm >= 15 && h > 0.5) deco("d:sv:fence_h", s.x - 24, s.y + 6, d); }
      }
    }
    if (ok) stats.edificados++;
  }

  // ---- 9. Plazas: en el nudo de cada parcela, con pozo y bancos (o fuente si el barrio es noble) ----
  for (const rt of rutas) {
    const fin = rt.puntos[rt.puntos.length - 1]; if (!fin) continue;
    const x = fin[0] + 24, y = fin[1] - 40;
    if (rt.voc === "noble" && c.nm >= 20) deco("k:castle_fountain", fin[0], fin[1] + 30, "plaza", 0.8);
    else { deco("m:pozo_hay", x, y, "plaza", 0.8); deco("m:banco_1", x - 36, y + 6, "plaza", 1.1); }
    deco("m:farola_hay", fin[0] - 20, fin[1] - 6, "plaza", 0.7);
  }

  // ---- 10. Reserva sin edificar: bosquecillo donde hay claros de verdad (bloques libres de 4 × 4 celdas), no hierba vacía ----
  // Solo se arbolan celdas que el planificador nunca usa (fuera de solares, calles y campos), así que subir de nivel no las pisa.
  const ESPECIES = ["a:tree_oak_large", "a:tree_pine_large", "a:tree_oak", "a:tree_pine", "a:tree_round_autumn", "a:tree_apple", "a:tree_oak_small", "a:tree_round_blossom"];
  const enCampo = new Uint8Array(N);
  for (const [x, y] of campos) if (dentroRej(x, y)) enCampo[I(x, y)] = 1;
  for (const [x, y] of jardines) if (dentroRej(x, y)) enCampo[I(x, y)] = 1;
  for (let y = T.y0 + 1; y < T.y0 + H - 4; y += 4) for (let x = T.x0 + 1; x < T.x0 + W - 4; x += 4) {
    let libre4 = true;
    for (let j = 0; j < 4 && libre4; j++) for (let i = 0; i < 4; i++) { const k = I(x + i, y + j); if (!ext[k] || ocu[k] || via[k] || enCampo[k]) { libre4 = false; break; } }
    if (!libre4 || fr(x, y, 91) > 0.88) continue;
    const px = x * CELDA + 8 + Math.round(fr(x, y, 92) * 32), py = y * CELDA + 24 + Math.round(fr(x, y, 93) * 32);
    c.poner(ESPECIES[mod(x * 7 + y * 3, ESPECIES.length)], px, py, "campo", {});
    if (fr(x, y, 94) < 0.5) c.poner(`m:arbusto_${1 + mod(x + y, 7)}`, px + (fr(x, y, 95) < 0.5 ? -26 : 26), py + 10, "campo", { e: 0.9 });
  }
  const campesinos: [number, number][][] = [];
  for (const bd of bandas) {
    if (vocacionDe(bd.lote) !== "agricola" || campesinos.length >= 6) continue;
    const a = bd.a + 2, b = Math.min(bd.b - 2, bd.a + 14), y = bd.r * CELDA + 8;
    if (b - a >= 6) campesinos.push([[a * CELDA + 8, y], [b * CELDA + 8, y], [b * CELDA + 8, y], [a * CELDA + 8, y]]);
  }
  return { rutas, stats, utiles, campesinos };
}
