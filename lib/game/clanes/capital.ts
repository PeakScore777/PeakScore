/**
 * La capital del clan: distribución urbana por distritos y habitantes con rutinas.
 *
 * Puro y sin DOM. A partir de los niveles reales de las 12 estructuras (0–40) y del número de parcelas compradas, devuelve
 * qué se dibuja, dónde, con qué variante y quién camina por las calles. El renderizador (components/game/clanes/reino-escena.ts)
 * solo pinta lo que sale de aquí, y las pruebas comprueban la composición sin abrir un navegador.
 *
 * Rejilla: celdas de 16 px (la escala nativa de CastleKingdom y del pack medieval), 60 × 40 celdas = 960 × 640 px.
 * Cada estructura sigue siendo independiente: su distrito depende de su propio nivel. El nivel global (suma de las 12) solo
 * decide la densidad de viviendas, el material de las calles y la población.
 */
import { recinto } from "@/lib/game/clanes/constructor/autotile";
import { fosoProgreso, muroAntorchas, muroEstilo, muroProgreso, nv, portonEstilo, torreEstilo, vigiaEstilo, NIVEL_MAX } from "@/lib/game/clanes/reino";

export const CELDA = 16;
export const COLS = 60, FILAS = 40;
export const CW = COLS * CELDA, CH = FILAS * CELDA;
export const BARRIOS_MAX = 6;
/** Espacio del reino: sin terreno comprado caben 16 mejoras visibles por edificio; cada parcela suma 4 (con 6 parcelas caben las 40). */
export const DETALLES_BASE = 16, DETALLES_POR_LOTE = 4;
export const limiteDetalles = (lotes: number) => Math.min(40, DETALLES_BASE + DETALLES_POR_LOTE * Math.max(0, Math.min(BARRIOS_MAX, Math.floor(lotes) || 0)));

type C = readonly [number, number];
export type Distrito = "defensa" | "castillo" | "residencial" | "cultural" | "plaza" | "mercado" | "militar" | "arrabal" | "campo";
/** Sprite: "v:" aldea medieval, "b:" edificios StarterVillage, "d:" StarterVillage/Serene deco, "p:" catálogo y "k:" CastleKingdom. */
export type Obj = {
  id: string; x: number; y: number; d: Distrito; e?: number;
  anim?: "fuente" | "antorcha" | "bandera" | "puente" | "fuego"; espejo?: boolean;
  /** Marca de auditoría: cada nivel de cada edificio añade exactamente una mejora visible. */
  mejora?: { estructura: string; nivel: number };
};
export type Suelo = { id: "tierra" | "cultivo" | "camino_adoquin" | "camino_losas" | "camino_ladrillo"; celdas: C[] };
export type Muro = { id: "muro_empalizada" | "muro_piedra_clara" | "muro_piedra_oscura"; celdas: C[]; d: Distrito };
/** Muralla de piedra de verdad: caras con almenas (norte y sur, 48 px de alto), lienzos gruesos a los lados y contrafuertes. */
export type Lienzo = { oscuro: boolean; caras: { x: number; y: number; baja?: boolean }[]; masa: C[]; contrafuertes: { x: number; y: number }[]; antorchas: { x: number; y: number; baja?: boolean }[]; d: Distrito };
export type Parada = { i: number; ms: number; texto: string; accion?: string };
export type Npc = { id: string; rol: string; nombre: string; oficio: string; d: Distrito; ruta: [number, number][]; paradas: Parada[]; vel: number; desfase: number; caminando: string; sprite?: "corte" | "vecino" };
export type Animal = { id: string; especie: string; x: number; y: number; dir: "down" | "up" | "left" | "right"; desfase: number };
export type Capital = {
  clave: string;
  era: number;
  nombreEra: string;
  suma: number;
  suelos: Suelo[];
  muros: Muro[];
  lienzos: Lienzo[];
  foso: C[];
  objs: Obj[];
  npcs: Npc[];
  fauna: Animal[];
  viviendas: number;
  barrios: number;
  /** Mejoras que ya no caben en el terreno actual (se muestran cuando el clan compra más parcelas). */
  ocultas: number;
  /** Cuántas mejoras visibles caben por edificio con el terreno actual. */
  limite: number;
  /** Algún edificio está a 3 niveles o menos de llenar el espacio. */
  casiLleno: boolean;
};

export const ERAS = [
  "Campamento", "Asentamiento", "Aldea organizada", "Poblado fortificado", "Villa medieval", "Ciudad amurallada",
  "Ciudadela", "Capital regional", "Reino imperial", "Capital imperial",
];
/** Era a partir del nivel medio de las 12 estructuras (los tramos del diseño: 1–5, 6–10, … 36–39, 40). */
export function eraDe(suma: number) {
  const media = suma / 12;
  if (suma <= 0) return 0;
  if (media >= NIVEL_MAX) return 9;
  return Math.min(8, 1 + Math.floor((media - 0.0001) / 5));
}

const px = (c: number) => c * CELDA;
const centro = (c: number) => c * CELDA + CELDA / 2;
function rect(x0: number, y0: number, x1: number, y1: number): C[] {
  const out: C[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y]);
  return out;
}

// ---------- Trazado fijo de la ciudad ----------
/** Hueco del portón, en celdas. */
export const HUECO = { x0: 28, x1: 31 };
const CX = 480; // eje de la avenida

type Cara = { x: number; y: number; baja?: boolean };
// ---------- Muralla circular (óvalo en el lienzo de 60 × 40 celdas que crece hacia las parcelas compradas) ----------
/** Centro de la ciudad, en celdas, y radios base de la muralla exterior (A1, B1) y de la segunda muralla (A2, B2). */
const ECX = 30, ECY = 20;
const A1 = 23.6, B1 = 14.8, A2 = A1 + 2.8, B2 = B1 + 2.4;
const enHueco = (x: number, y: number) => y > ECY && x >= HUECO.x0 && x <= HUECO.x1;
/** Ángulo (grados, 0 = este, 90 = sur) del lote `id` alrededor de la fortaleza: coincide con el reparto del mapa (id % 8 · 45° + anillo · 22,5°). */
export const anguloLote = (id: number) => (id % 8) * 45 + Math.floor(id / 8) * 22.5;
/** Orden en que se reparten los lotes cuando solo se sabe cuántos hay: norte, sur, este, oeste y luego las diagonales. */
const ORDEN_CANON = [6, 2, 0, 4, 7, 3, 1, 5];
/** Lotes comprados: una lista de ids (0–15) o solo la cantidad (se reparte en el orden canónico). */
export function idsDe(lotes: number | number[] | undefined): number[] {
  if (Array.isArray(lotes)) return [...new Set(lotes.filter((i) => Number.isInteger(i) && i >= 0 && i < 16))].sort((p, q) => p - q);
  return ORDEN_CANON.slice(0, Math.max(0, Math.min(BARRIOS_MAX, Math.floor(lotes ?? 0) || 0)));
}
const difAng = (p: number, q: number) => { const d = Math.abs(((p - q) % 360 + 540) % 360 - 180); return d; };
const EMPUJE = 0.075, TOPE = 1.13;

