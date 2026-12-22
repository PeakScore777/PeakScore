import { CELL, MAP_H, MAP_W, T, TILE, type WorldMap, type Zone } from "./map";
import { hash2, noise2 } from "./pixel";

/**
 * Geografía compartida del atlas de clanes.
 * Se importa tanto en el navegador como en el servidor para que el lugar
 * dibujado, las regiones explorables y las coordenadas de fundación coincidan.
 */
export const CLAN_WORLD_SEED = 20261222;
// Una sola ciudad metropolitana ocupa unas 3.1 × 2.8 celdas de mapa.
// El océano exterior no contiene ciudades, islas ni centros procedurales repetidos.
export const CLAN_CONTINENT_RADIUS_X = 210;
export const CLAN_CONTINENT_RADIUS_Y = 145;
// Existe una sola ciudad en todo el mundo de clanes. Fuera de esta masa,
// el generador devuelve océano: no se repiten islas al desplazarse.
export const CLAN_CITY_CENTER_X = 24;
export const CLAN_CITY_CENTER_Y = -6;
const CONTINENT_ORIGIN_X = CLAN_CITY_CENTER_X;
const CONTINENT_ORIGIN_Y = CLAN_CITY_CENTER_Y;
export const CLAN_CITY_PRELOAD_MARGIN = 1.12;
const SETTLEMENT_RADIUS = Math.min(MAP_W, MAP_H) * TILE * 0.095;
const CHUNK_CACHE_LIMIT = 32;

export const CLAN_REGION_NAMES: Record<string, string> = {
  pradera: "Llanuras de Aural",
  bosque: "Bosque de Eldoria",
  paramo: "Tierras Altas de Nival",
  desierto: "Mar de Dunas",
  rio: "Costa de las Coronas",
};

type ContinentCenter = { tileX: number; tileY: number };

function cityCenter(): ContinentCenter {
  return { tileX: CONTINENT_ORIGIN_X, tileY: CONTINENT_ORIGIN_Y };
}

/** Devuelve siempre el único centro urbano, independientemente del chunk. */
export function clanContinentCenterForChunk(chunkX: number, chunkY: number): ContinentCenter {
  void chunkX;
  void chunkY;
  return cityCenter();
}

/**
 * Comprueba si un chunk toca el área metropolitana y su pequeño anillo costero.
 * Los sectores de océano lejano no se precargan: se generan bajo demanda al navegar.
 */
export function clanChunkIntersectsContinent(
  chunkX: number,
  chunkY: number,
  center: ContinentCenter,
  margin = CLAN_CITY_PRELOAD_MARGIN,
): boolean {
  const left = Math.trunc(chunkX) * MAP_W - 44;
  const top = Math.trunc(chunkY) * MAP_H - 58;
  const right = left + MAP_W;
  const bottom = top + MAP_H;
  const closestX = Math.max(left, Math.min(center.tileX, right));
  const closestY = Math.max(top, Math.min(center.tileY, bottom));
  const dx = (closestX - center.tileX) / CLAN_CONTINENT_RADIUS_X;
  const dy = (closestY - center.tileY) / CLAN_CONTINENT_RADIUS_Y;
  return dx * dx + dy * dy <= margin * margin;
}

function terrainRegion(terrain: number): { id: string; nombre: string } | null {
  if (terrain === T.GRASS || terrain === T.MEADOW) {
    return { id: "pradera", nombre: CLAN_REGION_NAMES.pradera };
  }
  if (terrain === T.FOREST || terrain === T.SWAMP) {
    return { id: "bosque", nombre: CLAN_REGION_NAMES.bosque };
  }
  if (terrain === T.PARAMO || terrain === T.STONE) {
    return { id: "paramo", nombre: CLAN_REGION_NAMES.paramo };
  }
  if (terrain === T.DESERT) {
    return { id: "desierto", nombre: CLAN_REGION_NAMES.desierto };
  }
  if (terrain === T.SAND) {
    return { id: "rio", nombre: CLAN_REGION_NAMES.rio };
  }
  return null;
}

/**
 * Campo de terreno continuo entre chunks. Una única ciudad ocupa el centro del mundo; el resto de coordenadas es océano.
 */
