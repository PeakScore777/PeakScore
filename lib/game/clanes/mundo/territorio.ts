import { SEA, campo, muestraNueva } from "./terreno";
import { fbm, hash2 } from "./ruido";
import { MUNDO } from "./zonas";

/**
 * Territorio de un clan: un círculo base que crece con el nivel de la fortaleza
 * más los lotes que compre alrededor. Todo sale de funciones puras (la base de datos
 * solo guarda qué lotes compró cada clan), así servidor y cliente ven lo mismo.
 */

export type Punto = [number, number];
/** `r` es el radio que contiene todo el polígono (para descartar rápido); `re` es el radio de un círculo de igual superficie (para choques). */
export type Circulo = { x: number; y: number; r: number; re?: number; poly?: Punto[]; lote?: number; limpio?: boolean };
export type TerritorioClan = Circulo & { clan: string; color: string };

/** Radio del territorio base en metros: 50 m al fundar, 112 m en el nivel 40 (las plazas están a ≥250 m: nunca chocan). */
export const radioBase = (nivel: number) => Math.round(48 + Math.max(1, Math.min(40, nivel)) * 1.6);

/** Tarifa base en PeakCoins/m². El bosque incorpora un coste extra por despeje y conservación. */
export const PRECIO_M2 = { llanura: 0.08, bosque: 0.12 } as const;
/** Ninguna parcela puede costar menos de 750 PeakCoins. */
export const PRECIO_PARCELA = 750;
/** Redondea a bloques de 50 PC para que el precio sea legible y crezca con la superficie real. */
export function precioTerreno(area: number, tipo: TipoLote): number {
  const superficie = Number.isFinite(area) ? Math.max(0, area) : 0;
  const tarifa = PRECIO_M2[tipo];
  const calculado = Math.ceil((superficie * tarifa) / 50) * 50;
  return Math.max(PRECIO_PARCELA, calculado);
}
export const NLOTES = 16;

export type TipoLote = keyof typeof PRECIO_M2;
export type Bloqueo = "agua" | "ocupado" | "fuera" | "hostil" | "cadena";
export type Lote = Circulo & { id: number; dir: number; anillo: number; tipo: TipoLote; area: number; precio: number; bloqueo: Bloqueo | null; poly: Punto[] };

const tmp = muestraNueva();

// ───────── Geometría orgánica ─────────

/** Recorta un polígono convexo con el semiplano a·x + b·y ≤ c (Sutherland–Hodgman). */
function recortar(poly: Punto[], a: number, b: number, c: number): Punto[] {
  const out: Punto[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c;
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/**
 * Convierte los lados rectos en bordes naturales. El desplazamiento solo depende de la posición
 * (y del lado en orden canónico), así que dos parcelas vecinas calculan EXACTAMENTE la misma frontera
 * y no quedan huecos ni solapes. En los vértices el desplazamiento vale cero.
 */
function naturalizar(poly: Punto[], seed: number, amp: number, paso: number): Punto[] {
  const out: Punto[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    let a = poly[i], b = poly[(i + 1) % n];
    const inv = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
    if (inv) [a, b] = [b, a];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const k = Math.max(1, Math.round(len / paso));
    const seg: Punto[] = [];
    for (let j = 0; j <= k; j++) {
      const t = j / k, x = a[0] + dx * t, y = a[1] + dy * t;
      const d = j === 0 || j === k ? 0 : (fbm(x / 38, y / 38, seed, 3) - 0.5) * 2 * amp * Math.min(1, Math.sin(Math.PI * t) * 2.2);
      seg.push([Math.round((x + nx * d) * 10) / 10, Math.round((y + ny * d) * 10) / 10]);
    }
    if (inv) seg.reverse();
    seg.pop();
    out.push(...seg);
  }
  return out;
}

export function areaPoly(p: Punto[]) {
  let s = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(s) / 2;
}
function centroide(p: Punto[]): Punto {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length], f = x0 * y1 - x1 * y0;
    a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
  }
  return a === 0 ? p[0] : [cx / (3 * a), cy / (3 * a)];
}

export function dentroPoly(p: Punto[], x: number, y: number) {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d;
  }
  return d;
}
function distBorde(p: Punto[], x: number, y: number) {
  let m = Infinity;
  for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length];
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return m;
}