type Geometria = {
  /** Factor de crecimiento de la frontera en un ángulo (1 = sin parcelas). */
  m: (ang: number) => number;
  dentro: (x: number, y: number, a: number, b: number) => boolean;
  ANILLO: C[]; ANILLO_PIEDRA: C[]; ANILLO2: C[]; ANILLO_FOSO: C[];
  yPorton: number;
  torres: { x: number; y: number; papel: "esquina" | "lado" | "porton" | "norte" }[];
};
/** Factor de crecimiento de la frontera en un ángulo (grados) para unas parcelas dadas. */
export const crecimientoEn = (ang: number, lotes: number | number[]) => geometria(idsDe(lotes)).m(ang);
const GEO = new Map<string, Geometria>();
function geometria(ids: number[]): Geometria {
  const clave = ids.join(",");
  const hit = GEO.get(clave);
  if (hit) return hit;
  const m = (ang: number) => {
    let f = 1;
    for (const id of ids) { const d = difAng(ang, anguloLote(id)); if (d < 55) f += (id >= 8 ? EMPUJE * 0.8 : EMPUJE) * Math.cos((Math.PI * d) / 110) ** 2; }
    return Math.min(TOPE, f);
  };
  const dentro = (x: number, y: number, a: number, b: number) => {
    const u = (x + 0.5 - ECX) / a, v = (y + 0.5 - ECY) / b;
    const r2 = u * u + v * v;
    if (r2 > TOPE * TOPE) return false;
    const f = m((Math.atan2(v, u) * 180) / Math.PI + 360);
    return r2 <= f * f;
  };
  /** Celdas del anillo entre dos óvalos, ordenadas desde el portón en sentido horario para que la muralla "crezca" desde la entrada. */
  const anillo = (aExt: number, bExt: number, grosor: number): C[] => {
    const out: { c: C; k: number }[] = [];
    for (let y = 0; y < FILAS; y++) for (let x = 0; x < COLS; x++) {
      if (!dentro(x, y, aExt, bExt) || dentro(x, y, aExt - grosor, bExt - grosor) || enHueco(x, y)) continue;
      const ang = (Math.atan2((y + 0.5 - ECY) / bExt, (x + 0.5 - ECX) / aExt) * 180) / Math.PI;
      out.push({ c: [x, y], k: (ang - 90 + 360) % 360 });
    }
    return out.sort((p, q) => p.k - q.k).map((q) => q.c);
  };
  const ANILLO_PIEDRA = anillo(A1, B1, 2.8);
  const torres = TORRES_ANG.map(({ ang, papel }) => {
    const r = (ang * Math.PI) / 180, f = m(ang);
    return { x: Math.round(ECX + (A1 - 1) * f * Math.cos(r) - 0.5), y: Math.round(ECY + (B1 - 1) * f * Math.sin(r) - 0.5), papel };
  });
  const g: Geometria = {
    m, dentro, ANILLO: anillo(A1, B1, 1), ANILLO_PIEDRA, ANILLO2: anillo(A2, B2, 1.7), ANILLO_FOSO: anillo(A1 + 1, B1 + 1, 1),
    yPorton: (Math.max(...ANILLO_PIEDRA.map(([, y]) => y)) + 1) * CELDA, torres,
  };
  GEO.set(clave, g);
  if (GEO.size > 40) GEO.delete(GEO.keys().next().value as string);
  return g;
}
/** Cara de la muralla: se levanta donde la celda de abajo no es muralla. */
function lienzoElipse(celdas: C[], progreso: number, oscuro: boolean, d: Distrito): Lienzo {
  const k = Math.ceil(celdas.length * Math.max(0, Math.min(1, progreso)));
  const usadas = celdas.slice(0, k);
  const set = new Set(usadas.map(([x, y]) => `${x},${y}`));
  const caras: Cara[] = [];
  // Solo los tramos casi horizontales (4 celdas seguidas o más) llevan cara con almenas; en las curvas el muro se ve desde arriba
  // como una banda continua de piedra, sin escalones.
  const filas = new Map<number, number[]>();
  for (const [x, y] of usadas) if (!set.has(`${x},${y + 1}`)) filas.set(y, [...(filas.get(y) ?? []), x]);
  for (const [y, xs] of filas) {
    xs.sort((a, b) => a - b);
    let ini = 0;
    for (let i = 1; i <= xs.length; i++) {
      if (i < xs.length && xs[i] === xs[i - 1] + 1) continue;
      if (i - ini >= 4) for (let j = ini; j < i; j++) caras.push({ x: xs[j] * CELDA, y: (y + 1) * CELDA, baja: y >= ECY });
      ini = i;
    }
  }
  const contrafuertes = caras.filter((c) => (c.x / CELDA) % 6 === 0).map((c) => ({ x: c.x + 4, y: c.y }));
  const antorchas = caras.filter((c) => (c.x / CELDA) % 12 === 3).map((c) => ({ x: c.x, y: c.y, baja: c.baja }));
  return { oscuro, caras, masa: usadas, contrafuertes, antorchas, d };
}

/**
 * Torres de la muralla circular, en el orden en que se desbloquean: esquinas diagonales (sur y luego norte), lados este y oeste,
 * flancos del portón y, al final, las dos del norte. Cada una se apoya en el anillo según su ángulo (0° = este, 90° = sur).
 */
const TORRES_ANG: { ang: number; papel: "esquina" | "lado" | "porton" | "norte" }[] = [
  { ang: 135, papel: "esquina" }, { ang: 45, papel: "esquina" }, { ang: 225, papel: "esquina" }, { ang: 315, papel: "esquina" },
  { ang: 180, papel: "lado" }, { ang: 0, papel: "lado" },
  { ang: 79, papel: "porton" }, { ang: 101, papel: "porton" },
  { ang: 257, papel: "norte" }, { ang: 283, papel: "norte" },
];
/** Torres de un reino sin parcelas (la posición real depende de las parcelas compradas: ver `capitalDe(...).torres`). */
export const TORRES = geometria([]).torres;
/** Pie de la torre en píxeles: sobre el anillo de piedra, en el centro de su celda. */
export const torrePos = (t: { x: number; y: number }): [number, number] => [centro(t.x), px(t.y) + 14];
/** Cuántas torres hay: 1, 2, 4, 6, 8 y 10. */
export const torresCapital = (l: number) => { const n = nv(l); return n <= 0 ? 0 : n >= 28 ? 10 : n >= 20 ? 8 : n >= 12 ? 6 : n >= 8 ? 4 : n >= 4 ? 2 : 1; };
/** Cada torre tiene su forma: las esquinas son altas, los lados cuadrados, los flancos del portón más bajos. */
export function torreDe(l: number, i: number): string {
  const n = nv(l);
  const base = torreEstilo(n);
  if (base === "madera") return "madera";
  const t = TORRES[i];
  // Selector determinista: la forma depende del puesto (esquina, lado, portón, norte), de su índice y del nivel, nunca del azar.
  const tejado = n >= 24 || (t.papel === "porton" && n >= 14) || (t.papel === "norte" && n >= 18);
  const forma = t.papel === "lado" || t.papel === "porton" ? "square" : t.papel === "norte" ? (i % 2 ? "square" : "round") : n >= 34 && i % 2 === 0 ? "square" : "round";
  const alto = t.papel === "porton" ? (n >= 20 ? "media" : "baja") : t.papel === "norte" ? "media" : t.papel === "lado" ? (n >= 22 ? "alta" : "media") : n >= 14 ? "alta" : "media";
  return `torre_${forma}_${alto}${tejado ? "_tejado" : ""}`;
}

// Casillas de vivienda (centro x, base y) en orden de llenado. Las primeras quedan junto a la plaza.
const CASAS: [number, number, Distrito][] = [
  // Las primeras viviendas se reparten a ambos lados de la plaza.
  [192, 232, "residencial"], [768, 232, "residencial"], [192, 440, "residencial"], [768, 440, "residencial"],
  [272, 178, "residencial"], [688, 178, "residencial"],
  // Manzanas norte, laterales y zonas de expansión.
  [192, 292, "residencial"], [768, 292, "residencial"], [272, 242, "residencial"], [688, 242, "residencial"],
  [192, 500, "residencial"], [768, 500, "residencial"], [272, 500, "residencial"], [688, 500, "residencial"],
  [272, 380, "cultural"], [688, 380, "cultural"], [208, 374, "residencial"], [752, 374, "residencial"],
  [320, 214, "residencial"], [640, 214, "residencial"], [320, 520, "mercado"], [640, 520, "militar"],
  [208, 474, "mercado"], [752, 474, "militar"], [352, 260, "residencial"], [608, 260, "residencial"],
  [352, 440, "mercado"],
];
// Segundo anillo de casas apretadas (solo reinos avanzados): rellena los huecos verdes entre manzanas y calles para que
// la ciudad se vea densa, como un burgo medieval real, sin tocar las primeras viviendas ni el orden de llenado.
const CASAS_DENSAS: [number, number, Distrito][] = [
  [232, 322, "residencial"], [728, 322, "residencial"], [152, 206, "residencial"], [808, 206, "residencial"],
  [152, 340, "residencial"], [808, 340, "residencial"], [152, 400, "residencial"], [808, 400, "residencial"],
  [152, 470, "residencial"], [808, 470, "residencial"], [232, 440, "residencial"], [728, 440, "residencial"],
  [312, 330, "residencial"], [648, 330, "residencial"], [232, 530, "residencial"], [728, 530, "residencial"],
  [352, 190, "residencial"], [608, 190, "residencial"], [312, 410, "residencial"], [648, 410, "residencial"],
];

// ---------- Huellas para mejoras nivel a nivel ----------
function grid40(x: number, y: number, cols: number, dx: number, dy: number): C[] {
  return Array.from({ length: 40 }, (_, i) => [x + (i % cols) * dx, y + Math.floor(i / cols) * dy] as C);
}
function ring40(cx: number, cy: number, rx: number, ry: number): C[] {
  const out: C[] = [];
  // Cada tramo omite su esquina final: 4 lados × 10 posiciones = 40 posiciones únicas.
  for (let i = 0; i < 10; i++) {
    const fx = i / 10, fy = i / 10;
    out.push(
      [Math.round(cx - rx + 2 * rx * fx), cy - ry],
      [cx + rx, Math.round(cy - ry + 2 * ry * fy)],
      [Math.round(cx + rx - 2 * rx * fx), cy + ry],
      [cx - rx, Math.round(cy + ry - 2 * ry * fy)],
    );
  }
  return out;
}
const SLOTS_MEJORA: Record<string, C[]> = {
  porton: grid40(410, 468, 8, 22, 20),
  vigia: grid40(696, 102, 8, 20, 20),
  salon: ring40(480, 250, 112, 86),
  jardines: ring40(480, 390, 82, 52),
  estandartes: grid40(438, 285, 4, 28, 25),
  biblioteca: grid40(650, 256, 8, 20, 18),
  cuartel: grid40(648, 398, 8, 20, 18),
  herreria: grid40(620, 490, 5, 20, 16),
  establos: grid40(746, 490, 5, 20, 16),
  almacen: grid40(180, 408, 8, 20, 18),
};

