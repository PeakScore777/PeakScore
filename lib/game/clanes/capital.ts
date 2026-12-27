/**
 * La capital del clan: distribución urbana por distritos y habitantes con rutinas.
 *
 * Puro y sin DOM. A partir de los niveles reales de las 12 estructuras (0–40) y del número de parcelas compradas, devuelve
 * qué se dibuja, dónde, con qué variante y quién camina por las calles. El renderizador (components/game/clanes/reino-escena.ts)
 * solo pinta lo que sale de aquí, y las pruebas comprueban la composición sin abrir un navegador.
 *
 * Rejilla: celdas de 16 px (la escala nativa de CastleKingdom y del pack medieval), 120 × 80 celdas = 1920 × 1280 px: cuatro veces la
 * superficie del diseño anterior con los sprites a escala nativa. El lienzo es local al clan (el mapa lo ajusta al ancho de su territorio).
 * Cada estructura sigue siendo independiente: su distrito depende de su propio nivel. El nivel global (suma de las 12) solo
 * decide la densidad de viviendas, el material de las calles y la población.
 */
import { recinto } from "@/lib/game/clanes/constructor/autotile";
import { planificarExtension, type ResultadoExt, type RutaExt } from "@/lib/game/clanes/extension";
import { despejarPuertas, funcionDe } from "@/lib/game/clanes/validador";
import { corona, dentroDesp, radioContorno, radioOvalo, territorioDe, type Plaza, type Territorio } from "@/lib/game/clanes/territorio-reino";
import { CALLES, CIUDADELA, ENTRADA_CIUDADELA, MANZANAS, PLAZA_REAL, YPORTON_BASE, casasPlan, patiosPlan } from "@/lib/game/clanes/ciudad";
import { componer } from "@/lib/game/clanes/composiciones";
import { TECHOS, idTorre, type Material, type TorreSpec } from "@/lib/game/clanes/castillo-kit";
import { elegir, hash32 } from "@/lib/game/clanes/medieval";
import { ESPECIES as ESPECIES_FAUNA, FAMILIAS_CIVILES, escalaHay, escalaSerene } from "@/lib/game/clanes/escala-visual";
import { ajustarCuerpo, ajustarPuntoConRadio, cuerpoLibre, lineaLibre, lineaLibreConRadio, navegacionDe, rutaSegura, tramoCuerpoLibre, transitable, transitableConRadio } from "@/lib/game/clanes/navegacion";
import { fosoProgreso, muroAntorchas, muroEstilo, muroProgreso, nv, portonEstilo, torreEstilo, vigiaEstilo, NIVEL_MAX } from "@/lib/game/clanes/reino";

export const CELDA = 16;
export const COLS = 120, FILAS = 80;
export const CW = COLS * CELDA, CH = FILAS * CELDA;
export const BARRIOS_MAX = 6;
/** Espacio del reino: sin terreno comprado caben 16 mejoras visibles por edificio; cada parcela suma 4 (con 6 parcelas caben las 40). */
export const DETALLES_BASE = 16, DETALLES_POR_LOTE = 4;
export const limiteDetalles = (lotes: number) => Math.min(40, DETALLES_BASE + DETALLES_POR_LOTE * Math.max(0, Math.min(BARRIOS_MAX, Math.floor(lotes) || 0)));

type C = readonly [number, number];
export type Distrito = "defensa" | "castillo" | "residencial" | "cultural" | "plaza" | "mercado" | "taller" | "militar" | "arrabal" | "campo" | "agricola" | "barrio" | "ecuestre";
/** Sprite: "v:" aldea medieval, "b:" edificios StarterVillage, "d:" StarterVillage/Serene deco, "p:" catálogo, "k:" CastleKingdom, "x:" Pixor y "m:" biblioteca medieval (medieval.ts). */
export type Obj = {
  id: string; x: number; y: number; d: Distrito; e?: number;
  anim?: "fuente" | "antorcha" | "bandera" | "puente" | "fuego"; espejo?: boolean;
  /** Función arquitectónica (ver validador.ts): la declara quien coloca la pieza cuando el sprite se usa para otra cosa que la habitual. */
  fn?: import("@/lib/game/clanes/validador").Funcion;
  /** Pieza de la extensión territorial (6.0): vive sobre el suelo ganado con las parcelas y no se recorta contra el óvalo base. */
  ext?: true;
  /** Marca de auditoría: cada nivel de cada edificio añade exactamente una mejora visible. */
  mejora?: { estructura: string; nivel: number };
};
export type Suelo = { id: "tierra" | "cultivo" | "jardin" | "camino_adoquin" | "camino_losas" | "camino_ladrillo" | "camino_hay" | "agua_hay" | "ladrillo_real"; celdas: C[] };
export type Muro = { id: "muro_empalizada" | "muro_piedra_clara" | "muro_piedra_oscura"; celdas: C[]; d: Distrito };
/** Muralla de piedra de verdad: caras con almenas (norte y sur, 48 px de alto), lienzos gruesos a los lados y contrafuertes. */
export type Lienzo = { oscuro: boolean; caras: { x: number; y: number; baja?: boolean }[]; masa: C[]; /** 6.1: las dos capas exteriores de la masa (el muro propiamente dicho, que se dibuja con volumen) y la capa interior (camino de ronda, a ras de suelo). */ muro: C[]; ronda: C[]; contrafuertes: { x: number; y: number }[]; antorchas: { x: number; y: number; baja?: boolean }[]; d: Distrito };
/** 6.1: volumen de piedra con almenas (cuerpos del palacio): un rectángulo de celdas que se levanta del suelo. `perfil` indexa PERFILES_MURO. */
export type Bloque = { x0: number; y0: number; x1: number; y1: number; perfil: 2 | 3; oscuro: boolean; d: Distrito };
export const ESTILOS_REINO = ["Fortaleza compacta", "Ciudadela concéntrica", "Castillo y plaza central", "Calles medievales irregulares", "Reino comercial", "Reino militar", "Reino agrícola", "Reino noble"] as const;
export type Parada = { i: number; ms: number; texto: string; accion?: string; /** 6.1: hacia dónde mira durante la parada (charla con un compañero). */ mira?: "left" | "right" | "up" | "down" };
export type Npc = { id: string; rol: string; nombre: string; oficio: string; d: Distrito; ruta: [number, number][]; paradas: Parada[]; vel: number; desfase: number; caminando: string; sprite?: "corte" | "vecino"; /** clave del habitante civil en manifest.vecinos */ skin?: string };
export type Animal = { id: string; especie: string; x: number; y: number; dir: "down" | "up" | "left" | "right"; desfase: number; /** 6.1: recorrido (cíclico) por celdas libres; sin él el animal descansa en su sitio. */ ruta?: [number, number][] };
export type Capital = {
  clave: string;
  era: number;
  nombreEra: string;
  suma: number;
  suelos: Suelo[];
  muros: Muro[];
  lienzos: Lienzo[];
  /** 6.1: cuerpos de piedra del palacio (salón del trono), con huella de colisión. */
  bloques: Bloque[];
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
  /** Diagnóstico: objetos del plano que el recorte de seguridad tuvo que acercar al centro (debe ser 0). */
  ajustados: number;
  /** Territorio real (unión del óvalo y las parcelas); null sin parcelas. */
  T: Territorio | null;
  /** Fila del portón principal (px). */
  yPorton: number;
  /** Diagnóstico del planificador de extensión (null sin parcelas): solares, edificados, rechazos del validador, calles, campos. */
  urbanismo: ResultadoExt | null;
  /** 6.1: estilo arquitectónico del reino (0–7), estable por clan, y su nombre. */
  estilo: number; nombreEstilo: string;
  /** Caja de la escena en px: siempre incluye el núcleo 0..1920 × 0..1280 y crece con las parcelas compradas. */
  rejilla: { x0: number; y0: number; x1: number; y1: number };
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
/** Rectángulo con las esquinas recortadas en diagonal (2 celdas): los patios y plazas de tierra dejan de ser cajas planas. */
function redondo(x0: number, y0: number, x1: number, y1: number): C[] {
  return rect(x0, y0, x1, y1).filter(([x, y]) => {
    const dx = Math.min(x - x0, x1 - x), dy = Math.min(y - y0, y1 - y);
    return dx + dy >= 2 || (dx >= 2 || dy >= 2);
  });
}

// ---------- Trazado fijo de la ciudad ----------
/** Hueco del portón, en celdas. */
export const HUECO = { x0: 58, x1: 61 };
const CX = 960, CY = 640; // eje de la avenida y centro de la ciudad (px)

type Cara = { x: number; y: number; baja?: boolean };
// ---------- Muralla circular (óvalo en el lienzo de 60 × 40 celdas que crece hacia las parcelas compradas) ----------
/** Centro de la ciudad, en celdas, y radios base de la muralla exterior (A1, B1) y de la segunda muralla (A2, B2). */
const ECX = 60, ECY = 40;
const A1 = 50.8, B1 = 29.6, A2 = A1 + 4.6, B2 = B1 + 4.0;
const enHueco = (x: number, y: number) => y > ECY && x >= HUECO.x0 && x <= HUECO.x1;
/** Ángulo (grados, 0 = este, 90 = sur) del lote `id` alrededor de la fortaleza: coincide con el reparto del mapa (id % 8 · 45° + anillo · 22,5°). */
export const anguloLote = (id: number) => (id % 8) * 45 + Math.floor(id / 8) * 22.5;
/** Orden en que se reparten los lotes cuando solo se sabe cuántos hay: norte, sur, este, oeste y luego las diagonales. */
const ORDEN_CANON = [6, 2, 0, 4, 7, 3, 1, 5];
/** Lotes comprados: una lista de ids (0–15) o solo la cantidad (se reparte en el orden canónico). */
export function idsDe(lotes: number | number[] | undefined): number[] {
  if (Array.isArray(lotes)) return [...new Set(lotes.filter((i) => Number.isInteger(i) && i >= 0 && i < 16))].sort((p, q) => p - q);
  return ORDEN_CANON.slice(0, Math.max(0, Math.min(BARRIOS_MAX, Math.floor(lotes ?? 0) || 0))).sort((p, q) => p - q);
}
const NOMBRE_DIR = ["este", "sureste", "sur", "suroeste", "oeste", "noroeste", "norte", "noreste"];
/** Hacia dónde conviene comprar la próxima parcela: la primera dirección libre en el orden norte, sur, este, oeste y diagonales. */
export function direccionSugerida(lotes: number | number[]): string | null {
  const ya = idsDe(lotes);
  const id = ORDEN_CANON.find((d) => !ya.includes(d) && !ya.includes(d + 8));
  return id === undefined ? null : NOMBRE_DIR[id];
}
const difAng = (p: number, q: number) => { const d = Math.abs(((p - q) % 360 + 540) % 360 - 180); return d; };
const EMPUJE = 0.065, TOPE = 1.07;

type Geometria = {
  /** Factor de crecimiento de la frontera en un ángulo (1 = sin parcelas). */
  m: (ang: number) => number;
  dentro: (x: number, y: number, a: number, b: number) => boolean;
  ANILLO: C[]; ANILLO_PIEDRA: C[]; ANILLO2: C[]; ANILLO_FOSO: C[];
  /** Celdas de agua bajo el puente del portón (el foso las cruza justo donde está el hueco). */
  fosoPuerta: C[];
  yPorton: number;
  torres: { x: number; y: number; papel: "esquina" | "lado" | "porton" | "norte" }[];
  /** Punto (px) a `da`/`db` celdas (semiejes x/y) fuera del contorno de la muralla, en el ángulo dado (0° = este, 90° = sur). */
  punto2: (ang: number, da: number, db: number) => [number, number];
  /** Torres extra a lo largo del contorno que ganan las parcelas compradas (con el óvalo base no hay). */
  torresExt: { x: number; y: number }[];
  /** Territorio real (unión de óvalo y parcelas); null mientras no haya parcelas. */
  T: Territorio | null;
};
/** Factor de crecimiento de la frontera en un ángulo (grados) para unas parcelas dadas. */
export const crecimientoEn = (ang: number, lotes: number | number[]) => geometria(idsDe(lotes)).m(ang);
const GEO = new Map<string, Geometria>();
/**
 * Geometría de la muralla cuando hay parcelas: el óvalo deja de ser una elipse y pasa a ser el CONTORNO del territorio real (unión del
 * óvalo base y de las parcelas). Todas las coronas (adarve, 2ª muralla, foso) son desplazamientos de ese contorno.
 */
function geometriaUnion(T: Territorio): Geometria {
  const hueco = (x: number, y: number) => enHueco(x, y);
  const rUlt = (ang: number) => radioContorno(T, ang);
  const ratio = Array.from({ length: 360 }, (_, a) => Math.max(1, rUlt(a) / radioOvalo(a)));
  const m = (ang: number) => ratio[((Math.round(ang) % 360) + 360) % 360];
  const dentro = (x: number, y: number, a: number, b: number) => dentroDesp(T, x, y, (A1 - a + (B1 - b)) / 2);
  const anillo = (aExt: number, bExt: number, grosor: number): C[] => corona(T, (aExt - A1 + (bExt - B1)) / 2, grosor, hueco) as C[];
  const ANILLO_PIEDRA = anillo(A1, B1, 3.4);
  const punto = (ang: number, off: number): [number, number] => {
    const r = (ang * Math.PI) / 180, d = Math.max(1, rUlt(ang) + off);
    return [CX + Math.cos(r) * d * CELDA, CY + Math.sin(r) * d * CELDA];
  };
  const torres = TORRES_ANG.map(({ ang, papel }) => {
    const [x, y] = punto(ang, -1);
    return { x: Math.round(x / CELDA - 0.5), y: Math.round(y / CELDA - 0.5), papel };
  });
  // Torres del contorno nuevo: una cada ~26 celdas de perímetro en los tramos que no son óvalo base, sobre los vértices más salientes.
  const torresExt: { x: number; y: number }[] = [];
  const cand: { a: number; x: number; y: number; r: number }[] = [];
  for (let a = 0; a < 360; a += 2) { const r = rUlt(a); if (r > radioOvalo(a) * 1.12) { const [x, y] = punto(a, -1); cand.push({ a, x, y, r }); } }
  let ultimo: { x: number; y: number } | null = null;
  for (const q of cand) {
    if (ultimo && Math.hypot(q.x - ultimo.x, q.y - ultimo.y) < 26 * CELDA) continue;
    if (torres.some((t) => Math.hypot(t.x * CELDA - q.x, t.y * CELDA - q.y) < 16 * CELDA)) continue;
    torresExt.push({ x: Math.round(q.x / CELDA - 0.5), y: Math.round(q.y / CELDA - 0.5) });
    ultimo = q;
  }
  // Portón: sobre la avenida, en la fila más al sur del adarve de piedra en la franja de la avenida.
  let yMax = 0;
  for (const [x, y] of ANILLO_PIEDRA) if (x >= HUECO.x0 - 6 && x <= HUECO.x1 + 6) yMax = Math.max(yMax, y);
  const fosoPuerta: C[] = [];
  for (let y = ECY + 1; y < T.y0 + T.h; y++) for (let x = HUECO.x0; x <= HUECO.x1; x++) if (dentroDesp(T, x, y, -2) && !dentroDesp(T, x, y, 0)) fosoPuerta.push([x, y]);
  return {
    m, dentro, ANILLO: anillo(A1, B1, 1), ANILLO_PIEDRA, ANILLO2: anillo(A2, B2, 2.4), ANILLO_FOSO: anillo(A1 + 2, B1 + 2, 2),
    fosoPuerta, yPorton: (yMax + 1) * CELDA, torres,
    punto2: (ang, da, db) => punto(ang, (da + db) / 2), torresExt, T,
  };
}

function geometria(ids: number[], T: Territorio | null = null, claveT = ""): Geometria {
  const clave = ids.join(",") + claveT;
  const hit = GEO.get(clave);
  if (hit) return hit;
  if (T && ids.length) {
    const g = geometriaUnion(T);
    GEO.set(clave, g);
    if (GEO.size > 40) GEO.delete(GEO.keys().next().value as string);
    return g;
  }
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
  const ANILLO_PIEDRA = anillo(A1, B1, 3.4);
  const torres = TORRES_ANG.map(({ ang, papel }) => {
    const r = (ang * Math.PI) / 180, f = m(ang);
    return { x: Math.round(ECX + (A1 - 1) * f * Math.cos(r) - 0.5), y: Math.round(ECY + (B1 - 1) * f * Math.sin(r) - 0.5), papel };
  });
  const g: Geometria = {
    m, dentro, ANILLO: anillo(A1, B1, 1), ANILLO_PIEDRA, ANILLO2: anillo(A2, B2, 2.4), ANILLO_FOSO: anillo(A1 + 2, B1 + 2, 2),
    fosoPuerta: rect(HUECO.x0, 0, HUECO.x1, FILAS - 1).filter(([x, y]) => y > ECY && dentro(x, y, A1 + 2, B1 + 2) && !dentro(x, y, A1, B1)),
    yPorton: (Math.max(...ANILLO_PIEDRA.map(([, y]) => y)) + 1) * CELDA, torres,
    punto2: (ang, da, db) => { const r = (ang * Math.PI) / 180, f = m(ang); return [CX + (A1 + da) * CELDA * f * Math.cos(r), CY + (B1 + db) * CELDA * f * Math.sin(r)]; },
    torresExt: [], T: null,
  };
  GEO.set(clave, g);
  if (GEO.size > 40) GEO.delete(GEO.keys().next().value as string);
  return g;
}
/**
 * Orientación Pixor según la tangente del anillo en pantalla (y hacia abajo): casi horizontal → sur (de frente), casi vertical → este (de perfil),
 * y las dos pendientes intermedias usan las vistas diagonales de la hoja de 8 orientaciones ("\\" → noreste, "/" → sureste), para que las curvas
 * del óvalo no se vean como escalones de cajas cardinales.
 */
function ladoPorTangente(dx: number, dy: number): "sur" | "este" | "noreste" | "sureste" {
  let a = (Math.atan2(dy, dx) * 180) / Math.PI; if (a < 0) a += 180; if (a >= 180) a -= 180;
  if (a < 24 || a >= 156) return "sur";
  if (a >= 66 && a < 114) return "este";
  return a < 90 ? "noreste" : "sureste";
}
/**
 * Segmentos Pixor de la muralla sobre la trayectoria central del anillo (px). Cada tramo elige la vista cardinal más próxima a su
 * tangente (sur para lo horizontal, este para lo vertical); el tamaño del módulo crece con el nivel (32 → 48 → 64).
 * Se avanza por distancia real recorrida, así que el módulo nunca se deforma ni se repite sin separación.
 */
export type TramoMuro = { id: string; x: number; y: number; vertical: boolean };
function tramosMuralla(G: Geometria, nivel: number, progreso: number, yPortonPx: number): TramoMuro[] {
  const tam = nivel >= 20 ? 64 : nivel >= 10 ? 48 : 32;
  const vis = { 32: { w: 22, h: 26 }, 48: { w: 32, h: 40 }, 64: { w: 44, h: 54 } }[tam];
  const punto = (ang: number): [number, number] => {
    const r = (ang * Math.PI) / 180, f = G.m(ang);
    return [CX + (A1 - 1.4) * CELDA * f * Math.cos(r), CY + (B1 - 1.4) * CELDA * f * Math.sin(r)];
  };
  const out: TramoMuro[] = [];
  let ult: [number, number] | null = null;
  for (let a = 90; a < 450; a += 0.5) {
    const ang = a % 360;
    if (((a - 90) / 360) > progreso) break;
    const [x, y] = punto(ang), [x1, y1] = punto(ang - 0.6), [x2, y2] = punto(ang + 0.6);
    const lado = ladoPorTangente(x2 - x1, y2 - y1), vertical = lado === "este";
    if (Math.abs(x - CX) < 34 && y > CY && y > yPortonPx - 48) continue; // hueco del portón
    const paso = vertical ? vis.h * 0.72 : lado === "sur" ? vis.w - 2 : vis.w * 0.78;
    if (ult && Math.hypot(x - ult[0], y - ult[1]) < paso) continue;
    ult = [x, y];
    out.push({ id: `x:castle-wall:${tam}:${lado}`, x: Math.round(x), y: Math.round(y + vis.h / 2), vertical });
  }
  return out;
}

/**
 * Módulos Pixor sobre un óvalo cualquiera (semiejes en celdas): se usa para la segunda muralla, que va con el módulo `battlement`.
 * Mismo criterio que `tramosMuralla`: paso por distancia real, vista cardinal según la tangente y hueco del portón.
 */
function tramosAnillo(G: Geometria, a: number, b: number, pieza: "battlement" | "castle-wall", tam: 32 | 48 | 64, yPortonPx: number): TramoMuro[] {
  const vis = { 32: { w: 24, h: 14 }, 48: { w: 36, h: 20 }, 64: { w: 50, h: 26 } }[tam];
  const punto = (ang: number): [number, number] => { const r = (ang * Math.PI) / 180, f = G.m(ang); return [CX + a * CELDA * f * Math.cos(r), CY + b * CELDA * f * Math.sin(r)]; };
  const out: TramoMuro[] = [];
  let ult: [number, number] | null = null;
  for (let ang = 90; ang < 450; ang += 0.5) {
    const [x, y] = punto(ang % 360), [x1, y1] = punto((ang - 0.6) % 360), [x2, y2] = punto((ang + 0.6) % 360);
    const lado = ladoPorTangente(x2 - x1, y2 - y1), vertical = lado === "este";
    if (Math.abs(x - CX) < 40 && y > CY && y > yPortonPx - 48) continue;
    const paso = vertical ? vis.h * 1.5 : lado === "sur" ? vis.w - 2 : vis.w * 0.8;
    if (ult && Math.hypot(x - ult[0], y - ult[1]) < paso) continue;
    ult = [x, y];
    out.push({ id: `x:${pieza}:${tam}:${lado}`, x: Math.round(x), y: Math.round(y + vis.h / 2), vertical });
  }
  return out;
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
  const { muro, ronda } = capasMuro(usadas, set);
  return { oscuro, caras, masa: usadas, muro, ronda, contrafuertes, antorchas, d };
}

/**
 * 6.1: separa la masa en muro (las 2 capas más cercanas al exterior, ≈ 32 px de grosor) y camino de ronda (lo que queda por dentro).
 * El exterior es todo lo que se alcanza desde fuera de la caja sin cruzar el muro ni el hueco del portón (que se sella: por él no se "entra").
 * Un muro a medio construir (arco abierto) deja pasar el exterior por dentro: entonces toda la masa cuenta como muro.
 */
const TAM_MURO = 2;
function capasMuro(usadas: C[], set: Set<string>): { muro: C[]; ronda: C[] } {
  if (!usadas.length) return { muro: [], ronda: [] };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of usadas) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  x0 -= 2; y0 -= 2; x1 += 2; y1 += 2;
  const W = x1 - x0 + 1, H = y1 - y0 + 1, id = (x: number, y: number) => (y - y0) * W + (x - x0);
  const fuera = new Uint8Array(W * H), pila: number[] = [];
  const libre = (x: number, y: number) => !set.has(`${x},${y}`) && !enHueco(x, y);
  for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) if (libre(x, y) && !fuera[id(x, y)]) { fuera[id(x, y)] = 1; pila.push(x, y); }
  for (let y = y0; y <= y1; y++) for (const x of [x0, x1]) if (libre(x, y) && !fuera[id(x, y)]) { fuera[id(x, y)] = 1; pila.push(x, y); }
  while (pila.length) {
    const y = pila.pop()!, x = pila.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx < x0 || nx > x1 || ny < y0 || ny > y1 || fuera[id(nx, ny)] || !libre(nx, ny)) continue;
      fuera[id(nx, ny)] = 1; pila.push(nx, ny);
    }
  }
  const capa = new Map<string, number>(), cola: C[] = [];
  for (const [x, y] of usadas) {
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => x + dx >= x0 && x + dx <= x1 && y + dy >= y0 && y + dy <= y1 && fuera[id(x + dx, y + dy)])) { capa.set(`${x},${y}`, 0); cola.push([x, y]); }
  }
  for (let i = 0; i < cola.length; i++) {
    const [x, y] = cola[i], c = capa.get(`${x},${y}`)!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const kk = `${x + dx},${y + dy}`; if (set.has(kk) && !capa.has(kk)) { capa.set(kk, c + 1); cola.push([x + dx, y + dy]); } }
  }
  const muro: C[] = [], ronda: C[] = [];
  for (const q of usadas) ((capa.get(`${q[0]},${q[1]}`) ?? 0) < TAM_MURO ? muro : ronda).push(q);
  return { muro, ronda };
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

