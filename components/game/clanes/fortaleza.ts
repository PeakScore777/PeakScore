import { buildArt, drawSprite } from "@/lib/game/world/art";

/**
 * La fortaleza de un clan, dibujada con arte real del juego:
 * - Etapa 1 (Aldea): una sola casa inicial; las defensas se construyen después.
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

const MEDIEVAL_CC0: Record<string, string> = {
  cottageA: "buildings/village-cottage-a.png",
  cottageB: "buildings/village-cottage-b.png",
  tavern: "buildings/village-tavern.png",
  blacksmith: "buildings/village-blacksmith.png",
  shop: "buildings/village-shop.png",
  church: "buildings/village-church.png",
  stable: "buildings/village-stable.png",
  well: "buildings/village-well-32.png",
  windmill: "buildings/village-windmill.png",
  stall: "buildings/village-market-stall.png",
  stoneWall: "environment/village-stone-wall.png",
  fence: "environment/village-fence-section.png",
  bridge: "environment/village-bridge.png",
  flowerBed: "environment/village-flower-bed.png",
  bush: "environment/village-bush.png",
  lamp: "environment/village-lamppost-32.png",
  campfire: "environment/village-campfire.png",
  barrel: "items/village-barrel.png",
  crate: "items/village-crate-32.png",
  flag: "items/village-flag.png",
  cart: "items/village-cart.png",
};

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
    const [imgs, tiles, medieval] = await Promise.all([
      Promise.all(names.map(async (n) => [n, await load(m.village.buildings[n].image)] as const)).then(Object.fromEntries),
      load(m.tiles.image),
      Promise.all(Object.entries(MEDIEVAL_CC0).map(async ([key, relative]) => [
        key,
        await load(`/game/el-dorado/clanes/medieval/assets/${relative}`),
      ] as const)).then(Object.fromEntries),
    ]);
    return { m, imgs, tiles, medieval };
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

/** Dibuja un PNG CC0 individual por su ancla inferior central, sin interpolación. */
function medieval(g: CanvasRenderingContext2D, a: Assets, key: keyof typeof MEDIEVAL_CC0, cx: number, base: number, scale = 1) {
  const img = a.medieval[key];
  if (!img) return;
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  g.drawImage(img, Math.round(cx - w / 2), Math.round(base - h), w, h);
}

