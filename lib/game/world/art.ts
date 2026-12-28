/**
 * Arte del mundo abierto, pintado con código: el suelo completo (con bordes
 * orgánicos entre terrenos, tramado y orilla con espuma) y cada objeto
 * (árboles, palmas, casas con techo de paja, templo escalonado, cueva...).
 * Nada de esto es una imagen descargada: sale de estas funciones.
 */
import { CELL, EDIFICIOS, MAP_H, MAP_W, T, TILE, type ObjectKind, type WorldMap } from "./map";
import { bayer, blob, dither, fbm, hash2, hex, makeCanvas, mix, noise2, outline, px, type Canvas2D } from "./pixel";

// --------------------------------------------------------------- Paletas

const P = {
  grass: ["#2f6a2c", "#3b7f32", "#4b963a", "#5daa44", "#74bf52"],
  meadow: ["#3a7d33", "#4b943b", "#5ea845", "#76bd54", "#8fd067"],
  forest: ["#1a3a22", "#21472a", "#295532", "#33643a", "#3e7342"],
  swamp: ["#1d3328", "#243d2f", "#2c4a35", "#36573b", "#3f6342"],
  path: ["#7a5534", "#8e6640", "#a3794b", "#b88b57", "#c99c63"],
  sand: ["#b9955c", "#c9a76b", "#d8b97c", "#e5c98d", "#efd8a0"],
  water: ["#1b5d8a", "#21719f", "#2a86b3", "#3a9cc6", "#55b5d8"],
  deep: ["#123f68", "#164b78", "#1b5a88", "#21689a", "#2a78a8"],
  stone: ["#6e6151", "#857563", "#9b8a73", "#b29f82", "#c6b392"],
  field: ["#5a3b22", "#6a4628", "#7a522f", "#8a5f37"],
  plank: ["#5a3720", "#6e4529", "#835433", "#97633c"],
  paramo: ["#6b6a2e", "#848236", "#9c9840", "#b5ad52", "#cbc068"],
  desert: ["#8a4a2a", "#a85a32", "#c06c3a", "#d48650", "#e6a26a"],
};

const RGB = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v.map(hex)])) as Record<keyof typeof P, [number, number, number][]>;

// --------------------------------------------------------------- Suelo

/**
 * El terreno se rasteriza a medio píxel de mundo para reducir a una cuarta
 * parte memoria y trabajo de CPU. Los sprites siguen dibujándose a escala
 * completa y el canvas se amplía con imageSmoothingEnabled=false.
 */
export const GROUND_SCALE = 0.5;

/**
 * Pinta todo el suelo del mapa en un lienzo. Los bordes entre terrenos se
 * deforman con ruido para que no se vean cuadrados, y la orilla del agua
 * lleva arena húmeda y espuma.
 */
