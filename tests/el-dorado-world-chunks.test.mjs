import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, {
  alias: { "@": new URL("..", import.meta.url).pathname },
});
const {
  buildWorld,
  buildWorldChunk,
  worldChunkSeed,
  worldRegionKey,
  parseWorldRegionKey,
  isSolid,
  worldTerrainAtGlobalTile,
  MAP_W,
  MAP_H,
  TILE,
  T,
} = await jiti.import("../lib/game/world/map.ts");

const {
  buildClanWorldChunk,
  buildClanAtlasChunk,
  CLAN_ATLAS_SAMPLE_STEP,
  clanChunkIntersectsContinent,
  clanContinentCenterForChunk,
  clanTerrainAtGlobalTile,
  CLAN_CONTINENT_RADIUS_X,
  CLAN_CONTINENT_RADIUS_Y,
  CLAN_CITY_CENTER_X,
  CLAN_CITY_CENTER_Y,
  CLAN_WORLD_SIZE_METERS,
  CLAN_METERS_PER_TILE,
  CLAN_WORLD_SIZE_TILES,
  CLAN_WORLD_HALF_TILES,
  CLAN_CITY_PRELOAD_MARGIN,
} = await jiti.import("../lib/game/world/clan-map.ts");

const clanMapSource = readFileSync(new URL("../lib/game/world/clan-map.ts", import.meta.url), "utf8");
const clanServerSource = readFileSync(new URL("../lib/game/server/online.ts", import.meta.url), "utf8");
const clanRouteSource = readFileSync(new URL("../app/api/el-dorado/clanes/route.ts", import.meta.url), "utf8");
const clanAppSource = readFileSync(new URL("../components/game/clanes/ClanesApp.tsx", import.meta.url), "utf8");

const artSource = readFileSync(new URL("../lib/game/world/art.ts", import.meta.url), "utf8");
const engineSource = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");

const signature = (map) => ({
  seed: map.seed,
  objects: map.objects.map((o) => [o.id, o.kind, o.x, o.y, o.v, o.ref]),
  pois: map.pois.map((p) => [p.id, p.kind, p.x, p.y, p.ref]),
  spawns: map.spawns.map((s) => [s.id, s.x, s.y, s.levels, s.count]),
  zones: map.zones.map((z) => [z.id, z.x, z.y]),
});

test("el mundo original del chunk 0,0 conserva la semilla y la distribución histórica", () => {
  const legacy = buildWorld();
  const home = buildWorldChunk(0, 0);
  assert.equal(home.seed, 7719);
  assert.deepEqual(signature(home), signature(legacy));
});

test("cada coordenada genera siempre el mismo territorio, también al oeste y al norte", () => {
  const a = buildWorldChunk(-3, -12);
  const b = buildWorldChunk(-3, -12);
  const c = buildWorldChunk(-3, -11);
  assert.equal(a.seed, worldChunkSeed(-3, -12));
  assert.deepEqual(signature(a), signature(b));
  assert.notEqual(a.seed, c.seed);
  assert.notDeepEqual(a.ground, c.ground, "las coordenadas generan terreno distinto");
});

test("el océano profundo y las costas se generan como geografía, no como aldeas repetidas", () => {
  const ocean = buildWorldChunk(6, -6);
  const coast = buildWorldChunk(-8, -3);
  const deepRatio = ocean.ground.filter((tile) => tile === 6).length / ocean.ground.length;
  const coastalWater = coast.ground.filter((tile) => tile === 5 || tile === 6).length / coast.ground.length;
  const beaches = coast.ground.filter((tile) => tile === 4).length / coast.ground.length;
  const dryLand = coast.ground.filter((tile) => [0, 1, 2, 3, 7, 8, 9, 10, 11, 12, 13].includes(tile)).length / coast.ground.length;

  assert.ok(deepRatio > 0.8, "debe existir océano profundo real");
  assert.ok(coastalWater > 0.2, "la costa debe incluir agua");
  assert.ok(beaches > 0.25, "la costa debe incluir playas");
  assert.ok(dryLand > 0.05, "debe haber tierra emergida junto a la costa");
  assert.equal(ocean.npcs.length, 0);
  assert.equal(ocean.pois.length, 0);
  assert.equal(ocean.spawns.length, 0);
  assert.equal(coast.npcs.length, 0);
  assert.equal(coast.pois.length, 0);
  assert.equal(coast.spawns.length, 0);

  const settlements = new Set(["casa", "edificio", "templo", "cueva", "fogata", "antorcha", "cofre", "pozo", "puesto", "carpa", "cerca", "letrero", "cultivo", "portal", "torre", "empalizada", "barco", "estatua", "tumba", "farol", "cristal", "carpa-orco"]);
  assert.ok(coast.objects.every((object) => !settlements.has(object.kind)), "no debe clonar asentamientos en todos los chunks");
});