function cerrar(poly: Punto[]): Circulo & { poly: Punto[] } {
  const [cx, cy] = centroide(poly);
  let r = 0;
  for (const [x, y] of poly) r = Math.max(r, Math.hypot(x - cx, y - cy));
  return { x: Math.round(cx), y: Math.round(cy), r: Math.ceil(r), re: Math.round(Math.sqrt(areaPoly(poly) / Math.PI)), poly };
}

/** Sitios (centro y "peso" = tamaño) de las 16 parcelas: distancias, ángulos y tamaños distintos para cada una. */
function sitio(id: number) {
  const anillo = Math.floor(id / 8), dir = id % 8;
  const h = (k: number) => hash2(id * 7 + k, 91, 4417);
  const ang = dir * (Math.PI / 4) + anillo * (Math.PI / 8) + (h(1) - 0.5) * 0.34;
  const dist = anillo === 0 ? 168 + h(2) * 40 : 262 + h(3) * 58;
  const rad = anillo === 0 ? 50 + h(4) * 38 : 62 + h(5) * 46;
  return { anillo, dir, ang, dist, w: rad * rad };
}

const CACHE = new Map<string, Punto[][]>();

/**
 * Reparto del suelo alrededor de una fortaleza: diagrama de potencia (celdas convexas de distinto
 * tamaño) con bordes naturalizados. Es una partición: las parcelas comparten fronteras y no se solapan.
 */
export function poligonosDe(plaza: { x: number; y: number }): Punto[][] {
  const key = `${plaza.x}:${plaza.y}`;
  const hit = CACHE.get(key);
  if (hit) return hit;
  const S = Array.from({ length: NLOTES }, (_, i) => { const s = sitio(i); return { ...s, x: plaza.x + Math.cos(s.ang) * s.dist, y: plaza.y + Math.sin(s.ang) * s.dist }; });
  const semilla = hash2(Math.round(plaza.x), Math.round(plaza.y), 55);
  // Frontera exterior irregular de la zona de lotes.
  const marco: Punto[] = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2, rr = 345 + (hash2(i, Math.round(plaza.x + plaza.y), 3) - 0.5) * 60;
    return [plaza.x + Math.cos(a) * rr, plaza.y + Math.sin(a) * rr];
  });
  const out = S.map((s, i) => {
    let p = marco;
    // Las parcelas entran dentro del núcleo base para que, al comprarlas, formen
    // una sola propiedad continua. La franja compartida ya pertenece al clan:
    // no añade terreno comprable, evita el anillo vacío y permite fusionar bordes.
    const interiorCompartido = 34;
    p = recortar(p, -Math.cos(s.ang), -Math.sin(s.ang), -(plaza.x * Math.cos(s.ang) + plaza.y * Math.sin(s.ang) + interiorCompartido));
    for (let j = 0; j < S.length; j++) {
      if (j === i || p.length < 3) continue;
      const o = S[j];
      // Semiplano de potencia: |p-s|² - ws ≤ |p-o|² - wo
      const a = 2 * (o.x - s.x), b = 2 * (o.y - s.y), c = o.x * o.x + o.y * o.y - s.x * s.x - s.y * s.y + s.w - o.w;
      p = recortar(p, a, b, c);
    }
    if (p.length >= 3) p = p.map(([x, y]) => [Math.round(x * 20) / 20, Math.round(y * 20) / 20] as Punto);
    return p.length < 3 ? p : naturalizar(p, 7 + (semilla * 1000) | 0, 9, 17);
  });
  CACHE.set(key, out);
  if (CACHE.size > 64) CACHE.delete(CACHE.keys().next().value as string);
  return out;
}

/** Territorio base: una mancha orgánica de radio `radioBase(nivel)` alrededor de la fortaleza. */
export function manchaBase(x: number, y: number, nivel: number): Punto[] {
  const R = radioBase(nivel), sd = hash2(Math.round(x), Math.round(y), 21) * 1000 | 0;
  return Array.from({ length: 44 }, (_, i) => {
    const a = (i / 44) * Math.PI * 2, rr = R * (0.9 + 0.2 * fbm(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, sd, 3));
    return [Math.round((x + Math.cos(a) * rr) * 10) / 10, Math.round((y + Math.sin(a) * rr) * 10) / 10] as Punto;
  });
}

/** Geometría fija del lote `id` (0–7 primer anillo, 8–15 segundo) alrededor de una fortaleza. */
export function geometriaLote(plaza: { x: number; y: number }, id: number): Circulo & { poly: Punto[]; dir: number; anillo: number } {
  const poly = poligonosDe(plaza)[id];
  return { ...cerrar(poly), dir: id % 8, anillo: Math.floor(id / 8) };
}