export function bakeGround(map: WorldMap): { canvas: HTMLCanvasElement; foam: Float32Array } {
  const W = Math.max(1, Math.round(map.w * TILE * GROUND_SCALE));
  const H = Math.max(1, Math.round(map.h * TILE * GROUND_SCALE));
  const tilePixels = TILE * GROUND_SCALE;
  const { canvas, g } = makeCanvas(W, H);
  const img = g.createImageData(W, H);
  const data = img.data;
  const seed = map.seed;

  // Campos de ruido a baja resolución (rápido) que luego se muestrean.
  const S = 4;
  const nw = Math.ceil(W / S) + 2;
  const nh = Math.ceil(H / S) + 2;
  const nTex = new Float32Array(nw * nh);
  const nJx = new Float32Array(nw * nh);
  const nJy = new Float32Array(nw * nh);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      const wx = (x * S) / GROUND_SCALE;
      const wy = (y * S) / GROUND_SCALE;
      nTex[y * nw + x] = fbm(wx / 46, wy / 46, seed + 50, 3);
      nJx[y * nw + x] = (fbm(wx / 34, wy / 34, seed + 60, 3) - 0.5) * 44 * GROUND_SCALE;
      nJy[y * nw + x] = (fbm(wx / 34, wy / 34, seed + 70, 3) - 0.5) * 44 * GROUND_SCALE;
    }
  }
  const sample = (f: Float32Array, x: number, y: number) => f[Math.min(nh - 1, (y / S) | 0) * nw + Math.min(nw - 1, (x / S) | 0)];

  // Tipo de terreno de cada píxel (con borde orgánico).
  const type = new Uint8Array(W * H);
  const crisp = (t: number) => t === T.STONE || t === T.FIELD || t === T.BRIDGE_H || t === T.BRIDGE_V;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const tx = Math.min(map.w - 1, (x / tilePixels) | 0);
      const ty = Math.min(map.h - 1, (y / tilePixels) | 0);
      const own = map.ground[ty * map.w + tx];
      let t = own;
      if (!crisp(own)) {
        const jx = Math.min(W - 1, Math.max(0, x + sample(nJx, x, y)));
        const jy = Math.min(H - 1, Math.max(0, y + sample(nJy, x, y)));
        const other = map.ground[((jy / tilePixels) | 0) * map.w + ((jx / tilePixels) | 0)];
        if (!crisp(other)) t = other;
      }
      type[y * W + x] = t;
    }
  }

  // Distancia aproximada a la tierra (para el color del agua y la espuma).
  const foam = new Float32Array(map.w * map.h);

  const put = (i: number, c: [number, number, number]) => {
    data[i] = c[0];
    data[i + 1] = c[1];
    data[i + 2] = c[2];
    data[i + 3] = 255;
  };
  const isWater = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const t = type[y * W + x];
    return t === T.WATER || t === T.DEEP;
  };

  // Profundidad de orilla a nivel de tile: evita buscar hasta 40 píxeles
  // vecinos por cada píxel de océano durante el pintado.
  const shoreDepth = new Uint8Array(map.w * map.h);
  const groundWater = (tx: number, ty: number) => {
    if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return false;
    const terrain = map.ground[ty * map.w + tx];
    return terrain === T.WATER || terrain === T.DEEP;
  };
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      if (!groundWater(tx, ty)) continue;
      let depth = 4;
      for (let radius = 1; radius <= 3; radius++) {
        let found = false;
        for (let dy = -radius; dy <= radius && !found; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
            if (!groundWater(tx + dx, ty + dy)) { found = true; break; }
          }
        }
        if (found) { depth = radius; break; }
      }
      shoreDepth[ty * map.w + tx] = depth;
    }
  }

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = type[y * W + x];
      const tx = Math.min(map.w - 1, (x / tilePixels) | 0);
      const ty = Math.min(map.h - 1, (y / tilePixels) | 0);
      const tileIndex = ty * map.w + tx;
      const worldX = x / GROUND_SCALE;
      const worldY = y / GROUND_SCALE;
      const i = (y * W + x) * 4;
      const n = sample(nTex, x, y);
      const h = hash2(Math.floor(worldX), Math.floor(worldY), seed);
      switch (t) {
        case T.GRASS:
        case T.MEADOW: {
          const pal = t === T.MEADOW ? RGB.meadow : RGB.grass;
          let v = n * 0.9 + (h - 0.5) * 0.18;
          // Briznas: un píxel claro con uno oscuro debajo.
          const blade = hash2(x >> 1, y >> 1, seed + 3);
          if (blade < 0.035) v += 0.35;
          else if (hash2(x >> 1, (y - 2) >> 1, seed + 3) < 0.035) v -= 0.28;
          put(i, dither(pal, v, x, y));
          break;
        }
        case T.FOREST:
        case T.SWAMP: {
          const pal = t === T.SWAMP ? RGB.swamp : RGB.forest;
          let v = n * 0.85 + (h - 0.5) * 0.2;
          // Hojarasca.
          if (hash2(x >> 1, y >> 1, seed + 8) < 0.05) {
            put(i, hash2(x, y, 4) < 0.5 ? [92, 70, 38] : [110, 82, 42]);
            break;
          }
          if (t === T.SWAMP && n > 0.58) {
            // Charcos con brillo morado de la niebla.
            const c = dither([[22, 42, 48], [28, 52, 60], [40, 58, 78]] as [number, number, number][], n + (h - 0.5) * 0.3, x, y);
            put(i, c);
            break;
          }
          if (hash2(x >> 1, y >> 1, seed + 12) < 0.02) v += 0.4;
          put(i, dither(pal, v, x, y));
          break;
        }
        case T.PATH: {
          let v = n * 0.8 + (h - 0.5) * 0.25;
          const pebble = hash2(x >> 1, y >> 1, seed + 21);
          if (pebble < 0.025) v = 0.95;
          else if (hash2(x >> 1, (y - 2) >> 1, seed + 21) < 0.025) v = 0.05;
          put(i, dither(RGB.path, v, x, y));
          break;
        }
        case T.SAND: {
          let v = n * 0.7 + 0.2 + (h - 0.5) * 0.2;
          // Arena húmeda cerca del agua.
          let wet = 0;
          for (let d = 1; d <= 3 && !wet; d++) {
            if (isWater(x + d, y) || isWater(x - d, y) || isWater(x, y + d) || isWater(x, y - d)) wet = 1 - d / 7;
          }
          v -= wet * 0.5;
          if (hash2(x, y, seed + 31) < 0.01) v = 1;
          put(i, dither(RGB.sand, v, x, y));
          break;
        }
        case T.WATER:
        case T.DEEP: {
          // Cerca de la orilla el agua es más clara; la espuma va pegada a la tierra.
          const shore = shoreDepth[tileIndex] || 4;
          if (shore <= 1 && (hash2(tx, ty, seed + 40) < 0.7 || shore === 1)) { put(i, [214, 240, 250]); break; }
          const pal = t === T.DEEP ? RGB.deep : RGB.water;
          let v = 0.35 + n * 0.4 + Math.max(0, (4 - shore) / 4) * 0.35;
          // Ondas horizontales suaves.
          v += Math.sin(worldX / 9 + n * 6) * 0.06;
          put(i, dither(pal, v, x, y));
          break;
        }
        case T.STONE: {
          // Losas de 16 px con filas alternadas, junta oscura y musgo.
          const row = (worldY / 16) | 0;
          const ox = row % 2 ? 8 : 0;
          const lx = (worldX + ox) % 16;
          const ly = worldY % 16;
          const slab = hash2(((worldX + ox) / 16) | 0, row, seed + 50);
          if (lx === 0 || ly === 0) { put(i, [74, 64, 52]); break; }
          let v = 0.3 + slab * 0.45 + (h - 0.5) * 0.15;
          if (lx === 1 || ly === 1) v += 0.18;
          if (lx === 15 || ly === 15) v -= 0.15;
          // Grietas.
          if (slab > 0.8 && Math.abs(lx - ly - (slab * 6 | 0)) < 1 && lx > 3 && lx < 13) v = 0.05;
          const moss = n;
          if (moss > 0.6 && (lx < 3 || ly < 3) && h < 0.7) { put(i, dither(RGB.grass, 0.4 + h * 0.4, x, y)); break; }
          put(i, dither(RGB.stone, v, x, y));
          break;
        }
        case T.PARAMO: {
          let v = n * 0.85 + (h - 0.5) * 0.22;
          if (hash2(x >> 1, y >> 1, seed + 81) < 0.04) v += 0.4;
          if (hash2(x >> 1, (y - 2) >> 1, seed + 81) < 0.04) v -= 0.35;
          if (hash2(x >> 2, y >> 2, seed + 82) < 0.012) { put(i, [120, 118, 112]); break; }
          put(i, dither(RGB.paramo, v, x, y));
          break;
        }
        case T.DESERT: {
          // Tierra roja agrietada de la Tatacoa, con vetas.
          const vein = Math.sin(worldY / 5 + n * 9);
          let v = 0.35 + n * 0.5 + vein * 0.12 + (h - 0.5) * 0.15;
          if (Math.abs(n - 0.5) < 0.018) v = 0.02;
          put(i, dither(RGB.desert, v, x, y));
          break;
        }
        case T.FIELD: {
          const furrow = worldY % 8;
          const v = furrow < 2 ? 0.1 : furrow < 4 ? 0.85 : 0.5 + (h - 0.5) * 0.3;
          put(i, dither(RGB.field, v, x, y));
          break;
        }
        case T.BRIDGE_H:
        case T.BRIDGE_V: {
          // Agua por debajo, tablas encima.
          const along = t === T.BRIDGE_H ? worldX : worldY;
          const across = t === T.BRIDGE_H ? worldY : worldX;
          const tile = t === T.BRIDGE_H ? (worldY / TILE) | 0 : (worldX / TILE) | 0;
          const edge = across % TILE;
          if (edge < 2 || edge > TILE - 3) { put(i, [58, 36, 20]); break; }
          const plank = (along / 6) | 0;
          if (along % 6 === 0) { put(i, [64, 40, 24]); break; }
          let v = 0.35 + hash2(plank, tile, seed + 60) * 0.45 + (h - 0.5) * 0.15;
          if (along % 6 === 1) v += 0.2;
          if ((along % 6 === 3) && (edge === 5 || edge === TILE - 6)) { put(i, [40, 30, 24]); break; }
          put(i, dither(RGB.plank, v, x, y));
          break;
        }
        default:
          put(i, [255, 0, 255]);
      }
    }
  }

  // Flores en la pradera y en el pasto (manchitas de color).
  const flowers: [number, number, number][] = [[240, 236, 220], [244, 196, 64], [232, 104, 150], [168, 140, 236], [244, 120, 80]];
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const gt = map.ground[ty * map.w + tx];
      if (gt !== T.MEADOW && gt !== T.GRASS) continue;
      const count = gt === T.MEADOW ? 3 : hash2(tx, ty, seed + 70) < 0.15 ? 1 : 0;
      for (let k = 0; k < count; k++) {
        const fx = Math.floor((tx * TILE + 4 + ((hash2(tx, ty, seed + 71 + k) * (TILE - 8)) | 0)) * GROUND_SCALE);
        const fy = Math.floor((ty * TILE + 4 + ((hash2(ty, tx, seed + 72 + k) * (TILE - 8)) | 0)) * GROUND_SCALE);
        if (type[fy * W + fx] !== gt) continue;
        const c = flowers[(hash2(tx * 3 + k, ty, seed + 73) * flowers.length) | 0];
        const dot = (dx: number, dy: number, col: [number, number, number]) => {
          const xx = fx + dx;
          const yy = fy + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) return;
          put((yy * W + xx) * 4, col);
        };
        dot(0, -1, c); dot(-1, 0, c); dot(1, 0, c); dot(0, 1, c);
        dot(0, 0, [250, 226, 120]);
        dot(0, 2, [44, 104, 40]);
      }
    }
  }

  // Cuánta orilla tiene cada tile de agua (para la espuma animada).
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const gt = map.ground[ty * map.w + tx];
      if (gt !== T.WATER && gt !== T.DEEP) continue;
      let land = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = tx + dx; const yy = ty + dy;
        if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) continue;
        const o = map.ground[yy * map.w + xx];
        if (o !== T.WATER && o !== T.DEEP && o !== T.BRIDGE_H && o !== T.BRIDGE_V) land++;
      }
      foam[ty * map.w + tx] = land;
    }
  }

  g.putImageData(img, 0, 0);
  return { canvas, foam };
}

/** Mapa pequeño para el minimapa (1 px por tile). */
export function bakeMinimap(map: WorldMap) {
  const c = makeCanvas(map.w, map.h);
  const colors: Record<number, string> = {
    [T.GRASS]: "#4b963a", [T.MEADOW]: "#5ea845", [T.FOREST]: "#21472a", [T.PATH]: "#b88b57", [T.SAND]: "#d8b97c",
    [T.WATER]: "#2a86b3", [T.DEEP]: "#1b5a88", [T.STONE]: "#b29f82", [T.SWAMP]: "#2c4a35", [T.FIELD]: "#7a522f",
    [T.BRIDGE_H]: "#835433", [T.BRIDGE_V]: "#835433", [T.PARAMO]: "#9c9840", [T.DESERT]: "#c06c3a",
  };
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) px(c.g, x, y, colors[map.ground[y * map.w + x]] ?? "#000");
  for (const o of map.objects) {
    if (o.kind === "arbol" || o.kind === "palma") px(c.g, o.x / TILE, o.y / TILE - 1, o.v === 3 ? "#2d2a3e" : "#1c3d1f");
    if (o.kind === "casa" || o.kind === "templo" || o.kind === "cueva") px(c.g, o.x / TILE - 1, o.y / TILE - 2, "#e8c55a", 3, 2);
    if (o.kind === "barco") px(c.g, o.x / TILE, o.y / TILE, "#e4d3a2");
  }
  return c.canvas;
}

// --------------------------------------------------------------- Objetos

export type Sprite = { canvas: HTMLCanvasElement; ax: number; ay: number };

/** Edificios con arte real (StarterVillage). Se cargan una vez; hasta entonces se usan las casas dibujadas. */
type Edificio = { img: HTMLImageElement; w: number; h: number; frames: number };
const edificios = new Map<string, Edificio>();
let edificiosP: Promise<void> | null = null;
export function loadVillageBuildings(manifest: { village?: { buildings?: Record<string, { image: string; w: number; h: number; frames: number }> } }) {
  if (edificiosP || typeof Image === "undefined") return edificiosP;
  const list = Object.entries(manifest.village?.buildings ?? {});
  edificiosP = Promise.all(list.map(([name, b]) => new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => { edificios.set(name, { img, w: b.w, h: b.h, frames: Math.max(1, b.frames) }); resolve(); };
    img.onerror = () => resolve();
    img.src = b.image;
  }))).then(() => undefined);
  return edificiosP;
}
/**
 * Adornos (StarterVillage, Serene Village): se cargan BAJO DEMANDA, la primera vez que uno entra
 * en pantalla. Mientras carga no se dibuja nada; después queda en caché (imagen y cada cuadro).
 */