test("los chunks remotos no heredan enemigos del mapa inicial", () => {
  const near = buildWorldChunk(2, 3);
  const far = buildWorldChunk(30, -12);
  assert.equal(near.spawns.length, 0);
  assert.equal(far.spawns.length, 0);
  assert.notDeepEqual(near.ground, far.ground, "la geografía cambia con las coordenadas globales");
});

test("las cuatro salidas del territorio conectan con chunks vecinos sin muro invisible", () => {
  const map = buildWorldChunk(0, 0);
  const midX = (map.w * TILE) / 2;
  const midY = (map.h * TILE) / 2;
  assert.equal(isSolid(map, 8, midY), false, "borde oeste bloqueado");
  assert.equal(isSolid(map, map.w * TILE - 8, midY), false, "borde este bloqueado");
  assert.equal(isSolid(map, midX, 8), false, "borde norte bloqueado");
  assert.equal(isSolid(map, midX, map.h * TILE - 8), false, "borde sur bloqueado");
});

test("las claves de exploración conservan coordenadas positivas y negativas", () => {
  for (const [x, y, region] of [[0, 0, "aldea"], [9, 12, "puerto"], [-42, 17, "bosque"], [-1000000, 1000000, "paramo"]]) {
    const key = worldRegionKey(x, y, region);
    assert.deepEqual(parseWorldRegionKey(key), { chunkX: x, chunkY: y, region });
  }
  assert.equal(parseWorldRegionKey("w:1000001:0:aldea"), null);
  assert.equal(parseWorldRegionKey("w:1:2:../../profiles"), null);
});

test("los chunks remotos usan un campo global continuo en sus bordes", () => {
  const west = buildWorldChunk(2, -3);
  const east = buildWorldChunk(3, -3);
  for (let y = 0; y < west.h; y++) {
    if (Math.abs(y - Math.floor(west.h / 2)) <= 3) continue; // desembarcaderos reservados
    const globalY = -3 * west.h + y - 58;
    const westGlobalX = 2 * west.w + west.w - 1 - 44;
    const eastGlobalX = 3 * east.w - 44;
    assert.equal(west.ground[y * west.w + west.w - 1], worldTerrainAtGlobalTile(westGlobalX, globalY));
    assert.equal(east.ground[y * east.w], worldTerrainAtGlobalTile(eastGlobalX, globalY));
  }
});

test("los nuevos territorios conservan diversidad de biomas y vegetación acotada", () => {
  const coordinates = [[-20, 7], [6, -11], [-10, 0], [-11, -10], [-7, 15], [-4, 1], [-18, -5], [-8, -3], [4, -2], [3, 7], [-5, -7], [-2, 4]];
  const chunks = coordinates.map(([x, y]) => buildWorldChunk(x, y));
  const terrains = new Set(chunks.flatMap((map) => [...map.ground]));
  for (const terrain of [0, 1, 2, 4, 5, 6, 7, 8, 12, 13]) assert.ok(terrains.has(terrain), `falta terreno ${terrain}`);
  for (const map of chunks) {
    assert.ok(map.objects.length <= 480, "tope de objetos por chunk");
    assert.ok(map.objects.every((object) => object.kind !== "portal"));
  }
});

