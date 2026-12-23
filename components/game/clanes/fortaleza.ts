import { buildArt, drawSprite } from "@/lib/game/world/art";

/**
 * La fortaleza de un clan, dibujada con arte real del juego:
 * - Etapa 1 (Campamento): carpas, fogata, empalizadas cortas y estandartes.
 * - Etapa 2 (Fortín): anillo de empalizada, torres de madera y portón.
 * - Etapa 3 (Castillo de piedra): murallas de piedra (Pipoya), arco de portón,
 *   torres y edificios (StarterVillage) según el nivel de cada estructura.
 * - Etapa 4 (Fortaleza real): muralla más alta, salón del trono y jardines.
 * - Etapa 5 (Ciudadela imperial): doble muralla, molino y todo el complejo.
 * Cada estructura mejorada aparece físicamente (herrería, biblioteca,
 * establos, almacén, vigía, estandartes con el color y el emblema del clan).
 */

export type FortalezaDatos = {
  etapa: number; color: string; estandarte: string; emblema: string; niveles: Record<string, number>;
  /** Suma real de los niveles de las 12 estructuras (0–480): cada mejora llena un poco más el patio. */
  suma?: number;
};
type Building = { image: string; w: number; h: number; frames: number };
type Manifest = { village: { buildings: Record<string, Building> }; tiles: { image: string; size: number } };

export const W = 480;
export const H = 300;
/** Margen superior de la miniatura del mapa: sin él, las torres altas quedan cortadas por el borde. */
export const PAD_FORTALEZA = 64;

const images = new Map<string, Promise<HTMLImageElement>>();
function load(src: string) {
  let p = images.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
    images.set(src, p);
  }
  return p;
}

let manifestP: Promise<Manifest> | null = null;
export function loadFortalezaAssets() {
  manifestP ??= fetch("/game/el-dorado/manifest.json").then((r) => r.json() as Promise<Manifest>);
  return manifestP.then(async (m) => {
    const names = ["chapel", "inn", "house_large_red", "house_large_blue", "shop_smithy_sign", "barn", "house_small_green", "fountain_anim", "windmill_anim", "well", "market_stall_bread", "market_stall_fruit", "market_stall_green", "house_small_red", "house_small_blue", "shop_bakery", "shop_potions", "blacksmith_forge_anim"];
    const imgs = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await load(m.village.buildings[n].image)] as const)));
    const tiles = await load(m.tiles.image);
    return { m, imgs, tiles };
  });
}

type Assets = Awaited<ReturnType<typeof loadFortalezaAssets>>;
let art: ReturnType<typeof buildArt> | null = null;

/** Tiles de piedra de Pipoya (columna, fila en la hoja de 16 px). */
const STONE = [[0, 31], [3, 31], [4, 31]] as const;
const STONE_BASE = [[0, 32], [3, 32], [4, 32]] as const;
const COPING = [[0, 27], [1, 27]] as const;
const ARCH = [[1, 30], [2, 30], [3, 30]] as const;

function tile(g: CanvasRenderingContext2D, a: Assets, c: number, r: number, x: number, y: number) {
  g.drawImage(a.tiles, c * 16, r * 16, 16, 16, x, y, 16, 16);
}