type DecoMeta = { image: string; w: number; h: number; frames: number; fps: number };
let decoCatalog: Record<string, DecoMeta> = {};
const decoImgs = new Map<string, HTMLImageElement | "cargando" | "error">();
export function setDecoCatalog(manifest: { deco?: Record<string, DecoMeta> }) {
  decoCatalog = manifest.deco ?? {};
}
function decoImage(name: string) {
  const got = decoImgs.get(name);
  if (got && got !== "cargando" && got !== "error") return got;
  if (!got && typeof Image !== "undefined" && decoCatalog[name]) {
    decoImgs.set(name, "cargando");
    const img = new Image();
    img.onload = () => decoImgs.set(name, img);
    img.onerror = () => decoImgs.set(name, "error");
    img.src = decoCatalog[name].image;
  }
  return null;
}
/** Imagen de un adorno ya cargado (para muebles de interiores y efectos). */
export function decoReady(name: string): { img: HTMLImageElement; meta: DecoMeta } | null {
  const img = decoImage(name);
  return img ? { img, meta: decoCatalog[name] } : null;
}

// Hojas top-down: 49 orientaciones (7 × 7), cargadas bajo demanda y cacheadas.
type BoatAsset = { image: string; cell: 64 | 128 };
const BOAT_ASSETS: Record<string, BoatAsset> = {
  rowboat: { image: "/game/el-dorado/boats/rowboat.png", cell: 64 },
  kayak: { image: "/game/el-dorado/boats/kayak-green.png", cell: 64 },
  sailboat: { image: "/game/el-dorado/boats/sailboat-brown.png", cell: 128 },
  speedboat: { image: "/game/el-dorado/boats/speedboat-red.png", cell: 64 },
  steamboat: { image: "/game/el-dorado/boats/steamboat-brown.png", cell: 128 },
};
const boatImages = new Map<string, HTMLImageElement | "cargando" | "error">();
const boatFrames = new Map<string, Sprite>();
function boatAsset(name: string, heading: number): Sprite | null {
  const meta = BOAT_ASSETS[name];
  if (!meta) return null;
  const img = boatImages.get(name);
  if (!img) {
    boatImages.set(name, "cargando");
    const next = new Image();
    next.onload = () => boatImages.set(name, next);
    next.onerror = () => boatImages.set(name, "error");
    next.src = meta.image;
    return null;
  }
  if (img === "cargando" || img === "error") return null;
  const rotation = ((Math.round(heading) % 49) + 49) % 49;
  const key = `${name}:${rotation}`;
  const cached = boatFrames.get(key);
  if (cached) return cached;
  const cell = meta.cell, col = rotation % 7, row = Math.floor(rotation / 7);
  const canvas = makeCanvas(cell, cell);
  canvas.g.imageSmoothingEnabled = false;
  canvas.g.drawImage(img, col * cell, row * cell, cell, cell, 0, 0, cell, cell);
  const sprite = { canvas: canvas.canvas, ax: Math.round(cell / 2), ay: cell - 4 };
  boatFrames.set(key, sprite);
  return sprite;
}

/** Las casas de los NPC principales también usan el arte nuevo (la choza de Iraca sigue siendo de paja). */
const CASA_ARTE = ["house_small_red", "house_large_blue", "shop_potions"];

const LEAF: Record<number, string[]> = {
  0: ["#173a1c", "#1f5124", "#2d6b2c", "#3f8a36", "#5aa845", "#7fc45a"],
  1: ["#10281a", "#163a22", "#1d4a2a", "#286034", "#357740", "#4a8f4c"],
  2: ["#132e1d", "#1b4226", "#265a2e", "#337137", "#468a41", "#63a650"],
  3: ["#1a1d2e", "#25293f", "#313a52", "#3e4d63", "#4f6474", "#677f86"],
  4: ["#2a3a14", "#3a521a", "#4f6c22", "#68882b", "#86a336", "#a6bd4a"],
};

function tree(v: number, seed: number): Sprite {
  const c = makeCanvas(72, 92);
  const leaf = LEAF[v] ?? LEAF[0];
  const bark = ["#2c1a10", "#3d2516", "#52321e", "#674029"];
  // Tronco con raíces.
  for (let y = 54; y < 90; y++) {
    const half = 4 + (y > 82 ? (y - 82) * 0.9 : 0);
    for (let x = Math.floor(36 - half); x <= Math.ceil(36 + half); x++) {
      const t = (x - (36 - half)) / (half * 2);
      px(c.g, x, y, dither(bark, 0.9 - t * 0.8 + (hash2(x, y, seed) - 0.5) * 0.2, x, y));
    }
  }
  // Copa: varias esferas.
  const r = (a: number, b: number) => a + hash2(seed, a * 13 + b, 5) * b;
  blob(c.g, 36, 50, r(17, 4), 11, leaf, seed + 1);
  blob(c.g, 20, 40, r(13, 3), 12, leaf, seed + 2);
  blob(c.g, 52, 40, r(13, 3), 12, leaf, seed + 3);
  blob(c.g, 36, 30, r(18, 4), 16, leaf, seed + 4);
  blob(c.g, 28, 17, r(11, 3), 10, leaf, seed + 5);
  blob(c.g, 45, 16, r(11, 3), 10, leaf, seed + 6);
  // Brillos de hojas en el lado iluminado.
  for (let i = 0; i < 40; i++) {
    const x = 12 + hash2(i, seed, 1) * 40;
    const y = 8 + hash2(seed, i, 2) * 34;
    const d = c.g.getImageData(x | 0, y | 0, 1, 1).data;
    if (d[3] > 0) { px(c.g, x, y, leaf[5]); px(c.g, x + 1, y, leaf[4]); }
  }
  outline(c, "#0c1a0e");
  return { canvas: c.canvas, ax: 36, ay: 90 };
}

function palm(v: number, seed: number): Sprite {
  const c = makeCanvas(64, 92);
  const lean = (hash2(seed, 1, 2) - 0.5) * 16;
  // Tronco curvo con anillos.
  for (let y = 30; y < 90; y++) {
    const t = (90 - y) / 60;
    const cx = 32 + lean * t * t;
    for (let x = Math.floor(cx - 3); x <= Math.ceil(cx + 3); x++) {
      const ring = (y % 5) === 0;
      const shade = (x - (cx - 3)) / 6;
      px(c.g, x, y, ring ? "#5b3d22" : dither(["#6e4a28", "#8a6234", "#a57a42", "#bf9252"], 0.95 - shade * 0.8, x, y));
    }
  }
  const top = { x: 32 + lean, y: 30 };
  // Hojas: arcos que caen.
  const fronds = 7;
  for (let f = 0; f < fronds; f++) {
    const a = -Math.PI / 2 + (f - (fronds - 1) / 2) * 0.55 + (hash2(f, seed, 3) - 0.5) * 0.2;
    const len = 22 + hash2(seed, f, 4) * 8;
    for (let s = 0; s < len; s++) {
      const t = s / len;
      const x = top.x + Math.cos(a) * s * 1.1;
      const y = top.y + Math.sin(a) * s * 0.8 + t * t * 18;
      const wdt = Math.max(1, 4 * (1 - t));
      for (let k = -wdt; k <= wdt; k++) {
        const col = k < 0 ? (v === 1 ? "#2a6a2a" : "#3c8a34") : (v === 1 ? "#3a7f33" : "#5aab45");
        px(c.g, x + (Math.abs(Math.sin(a)) > 0.7 ? k : 0), y + (Math.abs(Math.sin(a)) > 0.7 ? 0 : k), col);
      }
    }
  }
  // Cocos.
  blob(c.g, top.x - 3, top.y + 3, 3, 3, ["#3a2414", "#5a3a1e", "#7a5228"], seed);
  blob(c.g, top.x + 3, top.y + 4, 3, 3, ["#3a2414", "#5a3a1e", "#7a5228"], seed + 1);
  outline(c, "#0c1a0e");
  return { canvas: c.canvas, ax: 32, ay: 90 };
}

function bush(v: number, seed: number): Sprite {
  const c = makeCanvas(34, 26);
  const pal = v === 2 ? LEAF[4] : LEAF[0];
  blob(c.g, 11, 15, 9, 8, pal, seed);
  blob(c.g, 23, 15, 9, 8, pal, seed + 1);
  blob(c.g, 17, 10, 10, 8, pal, seed + 2);
  if (v === 1) for (let i = 0; i < 6; i++) px(c.g, 8 + hash2(i, seed, 1) * 18, 6 + hash2(seed, i, 1) * 12, "#e0405a", 2, 2);
  outline(c, "#0c1a0e");
  return { canvas: c.canvas, ax: 17, ay: 24 };
}