test("los cuatro desembarcos de un chunk oceánico son transitables y el chunk queda cacheado", () => {
  const map = buildWorldChunk(6, -6);
  const midX = (map.w * TILE) / 2;
  const midY = (map.h * TILE) / 2;
  assert.equal(isSolid(map, 8, midY), false, "desembarco oeste bloqueado");
  assert.equal(isSolid(map, map.w * TILE - 8, midY), false, "desembarco este bloqueado");
  assert.equal(isSolid(map, midX, 8), false, "desembarco norte bloqueado");
  assert.equal(isSolid(map, midX, map.h * TILE - 8), false, "desembarco sur bloqueado");
  const spawnIndex = Math.floor(map.start.y / TILE) * map.w + Math.floor(map.start.x / TILE);
  assert.notEqual(map.ground[spawnIndex], T.WATER, "no aparece sobre agua poco profunda");
  assert.notEqual(map.ground[spawnIndex], T.DEEP, "no aparece en océano profundo");
  assert.equal(isSolid(map, map.start.x, map.start.y), false, "punto de aparición bloqueado");
  assert.equal(map.ground[Math.floor(map.h / 2) * map.w], T.BRIDGE_H, "el acceso costero lateral debe ser un muelle");
  assert.equal(map.ground[Math.floor(map.w / 2)], T.BRIDGE_V, "el acceso costero norte debe ser un muelle");
  assert.equal(buildWorldChunk(6, -6), map, "el mismo chunk debe reutilizar la caché");
});

test("el atlas de clanes usa terreno de baja resolución sin crear colisiones ni vegetación", () => {
  const atlas = buildClanAtlasChunk(0, 0);
  const full = buildClanWorldChunk(0, 0);
  assert.equal(atlas.w, full.w);
  assert.equal(atlas.h, full.h);
  assert.equal(atlas.ground.length, full.ground.length);
  assert.equal(atlas.zones.length, 1);
  assert.deepEqual(atlas.zones.map((z) => z.id), full.zones.map((z) => z.id));
  // Cada muestra cubre un bloque 8×8: el atlas evalúa 1/64 del terreno
  // respecto de una rasterización completa y conserva la misma escala en los bordes.
  assert.equal(CLAN_ATLAS_SAMPLE_STEP, 8);
  for (let y = 0; y < atlas.h; y += CLAN_ATLAS_SAMPLE_STEP) {
    for (let x = 0; x < atlas.w; x += CLAN_ATLAS_SAMPLE_STEP) {
      const value = atlas.ground[y * atlas.w + x];
      for (let yy = y; yy < Math.min(atlas.h, y + CLAN_ATLAS_SAMPLE_STEP); yy++) {
        for (let xx = x; xx < Math.min(atlas.w, x + CLAN_ATLAS_SAMPLE_STEP); xx++) {
          assert.equal(atlas.ground[yy * atlas.w + xx], value);
        }
      }
    }
  }
});

test("la isla inicial coloca la fundación en una plaza firme junto al lago", () => {
  const home = buildClanWorldChunk(0, 0);
  assert.equal(home.zones.length, 1);
  assert.equal(home.zones[0].id, "pradera");
  const zoneCenterX = Math.floor(home.zones[0].x / TILE);
  const zoneCenterY = Math.floor(home.zones[0].y / TILE);
  assert.equal(home.ground[zoneCenterY * home.w + zoneCenterX], T.GRASS, "la plaza inicial debe ser pradera firme");

  const continent = clanContinentCenterForChunk(0, 0);
  assert.deepEqual(continent, { tileX: 24, tileY: -6 });
  const zone = home.zones[0];
  const centerX = Math.floor(zone.x / TILE);
  const centerY = Math.floor(zone.y / TILE);
  const safeRadius = Math.ceil((zone.r * 0.65) / TILE) + 1;
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const x = Math.round(centerX + Math.cos(angle) * safeRadius);
    const y = Math.round(centerY + Math.sin(angle) * safeRadius);
    const terrain = home.ground[y * home.w + x];
    assert.notEqual(terrain, T.WATER, "la posición de fundación no debe caer en agua");
    assert.notEqual(terrain, T.DEEP, "la posición de fundación no debe caer en océano");
  }
});

