import { MODOS } from "./rangos";

/**
 * Plaza de la Arena de Duelos (datos puros, sin dibujar): medidas, portales,
 * obstáculos y puntos de aparición. El motor y las pruebas leen lo mismo.
 * Unidades: píxeles del mundo (1 píxel = 1 píxel de arte; se amplía en pantalla).
 */
export const LW = 1240;
export const LH = 800;

/** Zona caminable (los pies del personaje). */
export const CAMINABLE = { x0: 86, y0: 262, x1: LW - 86, y1: LH - 52 };

export type Portal = { modo: number; nombre: string; titulo: string; x: number; y: number; color: string; jugadores: number };
const PORTAL_X = [310, 465, 620, 775, 930];
export const PORTALES: Portal[] = MODOS.map((m, i) => ({ modo: m.modo, nombre: m.nombre, titulo: m.titulo, x: PORTAL_X[i], y: 252, color: m.color, jugadores: m.jugadores }));
/** Plataformas de equipo: una a cada lado de cada portal (0 = izquierda, 1 = derecha). Pararse en una es unirse; salir caminando es irse. */
export const PAD_RADIO = 19;
export const PAD_DY = 98;
export const padXY = (p: Portal, lado: 0 | 1) => ({ x: p.x + (lado === 0 ? -32 : 32), y: p.y + PAD_DY });
/** Un equipo solo está completo cuando alcanza todos los cupos de su lado. */
export function ladoCompleto(ocupantes: number, cupos: number): boolean {
  return Number.isFinite(ocupantes) && Number.isFinite(cupos) && cupos > 0 && ocupantes >= cupos;
}

export function padEn(x: number, y: number): { modo: number; lado: 0 | 1 } | null {
  for (const p of PORTALES) for (const lado of [0, 1] as const) {
    const c = padXY(p, lado);
    const dx = (x - c.x) / PAD_RADIO, dy = (y - c.y) / (PAD_RADIO * 0.62);
    if (dx * dx + dy * dy <= 1) return { modo: p.modo, lado };
  }
  return null;
}
/** Radio (en píxeles) desde el pie de la puerta en el que se "entra" al portal. */
export const PORTAL_ALCANCE = 46;

export type Obstaculo =
  | { t: "rect"; x: number; y: number; w: number; h: number }
  | { t: "circ"; x: number; y: number; r: number };

export const FUENTE = { x: LW / 2, y: 520 };

export const OBSTACULOS: Obstaculo[] = [
  // Fuente central
  { t: "circ", x: FUENTE.x, y: FUENTE.y - 6, r: 46 },
  // Puestos de mercado (izquierda y derecha)
  { t: "rect", x: 118, y: 488, w: 104, h: 36 },
  { t: "rect", x: LW - 222, y: 488, w: 104, h: 36 },
  // Árboles y arbustos de las esquinas
  { t: "circ", x: 112, y: 330, r: 14 },
  { t: "circ", x: LW - 112, y: 330, r: 14 },
  { t: "circ", x: 110, y: 690, r: 14 },
  { t: "circ", x: LW - 110, y: 690, r: 14 },
  // Bancos
  { t: "rect", x: 300, y: 628, w: 56, h: 14 },
  { t: "rect", x: LW - 356, y: 628, w: 56, h: 14 },
  // Jardineras junto a las puertas laterales
  { t: "rect", x: 200, y: 266, w: 40, h: 18 },
  { t: "rect", x: LW - 240, y: 266, w: 40, h: 18 },
  // Estatuas de las esquinas de la puerta grande
  { t: "circ", x: 540, y: 290, r: 10 },
  { t: "circ", x: 700, y: 290, r: 10 },
];

/** Puntos donde pueden aparecer los jugadores (abanico bajo la fuente, sobre la alfombra). */
export const APARICIONES: { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) out.push({ x: LW / 2 - 108 + c * 36 + (r % 2) * 14, y: 336 + r * 26 });
  return out;
})();

export function dentroDeObstaculo(x: number, y: number, margen = 9): boolean {
  for (const o of OBSTACULOS) {
    if (o.t === "circ") {
      const dx = x - o.x;
      const dy = y - o.y;
      if (dx * dx + dy * dy < (o.r + margen) * (o.r + margen)) return true;
    } else if (x > o.x - margen && x < o.x + o.w + margen && y > o.y - margen && y < o.y + o.h + margen) return true;
  }
  return false;
}

export function esCaminable(x: number, y: number): boolean {
  if (x < CAMINABLE.x0 || x > CAMINABLE.x1 || y < CAMINABLE.y0 || y > CAMINABLE.y1) return false;
  return !dentroDeObstaculo(x, y);
}

/** Mueve (x, y) por (dx, dy) deslizando contra los obstáculos: prueba el eje completo y luego cada eje por separado. */
export function mover(x: number, y: number, dx: number, dy: number): { x: number; y: number; bloqueado: boolean } {
  if (esCaminable(x + dx, y + dy)) return { x: x + dx, y: y + dy, bloqueado: false };
  if (dx !== 0 && esCaminable(x + dx, y)) return { x: x + dx, y, bloqueado: true };
  if (dy !== 0 && esCaminable(x, y + dy)) return { x, y: y + dy, bloqueado: true };
  return { x, y, bloqueado: true };
}