/** Añade una pieza física por cada nivel comprado, sin saltos entre hitos. */
const CACHE = new Map<string, Capital>();

export function claveCapital(niveles: Record<string, number>, lotes: number | number[]) {
  const k = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"].map((q) => nv(niveles[q])).join(".");
  return `${k}|${idsDe(lotes).join(",")}`;
}

/** Calcula (y guarda) la capital para estos niveles. Mismos niveles → mismo objeto: nada se recalcula por cuadro. */
export function capitalDe(niveles: Record<string, number>, lotes: number | number[] = 0): Capital {
  const clave = claveCapital(niveles, lotes);
  const hecha = CACHE.get(clave);
  if (hecha) return hecha;
  const c = construir(niveles, idsDe(lotes), clave);
  if (CACHE.size > 40) CACHE.delete(CACHE.keys().next().value as string);
  CACHE.set(clave, c);
  return c;
}

function construir(niveles: Record<string, number>, ids: number[], clave: string): Capital {
  const n = (k: string) => nv(niveles[k]);
  const suma = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"].reduce((a, k) => a + n(k), 0);
  const era = eraDe(suma);
  const p = suma / (12 * NIVEL_MAX);
  const barrios = Math.min(BARRIOS_MAX, ids.length);
  const G = geometria(ids);
  const { ANILLO, ANILLO_PIEDRA, ANILLO2, ANILLO_FOSO } = G;
  const YPORTON = G.yPorton;
  /** Puntos del anillo de la muralla según su ángulo, ya con el crecimiento por parcelas (px). */
  const enAro = (ang: number): [number, number] => {
    const r = (ang * Math.PI) / 180, f = G.m(ang);
    return [Math.round(480 + (A1 - 1) * 16 * f * Math.cos(r)), Math.round(320 + (B1 - 1) * 16 * f * Math.sin(r))];
  };
  const slotsMuralla: C[] = Array.from({ length: 40 }, (_, i) => { const c = ANILLO[Math.floor((i * ANILLO.length) / 40)]; return [centro(c[0]), px(c[1]) + 10] as C; });
  const slotsTorre: C[] = Array.from({ length: 40 }, (_, i) => {
    const t = G.torres[Math.floor(i / 4)];
    const offsets: C[] = [[-13, -25], [13, -25], [-13, 0], [13, 0]];
    const [tx, ty] = torrePos(t);
    return [tx + offsets[i % 4][0], ty + offsets[i % 4][1]] as C;
  });
  const objs: Obj[] = [];
  const suelos: Suelo[] = [];
  const muros: Muro[] = [];
  const lienzos: Lienzo[] = [];
  const npcs: Npc[] = [];
  const fauna: Animal[] = [];
  let ocultas = 0, casiLleno = false;
  // La cara sur de la muralla interior ocupa 512–544: nada de los distritos interiores puede quedar pisándola.
  const o = (id: string, x: number, y: number, d: Distrito, extra: Partial<Obj> = {}) => {
    let yy = !extra.mejora && d !== "defensa" && x > 150 && x < 810 && (x < 410 || x > 550) && y > 508 && y < 600 ? 508 : y;
    let xx = x;
    // Dentro de la ciudad nada se apoya sobre la muralla circular: lo que cae fuera del anillo interior se acerca al centro.
    if (d !== "defensa" && d !== "arrabal" && d !== "campo") {
      const ia = (A1 - 2.4) * CELDA, ib = (B1 - 2.4) * CELDA;
      const dx = xx - ECX * CELDA, dy = yy - 10 - ECY * CELDA;
      // Siempre contra el óvalo base: comprar terreno nunca mueve lo ya construido.
      const u = (dx / ia) ** 2 + (dy / ib) ** 2;
      if (u > 0.88) { const f = Math.sqrt(0.88 / u); xx = Math.round(ECX * CELDA + (xx - ECX * CELDA) * f); yy = Math.round(ECY * CELDA + (yy - 10 - ECY * CELDA) * f + 10); }
    }
    // Dos niveles de una misma estructura nunca comparten sitio: si el ajuste los junta, el segundo se corre un poco.
    if (extra.mejora) while (objs.some((q) => q.mejora?.estructura === extra.mejora!.estructura && q.x === xx && q.y === yy)) { xx -= 5; yy -= 3; }
    objs.push({ id, x: xx, y: yy, d, ...extra });
  };
  const animal = (especie: string, x: number, y: number, dir: Animal["dir"], desfase: number) =>
    fauna.push({ id: especie + "-" + fauna.length, especie, x, y, dir, desfase });
  const detallePorNivel = (estructura: string, nivel: number, distrito: Distrito, sprites: string[], escala = 0.58) => {
    const slots = estructura === "murallas" ? slotsMuralla : estructura === "torres" ? slotsTorre : SLOTS_MEJORA[estructura];
    const hay = Math.min(40, nv(nivel)), caben = limiteDetalles(barrios);
    if (hay > caben) ocultas += hay - caben;
    if (caben < 40 && hay >= caben - 3) casiLleno = true;
    for (let i = 0; i < Math.min(hay, caben); i++) {
      const [x, y] = slots[i];
      const id = sprites[i % sprites.length];
      const e = id.includes("flag_banner") ? 0.30 : id.includes("lamp_post") ? 0.34
        : id.includes("fireplace") || id.includes("cart") || id.includes("bookshelf") || id.includes("table_round") ? 0.38
        : id.startsWith("k:") ? 0.78 : escala;
      o(id, x, y, distrito, { e, mejora: { estructura, nivel: i + 1 } });
    }
  };

  // ---------------- Calles ----------------
  const piedra = era >= 3;
  const calle = (celdas: C[]) => suelos.push({ id: piedra ? "camino_adoquin" : "tierra", celdas });
  const nobles = n("salon") >= 25;
  // Avenida principal: del portón al castillo, siempre (es el eje de la ciudad).
  suelos.push({ id: nobles ? "camino_losas" : piedra ? "camino_adoquin" : "tierra", celdas: rect(29, 16, 30, Math.floor(YPORTON / CELDA) - 1) });
  // Plaza central
  const hayPlaza = suma >= 6 || n("jardines") >= 1;
  if (hayPlaza) suelos.push({ id: nobles ? "camino_losas" : piedra ? "camino_adoquin" : "tierra", celdas: rect(25, 19, 34, 25) });
  // Calle transversal y calles de barrio, cuando el pueblo ya pasa de campamento
  if (suma >= 10) calle(rect(10, 21, 49, 22));
  if (suma >= 24) { calle(rect(19, 7, 20, 20)); calle(rect(39, 7, 40, 20)); }
  if (suma >= 40) { calle(rect(19, 23, 20, 32)); calle(rect(39, 23, 40, 32)); calle(rect(10, 31, 49, 32)); }
  if (n("salon") >= 17) calle(rect(21, 15, 38, 16));

  // ---------------- Campamento fundacional ----------------
  // Todo clan nuevo empieza con un campamento vivo; las casas lo van reemplazando a medida que el reino crece.
  if (suma < 14) {
    const carpas = suma < 5 ? 2 : suma < 9 ? 3 : 4;
    const lugares: [string, number, number][] = [["k:tent_command", CX - 92, 330], ["k:tent_soldier", CX + 88, 336], ["k:tent_supply", CX - 70, 404], ["k:tent_soldier", CX + 72, 410]];
    lugares.slice(0, carpas).forEach(([id, x, y]) => o(id, x, y, "plaza", { e: 1.5 }));
    o("v:village-campfire", CX - 8, 356, "plaza", { anim: "fuego" });
    o("a:stump", CX - 38, 366, "plaza"); o("a:stump", CX + 24, 370, "plaza"); o("a:log_pile", CX + 118, 366, "plaza");
    o("a:notice_board", CX + 10, 308, "plaza"); o("a:barrel_water", CX - 124, 372, "plaza"); o("a:hay_bale", CX + 134, 420, "plaza"); o("a:woodpile", CX - 128, 430, "plaza");
    if (suma >= 2) { o("a:crate", CX - 100, 440, "plaza"); o("a:sack_grain", CX + 100, 446, "plaza"); }
  }

  // ---------------- Castillo (Salón del trono) ----------------
  const s = n("salon");
  if (s === 0) {
    o("d:sv:campfire", CX, 250, "castillo", { e: 0.72 });
  } else if (s < 9) {
    o(s >= 5 ? "v:village-cottage-a" : "v:village-cottage-b", CX, 240, "castillo");
    o("d:sv:campfire", CX + 40, 250, "castillo", { e: 0.68 });
    if (s >= 3) { o("v:village-lamppost-32", CX - 34, 248, "castillo"); o("v:village-lamppost-32", CX + 34, 248, "castillo"); }
  } else if (s < 17) {
    o("v:village-tavern", CX, 244, "castillo");
    o("bandera", CX + 40, 214, "castillo", { anim: "bandera" });
    o("v:village-lamppost-32", CX - 42, 250, "castillo"); o("v:village-lamppost-32", CX + 42, 250, "castillo");
  } else {
    // Torre del homenaje y, desde el 25, castillo con murallas interiores. Desde el 33, palacio imperial.
    const oscuro = s >= 33;
    const castillo = s >= 25;
    if (castillo) {
      const ring = recinto([20, 6], [39, 14]).filter(([x, y]) => !(y === 14 && x >= 29 && x <= 30));
      muros.push({ id: oscuro ? "muro_piedra_oscura" : "muro_piedra_clara", celdas: ring, d: "castillo" });
      suelos.push({ id: "camino_losas", celdas: rect(21, 7, 38, 13) });
      // Mole del torreón: un bloque macizo de sillería detrás de la fachada
      muros.push({ id: oscuro ? "muro_piedra_oscura" : "muro_piedra_clara", celdas: rect(25, 7, 34, 10), d: "castillo" });
      for (const [x, y, id] of [[20, 14, "round"], [39, 14, "round"], [20, 6, "round"], [39, 6, "round"]] as const) o(`p:torre_${id}_alta_tejado`, centro(x), px(y + 1) + 2, "castillo");
      o(oscuro ? "p:torre_square_alta_tejado" : "p:torre_round_alta_tejado", CX, 150, "castillo", { e: 1.35 });
      o("p:torre_square_alta_tejado", CX - 88, 196, "castillo");
      o("p:torre_square_alta_tejado", CX + 88, 196, "castillo");
      o(oscuro ? "p:casa_guardia_oscura" : "p:casa_guardia", CX, 218, "castillo", { e: s >= 33 ? 2.1 : 1.8 });
      o(oscuro ? "p:casa_guardia_oscura" : "p:casa_guardia", CX, 248, "castillo"); // puerta interior
      for (const dx of [-120, -60, 60, 120]) o("bandera", CX + dx, 186, "castillo", { anim: "bandera" });
      o("antorcha", CX - 46, 236, "castillo", { anim: "antorcha" }); o("antorcha", CX + 42, 236, "castillo", { anim: "antorcha" });
      if (oscuro) {
        o("v:village-church", 392, 196, "castillo");
        o("p:estatua_leon", CX - 64, 264, "castillo"); o("p:estatua_leon", CX + 64, 264, "castillo", { espejo: true });
      }
      // Patio de honor: tarima, trono y columnas del pack CastleKingdom, visibles desde fuera.
      if (s >= 25) {
        o("k:throne_dais", CX, 302, "castillo", { e: 1.15 });
        o("k:throne_royal", CX, 276, "castillo", { e: 1.05 });
        o("k:pillar_marble", CX - 54, 302, "castillo", { e: 1.1 });
        o("k:pillar_marble", CX + 54, 302, "castillo", { e: 1.1 });
        o("k:wall_banner_royal", CX - 86, 260, "castillo");
        o("k:wall_banner_royal", CX + 86, 260, "castillo");
        o("k:chandelier_ring", CX, 258, "castillo", { e: 0.9 });
      }
      if (s >= 33) {
        o("k:great_fireplace", CX - 112, 300, "castillo", { e: 1.15 });
        o("k:long_table", CX + 112, 300, "castillo", { e: 1.05 });
        o("k:great_hall_bench", CX + 112, 324, "castillo");
        o("k:chandelier_tiered", CX + 112, 264, "castillo", { e: 1.05 });
        o("k:shuttered_window", CX - 120, 220, "castillo");
      }
    } else {
      suelos.push({ id: "camino_adoquin", celdas: rect(25, 9, 34, 14) });
      o("p:casa_guardia", CX, 228, "castillo", { e: 1.25 });
      o("p:torre_square_alta_tejado", CX - 74, 236, "castillo");
      o("p:torre_square_alta_tejado", CX + 74, 236, "castillo");
      o("bandera", CX - 30, 160, "castillo", { anim: "bandera" }); o("bandera", CX + 26, 160, "castillo", { anim: "bandera" });
      o("v:village-lamppost-32", CX - 42, 256, "castillo"); o("v:village-lamppost-32", CX + 42, 256, "castillo");
    }
  }

  // ---------------- Plaza (Jardines) ----------------
  const j = n("jardines");
  if (j >= 9) o("k:castle_fountain", CX, 370, "plaza", { anim: "fuente", e: 1.1 });
  else if (j >= 1) o("k:royal_well", CX, 368, "plaza");
  if (j >= 9) {
    for (const [x, y] of [[408, 344], [552, 344], [408, 412], [552, 412]] as const) {
      o("k:planter_topiary", x, y, "plaza", { e: 1.5 });
    }
    o("k:statue_knight", 392, 380, "plaza");
    o("k:statue_lion", 568, 380, "plaza");
  }
  if (j >= 25) {
    o("k:statue_queen", 480, 426, "plaza");
    for (const [x, y] of [[432, 430], [528, 430], [432, 338], [528, 338]] as const) {
      o("k:planter_flowers", x, y, "plaza", { e: 1.5 });
    }
  }
  if (j >= 3) for (const [x, y] of [[424, 330], [536, 330], [424, 406], [536, 406]]) o("v:village-flower-bed", x, y, "plaza");
  if (j >= 5) for (const x of [416, 544]) { o("v:village-lamppost-32", x, 352, "plaza"); }
  if (j >= 17) { o("v:village-bench", 440, 388, "plaza"); o("v:village-bench", 520, 388, "plaza"); o("p:estatua_caballero", 424, 368, "plaza"); o("p:estatua_caballero", 536, 368, "plaza", { espejo: true }); }
  if (suma >= 14) {
    o("b:well", CX, 374, "plaza", { e: 0.72 });
    o("d:sv:bench", 424, 398, "plaza", { e: 0.62 });
    o("d:sv:notice_board", 536, 396, "plaza", { e: 0.62 });
    o("d:sv:flower_pot_red", 400, 396, "plaza", { e: 0.78 });
    o("d:sv:flower_pot_yellow", 560, 396, "plaza", { e: 0.78 });
  }
  if (suma >= 22) {
    o("d:sv:rose_arch", 480, 430, "plaza", { e: 0.72 });
    o("d:sv:birdhouse", 408, 326, "plaza", { e: 0.72 });
    o("d:sv:beehive", 552, 326, "plaza", { e: 0.76 });
  }
  // Jardines del distrito cultural y del castillo
  if (j >= 9) for (const [x, y] of [[664, 248], [664, 216], [664, 184]]) o("v:village-bush", x, y, "cultural");
  if (j >= 25 && s >= 25) for (const [x, y] of [[360, 130], [360, 170], [600, 130], [600, 170]]) { o("p:jardinera_topiario", x, y, "castillo"); o("p:jardinera_flores", x + 18, y, "castillo"); }
  if (j >= 33) for (const [x, y] of [[416, 440], [544, 440], [416, 480], [544, 480]]) o("v:village-oak-tree", x, y, "plaza");

  // ---------------- Distrito cultural (Biblioteca) ----------------
  const b = n("biblioteca");
  if (b >= 1) {
    if (b >= 9) o("v:village-church", 720, 220, "cultural", { e: b >= 25 ? 1.25 : 1 }); else o("v:village-cottage-a", 720, 214, "cultural");
    if (b >= 5) { o("v:village-sign", 680, 220, "cultural"); o("v:village-lamppost-32", 756, 222, "cultural"); }
    if (b >= 17) {
      o("v:village-bench", 720, 250, "cultural");
      o("k:bookshelf_1", 680, 264, "cultural");
      o("k:bookshelf_2", 760, 264, "cultural");
      o("k:planter_herbs", 680, 286, "cultural");
      o("k:war_map_table", 720, 278, "cultural");
      o("k:library_globe", 780, 284, "cultural");
    }
    if (b >= 25) { o("p:estatua_reina", 784, 250, "cultural"); o("v:village-shop", 784, 214, "cultural"); }
  }

  // ---------------- Mercado y talleres (Almacén) ----------------
  const al = n("almacen");
  if (al >= 1) { o("v:village-crate-32", 216, 420, "mercado"); o("v:village-cart", 256, 424, "mercado"); }
  if (al >= 3) { o("v:village-market-stall", 200, 400, "mercado"); o("v:village-haystack", 296, 420, "mercado"); }
  if (al >= 5) o("v:village-market-stall", 256, 400, "mercado");
  if (al >= 9) { o("v:village-shop", 376, 420, "mercado"); o("v:village-market-stall", 200, 460, "mercado"); }
  if (al >= 17) { o("v:village-tavern", 256, 472, "mercado"); o("v:village-market-stall", 376, 520, "mercado"); for (const x of [176, 192]) o("v:village-barrel", x, 476, "mercado"); }
  if (al >= 25) { o("v:village-market-stall", 312, 520, "mercado"); o("v:village-market-stall", 248, 520, "mercado"); o("v:village-crate-32", 296, 470, "mercado"); }
  if (suma >= 18) {
    suelos.push({ id: "camino_adoquin", celdas: rect(16, 27, 24, 30) });
    o("b:market_stall_bread", 288, 484, "mercado", { e: 0.48 });
    o("b:market_stall_fruit", 368, 484, "mercado", { e: 0.48 });
    o("d:sv:cart", 248, 492, "mercado", { e: 0.58 });
    o("d:sv:barrel_apples", 328, 500, "mercado", { e: 0.72 });
    o("d:sv:sack_grain", 400, 500, "mercado", { e: 0.7 });
    o("d:sv:signpost", 248, 464, "mercado", { e: 0.68 });
    o("b:market_stall_green", 448, 484, "mercado", { e: 0.46 });
    o("d:sv:flag_banner", 272, 450, "mercado", { e: 0.48 });
    o("d:sv:lamp_post", 408, 454, "mercado", { e: 0.66 });
    o("d:sv:lamp_post", 456, 454, "mercado", { e: 0.66 });
  }

  // ---------------- Distrito militar (Cuartel, Herrería, Establos) ----------------
  const cu = n("cuartel"), he = n("herreria"), es = n("establos");
  if (cu >= 5) {
    suelos.push({ id: "tierra", celdas: rect(43, 23, 48, 27) });
    for (const x of [704, 736, 768]) o("v:village-fence-section", x + 8, 446, "militar");
    o("v:village-scarecrow", 728, 420, "militar"); o("v:village-campfire", 776, 412, "militar", { anim: "fuego" });
  }
  if (cu >= 17) {
    o("k:tent_command", 660, 418, "militar");
    o("k:tent_soldier", 720, 408, "militar");
    o("k:tent_supply", 768, 454, "militar");
    o("k:war_drum", 688, 474, "militar", { e: 1.5 });
  }
  if (cu >= 1) o(cu >= 25 ? "p:casa_guardia_oscura" : cu >= 9 ? "p:casa_guardia" : "v:village-cottage-b", 608, 430, "militar");
  if (cu >= 17) { o(cu >= 25 ? "p:casa_guardia_oscura" : "p:casa_guardia", 608, 520, "militar"); o("bandera", 650, 400, "militar", { anim: "bandera" }); }
  if (he >= 1) o("v:village-blacksmith", 696, 524, "militar");
  if (he >= 3) o("v:village-crate-32", 668, 526, "militar");
  if (he >= 5) { o("v:village-barrel", 724, 526, "militar"); o("antorcha", 716, 500, "militar", { anim: "antorcha" }); }
  if (he >= 9) o("v:village-shop", 660, 470, "militar");
  if (es >= 1) o("v:village-stable", 784, 524, "militar");
  if (es >= 3) o("v:village-haystack", 808, 490, "militar");
  if (es >= 5) o("v:village-cart", 752, 492, "militar");
  if (es >= 9) { o("p:barandal_caballos", 776, 470, "militar"); }
  if (es >= 17) o("v:village-stable", 784, 470, "militar");
  if (es >= 25) {
    o("k:hitching_rail", 780, 506, "militar", { e: 1.25 });
    o("k:tournament_bunting", 480, 576, "campo", { e: 1.5 });
    o("k:tournament_podium", 480, 574, "campo");
    o("k:trophy_cup", 432, 560, "campo");
    o("k:trophy_shield", 528, 560, "campo");
  }

  if (suma >= 24) {
    suelos.push({ id: "cultivo", celdas: rect(20, 27, 26, 30) });
    const cultivos = ["wheat", "carrot", "pumpkin", "cabbage", "tomato", "corn", "sunflower"] as const;
    for (let i = 0; i < cultivos.length; i++) {
      const x = 328 + i * 12, y = i % 2 ? 468 : 448;
      o(`d:sv:${cultivos[i]}_stage2`, x, y, "campo", { e: 0.7 });
    }
    for (const x of [320, 352, 384, 416]) o("d:sv:fence_h", x, 496, "campo", { e: 0.72 });
    o("d:sv:scarecrow", 416, 462, "campo", { e: 0.58 });
    o("d:sv:wheelbarrow", 304, 484, "campo", { e: 0.62 });
    o("d:sv:woodpile", 432, 490, "campo", { e: 0.68 });
  }

  // ---------------- Viviendas (densidad según el nivel total) ----------------
  // Solo edificios grandes reservan solares. Farolas, banderas, barriles, estatuas y mobiliario
  // pueden convivir en la misma manzana: no deben quitarle espacio a una vivienda.
  const edificiosQueReservanSolar = new Set([
    "v:village-cottage-a", "v:village-cottage-b", "v:village-tavern", "v:village-blacksmith",
    "v:village-shop", "v:village-church", "v:village-stable", "v:village-windmill",
    "b:market_stall_bread", "b:market_stall_fruit", "b:market_stall_green",
  ]);
  const ocupadas = new Set(
    objs.filter((q) => edificiosQueReservanSolar.has(q.id) || /^p:(?:casa_aldea_[ab]|casa_guardia(?:_oscura)?|torre_)/.test(q.id))
      .map((q) => `${Math.round(q.x / 48)},${Math.round(q.y / 48)}`),
  );
  const total = CASAS.length;
  const viviendasBase = suma <= 0 ? 0 : Math.min(total, 4 + Math.ceil(suma / 13));
  const viviendasN = suma <= 0 ? 0 : Math.max(viviendasBase, Math.min(total, Math.round(total * Math.min(1, p * 1.25 + 0.04))));
  const casasSerene = [
    "d:sr:casa_roja_3", "d:sr:casa_azul_3", "d:sr:casa_verde_3",
    "d:sr:casa_roja_5", "d:sr:casa_azul_5", "d:sr:casa_verde_5",
    "d:sr:casa_roja_7", "d:sr:casa_azul_7", "d:sr:casa_verde_7",
    "d:sr:casa_roja_1", "d:sr:casa_azul_1", "d:sr:casa_verde_1",
  ];
  const arboles = ["d:sv:tree_oak_small", "d:sv:tree_pine_small", "d:sv:tree_apple", "d:sv:tree_round_blossom", "d:sv:tree_round_autumn"];
  const matorrales = ["d:sv:bush_green", "d:sv:bush_round", "d:sv:bush_flowers_pink", "d:sv:bush_flowers_yellow", "d:sv:flowers_mixed"];
  let viviendas = 0;
  CASAS.forEach(([x, y, d], i) => {
    if (ocupadas.has(`${Math.round(x / 48)},${Math.round(y / 48)}`)) return;
    if (i < viviendasN) {
      viviendas++;
      o(casasSerene[i % casasSerene.length], x, y, d, { e: i % 3 === 0 ? 0.64 : 0.58 });
      if (i % 2 === 0) o("d:sv:chimney_smoke", x + 8, y - 48, d, { e: 0.52 });
      if (i % 3 === 1) o("d:sv:laundry_line", x + 34, y - 14, d, { e: 0.38 });
      o(i % 2 ? "d:sv:flower_pot_yellow" : "d:sv:flower_pot_red", x - 24, y - 2, d, { e: 0.76 });
      if (i % 3 === 0) o("d:sv:mailbox", x + 24, y - 5, d, { e: 0.68 });
      else if (i % 3 === 1) o("d:sv:woodpile", x + 24, y - 2, d, { e: 0.62 });
      else o("d:sv:barrel_water", x + 24, y - 2, d, { e: 0.72 });
      if (i % 2 === 0) o("d:sv:flowers_white_yellow", x - 12, y - 20, d, { e: 0.72 });
    } else {
      o(arboles[i % arboles.length], x - 12, y, d, { e: i % 3 === 0 ? 0.7 : 0.58 });
      o(matorrales[i % matorrales.length], x + 22, y - 3, d, { e: 0.76 });
      if (i % 4 === 0) o("d:sv:rock_mossy", x - 30, y - 2, d, { e: 0.72 });
      if (i % 5 === 0) o("d:sv:mushrooms_brown", x + 8, y - 16, d, { e: 0.78 });
    }
  });
  if (p >= 0.25 && barrios > 0) {
    // Más casas solo con terreno comprado: el reino queda con espacio hasta que el jugador lo expande.
    const k = Math.min(CASAS_DENSAS.length, Math.round(CASAS_DENSAS.length * Math.min(1, (p - 0.25) / 0.6) * (barrios / BARRIOS_MAX)));
    CASAS_DENSAS.slice(0, k).forEach(([x, y, d], j) => {
      if (ocupadas.has(`${Math.round(x / 48)},${Math.round(y / 48)}`) && j % 2) return;
      viviendas++;
      o(casasSerene[(j * 5 + 2) % casasSerene.length].replace(/_(\d)$/, (_m, c) => "_" + ([2, 4, 6, 8, 1, 3][(j + Number(c)) % 6])), x, y, d, { e: j % 4 === 0 ? 0.6 : 0.52 });
      if (j % 3 === 0) o("d:sv:chimney_smoke", x + 8, y - 44, d, { e: 0.5 });
      o(j % 2 ? "d:sv:flower_pot_red" : "d:sv:barrel_water", x + 26, y - 2, d, { e: 0.7 });
    });
  }
  if (suma >= 14) {
    animal("chicken", 420, 454, "left", 120);
    animal("chicken", 444, 476, "right", 860);
    animal("cat", 232, 398, "right", 420);
  }
  if (suma >= 22) animal("dog", 748, 490, "left", 1430);
  if (n("establos") >= 1) animal("horse", 792, 516, "left", 1960);

  // ---------------- Estandartes ----------------
  const et = n("estandartes");
  const postes: [number, number][] = [[456, 500], [504, 500], [456, 440], [504, 440], [392, 320], [568, 320], [392, 418], [568, 418], [456, 290], [504, 290], [176, 360], [784, 360]];
  const nb = et <= 0 ? 0 : Math.max(1, Math.ceil((postes.length * et) / NIVEL_MAX));
  for (let i = 0; i < nb; i++) o("bandera", postes[i][0], postes[i][1], "plaza", { anim: "bandera" });
  // Farolas de la avenida (con el salón o con la era)
  if (s >= 3 || era >= 3) for (const y of [432, 480, 528]) { o("p:farola", 448, y, "plaza"); o("p:farola", 512, y, "plaza"); }

  // ---------------- Defensa ----------------
  const m = n("murallas");
  const estilo = muroEstilo(m);
  if (estilo !== "ninguno") {
    const celdas = ANILLO;
    if (estilo === "empalizada") {
      const k = Math.ceil(celdas.length * muroProgreso(m));
      muros.push({ id: "muro_empalizada", celdas: celdas.slice(0, k), d: "defensa" });
    } else {
      const l = lienzoElipse(ANILLO_PIEDRA, muroProgreso(m), estilo === "piedra_oscura", "defensa");
      lienzos.push(l);
      const ant = Math.min(l.antorchas.length, muroAntorchas(m) * 2);
      l.antorchas.splice(ant);
    }
    // Decoración de la muralla circular: cada pieza se apoya en el anillo según su ángulo (0° = este, 90° = sur).
    if (m >= 16) for (const ang of [150, 30, 210, 330]) { const [x, y] = enAro(ang); o("bandera", x, y - 8, "defensa", { anim: "bandera" }); }
    if (m >= 12) {
      for (const ang of [165, 195, 15, 345]) {
        const [x, y] = enAro(ang);
        o("k:buttress", x, y + 8, "defensa", { e: 1.2 });
        o("k:arrow_slit", x, y - 4, "defensa");
      }
      for (const ang of [60, 120, 240, 300]) { const [x, y] = enAro(ang); o("k:gargoyle", x, y + 7, "defensa"); }
      for (const ang of [262, 278]) { const [x, y] = enAro(ang); o("k:drain_spout", x, y + 8, "defensa"); }
    }
    if (m >= 24) {
      for (const ang of [172, 8, 232, 308]) { const [x, y] = enAro(ang); o("k:wall_torch", x, y + 2, "defensa"); }
      const [ix, iy] = enAro(158), [jx, jy] = enAro(22);
      o("k:ivy_overlay_1", ix, iy + 14, "defensa");
      o("k:ivy_overlay_2", jx, jy + 14, "defensa");
    }
    if (m >= 36) {
      lienzos.push(lienzoElipse(ANILLO2, 1, m >= 38, "defensa"));
    }
  }
  const fp = fosoProgreso(m);
  const foso = ANILLO_FOSO.slice(0, Math.ceil(ANILLO_FOSO.length * fp));
  if (m >= 36) suelos.push({ id: piedra ? "camino_adoquin" : "tierra", celdas: rect(29, Math.floor(YPORTON / CELDA) + 1, 30, 39) });

  const tn = torresCapital(n("torres"));
  for (let i = 0; i < tn; i++) {
    const t = G.torres[i];
    const id = torreDe(n("torres"), i);
    const [tx, ty] = torrePos(t);
    o(id === "madera" ? "torre_madera" : `p:${id}`, tx, ty, "defensa");
  }
  const pe = portonEstilo(n("porton"));
  const gy = YPORTON + 3;
  if (pe === "empalizada") o("p:porton_empalizada", CX, gy, "defensa", { e: 1.5 });
  else if (pe !== "ninguno") {
    o(pe === "casa_guardia_oscura" ? "p:casa_guardia_oscura" : "p:casa_guardia", CX, gy, "defensa", { e: pe === "casa_guardia" ? 1 : 1.25 });
    if (pe === "casa_guardia_oscura") { o("antorcha", CX - 58, gy - 12, "defensa", { anim: "antorcha" }); o("antorcha", CX + 54, gy - 12, "defensa", { anim: "antorcha" }); }
  }
  if (foso.length) o(pe === "casa_guardia_puente" || pe === "casa_guardia_oscura" ? "puente" : "v:village-bridge", CX, YPORTON + 24, "defensa", { anim: pe === "casa_guardia_puente" || pe === "casa_guardia_oscura" ? "puente" : undefined });

  const vg = vigiaEstilo(n("vigia"));
  if (vg !== "ninguno") {
    o(vg === "madera" ? "torre_madera" : `p:torre_${vg}`, 776, 166, "defensa");
    if (n("vigia") >= 30) o("bandera", 788, 62, "defensa", { anim: "bandera" });
  }

  // ---------------- Parcelas compradas: la muralla crece hacia ellas ----------------
  // La frontera se abulta en el ángulo real de cada lote (norte, sur, este, oeste o diagonal). El suelo que gana el reino se
  // convierte en campos con granja o molino y un camino que lo une con la ciudad; lo que ya estaba construido no se mueve.
  const rutasCampo: [number, number][][] = [];
  const G0 = geometria([]);
  const bandas = new Map<number, C[]>();
  if (ids.length) {
    for (let y = 0; y < FILAS; y++) for (let x = 0; x < COLS; x++) {
      if (!G.dentro(x, y, A1 - 2.8, B1 - 2.8) || G0.dentro(x, y, A1 - 2.8, B1 - 2.8)) continue;
      const ang = ((Math.atan2((y + 0.5 - ECY) / B1, (x + 0.5 - ECX) / A1) * 180) / Math.PI + 360) % 360;
      let mejor = -1, md = 61;
      for (const id of ids) { const d = difAng(ang, anguloLote(id)); if (d < md) { md = d; mejor = id; } }
      if (mejor >= 0) bandas.set(mejor, [...(bandas.get(mejor) ?? []), [x, y]]);
    }
  }
  let k0 = 0;
  for (const [id, cs] of bandas) {
    const cx0 = px(Math.round(cs.reduce((q, c) => q + c[0], 0) / cs.length)) + 8, cy0 = px(Math.round(cs.reduce((q, c) => q + c[1], 0) / cs.length)) + 8;
    suelos.push({ id: "cultivo", celdas: cs });
    o(k0 % 2 ? "v:village-cottage-a" : "v:village-windmill", cx0, cy0 - 4, "arrabal");
    o("v:village-scarecrow", cx0 + 26, cy0 + 20, "arrabal");
    o("v:village-haystack", cx0 - 28, cy0 + 10, "arrabal");
    // Camino de tierra desde el campo hacia el centro: une la expansión con la ciudad existente.
    const camino: C[] = [];
    const vx = ECX - cx0 / CELDA, vy = ECY - cy0 / CELDA, L = Math.hypot(vx, vy) || 1;
    for (let t = 1; t <= 6; t++) camino.push([Math.round(cx0 / CELDA - 0.5 + (vx / L) * t), Math.round(cy0 / CELDA - 0.5 + (vy / L) * t)]);
    suelos.push({ id: "tierra", celdas: camino });
    rutasCampo.push([[cx0 - 40, cy0 + 28], [cx0 + 40, cy0 + 28], [cx0 + 40, cy0 + 46], [cx0 - 40, cy0 + 46]]);
    k0++;
    void id;
  }
  // Terreno sin comprar: bosque irregular y cartel de "se vende" fuera de la muralla, en la dirección de cada lote libre.
  const ESPECIES = ["a:tree_oak_large", "a:tree_pine_large", "a:tree_oak", "a:tree_pine", "a:tree_round_autumn", "a:tree_apple", "a:tree_oak_small", "a:tree_round_blossom"];
  for (let id = 0; id < 8; id++) {
    if (ids.includes(id) || ids.includes(id + 8)) continue;
    const ang = (anguloLote(id) * Math.PI) / 180;
    const sx = Math.max(24, Math.min(936, 480 + Math.cos(ang) * (A2 * CELDA + 26))), sy = Math.max(30, Math.min(626, 320 + Math.sin(ang) * (B2 * CELDA + 22)));
    for (let k = 0; k < 5; k++) {
      const h = Math.abs(Math.sin((id + 1) * 91.7 + k * 12.9898) * 43758.5453) % 1, h2 = Math.abs(Math.sin((id + 1) * 17.3 + k * 78.233) * 12345.678) % 1;
      o(ESPECIES[(k * 3 + id) % ESPECIES.length], Math.round(sx + (h - 0.5) * 70), Math.round(sy + (h2 - 0.5) * 40 + 12), "campo");
    }
    o("a:signpost", Math.round(sx), Math.round(sy + 4), "campo"); o("a:fence_h", Math.round(sx - 18), Math.round(sy + 6), "campo"); o("a:fence_h", Math.round(sx + 18), Math.round(sy + 6), "campo");
  }

  // ---------------- Progresión visual: un cambio real por cada nivel ----------------
  // Murallas: la decoración evoluciona de empalizada a piedra y luego a defensa imperial.
  detallePorNivel("murallas", m, "defensa",
    m < 8
      ? ["d:sv:fence_post", "d:sv:fence_h", "d:sv:flag_banner"]
      : m < 24
        ? ["k:arrow_slit", "k:buttress", "k:wall_torch"]
        : ["k:gargoyle", "k:wall_torch", "k:drain_spout", "k:ivy_overlay_1"], 0.7);

  // Torres: cada mejora equipa una pieza más en la torre que ya está construida.
  detallePorNivel("torres", n("torres"), "defensa",
    n("torres") < 6
      ? ["d:sv:flag_banner", "d:sv:lamp_post", "d:sv:fence_post"]
      : ["k:wall_torch", "k:gargoyle", "k:arrow_slit", "k:wall_banner_royal"], 0.72);

  // Entrada y atalaya: escudos, luminarias, aspilleras y remates nuevos en cada nivel.
  detallePorNivel("porton", n("porton"), "defensa",
    n("porton") < 8
      ? ["d:sv:fence_post", "d:sv:flag_banner", "d:sv:lamp_post"]
      : n("porton") < 32
        ? ["k:wall_torch", "k:buttress", "k:arrow_slit", "k:gargoyle"]
        : ["k:wall_banner_royal", "k:drain_spout", "k:ivy_overlay_1"], 0.7);
  detallePorNivel("vigia", n("vigia"), "defensa",
    n("vigia") < 6
      ? ["d:sv:flag_banner", "d:sv:lamp_post", "d:sv:fence_post"]
      : ["k:wall_torch", "k:arrow_slit", "k:gargoyle", "k:buttress"], 0.7);

  // Salón: los detalles pasan de campamento a casa, torre del homenaje y palacio.
  detallePorNivel("salon", s, "castillo",
    s < 9
      ? ["d:sv:campfire", "d:sv:flower_pot_red", "d:sv:lamp_post", "d:sv:bench"]
      : s < 17
        ? ["d:sv:flag_banner", "d:sv:campfire", "d:sv:fireplace_anim", "d:sv:lamp_post"]
        : ["k:wall_banner_royal", "k:pillar_marble", "k:chandelier_ring", "k:throne_dais", "k:throne_royal", "k:gargoyle"], 0.52);

  // Jardines: cada nivel añade una planta, parterre, estatua menor o mobiliario a la plaza.
  detallePorNivel("jardines", j, "plaza",
    ["d:sv:flowers_mixed", "d:sv:flowers_blue", "d:sv:flowers_red", "d:sv:flower_pot_yellow",
      "d:sv:planter_box", "d:sv:bush_flowers_pink", "d:sv:bush_flowers_yellow", "k:planter_flowers",
      "k:planter_topiary", "d:sv:birdhouse", "d:sv:beehive", "d:sv:bench"], 0.48);

  // Estandartes: la enseña avanza por avenidas, plazas y barrios en cada mejora.
  detallePorNivel("estandartes", et, "plaza",
    ["d:sv:flag_banner", "k:wall_banner_royal"], 0.34);

  // Biblioteca, cuartel, herrería, establos y almacén crecen pieza por pieza en su propio distrito.
  detallePorNivel("biblioteca", b, "cultural",
    ["k:bookshelf_1", "k:bookshelf_2", "k:library_globe", "k:war_map_table",
      "d:sv:bookshelf", "d:sv:candle_anim", "d:sv:chair_down", "d:sv:plant_fern"], 0.42);
  detallePorNivel("cuartel", cu, "militar",
    ["k:tent_soldier", "k:tent_supply", "k:war_drum", "d:sv:barrel",
      "d:sv:crate", "d:sv:sack_grain", "d:sv:wheelbarrow", "d:sv:flag_banner"], 0.42);
  detallePorNivel("herreria", he, "militar",
    ["d:sv:woodpile", "d:sv:barrel", "d:sv:log_pile", "d:sv:stove_anim",
      "d:sv:fireplace_anim", "d:sv:crate", "k:great_fireplace", "d:sv:sack"], 0.42);
  detallePorNivel("establos", es, "militar",
    ["k:hitching_rail", "d:sv:hay_bale", "d:sv:water_trough", "d:sv:bucket",
      "d:sv:wheelbarrow", "d:sv:barrel_water", "d:sv:fence_h", "d:sv:lamp_post"], 0.42);
  detallePorNivel("almacen", al, "mercado",
    ["d:sv:cart", "d:sv:barrel", "d:sv:crate", "d:sv:sack",
      "d:sv:sack_grain", "d:sv:barrel_apples", "d:sv:barrel_rack", "b:market_stall_bread",
      "b:market_stall_fruit", "b:market_stall_green"], 0.42);

  // ---------------- Habitantes ----------------
  armarNpcs(npcs, { n, suma, era, viviendas, barrios, s, hayPlaza, campos: rutasCampo });

  objs.sort((a, q) => a.y - q.y);
  return { clave, era, nombreEra: ERAS[era], suma, suelos, muros, lienzos, foso, objs, npcs, fauna, viviendas, barrios, ocultas, limite: limiteDetalles(barrios), casiLleno };
}