test("la isla de 5 km tiene rutas, asentamientos y vegetación en sus biomas", () => {
  const home = buildClanWorldChunk(0, 0);
  const residential = buildClanWorldChunk(0, 1);
  assert.ok(home.ground.includes(T.PATH), "la isla debe tener caminos visibles al acercarse");
  assert.ok(home.objects.some((object) => object.kind === "casa"), "debe haber casas cerca de la fortaleza");
  assert.ok(home.objects.some((object) => object.kind === "arbol"), "debe haber árboles cerca de la fortaleza");
  assert.ok(residential.objects.some((object) => object.kind === "casa"), "los distritos deben tener casas");
  assert.ok(residential.objects.some((object) => object.kind === "arbol"), "los distritos deben tener árboles");

  // La plaza de fundación no puede recibir casas: el castillo conserva espacio libre.
  const globalHome = home.objects
    .filter((object) => object.kind === "casa")
    .map((object) => ({ x: -44 + object.x / TILE, y: -58 + object.y / TILE }));
  assert.ok(globalHome.every((object) => Math.hypot(object.x - CLAN_CITY_CENTER_X, object.y - CLAN_CITY_CENTER_Y) >= 28));
});

test("no se generan islas adicionales fuera del cuadrado de 5 km", () => {
  const remoteChunks = [[6, 0], [-6, 0], [0, 6], [0, -6]];
  for (const [chunkX, chunkY] of remoteChunks) {
    const chunk = buildClanWorldChunk(chunkX, chunkY);
    assert.equal(chunk.zones.length, 0, "el océano exterior no puede ofrecer zonas de fundación");
    assert.ok(chunk.ground.every((tile) => tile === T.DEEP), "fuera del mundo solo debe existir océano profundo");
  }
  assert.equal(clanTerrainAtGlobalTile(CLAN_CITY_CENTER_X + 560, CLAN_CITY_CENTER_Y), T.DEEP);
  assert.equal(clanTerrainAtGlobalTile(CLAN_CITY_CENTER_X - 560, CLAN_CITY_CENTER_Y), T.DEEP);
});

test("la isla es una sola masa terrestre con lagos interiores y océano exterior", () => {
  const center = clanContinentCenterForChunk(0, 0);
  const width = CLAN_WORLD_SIZE_TILES;
  const height = CLAN_WORLD_SIZE_TILES;
  const land = new Uint8Array(width * height);
  const water = new Uint8Array(width * height);
  const originX = Math.floor(center.tileX) - Math.floor(width / 2);
  const originY = Math.floor(center.tileY) - Math.floor(height / 2);
  const isLand = (t) => t !== T.WATER && t !== T.DEEP;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const terrain = clanTerrainAtGlobalTile(originX + x, originY + y);
      land[y * width + x] = isLand(terrain) ? 1 : 0;
      water[y * width + x] = terrain === T.WATER || terrain === T.DEEP ? 1 : 0;
    }
  }

  // Flood fill de 4 vecinos: todo el suelo de la isla debe pertenecer a una sola masa terrestre.
  const start = land.findIndex((value) => value === 1);
  assert.ok(start >= 0, "la isla debe tener terreno");
  const seen = new Uint8Array(land.length);
  const queue = new Int32Array(land.length);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  seen[start] = 1;
  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    const y = Math.floor(index / width);
    const neighbors = [
      x > 0 ? index - 1 : -1,
      x + 1 < width ? index + 1 : -1,
      y > 0 ? index - width : -1,
      y + 1 < height ? index + width : -1,
    ];
    for (const next of neighbors) {
      if (next >= 0 && land[next] === 1 && seen[next] === 0) {
        seen[next] = 1;
        queue[tail++] = next;
      }
    }
  }
  assert.equal(tail, land.reduce((sum, value) => sum + value, 0), "no puede haber islas desconectadas dentro de la isla principal");

  // El océano debe rodear el perímetro y el lago debe estar dentro de tierra.
  const edgeWater = [];
  for (let x = 0; x < width; x++) {
    edgeWater.push(water[x], water[(height - 1) * width + x]);
  }
  for (let y = 0; y < height; y++) {
    edgeWater.push(water[y * width], water[y * width + width - 1]);
  }
  assert.ok(edgeWater.every((value) => value === 1), "el cuadrado de 5 km debe estar rodeado por océano");

  const lakeCenterX = Math.floor(center.tileX - 80 - originX);
  const lakeCenterY = Math.floor(center.tileY - 45 - originY);
  const lakeTerrain = clanTerrainAtGlobalTile(originX + lakeCenterX, originY + lakeCenterY);
  assert.equal(lakeTerrain, T.WATER, "debe existir el lago principal cerca del centro de la isla");

  const inlandLand = clanTerrainAtGlobalTile(originX + Math.floor(width / 2) + 100, originY + Math.floor(height / 2) + 80);
  assert.ok(isLand(inlandLand), "debe existir tierra firme más allá del lago");
});