/** Portal cuya puerta está al alcance del punto (null si ninguno). Hace falta estar frente a la puerta, no al costado. */
export function portalCercano(x: number, y: number): Portal | null {
  let mejor: Portal | null = null;
  let dMejor = PORTAL_ALCANCE * PORTAL_ALCANCE;
  for (const p of PORTALES) {
    const dx = x - p.x;
    const dy = y - (p.y + 14);
    const d = dx * dx + dy * dy;
    if (d < dMejor) { dMejor = d; mejor = p; }
  }
  return mejor;
}

export function portalEnPunto(x: number, y: number): Portal | null {
  for (const p of PORTALES) if (x > p.x - 46 && x < p.x + 46 && y > p.y - 120 && y < p.y + 22) return p;
  return null;
}

/** Direcciones LPC: 0 arriba, 1 izquierda, 2 abajo, 3 derecha. */
export function direccionDe(dx: number, dy: number, previa: number): 0 | 1 | 2 | 3 {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return previa as 0 | 1 | 2 | 3;
  if (Math.abs(dx) > Math.abs(dy) * 1.2) return dx < 0 ? 1 : 3;
  if (Math.abs(dy) > Math.abs(dx) * 1.2) return dy < 0 ? 0 : 2;
  // Diagonal: conserva la que ya tenía si encaja, si no el eje dominante.
  const horizontal = dx < 0 ? 1 : 3;
  const vertical = dy < 0 ? 0 : 2;
  return (previa === horizontal || previa === vertical ? previa : Math.abs(dx) >= Math.abs(dy) ? horizontal : vertical) as 0 | 1 | 2 | 3;
}

// ------------------------------------------------------------ Emotes (iconos propios en pixel art, sin emojis)
export type EmoteDef = { id: string; nombre: string; paleta: Record<string, string>; filas: string[] };
const ICON = (id: string, nombre: string, paleta: Record<string, string>, filas: string[]): EmoteDef => ({ id, nombre, paleta, filas });
export const EMOTES: EmoteDef[] = [
  ICON("saludo", "Saludar", { o: "#2b1a0a", s: "#f4c08a", d: "#d99a63" }, [
    "...oo.oo....", "..osoosos...", "..osoosos.o.", "..osssso.oso", "ooossssossso", "osssssssssso", "osssssssssso", ".ossssssddo.", "..osssssdo..", "...ossddo...", "....oooo....", "............",
  ]),
  ICON("risa", "Reír", { o: "#2b1a0a", y: "#ffd23f", h: "#ffe98a", w: "#ffffff" }, [
    "....oooo....", "..ooyyyyoo..", ".oyyyyyyyyo.", ".oyoyyyyoyo.", "oyyyyyyyyyyo", "oyoyyyyyyoyo", "oyooooooooyo", ".oywwwwwwyo.", ".oyywwwwyyo.", "..ooyyyyoo..", "....oooo....", "............",
  ]),
  ICON("corazon", "Corazón", { o: "#3a0a14", r: "#ff3d5a", h: "#ff9aaa" }, [
    "............", ".ooo....ooo.", "orrrooorrro.", "orhrrrrrrro.", "orhrrrrrrro.", "orrrrrrrrro.", ".orrrrrrrro.", "..orrrrrro..", "...orrrro...", "....orro....", ".....oo.....", "............",
  ]),
  ICON("pulgar", "Bien", { o: "#2b1a0a", s: "#f4c08a", d: "#d99a63" }, [
    "......oo....", ".....osso...", ".....osso...", "....ossso...", "ooooosssooo.", "osssssssssso", "osssssssssso", "ossssssssdso", "osssssssdso.", "ossssssddo..", ".ooooooooo..", "............",
  ]),
  ICON("estrella", "Estrella", { o: "#5a3a00", y: "#ffd23f", h: "#fff2a8" }, [
    ".....oo.....", ".....oyo....", "....oyyo....", "ooooyhyyoooo", "oyyyyhyyyyyo", ".oyyyyyyyyo.", "..oyyyyyyo..", "..oyyyyyyo..", ".oyyoooyyyo.", ".oyo...oyyo.", ".oo.....ooo.", "............",
  ]),
  ICON("fuego", "Fuego", { o: "#4a1500", r: "#ff4d1f", y: "#ffd23f", h: "#fff2a8" }, [
    ".....o......", "....oro.....", "....orro.o..", "...orrrooro.", "..orryrrrrro", "..orryyrrrro", ".orryyhyrrro", ".orryhhyrrro", ".orryhhyrro.", "..orryyyrro.", "...oorrroo..", ".....ooo....",
  ]),
];

export const EMOTE_IDS = new Set(EMOTES.map((e) => e.id));