export function clanTerrainAtGlobalTile(globalX: number, globalY: number): number {
  // Nunca calcula centros vecinos: el mundo tiene una sola ciudad y un océano.
  const center = cityCenter();

  // 1) Una sola masa urbana: una elipse redondeada con irregularidad de costa
  // muy pequeña. El ruido nunca puede cortar la ciudad en varias islas.
  const dx = (globalX - center.tileX) / CLAN_CONTINENT_RADIUS_X;
  const dy = (globalY - center.tileY) / CLAN_CONTINENT_RADIUS_Y;
  const radialDistance = Math.sqrt(dx * dx + dy * dy);
  const coastDetail =
    (noise2((globalX + 431) / 96, (globalY - 287) / 88, CLAN_WORLD_SEED + 20) - 0.5) * 0.075 +
    (noise2((globalX - 173) / 32, (globalY + 211) / 30, CLAN_WORLD_SEED + 21) - 0.5) * 0.018;
  const coast = radialDistance + coastDetail;

  // Océano continuo fuera de una costa única; franja de playa en el borde.
  if (coast > 1.10) return T.DEEP;
  if (coast > 1.025) return T.WATER;
  if (coast > 0.965) return T.SAND;

  // 2) Un solo lago interior, desplazado un poco al norte del centro urbano.
  // Tiene una orilla de arena continua y no se generan lagunas aleatorias adicionales.
  // Lago único, cerca del centro urbano pero fuera del núcleo de fundación.
  const lakeX = (globalX - (center.tileX - 65)) / 38;
  const lakeY = (globalY - (center.tileY - 16)) / 25;
  const lakeRadius = Math.sqrt(lakeX * lakeX + lakeY * lakeY);
  const lakeCoast =
    lakeRadius +
    (noise2((globalX + 77) / 24, (globalY - 19) / 22, CLAN_WORLD_SEED + 48) - 0.5) * 0.045;
  if (lakeCoast < 1.04) return T.WATER;
  if (lakeCoast < 1.13) return T.SAND;

  // Plaza central de la ciudad: el punto de fundación y su anillo de seguridad
  // siempre son pradera transitable, nunca lago, playa, camino ni costa.
  if (radialDistance < 0.24) return T.GRASS;

  // 3) Biomas en manchas amplias que se apoyan sobre la misma masa continental.
  // No afectan la conectividad ni crean huecos hacia el océano.
  const heat = noise2((globalX + 701) / 210, (globalY - 311) / 190, CLAN_WORLD_SEED + 4);
  const moisture = noise2((globalX - 417) / 150, (globalY + 633) / 135, CLAN_WORLD_SEED + 5);
  const relief =
    noise2((globalX + 123) / 92, (globalY - 273) / 84, CLAN_WORLD_SEED + 6) * 0.68 +
    noise2((globalX - 59) / 34, (globalY + 177) / 32, CLAN_WORLD_SEED + 7) * 0.32;

  let biome: number;
  if (relief > 0.84) biome = T.STONE;
  else if (heat < 0.24) biome = T.PARAMO;
  else if (heat > 0.78 && moisture < 0.42) biome = T.DESERT;
  else if (moisture > 0.74 && heat > 0.40) biome = T.FOREST;
  else if (moisture > 0.67) biome = T.SWAMP;
  else if (moisture > 0.54) biome = T.MEADOW;
  else biome = T.GRASS;

  // Red vial de una sola ciudad: avenida sur, eje este y anillo de circunvalación.
  // Las vías solo reemplazan terreno firme; nunca cortan el lago ni la costa.
  const avenueY = center.tileY + 76 + Math.sin((globalX - center.tileX) / 52) * 5;
  const avenueX = center.tileX + 118 + Math.sin((globalY - center.tileY) / 46) * 4;
  const ring = Math.sqrt(
    ((globalX - center.tileX) / 188) ** 2 +
    ((globalY - center.tileY) / 126) ** 2,
  );
  const road =
    Math.abs(globalY - avenueY) < 1.15 ||
    Math.abs(globalX - avenueX) < 1.15 ||
    Math.abs(ring - 0.76) < 0.012;
  return road ? T.PATH : biome;
}