/** Tipo de suelo del lote según el terreno real (muestras dentro del polígono) y qué tan hostil es. */
function suelo(c: Circulo & { poly: Punto[] }) {
  let bosque = 0, agua = 0, hostil = 0, n = 0;
  const q = c.re ?? c.r;
  for (const [dx, dy] of [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55], [0.4, 0.4], [-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4]]) {
    const x = c.x + dx * q, y = c.y + dy * q;
    if (!dentroPoly(c.poly, x, y)) continue;
    const m = campo(x, y, tmp, 0);
    n++;
    bosque += m.bosque;
    if (m.E < SEA + 0.012) agua++;
    if (m.lava > 0.02 || m.nieve > 0.85) hostil++;
  }
  if (!n) return { bosque: 0, agua: 0, hostil: 0 };
  return { bosque: bosque / n, agua: agua / n, hostil: hostil / n };
}

const choca = (a: Circulo, b: Circulo, hueco = 0) => Math.hypot(a.x - b.x, a.y - b.y) < (a.re ?? a.r) + (b.re ?? b.r) + hueco;

/** Texto que se le muestra al jugador por cada motivo de bloqueo (nunca una parcela "apagada" sin explicación). */
export const MOTIVO_BLOQUEO: Record<Bloqueo, string> = {
  agua: "Terreno sobre agua: no se puede construir.",
  ocupado: "Terreno ocupado: otro clan ya tiene propiedades ahí.",
  fuera: "Queda fuera del mapa.",
  hostil: "Región inhabitable (lava o hielo).",
  cadena: "Debes comprar primero la parcela interior.",
};

const segCruza = (a: Punto, b: Punto, c: Punto, d: Punto) => {
  const o = (p: Punto, q: Punto, r: Punto) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(a, b, c), d2 = o(a, b, d), d3 = o(c, d, a), d4 = o(c, d, b);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
};

/**
 * Intersección real entre dos polígonos (no círculos equivalentes): cruce de lados o uno dentro del otro.
 * Dos parcelas que solo comparten una frontera exacta no cuentan como solape.
 */
export function polysSeCruzan(A: Punto[], B: Punto[]): boolean {
  let ax0 = Infinity, ay0 = Infinity, ax1 = -Infinity, ay1 = -Infinity, bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const [x, y] of A) { if (x < ax0) ax0 = x; if (x > ax1) ax1 = x; if (y < ay0) ay0 = y; if (y > ay1) ay1 = y; }
  for (const [x, y] of B) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
  if (ax1 <= bx0 || bx1 <= ax0 || ay1 <= by0 || by1 <= ay0) return false;
  for (let i = 0; i < A.length; i++) {
    const a = A[i], b = A[(i + 1) % A.length];
    if (Math.max(a[0], b[0]) <= bx0 || Math.min(a[0], b[0]) >= bx1 || Math.max(a[1], b[1]) <= by0 || Math.min(a[1], b[1]) >= by1) continue;
    for (let j = 0; j < B.length; j++) if (segCruza(a, b, B[j], B[(j + 1) % B.length])) return true;
  }
  return dentroPoly(B, A[0][0], A[0][1]) || dentroPoly(A, B[0][0], B[0][1]);
}

/**
 * Borde exterior de la unión geométrica de varios polígonos.
 * Divide las aristas en sus intersecciones y descarta cualquier tramo que quede
 * dentro de otra pieza. Así no se dibuja el círculo/base ni las líneas internas
 * cuando las parcelas compradas ya están conectadas al núcleo.
 */