function rock(v: number, seed: number): Sprite {
  const c = makeCanvas(30, 22);
  const pal = v === 3 ? ["#5a2a1a", "#7a3a22", "#9a4c2c", "#b86238", "#d47e4a"] : ["#3c3a3c", "#545055", "#6c686c", "#878287", "#a39ea2"];
  blob(c.g, 15, 12, 12 - v, 8, pal, seed, 0.22);
  if (v !== 1) blob(c.g, 21, 15, 6, 5, pal, seed + 3, 0.2);
  // Musgo arriba.
  for (let x = 6; x < 22; x++) if (hash2(x, seed, 3) < 0.5) px(c.g, x, 5 + hash2(seed, x, 2) * 3, "#5d8a3c");
  outline(c, "#141214");
  return { canvas: c.canvas, ax: 15, ay: 20 };
}

function pillar(v: number, seed: number): Sprite {
  const c = makeCanvas(22, 54);
  const pal = ["#5a4e40", "#74654f", "#8e7d62", "#a89474", "#c0ab88"];
  const top = v === 0 ? 4 : v === 1 ? 16 : 26;
  for (let y = top; y < 50; y++) {
    for (let x = 3; x < 19; x++) {
      if (y < top + 3 && hash2(x, seed, 1) < 0.4) continue;
      const drum = (y - top) % 11 === 0;
      const t = (x - 3) / 16;
      px(c.g, x, y, drum ? "#4a4034" : dither(pal, 0.95 - t * 0.85 + (hash2(x, y, seed) - 0.5) * 0.15, x, y));
    }
  }
  // Base.
  for (let x = 1; x < 21; x++) for (let y = 48; y < 53; y++) px(c.g, x, y, dither(pal, 0.6 - (x - 1) / 40, x, y));
  // Enredadera.
  let vx = 6 + hash2(seed, 3, 3) * 8;
  for (let y = top + 2; y < 48; y += 1) {
    vx += (hash2(y, seed, 9) - 0.5) * 2;
    px(c.g, vx, y, "#3f7a33");
    if (y % 4 === 0) px(c.g, vx + 1, y, "#5aa845");
  }
  outline(c, "#1c1812");
  return { canvas: c.canvas, ax: 11, ay: 52 };
}

function statue(v: number): Sprite {
  const c = makeCanvas(44, 52);
  const gold = ["#6b4a10", "#8f6716", "#b88a1f", "#dcb43a", "#f2d76a", "#fff0a8"];
  const stone = ["#4a4238", "#625848", "#7c705c", "#968a72"];
  // Pedestal.
  for (let y = 40; y < 51; y++) for (let x = 6; x < 38; x++) px(c.g, x, y, dither(stone, 0.9 - (x - 6) / 34 + (y === 40 ? 0.2 : 0), x, y));
  if (v === 0) {
    // Cabeza dorada (idolo).
    for (let y = 6; y < 40; y++) {
      const half = 13 - Math.max(0, (y - 30) * 0.4);
      for (let x = Math.floor(22 - half); x <= Math.ceil(22 + half); x++) {
        const t = (x - (22 - half)) / (half * 2);
        px(c.g, x, y, dither(gold, 1 - t * 0.9 + (y < 10 ? 0.15 : 0), x, y));
      }
    }
    // Ojos, nariz, boca.
    px(c.g, 14, 18, "#3a2508", 5, 3); px(c.g, 25, 18, "#3a2508", 5, 3);
    px(c.g, 15, 18, "#fff0a8", 1, 1); px(c.g, 26, 18, "#fff0a8", 1, 1);
    px(c.g, 21, 22, "#8f6716", 2, 7);
    px(c.g, 15, 32, "#3a2508", 14, 2);
    px(c.g, 9, 6, "#8f6716", 26, 2);
    for (let x = 9; x < 35; x += 4) px(c.g, x, 3, "#dcb43a", 2, 3);
  } else {
    // Jaguar sentado de piedra.
    blob(c.g, 22, 30, 11, 11, stone.concat(["#b0a488"]), 7);
    blob(c.g, 22, 15, 9, 8, stone.concat(["#b0a488"]), 8);
    px(c.g, 14, 7, "#625848", 4, 4); px(c.g, 26, 7, "#625848", 4, 4);
    px(c.g, 17, 14, "#e8c55a", 3, 2); px(c.g, 24, 14, "#e8c55a", 3, 2);
    px(c.g, 20, 19, "#2a241c", 4, 2);
  }
  outline(c, "#1c1408");
  return { canvas: c.canvas, ax: 22, ay: 50 };
}

/** Casa de la aldea: paredes de bahareque y techo de paja. v cambia el tamaño y color. */
function house(v: number, seed: number): { day: Sprite; glow: Sprite } {
  const big = v === 1;
  const W = big ? 120 : 104;
  const c = makeCanvas(W, 112);
  const glow = makeCanvas(W, 112);
  const wallTop = 56;
  const wallBot = 104;
  const wall = v === 3 ? ["#5b4a6a", "#6c5a7c", "#7e6c8e", "#9282a0"] : ["#a27f57", "#b89068", "#cba57b", "#dcb98e"];
  // Paredes con postes de madera.
  for (let y = wallTop; y < wallBot; y++) {
    for (let x = 8; x < W - 8; x++) {
      const post = (x - 8) % 24 < 3;
      const v1 = 0.55 + (hash2(x >> 1, y >> 1, seed) - 0.5) * 0.35 - (y - wallTop) / 160;
      px(c.g, x, y, post ? dither(["#3d2516", "#52321e", "#674029"], 0.6 - ((x - 8) % 24) * 0.2, x, y) : dither(wall, v1, x, y));
    }
  }
  // Puerta en arco.
  const dx = W / 2;
  for (let y = 74; y < wallBot; y++) for (let x = dx - 10; x < dx + 10; x++) {
    const arch = y < 82 ? Math.hypot(x + 0.5 - dx, y - 82) < 10 : true;
    if (!arch) continue;
    const edge = x < dx - 8 || x >= dx + 8 || y < 76;
    px(c.g, x, y, edge ? "#3d2516" : dither(["#1a0f08", "#24160c", "#2e1d10"], (y - 74) / 40, x, y));
  }
  // Ventanas (la luz va en otro lienzo, para la noche).
  const windows = big ? [22, W - 36] : [20, W - 34];
  for (const wx of windows) {
    for (let y = 70; y < 86; y++) for (let x = wx; x < wx + 14; x++) {
      const frame = x === wx || x === wx + 13 || y === 70 || y === 85 || x === wx + 6 || y === 77;
      px(c.g, x, y, frame ? "#3d2516" : "#1e2a3a");
      if (!frame) px(glow.g, x, y, "#ffd27a");
    }
  }
  // Techo de paja: trapecio grande con filas de paja.
  const roofTop = 10;
  const roofBot = 64;
  const thatch = v === 3 ? ["#4a3a2a", "#62503a", "#7a6648", "#93805a", "#ab9a6c"] : ["#6e4f1e", "#8a6526", "#a67d31", "#c2973f", "#d9b357", "#ebcc75"];
  for (let y = roofTop; y < roofBot; y++) {
    const t = (y - roofTop) / (roofBot - roofTop);
    const half = 18 + t * (W / 2 - 4 - 18) + (y > roofBot - 6 ? 2 : 0);
    for (let x = Math.floor(W / 2 - half); x <= Math.ceil(W / 2 + half); x++) {
      const row = (y - roofTop) % 7;
      const strand = hash2(x, (y / 7) | 0, seed + 5);
      let val = 0.75 - t * 0.35 + (strand - 0.5) * 0.4 - (row === 6 ? 0.45 : 0) + (row === 0 ? 0.15 : 0);
      if (x < W / 2 - half + 4) val -= 0.25;
      if (x > W / 2 + half - 4) val -= 0.35;
      px(c.g, x, y, dither(thatch, val, x, y));
    }
  }
  // Borde del techo y sombra sobre la pared.
  for (let x = 4; x < W - 4; x++) {
    if (hash2(x, 3, seed) < 0.6) px(c.g, x, roofBot, thatch[1], 1, 2 + ((hash2(x, 9, seed) * 3) | 0));
    for (let y = roofBot + 1; y < roofBot + 6; y++) {
      const d = c.g.getImageData(x, y, 1, 1).data;
      if (d[3] > 0) px(c.g, x, y, mix(`#${[d[0], d[1], d[2]].map((n) => n.toString(16).padStart(2, "0")).join("")}`, "#1a1008", 0.45));
    }
  }
  // Remate del techo.
  for (let x = W / 2 - 6; x < W / 2 + 6; x++) px(c.g, x, roofTop - 3, "#52321e", 1, 4);
  outline(c, "#170e06");
  return { day: { canvas: c.canvas, ax: W / 2, ay: 106 }, glow: { canvas: glow.canvas, ax: W / 2, ay: 106 } };
}

