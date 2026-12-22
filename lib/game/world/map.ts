/**
 * El mapa del mundo abierto, generado con código a partir de una semilla:
 * terreno (pasto, selva, caminos, laguna, río, ruinas), objetos (árboles,
 * casas, templo, cueva) y dónde aparecen enemigos y personajes.
 *
 * Los lugares importantes están puestos a mano (para que la historia tenga
 * sentido); lo que los rodea (bordes del agua, árboles, flores, rocas) sale
 * del ruido, así el mundo se siente natural y no una cuadrícula.
 */
import { DECO_SIZE } from "./deco-catalog";
import { fbm, hash2, noise2, seeded } from "./pixel";

export const TILE = 32;
export const MAP_W = 136;
export const MAP_H = 104;
/** Celdas de colisión de medio tile (16 px): más finas que los tiles. */
export const CELL = 16;

export const T = {
  GRASS: 0,
  MEADOW: 1,
  FOREST: 2,
  PATH: 3,
  SAND: 4,
  WATER: 5,
  DEEP: 6,
  STONE: 7,
  SWAMP: 8,
  FIELD: 9,
  BRIDGE_H: 10,
  BRIDGE_V: 11,
  PARAMO: 12,
  DESERT: 13,
} as const;
export type Terrain = (typeof T)[keyof typeof T];

export type ObjectKind =
  | "arbol" | "palma" | "arbusto" | "roca" | "pilar" | "estatua" | "casa" | "templo" | "cueva"
  | "fogata" | "antorcha" | "cofre" | "pozo" | "puesto" | "carpa" | "cerca" | "letrero"
  | "cultivo" | "junco" | "tronco" | "huesos" | "hongos" | "portal"
  | "cactus" | "frailejon" | "tumba" | "barco" | "torre" | "empalizada" | "cristal" | "farol" | "carpa-orco" | "edificio" | "deco";

export type WorldObject = {
  id: string;
  kind: ObjectKind;
  /** Centro de la base, en píxeles del mundo. */
  x: number;
  y: number;
  v: number;
  /** Para casas, cofres, letreros: a qué lleva. */
  ref?: string;
};

export type Poi = {
  id: string;
  kind: "casa" | "cueva" | "templo" | "fogata" | "cofre" | "letrero" | "pozo" | "portal" | "fortaleza" | "torre";
  x: number;
  y: number;
  r: number;
  label: string;
  ref: string;
};

export type EnemySpecies = "olvidadizo" | "calavera" | "lobo" | "lobo-alfa" | "orco" | "minotauro" | "licantropo" | "vampiro" | "zombi" | "esqueleto" | "diablillo" | "segador" | "lich" | "dracoide" | "demonio" | "troll" | "gargola" | "hechicero";
export type SpawnZone = { id: string; species: EnemySpecies[]; levels: [number, number]; x: number; y: number; r: number; count: number; elite?: boolean };
export type NpcSpawn = {
  id: string; x: number; y: number; wander: number; home?: string;
  night?: "casa" | "fogata" | "quieto";
  boat?: { id: string; dx: number; dy: number; dir: 0 | 1 | 2 | 3 };
};
export type Zone = { id: string; nombre: string; x: number; y: number; r: number; nivel: string };
export type WorldDirection = "north" | "south" | "east" | "west";
export type WorldChunkPosition = { x: number; y: number };
const signedBase36 = (value: number) => `${value < 0 ? "m" : "p"}${Math.abs(Math.trunc(value)).toString(36)}`;

export function worldRegionKey(chunkX: number, chunkY: number, region: string) {
  return `w:${Math.trunc(chunkX)}:${Math.trunc(chunkY)}:${region}`;
}
export function parseWorldRegionKey(value: string) {
  const match = /^w:(-?\d{1,7}):(-?\d{1,7}):([a-z-]{2,24})$/.exec(value);
  if (!match) return null;
  const chunkX = Number(match[1]);
  const chunkY = Number(match[2]);
  if (!Number.isSafeInteger(chunkX) || !Number.isSafeInteger(chunkY) || Math.abs(chunkX) > 1_000_000 || Math.abs(chunkY) > 1_000_000) return null;
  return { chunkX, chunkY, region: match[3] };
}

/** Semilla estable por coordenada. El territorio original conserva su semilla histórica. */
export function worldChunkSeed(chunkX: number, chunkY: number) {
  if (chunkX === 0 && chunkY === 0) return 7719;
  let seed = 7719;
  seed = Math.imul(seed ^ Math.imul(chunkX | 0, 0x45d9f3b), 0x45d9f3b);
  seed = Math.imul(seed ^ Math.imul(chunkY | 0, 0x119de1f3), 0x45d9f3b);
  seed ^= seed >>> 16;
  return seed >>> 0 || 1;
}

export type WorldMap = {
  w: number;
  h: number;
  ground: Uint8Array;
  solid: Uint8Array;
  cw: number;
  ch: number;
  objects: WorldObject[];
  pois: Poi[];
  spawns: SpawnZone[];
  npcs: NpcSpawn[];
  zones: Zone[];
  start: { x: number; y: number };
  seed: number;
};

type Pt = [number, number];

const t2p = (tx: number) => tx * TILE + TILE / 2;

// --------------------------------------------------------------- Lugares

const LAKE = { x: 40, y: 20, rx: 14, ry: 9 };
const RIVER: Pt[] = [[52, 21], [59, 24], [65, 30], [69, 37], [71, 45], [74, 53], [80, 60], [88, 64], [101, 66], [112, 69], [124, 70], [137, 72]];
const VILLAGE = { x: 44, y: 58 };
const RUINS = { x: 16, y: 48 };
const TEMPLE = { x: 85, y: 13 };
const CAVE = { x: 89, y: 35 };
const FOREST_X = 76;
const PARAMO = { x: 16, y: 14, rx: 14, ry: 11 };
const DESERT = { x0: 4, x1: 46, y0: 79, y1: 101 };
const CEMETERY = { x: 64, y: 90 };
const HARBOR = { x: 114, y: 75 };
const CAMP = { x: 118, y: 18 };
const TOWER = { x: 124, y: 46 };

const PATHS: Pt[][] = [
  // Aldea → laguna (pradera).
  [[44, 56], [43, 48], [41, 39], [40, 31]],
  // Aldea → ruinas.
  [[40, 59], [32, 57], [24, 52], [18, 49]],
  // Aldea → puente → bosque → cueva.
  [[48, 59], [57, 55], [64, 50], [70, 47], [75, 46], [81, 43], [86, 39], [89, 37]],
  // Bosque → templo.
  [[84, 41], [86, 32], [86, 24], [85, 17]],
  // Vuelta por la orilla sur de la laguna.
  [[40, 31], [33, 31], [28, 33]],
  // Aldea → desierto de la Tatacoa.
  [[40, 62], [37, 72], [31, 82], [25, 88]],
  // Aldea → cementerio → puerto.
  [[48, 62], [55, 74], [62, 86], [78, 86], [94, 80], [106, 76], [114, 75]],
  // Ruinas → páramo.
  [[16, 44], [13, 34], [15, 25], [18, 19]],
  // Templo → campamento orco.
  [[88, 13], [100, 13], [110, 15], [117, 19]],
  // Cueva → torre del astrónomo.
  [[89, 37], [100, 40], [112, 43], [123, 47]],
  // Torre → puerto (puente).
  [[123, 49], [121, 60], [117, 74]],
];

const ZONES: Zone[] = [
  { id: "aldea", nombre: "Aldea Guatavita", x: t2p(VILLAGE.x), y: t2p(VILLAGE.y), r: 10 * TILE, nivel: "Segura" },
  { id: "pradera", nombre: "Pradera del Colibrí", x: t2p(43), y: t2p(42), r: 10 * TILE, nivel: "Nivel 1–2" },
  { id: "laguna", nombre: "Laguna de Iraca", x: t2p(LAKE.x), y: t2p(LAKE.y), r: 16 * TILE, nivel: "Segura" },
  { id: "ruinas", nombre: "Ruinas del Sol", x: t2p(RUINS.x), y: t2p(RUINS.y), r: 11 * TILE, nivel: "Nivel 2–3" },
  { id: "rio", nombre: "Río Funza", x: t2p(71), y: t2p(46), r: 5 * TILE, nivel: "" },
  { id: "bosque", nombre: "Bosque de la Niebla", x: t2p(86), y: t2p(48), r: 14 * TILE, nivel: "Nivel 3–5" },
  { id: "cueva", nombre: "Cueva de los Huesos", x: t2p(CAVE.x), y: t2p(CAVE.y), r: 6 * TILE, nivel: "Nivel 3–4" },
  { id: "templo", nombre: "Templo del Jaguar", x: t2p(TEMPLE.x), y: t2p(TEMPLE.y + 3), r: 10 * TILE, nivel: "Nivel 5–6" },
  { id: "paramo", nombre: "Páramo de Sumapaz", x: t2p(PARAMO.x), y: t2p(PARAMO.y), r: 13 * TILE, nivel: "Nivel 4–6" },
  { id: "desierto", nombre: "Desierto de la Tatacoa", x: t2p(25), y: t2p(90), r: 16 * TILE, nivel: "Nivel 3–5" },
  { id: "cementerio", nombre: "Cementerio Olvidado", x: t2p(CEMETERY.x), y: t2p(CEMETERY.y), r: 9 * TILE, nivel: "Nivel 5–7" },
  { id: "puerto", nombre: "Puerto del Río", x: t2p(HARBOR.x), y: t2p(HARBOR.y), r: 10 * TILE, nivel: "Segura" },
  { id: "campamento", nombre: "Campamento Orco", x: t2p(CAMP.x), y: t2p(CAMP.y), r: 12 * TILE, nivel: "Nivel 6–8" },
  { id: "torre", nombre: "Torre del Astrónomo", x: t2p(TOWER.x), y: t2p(TOWER.y), r: 7 * TILE, nivel: "Nivel 4–6" },
];

// --------------------------------------------------------------- Geometría

function distToSegment(px: number, py: number, a: Pt, b: Pt) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len));
  const x = a[0] + dx * t;
  const y = a[1] + dy * t;
  return { d: Math.hypot(px - x, py - y), dx, dy };
}