test("la isla distribuye selva, cordillera, desierto, humedales y ríos", () => {
  const at = (dx, dy) => clanTerrainAtGlobalTile(
    CLAN_CITY_CENTER_X + dx,
    CLAN_CITY_CENTER_Y + dy,
  );

  assert.ok([T.FOREST, T.MEADOW].includes(at(-190, -155)), "el noroeste debe tener selva");
  assert.ok([T.STONE, T.PARAMO].includes(at(190, -170)), "el noreste debe tener cordillera");
  assert.ok([T.DESERT, T.STONE].includes(at(172, 184)), "el sureste debe tener desierto");
  assert.ok([T.SWAMP, T.FOREST].includes(at(-190, 166)), "el suroeste debe tener humedales");
  assert.equal(at(-80, -45), T.WATER, "el lago principal debe quedar dentro de la isla");
  assert.equal(at(-142, -160), T.WATER, "el río del noroeste debe existir");
  assert.equal(at(76, -160), T.WATER, "el río del noreste debe existir");
});

test("el mapa estratégico mide exactamente 5 km × 5 km", () => {
  assert.equal(CLAN_WORLD_SIZE_METERS, 5_000);
  assert.equal(CLAN_METERS_PER_TILE, 5);
  assert.equal(CLAN_WORLD_SIZE_TILES, 1_000);
  assert.equal(CLAN_WORLD_HALF_TILES, 500);
  assert.equal(CLAN_CONTINENT_RADIUS_X, 390);
  assert.equal(CLAN_CONTINENT_RADIUS_Y, 390);
  assert.equal(CLAN_CITY_CENTER_X, 24);
  assert.equal(CLAN_CITY_CENTER_Y, -6);
  assert.equal(clanTerrainAtGlobalTile(CLAN_CITY_CENTER_X + CLAN_WORLD_HALF_TILES, CLAN_CITY_CENTER_Y), T.DEEP);
  assert.equal(clanTerrainAtGlobalTile(CLAN_CITY_CENTER_X - CLAN_WORLD_HALF_TILES, CLAN_CITY_CENTER_Y), T.DEEP);
  assert.equal(clanTerrainAtGlobalTile(CLAN_CITY_CENTER_X, CLAN_CITY_CENTER_Y + CLAN_WORLD_HALF_TILES), T.DEEP);
  assert.equal(clanTerrainAtGlobalTile(CLAN_CITY_CENTER_X, CLAN_CITY_CENTER_Y - CLAN_WORLD_HALF_TILES), T.DEEP);
  assert.equal(CLAN_CITY_PRELOAD_MARGIN, 1.25);
  assert.equal(MAP_W, 136);
  assert.equal(MAP_H, 104);
});
test("la precarga cubre la isla y su costa sin generar el océano lejano", () => {
  const center = clanContinentCenterForChunk(0, 0);
  const selected = [];
  for (let y = -5; y <= 5; y++) {
    for (let x = -5; x <= 5; x++) {
      if (clanChunkIntersectsContinent(x, y, center)) selected.push(x + ":" + y);
    }
  }
  assert.ok(selected.includes("0:0"), "el chunk inicial siempre debe quedar dentro de la ciudad");
  assert.ok(selected.length >= 50 && selected.length <= 80, "se precarga la isla completa y su costa inmediata");
  assert.ok(selected.length < 90, "no se debe precargar todo el océano exterior");
});