/** Portón en 5 niveles: madera, reforzado, revestimiento metálico, rastrillo de hierro y entrada fortificada de doble puerta. */
function puerta(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, nivel: number) {
  const px = (c: string, a: number, b: number, cw: number, ch: number) => { g.fillStyle = c; g.fillRect(x + a, y + b, cw, ch); };
  const tablas = (c1: string, c2: string, a: number, cw: number) => {
    px(c1, a, 0, cw, h);
    for (let k = 0; k < cw; k += 4) px(c2, a + k, 0, 1, h);
  };
  if (nivel <= 2) {
    tablas("#8a5a2c", "#5e3a1a", 8, w - 16);
    px("#3b2414", 8, 0, w - 16, 1);
    if (nivel === 2) { for (const yy of [3, 11]) px("#2c2630", 8, yy, w - 16, 2); px("#9a94a8", 10, 3, 1, 1); px("#9a94a8", w - 11, 3, 1, 1); px("#9a94a8", 10, 11, 1, 1); px("#9a94a8", w - 11, 11, 1, 1); }
  } else if (nivel === 3) {
    px("#6f6a80", 8, 0, w - 16, h);
    for (let k = 0; k < w - 16; k += 8) { px("#8a859c", 8 + k, 0, 7, h); px("#4a4658", 8 + k + 7, 0, 1, h); }
    for (const yy of [2, 8, 13]) for (let k = 2; k < w - 16; k += 8) px("#c9c4d6", 8 + k, yy, 1, 1);
  } else if (nivel === 4) {
    px("#0c0a10", 8, 0, w - 16, h);
    for (let k = 0; k < w - 16; k += 4) px("#7d778f", 9 + k, 0, 2, h - 2);
    for (const yy of [4, 9]) px("#5a556a", 8, yy, w - 16, 1);
    for (let k = 0; k < w - 16; k += 4) px("#aaa5bb", 9 + k, h - 3, 2, 2);
  } else {
    const mitad = (w - 16) / 2;
    for (const [a0, dir] of [[8, 0], [8 + mitad, 1]] as const) {
      px("#3b3550", a0, 0, mitad, h);
      px("#585272", a0 + 1, 1, mitad - 2, h - 1);
      px("#d8b455", a0, 0, mitad, 1);
      for (const yy of [4, 10]) px("#d8b455", a0 + 1, yy, mitad - 2, 1);
      px("#e8c55a", a0 + (dir ? 1 : mitad - 3), 7, 2, 2);
    }
    px("#d8b455", 8 + mitad - 1, 0, 2, h);
    px("#ffd978", 3, 2, 3, 3); px("#ffd978", w - 6, 2, 3, 3);
  }
}

/** Lienzo de muralla de piedra (ancho en tiles, alto 2–3), con almenas y, si se pide, el arco del portón al centro. */
function stoneWall(g: CanvasRenderingContext2D, a: Assets, x: number, y: number, cols: number, rows: number, gate: number) {
  const mid = Math.floor(cols / 2) - 1;
  for (let i = 0; i < cols; i++) {
    tile(g, a, COPING[i % 2][0], COPING[i % 2][1], x + i * 16, y - 10);
    for (let r = 0; r < rows; r++) {
      const isBase = r === rows - 1;
      const t = isBase ? STONE_BASE[(i + r) % 3] : STONE[(i * 7 + r) % 3];
      tile(g, a, t[0], t[1], x + i * 16, y + r * 16);
    }
    if (gate && i >= mid && i < mid + 3) {
      const t = ARCH[i - mid];
      tile(g, a, t[0], t[1], x + i * 16, y + (rows - 2) * 16);
      // Interior del portón (oscuro): detrás de la hoja se ve el patio.
      g.fillStyle = "#151018";
      g.fillRect(x + i * 16 + 1, y + (rows - 1) * 16, 14, 16);
    }
  }
  if (gate > 0) puerta(g, x + mid * 16 + 1, y + (rows - 1) * 16, 46, 16, gate);
}

function building(g: CanvasRenderingContext2D, a: Assets, name: string, cx: number, base: number, frame = 0, scale = 0.5) {
  const b = a.m.village.buildings[name];
  const img = a.imgs[name];
  if (!b || !img) return;
  const f = b.frames > 1 ? frame % b.frames : 0;
  g.drawImage(img, f * b.w, 0, b.w, b.h, Math.round(cx - (b.w * scale) / 2), Math.round(base - b.h * scale), Math.round(b.w * scale), Math.round(b.h * scale));
}