function distToPolyline(px: number, py: number, line: Pt[]) {
  let best = { d: Infinity, dx: 1, dy: 0 };
  for (let i = 0; i < line.length - 1; i++) {
    const r = distToSegment(px, py, line[i], line[i + 1]);
    if (r.d < best.d) best = r;
  }
  return best;
}

// --------------------------------------------------------------- Generación

export function buildWorld(seed = 7719): WorldMap {
  const w = MAP_W;
  const h = MAP_H;
  const ground = new Uint8Array(w * h);
  const at = (x: number, y: number) => ground[y * w + x];
  const set = (x: number, y: number, v: Terrain) => { ground[y * w + x] = v; };
  const random = seeded(seed);

  // Distancia de cada tile al camino más cercano (para árboles y bordes).
  const pathDist = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v: Terrain = T.GRASS;
      const n = fbm(x / 9, y / 9, seed);
      if (n > 0.6) v = T.MEADOW;

      // Selva oscura al este del río y en el borde del mapa.
      const forestEdge = FOREST_X + (fbm(x / 6, y / 6, seed + 3) - 0.5) * 8;
      const border = Math.min(x, y, w - 1 - x, h - 1 - y);
      const inForest = x > forestEdge && x < 103 + (fbm(x / 5, y / 7, seed + 4) - 0.5) * 8 && y > 24 + (fbm(x / 6, y / 6, seed + 6) - 0.5) * 6 && y < 64;
      if (inForest) v = T.FOREST;
      if (v === T.FOREST && inForest && fbm(x / 5, y / 5, seed + 21) > 0.62) v = T.SWAMP;

      // Páramo (pasto dorado de alta montaña) con su laguna glaciar.
      const pd = Math.hypot((x - PARAMO.x) / PARAMO.rx, (y - PARAMO.y) / PARAMO.ry) - (fbm(x / 4, y / 4, seed + 31) - 0.5) * 0.4;
      if (pd < 1 && border >= 3) v = T.PARAMO;
      // Desierto de la Tatacoa.
      const dEdge = (fbm(x / 5, y / 5, seed + 33) - 0.5) * 6;
      if (x > DESERT.x0 + dEdge && x < DESERT.x1 + dEdge && y > DESERT.y0 + dEdge && border >= 3) v = T.DESERT;
      // Claro del campamento orco.
      if (Math.hypot(x - CAMP.x, (y - CAMP.y) * 1.2) < 9 + (fbm(x / 4, y / 4, seed + 35) - 0.5) * 3) v = T.PATH;

      // Laguna glaciar del páramo.
      if (Math.hypot(x - (PARAMO.x - 3), (y - (PARAMO.y - 3)) * 1.2) < 3.2) v = T.WATER;
      if (Math.hypot(x - (PARAMO.x - 3), (y - (PARAMO.y - 3)) * 1.2) < 1.8) v = T.DEEP;

      // Laguna.
      const lx = (x - LAKE.x) / LAKE.rx;
      const ly = (y - LAKE.y) / LAKE.ry;
      const ld = Math.sqrt(lx * lx + ly * ly) - (fbm(x / 4, y / 4, seed + 5) - 0.5) * 0.35;
      if (ld < 1.2 && v !== T.FOREST) v = T.SAND;
      if (ld < 1) v = T.WATER;
      if (ld < 0.62) v = T.DEEP;
      // Islita en la laguna.
      if (Math.hypot(x - (LAKE.x - 4), (y - (LAKE.y - 2)) * 1.3) < 2.2) v = ld < 0.62 ? T.SAND : v;
      if (Math.hypot(x - (LAKE.x - 4), (y - (LAKE.y - 2)) * 1.3) < 1.6) v = T.GRASS;

      // Río.
      const river = distToPolyline(x, y, RIVER).d;
      const width = 1.25 + fbm(x / 5, y / 5, seed + 7) * 0.9;
      if (river < width + 1 && v !== T.WATER && v !== T.DEEP) v = T.SAND;
      if (river < width) v = T.WATER;

      set(x, y, v);

      let best = Infinity;
      for (const line of PATHS) best = Math.min(best, distToPolyline(x, y, line).d);
      pathDist[y * w + x] = best;
    }
  }

  // Caminos (sobre el agua, puente).
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = { d: Infinity, dx: 1, dy: 0 };
      for (const line of PATHS) {
        const r = distToPolyline(x, y, line);
        if (r.d < best.d) best = r;
      }
      const width = 0.85 + fbm(x / 4, y / 4, seed + 11) * 0.6;
      if (best.d < width) {
        const cur = at(x, y);
        if (cur === T.WATER || cur === T.DEEP) set(x, y, Math.abs(best.dx) >= Math.abs(best.dy) ? T.BRIDGE_H : T.BRIDGE_V);
        else set(x, y, T.PATH);
      }
    }
  }

  // Plazas de piedra: aldea, ruinas, templo.
  const plaza = (cx: number, cy: number, r: number, holes: number) => {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const d = Math.hypot(x - cx, y - cy) - (fbm(x / 3, y / 3, seed + 13) - 0.5) * 2;
        if (d < r && hash2(x, y, seed + 41) > holes) set(x, y, T.STONE);
      }
    }
  };
  plaza(VILLAGE.x, VILLAGE.y, 4.6, 0);
  plaza(RUINS.x, RUINS.y, 7, 0.18);
  plaza(TEMPLE.x, TEMPLE.y + 5, 4.5, 0.05);
  plaza(CAVE.x, CAVE.y + 2.5, 2.4, 0.3);
  plaza(CEMETERY.x, CEMETERY.y, 6, 0.35);
  plaza(HARBOR.x, HARBOR.y + 1, 4.5, 0);
  plaza(TOWER.x, TOWER.y + 2, 2.6, 0.1);
  // Muelles de madera en el río.
  for (const dx of [-3, 2]) for (let y = HARBOR.y - 6; y <= HARBOR.y - 2; y++) set(HARBOR.x + dx, y, T.BRIDGE_V);

  // Cultivos al suroeste de la aldea.
  for (let y = 63; y <= 69; y++) for (let x = 29; x <= 37; x++) set(x, y, T.FIELD);

  // Senderos de salida que conectan este territorio con los chunks vecinos.
  const exitX = Math.floor(w / 2);
  const exitY = Math.floor(h / 2);
  for (let d = 0; d < 10; d++) for (let offset = -2; offset <= 2; offset++) {
    if (exitX + offset >= 0 && exitX + offset < w) {
      set(exitX + offset, d, T.PATH);
      set(exitX + offset, h - 1 - d, T.PATH);
    }
    if (exitY + offset >= 0 && exitY + offset < h) {
      set(d, exitY + offset, T.PATH);
      set(w - 1 - d, exitY + offset, T.PATH);
    }
  }

  // ------------------------------------------------------------- Objetos

  const objects: WorldObject[] = [];
  const pois: Poi[] = [];
  const keepOut: { x: number; y: number; r: number }[] = [];
  let nextId = 0;
  const add = (kind: ObjectKind, tx: number, ty: number, v = 0, ref?: string, id?: string) => {
    const o: WorldObject = { id: id ?? `${kind}-${nextId++}`, kind, x: tx * TILE, y: ty * TILE, v, ref };
    objects.push(o);
    return o;
  };
  const reserve = (tx: number, ty: number, r: number) => keepOut.push({ x: tx, y: ty, r });
  reserve(exitX, 1, 6);
  reserve(exitX, h - 2, 6);
  reserve(1, exitY, 6);
  reserve(w - 2, exitY, 6);

  // Aldea.
  const houses: [string, number, number, number, string][] = [
    ["casa-sabio", 37, 53, 0, "Casa del Sabio"],
    ["casa-cacique", 51, 52, 1, "Casa del Cacique"],
    ["tienda", 37, 64, 2, "Tienda de Doña Rosa"],
    ["casa-yuma", 52, 64, 0, "Casa de Yuma"],
    ["choza-iraca", 30, 32, 3, "Choza de Iraca"],
  ];
  for (const [id, tx, ty, v, label] of houses) {
    add("casa", tx, ty, v, id, id);
    reserve(tx, ty - 1.5, 3.4);
    pois.push({ id, kind: "casa", x: tx * TILE, y: ty * TILE + 10, r: 26, label, ref: id });
  }
  add("fogata", VILLAGE.x, VILLAGE.y + 0.4, 0, "fogata-aldea", "fogata-aldea");
  pois.push({ id: "fogata-aldea", kind: "fogata", x: VILLAGE.x * TILE, y: VILLAGE.y * TILE + 12, r: 44, label: "Fogata del Saber", ref: "aldea" });
  add("pozo", 48, 61.4, 0, "pozo", "pozo");
  pois.push({ id: "pozo", kind: "pozo", x: 48 * TILE, y: 61.4 * TILE + 8, r: 34, label: "Pozo", ref: "pozo" });
  // Aldea más grande: barrio de casas, posada, capilla, granero, molino, herrería y mercado (StarterVillage).
  const barrio: [(typeof EDIFICIOS)[number], number, number][] = [
    ["chapel", 44, 49.5], ["house_large_red", 30.5, 57], ["house_small_blue", 57.5, 57.5], ["inn", 59, 66.5],
    ["shop_bakery", 25.5, 65], ["house_small_green", 37, 75], ["blacksmith_forge_anim", 46, 73],
    ["barn", 27, 75], ["windmill_anim", 66, 56], ["fountain_anim", 60.5, 52.5],
    ["market_stall_fruit", 50.5, 55.2], ["market_stall_green", 37.6, 55.2], ["shop_smithy_sign", 52, 75], ["house_small_red", 63, 72],
    ["house_large_blue", 56.5, 47.5], ["house_small_red", 31, 47.5],
  ];
  // Cada edificio busca, cerca del punto pedido, un lugar de pasto libre: sin caminos, agua ni otras construcciones.
  const ocupado: { x0: number; y0: number; x1: number; y1: number }[] = objects
    .filter((o) => o.kind !== "arbol" && o.kind !== "arbusto" && o.kind !== "roca" && o.kind !== "cultivo" && o.kind !== "junco" && o.kind !== "hongos")
    .map((o) => ({ x0: o.x / TILE - (o.kind === "casa" ? 2 : 0.6), y0: o.y / TILE - (o.kind === "casa" ? 4 : 1), x1: o.x / TILE + (o.kind === "casa" ? 2 : 0.6), y1: o.y / TILE + 0.3 }));
  const libre = (name: (typeof EDIFICIOS)[number], tx: number, ty: number) => {
    const [pw] = EDIFICIO_PIE[name];
    const halfW = pw / TILE / 2 + 0.3;
    const alto = EDIFICIO_ALTO[name];
    const r = { x0: tx - halfW, y0: ty - alto, x1: tx + halfW, y1: ty + 0.6 };
    for (let y = Math.floor(r.y0); y <= Math.floor(r.y1); y++) for (let x = Math.floor(r.x0); x <= Math.floor(r.x1); x++) {
      const g = at(x, y);
      if (g !== T.GRASS && g !== T.MEADOW) return null;
    }
    if (ocupado.some((o) => o.x0 < r.x1 && o.x1 > r.x0 && o.y0 < r.y1 && o.y1 > r.y0)) return null;
    return r;
  };
  for (const [name, tx, ty] of barrio) {
    let spot: { x: number; y: number; r: NonNullable<ReturnType<typeof libre>> } | null = null;
    for (let d = 0; d <= 6 && !spot; d += 0.5) {
      for (let k = 0; k < Math.max(1, d * 8) && !spot; k++) {
        const ang = (k / Math.max(1, d * 8)) * Math.PI * 2;
        const x = tx + Math.cos(ang) * d, y = ty + Math.sin(ang) * d;
        const r = libre(name, x, y);
        if (r) spot = { x, y, r };
      }
    }
    if (!spot) continue;
    ocupado.push(spot.r);
    add("edificio", spot.x, spot.y, edificio(name), name);
    reserve(spot.x, spot.y - EDIFICIO_ALTO[name] / 2, EDIFICIO_PIE[name][0] / TILE / 2 + 1.2);
  }
  // Adornos: buscan pasto libre cerca del punto pedido (sin caminos, agua ni otras construcciones).
  const colocar = (name: string, tx: number, ty: number, radio = 3, suelo: readonly number[] = [T.GRASS, T.MEADOW]) => {
    const size = DECO_SIZE[name];
    if (!size) return null;
    const pie = decoPie(name);
    const halfW = size[0] / TILE / 2;
    const alto = size[1] / TILE;
    for (let d = 0; d <= radio; d += 0.5) {
      const n = Math.max(1, Math.round(d * 8));
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2 + d;
        const x = tx + Math.cos(ang) * d, y = ty + Math.sin(ang) * d;
        const r = { x0: x - halfW, y0: y - alto, x1: x + halfW, y1: y + 0.4 };
        let ok = true;
        for (let yy = Math.floor(pie ? y - 0.6 : y - 0.2); yy <= Math.floor(r.y1) && ok; yy++) for (let xx = Math.floor(r.x0 + 0.2); xx <= Math.floor(r.x1 - 0.2) && ok; xx++) {
          if (!suelo.includes(at(xx, yy))) ok = false;
        }
        if (!ok || ocupado.some((o) => o.x0 < r.x1 && o.x1 > r.x0 && o.y0 < r.y1 && o.y1 > r.y0)) continue;
        if (pie) ocupado.push(r);
        add("deco", x, y, 0, name);
        if (pie) reserve(x, y - alto / 2, halfW + 0.8);
        return { x, y };
      }
    }
    return null;
  };
  // Vida de aldea: barriles, cajas, bancas, faroles, letreros, macetas, leña, carreta, colmenas…
  const ADORNOS_ALDEA: [string, number, number][] = [
    ["sv:lamp_post", 40.6, 53.8], ["sv:lamp_post", 47.4, 53.8], ["sv:lamp_post", 40.6, 62.6], ["sv:lamp_post", 47.4, 62.6],
    ["sv:bench", 38.4, 58.4], ["sv:bench", 49.6, 58.4], ["sv:notice_board", 46.2, 52.6], ["sv:flag_banner", 49.4, 48.8],
    ["sv:barrel_apples", 52.6, 56.2], ["sv:crate", 53.6, 56.6], ["sv:sack_grain", 36.2, 56.4], ["sv:barrel", 35.4, 56.8],
    ["sv:woodpile", 49.2, 72.6], ["sv:cart", 54.2, 69.4], ["sv:hay_bale", 24.6, 74.6], ["sv:hay_bale", 30.2, 76.8],
    ["sv:water_trough", 29.6, 73.2], ["sv:milk_churn", 25.6, 72.2], ["sv:beehive", 22.8, 66.2], ["sv:beehive", 22.6, 63.6],
    ["sv:laundry_line", 62.4, 61.6], ["sv:mailbox", 34.6, 54.6], ["sv:mailbox", 55, 49.4], ["sv:flower_pot_red", 57.8, 61.4],
    ["sv:flower_pot_yellow", 60.2, 69.4], ["sv:planter_box", 41.6, 51.8], ["sv:rose_arch", 44, 52.4], ["sv:birdhouse", 26.4, 61],
    ["sv:wheelbarrow", 38.4, 71.6], ["sv:washtub", 64.4, 63], ["sv:signpost", 40.2, 45.2], ["sv:barrel_water", 47.6, 66.2],
    ["sv:tree_apple", 21.6, 58.4], ["sv:tree_apple", 23.8, 69.4], ["sv:tree_round_blossom", 61.8, 48.6], ["sv:tree_oak", 53.4, 79],
    ["sv:tree_round_autumn", 28.6, 80], ["sv:tree_pine", 67.4, 70.4], ["sv:bush_flowers_pink", 42, 46.6], ["sv:bush_flowers_yellow", 46.2, 46.4],
    ["sv:flowers_mixed", 39.4, 47.2], ["sv:flowers_red", 51.2, 50.6], ["sv:flowers_blue", 35.2, 50.6], ["sv:flowers_white_yellow", 58.4, 64.6],
    ["sv:bush_berries", 32.8, 59.4], ["sv:log_pile", 19.6, 62.4], ["sv:stump", 20.4, 66.8], ["sv:rock_mossy", 66.8, 66.4],
  ];
  for (const [name, x, y] of ADORNOS_ALDEA) colocar(name, x, y);
  // Caserío del Oriente (Serene Village): casas de techo rojo, verde y azul, árboles y huertos de flores.
  const CASERIO: [string, number, number][] = [
    ["sr:casa_roja_2", 68, 71], ["sr:casa_verde_3", 73.5, 70.5], ["sr:casa_azul_1", 78.5, 72.5], ["sr:casa_roja_5", 69.5, 78],
    ["sr:casa_verde_6", 75, 78.5], ["sr:fogata", 72.4, 74.6], ["sr:arbol_1", 65.6, 74.4], ["sr:arbol_3", 81.6, 76.4],
    ["sr:arboleda_3", 73, 83], ["sr:arbol_5", 64.8, 79.4], ["sr:adorno_11", 70.8, 72.6], ["sr:adorno_12", 76.4, 73.4],
    ["sr:adorno_7", 67.2, 75.4], ["sr:adorno_15", 79.6, 79.2], ["sr:adorno_1", 66.4, 68.6], ["sv:signpost", 64.6, 70.6],
  ];
  for (const [name, x, y] of CASERIO) colocar(name, x, y, 4);
  add("puesto", 41.5, 61.2, 0);
  add("antorcha", VILLAGE.x - 3.6, VILLAGE.y - 2.6);
  add("antorcha", VILLAGE.x + 3.6, VILLAGE.y - 2.6);
  add("antorcha", VILLAGE.x - 3.6, VILLAGE.y + 3.2);
  add("antorcha", VILLAGE.x + 3.6, VILLAGE.y + 3.2);
  reserve(VILLAGE.x, VILLAGE.y, 6.5);
  // Cultivos y cercas.
  // Huerta de StarterVillage: cada surco un cultivo, en sus cuatro etapas de crecimiento.
  const SURCOS = ["cabbage", "carrot", "corn", "pumpkin"];
  for (let row = 0, y = 64.2; y <= 69.8; y += 1.4, row++) for (let x = 29.4; x <= 37; x += 1.05) {
    const etapa = Math.min(3, Math.floor(hash2(x * 10, y * 10, seed) * 4.4));
    add("deco", x, y, 0, `sv:${SURCOS[row % SURCOS.length]}_stage${etapa}`);
  }
  add("deco", 33.2, 66.6, 0, "sv:scarecrow");
  for (let x = 28.5; x <= 37.5; x += 1) { add("cerca", x, 62.6); add("cerca", x, 70.6); }
  reserve(33, 66, 6);

  // Letreros en los cruces.
  const signs: [number, number, string][] = [
    [46, 50, "↑ Laguna de Iraca · ← Ruinas · → Bosque"],
    [64, 51.6, "→ Bosque de la Niebla · Cuidado: niebla"],
    [84, 40.4, "↑ Templo del Jaguar · → Cueva de los Huesos"],
    [26, 54.6, "← Ruinas del Sol"],
  ];
  signs.forEach(([tx, ty, text], i) => {
    add("letrero", tx, ty, 0, text, `letrero-${i}`);
    pois.push({ id: `letrero-${i}`, kind: "letrero", x: tx * TILE, y: ty * TILE + 8, r: 30, label: "Leer", ref: text });
  });

  // Ruinas: pilares, estatuas, la carpa de Tomás.
  const ruinsRand = seeded(seed + 101);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + ruinsRand() * 0.3;
    const r = 5 + ruinsRand() * 2.2;
    add("pilar", RUINS.x + Math.cos(a) * r, RUINS.y + Math.sin(a) * r * 0.8, Math.floor(ruinsRand() * 3));
  }
  add("estatua", RUINS.x, RUINS.y - 1.4, 0);
  add("estatua", RUINS.x - 4, RUINS.y + 3.2, 1);
  add("carpa", RUINS.x + 4.5, RUINS.y + 2.5, 0);
  add("fogata", RUINS.x + 2.6, RUINS.y + 3.6, 1, "fogata-ruinas", "fogata-ruinas");
  pois.push({ id: "fogata-ruinas", kind: "fogata", x: (RUINS.x + 2.6) * TILE, y: (RUINS.y + 3.6) * TILE + 12, r: 44, label: "Fogata de Tomás", ref: "ruinas" });
  reserve(RUINS.x, RUINS.y, 8);

  // Templo.
  add("templo", TEMPLE.x, TEMPLE.y + 2, 0, "templo", "templo");
  pois.push({ id: "templo", kind: "templo", x: TEMPLE.x * TILE, y: (TEMPLE.y + 2) * TILE + 10, r: 34, label: "Templo del Jaguar", ref: "templo" });
  add("antorcha", TEMPLE.x - 2.4, TEMPLE.y + 3);
  add("antorcha", TEMPLE.x + 2.4, TEMPLE.y + 3);
  add("estatua", TEMPLE.x - 4.5, TEMPLE.y + 6, 1);
  add("estatua", TEMPLE.x + 4.5, TEMPLE.y + 6, 1);
  reserve(TEMPLE.x, TEMPLE.y, 8);

  // Cueva.
  add("cueva", CAVE.x, CAVE.y + 1, 0, "cueva", "cueva");
  pois.push({ id: "cueva", kind: "cueva", x: CAVE.x * TILE, y: (CAVE.y + 1) * TILE + 10, r: 34, label: "Cueva de los Huesos", ref: "cueva" });
  add("antorcha", CAVE.x - 2.2, CAVE.y + 1.6);
  add("huesos", CAVE.x + 1.6, CAVE.y + 2.6, 0);
  add("huesos", CAVE.x - 2.6, CAVE.y + 3.4, 1);
  reserve(CAVE.x, CAVE.y, 4.5);

  // Fogata del bosque (punto de descanso antes de la cueva).
  add("fogata", 80, 47.5, 2, "fogata-bosque", "fogata-bosque");
  pois.push({ id: "fogata-bosque", kind: "fogata", x: 80 * TILE, y: 47.5 * TILE + 12, r: 44, label: "Fogata del cazador", ref: "bosque" });
  reserve(80, 47, 2.5);

  // Cofres escondidos (una vez cada uno).
  const chests: [string, number, number][] = [
    ["cofre-isla", LAKE.x - 4, LAKE.y - 2.2],
    ["cofre-ruinas", RUINS.x - 5.5, RUINS.y - 4],
    ["cofre-bosque", 93, 54],
    ["cofre-pradera", 33, 43],
    ["cofre-templo", TEMPLE.x + 6.5, TEMPLE.y + 1],
    ["cofre-rio", 78, 64],
  ];
  for (const [id, tx, ty] of chests) {
    add("cofre", tx, ty, 0, id, id);
    pois.push({ id, kind: "cofre", x: tx * TILE, y: ty * TILE + 8, r: 28, label: "Abrir cofre", ref: id });
    reserve(tx, ty, 1.5);
  }

  // Portal al Mundo 2 (todavía cerrado).
  add("portal", 8, 66, 0, "mundo-2", "portal");
  pois.push({ id: "portal", kind: "portal", x: 8 * TILE, y: 66 * TILE + 8, r: 36, label: "Portal de piedra", ref: "mundo-2" });
  reserve(8, 66, 3);

  // ------------------------------------------------- Lugares nuevos

  // Páramo: frailejones y rocas; el monje medita junto a la laguna.
  for (let i = 0; i < 90; i++) {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random());
    const tx = PARAMO.x + Math.cos(a) * r * PARAMO.rx;
    const ty = PARAMO.y + Math.sin(a) * r * PARAMO.ry;
    const g = at(Math.floor(tx), Math.floor(ty));
    if (g !== T.PARAMO || pathDist[Math.floor(ty) * w + Math.floor(tx)] < 1.5) continue;
    add(random() < 0.75 ? "frailejon" : "roca", tx, ty, Math.floor(random() * 3));
  }
  add("fogata", PARAMO.x + 5, PARAMO.y + 3, 3, "fogata-paramo", "fogata-paramo");
  pois.push({ id: "fogata-paramo", kind: "fogata", x: (PARAMO.x + 5) * TILE, y: (PARAMO.y + 3) * TILE + 12, r: 44, label: "Fogata del monje", ref: "paramo" });
  reserve(PARAMO.x + 5, PARAMO.y + 3, 2.5);

  // Desierto: cactus, rocas rojas y huesos de animales.
  for (let i = 0; i < 160; i++) {
    const tx = DESERT.x0 + 2 + random() * (DESERT.x1 - DESERT.x0 - 4);
    const ty = DESERT.y0 + 2 + random() * (DESERT.y1 - DESERT.y0 - 3);
    const g = at(Math.floor(tx), Math.floor(ty));
    if (g !== T.DESERT || pathDist[Math.floor(ty) * w + Math.floor(tx)] < 1.6) continue;
    const roll = random();
    add(roll < 0.55 ? "cactus" : roll < 0.85 ? "roca" : "huesos", tx, ty, roll < 0.85 && roll >= 0.55 ? 3 : Math.floor(random() * 3));
  }
  add("carpa", 22, 85, 1);
  add("fogata", 25, 87.6, 4, "fogata-desierto", "fogata-desierto");
  pois.push({ id: "fogata-desierto", kind: "fogata", x: 25 * TILE, y: 87.6 * TILE + 12, r: 44, label: "Fogata del viajero", ref: "desierto" });
  reserve(24, 86, 4);

  // Cementerio: tumbas en filas, faroles y una reja.
  for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) {
    const tx = CEMETERY.x - 6 + col * 2.4 + (row % 2) * 0.6;
    const ty = CEMETERY.y - 3 + row * 2.8;
    if (Math.hypot(tx - CEMETERY.x, ty - CEMETERY.y) < 1.5) continue;
    add("tumba", tx, ty, (row + col) % 3);
  }
  add("farol", CEMETERY.x - 7.5, CEMETERY.y - 5);
  add("farol", CEMETERY.x + 7.5, CEMETERY.y - 5);
  add("farol", CEMETERY.x - 7.5, CEMETERY.y + 5);
  add("farol", CEMETERY.x + 7.5, CEMETERY.y + 5);
  add("estatua", CEMETERY.x, CEMETERY.y - 4.6, 1);
  reserve(CEMETERY.x, CEMETERY.y, 8);

  // Puerto: casas, faroles, barcos en el río.
  const harborHouses: [string, number, number, number, string][] = [
    ["casa-capitan", HARBOR.x - 6, HARBOR.y + 5, 0, "Casa del Capitán"],
    ["posada", HARBOR.x + 6, HARBOR.y + 5, 1, "Posada del Río"],
  ];
  for (const [id, tx, ty, v, label] of harborHouses) {
    add("casa", tx, ty, v, id, id);
    reserve(tx, ty - 1.5, 3.4);
    pois.push({ id, kind: "casa", x: tx * TILE, y: ty * TILE + 10, r: 26, label, ref: id });
  }
  // El puerto crece con casas de techo azul (Serene Village), barriles y cajas de carga.
  for (const [name, x, y] of [["sr:casa_azul_3", HARBOR.x - 11, HARBOR.y + 6], ["sr:casa_azul_6", HARBOR.x + 11.5, HARBOR.y + 7], ["sr:casa_roja_7", HARBOR.x, HARBOR.y + 10.5],
    ["sv:barrel", HARBOR.x - 2.6, HARBOR.y + 1.6], ["sv:crate", HARBOR.x + 2.6, HARBOR.y + 1.4], ["sv:crate_small", HARBOR.x + 3.4, HARBOR.y + 2.2], ["sv:sack", HARBOR.x - 3.4, HARBOR.y + 2.4],
    ["sv:lamp_post", HARBOR.x - 1.4, HARBOR.y + 3.6], ["sv:lamp_post", HARBOR.x + 1.6, HARBOR.y + 3.6], ["sr:arbol_2", HARBOR.x - 8, HARBOR.y + 11]] as [string, number, number][]) {
    colocar(name, x, y, 3.5, [T.GRASS, T.MEADOW, T.STONE]);
  }
  // Nenúfares en la orilla de la laguna (se pisan; solo adorno sobre el agua quieta).
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2;
    const x = LAKE.x + Math.cos(ang) * (LAKE.rx - 2.2), y = LAKE.y + Math.sin(ang) * (LAKE.ry - 1.6);
    if (at(Math.round(x), Math.round(y)) === T.WATER && hash2(i, 3, seed) < 0.75) add("deco", x, y, 0, i % 3 ? "sv:lily_pad" : "sv:lily_pad_flower");
  }
  // Flota del Puerto: se ubica en agua abierta, lejos de muelles y orillas.
  const water = (x: number, y: number) => x > 0 && y > 0 && x < w && y < h && (at(x, y) === T.WATER || at(x, y) === T.DEEP);
  const usedBoat: [number, number][] = [];
  const placeBoat = (id: string, style: string, bx: number, by: number, heading: number, radius: number, search: number) => {
    let best: [number, number] | null = null, bd = Infinity;
    for (let y = Math.floor(by) - search; y <= by + search; y++) for (let x = Math.floor(bx) - search; x <= bx + search; x++) {
      let clear = true;
      for (let dy = -radius; dy <= radius && clear; dy++) for (let dx = -radius; dx <= radius; dx++) if (!water(x + dx, y + dy)) { clear = false; break; }
      if (!clear || usedBoat.some(([ux, uy]) => Math.abs(ux - x) < 5 && Math.abs(uy - y) < 3)) continue;
      const d = Math.hypot(x - bx, y - by);
      if (d < bd) { bd = d; best = [x, y]; }
    }
    if (!best) return null;
    usedBoat.push(best);
    return add("barco", best[0] + 0.5, best[1] + 0.8, heading, style, id);
  };
  const steamBoat = placeBoat("barco-vapor-puerto", "steamboat", HARBOR.x - 5.5, HARBOR.y - 4.5, 12, 1, 6);
  placeBoat("barco-lancha-puerto", "speedboat", HARBOR.x + 4.5, HARBOR.y - 4, 12, 0, 6);
  placeBoat("barco-bote-puerto", "rowboat", HARBOR.x + 11, HARBOR.y - 5.6, 12, 0, 6);
  const lakeSailboat = placeBoat("barco-velero-laguna", "sailboat", LAKE.x + 5, LAKE.y + 1, 7, 2, 5);
  placeBoat("barco-kayak-laguna", "kayak", LAKE.x - 7, LAKE.y + 2, 34, 0, 4);
  for (const dx of [-4, 0, 4]) add("farol", HARBOR.x + dx, HARBOR.y - 1.2);
  add("fogata", HARBOR.x, HARBOR.y + 2, 5, "fogata-puerto", "fogata-puerto");
  pois.push({ id: "fogata-puerto", kind: "fogata", x: HARBOR.x * TILE, y: (HARBOR.y + 2) * TILE + 12, r: 44, label: "Fogata del puerto", ref: "puerto" });
  add("puesto", HARBOR.x + 3, HARBOR.y + 2.2, 0);
  reserve(HARBOR.x, HARBOR.y + 2, 9);

  // Campamento orco: empalizada, carpas, fogata y la puerta de la fortaleza.
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    if (Math.abs(a - Math.PI * 0.62) < 0.32) continue; // entrada al suroeste
    add("empalizada", CAMP.x + Math.cos(a) * 8, CAMP.y + Math.sin(a) * 6.6, i % 2);
  }
  for (const [dx, dy] of [[-4, -2], [3, -3], [-3, 3], [4, 2]]) add("carpa-orco", CAMP.x + dx, CAMP.y + dy, 0);
  add("fogata", CAMP.x, CAMP.y, 6);
  add("antorcha", CAMP.x - 2, CAMP.y - 5.4);
  add("antorcha", CAMP.x + 2, CAMP.y - 5.4);
  add("cueva", CAMP.x, CAMP.y - 4.4, 1, "fortaleza", "fortaleza");
  pois.push({ id: "fortaleza", kind: "fortaleza", x: CAMP.x * TILE, y: (CAMP.y - 4.4) * TILE + 10, r: 34, label: "Fortaleza del Caudillo", ref: "fortaleza" });
  reserve(CAMP.x, CAMP.y, 9);

  // Torre del astrónomo con cristales alrededor.
  add("torre", TOWER.x, TOWER.y + 1, 0, "torre", "torre");
  pois.push({ id: "torre", kind: "torre", x: TOWER.x * TILE, y: (TOWER.y + 1) * TILE + 10, r: 30, label: "Torre del Astrónomo", ref: "torre" });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add("cristal", TOWER.x + Math.cos(a) * 4.4, TOWER.y + 2 + Math.sin(a) * 3.4, i % 3);
  }
  reserve(TOWER.x, TOWER.y, 5);

  // Más cofres por el mundo nuevo.
  const chests2: [string, number, number][] = [
    ["cofre-paramo", PARAMO.x - 8, PARAMO.y + 4],
    ["cofre-desierto", 12, 96],
    ["cofre-cementerio", CEMETERY.x + 5, CEMETERY.y + 4.5],
    ["cofre-puerto", HARBOR.x + 9, HARBOR.y + 8],
    ["cofre-campamento", CAMP.x + 5, CAMP.y + 4],
    ["cofre-torre", TOWER.x + 3, TOWER.y - 2],
  ];
  for (const [id, tx, ty] of chests2) {
    add("cofre", tx, ty, 0, id, id);
    pois.push({ id, kind: "cofre", x: tx * TILE, y: ty * TILE + 8, r: 28, label: "Abrir cofre", ref: id });
    reserve(tx, ty, 1.5);
  }
  const signs2: [number, number, string][] = [
    [38, 69, "↓ Desierto de la Tatacoa · → Cementerio Olvidado"],
    [15, 30, "↑ Páramo de Sumapaz · Hace frío"],
    [102, 13.6, "→ Campamento Orco · ¡Peligro!"],
    [110, 43.4, "→ Torre del Astrónomo"],
    [96, 79.6, "→ Puerto del Río"],
  ];
  signs2.forEach(([tx, ty, text], i) => {
    add("letrero", tx, ty, 0, text, `letrero-n${i}`);
    pois.push({ id: `letrero-n${i}`, kind: "letrero", x: tx * TILE, y: ty * TILE + 8, r: 30, label: "Leer", ref: text });
  });

  // Juncos y troncos por el agua; huesos y hongos en el bosque.
  for (let i = 0; i < 280; i++) {
    const tx = 2 + random() * (w - 4);
    const ty = 2 + random() * (h - 4);
    const g = at(Math.floor(tx), Math.floor(ty));
    if (g === T.SAND && pathDist[Math.floor(ty) * w + Math.floor(tx)] > 1.5) add("junco", tx, ty, Math.floor(random() * 2));
  }
  for (let i = 0; i < 110; i++) {
    const tx = FOREST_X + random() * (w - FOREST_X - 4);
    const ty = 26 + random() * 40;
    const g = at(Math.floor(tx), Math.floor(ty));
    if ((g === T.FOREST || g === T.SWAMP) && pathDist[Math.floor(ty) * w + Math.floor(tx)] > 1.5) add(random() < 0.6 ? "hongos" : "tronco", tx, ty, Math.floor(random() * 2));
  }

  // Árboles, palmas, arbustos y rocas, según la zona.
  const blocked = (tx: number, ty: number, r: number) => keepOut.some((k) => Math.hypot(k.x - tx, k.y - ty) < k.r + r);
  for (let gy = 1; gy < h - 1; gy += 1.6) {
    for (let gx = 1; gx < w - 1; gx += 1.6) {
      const tx = gx + (hash2(gx * 7, gy * 7, seed) - 0.5) * 1.4;
      const ty = gy + (hash2(gx * 11, gy * 13, seed) - 0.5) * 1.4;
      const ix = Math.floor(tx);
      const iy = Math.floor(ty);
      if (ix < 0 || iy < 0 || ix >= w || iy >= h) continue;
      const g = at(ix, iy);
      if (g === T.WATER || g === T.DEEP || g === T.PATH || g === T.STONE || g === T.FIELD || g === T.BRIDGE_H || g === T.BRIDGE_V || g === T.DESERT || g === T.PARAMO) continue;
      const pd = pathDist[iy * w + ix];
      if (pd < 2.2) continue;
      if (blocked(tx, ty, 1.2)) continue;
      const border = Math.min(tx, ty, w - 1 - tx, h - 1 - ty);
      const roll = hash2(gx * 31, gy * 17, seed + 2);
      let density: number;
      if (border < 1.8) continue;
      if (border < 4) density = 0.12;
      else if (g === T.FOREST || g === T.SWAMP) density = 0.62;
      else if (g === T.SAND) density = 0.2;
      else density = 0.05 + Math.max(0, fbm(tx / 7, ty / 7, seed + 31) - 0.55) * 1.3;
      if (roll > density) {
        // Algo bajo de vez en cuando.
        if (roll < density + 0.05 && border >= 4) add(hash2(gx, gy, seed + 5) < 0.6 ? "arbusto" : "roca", tx, ty, Math.floor(hash2(gx, gy, 9) * 3));
        continue;
      }
      const near = (k: Terrain) => {
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const xx = ix + dx; const yy = iy + dy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && at(xx, yy) === k) return true;
        }
        return false;
      };
      const variant = g === T.SWAMP ? 3 : g === T.FOREST ? (hash2(gx, gy, 3) < 0.5 ? 1 : 2) : hash2(gx, gy, 3) < 0.3 ? 4 : 0;
      add(g === T.SAND || (near(T.WATER) && hash2(gx, gy, 77) < 0.6) ? "palma" : "arbol", tx, ty, variant);
    }
  }

  // ------------------------------------------------------------- Colisión

  const cw = (w * TILE) / CELL;
  const ch = (h * TILE) / CELL;
  const solid = new Uint8Array(cw * ch);
  for (let cy = 0; cy < ch; cy++) {
    for (let cx = 0; cx < cw; cx++) {
      const g = at(Math.floor((cx * CELL) / TILE), Math.floor((cy * CELL) / TILE));
      if (g === T.WATER || g === T.DEEP) solid[cy * cw + cx] = 1;
    }
  }
  const blockRect = (x0: number, y0: number, x1: number, y1: number) => {
    for (let cy = Math.max(0, Math.floor(y0 / CELL)); cy <= Math.min(ch - 1, Math.floor((y1 - 1) / CELL)); cy++) {
      for (let cx = Math.max(0, Math.floor(x0 / CELL)); cx <= Math.min(cw - 1, Math.floor((x1 - 1) / CELL)); cx++) {
        solid[cy * cw + cx] = 1;
      }
    }
  };
  for (const o of objects) {
    const f = o.kind === "edificio" ? EDIFICIO_PIE[EDIFICIOS[o.v]] : o.kind === "deco" ? decoPie(o.ref ?? "") : FOOTPRINT[o.kind];
    if (f) blockRect(o.x - f[0] / 2, o.y - f[1], o.x + f[0] / 2, o.y);
  }
  // No hay murallas invisibles entre chunks: los bordes de tierra son transitables.
  // El agua y los objetos sólidos conservan su colisión; los cuatro caminos
  // de salida reservados más arriba siempre llegan hasta el límite.
  for (let cx = 0; cx < cw; cx++) {
    const groundX = Math.floor(cx * CELL / TILE);
    if (ground[groundX] !== T.WATER && ground[groundX] !== T.DEEP) solid[cx] = 0;
    const bottom = (ch - 1) * cw + cx;
    const bottomGround = (h - 1) * w + groundX;
    if (ground[bottomGround] !== T.WATER && ground[bottomGround] !== T.DEEP) solid[bottom] = 0;
  }
  for (let cy = 0; cy < ch; cy++) {
    const groundY = Math.floor(cy * CELL / TILE);
    if (ground[groundY * w] !== T.WATER && ground[groundY * w] !== T.DEEP) solid[cy * cw] = 0;
    if (ground[groundY * w + (w - 1)] !== T.WATER && ground[groundY * w + (w - 1)] !== T.DEEP) solid[cy * cw + cw - 1] = 0;
  }

  // ------------------------------------------------------------- Vida

  const spawns: SpawnZone[] = [
    { id: "pradera", species: ["olvidadizo"], levels: [1, 2], x: t2p(42), y: t2p(43), r: 7 * TILE, count: 6 },
    { id: "pradera-oeste", species: ["olvidadizo"], levels: [1, 2], x: t2p(30), y: t2p(44), r: 5 * TILE, count: 3 },
    { id: "ruinas", species: ["calavera", "olvidadizo"], levels: [2, 3], x: t2p(RUINS.x + 1), y: t2p(RUINS.y - 6), r: 6 * TILE, count: 4 },
    { id: "ruinas-sur", species: ["calavera"], levels: [2, 3], x: t2p(18), y: t2p(60), r: 4 * TILE, count: 2 },
    { id: "bosque", species: ["lobo", "olvidadizo"], levels: [3, 4], x: t2p(86), y: t2p(50), r: 7 * TILE, count: 7 },
    { id: "bosque-sur", species: ["lobo"], levels: [4, 5], x: t2p(90), y: t2p(60), r: 5 * TILE, count: 3 },
    { id: "cueva-afuera", species: ["calavera"], levels: [3, 4], x: t2p(CAVE.x - 3), y: t2p(CAVE.y + 6), r: 3 * TILE, count: 2 },
    { id: "templo", species: ["lobo-alfa", "lobo"], levels: [5, 6], x: t2p(TEMPLE.x), y: t2p(TEMPLE.y + 10), r: 5 * TILE, count: 4, elite: true },
    { id: "paramo", species: ["licantropo", "lobo"], levels: [4, 6], x: t2p(PARAMO.x + 2), y: t2p(PARAMO.y + 2), r: 8 * TILE, count: 6 },
    { id: "desierto", species: ["minotauro", "esqueleto"], levels: [3, 5], x: t2p(24), y: t2p(91), r: 10 * TILE, count: 8 },
    { id: "desierto-oeste", species: ["esqueleto", "calavera"], levels: [3, 4], x: t2p(10), y: t2p(84), r: 4 * TILE, count: 3 },
    { id: "cementerio", species: ["zombi", "vampiro", "esqueleto"], levels: [5, 7], x: t2p(CEMETERY.x), y: t2p(CEMETERY.y + 1), r: 7 * TILE, count: 7, elite: true },
    { id: "campamento", species: ["orco", "licantropo"], levels: [6, 8], x: t2p(CAMP.x - 1), y: t2p(CAMP.y + 4), r: 6 * TILE, count: 7 },
    { id: "campamento-afuera", species: ["orco"], levels: [5, 7], x: t2p(CAMP.x - 10), y: t2p(CAMP.y + 10), r: 5 * TILE, count: 4 },
    { id: "torre", species: ["vampiro", "olvidadizo"], levels: [4, 6], x: t2p(TOWER.x - 4), y: t2p(TOWER.y + 6), r: 5 * TILE, count: 4 },
    { id: "sur", species: ["zombi", "olvidadizo"], levels: [3, 4], x: t2p(52), y: t2p(80), r: 6 * TILE, count: 5 },
    { id: "pradera-norte", species: ["olvidadizo", "calavera"], levels: [2, 3], x: t2p(48), y: t2p(36), r: 5 * TILE, count: 4 },
    { id: "laguna-oeste", species: ["olvidadizo"], levels: [1, 2], x: t2p(20), y: t2p(28), r: 4 * TILE, count: 3 },
    { id: "campos", species: ["olvidadizo", "lobo"], levels: [2, 3], x: t2p(16), y: t2p(74), r: 4 * TILE, count: 3 },
    { id: "rio-este", species: ["lobo", "calavera"], levels: [3, 5], x: t2p(92), y: t2p(80), r: 5 * TILE, count: 4 },
    { id: "templo-oeste", species: ["lobo", "calavera"], levels: [4, 6], x: t2p(72), y: t2p(16), r: 5 * TILE, count: 4 },
  ];

  const boatCrew: NpcSpawn[] = [];
  const addBoatCrew = (id: string, vessel: WorldObject | null, dx: number, dy: number, dir: 0 | 1 | 2 | 3) => {
    if (vessel) boatCrew.push({ id, x: vessel.x + dx, y: vessel.y + dy, wander: 0, night: "quieto", boat: { id: vessel.id, dx, dy, dir } });
  };
  addBoatCrew("ramiro", steamBoat, 0, -34, 0);
  addBoatCrew("marinero", steamBoat, -18, -78, 2);
  addBoatCrew("pescador", lakeSailboat, 0, -46, 0);

  const npcs: NpcSpawn[] = [
    { id: "sabio", x: t2p(VILLAGE.x - 1.5), y: t2p(VILLAGE.y - 1.5), wander: 40, home: "casa-sabio", night: "fogata" },
    { id: "cacique", x: t2p(51), y: t2p(54.2), wander: 60, home: "casa-cacique", night: "casa" },
    { id: "yuma", x: t2p(56), y: t2p(60), wander: 90, home: "casa-yuma", night: "casa" },
    { id: "nino", x: t2p(46), y: t2p(62), wander: 120, home: "casa-cacique", night: "casa" },
    { id: "iraca", x: t2p(31), y: t2p(34), wander: 50, home: "choza-iraca", night: "casa" },
    { id: "tomas", x: t2p(RUINS.x + 3.6), y: t2p(RUINS.y + 4.4), wander: 40, night: "fogata" },
    { id: "efrain", x: t2p(CAVE.x - 4), y: t2p(CAVE.y + 4), wander: 40, night: "quieto" },
    { id: "guardiana", x: t2p(75), y: t2p(45.4), wander: 24, night: "quieto" },
    { id: "bruja", x: t2p(24), y: t2p(36), wander: 40, night: "quieto" },
    { id: "luz", x: t2p(TOWER.x), y: t2p(TOWER.y + 3.4), wander: 50, night: "quieto" },
    { id: "posadera", x: t2p(HARBOR.x + 5), y: t2p(HARBOR.y + 7), wander: 40, home: "posada", night: "casa" },
    { id: "tadeo", x: t2p(PARAMO.x + 3), y: t2p(PARAMO.y + 5), wander: 40, night: "quieto" },
    { id: "kale", x: t2p(26), y: t2p(88.5), wander: 30, night: "quieto" },
    { id: "gaspar", x: t2p(CAMP.x - 12), y: t2p(CAMP.y + 9), wander: 30, night: "quieto" },
    { id: "sepulturero", x: t2p(CEMETERY.x + 3), y: t2p(CEMETERY.y - 6.5), wander: 30, night: "quieto" },
    { id: "sargento", x: t2p(48), y: t2p(41), wander: 110, night: "quieto" },
    { id: "nayra", x: t2p(34), y: t2p(70), wander: 110, night: "fogata" },
    { id: "brakko", x: t2p(76), y: t2p(64), wander: 110, night: "quieto" },
    ...boatCrew,
  ];

  // Ningún NPC principal aparece dentro de una casa, un puesto o un adorno: se corre al punto libre más cercano.
  const libreEn = (x: number, y: number) => {
    const c = (px: number, py: number) => solid[Math.floor(py / CELL) * cw + Math.floor(px / CELL)] === 1;
    return !c(x - 6, y - 3) && !c(x + 6, y - 3) && !c(x - 6, y + 2) && !c(x + 6, y + 2);
  };
  for (const n of npcs) {
    if (n.boat || libreEn(n.x, n.y)) continue;
    search: for (let d = 8; d <= 96; d += 8) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const x = n.x + Math.cos(a) * d, y = n.y + Math.sin(a) * d;
      if (libreEn(x, y)) { n.x = x; n.y = y; break search; }
    }
  }
  // Los tripulantes están de pie sobre la cubierta: su huella de colisión
  // debe ser sólida para los demás, pero no puede tratarlos como si estuvieran
  // hundidos en el agua. Se despejan solo las celdas bajo los pies del crew.
  for (const n of boatCrew) {
    const cx = Math.floor(n.x / CELL);
    const cy = Math.floor(n.y / CELL);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x >= 0 && y >= 0 && x < cw && y < ch) solid[y * cw + x] = 0;
    }
  }
  return {
    w, h, ground, solid, cw, ch, objects, pois, spawns, npcs, zones: ZONES, seed,
    start: { x: t2p(VILLAGE.x), y: t2p(VILLAGE.y + 2.4) },
  };
}