function temple(): Sprite {
  const W = 224;
  const H = 200;
  const c = makeCanvas(W, H);
  const stone = ["#4e4434", "#665a44", "#7f7155", "#988866", "#b0a079", "#c7b78d"];
  const tiers = 5;
  const baseW = 216;
  const tierH = 26;
  for (let k = 0; k < tiers; k++) {
    const w = baseW - k * 36;
    const y1 = H - 4 - k * tierH;
    const y0 = y1 - tierH;
    const x0 = (W - w) / 2;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const brickRow = ((y - y0) / 7) | 0;
        const bx = (x - x0 + (brickRow % 2) * 6) % 12;
        const joint = (y - y0) % 7 === 0 || bx === 0;
        const t = (x - x0) / w;
        let val = 0.85 - t * 0.55 + (hash2(((x - x0) / 12) | 0, brickRow + k * 9, 3) - 0.5) * 0.25;
        if (y < y0 + 3) val += 0.25;
        px(c.g, x, y, joint ? "#3e3628" : dither(stone, val, x, y));
      }
    }
    // Franja dorada en cada nivel.
    for (let x = x0 + 4; x < x0 + w - 4; x++) if ((x - x0) % 10 < 6) px(c.g, x, y0 + 2, (x - x0) % 10 < 3 ? "#e8c55a" : "#b88a1f");
  }
  // Escalera central.
  for (let y = H - 4 - tiers * tierH; y < H - 4; y++) {
    const step = (y % 6) < 2;
    for (let x = W / 2 - 18; x < W / 2 + 18; x++) px(c.g, x, y, step ? "#5f5440" : dither(stone, 0.75 - Math.abs(x - W / 2) / 40, x, y));
  }
  // Santuario arriba con puerta oscura.
  const sy = H - 4 - tiers * tierH;
  for (let y = sy - 34; y < sy; y++) for (let x = W / 2 - 28; x < W / 2 + 28; x++) px(c.g, x, y, dither(stone, 0.8 - (x - (W / 2 - 28)) / 70, x, y));
  for (let y = sy - 22; y < sy; y++) for (let x = W / 2 - 9; x < W / 2 + 9; x++) px(c.g, x, y, y < sy - 20 ? "#3e3628" : "#0b0806");
  for (let x = W / 2 - 32; x < W / 2 + 32; x++) px(c.g, x, sy - 38, x % 6 < 3 ? "#e8c55a" : "#8f6716", 1, 4);
  // Puerta grande abajo.
  for (let y = H - 34; y < H - 4; y++) for (let x = W / 2 - 14; x < W / 2 + 14; x++) {
    const arch = y > H - 26 || Math.hypot(x + 0.5 - W / 2, y - (H - 26)) < 14;
    if (arch) px(c.g, x, y, dither(["#050403", "#0d0a07", "#16110b"], (H - 4 - y) / 40, x, y));
  }
  // Enredaderas.
  for (let v = 0; v < 9; v++) {
    let x = 10 + hash2(v, 1, 9) * (W - 20);
    const start = H - 10 - hash2(v, 2, 9) * 120;
    for (let y = start; y < start + 30 + hash2(v, 3, 9) * 40 && y < H - 4; y++) {
      x += (hash2(y, v, 4) - 0.5) * 1.6;
      const d = c.g.getImageData(x | 0, y | 0, 1, 1).data;
      if (d[3] > 0) { px(c.g, x, y, "#3a7a30"); if (y % 3 === 0) px(c.g, x + 1, y, "#5aa845"); }
    }
  }
  outline(c, "#14100a");
  return { canvas: c.canvas, ax: W / 2, ay: H - 2 };
}

function cave(): Sprite {
  const c = makeCanvas(124, 90);
  const rockPal = ["#2c2826", "#3b3633", "#4d4743", "#615a54", "#776f67", "#8d847a"];
  blob(c.g, 30, 56, 28, 26, rockPal, 3, 0.25);
  blob(c.g, 94, 56, 28, 26, rockPal, 4, 0.25);
  blob(c.g, 62, 40, 40, 34, rockPal, 5, 0.25);
  blob(c.g, 62, 70, 52, 18, rockPal, 6, 0.2);
  // Boca oscura.
  for (let y = 44; y < 88; y++) for (let x = 40; x < 84; x++) {
    const nx = (x - 62) / 20;
    const ny = (y - 70) / 26;
    if (nx * nx + ny * ny < 1 && y > 44) px(c.g, x, y, dither(["#000000", "#07060a", "#110e14", "#1d1820"], (y - 44) / 70 + Math.abs(nx) * 0.3, x, y));
  }
  // Calavera sobre la entrada.
  blob(c.g, 62, 36, 6, 5, ["#9c9488", "#c8c0b0", "#e8e0d0"], 9);
  px(c.g, 59, 35, "#1a1410", 2, 2); px(c.g, 63, 35, "#1a1410", 2, 2);
  // Musgo.
  for (let i = 0; i < 60; i++) {
    const x = 6 + hash2(i, 7, 1) * 112;
    const y = 8 + hash2(7, i, 1) * 30;
    const d = c.g.getImageData(x | 0, y | 0, 1, 1).data;
    if (d[3] > 0 && d[0] > 70) px(c.g, x, y, "#4d7a34", 2, 1);
  }
  outline(c, "#0a0808");
  return { canvas: c.canvas, ax: 62, ay: 88 };
}

function campfireFrames(): Sprite[] {
  return [0, 1, 2].map((f) => {
    const c = makeCanvas(30, 34);
    // Piedras.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      blob(c.g, 15 + Math.cos(a) * 10, 27 + Math.sin(a) * 4, 3, 2.4, ["#3a3634", "#56504c", "#7a726c"], i, 0.1);
    }
    // Leños.
    for (let x = 7; x < 23; x++) { px(c.g, x, 25 + ((x - 7) * 0.2 | 0), "#5a3720", 1, 3); px(c.g, x, 28 - ((x - 7) * 0.2 | 0), "#6e4529", 1, 3); }
    // Llamas.
    const flame = ["#b8320e", "#e8641a", "#f5a524", "#ffd45a", "#fff2b0"];
    for (let y = 4; y < 26; y++) {
      const t = (26 - y) / 22;
      const half = 7 * (1 - t) * (0.8 + 0.3 * Math.sin(y * 0.9 + f * 2.1));
      for (let x = Math.floor(15 - half); x <= Math.ceil(15 + half); x++) {
        const dx = Math.abs(x - 15) / Math.max(1, half);
        if (hash2(x, y, f + 3) < t * 0.5 + dx * 0.3 - 0.1) continue;
        px(c.g, x, y, dither(flame, (1 - dx) * (1 - t * 0.6) + 0.1, x, y));
      }
    }
    return { canvas: c.canvas, ax: 15, ay: 32 };
  });
}

function torchFrames(): Sprite[] {
  return [0, 1, 2].map((f) => {
    const c = makeCanvas(14, 40);
    for (let y = 14; y < 38; y++) px(c.g, 6, y, y % 6 === 0 ? "#3d2516" : "#674029", 2, 1);
    px(c.g, 4, 13, "#3d2516", 6, 3);
    const flame = ["#c03a10", "#f07a1c", "#ffc040", "#fff0a0"];
    for (let y = 1; y < 13; y++) {
      const t = (13 - y) / 12;
      const half = 3.5 * (1 - t) + 0.5 * Math.sin(y + f * 2);
      for (let x = Math.floor(7 - half); x <= Math.ceil(7 + half); x++) px(c.g, x, y, dither(flame, (1 - Math.abs(x - 7) / 4) * (1 - t * 0.5), x, y));
    }
    return { canvas: c.canvas, ax: 7, ay: 38 };
  });
}

function chestSprite(open: boolean): Sprite {
  const c = makeCanvas(26, 24);
  const wood = ["#4a2a14", "#5e361a", "#764522", "#8e562b"];
  const y0 = open ? 10 : 6;
  for (let y = y0; y < 22; y++) for (let x = 2; x < 24; x++) {
    const band = x === 6 || x === 19 || y === 14;
    px(c.g, x, y, band ? (y === 14 ? "#b88a1f" : "#dcb43a") : dither(wood, 0.8 - (x - 2) / 30 - (y - y0) / 40, x, y));
  }
  if (open) {
    for (let y = 2; y < 10; y++) for (let x = 2; x < 24; x++) px(c.g, x, y, dither(wood, 0.3 + (y - 2) / 20, x, y));
    for (let x = 5; x < 21; x++) px(c.g, x, 10, x % 3 ? "#ffd45a" : "#fff2b0");
  } else {
    px(c.g, 11, 12, "#f2d76a", 4, 4);
    px(c.g, 12, 13, "#3a2508", 2, 2);
  }
  outline(c, "#1a0e06");
  return { canvas: c.canvas, ax: 13, ay: 22 };
}