// Casillas de vivienda (centro x, base y), en orden de llenado: salen del planificador urbano (ciudad.ts), que valida cada huella.
const CASAS = casasPlan();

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
/** Dos columnas de puntos a ambos lados de una calle vertical (la avenida del portón, por ejemplo): nunca sobre el camino. */
function flancos(xi: number, xd: number, y: number, dy: number): C[] {
  return Array.from({ length: 40 }, (_, i) => [i % 2 ? xd : xi, y + Math.floor(i / 2) * dy] as C);
}
/** Puntos repartidos sobre un tramo recto (bulevares, anillo de la ciudadela). */
function tramo(x0: number, y0: number, x1: number, y1: number, n = 40): C[] {
  return Array.from({ length: n }, (_, i) => [Math.round(x0 + ((x1 - x0) * i) / Math.max(1, n - 1)), Math.round(y0 + ((y1 - y0) * i) / Math.max(1, n - 1))] as C);
}
const SLOTS_MEJORA: Record<string, C[]> = {
  porton: flancos(CX - 58, CX + 58, 980, 6),
  vigia: grid40(1440, 330, 8, 22, 22),
  salon: ring40(CX, 668, 118, 96),
  jardines: ring40(CX, 906, 200, 38),
  estandartes: [...tramo(420, 626, 620, 626, 14), ...tramo(1320, 626, 1620, 626, 14), ...tramo(720, 426, 1200, 426, 12)],
  // La biblioteca reparte sus piezas en dos grupos simétricos, en los prados a los lados de la plaza cultural.
  biblioteca: Array.from({ length: 40 }, (_, i) => (i % 2 ? grid40(1192, 296, 5, 14, 14) : grid40(656, 296, 5, 14, 14))[Math.floor(i / 2)]),
  cuartel: grid40(1336, 846, 7, 20, 14),
  herreria: grid40(1320, 520, 8, 22, 12),
  establos: grid40(1530, 690, 5, 20, 12),
  almacen: grid40(420, 500, 9, 22, 8),
};

/** Añade una pieza física por cada nivel comprado, sin saltos entre hitos. */
const CACHE = new Map<string, Capital>();

/** Contexto territorial del clan: su plaza en el mundo (da la forma real de las parcelas) y su nivel (da la escala del mapa). */
export type OpTerritorio = { plaza?: Plaza; nivelClan?: number };
export function claveCapital(niveles: Record<string, number>, lotes: number | number[], op: OpTerritorio = {}) {
  const k = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"].map((q) => nv(niveles[q])).join(".");
  const ids = idsDe(lotes);
  // Sin parcelas el territorio no depende de la plaza ni del nivel del clan: la clave se queda como siempre.
  const estilo = op.plaza ? `~${hash32(Math.round(op.plaza.x), Math.round(op.plaza.y), 611) % 8}` : "";
  return ids.length ? `${k}|${ids.join(",")}|${territorioClave(op)}${estilo}` : `${k}|${estilo}`;
}
const territorioClave = (op: OpTerritorio) => `${Math.round(op.plaza?.x ?? 5000)},${Math.round(op.plaza?.y ?? 5000)}:${Math.max(1, Math.min(40, Math.floor(op.nivelClan ?? 20)))}`;

/** Calcula (y guarda) la capital para estos niveles. Mismos niveles → mismo objeto: nada se recalcula por cuadro. */
export function capitalDe(niveles: Record<string, number>, lotes: number | number[] = 0, op: OpTerritorio = {}): Capital {
  const clave = claveCapital(niveles, lotes, op);
  const hecha = CACHE.get(clave);
  if (hecha) return hecha;
  const c = construir(niveles, idsDe(lotes), clave, op);
  if (CACHE.size > 40) CACHE.delete(CACHE.keys().next().value as string);
  CACHE.set(clave, c);
  return c;
}