/**
 * Generación geográfica global. Las muestras usan coordenadas absolutas de
 * tiles; por eso dos chunks vecinos comparten exactamente la misma función
 * de terreno y no aparecen cortes aleatorios en las costas.
 */
const WORLD_FIELD_SEED = 20261221;
const REMOTE_CHUNK_CACHE_LIMIT = 4;
const remoteChunkCache = new Map<string, WorldMap>();

type WorldContinent = { cx: number; cy: number; rx: number; ry: number; rotation: number };

// Formas principales colocadas como un atlas, no como manchas aleatorias.
// Las masas pequeñas son islas y archipiélagos que separan las rutas marítimas.
const WORLD_CONTINENTS: WorldContinent[] = [
  { cx: 20, cy: -10, rx: 690, ry: 500, rotation: -0.15 },
  { cx: 1700, cy: -300, rx: 390, ry: 560, rotation: 0.28 },
  { cx: -980, cy: 420, rx: 510, ry: 400, rotation: -0.24 },
  { cx: 420, cy: 970, rx: 480, ry: 320, rotation: 0.16 },
  { cx: -380, cy: -880, rx: 280, ry: 220, rotation: 0.05 },
  { cx: 1160, cy: 770, rx: 210, ry: 160, rotation: -0.22 },
  { cx: -1300, cy: -730, rx: 240, ry: 175, rotation: 0.3 },
  { cx: -730, cy: -415, rx: 260, ry: 300, rotation: 0.05 },
];

