/**
 * CastleKingdom (16 × 16, paleta de 58 colores): construcción modular de torres, casa de guardia y puente, y descripción de los
 * conjuntos autotile de 47 piezas (muro, foso, orilla). Puro y sin DOM: el renderizador solo recorre las capas que devuelve.
 *
 * Las medidas salen de los nombres de archivo del paquete (`..._32x16`, `..._6f`) y de `castle_database.csv`; las reglas de conexión
 * de los autotiles salen de los `.tsx` (Tilesets/*.tsx): `tests/reino-castillo-kit.test.mjs` compara `WANG47` con cada `.tsx`
 * del paquete y comprueba que la animación es de 6 cuadros de 160 ms, así que las coordenadas no se inventan.
 * Ninguna imagen se estira: cada capa se dibuja a su tamaño nativo (escala entera 1:1, vecino más cercano).
 */
export const KIT_BASE = "/game/el-dorado/clanes/muralla";

export type FormaTorre = "round" | "square";
export type Material = "light" | "dark";
export type Techo = "red" | "blue" | "green" | "slate";
export const TECHOS: readonly Techo[] = ["red", "blue", "green", "slate"];

/** Una capa de un sprite compuesto: posición relativa al pie (centro de la base, línea del suelo). */
export type CapaKit = { archivo: string; dx: number; dy: number; w: number; h: number; cuadros?: number; fps?: number; estatico?: number };

export type TorreSpec = { forma: FormaTorre; material: Material; pisos: number; techo: Techo | null; puerta: boolean };
const f = (n: string) => `${KIT_BASE}/${n}`;

/** Altura de una torre modular: base (32) + `pisos` cuerpos intermedios repetibles (16) + remate almenado (32). El tejado cónico cubre las almenas. */
export const alturaTorre = (s: TorreSpec) => 32 + 16 * s.pisos + 32 + (s.techo ? 16 : 0);

/** Capas de una torre, de abajo arriba (el orden de dibujo es el orden de la lista). Base, cuerpos, remate y, si lleva, tejado. */
export function capasTorre(s: TorreSpec): CapaKit[] {
  const n = `${s.forma}_tower_${s.material}`;
  const out: CapaKit[] = [{ archivo: f(`${n}_${s.puerta ? "base_door" : "base"}_32x32.png`), dx: -16, dy: -32, w: 32, h: 32 }];
  let y = -32;
  for (let i = 0; i < s.pisos; i++) { y -= 16; out.push({ archivo: f(`${n}_mid_32x16.png`), dx: -16, dy: y, w: 32, h: 16 }); }
  y -= 32;
  out.push({ archivo: f(`${n}_top_battlements_32x32.png`), dx: -16, dy: y, w: 32, h: 32 });
  if (s.techo) out.push({ archivo: f(`${s.forma}_tower_roof_${s.techo}_32x48.png`), dx: -16, dy: y - 16, w: 32, h: 48 });
  return out;
}
/** Huella en el suelo de una torre (ancho 32, fondo 12): el planificador no coloca nada dentro. */
export const HUELLA_TORRE = { w: 32, h: 12 };

/** `c:torre:round:dark:3:blue:1` → especificación; null si el id no es una torre del kit. */
export function parseTorre(id: string): TorreSpec | null {
  const m = /^c:torre:(round|square):(light|dark):([0-4]):(red|blue|green|slate|x):([01])$/.exec(id);
  if (!m) return null;
  return { forma: m[1] as FormaTorre, material: m[2] as Material, pisos: Number(m[3]), techo: m[4] === "x" ? null : (m[4] as Techo), puerta: m[5] === "1" };
}
export const idTorre = (s: TorreSpec) => `c:torre:${s.forma}:${s.material}:${s.pisos}:${s.techo ?? "x"}:${s.puerta ? 1 : 0}`;

export type EstadoPorton = "cerrado" | "entreabierto" | "abierto" | "rastrillo";
/**
 * Casa de guardia (80 × 64, el arco mide 22 px y las hojas 22 × 34). Las hojas o el rastrillo (6 cuadros, se muestra el último = alzado
 * o el primero = bajado) van dentro del arco, apoyadas en el suelo. El cuerpo de 64 px de ancho llena justo el hueco de 4 celdas.
 */
export function capasPorton(material: Material, estado: EstadoPorton): CapaKit[] {
  const cuerpo = { archivo: f(`gatehouse_${material}_80x64.png`), dx: -40, dy: -64, w: 80, h: 64 };
  const puertaDy = -34;
  if (estado === "rastrillo") return [cuerpo, { archivo: f("portcullis_raise_22x34_6f.png"), dx: -11, dy: puertaDy, w: 22, h: 34, cuadros: 6, estatico: 2 }];
  const arch = estado === "cerrado" ? "closed" : estado === "entreabierto" ? "ajar" : "open";
  return [cuerpo, { archivo: f(`gate_doors_${arch}_22x34.png`), dx: -11, dy: puertaDy, w: 22, h: 34 }];
}
/** Puente levadizo: 8 cuadros de 32 × 80 que se bajan una sola vez; la ciudad lo muestra bajado (cuadro 7) cuando cruza agua real. */
export const PUENTE = { archivo: f("drawbridge_lowering_32x80_8f.png"), w: 32, h: 80, cuadros: 8, bajado: 7 };

// ---------- Conjuntos autotile (hoja de 8 × 6 celdas de 16 px; los animados apilan 6 bloques de 128 × 96) ----------
export type Tileset = { archivo: string; cuadros: number; ms: number };
/** 160 ms por cuadro, tomado de los `.tsx` (animation / frame duration). */
export const MS_CUADRO = 160;
export const TILESETS = {
  muro_claro: { archivo: f("castle_wall_light_overlay_47.png"), cuadros: 1, ms: 0 },
  muro_oscuro: { archivo: f("castle_wall_dark_overlay_47.png"), cuadros: 1, ms: 0 },
  muro_agua_claro: { archivo: f("castle_wall_light_in_moat_47_6f.png"), cuadros: 6, ms: MS_CUADRO },
  muro_agua_oscuro: { archivo: f("castle_wall_dark_in_moat_47_6f.png"), cuadros: 6, ms: MS_CUADRO },
  orilla: { archivo: f("moat_grass_bank_over_water_47_6f.png"), cuadros: 6, ms: MS_CUADRO },
} as const satisfies Record<string, Tileset>;
export type NombreTileset = keyof typeof TILESETS;
/** El tile 47 de cada hoja es el terreno inferior completo (agua en el foso, suelo en los demás). */
export const TILE_TERRENO_INFERIOR = 47;
/** Origen (px) del tile `t` en el cuadro `c` de una hoja: columnas de 8, 48 tiles por bloque. */
export const origenTile = (t: number, cuadro = 0): [number, number] => [(t % 8) * 16, Math.floor(t / 8) * 16 + cuadro * 96];
export const cuadroAnimado = (ts: Tileset, tms: number) => (ts.cuadros > 1 ? Math.floor(tms / ts.ms) % ts.cuadros : 0);
