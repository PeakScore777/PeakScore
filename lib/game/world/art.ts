/**
 * Arte del mundo abierto, pintado con código: el suelo completo (con bordes
 * orgánicos entre terrenos, tramado y orilla con espuma) y cada objeto
 * (árboles, palmas, casas con techo de paja, templo escalonado, cueva...).
 * Nada de esto es una imagen descargada: sale de estas funciones.
 */
import { CELL, MAP_H, MAP_W, T, TILE, type ObjectKind, type WorldMap } from "./map";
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
};

const RGB = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v.map(hex)])) as Record<keyof typeof P, [number, number, number][]>;

// --------------------------------------------------------------- Suelo

/**
 * Pinta todo el suelo del mapa en un lienzo. Los bordes entre terrenos se
 * deforman con ruido para que no se vean cuadrados, y la orilla del agua
 * lleva arena húmeda y espuma.
 */
export function bakeGround(map: WorldMap): { canvas: HTMLCanvasElement; foam: Float32Array } {
  const W = map.w * TILE;
  const H = map.h * TILE;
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
      const wx = x * S;
      const wy = y * S;
      nTex[y * nw + x] = fbm(wx / 46, wy / 46, seed + 50, 3);
      nJx[y * nw + x] = (fbm(wx / 34, wy / 34, seed + 60, 3) - 0.5) * 44;
      nJy[y * nw + x] = (fbm(wx / 34, wy / 34, seed + 70, 3) - 0.5) * 44;
    }
  }
  const sample = (f: Float32Array, x: number, y: number) => f[Math.min(nh - 1, (y / S) | 0) * nw + Math.min(nw - 1, (x / S) | 0)];

  // Tipo de terreno de cada píxel (con borde orgánico).
  const type = new Uint8Array(W * H);
  const crisp = (t: number) => t === T.STONE || t === T.FIELD || t === T.BRIDGE_H || t === T.BRIDGE_V;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const tx = (x / TILE) | 0;
      const ty = (y / TILE) | 0;
      const own = map.ground[ty * map.w + tx];
      let t = own;
      if (!crisp(own)) {
        const jx = Math.min(W - 1, Math.max(0, x + sample(nJx, x, y)));
        const jy = Math.min(H - 1, Math.max(0, y + sample(nJy, x, y)));
        const other = map.ground[((jy / TILE) | 0) * map.w + ((jx / TILE) | 0)];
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

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = type[y * W + x];
      const i = (y * W + x) * 4;
      const n = sample(nTex, x, y);
      const h = hash2(x, y, seed);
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
          if (t === T.SWAMP && fbm(x / 26, y / 26, seed + 90, 2) > 0.58) {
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
          for (let d = 1; d <= 6 && !wet; d++) {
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
          let shore = 99;
          for (let d = 1; d <= 10; d++) {
            if (!isWater(x + d, y) || !isWater(x - d, y) || !isWater(x, y + d) || !isWater(x, y - d)) { shore = d; break; }
          }
          if (shore <= 2 && (hash2(x >> 1, y, seed + 40) < 0.7 || shore === 1)) { put(i, [214, 240, 250]); break; }
          const pal = t === T.DEEP ? RGB.deep : RGB.water;
          let v = 0.35 + n * 0.4 + Math.max(0, (8 - shore) / 8) * 0.35;
          // Ondas horizontales suaves.
          v += Math.sin(x / 9 + noise2(x / 40, y / 40, seed) * 6) * 0.06;
          put(i, dither(pal, v, x, y));
          break;
        }
        case T.STONE: {
          // Losas de 16 px con filas alternadas, junta oscura y musgo.
          const row = (y / 16) | 0;
          const ox = row % 2 ? 8 : 0;
          const lx = (x + ox) % 16;
          const ly = y % 16;
          const slab = hash2(((x + ox) / 16) | 0, row, seed + 50);
          if (lx === 0 || ly === 0) { put(i, [74, 64, 52]); break; }
          let v = 0.3 + slab * 0.45 + (h - 0.5) * 0.15;
          if (lx === 1 || ly === 1) v += 0.18;
          if (lx === 15 || ly === 15) v -= 0.15;
          // Grietas.
          if (slab > 0.8 && Math.abs(lx - ly - (slab * 6 | 0)) < 1 && lx > 3 && lx < 13) v = 0.05;
          const moss = fbm(x / 20, y / 20, seed + 55, 2);
          if (moss > 0.6 && (lx < 3 || ly < 3) && h < 0.7) { put(i, dither(RGB.grass, 0.4 + h * 0.4, x, y)); break; }
          put(i, dither(RGB.stone, v, x, y));
          break;
        }
        case T.FIELD: {
          const furrow = y % 8;
          const v = furrow < 2 ? 0.1 : furrow < 4 ? 0.85 : 0.5 + (h - 0.5) * 0.3;
          put(i, dither(RGB.field, v, x, y));
          break;
        }
        case T.BRIDGE_H:
        case T.BRIDGE_V: {
          // Agua por debajo, tablas encima.
          const along = t === T.BRIDGE_H ? x : y;
          const across = t === T.BRIDGE_H ? y : x;
          const tile = t === T.BRIDGE_H ? (y / TILE) | 0 : (x / TILE) | 0;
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
        const fx = tx * TILE + 4 + ((hash2(tx, ty, seed + 71 + k) * (TILE - 8)) | 0);
        const fy = ty * TILE + 4 + ((hash2(ty, tx, seed + 72 + k) * (TILE - 8)) | 0);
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
    [T.BRIDGE_H]: "#835433", [T.BRIDGE_V]: "#835433",
  };
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) px(c.g, x, y, colors[map.ground[y * map.w + x]] ?? "#000");
  for (const o of map.objects) {
    if (o.kind === "arbol" || o.kind === "palma") px(c.g, o.x / TILE, o.y / TILE - 1, o.v === 3 ? "#2d2a3e" : "#1c3d1f");
    if (o.kind === "casa" || o.kind === "templo" || o.kind === "cueva") px(c.g, o.x / TILE - 1, o.y / TILE - 2, "#e8c55a", 3, 2);
  }
  return c.canvas;
}

// --------------------------------------------------------------- Objetos

export type Sprite = { canvas: HTMLCanvasElement; ax: number; ay: number };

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
  const pal = ["#3c3a3c", "#545055", "#6c686c", "#878287", "#a39ea2"];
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
        case "roca": return memo(k(v % 3), () => rock(v % 3, 400 + v));
        case "pilar": return memo(k(v % 3), () => pillar(v % 3, 500 + v));
        case "estatua": return memo(k(v % 2), () => statue(v % 2));
        case "casa": {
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