/** Estandarte en pixel art: asta, tela con el patrón y el color del clan, y la marca del emblema. */
function banner(g: CanvasRenderingContext2D, x: number, y: number, color: string, patron: string, wave: number) {
  g.fillStyle = "#3b2414";
  g.fillRect(x, y - 30, 2, 30);
  g.fillStyle = "#e8c55a";
  g.fillRect(x - 1, y - 32, 4, 2);
  const w = 12;
  const h = 15;
  for (let i = 0; i < w; i++) {
    const dy = Math.round(Math.sin((i + wave) / 2.2) * 1);
    g.fillStyle = color;
    g.fillRect(x + 2 + i, y - 29 + dy, 1, h);
    g.fillStyle = "#ffffff55";
    if (patron === "franjas" && i % 4 < 2) g.fillRect(x + 2 + i, y - 29 + dy + 5, 1, 4);
    if (patron === "cruz" && (i === 5 || i === 6)) g.fillRect(x + 2 + i, y - 29 + dy, 1, h);
    if (patron === "diagonal") g.fillRect(x + 2 + i, y - 29 + dy + Math.floor((i * h) / w), 1, 2);
    if (patron === "partido" && i >= 6) g.fillRect(x + 2 + i, y - 29 + dy, 1, h);
    if (patron === "chevron") g.fillRect(x + 2 + i, y - 29 + dy + 8 - Math.abs(i - 6), 1, 2);
  }
  // Marca del emblema (un punto dorado al centro de la tela).
  g.fillStyle = "#ffd76a";
  g.fillRect(x + 6, y - 24, 3, 3);
  g.fillStyle = "#1a0d12";
  g.fillRect(x + 2, y - 30, w, 1);
}

/** Estructuras que se agregan al patio, una por una, a medida que la fortaleza se mejora. */
const CRECE: { n: string; x: number; y: number; s?: number; carpa?: boolean }[] = [
  { n: "market_stall_fruit", x: -92, y: 238 }, { n: "house_small_red", x: -136, y: 112, s: 0.42 }, { n: "market_stall_green", x: 100, y: 240 },
  { n: "shop_bakery", x: 96, y: 112, s: 0.42 }, { n: "house_small_blue", x: -66, y: 112, s: 0.42 }, { n: "shop_potions", x: 138, y: 112, s: 0.42 },
  { n: "house_small_green", x: 40, y: 120, s: 0.42 }, { n: "market_stall_bread", x: -30, y: 242 }, { n: "house_small_red", x: 150, y: 240, s: 0.42 },
  { n: "blacksmith_forge_anim", x: -170, y: 238, s: 0.45 }, { n: "house_small_blue", x: 178, y: 140, s: 0.4 }, { n: "shop_bakery", x: -176, y: 150, s: 0.4 },
];