test("el atlas no llama a makeChunk inexistente y usa buildClanChunk en todos los caminos", () => {
  const source = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /\bmakeChunk\s*\(/);
  assert.match(source, /buildClanChunk\(col, row\)/);
  assert.match(source, /buildClanChunk\(chunkX, chunkY\)/);
  assert.match(source, /No se pudo preparar el atlas:/);
  assert.match(source, /console\.error\("\[Clanes\] No se pudo preparar el atlas:/);
});

test("el atlas de clanes comparte un generador continental y deja etiquetas regionales espaciadas", () => {
  const source = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  assert.match(source, /buildClanWorldChunk/);
  assert.match(source, /buildClanAtlasChunk/);
  assert.match(source, /DETAIL_GROUND_ZOOM = 0\.16/);
  assert.match(source, /DETAIL_SPRITE_ZOOM = 0\.45/);
  assert.match(source, /requestDetailedChunk/);
  assert.match(source, /bakeGround\(map\)/);
  assert.match(source, /artModule\.buildArt\(\)/);
  assert.match(source, /artModule\.bakeGround\(map\)/);
  assert.match(source, /artSet\.get\(/);
  assert.match(source, /artSet\.shadow\(/);
  assert.match(source, /artModule\.drawSprite\(g, sprite/);
  assert.match(source, /alpineDistance > 1\.12/);
  assert.match(source, /ISLA DE CLANES/);
  assert.match(source, /detailQueue\.current\.size/);
  assert.match(source, /DETAIL_CACHE_LIMIT = 12/);
  assert.doesNotMatch(source, /m\.buildWorldChunk\(0, 0\)/);
  assert.match(source, /REGION_LABEL_STRIDE = 3/);
  assert.match(source, /Los nombres pertenecen a la vista estratégica/);
  assert.match(clanMapSource, /Una gran isla continua ocupa casi todo el cuadrado de 5 km/);
  assert.match(source, /clanContinentCenterForChunk/);
  assert.match(source, /Preparando la isla, los biomas y la costa/);
  assert.match(source, /CLAN_WORLD_SIZE_TILES \* TILE/);
  assert.match(source, /CLAN_WORLD_HALF_TILES \* TILE/);
  assert.match(clanMapSource, /CLAN_WORLD_SIZE_METERS = 5_000/);
  assert.match(clanMapSource, /CLAN_METERS_PER_TILE = 5/);
  assert.match(source, /Cartografiando sector/);
  assert.match(source, /Math\.hypot\(a\.col - viewCenterCol/);
  assert.match(source, /buildClanAtlasChunk/);
  assert.match(source, /pixelScale = CLAN_ATLAS_SAMPLE_STEP/);
  assert.match(source, /const initialTerrainReady = visible\.length > 0/);
  assert.match(source, /chunk\.mini\.width === Math\.ceil\(chunk\.map\.w \/ CLAN_ATLAS_SAMPLE_STEP\)/);
  assert.doesNotMatch(source, /fortalezaAssetsReady/);
  assert.doesNotMatch(source, /setLoadProgress\(94\)/);
  assert.match(source, /setMapReady\(true\)/);
  assert.match(source, /mundoLoadOverlay/);
  assert.match(source, /g\.drawImage\(chunk\.mini/);
  assert.match(source, /sea\.addColorStop\(0, "#214e68"\)/);
  assert.match(clanMapSource, /export const CLAN_WORLD_SEED/);
  assert.match(clanMapSource, /CLAN_CONTINENT_RADIUS_X = 390/);
  assert.match(clanMapSource, /function hasSafeSettlementArea/);
  assert.match(clanMapSource, /objects\.length < 210/);
  assert.match(clanServerSource, /buildClanWorldChunk/);
  assert.doesNotMatch(clanServerSource, /buildWorld\(\)/);
  assert.match(clanServerSource, /export function worldRegions/);
  assert.match(clanRouteSource, /const validRegions = parsed \? worldRegions\(chunkX, chunkY\) : worldRegions\(\)/);
  assert.match(clanAppSource, /buildClanWorldChunk\(0, 0\)/);
});

test("los habitantes de la aldea no se instancian en chunks remotos sin población", () => {
  assert.match(engineSource, /this\.map\.npcs\.length === 0/);
});

test("el terreno se rasteriza a media resolución y evita búsquedas de orilla por píxel", () => {
  assert.match(artSource, /export const GROUND_SCALE = 0\.5/);
  assert.match(artSource, /Math\.round\(map\.w \* TILE \* GROUND_SCALE\)/);
  assert.match(artSource, /const shoreDepth = new Uint8Array\(map\.w \* map\.h\)/);
  assert.doesNotMatch(artSource, /for \(let d = 1; d <= 10; d\+\+\)/);
  assert.match(engineSource, /left \* GROUND_SCALE/);
  assert.match(engineSource, /sw \/ GROUND_SCALE/);
  assert.match(engineSource, /const waveCount = this\.reduced \? 1 : g === T\.DEEP \? 1 : g === T\.WATER \? 2 : 3/);
});