const WORLD_RIVERS: { points: Pt[]; minX: number; maxX: number; minY: number; maxY: number }[] = [
  {
    points: [[-620, 150], [-470, 92], [-320, 152], [-170, 82], [-20, 158], [150, 98], [330, 172], [560, 118]],
    minX: -640, maxX: 580, minY: 65, maxY: 190,
  },
  {
    points: [[-165, -510], [-92, -360], [18, -245], [-28, -112], [72, 16], [205, 126]],
    minX: -185, maxX: 225, minY: -530, maxY: 145,
  },
];

function continentScore(x: number, y: number, shape: WorldContinent, coast: number) {
  const dx = x - shape.cx;
  const dy = y - shape.cy;
  const c = Math.cos(shape.rotation);
  const s = Math.sin(shape.rotation);
  const u = (dx * c - dy * s) / shape.rx;
  const v = (dx * s + dy * c) / shape.ry;
  const distance = Math.hypot(u, v);
  return 0.55 + (1 - distance) * 0.22 + coast;
}

function worldLandScore(globalX: number, globalY: number) {
  // Deformamos las costas en dos escalas; las masas siguen siendo formas
  // continentales reconocibles y no bandas de ruido repetidas.
  const warpX = (noise2(globalX / 230, globalY / 210, WORLD_FIELD_SEED + 31) - 0.5) * 100
    + (noise2(globalX / 68, globalY / 72, WORLD_FIELD_SEED + 32) - 0.5) * 26;
  const warpY = (noise2(globalX / 230, globalY / 210, WORLD_FIELD_SEED + 33) - 0.5) * 100
    + (noise2(globalX / 68, globalY / 72, WORLD_FIELD_SEED + 34) - 0.5) * 26;
  const x = globalX + warpX;
  const y = globalY + warpY;
  const coast = (noise2(x / 145, y / 130, WORLD_FIELD_SEED + 35) - 0.5) * 0.12
    + (noise2(x / 43, y / 39, WORLD_FIELD_SEED + 36) - 0.5) * 0.045;
  let best = 0.28;

  for (const shape of WORLD_CONTINENTS) {
    best = Math.max(best, continentScore(x, y, shape, coast));
  }

  // Más allá del atlas central, aparecen masas nuevas mediante una cuadrícula
  // determinista de celdas grandes. Se consultan solo celdas cercanas al tile,
  // para no pagar nueve distancias por cada píxel del terreno.
  const cellX = Math.floor(globalX / 2000);
  const cellY = Math.floor(globalY / 1800);
  const localX = globalX - cellX * 2000;
  const localY = globalY - cellY * 1800;
  const candidateX = [cellX];
  const candidateY = [cellY];
  if (localX < 110) candidateX.push(cellX - 1);
  if (localX > 1890) candidateX.push(cellX + 1);
  if (localY < 100) candidateY.push(cellY - 1);
  if (localY > 1700) candidateY.push(cellY + 1);

  for (const cy of candidateY) {
    for (const cx of candidateX) {
      if (Math.abs(cx) <= 1 && Math.abs(cy) <= 1) continue;
      if (hash2(cx, cy, WORLD_FIELD_SEED + 500) < 0.18) continue;
      const centerX = cx * 2000 + 1000 + (hash2(cx, cy, WORLD_FIELD_SEED + 501) - 0.5) * 520;
      const centerY = cy * 1800 + 900 + (hash2(cy, cx, WORLD_FIELD_SEED + 502) - 0.5) * 440;
      const rx = 560 + hash2(cx, cy, WORLD_FIELD_SEED + 503) * 250;
      const ry = 470 + hash2(cy, cx, WORLD_FIELD_SEED + 504) * 220;
      const rotation = (hash2(cx, cy, WORLD_FIELD_SEED + 505) - 0.5) * 0.7;
      best = Math.max(best, continentScore(x, y, {
        cx: centerX, cy: centerY, rx, ry, rotation,
      }, coast));
    }
  }
  return best;
}