/** Tramos de valla y muro modular del pack CC0; las piezas se reutilizan, no se generan sprites por frame. */
function medievalWallRun(g: CanvasRenderingContext2D, a: Assets, x: number, y: number, length: number, kind: "fence" | "stoneWall", scale = 1, vertical = false) {
  const img = a.medieval[kind];
  if (!img) return;
  const sw = Math.max(1, Math.round(img.naturalWidth * scale));
  const sh = Math.max(1, Math.round(img.naturalHeight * scale));
  for (let i = 0; i < length; i++) {
    const px = x + (vertical ? 0 : i * sw);
    const py = y + (vertical ? i * sw : 0);
    if (!vertical) g.drawImage(img, px, py, sw, sh);
    else {
      g.save();
      g.translate(px + sh, py);
      g.rotate(Math.PI / 2);
      g.drawImage(img, 0, 0, sw, sh);
      g.restore();
    }
  }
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

/** La única construcción de inicio: cada aldea nace con una casa pequeña. */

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
  // ---------------- Aldea y distritos: el primer estado tiene exactamente una casa.
  // Cada estructura reemplaza/transforma su edificio al subir de tramo; nunca clona casas para simular nivel.
  medieval(g, a, "cottageB", W / 2, 232, 0.92);

  const tramo = (nivel: number) => Math.max(0, Math.min(4, Math.floor(Math.max(0, nivel - 1) / 8)));
  const nivelSalon = n("salon");
  if (nivelSalon > 0) {
    const key = nivelSalon < 9 ? "cottageA" : nivelSalon < 25 ? "tavern" : "church";
    const scale = nivelSalon < 9 ? 0.86 : nivelSalon < 25 ? 0.88 : 0.94;
    put(166, () => medieval(g, a, key, W / 2, 168, scale));
  }

  const nivelCuartel = n("cuartel");
  if (nivelCuartel > 0) {
    const scale = 0.82 + tramo(nivelCuartel) * 0.055;
    put(218, () => medieval(g, a, nivelCuartel >= 25 ? "tavern" : "cottageA", W / 2 - 126, 220, scale));
    if (nivelCuartel >= 17) put(222, () => medieval(g, a, "campfire", W / 2 - 126, 228, 0.85));
    if (nivelCuartel >= 33) put(226, () => medieval(g, a, "flag", W / 2 - 166, 180, 0.9));
  }

  const nivelHerreria = n("herreria");
  if (nivelHerreria > 0) {
    put(214, () => medieval(g, a, "blacksmith", W / 2 + 124, 220, 0.9 + tramo(nivelHerreria) * 0.04));
    if (nivelHerreria >= 9) put(222, () => medieval(g, a, "barrel", W / 2 + 151, 222, 1));
    if (nivelHerreria >= 25) put(224, () => medieval(g, a, "campfire", W / 2 + 96, 226, 0.9));
  }

  const nivelBiblioteca = n("biblioteca");
  if (nivelBiblioteca > 0) {
    const key = nivelBiblioteca >= 25 ? "church" : nivelBiblioteca >= 9 ? "tavern" : "shop";
    put(164, () => medieval(g, a, key, W / 2 + 125, 170, 0.88 + tramo(nivelBiblioteca) * 0.035));
    if (nivelBiblioteca >= 17) put(174, () => medieval(g, a, "lamp", W / 2 + 165, 175, 0.9));
  }

  const nivelEstablos = n("establos");
  if (nivelEstablos > 0) {
    put(232, () => medieval(g, a, "stable", W / 2 - 142, 238, 0.9 + tramo(nivelEstablos) * 0.035));
    if (nivelEstablos >= 17) put(238, () => medieval(g, a, "cart", W / 2 - 90, 239, 0.9));
    if (nivelEstablos >= 33) put(238, () => medieval(g, a, "haystack", W / 2 - 188, 239, 0.9));
  }

  const nivelAlmacen = n("almacen");
  if (nivelAlmacen > 0) {
    put(232, () => medieval(g, a, nivelAlmacen >= 25 ? "tavern" : "shop", W / 2 + 134, 238, 0.78 + tramo(nivelAlmacen) * 0.04));
    if (nivelAlmacen >= 9) put(238, () => medieval(g, a, "crate", W / 2 + 174, 239, 1));
    if (nivelAlmacen >= 17) put(238, () => medieval(g, a, "barrel", W / 2 + 96, 239, 1));
  }

  const nivelJardines = n("jardines");
  if (nivelJardines > 0) {
    put(239, () => medieval(g, a, "well", W / 2 + 8, 240, 0.9 + tramo(nivelJardines) * 0.04));
    const flores = Math.min(6, 1 + Math.floor(nivelJardines / 7));
    for (let i = 0; i < flores; i++) {
      const x = W / 2 - 62 + i * 24;
      put(240, () => medieval(g, a, "flowerBed", x, 242, 0.9));
    }
    if (nivelJardines >= 17) put(242, () => medieval(g, a, "bush", W / 2 - 93, 242, 1));
    if (nivelJardines >= 33) put(242, () => medieval(g, a, "lamp", W / 2 + 100, 242, 0.95));
  }

  // El crecimiento visual depende de la estructura concreta, no de llenar el patio
  // con puestos, casas y arbustos repetidos automáticamente.
  if (n("estandartes") > 0 && etapa >= 2) {
    const braseros = Math.min(4, Math.floor(n("estandartes") / 10));
    for (let i = 0; i < braseros; i++) sprite("fogata", 0, W / 2 + (i % 2 ? 1 : -1) * (46 + Math.floor(i / 2) * 22), 256);
  }

  // ---------------- Defensas: la progresión depende de cada estructura, no de la etapa global del clan.
  const nivelMurallas = n("murallas");
  const nivelTorres = n("torres");
  const nivelPorton = n("porton");
  const tierPorton = nivelPorton <= 0 ? 0 : Math.min(5, Math.ceil(nivelPorton / 8));

  if (nivelMurallas > 0 && nivelMurallas <= 8) {
    // Primeros niveles: un único anillo de valla de madera modular.
    const x0 = 64, top = 82, bottom = 242;
    put(top + 20, () => medievalWallRun(g, a, x0, top, 11, "fence", 1));
    put(bottom + 20, () => {
      medievalWallRun(g, a, x0, bottom, 5, "fence", 1);
      medievalWallRun(g, a, W / 2 + 24, bottom, 5, "fence", 1);
      if (tierPorton > 0) puerta(g, W / 2 - 23, bottom + 1, 46, 16, tierPorton);
    });
    put(168, () => medievalWallRun(g, a, x0, top + 20, 5, "fence", 1, true));
    put(168, () => medievalWallRun(g, a, W - x0 - 20, top + 20, 5, "fence", 1, true));
  } else if (nivelMurallas > 8) {
    // Del nivel 9 al 40 se transforma el mismo perímetro: aumenta la altura del muro,
    // la piedra y los remates. No se crea una segunda muralla ni se duplica el trazado.
    const rows = nivelMurallas >= 33 ? 4 : nivelMurallas >= 21 ? 3 : 2;
    const cols = 22;
    const x0 = W / 2 - (cols * 16) / 2;
    put(96, () => stoneWall(g, a, x0, 70, cols, rows, 0));
    for (let y = 104; y < 236; y += 16) {
      put(y, () => {
        stoneWall(g, a, x0 - 8, y - 16, 1, 1, 0);
        stoneWall(g, a, x0 + cols * 16 - 8, y - 16, 1, 1, 0);
      });
    }
    put(250, () => stoneWall(g, a, x0, 250 - rows * 16, cols, rows, nivelPorton > 0 ? tierPorton : 0));
    // La piedra modular CC0 se integra como acabado de la base del muro, manteniendo
    // los remates y el arco del sistema original de El Dorado.
    put(250, () => medievalWallRun(g, a, x0, 250 - 16, Math.ceil(cols / 2), "stoneWall", 1));
    if (nivelPorton >= 33) put(272, () => medieval(g, a, "bridge", W / 2, 274, 1.2));
  }

  // Máximo cuatro torres en las esquinas. Subir nivel mejora acabado/iluminación,
  // no añade torres ilimitadas en una misma muralla.
  const towers = nivelTorres >= 11 ? 4 : nivelTorres > 0 ? 2 : 0;
  const tx = nivelMurallas > 8 ? 188 : 160;
  if (towers >= 2) {
    sprite("torre", 0, W / 2 - tx, 252);
    sprite("torre", 0, W / 2 + tx, 252);
  }
  if (towers >= 4) {
    sprite("torre", 0, W / 2 - tx, 126);
    sprite("torre", 0, W / 2 + tx, 126);
  }
  if (nivelTorres >= 21) {
    put(258, () => medieval(g, a, "lamp", W / 2 - tx, 258, 0.85));
    put(258, () => medieval(g, a, "lamp", W / 2 + tx, 258, 0.85));
  }
  if (n("vigia") > 0) {
    sprite("torre", 0, W / 2 + 72, 116);
    if (n("vigia") >= 17) put(118, () => medieval(g, a, "flag", W / 2 + 72, 96, 0.85));
  }
  if (nivelMurallas > 0 && n("estandartes") > 0) {
    put(262, () => medieval(g, a, "lamp", W / 2 - 28, 264, 0.9));
    put(262, () => medieval(g, a, "lamp", W / 2 + 28, 264, 0.9));
  }

  // No hay estandartes gratuitos: aparecen cuando el clan mejora esa estructura.
  const flags = etapa === 1 ? 0 : Math.min(8, n("estandartes"));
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

export const ETAPAS = ["Aldea", "Fortín", "Castillo de piedra", "Fortaleza real", "Ciudadela imperial"];