function construir(niveles: Record<string, number>, ids: number[], clave: string, op: OpTerritorio = {}): Capital {
  const n = (k: string) => nv(niveles[k]);
  /** 6.1: identidad estable del reino (0–7), derivada de su plaza en el mundo; sin plaza es el estilo 0. */
  const estiloReino = op.plaza ? hash32(Math.round(op.plaza.x), Math.round(op.plaza.y), 611) % 8 : 0;
  const suma = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"].reduce((a, k) => a + n(k), 0);
  const era = eraDe(suma);
  const p = suma / (12 * NIVEL_MAX);
  const barrios = Math.min(BARRIOS_MAX, ids.length);
  // 6.0: con parcelas el perímetro es el contorno del territorio real; sin parcelas es el óvalo base de siempre.
  const T = ids.length ? territorioDe(ids, Math.max(1, Math.min(40, Math.floor(op.nivelClan ?? 20))), op.plaza) : null;
  const G = geometria(ids, T, T ? `|${territorioClave(op)}` : "");
  const { ANILLO, ANILLO_PIEDRA, ANILLO2, ANILLO_FOSO } = G;
  const YPORTON = G.yPorton;
  /** Puntos del anillo de la muralla según su ángulo, ya con el crecimiento por parcelas (px). */
  const enAro = (ang: number): [number, number] => { const [x, y] = G.punto2(ang, -1, -1); return [Math.round(x), Math.round(y)]; };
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
  const bloques: Bloque[] = [];
  const npcs: Npc[] = [];
  const fauna: Animal[] = [];
  let ocultas = 0, casiLleno = false, ajustados = 0;
  // La cara sur de la muralla interior ocupa 512–544: nada de los distritos interiores puede quedar pisándola.
  const o = (id: string, x: number, y: number, d: Distrito, extra: Partial<Obj> = {}) => {
    let yy = y;
    let xx = x;
    // Dentro de la ciudad nada se apoya sobre la muralla circular: lo que cae fuera del anillo interior se acerca al centro.
    if (d !== "defensa" && d !== "arrabal" && d !== "campo" && d !== "agricola" && d !== "barrio" && d !== "ecuestre") {
      const ia = (A1 - 2.4) * CELDA, ib = (B1 - 2.4) * CELDA;
      const dx = xx - ECX * CELDA, dy = yy - 10 - ECY * CELDA;
      // Siempre contra el óvalo base: comprar terreno nunca mueve lo ya construido.
      const u = (dx / ia) ** 2 + (dy / ib) ** 2;
      if (u > 0.8801) { if (!extra.mejora) { ajustados++; } const f = Math.sqrt(0.88 / u); xx = Math.round(ECX * CELDA + (xx - ECX * CELDA) * f); yy = Math.round(ECY * CELDA + (yy - 10 - ECY * CELDA) * f + 10); }
    }
    // Dos niveles de una misma estructura nunca comparten sitio: si el ajuste los junta, el segundo se corre un poco.
    if (extra.mejora) while (objs.some((q) => q.mejora?.estructura === extra.mejora!.estructura && q.x === xx && q.y === yy)) { xx -= 5; yy -= 3; }
    objs.push({ id, x: xx, y: yy, d, ...extra });
  };
  /** Coloca una composición de la biblioteca (`composiciones.ts`): cada capa pasa por `o()` y hereda sus ajustes al óvalo. */
  const pon = (nombre: Parameters<typeof componer>[0], x: number, y: number, d: Distrito, ...clave: number[]) => {
    for (const c of componer(nombre, x, y, ...clave).objs) o(c.id, c.x, c.y, d, { ...(c.e ? { e: c.e } : {}), ...(c.espejo ? { espejo: true } : {}), ...(c.fn ? { fn: c.fn } : {}) });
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
      const e = id.includes("brazier") ? 1 : id.includes("flag_banner") ? 0.30 : id.includes("lamp_post") ? 0.34
        : id.includes("fireplace") || id.includes("cart") || id.includes("bookshelf") || id.includes("table_round") ? 0.38
        : id.startsWith("k:") ? 0.78 : escala;
      o(id, x, y, distrito, { e, mejora: { estructura, nivel: i + 1 } });
    }
  };

  // ---------------- Calles ----------------
  // Avenida del portón a la plaza real, anillo alrededor de la ciudadela y bulevar este-oeste. Ver ciudad.ts.
  const piedra = era >= 3;
  const calle = (celdas: C[]) => suelos.push({ id: piedra ? "camino_adoquin" : "tierra", celdas });
  const rr = (q: { x0: number; y0: number; x1: number; y1: number }) => rect(q.x0, q.y0, q.x1, q.y1);
  const nobles = n("salon") >= 25;
  const avenida = CALLES.avenida(YPORTON);
  suelos.push({ id: nobles ? "camino_losas" : piedra ? "camino_adoquin" : "tierra", celdas: rr(avenida) });
  const hayPlaza = suma >= 6 || n("jardines") >= 1;
  // Mientras la ciudad es de tierra la plaza es solo una explanada; con las calles de piedra ocupa toda la plaza real.
  // 5.0: cada material tiene su función. Calles = adoquín; avenida y paseos = losas; PLAZA REAL = espiga de ladrillo (nobles) o losas; patio del castillo = ladrillo real.
  if (hayPlaza) suelos.push({ id: nobles ? "camino_ladrillo" : piedra ? "camino_losas" : "tierra", celdas: piedra ? [...redondo(47, 51, 72, 60), ...rect(PLAZA_REAL.x0 + 3, 63 - 3, PLAZA_REAL.x1 - 3, 62)] : redondo(52, 52, 67, 58) });
  if (suma >= 10) for (const q of CALLES.bulevar) calle(rr(q));
  // El anillo vial rodea la ciudadela: solo existe cuando el salón ya levantó el recinto (antes rodearía un solar vacío).
  if (suma >= 24 && n("salon") >= 17) for (const q of CALLES.anillo) calle(rr(q));
  // Camino de ronda: franja de tierra batida a lo largo del interior de la muralla; une los extremos de las calles de barrio y del bulevar
  // y deja de ser "césped sin función". Se interrumpe en el hueco del portón. Aparece con la muralla de piedra.
  if (suma >= 30 && era >= 3) {
    const ronda: C[] = [];
    for (let y = T ? T.y0 : 0; y < (T ? T.y0 + T.h : FILAS); y++) for (let x = T ? T.x0 : 0; x < (T ? T.x0 + T.w : COLS); x++) {
      if (T) { if (!dentroDesp(T, x, y, 3.4) || dentroDesp(T, x, y, 4.4)) continue; }
      else {
        const dx = (x + 0.5 - ECX) / (A1 - 2.4), dy = (y + 0.5 - 0.6 - ECY) / (B1 - 2.4), u = dx * dx + dy * dy;
        if (u < 0.915 || u > 0.955) continue;
      }
      if (y > ECY && x >= HUECO.x0 - 1 && x <= HUECO.x1 + 1) continue;
      ronda.push([x, y]);
    }
    suelos.push({ id: "camino_hay", celdas: ronda });
  }
  // 6.2: el antiguo "huerto comunitario" del barrio oeste (cosecha junto al bulevar y las casas) es ahora un JARDÍN: césped cuidado con flores,
  // un banco y un pozo. Los cultivos solo existen en las parcelas agrícolas (extension.ts).
  if (suma >= 18) {
    suelos.push({ id: "jardin", celdas: rect(17, 41, 21, 44) });
    o("v:village-flower-bed", px(19) + 8, px(43), "residencial"); o("m:banco_1", px(22) + 6, px(42) + 8, "residencial");
    o("v:village-flower-bed", px(18), px(43), "residencial");
    o("m:arbusto_2", px(18) + 6, px(41) + 8, "residencial", { e: 0.72 });
    o("m:arbusto_5", px(21) - 4, px(41) + 8, "residencial", { e: 0.72 });
    o("m:pozo_hay", px(22) + 30, px(45), "residencial", { e: 0.7 });
  }
  // Calles de barrio: tierra batida de Fan-tasy (Tileset_Road), distinta de las avenidas de piedra. Con cruces señalizados.
  if (suma >= 20) for (const [sx, sy, esp, nom] of [[428, 624, false, "m:letrero_1"], [1494, 624, true, "m:letrero_2"]] as const) o(nom, sx, sy, "residencial", { e: 0.9, espejo: esp });
  // Arcos de distrito sobre el bulevar, donde entra al anillo de la ciudadela (no son portones del territorio: el único portón es el sur).
  if (suma >= 24 && n("salon") >= 17) { o("m:arco_distrito", 656, 664, "plaza", { e: 0.62 }); o("m:arco_distrito", 1264, 664, "plaza", { e: 0.62 }); }

  // ---------------- Campamento fundacional ----------------
  // Todo clan nuevo empieza con un campamento vivo en el centro de la ciudad; las casas lo van reemplazando a medida que el reino crece.
  if (suma < 14) {
    const carpas = suma < 5 ? 2 : suma < 9 ? 3 : 4;
    const lugares: [string, number, number][] = [["k:tent_command", CX - 92, 650], ["k:tent_soldier", CX + 88, 656], ["k:tent_supply", CX - 70, 724], ["k:tent_soldier", CX + 72, 730]];
    lugares.slice(0, carpas).forEach(([id, x, y]) => o(id, x, y, "plaza", { e: 1.5 }));
    o("v:village-campfire", CX - 8, 676, "plaza", { anim: "fuego" });
    o("a:stump", CX - 38, 686, "plaza"); o("a:stump", CX + 24, 690, "plaza"); o("a:log_pile", CX + 118, 686, "plaza");
    o("a:notice_board", CX + 10, 628, "plaza"); o("a:barrel_water", CX - 124, 692, "plaza"); o("a:hay_bale", CX + 134, 740, "plaza"); o("a:woodpile", CX - 128, 750, "plaza");
    if (suma >= 2) { o("a:crate", CX - 100, 760, "plaza"); o("a:sack_grain", CX + 100, 766, "plaza"); }
  }

  // ---------------- Castillo (Salón del trono) ----------------
  // La ciudadela ocupa el centro geométrico y crece por etapas acumulativas: fogata, cabaña, casa mayor, torreón de piedra, recinto
  // con torres y, por último, palacio-fortaleza con pabellones. Sin interiores: todo lo que se ve es fachada, patio y torres.
  const s = n("salon");
  const KY = 716; // pie del torreón dentro del patio
  /** Línea recta de módulos Pixor (muralla de la ciudadela): mismo criterio de paso que la muralla exterior. */
  const lineaMuro = (ax: number, ay: number, bx: number, by: number, tam: 48 | 64, hueco?: [number, number]) => {
    const vis = { 48: { w: 32, h: 40 }, 64: { w: 44, h: 54 } }[tam];
    const vert = ax === bx;
    const paso = vert ? vis.h * 0.72 : vis.w - 2;
    const k = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / paso));
    for (let i = 0; i <= k; i++) {
      const x = ax + ((bx - ax) * i) / k, y = ay + ((by - ay) * i) / k;
      if (hueco && x > hueco[0] && x < hueco[1]) continue;
      o(`x:castle-wall:${tam}:${vert ? "este" : "sur"}`, Math.round(x), Math.round(y + vis.h / 2), "castillo");
    }
  };
  if (s === 0) {
    o("d:sv:campfire", CX, 656, "castillo", { e: 0.72 });
  } else if (s < 9) {
    o(s >= 5 ? "v:village-cottage-a" : "v:village-cottage-b", CX, 672, "castillo", { fn: "edificio_publico" });
    o("d:sv:campfire", CX + 40, 682, "castillo", { e: 0.68 });
    if (s >= 3) { o("v:village-lamppost-32", CX - 34, 680, "castillo"); o("v:village-lamppost-32", CX + 34, 680, "castillo"); }
  } else if (s < 17) {
    o("v:village-tavern", CX, 676, "castillo");
    // Corral de la hospedería: una cerca baja con una sola entrada al sur delimita el solar de la futura ciudadela.
    if (s >= 9) {
      for (let x = CX - 108; x <= CX + 108; x += 24) { o("v:village-fence-section", x, 628, "castillo"); if (Math.abs(x - CX) > 30) o("v:village-fence-section", x, 748, "castillo"); }
      for (let y = 652; y <= 724; y += 24) { o("v:village-fence-section", CX - 108, y, "castillo"); o("v:village-fence-section", CX + 108, y, "castillo"); }
    }
    o("bandera", CX + 40, 642, "castillo", { anim: "bandera" });
    o("v:village-lamppost-32", CX - 42, 684, "castillo"); o("v:village-lamppost-32", CX + 42, 684, "castillo");
  } else {
    const oscuro = s >= 33 || (estiloReino === 5 && s >= 25);   // el estilo militar usa piedra oscura desde el salón 25
    const conRecinto = s >= 17;
    const { x0, y0, x1, y1 } = CIUDADELA;
    const jj = n("jardines");
    // Patio de armas empedrado con adoquín; la losa tallada marca el eje ceremonial (torreón → entrada → plaza real).
    // 4.1: el patio ya no es una plataforma de adoquín de lado a lado. Se pavimenta solo el eje procesional (portón → torre del homenaje),
    // el patio de armas redondeado delante del torreón y una terraza ceremonial bajo el palacio; los costados quedan como jardines reales.
    suelos.push({ id: "camino_adoquin", celdas: conRecinto ? rect(57, y0 + 1, 62, y1 - 1) : rect(55, 36, 64, 46) });
    // 4.4: terraza del palacio y patio de armas en ladrillo de castle-02 (kit cenital de ladrillo rosado, píxel 1:1): otro material
    // distinto del adoquín gris del eje procesional y de la plaza real, y con función (la terraza bajo el palacio, el patio de armas).
    if (conRecinto && piedra) suelos.push({ id: "ladrillo_real", celdas: [...redondo(50, 40, 69, y1 - 1), ...redondo(54, 30, 65, 35)].filter(([x]) => x < 57 || x > 62) });
    else if (conRecinto) suelos.push({ id: "camino_adoquin", celdas: [...redondo(50, 40, 69, y1 - 1), ...redondo(54, 30, 65, 35)] });
    if (conRecinto) {
      suelos.push({ id: "camino_losas", celdas: [...redondo(53, 34, 66, 46), ...rect(ENTRADA_CIUDADELA.x0, 47, ENTRADA_CIUDADELA.x1, ENTRADA_CIUDADELA.y)] });
      // Primera muralla: el recinto de la ciudadela, con módulos Pixor y un único hueco hacia la plaza real.
      const tam = oscuro ? 64 : 48;
      const L = px(x0) + 8, R = px(x1 + 1) - 8, T = px(y0) + 8, Bt = px(y1 + 1) - 8;
      lineaMuro(L, T, R, T, tam); lineaMuro(L, Bt, R, Bt, tam, [px(ENTRADA_CIUDADELA.x0), px(ENTRADA_CIUDADELA.x1 + 1)]);
      lineaMuro(L, T, L, Bt, tam); lineaMuro(R, T, R, Bt, tam);
      // Cuatro torres principales en las esquinas: cónicas de piedra; con el palacio-fortaleza (s ≥ 33) pasan a torres mayores.
      // Cuatro torres, cuatro arquitecturas: cónica mayor (NO), torre de vigilancia de madera (NE), cónica menor (SO) y bastión cuadrado almenado (SE).
      const esq: [number, number, string, number][] = oscuro
        ? [[x0, y0, "x:castle-tower:128", 0.95], [x1, y0, "x:watchtower:112", 1.05], [x0, y1, "x:castle-tower:64", 1.5], [x1, y1, "x:castle-wall:96:sur", 1.25]]
        : [[x0, y0, "x:castle-tower:64", 1.1], [x1, y0, "x:watchtower:64", 1.15], [x0, y1, "x:castle-tower:48", 1.4], [x1, y1, "x:castle-wall:96:sur", 1.0]];
      for (const [cx, cy, id, e] of esq) o(id, centro(cx), px(cy) + (id.includes("wall") ? 34 : id.includes("112") ? 26 : 20), "castillo", { e });
      // Entrada arquitectónica. Del recinto simple (17–20) a la puerta monumental con torres gemelas y arco (21+); con el palacio-fortaleza
      // (33+) la puerta se flanquea con dos torreones Pixor. Antes de la puerta de piedra: dos torreones bajos con pilares y estandartes.
      if (s >= 21) {
        o("m:puerta_ciudadela", CX, px(y1) + 34, "castillo", { e: oscuro ? 0.78 : 0.68 });
        if (oscuro) for (const sg of [-1, 1]) o("x:castle-tower:48", CX + sg * 104, px(y1) + 14, "castillo", { e: 1.3 });
      } else {
        o("x:castle-tower:48", px(ENTRADA_CIUDADELA.x0) - 8, px(y1) + 14, "castillo", { e: 1.1 });
        o("x:castle-tower:48", px(ENTRADA_CIUDADELA.x1 + 1) + 8, px(y1) + 14, "castillo", { e: 1.1 });
      }
      if (s >= 29) {
        for (const dx of [-84, 84]) o("k:pillar_marble", CX + dx, px(y1) + 30, "castillo");
        o("k:wall_banner_royal", CX - 84, px(y1) + 6, "castillo"); o("k:wall_banner_royal", CX + 84, px(y1) + 6, "castillo");
      }
      // Torre de vigilancia sobre el muro norte (techo de madera: otra silueta distinta a las torres cónicas y al torreón).
      if (s >= 29) o("x:watchtower:64", CX, T + 22, "castillo", { e: 1.05 });
      // Banderas del muro norte y fuentes de luz del patio.
      if (s >= 25) for (const dx of [-96, 96]) o("k:wall_banner_royal", CX + dx, T + 26, "castillo");
      // Patio de armas: filas de estandartes y pilares a los lados del eje, sin invadir el eje ceremonial.
      if (s >= 27) for (const dx of [-62, 62]) for (const y of [740, 776]) o("k:pillar_marble", CX + dx, y, "castillo");
      if (s >= 31) { o("k:war_drum", CX - 118, 780, "castillo", { e: 1.2 }); o("k:war_drum", CX + 118, 780, "castillo", { e: 1.2, espejo: true }); }
    }
    // 6.1: PALACIO. Con el salón en nivel 25 o más la ciudadela ya no se resuelve con un único torreón escalado: es un conjunto de cuerpos de
    // piedra con almenas (cuerpo principal y dos alas), una torre del homenaje que domina, torres redondas y cuadradas de alturas distintas
    // con tejados, y la casa de guardia como fachada. Todo se apoya en celdas y tiene huella de colisión (bloques).
    if (s >= 25) {
      const mat: Material = oscuro ? "dark" : "light";
      // 6.1: cada estilo de reino (8) tiene su paleta de tejados y su composición de torres; todo sale del id persistente del clan.
      const PALETAS: readonly (readonly ("blue" | "red" | "green" | "slate")[])[] = [["slate", "blue", "slate", "red"], ["blue", "blue", "red", "green"], ["red", "blue", "red", "blue"], ["green", "slate", "green", "red"], ["red", "red", "blue", "green"], ["slate", "slate", "red", "slate"], ["green", "green", "blue", "red"], ["blue", "red", "blue", "red"]];
      const tejado = (k: number) => PALETAS[estiloReino][k % 4];
      const cambia = estiloReino % 2 === 1;
      bloques.push({ x0: 55, y0: 39, x1: 64, y1: 43, perfil: 2, oscuro, d: "castillo" });
      bloques.push({ x0: 50, y0: 41, x1: 54, y1: 46, perfil: 3, oscuro, d: "castillo" }, { x0: 65, y0: 41, x1: 69, y1: 46, perfil: 3, oscuro, d: "castillo" });
      const alto = s >= 33 ? 4 : s >= 29 ? 3 : 2;
      const T = (forma: "round" | "square", pisos: number, techo: "blue" | "red" | "green" | "slate" | null, x: number, y: number) => o(idTorre({ forma, material: mat, pisos: Math.max(0, Math.min(4, pisos)), techo, puerta: false }), x, y, "castillo");
      T("square", alto + 1, tejado(1), CX, 676);                      // torre del homenaje (la más alta)
      T("round", alto - 1, tejado(0), 880, 708); T("round", alto - 1, tejado(0), 1040, 708);   // torres redondas de la fachada
      T("square", Math.max(1, alto - 2 + (estiloReino % 3 === 0 ? 1 : 0)), tejado(2), 880, 652); T("square", Math.max(1, alto - 2 + (estiloReino % 3 === 0 ? 1 : 0)), tejado(2), 1040, 652); // torres cuadradas traseras
      for (const sg of [-1, 1]) {
        T(cambia ? "square" : "round", 1 + (estiloReino === 1 ? 1 : 0), tejado(3), CX + sg * 160, 756);             // extremo de cada ala (según el estilo, redonda o cuadrada)
        T(cambia ? "round" : "square", 1, s >= 29 ? tejado(1) : null, CX + sg * 160, 664); // y su torre trasera de la otra forma
      }
      o("c:porton:" + (oscuro ? "dark" : "light") + ":entreabierto", CX, 716, "castillo", { fn: "otro" });   // casa de guardia = fachada del palacio
      for (const sg of [-1, 1]) o("k:wall_banner_royal", CX + sg * 52, 690, "castillo");
      if (estiloReino === 2 || estiloReino === 7) for (const sg of [-1, 1]) o("k:wall_banner_royal", CX + sg * 96, 690, "castillo");   // castillo ceremonial y noble: estandartes dobles
    } else if (s >= 17) {
      o("x:keep:64", CX, KY, "castillo", { e: 2 });
      o("x:castle-tower:48", CX - 84, KY + 4, "castillo", { e: 1.15 }); o("x:castle-tower:48", CX + 84, KY + 4, "castillo", { e: 1.15 });
    }
    // Jardines reales. Patio del palacio (norte del recinto): estanque con brocal, setos, flores y estatuas entre dos edificios anexos distintos
    // (cancillería y sala del consejo con escalinata). Patio de armas (sur): parterres a los lados del torreón. Prados del anillo: jardín geométrico.
    if (conRecinto && s >= 25) {
      o("m:casa_hay_4", CX - 176, 548, "castillo", { e: 0.52, fn: "edificio_publico" });
      o("m:casa_hay_3", CX + 168, 548, "castillo", { e: 0.46, fn: "edificio_publico" });
      for (const sg of [-1, 1]) o("x:knight-statue:48", CX + sg * 64, 552, "castillo", { e: 1, espejo: sg > 0 });
      // Muros interiores: separan el patio del palacio del patio de armas, con el torreón en medio.
      lineaMuro(px(x0) + 8, 572, CX - 172, 572, 48); lineaMuro(CX + 172, 572, px(x1 + 1) - 8, 572, 48);
    }
    if (conRecinto && jj >= 9) {
      suelos.push({ id: "camino_losas", celdas: rect(56, 29, 63, 32) });
      suelos.push({ id: "agua_hay", celdas: rect(57, 30, 62, 31) });
      [-96, -64, 64, 96].forEach((dx, k) => o(`m:arbusto_${[5, 7, 1, 3][k]}`, CX + dx, 528 + (k % 2) * 6, "castillo", { e: 0.9 }));
    }
    if (conRecinto && jj >= 13) for (const sg of [-1, 1]) { o("m:flores_rojas_a", CX + sg * 40, 520, "castillo"); o("m:flores_blancas_b", CX + sg * 118, 520, "castillo"); o("m:estandarte_purpura", CX + sg * 128, 556, "castillo", { e: 0.8 }); }
    // Estanque ornamental (agua de Fan-tasy) con brocal de losas en cada prado del anillo vial.
    if (jj >= 15) for (const [ox, oy] of [[43, 33], [75, 38]]) {
      suelos.push({ id: "camino_losas", celdas: rect(ox - 1, oy - 1, ox + 2, oy + 4) });
      suelos.push({ id: "agua_hay", celdas: rect(ox, oy, ox + 1, oy + 3) });
      o("m:banco_1", px(ox) - 2, px(oy + 5) + 2, "plaza", { e: 1.2 });
    }
    // Parterres del patio de armas (a los lados del torreón) y jardín geométrico de los prados exteriores (distintos a cada lado).
    for (const sg of [-1, 1]) {
      if (jj >= 5) for (const y of jj >= 21 ? [592, 616, 640, 664, 688, 712, 736, 760] : [600, 640, 680, 720]) o("v:village-flower-bed", CX + sg * 200, y, "plaza");
      if (jj >= 13) for (const y of [560, 784]) o("p:jardinera_topiario", CX + sg * 200, y, "plaza");
      if (jj >= 21) for (const y of [604, 700]) o("v:village-lamppost-32", CX + sg * 176, y, "plaza");
      if (jj >= 29) { o("v:village-oak-tree", CX + sg * 200, 540 + (sg > 0 ? 8 : 0), "plaza"); o("v:village-oak-tree", CX + sg * 200, 786, "plaza"); }
      if (jj >= 36) o("k:statue_queen", CX + sg * 200, 806, "plaza");
    }
    if (jj >= 9) {
      // Oeste: hileras de parterres con banco al sur; este: setos en cruz y una fuente de piedra: cada lado con su composición.
      for (const y of [612, 644, 676, 708]) o("v:village-flower-bed", 704, y, "plaza");
      o("m:banco_1", 704, 770, "plaza", { e: 1.2 });
      if (jj >= 17) o("m:farola_hay", 704, 590, "plaza", { e: 0.7 });
      for (const [k, y] of [[0, 560], [1, 600], [2, 640], [3, 680]] as const) o(`m:arbusto_${[2, 4, 6, 7][k]}`, 1216, y, "plaza", { e: 0.9 });
      if (jj >= 17) { o("m:farola_hay", 1216, 740, "plaza", { e: 0.7 }); o("m:banco_1", 1216, 784, "plaza", { e: 1.2, espejo: true }); }
      if (jj >= 25) for (const y of [600, 640, 680]) o("m:flores_blancas_c", 1196, y, "plaza");
    }
    // Banderas colgantes del clan flanqueando la escalinata de la ciudadela (heráldica 5.0).
    o("h:colgante", CX - 98, KY - 58, "castillo"); o("h:colgante", CX + 98, KY - 58, "castillo");
    if (conRecinto) {
      o("antorcha", CX - 34, KY + 22, "castillo", { anim: "antorcha" }); o("antorcha", CX + 34, KY + 22, "castillo", { anim: "antorcha" });
    } else {
      for (const dx of [-30, 26]) o("bandera", CX + dx, KY - 92, "castillo", { anim: "bandera" });
    }
    if (oscuro) { o("p:estatua_leon", CX - 70, 784, "castillo"); o("p:estatua_leon", CX + 70, 784, "castillo", { espejo: true }); }
  }

  // ---------------- Plaza real (Jardines) ----------------
  // Delante de la entrada de la ciudadela, entre el anillo de calles y la avenida del portón. Fuente al centro, estatuas con moderación.
  const j = n("jardines");
  if (j >= 9) o("k:castle_fountain", CX, 902, "plaza", { anim: "fuente", e: 1.1 });
  else if (j >= 1) o("k:royal_well", CX, 898, "plaza");
  if (j >= 9) for (const dx of [-120, 120]) o("k:planter_topiary", CX + dx, 880, "plaza", { e: 1.5 });
  if (j >= 25) {
    o("k:statue_queen", CX, 952, "plaza");
    for (const dx of [-150, 150]) o("k:planter_flowers", CX + dx, 872, "plaza", { e: 1.5 });
  }
  if (j >= 13) for (const dx of [-200, 200]) o("k:lantern_post", CX + dx, 930, "plaza");
  if (j >= 21 && n("salon") >= 25) for (const dx of [-84, 84]) { o("k:brazier_royal", CX + dx, KY + 34, "castillo"); o("k:torch_halo", CX + dx, KY + 14, "castillo"); }
  if (j >= 3) for (const dx of [-62, 62]) o("v:village-flower-bed", CX + dx, 914, "plaza");
  if (j >= 5) for (const dx of [-170, 170]) o("m:farola_hay", CX + dx, 904, "plaza", { e: 0.8 });
  // Una sola estatua de caballero Pixor en la plaza principal (las demás son de otro pack y más pequeñas).
  if (j >= 17) { o("m:banco_1", CX - 100, 954, "plaza", { e: 1.2 }); o("m:banco_1", CX + 100, 954, "plaza", { e: 1.2, espejo: true }); o("x:knight-statue:96", CX - 240, 944, "plaza", { e: 0.7 }); }
  if (suma >= 14) {
    o("d:sv:notice_board", CX + 250, 940, "plaza", { e: 0.62 });
    o("d:sv:flower_pot_red", CX - 200, 884, "plaza", { e: 0.78 });
    o("d:sv:flower_pot_yellow", CX + 200, 884, "plaza", { e: 0.78 });
  }
  // Plaza ceremonial: pilares y estandartes sobre el borde norte de la plaza, jardineras en hilera y un monumento al sur.
  if (s >= 25) {
    for (const dx of [-250, -170, 170, 250]) o("k:pillar_marble", CX + dx, 842, "plaza");
    for (const dx of [-210, 210]) o("k:wall_banner_royal", CX + dx, 826, "plaza");
  }
  if (j >= 20) for (const dx of [-250, 250]) { o("p:jardinera_topiario", CX + dx, 944, "plaza"); }
  // Pendones plateados (castle-01) en los postes de la plaza ceremonial.
  if (s >= 21) for (const dx of [-290, -118, 118, 290]) o("m:pendon_plata", CX + dx, 850, "plaza", { e: 0.5 });

  // ---------------- Distrito cultural (norte): biblioteca, jardines geométricos y plaza de monumentos ----------------
  // Ocupa el hueco entre el anillo norte y la muralla: la biblioteca al fondo, una plaza con losas delante y un parterre a cada lado.
  const b = n("biblioteca");
  if (b >= 1) {
    // La plaza cultural crece con la biblioteca: una explanada pequeña al principio y la plaza de losas completa con la iglesia.
    suelos.push({ id: "camino_losas", celdas: b >= 9 ? rect(50, 20, 69, 24) : rect(57, 21, 62, 23) });
    suelos.push({ id: "camino_adoquin", celdas: rect(58, 25, 61, 26) });
    if (b >= 9) o("v:village-church", CX, 326, "cultural", { e: b >= 25 ? 1.25 : 1 }); else o("v:village-cottage-a", CX, 322, "cultural", { fn: "edificio_publico" });
    if (b >= 5) { o("v:village-sign", CX - 70, 372, "cultural"); o("v:village-lamppost-32", CX - 96, 380, "cultural"); o("v:village-lamppost-32", CX + 96, 380, "cultural"); }
    if (b >= 13) for (const dx of [-48, 48]) o("k:pillar_marble", CX + dx, 392, "cultural");
    // Edificios administrativos a los lados de la plaza: cancillería (oeste) y tribunal con escalinata (este), distintos entre sí.
    if (b >= 21) { o("m:casa_hay_4", CX - 262, 346, "cultural", { e: 0.56, fn: "edificio_publico" }); o("m:casa_hay_3", CX + 262, 350, "cultural", { e: 0.44, fn: "edificio_publico" }); o("m:tablon", CX - 214, 392, "cultural", { e: 0.8 }); }
    // Estandartes púrpura de la biblioteca y setos bajos que cierran la plaza por el oeste y el este.
    if (b >= 9) for (const dx of [-132, 132]) o("m:estandarte_purpura", CX + dx, 400, "cultural", { e: 0.9 });
    if (b >= 21) for (const sg of [-1, 1]) [0, 1, 2].forEach((k) => o(`m:arbusto_${[5, 7, 1][k]}`, CX + sg * (236 + k * 26), 330 + (k % 2) * 8, "cultural", { e: 0.9 }));
    if (b >= 17) {
      for (const sg of [-1, 1]) {
        o("k:bookshelf_1", CX + sg * 112, 340, "cultural");
        o("k:planter_herbs", CX + sg * 140, 364, "cultural");
        // Parterres: tres hileras de flores animadas de Fan-tasy (rojas y blancas alternadas según el puesto, sin azar).
        [300, 336, 372].forEach((y, k) => o(elegir(["m:flores_rojas_a", "m:flores_blancas_b", "m:flores_rojas_c", "m:flores_blancas_a"], CX + sg * 176, y, k), CX + sg * 176, y, "cultural", { e: 1 }));
        o("m:planta", CX + sg * 128, 372, "cultural", { e: 1.2 });
        for (const y of [300, 372]) o("p:jardinera_topiario", CX + sg * 212, y, "cultural");
        o("m:banco_1", CX + sg * 176, 404, "cultural", { e: 1.2, espejo: sg > 0 });
      }
      o("k:library_globe", CX, 384, "cultural");
    }
    if (b >= 25) {
      o("p:estatua_reina", CX - 140, 392, "cultural"); o("p:estatua_reina", CX + 140, 392, "cultural", { espejo: true });
      for (const sg of [-1, 1]) { o("k:war_map_table", CX + sg * 112, 380, "cultural"); }
    }
    if (b >= 33) { o("k:castle_fountain", CX, 394, "cultural", { anim: "fuente", e: 0.8 }); for (const sg of [-1, 1]) o("v:village-shop", CX + sg * 190, 326, "cultural", { fn: "edificio_publico" }); }
  }

  // ---------------- Distrito comercial (oeste): mercado, tiendas y almacenes ----------------
  // Plaza empedrada a ambos lados del bulevar: dos filas de puestos con la calle en medio, tiendas y almacenes detrás, carretas y
  // un pozo en una plazoleta central. Los comerciantes trabajan aquí.
  const al = n("almacen");
  // 4.2: el mercado se organiza en bandas con pasillos anchos y sin solapes: tiendas permanentes al fondo (y=528), fila norte de puestos
  // (y=606), pasillo comercial con letrero y faroles (y≈650–680), fila sur de puestos (y=704), plazoleta de descanso con pozo y bancos
  // (y≈750) y, abajo, tienda, taberna y zona de carga. Cada puesto deja un metro de paso a cada lado (72 px de paso para un puesto de ~52 px).
  if (suma >= 18) {
    suelos.push({ id: piedra ? "camino_ladrillo" : "camino_adoquin", celdas: [...redondo(25, 34, 38, 48), ...rect(26, 50, 38, 51)] });
    const norte: [string, number][] = [["b:market_stall_bread", 440], ["b:market_stall_fruit", 512], ["b:market_stall_green", 584]];
    // La fila sur rota de modelo según el nivel del almacén: el mismo mercado no se repite etapa tras etapa.
    const modelosSur = ["m:puesto_3", "m:puesto_2", "m:puesto_1"];
    const rot = Math.floor(al / 11) % 3;
    const sur: [string, number][] = [440, 512, 584].map((x, i) => [modelosSur[(i + rot) % 3], x]);
    const cuantos = Math.min(norte.length, 3 + Math.floor((suma - 18) / 14));
    const puesto = (id: string, x: number, y: number, i: number) => {
      o(id, x, y, "mercado", { e: id.startsWith("m:") ? 0.33 : 0.48 });
      // Un solo bulto de mercancía por puesto, a su derecha y sin tocar al vecino.
      o(elegir(["m:cesta", "m:saco", "m:barril"], x, y, i), x + 26, y + 8, "mercado", { e: 1 });
    };
    norte.slice(0, cuantos).forEach(([id, x], i) => puesto(id, x, 606, i));
    if (suma >= 30) sur.slice(0, Math.min(sur.length, 2 + Math.floor((suma - 30) / 18))).forEach(([id, x], i) => puesto(id, x, 704, i + 7));
    o("m:letrero_1", 512, 640, "mercado", { e: 1 });
    o("m:farola_hay", 424, 654, "mercado", { e: 0.7 }); o("m:farola_hay", 604, 654, "mercado", { e: 0.7 });
  }
  // Plazoleta de descanso con su pozo, bancos y una mesa (un pozo por plaza).
  if (suma >= 14) pon("plazaConPozo", 512, 752, "mercado");
  if (al >= 9) o("m:mesa", 512, 778, "mercado", { e: 0.5 });
  // Tiendas permanentes al fondo y taberna, siempre en su propia banda.
  if (al >= 9) o("v:village-shop", 440, 530, "mercado");
  if (al >= 13) o("v:village-shop", 512, 530, "mercado");
  if (al >= 17) pon("taberna", 588, 532, "mercado", 2);
  // Almacén y zona de carga al sur (carreta, cajas, barriles), separados de la plazoleta.
  if (al >= 1) o("v:village-cart", 598, 800, "mercado");
  if (al >= 7) { o("m:caja_grande", 560, 806, "mercado"); o("m:caja_media", 540, 808, "mercado"); }
  if (al >= 17) { o("m:barril", 574, 812, "mercado"); o("m:saco", 620, 812, "mercado"); }
  if (al >= 21) o("v:village-shop", 440, 806, "mercado");
  if (al >= 33) pon("taberna", 490, 812, "mercado", 3);
  // Posada de la plaza (taberna 015): junto a la plaza real, fuera de ella, para los viajeros que llegan por el portón.
  if (suma >= 30) pon("taberna", 604, 950, "mercado", 1);

  // ---------------- Distrito industrial (este): herrería, talleres, depósitos y molino ----------------
  // Patio de trabajo de tierra batida junto al bulevar este. El cuartel y su patio de armas están al sureste, junto al acceso sur.
  const cu = n("cuartel"), he = n("herreria"), es = n("establos");
  // Patios de trabajo con esquinas recortadas (no rectángulos planos): tierra batida en el borde y, desde la herrería 5, losa de piedra
  // en el centro donde se mueve la carga; el patio sur queda abierto hacia el establo.
  if (he >= 1) suelos.push({ id: "tierra", celdas: [...redondo(82, 33, 94, 38), ...redondo(82, 42, 94, 49)] });
  if (he >= 5 && piedra) suelos.push({ id: "camino_adoquin", celdas: [...rect(84, 34, 91, 37), ...rect(84, 43, 90, 48)] });
  // La herrería de aldea es la fragua del taller; desde el nivel 9 se le suma la forja mayor de madera y teja oscura (mediev) con su hogar.
  if (he >= 1) o("v:village-blacksmith", 1408, 746, "taller");
  if (he >= 9) pon("herreria", 1384, 800, "taller");
  if (he >= 3) { o("m:caja_grande", 1398, 804, "taller"); o("m:caja_media", 1420, 808, "taller"); o("d:sv:woodpile", 1330, 560, "taller", { e: 0.62 }); o("m:tocon", 1346, 580, "taller", { e: 0.9 }); }
  if (he >= 5) { o("m:barril", 1470, 786, "taller"); o("m:saco", 1486, 792, "taller"); o("antorcha", 1440, 706, "taller", { anim: "antorcha" }); }
  if (he >= 7) { o("d:sv:log_pile", 1380, 586, "taller", { e: 0.7 }); o("m:tocon", 1400, 590, "taller", { e: 0.9 }); o("d:sv:barrel_rack", 1516, 584, "taller", { e: 0.68 }); }
  // Cobertizos del complejo (leñera, depósito de metal, taller auxiliar): el mismo sprite de tienda, declarado como taller y no como comercio.
  if (he >= 9) o("v:village-shop", 1350, 716, "taller", { fn: "taller" });
  if (he >= 13) { o("v:village-shop", 1350, 566, "taller", { fn: "taller" }); o("d:sv:cart", 1420, 600, "taller", { e: 0.6 }); }
  if (he >= 17) o("v:village-shop", 1476, 722, "taller", { fn: "taller" });
  if (he >= 21) { o("v:village-shop", 1470, 560, "taller", { fn: "taller" }); o("k:brazier_bowl", 1410, 780, "taller"); }
  // 6.0: el molino ya no está en la herrería (es del distrito agrícola, entre campos de trigo). El depósito de metal ocupa su lugar.
  if (he >= 25) { o("m:caja_grande", 1440, 534, "taller"); o("m:barril", 1462, 540, "taller"); o("d:sv:barrel_rack", 1490, 546, "taller", { e: 0.68 }); }
  if (he >= 29) { o("d:sv:water_trough", 1392, 800, "taller", { e: 0.7 }); o("v:village-crate-32", 1496, 640, "taller"); }
  // Establos junto a la muralla este: distrito ecuestre propio, separado de la herrería.
  if (es >= 1) o("v:village-stable", 1580, 762, "ecuestre");
  if (es >= 3) { o("m:heno", 1544, 790, "ecuestre"); o("m:heno", 1566, 794, "ecuestre"); }
  if (es >= 5) o("m:abrevadero", 1556, 742, "ecuestre");
  if (es >= 9) o("p:barandal_caballos", 1590, 700, "ecuestre");
  if (es >= 25) { o("k:hitching_rail", 1548, 700, "ecuestre", { e: 1.2 }); }
  // Caballerizas y campo de torneo (10_Tournament_Horses): caballos con distinto pelaje, valla de justa, blancos de arquería y pabellón.
  if (es >= 5) o("j:horse:black:left", 1606, 722, "ecuestre");
  if (es >= 9) o("j:horse:grey:left", 1536, 752, "ecuestre");
  if (es >= 11) o("j:horse:white:down", 1630, 772, "ecuestre");
  if (es >= 13) { for (let x = 1520; x <= 1584; x += 16) o("k:tilt_barrier", x, 832, "ecuestre"); for (const x of [1504, 1600]) o("k:tilt_end_post", x, 832, "ecuestre"); }
  // Los escudos de los jinetes cuelgan de la valla de justa: el escudo del clan, compuesto campo -> emblema -> marco.
  if (es >= 17) for (const x of [1536, 1572]) o("h:escudo", x, 836, "ecuestre");
  if (es >= 17) for (const y of [798, 818]) o("k:archery_target", 1614, y, "ecuestre");
  if (es >= 21) o("k:quintain", 1530, 812, "ecuestre");
  if (es >= 25) o("j:horse:chestnut:right", 1532, 790, "ecuestre");
  if (es >= 29) o("k:pavilion", 1556, 868, "ecuestre");
  if (es >= 33) o("j:armoured:idle", 1584, 852, "ecuestre");
  if (es >= 37) { o("h:gallardete", 1520, 858, "ecuestre"); o("k:trophy_cup", 1508, 904, "ecuestre", { e: 0.6 }); }

  // ---------------- Acceso sur: cuartel, patio de armas y casas de la guardia ----------------
  if (cu >= 5) {
    suelos.push({ id: "tierra", celdas: redondo(84, 54, 92, 57) });
    for (const x of [1330, 1354, 1378, 1402, 1426, 1450]) o("v:village-fence-section", x, 922, "militar");
    o("v:village-scarecrow", 1400, 896, "militar", { fn: "maniqui" });
    o("m:fogata_anim", 1392, 922, "militar", { e: 1 });
    o("m:caja_media", 1330, 904, "militar"); o("m:saco", 1346, 908, "militar");
  }
  if (cu >= 1) o(cu >= 9 ? "k:tent_command" : "v:village-cottage-b", 1360, 884, "militar", cu >= 9 ? { e: 1.2 } : {});
  if (cu >= 13) o("k:tent_soldier", 1330, 856, "militar", { e: 1 });
  if (cu >= 17) { o(cu >= 25 ? "k:tent_command" : "k:tent_soldier", 1450, 880, "militar", { e: cu >= 25 ? 1.1 : 1 }); o("bandera", 1318, 852, "militar", { anim: "bandera" }); o("k:war_drum", 1440, 912, "militar", { e: 1.3 }); }
  if (cu >= 5) o("m:tablon", 1316, 936, "militar", { e: 0.8 });
  if (cu >= 9) { o("m:mesa", 1430, 930, "militar", { e: 0.55 }); o("m:banco_3", 1416, 936, "militar"); }
  // (Los vigías son parte de la muralla: ninguna torre de guardia suelta dentro de la ciudad.)
  // Arsenal exterior (09_Siege): progresivo y funcional. Empalizada y caballos de frisa cierran el patio; los mantelete, la balista, la catapulta,
  // el ariete, la torre de asedio y el trabuquete son máquinas de ENTRENAMIENTO y de defensa (sin daños de asedio ni escombros: la capital no está sitiada).
  if (cu >= 21) {
    const hayPuerta = cu >= 33;
    for (let x = 1316; x <= 1428; x += 16) if (!(hayPuerta && x >= 1372 && x <= 1396)) o("k:palisade_wall", x, 948, "militar");
    for (const x of [1308, 1436]) o("k:palisade_post", x, 948, "militar");
    if (hayPuerta) o("k:palisade_gate", 1388, 948, "militar");
    o("k:cheval_de_frise", 1470, 932, "militar");
    for (const x of [1340, 1440]) o("k:mantlet", x, 938, "militar");
  }
  if (cu >= 25) { o("k:ballista", 1488, 910, "militar"); o("k:catapult", 1500, 872, "militar"); }
  if (cu >= 29) { o("k:battering_ram", 1370, 830, "militar"); for (const y of [900, 912]) o("k:siege_ladder", 1304, y, "militar"); }
  if (cu >= 33) o("k:trebuchet", 1440, 836, "militar");
  if (cu >= 37) o("k:siege_tower", 1314, 836, "militar");
  if (cu >= 33) { o("m:taberna_4", 1480, 868, "militar", { e: 0.34 }); o("p:barandal_caballos", 1400, 842, "militar"); }

  // ---------------- Instalaciones productivas: graneros y huertos (servicios y espacio de expansión) ----------------
  // Los molinos y los silos están dentro de los distritos productivos: el sector norte pertenece al distrito cultural.
  if (suma >= 24) {
    o("d:sv:sack_grain", 360, 560, "mercado"); o("d:sv:sack_grain", 380, 576, "mercado");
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
  // El planificador (ciudad.ts) ya reserva calles, plazas y distritos, y la ciudad nunca se llena sola: una cuarta parte de los solares
  // queda como parcela libre (árboles y jardín) para que el jugador construya después.
  const tope = Math.floor(total * 0.85);
  const viviendasBase = suma <= 0 ? 0 : Math.min(tope, 4 + Math.ceil(suma / 13));
  const viviendasN = suma <= 0 ? 0 : Math.max(viviendasBase, Math.min(tope, Math.round(total * Math.min(1, p * 1.25 + 0.04))));
  const casasSerene = [
    "d:sr:casa_roja_3", "d:sr:casa_azul_3", "d:sr:casa_verde_3",
    "d:sr:casa_roja_5", "d:sr:casa_azul_5", "d:sr:casa_verde_5",
    "d:sr:casa_roja_7", "d:sr:casa_azul_7", "d:sr:casa_verde_7",
    "d:sr:casa_roja_1", "d:sr:casa_azul_1", "d:sr:casa_verde_1",
  ];
  const arboles = ["d:sv:tree_oak_small", "d:sv:tree_pine_small", "d:sv:tree_apple", "d:sv:tree_round_blossom", "d:sv:tree_round_autumn"];
  const matorrales = ["d:sv:bush_green", "d:sv:bush_round", "d:sv:bush_flowers_pink", "d:sv:bush_flowers_yellow", "d:sv:flowers_mixed"];
  let viviendas = 0;
  // Variantes de tejado por tipo de manzana: las de mayor categoría usan las casas más altas, las pequeñas las más sencillas.
  const variantesTipo = {
    mayor: ["d:sr:casa_roja_7", "d:sr:casa_azul_7", "d:sr:casa_verde_7", "d:sr:casa_azul_5"],
    pequena: ["d:sr:casa_verde_3", "d:sr:casa_roja_3", "d:sr:casa_azul_3", "d:sr:casa_roja_3", "d:sr:casa_verde_3"],
    mediana: ["d:sr:casa_roja_5", "d:sr:casa_azul_3", "d:sr:casa_verde_5", "d:sr:casa_roja_3", "d:sr:casa_azul_5", "d:sr:casa_verde_3"],
    patio: ["d:sr:casa_azul_5", "d:sr:casa_verde_3", "d:sr:casa_roja_5", "d:sr:casa_azul_7"],
  } as const;
  // Casas de paja de Fan-tasy (House_Hay): cada tipo de manzana admite las que caben en su huella. Escala = huella visible / tamaño del sprite.
  // Selector determinista (hash de la posición + tipo + nivel de la manzana): la misma casa en el mismo solar al recargar, y vecinas distintas.
  const hayPorTipo: Record<string, readonly (readonly [string, number])[]> = {
    // 6.2: escalas derivadas de la silueta opaca y la categoría (escala-visual.ts), no de números sueltos por tipo de manzana.
    pequena: [["m:casa_hay_1", escalaHay("m:casa_hay_1", "I")]],
    mediana: [["m:casa_hay_1", escalaHay("m:casa_hay_1", "I")]],
    mayor: [["m:casa_hay_4", escalaHay("m:casa_hay_4", "III")], ["m:casa_hay_3", escalaHay("m:casa_hay_3", "III")], ["m:casa_hay_2", escalaHay("m:casa_hay_2", "III")]],
    patio: [["m:casa_hay_4", escalaHay("m:casa_hay_4", "III")], ["m:casa_hay_3", escalaHay("m:casa_hay_3", "III")]],
  };
  const pctHay = { pequena: 34, mediana: 38, mayor: 62, patio: 50 } as const;
  CASAS.forEach(([x, y, d, tipo, esc], i) => {
    if (ocupadas.has(`${Math.round(x / 48)},${Math.round(y / 48)}`)) return;
    if (i < viviendasN) {
      viviendas++;
      const lista = variantesTipo[tipo];
      // El estilo de vivienda cambia con la era: cabañas Serene al principio, mezcla de paja y Serene después y, en la capital, casas de paja altas dominantes.
      const hay = hash32(x, y, 11) % 100 < Math.round(pctHay[tipo] * (era <= 2 ? 0 : era === 3 ? 0.6 : 1.15));
      if (hay) {
        // El modelo es el siguiente de la lista del tipo según el puesto de la casa dentro de su manzana (ordenadas de oeste a este y de norte a sur).
        const mz = MANZANAS.find(({ r }) => x >= r.x0 * CELDA && x <= (r.x1 + 1) * CELDA && y >= r.y0 * CELDA && y <= (r.y1 + 1) * CELDA);
        const rango = mz ? CASAS.filter(([cx, cy]) => cx >= mz.r.x0 * CELDA && cx <= (mz.r.x1 + 1) * CELDA && cy >= mz.r.y0 * CELDA && cy <= (mz.r.y1 + 1) * CELDA).sort((p, q) => p[0] - q[0] || p[1] - q[1]).findIndex(([cx, cy]) => cx === x && cy === y) : 0;
        const opciones = hayPorTipo[tipo];
        const [hid, he2] = opciones[(Math.max(0, rango) + hash32(mz ? mz.r.x0 : 0, mz ? mz.r.y0 : 0)) % opciones.length];
        o(hid, x, y, d, { e: he2 });
      }
      else {
        // Cada manzana tiene su paleta dominante de tejados (roja, azul o verde): los barrios se distinguen entre sí y dentro de uno
        // las casas siguen siendo distintas. El color depende del hash de la manzana, nunca del azar.
        const mz2 = MANZANAS.find(({ r }) => x >= r.x0 * CELDA && x <= (r.x1 + 1) * CELDA && y >= r.y0 * CELDA && y <= (r.y1 + 1) * CELDA);
        const color = ["roja", "azul", "verde"][hash32(mz2 ? mz2.r.x0 : 3, mz2 ? mz2.r.y0 : 5, 41) % 3];
        const propias = lista.filter((q) => q.includes(color)), vale = propias.length && hash32(x, y, 43) % 100 < 72 ? propias : lista;
        // 6.2: la escala sale de la silueta opaca y la categoría del modelo (escala-visual.ts), no del solar: la misma categoría mide lo mismo.
        const modelo = vale[(Math.round(x / 54) * 3 + Math.round(y / 40) * 2 + i) % vale.length];
        o(modelo, x, y, d, { e: escalaSerene(modelo) ?? esc });
      }
      if (i % 2 === 0) o("d:sv:chimney_smoke", x + 8, y - 48, d, { e: 0.52 });
      if (i % 3 === 1) o("d:sv:laundry_line", x + 34, y - 14, d, { e: 0.38 });
      o(i % 2 ? "d:sv:flower_pot_yellow" : "d:sv:flower_pot_red", x - 24, y - 2, d, { e: 0.76 });
      if (i % 3 === 0) o("d:sv:mailbox", x + 24, y - 5, d, { e: 0.68 });
      else if (i % 3 === 1) o("d:sv:woodpile", x + 24, y - 2, d, { e: 0.62 });
      else o("d:sv:barrel_water", x + 24, y - 2, d, { e: 0.72 });
      if (i % 2 === 0) o("d:sv:flowers_white_yellow", x - 12, y - 20, d, { e: 0.72 });
    } else {
      // solar libre: árbol y jardín hasta que se construya. El árbol y el matorral alternan entre StarterVillage y Fan-tasy según el solar.
      const fanArbol = hash32(x, y, 4) % 2 === 0;
      o(fanArbol ? `m:arbol_${(i % 4) + 1}` : arboles[i % arboles.length], x - 12, y, d, { e: fanArbol ? 0.8 : i % 3 === 0 ? 0.7 : 0.58 });
      o(i % 3 === 0 ? `m:arbusto_${(i % 7) + 1}` : matorrales[i % matorrales.length], x + 22, y - 3, d, { e: i % 3 === 0 ? 0.9 : 0.76 });
      if (i % 4 === 0) o(`m:roca_${[1, 2, 4, 6, 9][(i >> 2) % 5]}`, x - 30, y - 2, d, { e: 0.9 });
      if (i % 5 === 0) o("d:sv:mushrooms_brown", x + 8, y - 16, d, { e: 0.78 });
    }
  });
  // Calles de barrio: desde el nivel total 20 están todas; antes solo las que sirven a una hilera de casas ya construida (cada fachada da a su calle).
  for (const q of CALLES.barrio) {
    const sirve = objs.some((h) => funcionDe(h) === "vivienda" && h.x >= q.x0 * CELDA - 24 && h.x <= (q.x1 + 1) * CELDA + 24 && h.y >= q.y0 * CELDA - 20 && h.y <= q.y0 * CELDA + 4);
    if (suma >= 20 || sirve) suelos.push({ id: "camino_hay", celdas: rr(q) });
  }
  // Parque del suroeste: espacio abierto con función (descanso y paseo) entre el mercado y las casas de la guardia.
  if (suma >= 14) {
    suelos.push({ id: "camino_adoquin", celdas: rect(26, 54, 28, 58) });
    for (const [x, y] of [[396, 860], [470, 940]]) o("v:village-oak-tree", x, y, "plaza", { e: 0.9 });
    o("m:banco_1", 420, 892, "plaza", { e: 1.2 }); o("m:banco_1", 452, 892, "plaza", { e: 1.2, espejo: true }); o("v:village-bench", 436, 926, "plaza");
    o("m:arbol_1", 412, 900, "plaza", { e: 0.85 }); o("m:arbol_2", 496, 868, "plaza", { e: 0.85 }); o("m:arbusto_2", 470, 930, "plaza", { e: 0.9 }); o("m:arbusto_6", 470, 912, "plaza", { e: 0.9 });
    for (const dx of [-26, 26]) o("v:village-flower-bed", 436 + dx, 906, "plaza");
    o("v:village-lamppost-32", 436, 862, "plaza");
  }
  // Patios y huertos de las manzanas: el pozo y los bancos van en una plazoleta, no sueltos por el césped.
  if (suma >= 14) for (const pt of patiosPlan()) {
    if (pt.tipo === "patio") {
      o(hash32(pt.x, pt.y) % 2 ? "b:well" : "m:pozo_hay", pt.x, pt.y, "residencial", { e: 0.72 });
      o("v:village-bench", pt.x - 30, pt.y + 14, "residencial"); o("v:village-bench", pt.x + 30, pt.y + 14, "residencial");
      o("v:village-oak-tree", pt.x - 40, pt.y - 20, "residencial", { e: 0.8 }); o("v:village-flower-bed", pt.x + 36, pt.y - 14, "residencial");
    } else if (pt.tipo === "pequena" && suma >= 18) {
      for (const dx of [-60, -20, 20, 60]) o("v:village-flower-bed", pt.x + dx, pt.y + 6, "residencial");
      o("v:village-bench", pt.x, pt.y - 14, "residencial");
    } else if (pt.tipo === "mayor" && suma >= 22) {
      for (const dx of [-54, 54]) o("p:jardinera_topiario", pt.x + dx, pt.y + 10, "residencial");
      o("v:village-flower-bed", pt.x, pt.y + 12, "residencial");
    }
  }
  if (suma >= 14) {
    animal("chicken", 470, 722, "left", 120);
    animal("chicken", 560, 728, "right", 860);
    animal("cat", 600, 770, "right", 420);
  }
  if (suma >= 22) animal("dog", 1380, 940, "left", 1430);
  if (n("establos") >= 1) animal("horse", 1620, 784, "left", 1960);

  // ---------------- Estandartes ----------------
  // Primero en la avenida y la plaza real, luego en el anillo, el bulevar y los distritos.
  const et = n("estandartes");
  const postes: [number, number][] = [[CX - 48, 1000], [CX + 48, 1000], [CX - 48, 1050], [CX + 48, 1050], [700, 862], [1220, 862], [800, 426], [1120, 426], [640, 626], [1280, 626], [420, 626], [1620, 626]];
  const nb = et <= 0 ? 0 : Math.max(1, Math.ceil((postes.length * et) / NIVEL_MAX));
  for (let i = 0; i < nb; i++) o("bandera", postes[i][0], postes[i][1], "plaza", { anim: "bandera" });
  // Farolas de la avenida (con el salón o con la era)
  if (s >= 3 || era >= 3) for (const y of [980, 1044]) { o("p:farola", CX - 58, y, "plaza"); o("p:farola", CX + 58, y, "plaza"); }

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
      // Muralla modular Pixor: segmentos de lienzo colocados sobre la trayectoria del anillo, orientados según su tangente.
      // Sustituyen las caras horneadas de losas; la banda de piedra de abajo sigue siendo el adarve continuo.
      l.caras = []; l.contrafuertes = [];
      // 5.0: la muralla es el autotile de 47 piezas (masa del lienzo, grosor 3 celdas): ya no se coloca a mano el mismo módulo.
      const ant = Math.min(l.antorchas.length, muroAntorchas(m) * 2);
      l.antorchas.splice(ant);
    }
    // Decoración de la muralla circular: cada pieza se apoya en el anillo según su ángulo (0° = este, 90° = sur).
    if (m >= 16) for (const ang of [150, 30, 210, 330]) { const [x, y] = enAro(ang); o("bandera", x, y - 8, "defensa", { anim: "bandera" }); }
    // Detalles arquitectónicos CastleKingdom integrados en la CARA de la muralla (la fila de piedra que da al sur), nunca sueltos en el césped:
    // troneras, antorchas, ventanas con postigos, contrafuertes, gárgolas, desagües y hiedra, repartidos por tramos rectos de 5 celdas o más.
    if (m >= 12 && lienzos.length) {
      const masa = new Set(lienzos[0].masa.map(([x, y]) => `${x},${y}`));
      const filas = new Map<number, number[]>();
      for (const [x, y] of lienzos[0].masa) if (!masa.has(`${x},${y + 1}`) && masa.has(`${x},${y - 1}`)) filas.set(y, [...(filas.get(y) ?? []), x]);
      const tipos = ["k:arrow_slit", "k:arrow_slit", ...(m >= 20 ? ["k:wall_torch"] : []), ...(m >= 24 ? ["k:shuttered_window", "k:buttress"] : []), ...(m >= 28 ? ["k:gargoyle"] : []), ...(m >= 32 ? ["k:ivy_overlay_1"] : [])];
      for (const [y, xs] of [...filas].sort((p, q) => p[0] - q[0])) {
        xs.sort((p, q) => p - q);
        let ini = 0;
        for (let i = 1; i <= xs.length; i++) {
          if (i < xs.length && xs[i] === xs[i - 1] + 1) continue;
          if (i - ini >= 5) for (let j = ini + 2; j < i - 1; j += 3) {
            const id = tipos[hash32(xs[j], y, 61) % tipos.length];
            // 6.1: la cara de sillería mide 19 px sobre el zócalo de 7: los detalles se apoyan en ella, no en el suelo.
            const baseY = (y + 1) * CELDA - 1;
            const alza = id === "k:gargoyle" ? 8 : id === "k:buttress" || id === "k:ivy_overlay_1" ? 0 : 3;
            o(id, centro(xs[j]), id === "k:ivy_overlay_1" ? baseY + 2 : baseY - alza, "defensa", id === "k:buttress" ? { e: 1 } : {});
          }
          ini = i;
        }
      }
      for (const ang of [262, 278]) { const [x, y] = enAro(ang); o("k:drain_spout", x, y + 8, "defensa"); }
    }
    if (m >= 36) {
      // Segunda muralla, más baja y fuera del foso: adarve continuo y, encima, módulos Pixor de almenas (battlement) con sus bastiones.
      const l2 = lienzoElipse(ANILLO2, 1, m >= 38, "defensa");
      l2.caras = []; l2.contrafuertes = []; l2.antorchas = [];
      lienzos.push(l2);
      // Torres bajas de la segunda muralla: el mismo kit modular, de un solo cuerpo y sin tejado (nunca iguales a las de la primera).
      for (const ang of [20, 160, 200, 340]) { const [x, y] = G.punto2(ang, A2 - 0.85 - A1, B2 - 0.85 - B1); o(idTorre({ forma: "square", material: "dark", pisos: 0, techo: null, puerta: false }), Math.round(x), Math.round(y) + 22, "defensa"); }
      // Vigías de piedra (mediev) sobre la segunda muralla, en los flancos del norte: otra silueta para el perímetro norte.
      for (const ang of [243, 297]) { const [x, y] = G.punto2(ang, A2 - 0.85 - A1, B2 - 0.85 - B1); o("m:vigia_piedra", Math.round(x), Math.round(y) + 22, "defensa", { e: 0.42 }); }
    }
  }
  const fp = fosoProgreso(m);
  // El foso incluye las celdas bajo el puente del portón: así el puente siempre cruza agua real.
  // El foso se abre desde el portón hacia los dos lados a la vez (simétrico): nunca queda un tramo suelto ni un solo flanco con agua.
  const alSur = (c: C) => { const a = (Math.atan2((c[1] + 0.5 - ECY) / (B1 + 1), (c[0] + 0.5 - ECX) / (A1 + 1)) * 180) / Math.PI; const k = (a - 90 + 360) % 360; return Math.min(k, 360 - k); };
  const foso: C[] = [...ANILLO_FOSO].sort((p, q) => alSur(p) - alSur(q)).slice(0, Math.ceil(ANILLO_FOSO.length * fp));
  if (fp > 0) foso.push(...G.fosoPuerta);
  if (m >= 36) suelos.push({ id: piedra ? "camino_adoquin" : "tierra", celdas: rect(59, Math.floor(YPORTON / CELDA) + 1, 60, FILAS - 1) });

  const tn = torresCapital(n("torres"));
  for (let i = 0; i < tn; i++) {
    const t = G.torres[i];
    const id = torreDe(n("torres"), i);
    const [tx, ty] = torrePos(t);
    // Con el portón de piedra, la fachada del portón ya trae sus dos torres: no se duplican.
    // (5.0) Los flancos del portón de piedra los cubre la pareja de torres altas de la casa de guardia, colocada junto al portón más abajo.
    if (t.papel === "porton" && portonEstilo(n("porton")) !== "empalizada" && portonEstilo(n("porton")) !== "ninguno") continue;
    if (id === "madera") { o("torre_madera", tx, ty, "defensa"); continue; }
    // Torre modular CastleKingdom (base + cuerpos + remate + tejado): forma, altura y tejado dependen del puesto y del nivel, nunca del azar.
    const nt = n("torres");
    const mat: Material = estilo === "piedra_oscura" ? "dark" : "light";
    const esq = t.papel === "esquina", lado = t.papel === "lado", norte = t.papel === "norte";
    const spec: TorreSpec = {
      forma: esq ? "round" : norte ? (i % 2 ? "square" : "round") : "square",
      material: mat,
      pisos: esq ? 1 + (nt >= 14 ? 1 : 0) + (nt >= 24 ? 1 : 0) + (nt >= 34 ? 1 : 0) : lado ? 1 + (nt >= 18 ? 1 : 0) : t.papel === "porton" ? 1 + (nt >= 20 ? 1 : 0) : 1 + (nt >= 16 ? 1 : 0),
      techo: lado ? (nt >= 34 ? "slate" : null) : nt >= 14 ? (esq ? (i % 2 ? "blue" : "red") : norte ? "green" : "slate") : null,
      puerta: !norte && i % 2 === 0,
    };
    o(idTorre(spec), tx, ty + 12, "defensa");
  }
  const pe = portonEstilo(n("porton"));
  const gy = YPORTON + 3;
  if (pe === "empalizada") o("p:porton_empalizada", CX, gy, "defensa", { e: 1.5 });
  else if (pe !== "ninguno") {
    // Fachada del portón: la barbacana de piedra de Pixor (dos torres, rastrillo y arco). Crece con el nivel del portón.
    // 5.0: casa de guardia de CastleKingdom (80 × 64): hojas cerradas, entreabiertas, abiertas o rastrillo según el nivel del portón.
    o(`c:porton:${pe === "casa_guardia_oscura" ? "dark" : "light"}:${pe === "casa_guardia" ? "cerrado" : pe === "casa_guardia_puente" ? "entreabierto" : "rastrillo"}`, CX, gy + 8, "defensa");
    // Dos torres cuadradas de flanco, integradas en la muralla junto a la casa de guardia (más altas con el nivel del portón).
    if (n("torres") >= 1) for (const sg of [-1, 1]) o(idTorre({ forma: "square", material: pe === "casa_guardia_oscura" ? "dark" : "light", pisos: 1 + (n("porton") >= 20 ? 1 : 0) + (n("porton") >= 32 ? 1 : 0), techo: n("porton") >= 32 ? "slate" : null, puerta: false }), CX + sg * 62, gy + 8, "defensa");
    // Luz (12_Light_Atmosphere): braseros de pilar dentro del arco de entrada; el halo cálido solo acompaña a los braseros, no a cada objeto.
    for (const sg of [-1, 1]) { o("k:brazier_pillar", CX + sg * 46, gy + 46, "defensa"); o("k:torch_halo", CX + sg * 46, gy + 30, "defensa"); }
    if (pe === "casa_guardia_oscura") { o("antorcha", CX - 50, gy - 18, "defensa", { anim: "antorcha" }); o("antorcha", CX + 50, gy - 18, "defensa", { anim: "antorcha" }); }
  }
  // El puente solo existe si hay foso con agua bajo él (G.fosoPuerta está siempre incluido en `foso` cuando fp > 0).
  if (fp > 0 && G.fosoPuerta.length && pe !== "ninguno") o("puente", CX, G.fosoPuerta[0][1] * CELDA + 16, "defensa");

  const vg = vigiaEstilo(n("vigia"));
  if (vg !== "ninguno") {
    // El puesto de vigilancia es parte de la muralla: se levanta sobre el anillo, entre dos torres.
    const [vx, vy] = enAro(338);
    // El vigía de piedra sube de silueta con su nivel: torre de vigilancia Pixor y, desde el 30, el vigía sobre roca (mediev) con su bandera.
    if (vg === "madera") o("torre_madera", vx, vy + 14, "defensa");
    else if (n("vigia") >= 30) o("m:vigia_roca", vx, vy + 20, "defensa", { e: 0.46 });
    else o("x:watchtower:64", vx, vy + 14, "defensa", { e: 1.25 });
    if (n("vigia") >= 30) o("bandera", vx + 10, vy - 40, "defensa", { anim: "bandera" });
  }

  // ---------------- Parcelas compradas: la muralla crece hacia ellas (6.0) ----------------
  // La muralla ya sigue la unión real de las parcelas (ver `geometriaUnion`). Aquí se planifica la ciudad que ocupa el suelo ganado:
  // troncales desde la ciudad base, cuadrícula de calles, solares de ancho fijo según la vocación de cada parcela, campos y plazas.
  // Lo que ya estaba construido no se mueve y cada pieza pasa por el validador arquitectónico antes de colocarse.
  let ext: ResultadoExt | null = null;
  if (T) {
    ext = planificarExtension({
      T, ids, nm: suma / 12, suma, era, piedra, suelos, objs, foso, yPorton: YPORTON, estilo: estiloReino,
      poner: (id, x, y, d, extra = {}) => { objs.push({ id, x, y, d, ...extra, ext: true }); },
    });
  }
  // Terreno sin comprar: bosque irregular y cartel de "se vende" fuera de la muralla, en la dirección de cada lote libre.
  const ESPECIES = ["a:tree_oak_large", "a:tree_pine_large", "a:tree_oak", "a:tree_pine", "a:tree_round_autumn", "a:tree_apple", "a:tree_oak_small", "a:tree_round_blossom"];
  for (let id = 0; id < 8; id++) {
    if (ids.includes(id) || ids.includes(id + 8)) continue;
    const ang = (anguloLote(id) * Math.PI) / 180;
    const sx = Math.max(24, Math.min(CW - 24, CX + Math.cos(ang) * (A2 * CELDA + 26))), sy = Math.max(30, Math.min(CH - 14, CY + Math.sin(ang) * (B2 * CELDA + 22)));
    for (let k = 0; k < 5; k++) {
      const h = Math.abs(Math.sin((id + 1) * 91.7 + k * 12.9898) * 43758.5453) % 1, h2 = Math.abs(Math.sin((id + 1) * 17.3 + k * 78.233) * 12345.678) % 1;
      // Frente al portón (lote del sur) el bosque se parte en dos para dejar libre la avenida, el puente y el camino exterior.
      const desv = id === 2 ? (k % 2 ? 104 : -104) : 0;
      const fan = (k + id) % 3 === 2;
      o(fan ? `m:arbol_${((k + id) % 4) + 1}` : ESPECIES[(k * 3 + id) % ESPECIES.length], Math.round(sx + desv + (h - 0.5) * 70), Math.round(sy + (h2 - 0.5) * 40 + 12), "campo", fan ? { e: 0.9 } : {});
    }
    const cx2 = id === 2 ? sx + 150 : sx;
    o("a:signpost", Math.round(cx2), Math.round(sy + 4), "campo"); o("a:fence_h", Math.round(cx2 - 18), Math.round(sy + 6), "campo"); o("a:fence_h", Math.round(cx2 + 18), Math.round(sy + 6), "campo");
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
        : ["p:jardinera_topiario", "k:pillar_marble", "d:sv:lamp_post", "p:jardinera_flores", "k:planter_topiary", "k:wall_banner_royal"], 0.52);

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
  detallePorNivel("herreria", he, "taller",
    ["d:sv:woodpile", "d:sv:barrel", "d:sv:log_pile", "k:brazier_bowl",
      "d:sv:crate", "k:brazier_bowl", "d:sv:sack"], 0.42);
  detallePorNivel("establos", es, "ecuestre",
    ["k:hitching_rail", "d:sv:hay_bale", "d:sv:water_trough", "d:sv:bucket",
      "d:sv:wheelbarrow", "d:sv:barrel_water", "d:sv:fence_h", "d:sv:lamp_post"], 0.42);
  detallePorNivel("almacen", al, "mercado",
    ["d:sv:cart", "d:sv:barrel", "d:sv:crate", "d:sv:sack",
      "d:sv:sack_grain", "d:sv:barrel_apples", "d:sv:barrel_rack", "d:sv:crate",
      "d:sv:barrel", "d:sv:sack"], 0.42);

  // ---------------- Habitantes ----------------
  // La patrulla de la muralla recorre el anillo real (con el crecimiento por parcelas), de este a oeste por el norte y de vuelta por el sur.
  const patrulla = [0, 30, 60, 120, 150, 180, 210, 240, 270, 300, 330].map((ang) => enAro(ang));
  // El adarve es escalonado: la ronda va en tramos horizontales y verticales (la esquina se elige del lado interior del anillo).
  const patrullaOrto: [number, number][] = [];
  patrulla.forEach((a, i) => {
    const b = patrulla[(i + 1) % patrulla.length];
    patrullaOrto.push(a);
    if (a[0] !== b[0] && a[1] !== b[1]) {
      const c1: [number, number] = [b[0], a[1]], c2: [number, number] = [a[0], b[1]];
      const d = (c: [number, number]) => ((c[0] - CX) / (A1 * 16)) ** 2 + ((c[1] - CY) / (B1 * 16)) ** 2;
      patrullaOrto.push(d(c1) <= d(c2) ? c1 : c2);
    }
  });
  armarNpcs(npcs, { n, suma, era, viviendas, barrios, s, hayPlaza, campos: ext ? ext.campesinos : [], rutas: ext?.rutas ?? [], muro: patrullaOrto, yPorton: YPORTON });

  despejarPuertas(objs);
  objs.sort((a, q) => a.y - q.y);
  // 6.1: navegación real. La rejilla sale de lo ya colocado (huellas, bloques, muro, foso); cada ruta se rehace con A* para que nadie
  // atraviese una casa, la muralla o el agua, y una ruta imposible deja al habitante quieto (nunca en línea recta a través de un edificio).
  {
    const rejilla = T ? T.bbox : { x0: 0, y0: 0, x1: CW, y1: CH };
    const nav = navegacionDe({ objs, lienzos, bloques, foso, suelos, rejilla });
    for (const npc of npcs) {
      const r = rutaSegura(nav, npc.ruta);
      if (r.ok && r.ruta.length >= 2) { npc.paradas = npc.paradas.map((q) => ({ ...q, i: r.mapa[q.i] ?? 0 })); npc.ruta = r.ruta; }
      else { const p0 = r.ruta[0] ?? npc.ruta[0]; npc.ruta = [[p0[0], p0[1]], [p0[0], p0[1]]]; npc.paradas = [{ i: 0, ms: 60000, texto: npc.paradas[0]?.texto ?? npc.caminando }]; }
    }
    // 6.1: conversaciones deterministas. Dos habitantes del mismo distrito caminan en paralelo (12 px de separación, misma ruta y mismo reloj),
    // se detienen a la vez mirándose, hablan un rato con un diálogo corto de su zona y siguen. Nunca se cruzan ni se superponen.
    const CHARLA: Partial<Record<string, string[]>> = {
      mercado: ["Regateando el precio del pan", "Contando las ventas del día"], agricola: ["Hablando de la cosecha", "Comentando el clima de los campos"],
      taller: ["Comentando el pedido de la forja", "Repasando las herramientas"], militar: ["Repasando el turno de guardia", "Comparando entrenamientos"],
      castillo: ["Murmurando noticias de la corte", "Esperando órdenes del palacio"], barrio: ["Charlando con una vecina", "Compartiendo las noticias del barrio"],
    };
    const libres = npcs.filter((n) => n.ruta.length >= 3 && (FAMILIAS_CIVILES as readonly string[]).includes(n.rol) && !/guard|king|queen|prince|jester|knight/.test(n.rol) && n.paradas.length > 0);
    const porD = new Map<string, Npc[]>();
    for (const n of libres) porD.set(n.d, [...(porD.get(n.d) ?? []), n]);
    for (const [d, lista] of porD) {
      lista.sort((a, b) => a.id.localeCompare(b.id));
      for (let i = 0; i + 1 < lista.length; i += 2) {
        const A = lista[i], B = lista[i + 1];
        for (const dx of [12, -12]) {
          const ruta = A.ruta.map(([x, y]) => [x + dx, y] as [number, number]);
          const bien = ruta.every((q, k) => transitable(nav, q[0], q[1]) && lineaLibre(nav, q, ruta[(k + 1) % ruta.length]));
          if (!bien) continue;
          const frases = CHARLA[d] ?? CHARLA.barrio!, f = frases[hash32(i, d.length, 41) % frases.length];
          B.ruta = ruta; B.vel = A.vel; B.desfase = A.desfase;
          A.paradas = A.paradas.map((q) => ({ ...q, texto: `Conversando: ${f}`, mira: dx > 0 ? "right" : "left" }));
          B.paradas = A.paradas.map((q) => ({ ...q, texto: `Conversando: ${f}`, mira: dx > 0 ? "left" : "right" }));
          break;
        }
      }
    }
    // 6.2: el animal ocupa un CUERPO (radio por especie), no un punto. La posición inicial se busca con el cuerpo entero libre; si no hay
    // sitio a ≤ 48 px el animal no aparece. Cada tramo de su ruta se recorre con el cuerpo libre (muestreo cada 2 px).
    for (let i = fauna.length - 1; i >= 0; i--) {
      const an = fauna[i], rad = ESPECIES_FAUNA[an.especie]?.radio ?? 3;
      // Dos medidas de cuerpo independientes (la silueta medida y el radio de navegación) y el animal debe cumplir las DOS, en su punto de partida y en cada tramo.
      const radN = an.especie === "horse" ? 6.5 : an.especie === "dog" ? 4.5 : an.especie === "cat" ? 3.5 : 3;
      const ambos = (q: [number, number]) => cuerpoLibre(nav, q[0], q[1], rad) && transitableConRadio(nav, q[0], q[1], radN);
      let p0 = ajustarCuerpo(nav, [an.x, an.y], rad);
      if (p0 && !ambos(p0)) { const alt = ajustarPuntoConRadio(nav, p0, 12, Math.max(radN, rad)); p0 = alt && ambos(alt) ? alt : null; }
      if (!p0) { fauna.splice(i, 1); continue; }
      an.x = p0[0]; an.y = p0[1];
      const h = hash32(Math.round(an.x), Math.round(an.y), 77), grande = an.especie === "horse";
      const r0 = grande ? 36 : 22, c: [number, number][] = [];
      for (let k = 0; k < 8 && c.length < 2; k++) {
        const ang = ((h + k * 3) % 8) * (Math.PI / 4), q: [number, number] = [an.x + Math.cos(ang) * r0, an.y + Math.sin(ang) * r0 * 0.6];
        if (ambos(q) && tramoCuerpoLibre(nav, [an.x, an.y], q, rad) && !c.some((z) => Math.hypot(z[0] - q[0], z[1] - q[1]) < 8)) c.push(q);
      }
      // la ruta es un ciclo: se validan TODOS sus tramos, incluido el de vuelta al inicio
      const ciclo = (r: [number, number][]) => r.every((q, k) => { const z = r[(k + 1) % r.length]; return tramoCuerpoLibre(nav, q, z, rad) && lineaLibreConRadio(nav, q, z, radN); });
      while (c.length && !ciclo([[an.x, an.y], ...c])) c.pop();
      if (c.length) an.ruta = [[an.x, an.y], ...c];
    }
  }
  return { clave, era, nombreEra: ERAS[era], suma, suelos, muros, lienzos, bloques, foso, objs, npcs, fauna, viviendas, barrios, ocultas, limite: limiteDetalles(barrios), casiLleno, ajustados, T, yPorton: YPORTON, urbanismo: ext, estilo: estiloReino, nombreEstilo: ESTILOS_REINO[estiloReino], rejilla: T ? T.bbox : { x0: 0, y0: 0, x1: CW, y1: CH } };
}