export function bordesUnion(poligonos: Punto[][]): [number, number, number, number][] {
  const polys = poligonos.filter((p) => p.length >= 3);
  if (!polys.length) return [];
  const cajas = polys.map((p) => ({
    x0: Math.min(...p.map((q) => q[0])),
    y0: Math.min(...p.map((q) => q[1])),
    x1: Math.max(...p.map((q) => q[0])),
    y1: Math.max(...p.map((q) => q[1])),
  }));
  const dentroUnion = (x: number, y: number) => polys.some((p) => dentroPoly(p, x, y));
  const segmentos = new Map<string, [number, number, number, number]>();
  const clave = (a: Punto, b: Punto) => {
    const p = `${Math.round(a[0] * 20)},${Math.round(a[1] * 20)}`;
    const q = `${Math.round(b[0] * 20)},${Math.round(b[1] * 20)}`;
    return p < q ? `${p}|${q}` : `${q}|${p}`;
  };
  const cruz = (ax: number, ay: number, bx: number, by: number) => ax * by - ay * bx;

  for (let pi = 0; pi < polys.length; pi++) {
    const P = polys[pi];
    for (let ei = 0; ei < P.length; ei++) {
      const a = P[ei], b = P[(ei + 1) % P.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < 0.03) continue;
      const ex0 = Math.min(a[0], b[0]), ex1 = Math.max(a[0], b[0]);
      const ey0 = Math.min(a[1], b[1]), ey1 = Math.max(a[1], b[1]);
      const ts = [0, 1];

      for (let oi = 0; oi < polys.length; oi++) {
        if (oi === pi) continue;
        const box = cajas[oi];
        if (ex1 < box.x0 - 0.001 || ex0 > box.x1 + 0.001 || ey1 < box.y0 - 0.001 || ey0 > box.y1 + 0.001) continue;
        const Q = polys[oi];
        for (let qi = 0; qi < Q.length; qi++) {
          const c = Q[qi], d = Q[(qi + 1) % Q.length];
          const sx = d[0] - c[0], sy = d[1] - c[1];
          const qx = c[0] - a[0], qy = c[1] - a[1];
          const den = cruz(dx, dy, sx, sy);
          if (Math.abs(den) > 1e-9) {
            const t = cruz(qx, qy, sx, sy) / den;
            const u = cruz(qx, qy, dx, dy) / den;
            if (t > 1e-7 && t < 1 - 1e-7 && u >= -1e-7 && u <= 1 + 1e-7) ts.push(t);
          } else if (Math.abs(cruz(qx, qy, dx, dy)) < 1e-7) {
            const dd = dx * dx + dy * dy;
            const t0 = (qx * dx + qy * dy) / dd;
            const t1 = ((d[0] - a[0]) * dx + (d[1] - a[1]) * dy) / dd;
            if (t0 > 1e-7 && t0 < 1 - 1e-7) ts.push(t0);
            if (t1 > 1e-7 && t1 < 1 - 1e-7) ts.push(t1);
          }
        }
      }

      ts.sort((x, y) => x - y);
      const unicos = ts.filter((t, i) => i === 0 || t - ts[i - 1] > 1e-7);
      for (let i = 0; i < unicos.length - 1; i++) {
        const t0 = unicos[i], t1 = unicos[i + 1];
        if (t1 - t0 < 1e-7) continue;
        const p0: Punto = [a[0] + dx * t0, a[1] + dy * t0];
        const p1: Punto = [a[0] + dx * t1, a[1] + dy * t1];
        const mx = (p0[0] + p1[0]) * 0.5, my = (p0[1] + p1[1]) * 0.5;
        const nx = -dy / len, ny = dx / len;
        const probe = Math.min(0.8, Math.max(0.18, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * 0.04));
        const izquierda = dentroUnion(mx + nx * probe, my + ny * probe);
        const derecha = dentroUnion(mx - nx * probe, my - ny * probe);
        if (izquierda === derecha) continue;
        const k = clave(p0, p1);
        if (!segmentos.has(k)) segmentos.set(k, [p0[0], p0[1], p1[0], p1[1]]);
      }
    }
  }
  return [...segmentos.values()];
}

/** Comprueba si la huella visible de un sprite toca un territorio que debe estar despejado. */
export function rectanguloTocaTerritorio(territorios: Circulo[], x0: number, y0: number, x1: number, y1: number): boolean {
  const esquinas: Punto[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const segmentoEnRectangulo = (a: Punto, b: Punto) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    let lo = 0, hi = 1;
    const clip = (p: number, q: number) => {
      if (Math.abs(p) < 1e-12) return q >= 0;
      const t = q / p;
      if (p < 0) { if (t > hi) return false; if (t > lo) lo = t; }
      else { if (t < lo) return false; if (t < hi) hi = t; }
      return true;
    };
    return clip(-dx, a[0] - x0) && clip(dx, x1 - a[0]) &&
      clip(-dy, a[1] - y0) && clip(dy, y1 - a[1]) && lo <= hi;
  };

  for (const c of territorios) {
    if (c.x + c.r < x0 || c.x - c.r > x1 || c.y + c.r < y0 || c.y - c.r > y1) continue;
    if (!c.poly) {
      const nx = Math.max(x0, Math.min(c.x, x1)), ny = Math.max(y0, Math.min(c.y, y1));
      if (Math.hypot(c.x - nx, c.y - ny) <= c.r) return true;
      continue;
    }
    if (esquinas.some(([x, y]) => dentroPoly(c.poly!, x, y))) return true;
    if (c.poly.some(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1)) return true;
    for (let i = 0; i < c.poly.length; i++) {
      if (segmentoEnRectangulo(c.poly[i], c.poly[(i + 1) % c.poly.length])) return true;
    }
  }
  return false;
}

