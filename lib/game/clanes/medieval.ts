/**
 * Biblioteca de activos medievales de `public/assets/clans/medieval/` (un solo lugar para todo lo que no es Pixor).
 *
 * Cada entrada es UN sprite recortado de su PNG (`r` = rectángulo con píxeles visibles): el renderizador nunca carga ni dibuja una hoja
 * entera para pintar un objeto, y cada PNG se pide una sola vez (caché de `imagen()` en reino-escena.ts). Nada se carga hasta que la
 * escena lo dibuja por primera vez. No hay modelos 3D en el cliente: solo PNG.
 *
 * Los nombres de objeto en la escena son `m:<id>` (por ejemplo `m:casa_hay_1`). Los Pixor siguen en pixor.ts (`x:`).
 * El inventario completo (qué se usa, qué es variante, qué se excluye y por qué) vive aquí mismo en `FAMILIAS` y `clasificar`.
 * Licencias: Pixor CC0; Fan-tasy Tileset (Free) de Szadi art., ver su documentación; Toen's Medieval Strategy CC BY 4.0 (evaluado en 4.4, no se integra: ver clasificar);
 * los `mediev-*` y castle-01/02 llegaron con el paquete del proyecto. Verificar la licencia de cada uno antes de distribuir.
 */
import { PIXOR_BASE, PIEZAS_PIXOR } from "@/lib/game/clanes/pixor";

export type ActivoMedieval = {
  familia: string;
  funcion: string;
  /** ruta relativa a /assets/clans/medieval */
  ruta: string;
  /** tamaño del PNG */
  w: number; h: number;
  /** recorte [x, y, ancho, alto] con los píxeles visibles (o el cuadro de animación) */
  r: [number, number, number, number];
  anim?: { cuadros: number; paso: number; fps: number };
  /** los edificios mediev-* son de 200 px: al reducirlos se suavizan; el resto es pixel art de 16 px y va con vecino más cercano */
  suave?: boolean;
};