// ---------- Habitantes: rutinas por las calles ----------
const NOMBRES = ["Aurelio", "Brígida", "Casimiro", "Dolores", "Esteban", "Fermina", "Gaspar", "Inés", "Joaquín", "Leonor", "Matías", "Nieves", "Olegario", "Pilar", "Ramiro", "Sancha", "Tomás", "Urraca", "Vicente", "Ximena", "Alonso", "Beatriz", "Rodrigo", "Elvira"];

// Nodos de la red de calles (centro de cada calle, en px). Todas las rutas van de nodo en nodo en línea recta.
const N = {
  portal: [480, 520], plazaS: [480, 400], plaza: [480, 352], plazaN: [480, 304], castillo: [480, 256],
  xO: [176, 352], lO: [320, 352], lR: [640, 352], xE: [784, 352],
  lON: [320, 136], lRN: [640, 136], lOC: [320, 256], lRC: [640, 256],
  lOS: [320, 512], lRS: [640, 512], sur: [480, 512],
  patioO: [400, 200], patioE: [560, 200], patio: [480, 200],
} as const;
type Nodo = keyof typeof N;

function ruta(...nodos: Nodo[]): [number, number][] { return nodos.map((k) => [N[k][0], N[k][1]]); }

function armarNpcs(out: Npc[], ctx: { n: (k: string) => number; suma: number; era: number; viviendas: number; barrios: number; s: number; hayPlaza: boolean; campos: [number, number][][] }) {
  const { n, era, viviendas, s, campos } = ctx;
  let k = 0;
  const add = (rol: string, oficio: string, d: Distrito, r: [number, number][], paradas: Parada[], vel = 22, caminando = "Paseando", sprite: Npc["sprite"] = "corte") => {
    const nombre = NOMBRES[(k * 7 + rol.length) % NOMBRES.length];
    out.push({ id: `${rol}-${k}`, rol, nombre, oficio, d, ruta: r, paradas, vel, desfase: (k * 3731) % 20000, caminando, sprite });
    k++;
  };
  const quieto = (rol: string, oficio: string, d: Distrito, x: number, y: number, texto: string, accion?: string) =>
    add(rol, oficio, d, [[x, y], [x, y]], [{ i: 0, ms: 60000, texto, accion }], 1, texto);

  // Los fundadores siempre están, aunque no haya nada construido.
  add("stable_hand", "Colono", "plaza", ruta("castillo", "plazaN", "plaza", "plazaS", "plaza", "plazaN"), [{ i: 0, ms: 3000, texto: "Junto al fuego del campamento" }, { i: 3, ms: 2500, texto: "Buscando leña" }], 18, "Recorriendo el campamento");
  add("maid", "Colona", "plaza", ruta("plaza", "lO", "plaza", "lR"), [{ i: 1, ms: 3500, texto: "Barriendo la calle", accion: "maid_sweep_4dir_4f" }, { i: 3, ms: 2500, texto: "Saludando a los vecinos" }], 18, "Yendo de casa en casa");

  if (n("murallas") >= 8) {
    const muro = [[152, 88], [808, 88], [808, 536], [536, 536], [536, 520], [424, 520], [424, 536], [152, 536]] as [number, number][];
    add("guard_spear", "Guardia de la muralla", "defensa", muro, [{ i: 1, ms: 2500, texto: "Vigilando desde la torre norte" }], 16, "Patrullando la muralla");
    if (n("murallas") >= 20) add("guard_crossbow", "Ballestero", "defensa", [...muro.slice(4), ...muro.slice(0, 4)], [{ i: 0, ms: 3000, texto: "Apuntando al horizonte" }], 16, "Patrullando la muralla");
  }
  if (n("porton") >= 8) {
    quieto("guard_halberd", "Guardia del portón", "defensa", 452, 540, "Custodiando el portón", "guard_spear_stand_guard_4dir_4f");
    if (n("porton") >= 20) quieto("guard_spear", "Guardia del portón", "defensa", 508, 540, "Custodiando el portón", "guard_spear_stand_guard_4dir_4f");
  }
  if (n("herreria") >= 1) add("armorer", "Herrero", "militar", ruta("lRS", "sur", "plazaS", "plaza", "plazaS", "sur"), [{ i: 0, ms: 7000, texto: "Forjando espadas en la herrería", accion: "armorer_hammer_4dir_4f" }, { i: 3, ms: 2500, texto: "Vendiendo herraduras en la plaza" }], 20, "Llevando hierro a la forja");
  if (n("establos") >= 1) add("stable_hand", "Mozo de cuadra", "militar", ruta("lRS", "lR", "plaza", "lR"), [{ i: 0, ms: 4000, texto: "Cepillando a los caballos" }, { i: 2, ms: 2000, texto: "Entregando un paquete", accion: "stable_hand_carry_parcel_4dir_4f" }], 22, "Llevando heno a los establos");
  if (n("cuartel") >= 5) add("knight_captain", "Capitán", "militar", [[704, 392], [784, 392], [784, 432], [704, 432]], [{ i: 0, ms: 2500, texto: "Dando órdenes a la tropa" }], 20, "Supervisando el entrenamiento");
  if (n("cuartel") >= 9) add("guard_halberd", "Recluta", "militar", [[720, 404], [768, 404], [768, 424], [720, 424]], [{ i: 2, ms: 2000, texto: "Practicando con la alabarda" }], 26, "Corriendo en el campo de entrenamiento");
  if (s >= 9) add("castle_cook", "Cocinera del castillo", "castillo", ruta("castillo", "plazaN", "plaza", "lO", "lOS", "lO", "plaza", "plazaN"), [{ i: 0, ms: 4000, texto: "Cocinando para el salón", accion: "castle_cook_cook_4dir_4f" }, { i: 4, ms: 3000, texto: "Comprando en el mercado" }], 20, "Yendo al mercado");
  if (s >= 17) add("butler", "Mayordomo", "castillo", s >= 25 ? ruta("patioO", "patio", "patioE", "patio") : ruta("castillo", "plazaN"), [{ i: 1, ms: 3000, texto: "Preparando la sala del trono" }], 16, "Atendiendo el castillo");
  if (s >= 17) quieto("jester", "Bufón", "plaza", 528, 376, "Haciendo malabares para la gente", "jester_juggle_front_24x48_6f");
  if (s >= 25) {
    add("king", "Rey", "castillo", [[440, 176], [520, 176]], [{ i: 0, ms: 5000, texto: "Saludando desde el patio" }, { i: 1, ms: 5000, texto: "Pensando en el próximo decreto" }], 10, "Paseando por el patio");
    add("queen", "Reina", "castillo", [[520, 186], [440, 186]], [{ i: 0, ms: 6000, texto: "Recibiendo a los nobles" }], 10, "Paseando por el patio");
  }
  if (s >= 33) { add("royal_advisor", "Consejero real", "castillo", ruta("castillo", "plazaN", "plaza", "plazaN"), [{ i: 2, ms: 3000, texto: "Leyendo un edicto en la plaza" }], 16); add("ambassador", "Embajador", "castillo", ruta("portal", "plazaS", "plaza", "plazaN", "castillo", "plazaN", "plaza", "plazaS"), [{ i: 4, ms: 4000, texto: "Esperando audiencia con el rey" }], 18, "Llegando de otro reino"); }
  if (n("jardines") >= 9) add("bard", "Bardo", "plaza", [[440, 344], [520, 344], [520, 400], [440, 400]], [{ i: 0, ms: 5000, texto: "Tocando el laúd", accion: "bard_play_lute_4dir_4f" }, { i: 2, ms: 1500, texto: "Saludando al público", accion: "bard_bow_4dir_4f" }], 14, "Buscando público");
  if (n("jardines") >= 25 && s >= 25) { add("princess", "Princesa", "castillo", [[372, 150], [372, 190], [404, 190], [404, 150]], [{ i: 0, ms: 4000, texto: "Cuidando los jardines del castillo" }], 12); add("prince", "Príncipe", "castillo", [[588, 150], [588, 190], [556, 190], [556, 150]], [{ i: 2, ms: 3000, texto: "Practicando esgrima" }], 14); }
  if (n("biblioteca") >= 17) add("court_wizard", "Erudito", "cultural", ruta("lRC", "lR", "plaza", "lR"), [{ i: 0, ms: 6000, texto: "Estudiando en la biblioteca" }, { i: 2, ms: 2500, texto: "Enseñando a los niños" }], 14, "Camino a la biblioteca");
  if (n("estandartes") >= 10) add("herald", "Heraldo", "plaza", ruta("portal", "plazaS", "plaza", "plazaN", "castillo", "plazaN", "plaza", "plazaS"), [{ i: 2, ms: 3000, texto: "Anunciando las noticias del clan" }], 18, "Recorriendo la avenida");
  if (era >= 4) {
    add("noble_lady", "Dama", "cultural", ruta("plaza", "lR", "lRC", "lR"), [{ i: 2, ms: 4000, texto: "Visitando la biblioteca" }], 14, "Paseando");
    add("noble_lord", "Señor", "residencial", ruta("plaza", "lO", "lOC", "lO"), [{ i: 2, ms: 3000, texto: "Revisando sus tierras" }], 14, "Paseando");
  }
  const vecinos = Math.min(12, Math.max(4, Math.ceil(viviendas * 0.75)));
  const roles = ["villager", "farmer", "merchant", "child", "elder", "innkeeper"] as const;
  const recorridos: Nodo[][] = [
    ["lON", "lOC", "lO", "plaza", "lO", "lOC"], ["lO", "lOS", "sur", "plazaS", "plaza", "lO"], ["lRN", "lRC", "lR", "plaza", "lR", "lRC"],
    ["xO", "lO", "plaza", "lO"], ["xE", "lR", "plaza", "lR"], ["lOS", "sur", "lRS", "sur"], ["lOC", "castillo", "lRC", "castillo"],
  ];
  const tareas = ["Llevando pan a casa", "Comprando en el mercado", "Charlando en la plaza", "Volviendo del trabajo", "Recogiendo agua de la fuente", "Visitando a un amigo", "Cargando leña"];
  for (let i = 0; i < vecinos; i++) {
    const r = recorridos[i % recorridos.length];
    add(roles[i % roles.length], "Vecino", "residencial", ruta(...r), [{ i: 0, ms: 3000 + (i % 3) * 1000, texto: "En casa" }, { i: Math.floor(r.length / 2), ms: 2500, texto: tareas[i % tareas.length] }], 17 + (i % 4) * 2, tareas[(i + 3) % tareas.length], "vecino");
  }
  // Campesinos de los barrios comprados
  for (let i = 0; i < Math.min(6, campos.length); i++) add("stable_hand", "Campesino", "arrabal", campos[i], [{ i: 0, ms: 4000, texto: "Sembrando trigo" }, { i: 1, ms: 3000, texto: "Cosechando" }], 12, "Arando el campo");
}