function well(): Sprite {
  const c = makeCanvas(40, 48);
  const stone = ["#4e4842", "#6a625a", "#867c72", "#a2978a"];
  for (let y = 28; y < 46; y++) for (let x = 4; x < 36; x++) {
    const brick = ((y - 28) % 6 === 0) || ((x + ((y - 28) / 6 | 0) * 4) % 8 === 0);
    px(c.g, x, y, brick ? "#3a342e" : dither(stone, 0.85 - (x - 4) / 36, x, y));
  }
  for (let x = 6; x < 34; x++) px(c.g, x, 26, "#1a2a3a", 1, 3);
  px(c.g, 6, 4, "#52321e", 3, 24); px(c.g, 31, 4, "#52321e", 3, 24);
  for (let y = 0; y < 8; y++) for (let x = 2 + y; x < 38 - y; x++) px(c.g, x, 7 - y, dither(["#6e4f1e", "#a67d31", "#d9b357"], 0.3 + y / 10, x, y));
  px(c.g, 9, 10, "#674029", 22, 2);
  px(c.g, 18, 12, "#8e562b", 5, 6);
  outline(c, "#120e0a");
  return { canvas: c.canvas, ax: 20, ay: 46 };
}

function stall(): Sprite {
  const c = makeCanvas(72, 60);
  px(c.g, 6, 20, "#52321e", 3, 38); px(c.g, 63, 20, "#52321e", 3, 38);
  for (let y = 36; y < 46; y++) for (let x = 4; x < 68; x++) px(c.g, x, y, dither(["#5e361a", "#764522", "#8e562b"], 0.8 - (y - 36) / 14, x, y));
  // Frutas.
  const fruit = ["#e0405a", "#f5a524", "#7fc45a", "#b05ad8"];
  for (let i = 0; i < 16; i++) blob(c.g, 8 + i * 3.6, 33 - (i % 2) * 2, 2.2, 2, ["#3a1a10", fruit[i % 4], "#ffffff"], i, 0);
  // Toldo a rayas.
  for (let y = 4; y < 22; y++) for (let x = 0; x < 72; x++) {
    const stripe = ((x / 8) | 0) % 2;
    const shade = y > 18 ? 0.55 : 1;
    px(c.g, x, y, stripe ? mix("#e8e0cc", "#000000", 1 - shade) : mix("#c8323c", "#000000", 1 - shade));
  }
  for (let x = 0; x < 72; x += 8) for (let k = 0; k < 4; k++) px(c.g, x + k, 22 + (k < 2 ? k : 3 - k), ((x / 8) | 0) % 2 ? "#e8e0cc" : "#c8323c");
  outline(c, "#120e0a");
  return { canvas: c.canvas, ax: 36, ay: 58 };
}

function tent(): Sprite {
  const c = makeCanvas(68, 52);
  for (let y = 4; y < 48; y++) {
    const t = (y - 4) / 44;
    const half = 4 + t * 30;
    for (let x = Math.floor(34 - half); x <= Math.ceil(34 + half); x++) {
      const side = (x - 34) / half;
      const open = Math.abs(side) < 0.28 * t && y > 22;
      px(c.g, x, y, open ? dither(["#140c06", "#21150a"], t, x, y) : dither(["#7a6440", "#988058", "#b49c70", "#ccb688"], 0.9 - (side + 1) * 0.4, x, y));
    }
  }
  px(c.g, 33, 0, "#52321e", 2, 6);
  outline(c, "#18120a");
  return { canvas: c.canvas, ax: 34, ay: 48 };
}

function fence(): Sprite {
  const c = makeCanvas(34, 22);
  for (const x of [2, 30]) for (let y = 2; y < 20; y++) px(c.g, x, y, y < 4 ? "#8e562b" : "#5e361a", 3, 1);
  px(c.g, 0, 7, "#764522", 34, 3); px(c.g, 0, 14, "#764522", 34, 3);
  px(c.g, 0, 7, "#8e562b", 34, 1); px(c.g, 0, 14, "#8e562b", 34, 1);
  outline(c, "#1a0e06");
  return { canvas: c.canvas, ax: 17, ay: 20 };
}

function sign(): Sprite {
  const c = makeCanvas(24, 30);
  px(c.g, 11, 12, "#52321e", 3, 16);
  for (let y = 2; y < 14; y++) for (let x = 1; x < 23; x++) px(c.g, x, y, dither(["#5e361a", "#764522", "#8e562b", "#a46a38"], 0.85 - y / 18, x, y));
  for (let k = 0; k < 3; k++) px(c.g, 5, 5 + k * 3, "#3a2210", 14, 1);
  outline(c, "#1a0e06");
  return { canvas: c.canvas, ax: 12, ay: 28 };
}

function crop(v: number, seed: number): Sprite {
  const c = makeCanvas(22, 30);
  const stalk = ["#3f7a2c", "#56953a", "#72b04a"];
  for (let s = 0; s < 3; s++) {
    const x = 5 + s * 6;
    const hgt = 16 + hash2(s, seed, 2) * 8;
    for (let y = 28 - hgt; y < 28; y++) px(c.g, x, y, stalk[(y + s) % 3]);
    for (let l = 0; l < 3; l++) {
      const ly = 28 - hgt + 4 + l * 5;
      px(c.g, x - 3, ly, stalk[1], 3, 1); px(c.g, x + 1, ly + 2, stalk[2], 3, 1);
    }
    if (v !== 2) px(c.g, x - 1, 28 - hgt + 2, v === 0 ? "#f2c14e" : "#e8641a", 3, 4);
  }
  outline(c, "#102a10");
  return { canvas: c.canvas, ax: 11, ay: 28 };
}

function reed(v: number): Sprite {
  const c = makeCanvas(16, 22);
  for (let s = 0; s < 4; s++) {
    const x = 3 + s * 3;
    const hgt = 12 + ((s * 7 + v * 3) % 6);
    for (let y = 21 - hgt; y < 21; y++) px(c.g, x + (y < 21 - hgt / 2 && s % 2 ? 1 : 0), y, s % 2 ? "#4f8a3a" : "#6aa64a");
    if (s % 2 === 0) px(c.g, x - 1, 21 - hgt - 2, "#6e4a28", 2, 4);
  }
  return { canvas: c.canvas, ax: 8, ay: 21 };
}

function logSprite(): Sprite {
  const c = makeCanvas(34, 16);
  for (let y = 4; y < 14; y++) for (let x = 2; x < 32; x++) px(c.g, x, y, dither(["#3d2516", "#52321e", "#674029", "#7d4f33"], 0.9 - (y - 4) / 10, x, y));
  blob(c.g, 30, 9, 3, 5, ["#8e6a40", "#b08a58", "#ceaa72"], 2, 0);
  for (let x = 6; x < 26; x += 5) px(c.g, x, 5, "#4d7a34", 3, 1);
  outline(c, "#160c06");
  return { canvas: c.canvas, ax: 17, ay: 14 };
}

function bones(v: number): Sprite {
  const c = makeCanvas(22, 14);
  const b = ["#9c9488", "#c8c0b0", "#e8e0d0"];
  px(c.g, 3, 8, b[1], 14, 2); px(c.g, 2, 7, b[2], 2, 4); px(c.g, 16, 7, b[2], 2, 4);
  if (v === 0) { blob(c.g, 16, 5, 4, 3.5, b, 3, 0); px(c.g, 14, 5, "#1a1410", 1, 1); px(c.g, 17, 5, "#1a1410", 1, 1); }
  outline(c, "#2a2420");
  return { canvas: c.canvas, ax: 11, ay: 12 };
}

function mushrooms(v: number): Sprite {
  const c = makeCanvas(18, 14);
  const cap = v ? ["#5a2a6a", "#8a4aa0", "#c080d8"] : ["#7a1a1a", "#c0302a", "#f06050"];
  for (const [x, s] of [[5, 4], [12, 3]] as [number, number][]) {
    px(c.g, x, 12 - s, "#e8e0d0", 2, s + 1);
    blob(c.g, x + 1, 11 - s, s, s * 0.7, cap, x, 0);
    px(c.g, x, 10 - s, "#ffffff", 1, 1);
  }
  outline(c, "#1a0e10");
  return { canvas: c.canvas, ax: 9, ay: 13 };
}

function portal(): Sprite {
  const c = makeCanvas(72, 84);
  const stone = ["#3e3a46", "#55505e", "#6e6878", "#888294"];
  for (let y = 10; y < 82; y++) for (let x = 6; x < 66; x++) {
    const nx = (x - 36) / 30;
    const ny = (y - 46) / 36;
    const d = nx * nx + ny * ny;
    if (d > 1) continue;
    if (d > 0.55) px(c.g, x, y, dither(stone, 0.9 - (x - 6) / 70 + (hash2(x >> 2, y >> 2, 2) - 0.5) * 0.3, x, y));
  }
  // Runas.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    px(c.g, 36 + Math.cos(a) * 26, 46 + Math.sin(a) * 31, "#7ad7ff", 2, 2);
  }
  outline(c, "#14121a");
  return { canvas: c.canvas, ax: 36, ay: 82 };
}

