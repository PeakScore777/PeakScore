// Royal Kingdom 5.0 · Heráldica por clan con piezas reales de CastleKingdom (08_Heraldry).
// La identidad sale SOLO de los datos persistentes del clan (color, estandarte, emblema): el mismo clan tiene siempre el mismo escudo,
// bandera colgante, gallardete, estandarte y tabardo, sin azar por dibujo. Capas del escudo (README): campo -> emblema -> marco, sin reescalar.
import { KIT_BASE } from "./castillo-kit";

const K = "/game/el-dorado/clanes/kingdom/assets";
export type Tintura = "gules" | "azure" | "vert" | "purpure" | "sable";
export type Division = "plain" | "per_pale" | "quarterly";
export const EMBLEMAS = ["anchor", "boar", "crown", "dragon", "eagle", "key", "lion", "moon", "rose", "stag", "star", "sun", "sword", "tower", "tree", "wolf"] as const;
export type Emblema = (typeof EMBLEMAS)[number];

export type Heraldica = {
  tintura: Tintura;
  esquema: string; // p. ej. "gules_or"
  division: Division;
  emblema: Emblema;
  /** Archivos públicos (todos nativos, sin escalar). */
  colgante: string;
  gallardete: string;
  estandarte: string;
  tabardo: string;
  escudo: { campo: string; emblema: string; marco: string };
};

/** FNV-1a de 32 bits: estable entre sesiones y entornos. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** Tintura a partir del tono del color del clan (#rrggbb); grises y oscuros dan sable. */
export function tinturaDeColor(hex: string): Tintura {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return ["gules", "azure", "vert", "purpure", "sable"][hash32(hex) % 5] as Tintura;
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (mx < 0.28 || d < 0.12) return "sable";
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h < 40 || h >= 330) return "gules";
  if (h < 75) return "gules"; // naranjas y amarillos: el rojo heráldico es el más cercano con estandarte propio
  if (h < 170) return "vert";
  if (h < 255) return "azure";
  return "purpure";
}

// Piezas que existen en el paquete para cada tintura (no se inventa ninguna combinación).
const ESQUEMAS: Record<Tintura, string[]> = { gules: ["gules_or", "gules_argent"], azure: ["azure_argent", "azure_or"], vert: ["vert_or"], purpure: ["purpure_argent"], sable: ["sable_or"] };
const CAMPOS_PLAIN = new Set(["gules_or", "azure_argent", "purpure_argent", "sable_or", "vert_or"]);
const COLGANTES: Record<Tintura, string[]> = { gules: ["lion_gules"], azure: ["eagle_azure", "sun_azure"], vert: ["tower_vert"], purpure: ["rose_purpure"], sable: ["dragon_sable"] };
const ESTANDARTES: Record<Tintura, string> = { gules: "lion_gules", azure: "eagle_azure", vert: "tree_vert", purpure: "moon_purpure", sable: "wolf_sable" };
const GALLARDETES = ["key", "stag", "star"];

export function heraldicaDe(color: string, estandarte: string, emblema: string): Heraldica {
  const tintura = tinturaDeColor(color);
  const h = hash32(`${estandarte}|${emblema}|${color}`);
  const esquemas = ESQUEMAS[tintura];
  const esquema = esquemas[h % esquemas.length];
  const divs: Division[] = CAMPOS_PLAIN.has(esquema) ? ["plain", "per_pale", "quarterly"] : ["per_pale", "quarterly"];
  const division = divs[(h >>> 4) % divs.length];
  const em = EMBLEMAS[(h >>> 8) % EMBLEMAS.length];
  const cols = COLGANTES[tintura];
  const campo = `field_heater_${division}_${esquema}_32x32.png`;
  return {
    tintura, esquema, division, emblema: em,
    colgante: `${K}/hanging_banner_${cols[(h >>> 12) % cols.length]}_16x32.png`,
    gallardete: `${K}/pennant_${GALLARDETES[(h >>> 16) % GALLARDETES.length]}_32x16.png`,
    estandarte: `${K}/standard_${ESTANDARTES[tintura]}_32x32_6f.png`,
    tabardo: `${K}/tabard_icon_${esquema}_16x16.png`,
    escudo: { campo: `${K}/${campo}`, emblema: `${K}/emblem_${em}_sable_16x16.png`, marco: `${K}/shield_heater_frame_32x32.png` },
  };
}

export const ESTANDARTE = { w: 32, h: 32, cuadros: 6, fps: 8 };
export const COLGANTE = { w: 16, h: 32 };
export const GALLARDETE = { w: 32, h: 16 };
export const ESCUDO = { w: 32, h: 32, emblemaW: 16, emblemaDx: 8, emblemaDy: 8 };
export const TABARDO = { w: 16, h: 16 };
/** Ruta usada solo para que el inventario enlace las piezas con su exportación. */
export const RUTA_KIT = KIT_BASE;