function worldRiverDistance(globalX: number, globalY: number) {
  let best = Infinity;
  for (const river of WORLD_RIVERS) {
    if (globalX < river.minX || globalX > river.maxX || globalY < river.minY || globalY > river.maxY) continue;
    best = Math.min(best, distToPolyline(globalX, globalY, river.points).d);
  }
  return best;
}

/** Devuelve el terreno de un tile global. También sirve para comprobar continuidad entre chunks. */
export function worldTerrainAtGlobalTile(globalX: number, globalY: number): Terrain {
  const land = worldLandScore(globalX, globalY);
  if (land < 0.425) return T.DEEP;
  if (land < 0.485) return T.WATER;
  if (land < 0.535) return T.SAND;

  const heat = noise2(globalX / 520, globalY / 460, WORLD_FIELD_SEED + 3);
  const moisture = noise2(globalX / 295, globalY / 255, WORLD_FIELD_SEED + 5);
  const relief = noise2(globalX / 100, globalY / 90, WORLD_FIELD_SEED + 7);

  // Lagunas y humedales interiores; la costa sigue gobernada por landScore.
  if (land > 0.58) {
    const lake = noise2(globalX / 46, globalY / 41, WORLD_FIELD_SEED + 9);
    if (lake > 0.845) return T.DEEP;
    if (lake > 0.795) return T.WATER;
    if (lake > 0.765) return T.SAND;

    // Ríos dibujados como cauces únicos y continuos: evitan las franjas
    // paralelas que aparecían al usar una función seno sobre todo el mundo.
    const river = worldRiverDistance(globalX, globalY);
    if (river < 2.2) return T.WATER;
    if (river < 4.6) return T.SAND;
  }

  const mountainRidge = 1 - Math.abs(noise2(globalX / 210, globalY / 165, WORLD_FIELD_SEED + 8) * 2 - 1);
  if (relief > 0.82 || (mountainRidge > 0.88 && relief > 0.56)) return T.STONE;
  if (heat < 0.255) return T.PARAMO;
  if (heat > 0.69 && moisture < 0.47) return T.DESERT;
  if (moisture > 0.69 && heat > 0.47) return T.FOREST;
  if (moisture > 0.68) return T.SWAMP;
  if (moisture > 0.52) return T.MEADOW;
  return T.GRASS;
}