// ---------- Habitantes: rutinas por las calles ----------
const NOMBRES = ["Aurelio", "Brígida", "Casimiro", "Dolores", "Esteban", "Fermina", "Gaspar", "Inés", "Joaquín", "Leonor", "Matías", "Nieves", "Olegario", "Pilar", "Ramiro", "Sancha", "Tomás", "Urraca", "Vicente", "Ximena", "Alonso", "Beatriz", "Rodrigo", "Elvira"];

// Red de calles (centro de cada calle, en px). Los habitantes solo caminan por las aristas de esta red: `ruta()` une dos nodos
// cualquiera por el camino más corto sobre calles reales, así nadie atraviesa una casa ni la ciudadela. Ver ciudad.ts.
const N = {
  portal: [960, YPORTON_BASE - 14], plazaS: [960, 1000], plaza: [960, 904], plazaO: [656, 904], plazaE: [1264, 904], plazaN: [960, 830], castillo: [960, 790],
  patioO: [840, 790], patioE: [1080, 790], cO: [840, 506], cE: [1080, 506], patio: [960, 506],
  anO: [656, 640], anE: [1264, 640], anON: [656, 432], anEN: [1264, 432], norte: [960, 432], cult: [960, 372], cultO: [850, 372], cultE: [1070, 372], mer: [520, 640],
  xO: [240, 640], lO: [400, 640], lR: [1520, 640], xE: [1680, 640],
  lON: [400, 480], lOC: [400, 560], lOS: [400, 820], lRN: [1520, 480], lRC: [1520, 560], lRS: [1520, 820],
  sur: [960, 1000],
} as const;
type Nodo = keyof typeof N;
const ARISTAS: [Nodo, Nodo][] = [
  ["portal", "plazaS"], ["plazaS", "plaza"], ["plaza", "plazaN"], ["plazaN", "castillo"], ["castillo", "patioO"], ["castillo", "patioE"],
  ["patioO", "cO"], ["patioE", "cE"], ["cO", "patio"], ["cE", "patio"],
  ["plaza", "plazaO"], ["plaza", "plazaE"], ["plazaO", "anO"], ["plazaE", "anE"], ["anO", "anON"], ["anE", "anEN"], ["anON", "norte"], ["anEN", "norte"], ["norte", "cult"], ["cult", "cultO"], ["cult", "cultE"],
  ["anO", "mer"], ["mer", "lO"], ["lO", "xO"], ["anE", "lR"], ["lR", "xE"],
  ["lO", "lOC"], ["lOC", "lON"], ["lO", "lOS"], ["lR", "lRC"], ["lRC", "lRN"], ["lR", "lRS"],
];
const VECINOS = new Map<Nodo, Nodo[]>();
for (const [p, q] of ARISTAS) { VECINOS.set(p, [...(VECINOS.get(p) ?? []), q]); VECINOS.set(q, [...(VECINOS.get(q) ?? []), p]); }
/** Camino más corto entre dos nodos, sobre la red de calles. `sur` es otro nombre de `plazaS`. */
function camino(a: Nodo, b: Nodo): Nodo[] {
  const A = a === "sur" ? "plazaS" : a, B = b === "sur" ? "plazaS" : b;
  if (A === B) return [A];
  const previo = new Map<Nodo, Nodo>([[A, A]]);
  const cola: Nodo[] = [A];
  for (let i = 0; i < cola.length; i++) {
    for (const v of VECINOS.get(cola[i]) ?? []) if (!previo.has(v)) { previo.set(v, cola[i]); cola.push(v); }
  }
  if (!previo.has(B)) return [A, B];
  const out: Nodo[] = [B];
  while (out[0] !== A) out.unshift(previo.get(out[0])!);
  return out;
}
function ruta(...nodos: Nodo[]): [number, number][] {
  const todos: Nodo[] = [];
  nodos.forEach((k, i) => { const tramo = i === 0 ? [k === "sur" ? "plazaS" : k] as Nodo[] : camino(nodos[i - 1], k).slice(1); todos.push(...tramo); });
  // Las rutas son circuitos: el tramo de vuelta al primer nodo también va por calles (sin repetir el nodo inicial).
  if (nodos.length > 1) todos.push(...camino(nodos[nodos.length - 1], nodos[0]).slice(1, -1));
  return todos.map((k) => [N[k][0], N[k][1]]);
}

