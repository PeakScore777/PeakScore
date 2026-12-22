import { CELL, MAP_H, MAP_W, T, TILE, type WorldMap, type Zone } from "./map";
import { hash2, noise2 } from "./pixel";

/**
 * Geografía compartida del atlas de clanes.
 * Se importa tanto en el navegador como en el servidor para que el lugar
 * dibujado, las regiones explorables y las coordenadas de fundación coincidan.
 */
export const CLAN_WORLD_SEED = 20261222;

/**
 * Mundo Battle-Royale de 5 km × 5 km.
 * Cada tile estratégico representa 5 metros; los 32 px de arte son solo
 * resolución visual, no metros reales. El océano cierra el límite cuadrado.
 */
export const CLAN_WORLD_SIZE_METERS = 5_000;
export const CLAN_METERS_PER_TILE = 5;
export const CLAN_WORLD_SIZE_TILES = CLAN_WORLD_SIZE_METERS / CLAN_METERS_PER_TILE;
export const CLAN_WORLD_HALF_TILES = CLAN_WORLD_SIZE_TILES / 2;

// Una gran isla continua ocupa casi todo el cuadrado de 5 km, con mar visible
// entre la costa irregular y el límite del mundo. No se generan islas repetidas.
export const CLAN_CONTINENT_RADIUS_X = 390;
export const CLAN_CONTINENT_RADIUS_Y = 390;
export const CLAN_CITY_CENTER_X = 24;
export const CLAN_CITY_CENTER_Y = -6;
const CONTINENT_ORIGIN_X = CLAN_CITY_CENTER_X;
const CONTINENT_ORIGIN_Y = CLAN_CITY_CENTER_Y;
export const CLAN_CITY_PRELOAD_MARGIN = 1.25;
const SETTLEMENT_RADIUS = Math.min(MAP_W, MAP_H) * TILE * 0.095;
const CHUNK_CACHE_LIMIT = 32;