function createRemoteWorldChunk(chunkX: number, chunkY: number, seed: number): WorldMap {
  const w = MAP_W;
  const h = MAP_H;
  const ground = new Uint8Array(w * h);
  const cw = (w * TILE) / CELL;
  const ch = (h * TILE) / CELL;
  const solid = new Uint8Array(cw * ch);
  const objects: WorldObject[] = [];
  const pois: Poi[] = [];
  const spawns: SpawnZone[] = [];
  const npcs: NpcSpawn[] = [];
  const zoneCounts = new Map<number, number>();

  // Coordenadas alineadas con la aldea inicial (44,58), no con la esquina
  // superior izquierda del primer chunk.
  const originX = chunkX * w - VILLAGE.x;
  const originY = chunkY * h - VILLAGE.y;
  let landTiles = 0;

  for (let ty = 0; ty < h; ty++) {
    const globalY = originY + ty;
    for (let tx = 0; tx < w; tx++) {
      const globalX = originX + tx;
      const terrain = worldTerrainAtGlobalTile(globalX, globalY);
      ground[ty * w + tx] = terrain;
      if (terrain !== T.WATER && terrain !== T.DEEP && terrain !== T.SAND) {
        landTiles++;
        zoneCounts.set(terrain, (zoneCounts.get(terrain) ?? 0) + 1);
      }
    }
  }

  // Los cuatro accesos quedan despejados. Son pequeñas zonas de desembarco;
  // el océano del interior no se convierte en caminos artificiales.
  const exitX = Math.floor(w / 2);
  const exitY = Math.floor(h / 2);
  const setLandingTile = (index: number, bridge: Terrain) => {
    const previous = ground[index];
    ground[index] = previous === T.WATER || previous === T.DEEP ? bridge : T.PATH;
  };
  for (let d = 0; d < 9; d++) {
    for (let offset = -2; offset <= 2; offset++) {
      setLandingTile(d * w + exitX + offset, T.BRIDGE_V);
      setLandingTile((h - 1 - d) * w + exitX + offset, T.BRIDGE_V);
      setLandingTile((exitY + offset) * w + d, T.BRIDGE_H);
      setLandingTile((exitY + offset) * w + (w - 1 - d), T.BRIDGE_H);
    }
  }

  // Vegetación y rocas dispersas en una cuadrícula espaciada. Nunca se crean
  // aldeas, cofres, NPCs ni enemigos genéricos en cada chunk remoto.
  let objectIndex = 0;
  const prefix = "w" + signedBase36(chunkX) + "-" + signedBase36(chunkY) + "-";
  const addNatural = (kind: ObjectKind, tx: number, ty: number, v = 0) => {
    objects.push({
      id: prefix + kind + "-" + objectIndex++,
      kind,
      x: tx * TILE,
      y: ty * TILE,
      v,
    });
  };

  for (let ty = 2; ty < h - 2 && objects.length < 480; ty += 3) {
    for (let tx = 2; tx < w - 2 && objects.length < 480; tx += 3) {
      const terrain = ground[ty * w + tx] as Terrain;
      if (terrain === T.WATER || terrain === T.DEEP || terrain === T.PATH || terrain === T.STONE) continue;

      const gx = originX + tx;
      const gy = originY + ty;
      const roll = hash2(gx * 31, gy * 17, WORLD_FIELD_SEED + 101);
      const variant = Math.floor(hash2(gx * 11, gy * 13, WORLD_FIELD_SEED + 103) * 4);

      if (terrain === T.FOREST) {
        if (roll < 0.25) addNatural("arbol", tx, ty, 1 + (variant % 2));
        else if (roll < 0.285) addNatural("arbusto", tx, ty, variant % 3);
        else if (roll < 0.31) addNatural("roca", tx, ty, variant % 3);
      } else if (terrain === T.SWAMP) {
        if (roll < 0.13) addNatural("arbol", tx, ty, 3);
        else if (roll < 0.24) addNatural("junco", tx, ty, variant % 2);
        else if (roll < 0.285) addNatural("hongos", tx, ty, variant % 2);
        else if (roll < 0.31) addNatural("tronco", tx, ty, variant % 2);
      } else if (terrain === T.DESERT) {
        if (roll < 0.095) addNatural("cactus", tx, ty, variant % 3);
        else if (roll < 0.15) addNatural("roca", tx, ty, variant % 3);
        else if (roll < 0.17) addNatural("huesos", tx, ty, variant % 2);
      } else if (terrain === T.PARAMO) {
        if (roll < 0.21) addNatural("frailejon", tx, ty, variant % 3);
        else if (roll < 0.285) addNatural("roca", tx, ty, variant % 3);
      } else if (terrain === T.SAND) {
        if (roll < 0.035) addNatural("palma", tx, ty, variant % 2);
        else if (roll < 0.065) addNatural("roca", tx, ty, variant % 2);
      } else {
        if (roll < 0.035) addNatural("arbusto", tx, ty, variant % 3);
        else if (roll < 0.052) addNatural("roca", tx, ty, variant % 3);
        else if (roll < 0.062 && terrain === T.MEADOW) addNatural("palma", tx, ty, 0);
      }
    }
  }

  // La colisión se deriva del terreno final, no del mapa de muestra que se
  // genera en la campaña. El coste es O(celdas + objetos), una sola vez.
  for (let cy = 0; cy < ch; cy++) {
    const ty = Math.floor((cy * CELL) / TILE);
    for (let cx = 0; cx < cw; cx++) {
      const tx = Math.floor((cx * CELL) / TILE);
      const terrain = ground[ty * w + tx];
      if (terrain === T.WATER || terrain === T.DEEP) solid[cy * cw + cx] = 1;
    }
  }

  for (const object of objects) {
    const footprint = FOOTPRINT[object.kind];
    if (!footprint) continue;
    const x0 = Math.max(0, Math.floor((object.x - footprint[0] / 2) / CELL));
    const y0 = Math.max(0, Math.floor((object.y - footprint[1]) / CELL));
    const x1 = Math.min(cw - 1, Math.floor((object.x + footprint[0] / 2 - 1) / CELL));
    const y1 = Math.min(ch - 1, Math.floor((object.y - 1) / CELL));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) solid[cy * cw + cx] = 1;
    }
  }

  let dominant: Terrain = T.GRASS;
  let dominantCount = 0;
  for (const [terrain, count] of zoneCounts) {
    if (count > dominantCount) {
      dominant = terrain as Terrain;
      dominantCount = count;
    }
  }

  const zoneInfo: Partial<Record<Terrain, { id: string; nombre: string; nivel: string }>> = {
    [T.GRASS]: { id: "pradera", nombre: "Praderas del Horizonte", nivel: "Exploración" },
    [T.MEADOW]: { id: "pradera", nombre: "Campos de los Vientos", nivel: "Exploración" },
    [T.FOREST]: { id: "bosque", nombre: "Selva de los Gigantes", nivel: "Exploración" },
    [T.SWAMP]: { id: "bosque", nombre: "Humedales de la Niebla", nivel: "Exploración" },
    [T.DESERT]: { id: "desierto", nombre: "Tierras del Sol Rojo", nivel: "Exploración" },
    [T.PARAMO]: { id: "paramo", nombre: "Cordillera del Alba", nivel: "Exploración" },
    [T.STONE]: { id: "paramo", nombre: "Montañas de Piedra", nivel: "Exploración" },
  };
  const zone = zoneInfo[dominant];
  const zones: Zone[] = zone && landTiles > 300
    ? [{ id: zone.id, nombre: zone.nombre, x: (w * TILE) / 2, y: (h * TILE) / 2, r: Math.max(w, h) * TILE * 0.62, nivel: zone.nivel }]
    : [];

  // Centro de aparición seguro: si el chunk es océano, usa el desembarco más cercano.
  let startTx = exitX;
  let startTy = exitY;
  if (ground[startTy * w + startTx] === T.WATER || ground[startTy * w + startTx] === T.DEEP) {
    let found = false;
    for (let radius = 1; radius < Math.max(w, h) && !found; radius++) {
      for (let dy = -radius; dy <= radius && !found; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const tx = startTx + dx;
          const ty = startTy + dy;
          if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 1) continue;
          const terrain = ground[ty * w + tx];
          if (terrain !== T.WATER && terrain !== T.DEEP) {
            startTx = tx;
            startTy = ty;
            found = true;
            break;
          }
        }
      }
    }
    // Un chunk sin tierra emergida no debe iniciar al jugador bajo el agua.
    // Mientras no exista navegación, el punto seguro queda sobre un muelle
    // periférico y el océano no se convierte en terreno transitable.
    if (!found) {
      const landings = [
        [exitX, 4],
        [exitX, h - 5],
        [4, exitY],
        [w - 5, exitY],
      ] as const;
      const landing = landings[seed % landings.length];
      startTx = landing[0];
      startTy = landing[1];
    }
  }

  return {
    w, h, ground, solid, cw, ch,
    objects, pois, spawns, npcs, zones,
    seed,
    start: { x: startTx * TILE + TILE / 2, y: startTy * TILE + TILE / 2 },
  };
}