export const MEDIEVAL: Record<string, ActivoMedieval> = {
  casa_hay_1: { familia: "casas_hay", funcion: "Vivienda de las manzanas residenciales", ruta: "The Fan-tasy Tileset (Free)/Art/Buildings/House_Hay_1.png", w: 88, h: 103, r: [0, 0, 88, 103] },
  casa_hay_2: { familia: "casas_hay", funcion: "Vivienda de las manzanas residenciales", ruta: "The Fan-tasy Tileset (Free)/Art/Buildings/House_Hay_2.png", w: 157, h: 112, r: [0, 0, 157, 112] },
  casa_hay_3: { familia: "casas_hay", funcion: "Vivienda de las manzanas residenciales", ruta: "The Fan-tasy Tileset (Free)/Art/Buildings/House_Hay_3.png", w: 180, h: 128, r: [0, 0, 180, 128] },
  casa_hay_4: { familia: "casas_hay", funcion: "Vivienda de las manzanas residenciales", ruta: "The Fan-tasy Tileset (Free)/Art/Buildings/House_Hay_4_Purple.png", w: 128, h: 128, r: [0, 0, 128, 128] },
  pozo_hay: { familia: "pozo_hay", funcion: "Pozo de plazoleta de barrio", ruta: "The Fan-tasy Tileset (Free)/Art/Buildings/Well_Hay_1.png", w: 56, h: 75, r: [0, 0, 56, 75] },
  arco_distrito: { familia: "arco_distrito", funcion: "Arco de paso entre bulevar y anillo (no es portón territorial)", ruta: "The Fan-tasy Tileset (Free)/Art/Buildings/CityWall_Gate_1.png", w: 80, h: 96, r: [0, 4, 80, 92] },
  estandarte_purpura: { familia: "estandarte_purpura", funcion: "Estandarte de jardines y biblioteca", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Banner_Stick_1_Purple.png", w: 24, h: 59, r: [0, 0, 24, 59] },
  barril: { familia: "barril", funcion: "Barril de puestos y talleres", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Barrel_Small_Empty.png", w: 16, h: 20, r: [0, 0, 16, 20] },
  cesta: { familia: "cesta", funcion: "Cesta de puestos del mercado", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Basket_Empty.png", w: 22, h: 17, r: [0, 0, 22, 17] },
  banco_1: { familia: "banco", funcion: "Banco de plazas", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Bench_1.png", w: 14, h: 30, r: [0, 0, 14, 30] },
  banco_3: { familia: "banco", funcion: "Banco ancho de plazas", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Bench_3.png", w: 14, h: 14, r: [0, 0, 14, 14] },
  tablon: { familia: "tablon_anuncios", funcion: "Tablón de anuncios cívico", ruta: "The Fan-tasy Tileset (Free)/Art/Props/BulletinBoard_1.png", w: 44, h: 42, r: [0, 0, 44, 42] },
  tocon: { familia: "tocon", funcion: "Tocón de leñador del depósito de madera", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Chopped_Tree_1.png", w: 32, h: 31, r: [0, 0, 32, 31] },
  caja_grande: { familia: "cajas", funcion: "Caja de almacén", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Crate_Large_Empty.png", w: 24, h: 29, r: [0, 0, 24, 29] },
  caja_media: { familia: "cajas", funcion: "Caja cerrada de almacén", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Crate_Medium_Closed.png", w: 16, h: 21, r: [0, 0, 16, 21] },
  abrevadero: { familia: "abrevadero", funcion: "Abrevadero de establos", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Crate_Water_1.png", w: 30, h: 22, r: [0, 0, 30, 22] },
  hogar: { familia: "hogar", funcion: "Hoguera de cuartel y talleres (estática)", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Fireplace_1.png", w: 30, h: 26, r: [0, 0, 30, 26] },
  heno: { familia: "heno", funcion: "Fardo de heno de establos", ruta: "The Fan-tasy Tileset (Free)/Art/Props/HayStack_2.png", w: 29, h: 32, r: [0, 0, 29, 32] },
  farola_hay: { familia: "farola", funcion: "Farola doble de avenidas y plazas", ruta: "The Fan-tasy Tileset (Free)/Art/Props/LampPost_3.png", w: 46, h: 62, r: [0, 0, 46, 62] },
  planta: { familia: "planta", funcion: "Planta de jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Plant_2.png", w: 15, h: 11, r: [0, 0, 15, 11] },
  saco: { familia: "saco", funcion: "Saco de almacén y puestos", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Sack_3.png", w: 16, h: 14, r: [0, 0, 16, 14] },
  letrero_1: { familia: "letrero", funcion: "Letrero direccional de cruces", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Sign_1.png", w: 24, h: 22, r: [0, 0, 24, 22] },
  letrero_2: { familia: "letrero", funcion: "Letrero direccional de cruces", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Sign_2.png", w: 24, h: 22, r: [0, 0, 24, 22] },
  mesa: { familia: "mesa", funcion: "Mesa de puestos y tabernas", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Table_Medium_1.png", w: 42, h: 39, r: [0, 0, 42, 39] },
  fogata_anim: { familia: "hogar", funcion: "Fogata animada del patio de armas", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Animation/Animation_Campfire.png", w: 256, h: 32, r: [0, 0, 32, 32], anim: { cuadros: 8, paso: 32, fps: 8 } },
  flores_rojas_a: { familia: "flores", funcion: "Parterre animado", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Animation/Flowers_Red.png", w: 768, h: 32, r: [0, 0, 32, 32], anim: { cuadros: 8, paso: 96, fps: 6.7 } },
  flores_rojas_b: { familia: "flores", funcion: "Parterre animado", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Animation/Flowers_Red.png", w: 768, h: 32, r: [32, 0, 32, 32], anim: { cuadros: 8, paso: 96, fps: 6.7 } },
  flores_rojas_c: { familia: "flores", funcion: "Parterre animado", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Animation/Flowers_Red.png", w: 768, h: 32, r: [64, 0, 32, 32], anim: { cuadros: 8, paso: 96, fps: 6.7 } },
  flores_blancas_a: { familia: "flores", funcion: "Parterre animado", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Animation/Flowers_White.png", w: 768, h: 32, r: [0, 0, 32, 32], anim: { cuadros: 8, paso: 96, fps: 6.7 } },
  flores_blancas_b: { familia: "flores", funcion: "Parterre animado", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Animation/Flowers_White.png", w: 768, h: 32, r: [32, 0, 32, 32], anim: { cuadros: 8, paso: 96, fps: 6.7 } },
  flores_blancas_c: { familia: "flores", funcion: "Parterre animado", ruta: "The Fan-tasy Tileset (Free)/Art/Props/Animation/Flowers_White.png", w: 768, h: 32, r: [64, 0, 32, 32], anim: { cuadros: 8, paso: 96, fps: 6.7 } },
  arbol_1: { familia: "arboles", funcion: "Árbol de parque y arrabal", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Tree_Emerald_1.png", w: 64, h: 63, r: [0, 0, 64, 63] },
  arbol_2: { familia: "arboles", funcion: "Árbol de parque y arrabal", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Tree_Emerald_2.png", w: 46, h: 63, r: [0, 0, 46, 63] },
  arbol_3: { familia: "arboles", funcion: "Árbol de parque y arrabal", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Tree_Emerald_3.png", w: 52, h: 92, r: [0, 0, 52, 92] },
  arbol_4: { familia: "arboles", funcion: "Árbol de parque y arrabal", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Tree_Emerald_4.png", w: 48, h: 93, r: [0, 0, 48, 93] },
  arbusto_1: { familia: "arbustos", funcion: "Seto y arbusto de jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Bush_Emerald_1.png", w: 40, h: 29, r: [0, 0, 40, 29] },
  arbusto_2: { familia: "arbustos", funcion: "Seto y arbusto de jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Bush_Emerald_2.png", w: 48, h: 16, r: [0, 0, 48, 16] },
  arbusto_3: { familia: "arbustos", funcion: "Seto y arbusto de jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Bush_Emerald_3.png", w: 28, h: 28, r: [0, 0, 28, 28] },
  arbusto_4: { familia: "arbustos", funcion: "Seto y arbusto de jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Bush_Emerald_4.png", w: 16, h: 28, r: [0, 0, 16, 28] },
  arbusto_5: { familia: "arbustos", funcion: "Seto y arbusto de jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Bush_Emerald_5.png", w: 14, h: 14, r: [0, 0, 14, 14] },
  arbusto_6: { familia: "arbustos", funcion: "Seto y arbusto de jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Bush_Emerald_6.png", w: 15, h: 10, r: [0, 0, 15, 10] },
  arbusto_7: { familia: "arbustos", funcion: "Seto y arbusto de jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Trees and Bushes/Bush_Emerald_7.png", w: 12, h: 9, r: [0, 0, 12, 9] },
  roca_1: { familia: "rocas", funcion: "Roca de arrabal y jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Rocks/Rock_Brown_1.png", w: 28, h: 13, r: [0, 0, 28, 13] },
  roca_2: { familia: "rocas", funcion: "Roca de arrabal y jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Rocks/Rock_Brown_2.png", w: 15, h: 29, r: [0, 0, 15, 29] },
  roca_4: { familia: "rocas", funcion: "Roca de arrabal y jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Rocks/Rock_Brown_4.png", w: 27, h: 26, r: [0, 0, 27, 26] },
  roca_6: { familia: "rocas", funcion: "Roca de arrabal y jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Rocks/Rock_Brown_6.png", w: 14, h: 13, r: [0, 0, 14, 13] },
  roca_9: { familia: "rocas", funcion: "Roca de arrabal y jardín", ruta: "The Fan-tasy Tileset (Free)/Art/Rocks/Rock_Brown_9.png", w: 9, h: 11, r: [0, 0, 9, 11] },
  forja: { familia: "forja", funcion: "Herrería del distrito industrial", ruta: "mediev-blacksmith-forge-workshop-building-094-v10-2026-03-25T19-14-54.png", w: 200, h: 200, r: [13, 14, 174, 171], suave: true },
  puerta_ciudadela: { familia: "puerta_ciudadela", funcion: "Entrada monumental de la ciudadela", ruta: "mediev-drawbridge-gate-castle-entrance-073-v8-2026-03-25T19-14-54.png", w: 200, h: 200, r: [11, 26, 177, 143], suave: true },
  puesto_1: { familia: "puestos_mercado", funcion: "Puesto del mercado", ruta: "mediev-market-stall-trading-booth-069-v7-2026-03-25T19-14-54.png", w: 200, h: 200, r: [29, 14, 149, 168], suave: true },
  puesto_2: { familia: "puestos_mercado", funcion: "Puesto del mercado", ruta: "mediev-market-stall-trading-booth-079-v8-2026-03-25T19-14-54.png", w: 200, h: 200, r: [30, 31, 144, 141], suave: true },
  puesto_3: { familia: "puestos_mercado", funcion: "Puesto del mercado", ruta: "mediev-market-stall-trading-booth-099-v10-2026-03-25T19-14-54.png", w: 200, h: 200, r: [9, 7, 182, 181], suave: true },
  taberna_1: { familia: "tabernas", funcion: "Taberna de distrito", ruta: "mediev-tavern-inn-drinking-establishment-015-v2-2026-03-25T19-14-54.png", w: 200, h: 200, r: [5, 9, 190, 181], suave: true },
  taberna_2: { familia: "tabernas", funcion: "Taberna de distrito", ruta: "mediev-tavern-inn-drinking-establishment-055-v6-2026-03-25T19-14-54.png", w: 200, h: 200, r: [15, 4, 172, 179], suave: true },
  taberna_3: { familia: "tabernas", funcion: "Taberna de distrito", ruta: "mediev-tavern-inn-drinking-establishment-065-v7-2026-03-25T19-14-54.png", w: 200, h: 200, r: [6, 10, 189, 178], suave: true },
  taberna_4: { familia: "tabernas", funcion: "Taberna de distrito", ruta: "mediev-tavern-inn-drinking-establishment-085-v9-2026-03-25T19-14-54.png", w: 200, h: 200, r: [8, 26, 184, 147], suave: true },
  vigia_roca: { familia: "vigias", funcion: "Vigía sobre roca (puesto de la muralla)", ruta: "mediev-watchtower-guard-stone-tower-002-2026-03-25T19-14-54.png", w: 200, h: 200, r: [48, 12, 103, 159], suave: true },
  vigia_piedra: { familia: "vigias", funcion: "Torre de piedra (puesto de la muralla)", ruta: "mediev-watchtower-guard-stone-tower-022-v3-2026-03-25T19-14-54.png", w: 200, h: 200, r: [67, 21, 66, 159], suave: true },
  pendon_plata: { familia: "pendon", funcion: "Pendón plateado de la plaza real", ruta: "castle-01.png", w: 224, h: 192, r: [35, 32, 28, 122] },};

export type SpriteMedieval = { url: string; sx: number; sy: number; sw: number; sh: number; cuadros: number; paso: number; fps: number; suave: boolean };
/** Interpreta `m:casa_hay_1`. Devuelve null si el activo no existe. */
export function spriteMedieval(id: string): SpriteMedieval | null {
  if (!id.startsWith("m:")) return null;
  const a = MEDIEVAL[id.slice(2)];
  if (!a) return null;
  return { url: `${PIXOR_BASE}/${encodeURI(a.ruta)}`, sx: a.r[0], sy: a.r[1], sw: a.r[2], sh: a.r[3], cuadros: a.anim?.cuadros ?? 1, paso: a.anim?.paso ?? 0, fps: a.anim?.fps ?? 0, suave: !!a.suave };
}

// ---------- Terreno de Fan-tasy (tilesets de 16 px) ----------
/** Baldosas lisas del interior de Tileset_Road.png (x, y de cada una): camino de tierra batida para las calles de barrio. */
export const CAMINO_HAY = { ruta: "The Fan-tasy Tileset (Free)/Art/Ground Tileset/Tileset_Road.png", baldosas: [[0, 128], [16, 128], [32, 128], [0, 144], [16, 144], [32, 144]] as const };
/** Agua lisa de Tileset_Water.png (4 cuadros de animación, 96 px de separación) y baldosas con ondas, para el estanque del jardín real. */
export const AGUA_HAY = { ruta: "The Fan-tasy Tileset (Free)/Art/Water and Sand/Tileset_Water.png", base: [32, 16] as const, paso: 96, cuadros: 4, ondas: [[0, 128], [16, 128], [32, 128]] as const };

// ---------- Selector determinista ----------
/** Mezcla de enteros sin azar: el mismo (x, y, ...) da siempre el mismo número. */
export function hash32(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const v of n) { h ^= Math.round(v) | 0; h = Math.imul(h, 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13; }
  return h >>> 0;
}
export const elegir = <T,>(lista: readonly T[], ...clave: number[]): T => lista[hash32(...clave) % lista.length];

// ---------- Inventario por familias ----------
export type Estado = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const ESTADOS: Record<Estado, string> = { 1: "Integrado", 2: "Pendiente de integración", 3: "Variante alternativa", 4: "Archivo fuente", 5: "Recurso incompatible", 6: "Animación opcional", 7: "Recurso decorativo" };
export type Familia = { id: string; nombre: string; origen: "pixor" | "fan-tasy" | "mediev"; /** ids `m:` o `x:` que la representan */ ids: string[]; funcion: string };

const delCat = (fam: string) => Object.entries(MEDIEVAL).filter(([, a]) => a.familia === fam).map(([k]) => `m:${k}`);
/** Familias compatibles con la ciudad (el denominador del porcentaje de aprovechamiento). Las variantes de tamaño, orientación, formato y estilo no cuentan aparte. */
export const FAMILIAS: Familia[] = [
  ...(Object.keys(PIEZAS_PIXOR) as (keyof typeof PIEZAS_PIXOR)[]).map((p): Familia => ({ id: p, nombre: `Pixor ${p}`, origen: "pixor", ids: [`x:${p}`], funcion: "Fortificación" })),
  { id: "casas_hay", nombre: "Casas de paja (House_Hay 1-4)", origen: "fan-tasy", ids: delCat("casas_hay"), funcion: "Viviendas en manzanas" },
  { id: "pozo_hay", nombre: "Pozo de paja", origen: "fan-tasy", ids: delCat("pozo_hay"), funcion: "Pozo de plazoleta" },
  { id: "arco_distrito", nombre: "Arco de piedra (CityWall_Gate_1)", origen: "fan-tasy", ids: delCat("arco_distrito"), funcion: "Arco de distrito sobre el bulevar" },
  { id: "estandarte_purpura", nombre: "Estandarte púrpura", origen: "fan-tasy", ids: delCat("estandarte_purpura"), funcion: "Jardines y biblioteca" },
  { id: "barril", nombre: "Barril", origen: "fan-tasy", ids: delCat("barril"), funcion: "Mercado, talleres" },
  { id: "cesta", nombre: "Cesta", origen: "fan-tasy", ids: delCat("cesta"), funcion: "Puestos" },
  { id: "banco", nombre: "Bancos", origen: "fan-tasy", ids: delCat("banco"), funcion: "Plazas y parque" },
  { id: "tablon_anuncios", nombre: "Tablón de anuncios", origen: "fan-tasy", ids: delCat("tablon_anuncios"), funcion: "Plaza real y mercado" },
  { id: "tocon", nombre: "Tocón", origen: "fan-tasy", ids: delCat("tocon"), funcion: "Depósito de madera" },
  { id: "cajas", nombre: "Cajas", origen: "fan-tasy", ids: delCat("cajas"), funcion: "Almacenes" },
  { id: "abrevadero", nombre: "Abrevadero", origen: "fan-tasy", ids: delCat("abrevadero"), funcion: "Establos" },
  { id: "hogar", nombre: "Hoguera / fogata animada", origen: "fan-tasy", ids: delCat("hogar"), funcion: "Cuartel y talleres" },
  { id: "heno", nombre: "Fardo de heno", origen: "fan-tasy", ids: delCat("heno"), funcion: "Establos" },
  { id: "farola", nombre: "Farola doble", origen: "fan-tasy", ids: delCat("farola"), funcion: "Avenidas y plazas" },
  { id: "planta", nombre: "Planta", origen: "fan-tasy", ids: delCat("planta"), funcion: "Jardines" },
  { id: "saco", nombre: "Saco", origen: "fan-tasy", ids: delCat("saco"), funcion: "Almacenes y puestos" },
  { id: "letrero", nombre: "Letreros", origen: "fan-tasy", ids: delCat("letrero"), funcion: "Cruces de calles" },
  { id: "mesa", nombre: "Mesa", origen: "fan-tasy", ids: delCat("mesa"), funcion: "Puestos y tabernas" },
  { id: "arboles", nombre: "Árboles", origen: "fan-tasy", ids: delCat("arboles"), funcion: "Parque y periferia" },
  { id: "arbustos", nombre: "Arbustos", origen: "fan-tasy", ids: delCat("arbustos"), funcion: "Setos de jardines" },
  { id: "rocas", nombre: "Rocas", origen: "fan-tasy", ids: delCat("rocas"), funcion: "Periferia y jardines" },
  { id: "flores", nombre: "Flores animadas", origen: "fan-tasy", ids: delCat("flores"), funcion: "Parterres" },
  { id: "camino_hay", nombre: "Tileset_Road (camino de tierra)", origen: "fan-tasy", ids: ["suelo:camino_hay"], funcion: "Calles de barrio" },
  { id: "agua_hay", nombre: "Tileset_Water (agua)", origen: "fan-tasy", ids: ["suelo:agua_hay"], funcion: "Estanque del jardín real" },
  { id: "forja", nombre: "Herrería (mediev-blacksmith)", origen: "mediev", ids: delCat("forja"), funcion: "Distrito industrial" },
  { id: "puerta_ciudadela", nombre: "Puerta con torres (mediev-drawbridge-gate)", origen: "mediev", ids: delCat("puerta_ciudadela"), funcion: "Entrada de la ciudadela" },
  { id: "puestos_mercado", nombre: "Puestos de mercado (3)", origen: "mediev", ids: delCat("puestos_mercado"), funcion: "Mercado" },
  { id: "tabernas", nombre: "Tabernas (4)", origen: "mediev", ids: delCat("tabernas"), funcion: "Tabernas de distrito" },
  { id: "vigias", nombre: "Vigías (2)", origen: "mediev", ids: delCat("vigias"), funcion: "Puestos de la muralla" },
  { id: "ladrillo_real", nombre: "castle-02 (ladrillo cenital, panel liso)", origen: "mediev", ids: ["suelo:ladrillo_real"], funcion: "Terraza del palacio y patio de armas" },
  { id: "pendon", nombre: "Pendón de castle-01", origen: "mediev", ids: delCat("pendon"), funcion: "Plaza real" },
];

/**
 * Clasifica cada archivo de la carpeta (ruta relativa) con uno de los siete estados. Es la fuente del inventario: un test recorre la
 * carpeta entera y exige que ningún archivo quede sin clasificar.
 */
export function clasificar(rel: string): { estado: Estado; familia: string; motivo: string } {
  const usados = new Set(Object.values(MEDIEVAL).map((a) => a.ruta));
  if (usados.has(rel)) return { estado: 1, familia: Object.values(MEDIEVAL).find((a) => a.ruta === rel)!.familia, motivo: "se dibuja en la ciudad" };
  const px = /^pixor-library-([a-z-]+)\/(.+)$/.exec(rel);
  if (px) {
    const [, pieza, resto] = px;
    if (/^sprites\/selout\/.*-8-sides\.png$/.test(resto)) return { estado: 1, familia: pieza, motivo: "hoja de 8 orientaciones, estilo selout (muralla y almenas usan sur, este y las diagonales noreste/sureste; el resto, vistas cardinales)" };
    if (/^sprites\/selout\/.*-4-sides\.png$/.test(resto)) return { estado: 3, familia: pieza, motivo: "misma hoja con 4 orientaciones: duplicaría las vistas ya usadas" };
    if (/^sprites\/(clean|flat|retro4)\//.test(resto)) return { estado: 3, familia: pieza, motivo: "estilo alternativo; la ciudad usa selout para no mezclar contornos" };
    if (/^godot\//.test(resto) && resto.endsWith(".png")) return { estado: 4, familia: pieza, motivo: "copia idéntica de la hoja selout para Godot (mismo hash)" };
    if (/\.gif$/.test(resto)) return { estado: 6, familia: pieza, motivo: "vista previa animada; el portón anima por cuadros de la hoja" };
    return { estado: 4, familia: pieza, motivo: "archivo fuente (aseprite/glb/json/licencia): no se carga en el cliente" };
  }
  const f = "The Fan-tasy Tileset (Free)/";
  if (rel.startsWith(f + "Art/Shadows/")) return { estado: 5, familia: "fan_sombras", motivo: "el renderizador ya proyecta su propia sombra (sombra()); duplicarla oscurece dos veces" };
  if (rel.startsWith(f + "Art/Characters/")) return { estado: 5, familia: "fan_personaje", motivo: "los habitantes usan el sistema LPC/vecinos; otro personaje rompería la escala y el estilo" };
  if (rel.startsWith(f + "Art/Buildings/Animations/")) return { estado: 5, familia: "fan_puertas", motivo: "puertas animadas para superponer en interiores; la ciudad no tiene interiores" };
  if (rel.startsWith(f + "Art/Rock Slopes/")) return { estado: 5, familia: "fan_taludes", motivo: "taludes de relieve: el terreno del reino es llano" };
  if (rel.startsWith(f + "Art/Ground Tileset/Tileset_Ground")) return { estado: 7, familia: "fan_hierba", motivo: "parches de otra paleta de verde que la hierba base; mezclarlos rompe el suelo" };
  if (/Art\/(Buildings|Props|Rocks|Trees and Bushes)\/Atlas\//.test(rel)) return { estado: 3, familia: "fan_atlas", motivo: "atlas que repite los PNG individuales ya recortados" };
  if (/Art\/Tileset_Layout/.test(rel)) return { estado: 4, familia: "fan_guia", motivo: "guía de diseño del paquete" };
  if (rel.startsWith(f + "Art/Ground Tileset/Tileset_Road") || rel.startsWith(f + "Art/Water and Sand/")) return { estado: 1, familia: rel.includes("Road") ? "camino_hay" : "agua_hay", motivo: "se pinta como suelo (baldosas lisas de 16 px)" };
  if (rel.startsWith(f + "Tiled/") || /\.(pdf|tsx|tmx|tres|txt)$/.test(rel)) return { estado: 4, familia: "fan_fuente", motivo: "archivos de Tiled/documentación del paquete" };
  if (/^Tile-set - Toen/.test(rel)) return { estado: 5, familia: "toen", motivo: "evaluado en 4.4: tileset de mapa estratégico (casas de 12 px, torres de 16×32, muros de 16 px). Ampliado 3× con vecino más cercano cada píxel mide 3 px frente al 1 px de Pixor y Fan-tasy: mezcla de resoluciones. Sirve para un minimapa del Mapa, no para la ciudad; CC BY 4.0 exige atribución si se usa" };
  if (rel === "castle-01.png") return { estado: 1, familia: "pendon", motivo: "el pendón se recorta; ventanas y vigas del mismo PNG no tienen uso" };
  if (rel === "castle-02.png") return { estado: 1, familia: "ladrillo_real", motivo: "kit CENITAL (vista desde arriba) de ladrillo, píxel 1:1: no sirve como muro en perspectiva, pero su panel liso se pinta como suelo de la terraza del palacio y el patio de armas; marcos y paneles con ventana quedan sin uso" };
  if (/^(Reference Sheet|screen_cap_|shaded grid|Folder\.jpg)/.test(rel)) return { estado: 4, familia: "referencia", motivo: "referencia visual del paquete" };
  if (/\.(skp|url|txt)$/.test(rel)) return { estado: 4, familia: "referencia", motivo: "fuente o enlace de licencia" };
  return { estado: 2, familia: "sin_clasificar", motivo: "pendiente" };
}