/** Una marca circular de futura fundación deja de mostrarse si su área ya pertenece a cualquier clan. */
export function plazaFundacionOcupada(territorios: Circulo[], x: number, y: number, radio: number): boolean {
  return rectanguloTocaTerritorio(territorios, x - radio, y - radio * 0.74, x + radio, y + radio * 0.74);
}

/** ¿El polígono toca alguno de estos territorios? (con los polígonos reales cuando existen). */
export const tocaTerritorio = (poly: Punto[], c: Circulo & { re?: number }, hueco = 0): boolean => {
  if (c.poly) {
    // Descarte rápido por radios envolventes.
    let cx = 0, cy = 0, rr = 0;
    for (const [x, y] of poly) { cx += x; cy += y; }
    cx /= poly.length; cy /= poly.length;
    for (const [x, y] of poly) rr = Math.max(rr, Math.hypot(x - cx, y - cy));
    if (Math.hypot(cx - c.x, cy - c.y) > rr + c.r + hueco) return false;
    return polysSeCruzan(poly, c.poly);
  }
  const q = (c.re ?? c.r) + hueco;
  return dentroPoly(poly, c.x, c.y) || distBorde(poly, c.x, c.y) < q;
};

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
    const area = Math.round(areaPoly(g.poly));
    // El servidor recalcula este mismo precio antes de descontar monedas: superficie × tarifa, mínimo 750 PC.
    const base = precioTerreno(area, tipo);
    let bloqueo: Bloqueo | null = null;
    if (g.x < 200 || g.y < 200 || g.x > MUNDO - 200 || g.y > MUNDO - 200) bloqueo = "fuera";
    else if (s.agua > 0.4) bloqueo = "agua";
    else if (s.hostil > 0.4) bloqueo = "hostil";
    else if (ajenos.some((o) => tocaTerritorio(g.poly, o))) bloqueo = "ocupado";
    // El segundo anillo exige tener el lote de adentro, en la misma dirección.
    else if (g.anillo === 1 && !mios.has(g.dir)) bloqueo = "cadena";
    out.push({ id, ...g, tipo, area, precio: base, bloqueo: mios.has(id) ? null : bloqueo });
  }
  return out;
}

/** Territorios de todos los clanes conocidos: mancha base + lotes comprados. */
export function territoriosDe(
  clanes: { id: string; color: string; px: number; py: number; nivel: number }[],
  lotes: Map<string, number[]> | Record<string, number[]>,
  bosquesDespejados: Iterable<string> = [],
): TerritorioClan[] {
  const get = (id: string) => (lotes instanceof Map ? lotes.get(id) : lotes[id]) ?? [];
  const despejados = new Set(bosquesDespejados);
  const out: TerritorioClan[] = [];
  for (const c of clanes) {
    out.push({ clan: c.id, color: c.color, x: c.px, y: c.py, r: Math.ceil(radioBase(c.nivel) * 1.12), re: radioBase(c.nivel), poly: manchaBase(c.px, c.py, c.nivel), limpio: despejados.has(c.id) });
    for (const id of get(c.id)) {
      if (id < 0 || id >= NLOTES) continue;
      const g = geometriaLote({ x: c.px, y: c.py }, id);
      out.push({ clan: c.id, color: c.color, x: g.x, y: g.y, r: g.r, re: g.re, poly: g.poly, lote: id });
    }
  }
  return out;
}

/** ¿El punto cae dentro de algún territorio (con un margen en metros)? */
export const dentroDe = (t: Circulo[], x: number, y: number, margen = 0) => t.some((c) => {
  if ((x - c.x) ** 2 + (y - c.y) ** 2 >= (c.r + margen) ** 2) return false;
  if (!c.poly) return true;
  return dentroPoly(c.poly, x, y) || (margen > 0 && distBorde(c.poly, x, y) < margen);
});