function armarNpcs(out: Npc[], ctx: { n: (k: string) => number; suma: number; era: number; viviendas: number; barrios: number; s: number; hayPlaza: boolean; campos: [number, number][][]; rutas: RutaExt[]; muro: [number, number][]; yPorton: number }) {
  const { n, era, viviendas, s, campos, muro, yPorton } = ctx;
  let k = 0;
  const skinsCiviles = ["villager", "farmer", "merchant", "innkeeper", "blacksmith", "fisherman", "elder", "priestess", "bard", "guard", "child"] as const;
  const pielPorRol: Record<string, typeof skinsCiviles[number]> = {
    stable_hand: "farmer", maid: "villager", guard: "guard", guard_spear: "guard",
    guard_crossbow: "guard" as typeof skinsCiviles[number], guard_halberd: "guard" as typeof skinsCiviles[number],
    armorer: "blacksmith", knight_captain: "guard" as typeof skinsCiviles[number],
    castle_cook: "innkeeper", butler: "innkeeper", jester: "bard",
    king: "elder", queen: "priestess", prince: "villager", princess: "priestess",
    noble_lord: "merchant", noble_lady: "innkeeper", royal_advisor: "elder",
    ambassador: "fisherman", court_wizard: "bard", herald: "bard",
  };
  const add = (rol: string, oficio: string, d: Distrito, r: [number, number][], paradas: Parada[], vel = 22, caminando = "Paseando", _sprite: Npc["sprite"] = "vecino") => {
    const nombre = NOMBRES[(k * 7 + rol.length) % NOMBRES.length];
    const skin = pielPorRol[rol] ?? (skinsCiviles.includes(rol as typeof skinsCiviles[number]) ? rol as typeof skinsCiviles[number] : skinsCiviles[k % skinsCiviles.length]);
    // Toda la población, incluidos los cargos de la corte, usa habitantes civiles del Mercado.
    // El rol/oficio sigue siendo semántico; la apariencia siempre es una hoja civil normal.
    out.push({ id: `${rol}-${k}`, rol, nombre, oficio, d, ruta: r, paradas, vel, desfase: (k * 3731) % 20000, caminando, sprite: "vecino", skin });
    k++;
  };
  const quieto = (rol: string, oficio: string, d: Distrito, x: number, y: number, texto: string, accion?: string) =>
    add(rol, oficio, d, [[x, y], [x, y]], [{ i: 0, ms: 60000, texto, accion }], 1, texto);

  // Los fundadores siempre están, aunque no haya nada construido.
  add("stable_hand", "Colono", "plaza", ruta("castillo", "plazaN", "plaza", "plazaS", "plaza", "plazaN"), [{ i: 0, ms: 3000, texto: "Junto al fuego del campamento" }, { i: 3, ms: 2500, texto: "Buscando leña" }], 18, "Recorriendo el campamento");
  add("maid", "Colona", "plaza", ruta("plaza", "lO", "plaza", "lR"), [{ i: 1, ms: 3500, texto: "Barriendo la calle", accion: "maid_sweep_4dir_4f" }, { i: 3, ms: 2500, texto: "Saludando a los vecinos" }], 18, "Yendo de casa en casa");

  if (n("murallas") >= 8) {
    add("guard_spear", "Guardia de la muralla", "defensa", muro, [{ i: 1, ms: 2500, texto: "Vigilando desde la torre norte" }], 16, "Patrullando la muralla");
    if (n("murallas") >= 20) add("guard_crossbow", "Ballestero", "defensa", [...muro.slice(4), ...muro.slice(0, 4)], [{ i: 0, ms: 3000, texto: "Apuntando al horizonte" }], 16, "Patrullando la muralla");
  }
  if (n("porton") >= 8) {
    quieto("guard_halberd", "Guardia del portón", "defensa", CX - 34, yPorton + 24, "Custodiando el portón", "guard_spear_stand_guard_4dir_4f");
    if (n("porton") >= 20) quieto("guard_spear", "Guardia del portón", "defensa", CX + 34, yPorton + 24, "Custodiando el portón", "guard_spear_stand_guard_4dir_4f");
  }
  // Industria (este): el herrero trabaja en su forja y los operarios van del depósito al taller dentro del patio de trabajo.
  if (n("herreria") >= 1) add("armorer", "Herrero", "taller", [[1396, 770], [1424, 770]], [{ i: 0, ms: 9000, texto: "Forjando espadas en la herrería", accion: "armorer_hammer_4dir_4f" }], 6, "Llevando hierro a la forja");
  if (n("herreria") >= 9) add("stable_hand", "Operario", "taller", [[1340, 610], [1470, 610], [1470, 700], [1340, 700]], [{ i: 0, ms: 3500, texto: "Ordenando el depósito" }, { i: 2, ms: 3000, texto: "Llevando leña al taller", accion: "stable_hand_carry_parcel_4dir_4f" }], 16, "Cargando materiales");
  if (n("herreria") >= 25) add("stable_hand", "Operario", "taller", [[1420, 556], [1500, 556], [1500, 580], [1420, 580]], [{ i: 1, ms: 4000, texto: "Contando barras de hierro" }], 12, "Junto al depósito de metal");
  if (n("establos") >= 1) add("stable_hand", "Mozo de cuadra", "ecuestre", [[1560, 740], [1620, 740], [1620, 790], [1560, 790]], [{ i: 0, ms: 4000, texto: "Cepillando a los caballos" }, { i: 2, ms: 2000, texto: "Entregando un paquete", accion: "stable_hand_carry_parcel_4dir_4f" }], 18, "Llevando heno a los establos");
  // Comercio (oeste): los comerciantes atienden sus puestos; no se pasean por otros barrios.
  if (ctx.suma >= 18) {
    const puesto = (x: number, y: number, texto: string) => add("merchant", "Comerciante", "mercado", [[x, y], [x, y]], [{ i: 0, ms: 60000, texto }], 1, texto, "vecino");
    puesto(436, 626, "Vendiendo pan fresco");
    puesto(548, 626, "Ofreciendo verduras");
    if (ctx.suma >= 30) puesto(580, 726, "Regateando el precio de la fruta");
    if (n("almacen") >= 9) add("merchant", "Almacenero", "mercado", [[440, 556], [520, 556], [520, 590], [440, 590]], [{ i: 1, ms: 3500, texto: "Contando sacos de grano" }], 14, "Revisando el almacén", "vecino");
  }
  // Agricultor de los huertos de las manzanas pequeñas.
  const huerto = patiosPlan().find((q) => q.tipo === "pequena");
  if (huerto && ctx.suma >= 18) add("farmer", "Jardinero", "residencial", [[huerto.x - 60, huerto.y + 30], [huerto.x + 60, huerto.y + 30]], [{ i: 0, ms: 4000, texto: "Cuidando el jardín" }, { i: 1, ms: 4000, texto: "Regando las flores" }], 12, "Yendo al jardín", "vecino");
  if (n("cuartel") >= 5) add("knight_captain", "Capitán", "militar", [[1340, 860], [1450, 860], [1450, 920], [1340, 920]], [{ i: 0, ms: 2500, texto: "Dando órdenes a la tropa" }], 20, "Supervisando el entrenamiento");
  if (n("cuartel") >= 9) add("guard_halberd", "Recluta", "militar", [[1420, 872], [1470, 872], [1470, 912], [1420, 912]], [{ i: 2, ms: 2000, texto: "Practicando con la alabarda" }], 26, "Corriendo en el campo de entrenamiento");
  if (s >= 9) add("castle_cook", "Cocinera del castillo", "castillo", ruta("castillo", "plazaN", "plaza", "lO", "lOS", "lO", "plaza", "plazaN"), [{ i: 0, ms: 4000, texto: "Cocinando para el salón", accion: "castle_cook_cook_4dir_4f" }, { i: 4, ms: 3000, texto: "Comprando en el mercado" }], 20, "Yendo al mercado");
  if (s >= 17) add("butler", "Mayordomo", "castillo", s >= 25 ? ruta("patioO", "patio", "patioE", "patio") : ruta("castillo", "plazaN"), [{ i: 1, ms: 3000, texto: "Preparando la sala del trono" }], 16, "Atendiendo el castillo");
  if (s >= 17) quieto("jester", "Bufón", "plaza", CX + 80, 940, "Haciendo malabares para la gente", "jester_juggle_front_24x48_6f");
  if (s >= 25) {
    add("king", "Rey", "castillo", [[CX - 60, 520], [CX + 10, 520]], [{ i: 0, ms: 5000, texto: "Saludando desde el patio" }, { i: 1, ms: 5000, texto: "Pensando en el próximo decreto" }], 10, "Paseando por el patio");
    add("queen", "Reina", "castillo", [[CX + 50, 528], [CX - 10, 528]], [{ i: 0, ms: 6000, texto: "Recibiendo a los nobles" }], 10, "Paseando por el patio");
  }
  if (s >= 33) { add("royal_advisor", "Consejero real", "castillo", ruta("castillo", "plazaN", "plaza", "plazaN"), [{ i: 2, ms: 3000, texto: "Leyendo un edicto en la plaza" }], 16); add("ambassador", "Embajador", "castillo", ruta("portal", "plazaS", "plaza", "plazaN", "castillo", "plazaN", "plaza", "plazaS"), [{ i: 4, ms: 4000, texto: "Esperando audiencia con el rey" }], 18, "Llegando de otro reino"); }
  if (n("jardines") >= 9) add("bard", "Bardo", "plaza", [[840, 868], [1080, 868], [1080, 944], [840, 944]], [{ i: 0, ms: 5000, texto: "Tocando el laúd", accion: "bard_play_lute_4dir_4f" }, { i: 2, ms: 1500, texto: "Saludando al público", accion: "bard_bow_4dir_4f" }], 14, "Buscando público");
  if (n("jardines") >= 25 && s >= 25) { add("princess", "Princesa", "castillo", [[858, 510], [858, 580], [890, 580], [890, 510]], [{ i: 0, ms: 4000, texto: "Cuidando los jardines del castillo" }], 12); add("prince", "Príncipe", "castillo", [[1062, 510], [1062, 580], [1030, 580], [1030, 510]], [{ i: 2, ms: 3000, texto: "Practicando esgrima" }], 14); }
  if (n("biblioteca") >= 17) add("court_wizard", "Erudito", "cultural", ruta("cult", "cultO", "cult", "cultE"), [{ i: 0, ms: 6000, texto: "Estudiando en la biblioteca" }, { i: 2, ms: 2500, texto: "Enseñando a los niños" }], 14, "Camino a la biblioteca");
  if (n("estandartes") >= 10) add("herald", "Heraldo", "plaza", ruta("portal", "plazaS", "plaza", "plazaN", "castillo", "plazaN", "plaza", "plazaS"), [{ i: 2, ms: 3000, texto: "Anunciando las noticias del clan" }], 18, "Recorriendo la avenida");
  if (era >= 4) {
    add("noble_lady", "Dama", "cultural", ruta("plaza", "anE", "anEN", "norte", "cult", "norte", "anEN", "anE"), [{ i: 4, ms: 4000, texto: "Visitando la biblioteca" }], 14, "Paseando");
    add("noble_lord", "Señor", "residencial", ruta("plaza", "lO", "lOC", "lO"), [{ i: 2, ms: 3000, texto: "Revisando sus tierras" }], 14, "Paseando");
  }
  const vecinos = Math.min(12, Math.max(4, Math.ceil(viviendas * 0.75)));
  const roles = ["villager", "farmer", "merchant", "innkeeper", "blacksmith", "fisherman", "elder", "priestess", "bard"] as const;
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

  // Habitantes de las parcelas compradas: cada distrito tiene un oficio y una ruta real de ida y vuelta.
  // No se teletransportan ni cruzan el terreno: rutaSegura vuelve a calcular todos los tramos contra la navegación del reino.
  const oficios: Record<RutaExt["voc"], { rol: string; oficio: string; d: Distrito; trabajo: string; vuelta: string; vel: number; sprite: Npc["sprite"] }> = {
    agricola: { rol: "farmer", oficio: "Labrador", d: "agricola", trabajo: "Revisando la cosecha", vuelta: "Volviendo de los campos", vel: 14, sprite: "vecino" },
    militar: { rol: "guard", oficio: "Guardia", d: "militar", trabajo: "Vigilando el distrito", vuelta: "Regresando al cuartel", vel: 15, sprite: "vecino" },
    residencial: { rol: "villager", oficio: "Vecino", d: "residencial", trabajo: "Visitando a los vecinos", vuelta: "Volviendo a casa", vel: 16, sprite: "vecino" },
    comercial: { rol: "merchant", oficio: "Comerciante", d: "mercado", trabajo: "Revisando los puestos", vuelta: "Llevando mercancía al mercado", vel: 15, sprite: "vecino" },
    noble: { rol: "noble_lady", oficio: "Noble", d: "cultural", trabajo: "Paseando por los jardines", vuelta: "Regresando a la corte", vel: 13, sprite: "vecino" },
    industrial: { rol: "blacksmith", oficio: "Artesano", d: "taller", trabajo: "Revisando el taller", vuelta: "Llevando materiales", vel: 15, sprite: "vecino" },
  };
  for (const rt of ctx.rutas) {
    if (rt.puntos.length < 2) continue;
    const o = oficios[rt.voc], ida = rt.puntos, fin = ida.length - 1;
    const circuito: [number, number][] = [...ida, ...ida.slice(1, -1).reverse()];
    add(o.rol, o.oficio, o.d, circuito, [{ i: 0, ms: 2500, texto: o.vuelta }, { i: fin, ms: 5000, texto: o.trabajo }], o.vel, o.vuelta, o.sprite);
  }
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
    if (q.parada) return { x: q.x0, y: q.y0, dir: q.parada.mira ?? "down", andando: false, paso: Math.floor(ms / 160), texto: q.parada.texto, accion: q.parada.accion };
    const k = q.ms > 0 ? t / q.ms : 0;
    const dx = q.x1 - q.x0, dy = q.y1 - q.y0;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    return { x: q.x0 + dx * k, y: q.y0 + dy * k, dir, andando: true, paso: Math.floor(ms / 125), texto: npc.caminando };
  }
  const q = tramos[0];
  return { x: q.x0, y: q.y0, dir: "down", andando: false, paso: 0, texto: npc.caminando };
}

/** Pose de un animal: recorre su ruta despacio con pausas largas (come, descansa); siempre por celdas libres. Determinista por reloj. */
const PSEUDO = new WeakMap<Animal, Npc>();
export function poseAnimal(an: Animal, ms: number): Pose {
  if (!an.ruta || an.ruta.length < 2) return { x: an.x, y: an.y, dir: an.dir, andando: false, paso: 0, texto: "Descansando" };
  let npc = PSEUDO.get(an);
  if (!npc) {
    const vel = an.especie === "horse" ? 7 : an.especie === "chicken" ? 5 : 6;
    npc = { id: an.id, rol: an.especie, nombre: an.especie, oficio: "animal", d: "plaza", ruta: an.ruta, paradas: an.ruta.map((_, i) => ({ i, ms: 3500 + ((i * 1700 + an.desfase) % 5000), texto: i % 2 ? "Comiendo" : "Descansando" })), vel, desfase: an.desfase, caminando: "Paseando" };
    PSEUDO.set(an, npc);
  }
  return poseDe(npc, ms);
}