export const CLAN_REGION_NAMES: Record<string, string> = {
  pradera: "Llanuras Centrales",
  bosque: "Selva de Eldoria",
  paramo: "Cordillera de Nival",
  desierto: "Desierto Carmesí",
  rio: "Riberas de las Coronas",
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
  const center = cityCenter();
  const localX = globalX - center.tileX;
  const localY = globalY - center.tileY;

  // El mapa jugable mide exactamente 1,000 × 1,000 tiles = 5,000 × 5,000 m.
  // Fuera de ese cuadrado solo existe océano profundo.
  if (
    Math.abs(localX) >= CLAN_WORLD_HALF_TILES ||
    Math.abs(localY) >= CLAN_WORLD_HALF_TILES
  ) return T.DEEP;

  // Silueta de isla única: tres penínsulas y varias ensenadas suaves.
  // La forma depende del ángulo, por lo que no puede producir islotes sueltos.
  const nx = localX / CLAN_CONTINENT_RADIUS_X;
  const ny = localY / CLAN_CONTINENT_RADIUS_Y;
  const radialDistance = Math.sqrt(nx * nx + ny * ny);
  const angle = Math.atan2(ny, nx);
  const angularNoise = (
    noise2(Math.cos(angle) * 3.1 + 12.4, Math.sin(angle) * 3.1 - 8.7, CLAN_WORLD_SEED + 20) - 0.5
  ) * 0.035;
  const silhouette =
    1 +
    Math.sin(angle * 3 + 0.65) * 0.048 +
    Math.sin(angle * 6 - 1.25) * 0.027 +
    Math.sin(angle * 11 + 0.9) * 0.012 +
    Math.sin(angle * 17 - 0.4) * 0.006 +
    angularNoise;
  const coast = radialDistance / silhouette;

  // Costa exterior con arena, agua baja y océano profundo.
  if (coast > 1.115) return T.DEEP;
  if (coast > 1.045) return T.WATER;
  if (coast > 0.985) return T.SAND;

  // Tres cuerpos de agua interiores: un lago principal y dos lagunas pequeñas.
  // Todos permanecen dentro de la misma masa terrestre.
  const mainLakeX = (localX + 80) / 48;
  const mainLakeY = (localY + 45) / 34;
  const mainLakeNoise = (
    noise2((localX + 80) / 27, (localY + 45) / 24, CLAN_WORLD_SEED + 48) - 0.5
  ) * 0.055;
  const mainLake = Math.sqrt(mainLakeX * mainLakeX + mainLakeY * mainLakeY) + mainLakeNoise;
  if (mainLake < 1.0) return T.WATER;
  if (mainLake < 1.14) return T.SAND;

  const alpineLake = Math.sqrt(
    ((localX - 218) / 19) ** 2 + ((localY + 220) / 14) ** 2,
  );
  if (alpineLake < 1.0) return T.WATER;
  if (alpineLake < 1.16) return T.SAND;

  const marshLake = Math.sqrt(
    ((localX + 228) / 22) ** 2 + ((localY - 174) / 16) ** 2,
  );
  if (marshLake < 1.0) return T.WATER;
  if (marshLake < 1.16) return T.SAND;

  // La plaza inicial de la fortaleza queda siempre en pradera despejada.
  if (Math.hypot(localX, localY) < 29) return T.GRASS;

  // Ríos sinuosos que nacen en las montañas del norte y confluyen en el lago.
  // El cauce sur sale del lago hacia los humedales, sin partir la isla en dos.
  const riverAActive = localY >= -292 && localY <= -55;
  const riverAX = -240 + (localY + 292) * 0.66 + Math.sin(localY / 36) * 17;
  const riverBActive = localY >= -278 && localY <= -55;
  const riverBX = 230 - (localY + 278) * 1.36 + Math.sin(localY / 33) * 15;
  const riverCActive = localY >= -8 && localY <= 248;
  const riverCX = -80 + ((localY + 8) / 256) * 130 + Math.sin(localY / 39) * 12;
  const riverDistance = Math.min(
    riverAActive ? Math.abs(localX - riverAX) : 999,
    riverBActive ? Math.abs(localX - riverBX) : 999,
    riverCActive ? Math.abs(localX - riverCX) : 999,
  );
  if (riverDistance < 2.2) return T.WATER;
  if (riverDistance < 5.0) return T.SAND;

  // Grandes regiones naturales, cada una con límites orgánicos y su propia textura.
  const forestDistance = Math.sqrt(
    ((localX + 190) / 205) ** 2 + ((localY + 155) / 190) ** 2,
  ) + (noise2((localX + 190) / 68, (localY + 155) / 62, CLAN_WORLD_SEED + 61) - 0.5) * 0.20;
  const snowDistance = Math.sqrt(
    ((localX - 190) / 188) ** 2 + ((localY + 170) / 185) ** 2,
  ) + (noise2((localX - 190) / 61, (localY + 170) / 58, CLAN_WORLD_SEED + 62) - 0.5) * 0.18;
  const desertDistance = Math.sqrt(
    ((localX - 172) / 220) ** 2 + ((localY - 184) / 180) ** 2,
  ) + (noise2((localX - 172) / 74, (localY - 184) / 65, CLAN_WORLD_SEED + 63) - 0.5) * 0.18;
  const swampDistance = Math.sqrt(
    ((localX + 190) / 190) ** 2 + ((localY - 166) / 170) ** 2,
  ) + (noise2((localX + 190) / 62, (localY - 166) / 58, CLAN_WORLD_SEED + 64) - 0.5) * 0.18;

  const moisture = noise2((localX - 37) / 116, (localY + 71) / 108, CLAN_WORLD_SEED + 65);
  const relief =
    noise2((localX + 29) / 58, (localY - 16) / 52, CLAN_WORLD_SEED + 66) * 0.68 +
    noise2((localX - 13) / 22, (localY + 7) / 20, CLAN_WORLD_SEED + 67) * 0.32;

  let biome: number;
  if (snowDistance < 1.02) {
    // Cordillera nevada: roca alta y páramo en las laderas.
    biome = relief > 0.31 || snowDistance < 0.60 ? T.STONE : T.PARAMO;
  } else if (desertDistance < 1.02) {
    // Desierto cálido con mesetas rocosas.
    biome = relief > 0.86 && desertDistance < 0.76 ? T.STONE : T.DESERT;
  } else if (swampDistance < 1.02) {
    biome = moisture > 0.34 ? T.SWAMP : T.FOREST;
  } else if (forestDistance < 1.04) {
    biome = moisture > 0.38 ? T.FOREST : T.MEADOW;
  } else {
    biome = moisture > 0.58 ? T.MEADOW : T.GRASS;
    if (relief > 0.91) biome = T.STONE;
  }

  // Carreteras y senderos que conectan los POI sin convertir toda la isla en ciudad.
  const westEastRoadY = 22 + Math.sin((localX + 115) / 74) * 24 + Math.sin(localX / 31) * 4;
  const northSouthRoadX = -148 + localY * 0.46 + Math.sin(localY / 67) * 18;
  const road =
    Math.abs(localY - westEastRoadY) < 1.7 ||
    (Math.abs(localY) < 340 && Math.abs(localX - northSouthRoadX) < 1.8);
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
  for (let y = 3; y < h - 3 && objects.length < 150; y += 3) {
    for (let x = 3; x < w - 3 && objects.length < 150; x += 3) {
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

  // Barrios y asentamientos separados por bioma, como en un mapa de Battle Royale.
  // Sus posiciones usan coordenadas globales para que nunca salten entre chunks.
  const settlements = [
    { x: CLAN_CITY_CENTER_X, y: CLAN_CITY_CENTER_Y, radius: 92 },
    { x: CLAN_CITY_CENTER_X - 218, y: CLAN_CITY_CENTER_Y - 148, radius: 54 },
    { x: CLAN_CITY_CENTER_X + 204, y: CLAN_CITY_CENTER_Y - 178, radius: 42 },
    { x: CLAN_CITY_CENTER_X + 174, y: CLAN_CITY_CENTER_Y + 188, radius: 50 },
    { x: CLAN_CITY_CENTER_X - 194, y: CLAN_CITY_CENTER_Y + 166, radius: 46 },
  ];
  const firstHouseX = Math.ceil((originX + 10 - CLAN_CITY_CENTER_X) / 28) * 28 + CLAN_CITY_CENTER_X;
  const firstHouseY = Math.ceil((originY + 10 - CLAN_CITY_CENTER_Y) / 24) * 24 + CLAN_CITY_CENTER_Y;
  for (let gy = firstHouseY; gy < originY + h - 8 && objects.length < 195; gy += 24) {
    for (let gx = firstHouseX; gx < originX + w - 8 && objects.length < 195; gx += 28) {
      const x = gx - originX;
      const y = gy - originY;
      if (x < 8 || y < 8 || x >= w - 8 || y >= h - 8) continue;
      // Mantener vacío el patio central de la fortaleza.
      if (Math.hypot(gx - CLAN_CITY_CENTER_X, gy - CLAN_CITY_CENTER_Y) < 29) continue;
      const district = settlements.find((area) => Math.hypot(gx - area.x, gy - area.y) < area.radius);
      if (!district) continue;
      const terrain = ground[y * w + x];
      if (![T.GRASS, T.MEADOW, T.FOREST, T.PARAMO, T.DESERT, T.SWAMP].includes(terrain as never)) continue;
      if (hash2(gx, gy, CLAN_WORLD_SEED + 84) > 0.52) continue;
      addObject("casa", x, y, hash2(gx, gy, CLAN_WORLD_SEED + 85) > 0.68 ? 1 : 0);

      const serviceRoll = hash2(gx, gy, CLAN_WORLD_SEED + 86);
      if (serviceRoll < 0.10 && objects.length < 205) addObject("farol", x + 4, y + 3, 0);
      else if (serviceRoll > 0.91 && objects.length < 205) addObject("arbusto", x + 4, y + 3, 1);
    }
  }

  // POI reconocibles desde el mapa: campamento selvático, torre alpina,
  // ruinas del desierto, cueva de los humedales y puesto de las llanuras.
  const pointsOfInterest = [
    { x: CLAN_CITY_CENTER_X - 218, y: CLAN_CITY_CENTER_Y - 148, kind: "puesto" as const, v: 0 },
    { x: CLAN_CITY_CENTER_X + 204, y: CLAN_CITY_CENTER_Y - 178, kind: "torre" as const, v: 0 },
    { x: CLAN_CITY_CENTER_X + 174, y: CLAN_CITY_CENTER_Y + 188, kind: "templo" as const, v: 0 },
    { x: CLAN_CITY_CENTER_X - 194, y: CLAN_CITY_CENTER_Y + 166, kind: "cueva" as const, v: 0 },
    { x: CLAN_CITY_CENTER_X + 18, y: CLAN_CITY_CENTER_Y + 258, kind: "puesto" as const, v: 0 },
  ];
  for (const poi of pointsOfInterest) {
    const localX = poi.x - originX;
    const localY = poi.y - originY;
    if (localX < 5 || localY < 5 || localX >= w - 5 || localY >= h - 5) continue;
    const terrain = ground[localY * w + localX];
    if (isLand(terrain) && terrain !== T.PATH && objects.length < 210) {
      addObject(poi.kind, localX, localY, poi.v);
    }
  }

  // Árboles y casas de referencia junto a la fortaleza y en el barrio sur.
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
    if (isLand(terrain) && terrain !== T.PATH && objects.length < 210) {
      addObject(landmark.kind, localX, localY, landmark.v);
    }
  }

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