function isLand(terrain: number) {
  return terrain !== T.WATER && terrain !== T.DEEP;
}

function hasSafeSettlementArea(ground: Uint8Array, w: number, h: number, centerX: number, centerY: number) {
  if (!isLand(ground[centerY * w + centerX])) return false;

  // El servidor ubica la fortaleza hasta a 0.65 del radio de la región.
  // Comprobamos un anillo algo mayor para que nunca caiga sobre agua.
  const safeRadius = Math.ceil((SETTLEMENT_RADIUS * 0.65) / TILE) + 1;
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const x = Math.round(centerX + Math.cos(angle) * safeRadius);
    const y = Math.round(centerY + Math.sin(angle) * safeRadius);
    if (x < 0 || y < 0 || x >= w || y >= h || !isLand(ground[y * w + x])) return false;
  }
  return true;
}

type ClanAtlasMap = Pick<WorldMap, "w" | "h" | "ground" | "zones">;
const atlasChunkCache = new Map<string, ClanAtlasMap>();

/**
 * Escala de cartografía estratégica. Un valor de 8 significa una muestra
 * por cada bloque 8×8 de tiles; el zoom del atlas no necesita resolución de combate.
 */
export const CLAN_ATLAS_SAMPLE_STEP = 8;

/**
 * Versión ligera exclusiva del atlas: no calcula colisiones, vegetación ni
 * objetos de campaña. El mapa completo se conserva para validar fundaciones.
 */
export function buildClanAtlasChunk(chunkX: number, chunkY: number): ClanAtlasMap {
  const col = Math.trunc(chunkX);
  const row = Math.trunc(chunkY);
  const key = col + ":" + row;
  const cached = atlasChunkCache.get(key);
  if (cached) {
    atlasChunkCache.delete(key);
    atlasChunkCache.set(key, cached);
    return cached;
  }

  const w = MAP_W;
  const h = MAP_H;
  const originX = col * w - 44;
  const originY = row * h - 58;
  const ground = new Uint8Array(w * h);

  // Se evalúa una muestra por bloque 8×8 y se propaga a sus tiles.
  const step = CLAN_ATLAS_SAMPLE_STEP;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const terrain = clanTerrainAtGlobalTile(originX + x, originY + y);
      const right = Math.min(w, x + step);
      const bottom = Math.min(h, y + step);
      for (let yy = y; yy < bottom; yy++) {
        ground.fill(terrain, yy * w + x, yy * w + right);
      }
    }
  }

  const centerX = Math.floor(w / 2);
  const centerY = Math.floor(h / 2);
  const zones: Zone[] = [];
  const centerTerrain = clanTerrainAtGlobalTile(originX + centerX, originY + centerY);
  const safeRadius = Math.ceil((SETTLEMENT_RADIUS * 0.65) / TILE) + 1;
  let safe = isLand(centerTerrain);

  for (let i = 0; safe && i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const x = Math.round(centerX + Math.cos(angle) * safeRadius);
    const y = Math.round(centerY + Math.sin(angle) * safeRadius);
    if (x < 0 || y < 0 || x >= w || y >= h) {
      safe = false;
      break;
    }
    const terrain = clanTerrainAtGlobalTile(originX + x, originY + y);
    if (!isLand(terrain)) safe = false;
  }

  if (safe) {
    const regionCounts = new Map<number, number>();
    for (let y = Math.max(0, centerY - 5); y <= Math.min(h - 1, centerY + 5); y++) {
      for (let x = Math.max(0, centerX - 5); x <= Math.min(w - 1, centerX + 5); x++) {
        const terrain = clanTerrainAtGlobalTile(originX + x, originY + y);
        if (isLand(terrain)) regionCounts.set(terrain, (regionCounts.get(terrain) ?? 0) + 1);
      }
    }
    const dominantTerrain = [...regionCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const region = dominantTerrain === undefined ? null : terrainRegion(dominantTerrain);
    if (region) {
      zones.push({
        id: region.id,
        nombre: region.nombre,
        x: (centerX + 0.5) * TILE,
        y: (centerY + 0.5) * TILE,
        r: SETTLEMENT_RADIUS,
        nivel: "Fundación segura",
      });
    }
  }

  const atlas: ClanAtlasMap = { w, h, ground, zones };
  atlasChunkCache.set(key, atlas);
  while (atlasChunkCache.size > 180) {
    const oldest = atlasChunkCache.keys().next().value;
    if (oldest === undefined) break;
    atlasChunkCache.delete(oldest);
  }
  return atlas;
}