export function drawFortaleza(g: CanvasRenderingContext2D, a: Assets, d: FortalezaDatos, t: number, transparentGround = false) {
  art ??= buildArt();
  const n = (k: string) => d.niveles[k] ?? 0;
  const frame = Math.floor(t / 160);
  g.imageSmoothingEnabled = false;
  // Modo integrado: el terreno lo pinta el mundo y la fortaleza solo aporta sus estructuras.
  if (!transparentGround) {
    g.fillStyle = "#5d8f3a";
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < W; x += 9) {
      g.fillStyle = (x * 7 + y * 3) % 5 === 0 ? "#4e7d31" : "#679b41";
      g.fillRect(x, y, 2, 1);
    }
    g.fillStyle = "#b49364";
    g.fillRect(W / 2 - 14, 230, 28, H - 230);
  }

  type Item = { y: number; draw: () => void };
  const items: Item[] = [];
  const put = (y: number, draw: () => void) => items.push({ y, draw });
  const sprite = (kind: Parameters<ReturnType<typeof buildArt>["get"]>[0], v: number, x: number, y: number) => {
    const s = art!.get(kind, v, frame);
    if (s) put(y, () => drawSprite(g, s, x, y));
  };

  const etapa = Math.max(1, Math.min(5, d.etapa));
  // Nivel visual del portón (1–5): cada 8 niveles de estructura cambia físicamente.
  const tierPorton = n("porton") <= 0 ? 0 : Math.min(5, Math.ceil(n("porton") / 8));
  // ---------------- Interior: lo que hay dentro crece con cada estructura.
  sprite("fogata", 0, W / 2, 186);
  if (etapa <= 2) {
    sprite("carpa", 0, W / 2 - 70, 160);
    sprite("carpa", 0, W / 2 + 70, 160);
    if (etapa === 2 || n("cuartel") > 0) sprite("carpa", 0, W / 2, 140);
    if (n("almacen") > 0) put(200, () => building(g, a, "market_stall_bread", W / 2 + 110, 200));
  } else {
    // Salón del trono: capilla (etapa 3) → posada señorial (etapa 4+, salón ≥ 3).
    put(140, () => building(g, a, etapa >= 4 && n("salon") >= 3 ? "inn" : "chapel", W / 2, 140));
    if (n("cuartel") > 0) put(178, () => building(g, a, "house_large_red", W / 2 - 120, 178));
    // Cuartel en 5 niveles visibles: 1 casa de la tropa, 2 segunda ala, 3 tiendas de entrenamiento, 4 fogata de guardia, 5 tercera ala.
    const tierCuartel = n("cuartel") <= 0 ? 0 : Math.min(5, Math.ceil(n("cuartel") / 8));
    if (tierCuartel >= 2) put(196, () => building(g, a, "house_large_red", W / 2 - 160, 196, 0, 0.4));
    if (tierCuartel >= 3) { sprite("carpa", 0, W / 2 - 96, 236); sprite("carpa", 0, W / 2 - 132, 240); }
    if (tierCuartel >= 4) sprite("fogata", 0, W / 2 - 112, 222);
    if (tierCuartel >= 5) put(168, () => building(g, a, "house_large_red", W / 2 - 92, 168, 0, 0.36));
    if (n("herreria") > 0) put(200, () => building(g, a, "shop_smithy_sign", W / 2 + 112, 200));
    if (n("biblioteca") > 0) put(176, () => building(g, a, "house_large_blue", W / 2 + 128, 150));
    if (n("establos") > 0) put(206, () => building(g, a, "barn", W / 2 - 150, 214, 0, 0.42));
    if (n("almacen") > 0) put(214, () => building(g, a, "house_small_green", W / 2 - 64, 214));
  }
  if (n("jardines") > 0) {
    if (etapa >= 3) put(222, () => building(g, a, "fountain_anim", W / 2 + 54, 226, frame));
    for (let i = 0; i < Math.min(5, n("jardines") * 2); i++) sprite("arbusto", i, W / 2 - 40 + i * 18, 232);
  }
  if (etapa === 5) put(120, () => building(g, a, "windmill_anim", 60, 128, frame, 0.42));
  if (etapa >= 3) put(232, () => building(g, a, "well", W / 2 - 40, 226));

  // ---------------- Crecimiento: cada mejora llena un poco más el patio.
  const suma = Math.max(0, d.suma ?? Object.values(d.niveles).reduce((p, q) => p + q, 0));
  const nEdif = Math.min(CRECE.length, Math.floor(suma / 5));
  for (let i = 0; i < nEdif; i++) {
    const c = CRECE[i];
    if (etapa <= 2) {
      // En un campamento o fortín el patio se llena de carpas y puestos, no de casas.
      if (!c.n.startsWith("market")) { if (i % 2 === 0) sprite("carpa", 0, W / 2 + c.x * 0.8, Math.min(c.y, 226)); continue; }
    }
    put(c.y, () => building(g, a, c.n, W / 2 + c.x, c.y, frame, c.s ?? 0.5));
  }
  const nProps = Math.min(40, Math.floor(suma * 0.7));
  for (let i = 0; i < nProps; i++) {
    const x = 98 + ((i * 59) % 284), y = 124 + ((i * 41) % 118);
    if (i % 5 === 4) sprite("farol", 0, x, y); else sprite("arbusto", i, x, y);
  }

  // Braseros de victoria a los lados del portón: uno nuevo cada 40 niveles sumados.
  for (let i = 0; i < Math.min(6, Math.floor(suma / 40)); i++) sprite("fogata", 0, W / 2 + (i % 2 ? 1 : -1) * (46 + Math.floor(i / 2) * 22), 256);

  // ---------------- Defensas.
  if (etapa === 1) {
    for (const x of [W / 2 - 110, W / 2 - 88, W / 2 + 88, W / 2 + 110]) sprite("empalizada", 0, x, 236);
  } else if (etapa === 2) {
    // Anillo de empalizada con hueco para el portón.
    for (let x = 70; x <= W - 70; x += 18) if (Math.abs(x - W / 2) > 18 || n("porton") > 0) sprite("empalizada", x % 2, x, 244);
    for (let y = 120; y <= 236; y += 14) { sprite("empalizada", 0, 66, y); sprite("empalizada", 1, W - 66, y); }
    for (let x = 70; x <= W - 70; x += 18) sprite("empalizada", 1, x, 112);
  } else {
    const rows = n("murallas") >= 4 || etapa >= 4 ? 3 : 2;
    const cols = 22;
    const x0 = W / 2 - (cols * 16) / 2;
    // Muralla trasera, laterales (columnas de piedra) y frente con portón.
    put(96, () => stoneWall(g, a, x0, 70, cols, 2, 0));
    for (let y = 104; y < 236; y += 16) {
      put(y, () => { stoneWall(g, a, x0 - 8, y - 16, 1, 1, 0); stoneWall(g, a, x0 + cols * 16 - 8, y - 16, 1, 1, 0); });
    }
    put(250, () => stoneWall(g, a, x0, 250 - rows * 16, cols, rows, tierPorton));
    if (etapa === 5) {
      // Ciudadela: segunda muralla exterior (más baja) delante.
      put(290, () => { stoneWall(g, a, 16, 266, 12, 2, 0); stoneWall(g, a, W - 16 - 12 * 16, 266, 12, 2, 0); });
    }
  }
  // Torres: 2 en el frente desde el nivel 1, 4 desde el 3; la torre de vigía atrás.
  const towers = etapa === 1 ? 0 : n("torres") >= 3 || etapa >= 4 ? 4 : n("torres") >= 1 || etapa >= 2 ? 2 : 0;
  const tx = etapa >= 3 ? 188 : 160;
  if (towers >= 2) { sprite("torre", 0, W / 2 - tx, 252); sprite("torre", 0, W / 2 + tx, 252); }
  if (towers >= 4) { sprite("torre", 0, W / 2 - tx, 126); sprite("torre", 0, W / 2 + tx, 126); }
  if (n("vigia") > 0) sprite("torre", 0, W / 2 + 72, 116);
  // Faroles a los lados del camino.
  if (etapa >= 2) { sprite("farol", 0, W / 2 - 26, 262); sprite("farol", 0, W / 2 + 26, 262); }

  // Estandartes: uno por nivel (y dos de base).
  const flags = 2 + Math.min(n("estandartes"), 5) + Math.min(6, Math.floor(suma / 30));
  for (let i = 0; i < flags; i++) {
    const side = i % 2 ? 1 : -1;
    const k = Math.floor(i / 2);
    const x = W / 2 + side * (40 + k * 34);
    const y = etapa >= 3 ? 74 : 132;
    put(y, () => banner(g, x, y, d.color, d.estandarte, t / 120 + i));
  }

  items.sort((p, q) => p.y - q.y);
  for (const it of items) it.draw();
}

export const ETAPAS = ["Campamento", "Fortín", "Castillo de piedra", "Fortaleza real", "Ciudadela imperial"];