/** Genera un territorio determinista y acotado por coordenadas globales. */
export function buildWorldChunk(chunkX: number, chunkY: number): WorldMap {
  const normalizedX = Math.trunc(chunkX);
  const normalizedY = Math.trunc(chunkY);
  const seed = worldChunkSeed(normalizedX, normalizedY);
  if (normalizedX === 0 && normalizedY === 0) return buildWorld(seed);

  const key = String(normalizedX) + ":" + String(normalizedY);
  const cached = remoteChunkCache.get(key);
  if (cached) {
    remoteChunkCache.delete(key);
    remoteChunkCache.set(key, cached);
    return cached;
  }

  const generated = createRemoteWorldChunk(normalizedX, normalizedY, seed);
  remoteChunkCache.set(key, generated);
  while (remoteChunkCache.size > REMOTE_CHUNK_CACHE_LIMIT) {
    const oldest = remoteChunkCache.keys().next().value;
    if (oldest === undefined) break;
    remoteChunkCache.delete(oldest);
  }
  return generated;
}

/** Base sólida de cada objeto (ancho, alto) en píxeles, anclada abajo al centro. */
/**
 * Edificios del paquete StarterVillage (arte real, 32 px). `v` de un objeto
 * "edificio" es el índice en esta lista; el pie de cada uno bloquea el paso
 * como una casa de verdad (no se camina a través de las paredes).
 */