// ---------- Movimiento (determinista: la posición sale del reloj, no hay estado) ----------
export type Pose = { x: number; y: number; dir: "down" | "up" | "right" | "left"; andando: boolean; paso: number; texto: string; accion?: string };

type Tramo = { x0: number; y0: number; x1: number; y1: number; ms: number; parada?: Parada };
const TRAMOS = new WeakMap<Npc, { tramos: Tramo[]; total: number }>();
function tramosDe(npc: Npc) {
  let t = TRAMOS.get(npc);
  if (t) return t;
  const tramos: Tramo[] = [];
  const r = npc.ruta;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    const parada = npc.paradas.find((p) => p.i === i);
    if (parada) tramos.push({ x0: a[0], y0: a[1], x1: a[0], y1: a[1], ms: parada.ms, parada });
    const dist = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
    if (dist > 0) tramos.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], ms: (dist / Math.max(1, npc.vel)) * 1000 });
  }
  if (!tramos.length) tramos.push({ x0: r[0][0], y0: r[0][1], x1: r[0][0], y1: r[0][1], ms: 1000 });
  t = { tramos, total: tramos.reduce((s, q) => s + q.ms, 0) };
  TRAMOS.set(npc, t);
  return t;
}

export function poseDe(npc: Npc, ms: number): Pose {
  const { tramos, total } = tramosDe(npc);
  let t = (ms + npc.desfase) % total;
  for (const q of tramos) {
    if (t > q.ms) { t -= q.ms; continue; }
    if (q.parada) return { x: q.x0, y: q.y0, dir: "down", andando: false, paso: Math.floor(ms / 160), texto: q.parada.texto, accion: q.parada.accion };
    const k = q.ms > 0 ? t / q.ms : 0;
    const dx = q.x1 - q.x0, dy = q.y1 - q.y0;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    return { x: q.x0 + dx * k, y: q.y0 + dy * k, dir, andando: true, paso: Math.floor(ms / 125), texto: npc.caminando };
  }
  const q = tramos[0];
  return { x: q.x0, y: q.y0, dir: "down", andando: false, paso: 0, texto: npc.caminando };
}