const chunkCache = new Map<string, WorldMap>();

/** Genera el mismo chunk de clanes en cliente y servidor, sin asentamientos de El Dorado. */
export function buildClanWorldChunk(chunkX: number, chunkY: number): WorldMap {
  const col = Math.trunc(chunkX);
  const row = Math.trunc(chunkY);
  const key = col + ":" + row;
  const cached = chunkCache.get(key);
  if (cached) {
    chunkCache.delete(key);
    chunkCache.set(key, cached);
    return cached;
  }

  const w = MAP_W;
  const h = MAP_H;
  const originX = col * w - 44;
  const originY = row * h - 58;
  const cw = (w * TILE) / CELL;
  const ch = (h * TILE) / CELL;
  const ground = new Uint8Array(w * h);
  const solid = new Uint8Array(cw * ch);
  const objects: WorldMap["objects"] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const terrain = clanTerrainAtGlobalTile(originX + x, originY + y);
      ground[y * w + x] = terrain;
    }
  }

  const addObject = (kind: WorldMap["objects"][number]["kind"], tileX: number, tileY: number, v = 0) => {
    objects.push({
      id: "clan-" + col + "-" + row + "-" + kind + "-" + objects.length,
      kind,
      x: tileX * TILE,
      y: tileY * TILE,
      v,
    });
  };

  // Vegetación y elementos naturales, colocados con semilla global para que
  // el borde entre chunks no duplique ni desplace árboles.
  for (let y = 3; y < h - 3 && objects.length < 210; y += 3) {
    for (let x = 3; x < w - 3 && objects.length < 210; x += 3) {
      const terrain = ground[y * w + x];
      const gx = originX + x;
      const gy = originY + y;
      const roll = hash2(gx, gy, CLAN_WORLD_SEED + 10);
      const variant = Math.floor(hash2(gx, gy, CLAN_WORLD_SEED + 11) * 4);
      if (terrain === T.WATER || terrain === T.DEEP || terrain === T.PATH) continue;

      if (terrain === T.FOREST && roll < 0.32) addObject("arbol", x, y, 1 + variant % 2);
      else if ((terrain === T.GRASS || terrain === T.MEADOW) && roll < 0.045) addObject("arbol", x, y, variant % 2);
      else if (terrain === T.DESERT && roll < 0.07) addObject("cactus", x, y, variant % 3);
      else if (terrain === T.PARAMO && roll < 0.16) addObject("frailejon", x, y, variant % 3);
      else if (terrain === T.SWAMP && roll < 0.11) addObject("junco", x, y, variant % 2);
      else if (roll < 0.016) addObject("roca", x, y, variant % 3);
      else if (roll < 0.035) addObject("arbusto", x, y, variant % 3);
    }
  }

  // Tejido residencial: pequeñas casas y servicios cada pocas manzanas.
  // La cuadrícula usa coordenadas globales para ser continua entre chunks.
  const firstHouseX = Math.ceil((originX + 10 - CLAN_CITY_CENTER_X) / 28) * 28 + CLAN_CITY_CENTER_X;
  const firstHouseY = Math.ceil((originY + 10 - CLAN_CITY_CENTER_Y) / 24) * 24 + CLAN_CITY_CENTER_Y;
  for (let gy = firstHouseY; gy < originY + h - 8 && objects.length < 210; gy += 24) {
    for (let gx = firstHouseX; gx < originX + w - 8 && objects.length < 210; gx += 28) {
      const x = gx - originX;
      const y = gy - originY;
      if (x < 8 || y < 8 || x >= w - 8 || y >= h - 8) continue;
      // Reservar una plaza sin edificios alrededor de la fortaleza propia.
      if (Math.hypot(gx - CLAN_CITY_CENTER_X, gy - CLAN_CITY_CENTER_Y) < 28) continue;
      const terrain = ground[y * w + x];
      if (![T.GRASS, T.MEADOW, T.FOREST, T.PARAMO].includes(terrain as never)) continue;
      if (hash2(gx, gy, CLAN_WORLD_SEED + 84) > 0.38) continue;
      addObject("casa", x, y, hash2(gx, gy, CLAN_WORLD_SEED + 85) > 0.68 ? 1 : 0);

      const serviceRoll = hash2(gx, gy, CLAN_WORLD_SEED + 86);
      if (serviceRoll < 0.08 && objects.length < 210) addObject("farol", x + 4, y + 3, 0);
      else if (serviceRoll > 0.92 && objects.length < 210) addObject("arbusto", x + 4, y + 3, 1);
    }
  }

  // Hito residencial fijo y continuo entre chunks: el distrito tiene casas y árboles
  // incluso si cambia la semilla de los adornos aleatorios.
  const residentialLandmarks = [
    { x: CLAN_CITY_CENTER_X + 38, y: CLAN_CITY_CENTER_Y + 22, kind: "casa" as const, v: 1 },
    { x: CLAN_CITY_CENTER_X + 52, y: CLAN_CITY_CENTER_Y + 28, kind: "arbol" as const, v: 1 },
    { x: CLAN_CITY_CENTER_X + 16, y: CLAN_CITY_CENTER_Y + 106, kind: "casa" as const, v: 0 },
    { x: CLAN_CITY_CENTER_X + 26, y: CLAN_CITY_CENTER_Y + 108, kind: "arbol" as const, v: 1 },
  ];
  for (const landmark of residentialLandmarks) {
    const localX = landmark.x - originX;
    const localY = landmark.y - originY;
    if (localX < 4 || localY < 4 || localX >= w - 4 || localY >= h - 4) continue;
    const terrain = ground[localY * w + localX];
    if (isLand(terrain) && terrain !== T.PATH) addObject(landmark.kind, localX, localY, landmark.v);
  }

  // Hitos públicos para que el mapa tenga lectura de ciudad.
  if (col === 0 && row === 1) addObject("puesto", 27, 43, 0);
  if (col === 1 && row === 0) addObject("torre", 45, 38, 0);

  for (let y = 0; y < ch; y++) {
    const tileY = Math.floor((y * CELL) / TILE);
    for (let x = 0; x < cw; x++) {
      const tileX = Math.floor((x * CELL) / TILE);
      const terrain = ground[tileY * w + tileX];
      if (terrain === T.WATER || terrain === T.DEEP) solid[y * cw + x] = 1;
    }
  }

  const centerX = Math.floor(w / 2);
  const centerY = Math.floor(h / 2);
  const zones: Zone[] = [];
  if (hasSafeSettlementArea(ground, w, h, centerX, centerY)) {
    const regionCounts = new Map<number, number>();
    for (let y = Math.max(0, centerY - 5); y <= Math.min(h - 1, centerY + 5); y++) {
      for (let x = Math.max(0, centerX - 5); x <= Math.min(w - 1, centerX + 5); x++) {
        const terrain = ground[y * w + x];
        if (isLand(terrain)) regionCounts.set(terrain, (regionCounts.get(terrain) ?? 0) + 1);
      }
    }
    const dominantTerrain = [...regionCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const region = dominantTerrain === undefined ? null : terrainRegion(dominantTerrain);
    if (region) {
      zones.push({
        id: region.id,
        nombre: region.nombre,
        x: (centerX + 0.5) * TILE,
        y: (centerY + 0.5) * TILE,
        r: SETTLEMENT_RADIUS,
        nivel: "Fundación segura",
      });
    }
  }

  const world: WorldMap = {
    w, h, ground, solid, cw, ch, objects,
    pois: [], spawns: [], npcs: [], zones,
    seed: hash2(col, row, CLAN_WORLD_SEED) * 0xffffffff >>> 0,
    start: { x: (centerX + 0.5) * TILE, y: (centerY + 0.5) * TILE },
  };

  chunkCache.set(key, world);
  while (chunkCache.size > CHUNK_CACHE_LIMIT) {
    const oldest = chunkCache.keys().next().value;
    if (oldest === undefined) break;
    chunkCache.delete(oldest);
  }
  return world;
}