export const EDIFICIOS = [
  "house_small_red", "house_large_blue", "shop_potions", "house_small_green", "house_large_red", "house_small_blue",
  "shop_bakery", "shop_smithy_sign", "inn", "chapel", "barn", "windmill_anim", "fountain_anim", "blacksmith_forge_anim",
  "market_stall_bread", "market_stall_fruit", "market_stall_green", "well",
] as const;
export const EDIFICIO_PIE: Record<(typeof EDIFICIOS)[number], [number, number]> = {
  house_small_red: [92, 46], house_large_blue: [124, 52], shop_potions: [92, 46], house_small_green: [92, 46], house_large_red: [124, 52],
  house_small_blue: [92, 46], shop_bakery: [92, 46], shop_smithy_sign: [92, 46], inn: [172, 70], chapel: [124, 70], barn: [156, 70],
  windmill_anim: [100, 56], fountain_anim: [92, 40], blacksmith_forge_anim: [112, 40], market_stall_bread: [84, 26],
  market_stall_fruit: [84, 26], market_stall_green: [84, 26], well: [52, 26],
};
/** Alto del dibujo en casillas (para no taparse unos a otros). */
export const EDIFICIO_ALTO: Record<(typeof EDIFICIOS)[number], number> = {
  house_small_red: 3.9, house_large_blue: 4.1, shop_potions: 3.9, house_small_green: 3.9, house_large_red: 4.1, house_small_blue: 3.9,
  shop_bakery: 3.9, shop_smithy_sign: 3.9, inn: 6.4, chapel: 7.5, barn: 5.4, windmill_anim: 7.1, fountain_anim: 3.1, blacksmith_forge_anim: 3.4,
  market_stall_bread: 2.6, market_stall_fruit: 2.6, market_stall_green: 2.6, well: 2.5,
};
/**
 * Adornos con arte real (StarterVillage "sv:", Serene Village "sr:"). El objeto "deco" lleva el
 * nombre en `ref`. Los que tienen cuerpo (casas, árboles, rocas, barriles…) bloquean su base;
 * flores, cultivos, nenúfares y pasto alto se pisan.
 */
export function decoPie(name: string): [number, number] | null {
  const size = DECO_SIZE[name];
  if (!size) return null;
  if (/^(sv:(flowers|tall_grass|lily|stepping|mushrooms|cabbage|carrot|pumpkin|tomato|wheat|potato|strawberry|falling|fireflies|bucket|picnic)|sr:(olas))/.test(name)) return null;
  if (/^sr:casa/.test(name)) return [size[0] * 0.88, Math.min(48, size[1] * 0.42)];
  if (/^sr:arboleda/.test(name)) return [size[0] * 0.85, 22];
  if (/tree|arbol/.test(name)) return [Math.min(26, size[0] * 0.4), 12];
  return [size[0] * 0.8, Math.max(8, Math.min(18, size[1] * 0.3))];
}

export const edificio = (name: (typeof EDIFICIOS)[number]) => EDIFICIOS.indexOf(name);

export const FOOTPRINT: Partial<Record<ObjectKind, [number, number]>> = {
  arbol: [16, 10],
  palma: [12, 8],
  arbusto: [20, 8],
  roca: [22, 10],
  pilar: [16, 10],
  estatua: [30, 14],
  casa: [96, 44],
  templo: [200, 120],
  cueva: [104, 40],
  fogata: [22, 10],
  pozo: [32, 18],
  puesto: [64, 16],
  carpa: [56, 16],
  cerca: [32, 6],
  letrero: [8, 6],
  cofre: [20, 10],
  antorcha: [6, 6],
  tronco: [28, 8],
  portal: [56, 16],
  cactus: [12, 8],
  frailejon: [10, 6],
  tumba: [18, 8],
  torre: [60, 30],
  empalizada: [22, 10],
  cristal: [12, 8],
  farol: [6, 6],
  "carpa-orco": [56, 16],
};

export function terrainAt(map: WorldMap, x: number, y: number): Terrain {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return T.FOREST;
  return map.ground[ty * map.w + tx] as Terrain;
}

export function isSolid(map: WorldMap, x: number, y: number) {
  const cx = Math.floor(x / CELL);
  const cy = Math.floor(y / CELL);
  if (cx < 0 || cy < 0 || cx >= map.cw || cy >= map.ch) return true;
  return map.solid[cy * map.cw + cx] === 1;
}

export function zoneAt(map: WorldMap, x: number, y: number): Zone | null {
  let best: Zone | null = null;
  let bestD = Infinity;
  for (const z of map.zones) {
    const d = Math.hypot(z.x - x, z.y - y) / z.r;
    if (d < 1 && d < bestD) { best = z; bestD = d; }
  }
  return best;
}