function cactus(v: number, seed: number): Sprite {
  const c = makeCanvas(30, 46);
  const pal = ["#1f4a1c", "#2c6a26", "#3c8a30", "#58a844", "#7cc45a"];
  const col = (x0: number, y0: number, w: number, h: number) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const t = (x - x0) / w;
      const rib = (x - x0) % 3 === 0;
      px(c.g, x, y, rib ? pal[1] : dither(pal, 0.95 - t * 0.8, x, y));
    }
    for (let x = x0 + 1; x < x0 + w - 1; x++) px(c.g, x, y0 - 1, pal[3]);
  };
  col(11, 6, 8, 38);
  if (v !== 2) { col(3, 16 + v * 2, 6, 12); col(3, 26, 9, 4); }
  if (v !== 1) { col(21, 12, 6, 12); col(17, 22, 10, 4); }
  for (let i = 0; i < 10; i++) px(c.g, 11 + hash2(i, seed, 2) * 8, 8 + hash2(seed, i, 3) * 34, "#e8e0b0");
  if (v === 0) { px(c.g, 13, 3, "#ff6aa8", 4, 3); px(c.g, 14, 2, "#ffd0e8", 2, 1); }
  outline(c, "#0c1a0a");
  return { canvas: c.canvas, ax: 15, ay: 44 };
}

/** Frailejón: el arbusto peludo del páramo colombiano. */
function frailejon(v: number, seed: number): Sprite {
  const c = makeCanvas(26, 44);
  const tall = 18 + v * 6;
  // Tronco cubierto de hojas secas.
  for (let y = 44 - tall; y < 42; y++) for (let x = 10; x < 16; x++) px(c.g, x, y, dither(["#4a3a22", "#6a5232", "#86683e", "#9c7c4c"], 0.9 - (x - 10) / 7 + (hash2(x, y, seed) - 0.5) * 0.3, x, y));
  // Roseta de hojas plateadas.
  const cy = 44 - tall;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    for (let r = 0; r < 9; r++) {
      const x = 13 + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.55;
      px(c.g, x, y, r > 6 ? "#d8e0c8" : r > 3 ? "#a8b890" : "#7a8a62");
    }
  }
  if (v === 2) { px(c.g, 12, cy - 6, "#f2d24a", 3, 3); px(c.g, 12, cy - 4, "#6a5232", 1, 3); }
  outline(c, "#1a1a10");
  return { canvas: c.canvas, ax: 13, ay: 42 };
}

function tomb(v: number): Sprite {
  const c = makeCanvas(22, 28);
  const stone = ["#3a3a44", "#52525e", "#6c6c7a", "#868696", "#a0a0b0"];
  if (v === 2) {
    px(c.g, 9, 2, "#6c6c7a", 4, 22); px(c.g, 4, 8, "#6c6c7a", 14, 4);
    px(c.g, 10, 2, "#a0a0b0", 1, 22);
  } else {
    for (let y = 4; y < 26; y++) for (let x = 3; x < 19; x++) {
      const top = y < 10 ? Math.hypot(x + 0.5 - 11, y - 10) < 8 : true;
      if (!top) continue;
      px(c.g, x, y, dither(stone, 0.85 - (x - 3) / 18 + (hash2(x, y, v) - 0.5) * 0.2, x, y));
    }
    px(c.g, 7, 13, "#2a2a32", 8, 1); px(c.g, 7, 16, "#2a2a32", 8, 1);
    if (v === 1) for (let x = 3; x < 19; x += 2) px(c.g, x, 22 + (x % 3), "#4d7a34", 1, 3);
  }
  px(c.g, 1, 25, "#3a2a1a", 20, 2);
  outline(c, "#121218");
  return { canvas: c.canvas, ax: 11, ay: 26 };
}

function boat(v: number): Sprite {
  const c = makeCanvas(56, 40);
  const hull = v ? ["#4a2a16", "#6a3c20", "#8a5030", "#a8663e"] : ["#5a2a2a", "#7a3a34", "#9a4a40", "#b8604e"];
  for (let y = 24; y < 36; y++) {
    const inset = Math.max(0, (y - 24) * 1.2);
    for (let x = 4 + inset; x < 52 - inset; x++) px(c.g, x, y, dither(hull, 0.9 - (y - 24) / 14, x, y));
  }
  px(c.g, 4, 24, "#d8c8a0", 48, 2);
  px(c.g, 27, 4, "#3a2410", 2, 20);
  for (let y = 6; y < 22; y++) { const w = (y - 6) * 1.1; px(c.g, 29, y, y % 4 ? "#f1e8d2" : "#d8ccb0", w, 1); }
  for (let x = 6; x < 50; x += 3) px(c.g, x, 37, "#bfe6ff", 2, 1);
  outline(c, "#160c06");
  return { canvas: c.canvas, ax: 28, ay: 36 };
}

function tower(): Sprite {
  const W = 72;
  const H = 150;
  const c = makeCanvas(W, H);
  const stone = ["#3e3a4a", "#55506a", "#6e688a", "#8882a4", "#a29cbe"];
  for (let y = 40; y < H - 2; y++) {
    const half = 20 + (y > H - 30 ? (y - (H - 30)) * 0.4 : 0);
    for (let x = Math.floor(W / 2 - half); x < W / 2 + half; x++) {
      const row = (y / 8) | 0;
      const joint = y % 8 === 0 || ((x + (row % 2) * 6) % 12 === 0);
      const t = (x - (W / 2 - half)) / (half * 2);
      px(c.g, x, y, joint ? "#2a2636" : dither(stone, 0.9 - t * 0.8, x, y));
    }
  }
  // Ventanas iluminadas.
  for (const wy of [62, 96]) { px(c.g, W / 2 - 4, wy, "#1a1630", 8, 12); px(c.g, W / 2 - 3, wy + 1, "#ffd86a", 6, 10); px(c.g, W / 2, wy + 1, "#1a1630", 1, 10); }
  // Puerta.
  for (let y = H - 22; y < H - 2; y++) for (let x = W / 2 - 7; x < W / 2 + 7; x++) if (y > H - 16 || Math.hypot(x + 0.5 - W / 2, y - (H - 16)) < 7) px(c.g, x, y, "#140e08");
  // Cúpula del observatorio y telescopio.
  for (let y = 10; y < 42; y++) {
    const half = Math.sqrt(Math.max(0, 26 * 26 - (42 - y) * (42 - y) * 0.95));
    for (let x = Math.floor(W / 2 - half); x < W / 2 + half; x++) {
      const t = (x - (W / 2 - half)) / Math.max(1, half * 2);
      px(c.g, x, y, dither(["#1a2a5a", "#24408a", "#3a5ab8", "#5a7ad8", "#8aa4f0"], 0.95 - t * 0.8 + (y < 16 ? 0.2 : 0), x, y));
    }
  }
  for (let i = 0; i < 9; i++) px(c.g, 16 + hash2(i, 2, 7) * 40, 18 + hash2(2, i, 7) * 20, "#fff4b0");
  for (let k = 0; k < 16; k++) px(c.g, W / 2 + 6 + k, 22 - k * 0.6, "#c8a040", 2, 3);
  px(c.g, W / 2 - 24, 40, "#c8a040", 48, 3);
  outline(c, "#100e18");
  return { canvas: c.canvas, ax: W / 2, ay: H - 2 };
}

function palisade(v: number): Sprite {
  const c = makeCanvas(26, 40);
  for (let k = 0; k < 4; k++) {
    const x0 = 1 + k * 6;
    const top = 6 + ((k + v) % 2) * 3;
    for (let y = top; y < 38; y++) for (let x = x0; x < x0 + 5; x++) px(c.g, x, y, dither(["#3a2412", "#5a3a1e", "#7a5028", "#946434"], 0.9 - (x - x0) / 6, x, y));
    px(c.g, x0 + 1, top - 3, "#7a5028", 3, 3); px(c.g, x0 + 2, top - 5, "#946434", 1, 2);
  }
  px(c.g, 0, 18, "#2a1a0c", 26, 3); px(c.g, 0, 30, "#2a1a0c", 26, 3);
  outline(c, "#120a04");
  return { canvas: c.canvas, ax: 13, ay: 38 };
}

function crystal(v: number): Sprite {
  const c = makeCanvas(24, 30);
  const pal = v === 0 ? ["#2a1050", "#5a2ab8", "#9a6cff", "#e0d0ff"] : v === 1 ? ["#0a3040", "#1a7aa8", "#4ac8f0", "#d0f6ff"] : ["#3a0a20", "#a01a50", "#ff4a8a", "#ffd0e0"];
  const spike = (x0: number, h: number, w: number) => {
    for (let y = 0; y < h; y++) {
      const half = Math.max(0.5, w * (y / h));
      for (let x = Math.floor(x0 - half); x <= Math.ceil(x0 + half); x++) px(c.g, x, 28 - h + y, x < x0 ? pal[2] : x > x0 ? pal[1] : pal[3]);
    }
  };
  spike(12, 24, 4); spike(6, 14, 3); spike(18, 16, 3);
  outline(c, pal[0]);
  return { canvas: c.canvas, ax: 12, ay: 28 };
}

function lamp(): Sprite {
  const c = makeCanvas(14, 44);
  px(c.g, 6, 10, "#2a2a32", 2, 32); px(c.g, 4, 40, "#2a2a32", 6, 3);
  px(c.g, 3, 2, "#2a2a32", 8, 2); px(c.g, 3, 10, "#2a2a32", 8, 2);
  px(c.g, 4, 4, "#ffe08a", 6, 6); px(c.g, 5, 5, "#fff6c8", 2, 3);
  outline(c, "#101014");
  return { canvas: c.canvas, ax: 7, ay: 43 };
}

function orcTent(): Sprite {
  const c = makeCanvas(68, 54);
  for (let y = 6; y < 50; y++) {
    const t = (y - 6) / 44;
    const half = 3 + t * 31;
    for (let x = Math.floor(34 - half); x <= Math.ceil(34 + half); x++) {
      const side = (x - 34) / half;
      const open = Math.abs(side) < 0.25 * t && y > 26;
      const stripe = ((x + y) >> 3) % 2;
      px(c.g, x, y, open ? "#140806" : dither(stripe ? ["#4a1a14", "#6a2a1e", "#8a3a28"] : ["#5a3a1a", "#7a5226", "#9a6a34"], 0.9 - (side + 1) * 0.4, x, y));
    }
  }
  // Cráneo y huesos en la punta.
  px(c.g, 32, 0, "#e8e0d0", 5, 5); px(c.g, 33, 2, "#140806", 1, 1); px(c.g, 35, 2, "#140806", 1, 1);
  outline(c, "#140806");
  return { canvas: c.canvas, ax: 34, ay: 50 };
}

export type ArtSet = {
  get: (kind: ObjectKind, v: number, frame?: number, state?: string) => Sprite | null;
  glow: (kind: ObjectKind, v: number) => Sprite | null;
  shadow: (w: number) => HTMLCanvasElement;
};

/** Pinta todos los objetos una vez (con algunas variantes) y los guarda. */
export function buildArt(): ArtSet {
  const cache = new Map<string, Sprite>();
  const glows = new Map<string, Sprite>();
  const shadows = new Map<number, HTMLCanvasElement>();
  const edificioSprite = (name: string | undefined, frame: number): Sprite | null => {
    const e = name ? edificios.get(name) : undefined;
    if (!e) return null;
    const f = frame % e.frames;
    const key = `edificio:${name}:${f}`;
    let sp = cache.get(key);
    if (!sp) {
      const c = makeCanvas(e.w, e.h);
      c.g.imageSmoothingEnabled = false;
      c.g.drawImage(e.img, f * e.w, 0, e.w, e.h, 0, 0, e.w, e.h);
      sp = { canvas: c.canvas, ax: Math.round(e.w / 2), ay: e.h - 4 };
      cache.set(key, sp);
    }
    return sp;
  };
  const decoSprite = (name: string, frame: number): Sprite | null => {
    const img = decoImage(name);
    if (!img) return null;
    const m = decoCatalog[name];
    // Las animaciones van a su propio ritmo (fps de la hoja), no al del mundo (140 ms por cuadro).
    const f = m.frames > 1 ? Math.floor((frame * 140 * m.fps) / 1000) % m.frames : 0;
    const key = `deco:${name}:${f}`;
    let sp = cache.get(key);
    if (!sp) {
      const c = makeCanvas(m.w, m.h);
      c.g.imageSmoothingEnabled = false;
      c.g.drawImage(img, f * m.w, 0, m.w, m.h, 0, 0, m.w, m.h);
      sp = { canvas: c.canvas, ax: Math.round(m.w / 2), ay: m.h - 2 };
      cache.set(key, sp);
    }
    return sp;
  };
  const memo = (key: string, make: () => Sprite) => {
    let s = cache.get(key);
    if (!s) { s = make(); cache.set(key, s); }
    return s;
  };
  const fire = campfireFrames();
  const torch = torchFrames();
  const VARIANTS = 3;

  return {
    get(kind, v, frame = 0, state) {
      const k = (n: number) => `${kind}:${n}`;
      switch (kind) {
        case "arbol": return memo(`arbol:${v}:${frame % VARIANTS}`, () => tree(v, 100 + v * 7 + (frame % VARIANTS) * 31));
        case "palma": return memo(k(v % 2), () => palm(v % 2, 200 + v));
        case "arbusto": return memo(k(v % 3), () => bush(v % 3, 300 + v));
        case "roca": return memo(k(v % 4), () => rock(v % 4, 400 + v));
        case "pilar": return memo(k(v % 3), () => pillar(v % 3, 500 + v));
        case "estatua": return memo(k(v % 2), () => statue(v % 2));
        case "casa": {
          const real = CASA_ARTE[v] ? edificioSprite(CASA_ARTE[v], 0) : null;
          if (real) return real;
          let s = cache.get(k(v));
          if (!s) {
            const made = house(v, 600 + v);
            cache.set(k(v), made.day);
            glows.set(k(v), made.glow);
            s = made.day;
          }
          return s;
        }
        case "templo": return memo(k(0), temple);
        case "cueva": return memo(k(0), cave);
        case "fogata": return fire[frame % 3];
        case "antorcha": return torch[frame % 3];
        case "cofre": return memo(`cofre:${state === "abierto" ? 1 : 0}`, () => chestSprite(state === "abierto"));
        case "pozo": return memo(k(0), well);
        case "puesto": return memo(k(0), stall);
        case "carpa": return memo(k(0), tent);
        case "cerca": return memo(k(0), fence);
        case "letrero": return memo(k(0), sign);
        case "cultivo": return memo(k(v % 3), () => crop(v % 3, 700 + v));
        case "junco": return memo(k(v % 2), () => reed(v % 2));
        case "tronco": return memo(k(0), logSprite);
        case "huesos": return memo(k(v % 2), () => bones(v % 2));
        case "hongos": return memo(k(v % 2), () => mushrooms(v % 2));
        case "portal": return memo(k(0), portal);
        case "cactus": return memo(k(v % 3), () => cactus(v % 3, 900 + v));
        case "frailejon": return memo(k(v % 3), () => frailejon(v % 3, 950 + v));
        case "tumba": return memo(k(v % 3), () => tomb(v % 3));
        case "barco": return (state ? boatAsset(state, v) : null) ?? memo(k(v % 2), () => boat(v % 2));
        case "torre": return memo(k(0), tower);
        case "empalizada": return memo(k(v % 2), () => palisade(v % 2));
        case "cristal": return memo(k(v % 3), () => crystal(v % 3));
        case "farol": return memo(k(0), lamp);
        case "carpa-orco": return memo(k(0), orcTent);
        case "edificio": return edificioSprite(EDIFICIOS[v], frame);
        case "deco": return state ? decoSprite(state, frame) : null;
        default: return null;
      }
    },
    glow(kind, v) {
      if (kind !== "casa") return null;
      this.get(kind, v);
      return glows.get(`casa:${v}`) ?? null;
    },
    shadow(w) {
      const key = Math.max(8, Math.round(w / 4) * 4);
      let s = shadows.get(key);
      if (!s) {
        s = (() => {
          const h = Math.max(4, Math.round(key * 0.32));
          const c = makeCanvas(key, h);
          for (let y = 0; y < h; y++) for (let x = 0; x < key; x++) {
            const nx = (x + 0.5 - key / 2) / (key / 2);
            const ny = (y + 0.5 - h / 2) / (h / 2);
            const d = nx * nx + ny * ny;
            if (d <= 1 && bayer(x, y) < 0.8 - d * 0.55) px(c.g, x, y, "#081408");
          }
          return c.canvas;
        })();
        shadows.set(key, s);
      }
      return s;
    },
  };
}

export const WORLD_PX = { w: MAP_W * TILE, h: MAP_H * TILE, cell: CELL };

/** Dibuja un sprite en (x, y) del mundo, anclado en su base. */
export function drawSprite(g: CanvasRenderingContext2D, s: Sprite, x: number, y: number, alpha = 1, flip = false) {
  if (alpha !== 1) g.globalAlpha = alpha;
  if (flip) {
    g.save();
    g.translate(Math.round(x), 0);
    g.scale(-1, 1);
    g.drawImage(s.canvas, Math.round(-s.ax), Math.round(y - s.ay));
    g.restore();
  } else {
    g.drawImage(s.canvas, Math.round(x - s.ax), Math.round(y - s.ay));
  }
  if (alpha !== 1) g.globalAlpha = 1;
}

export type { Canvas2D };
