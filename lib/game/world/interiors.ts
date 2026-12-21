/**
 * Interiores pintados con código para la vista de escena (la de lado):
 * casas de la aldea, la tienda, la choza de Iraca, la cueva y el templo.
 * Se pintan a 480×270 en pixel art y la escena los escala.
 */
import { blob, dither, fbm, hash2, makeCanvas, mix, px } from "./pixel";
import { decoReady } from "./art";

export type InteriorId = "casa" | "tienda" | "choza" | "cueva" | "cueva-fondo" | "templo" | "templo-fondo";

const W = 480;
const H = 270;
const FLOOR = 216;

function wallPlanks(g: CanvasRenderingContext2D, pal: string[], seed: number) {
  for (let y = 0; y < FLOOR; y++) {
    for (let x = 0; x < W; x++) {
      const plank = (x / 22) | 0;
      const edge = x % 22 === 0;
      const v = 0.45 + (hash2(plank, (y / 60) | 0, seed) - 0.5) * 0.35 + (fbm(x / 30, y / 8, seed, 2) - 0.5) * 0.3 - y / 900;
      px(g, x, y, edge ? pal[0] : dither(pal, v, x, y));
    }
  }
  // Viga y techo de paja arriba.
  for (let y = 0; y < 34; y++) for (let x = 0; x < W; x++) px(g, x, y, dither(["#3a2a12", "#5a4120", "#7a5a2c", "#9a7838"], 0.2 + (hash2(x, (y / 4) | 0, 7) - 0.5) * 0.5 + y / 70, x, y));
  for (let x = 0; x < W; x++) px(g, x, 34, "#2a1a0c", 1, 6);
}

function floorBoards(g: CanvasRenderingContext2D, pal: string[]) {
  for (let y = FLOOR; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const row = ((y - FLOOR) / 9) | 0;
      const off = row % 2 ? 30 : 0;
      const joint = (y - FLOOR) % 9 === 0 || (x + off) % 60 === 0;
      px(g, x, y, joint ? pal[0] : dither(pal, 0.5 + (hash2(((x + off) / 60) | 0, row, 3) - 0.5) * 0.4 + (y - FLOOR) / 160, x, y));
    }
  }
}

function windowView(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const t = (y - y0) / h;
    let c = mix("#7ec8ff", "#d8f0ff", t);
    if (y > y0 + h * 0.62) c = dither(["#2f6a2c", "#3b7f32", "#4b963a"], fbm(x / 6, y / 6, 4) + 0.2, x, y);
    px(g, x, y, c);
  }
  // Marco y cruz.
  for (let x = x0 - 3; x < x0 + w + 3; x++) { px(g, x, y0 - 3, "#3d2516", 1, 3); px(g, x, y0 + h, "#3d2516", 1, 4); }
  for (let y = y0 - 3; y < y0 + h + 3; y++) { px(g, x0 - 3, y, "#3d2516", 3, 1); px(g, x0 + w, y, "#3d2516", 3, 1); px(g, x0 + w / 2 - 1, y, "#3d2516", 3, 1); }
  for (let x = x0; x < x0 + w; x++) px(g, x, y0 + h / 2 - 1, "#3d2516", 1, 3);
}

function shelf(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, seed: number) {
  for (let x = x0; x < x0 + w; x++) px(g, x, y0, "#5e361a", 1, 4);
  const pots = ["#b0503a", "#c8803a", "#5a7ab8", "#6aa64a", "#d8c8a0"];
  let x = x0 + 4;
  while (x < x0 + w - 10) {
    const pw = 7 + Math.floor(hash2(x, seed, 1) * 6);
    const ph = 8 + Math.floor(hash2(seed, x, 2) * 10);
    blob(g, x + pw / 2, y0 - ph / 2, pw / 2, ph / 2, ["#2a1a10", pots[Math.floor(hash2(x, 3, seed) * pots.length)], "#ffffff"], x, 0.05);
    x += pw + 3;
  }
}

function lampGlow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color.replace("ALPHA", String(alpha)));
  grad.addColorStop(1, color.replace("ALPHA", "0"));
  g.globalCompositeOperation = "lighter";
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.globalCompositeOperation = "source-over";
}

function house(variant: "casa" | "tienda" | "choza") {
  const c = makeCanvas(W, H);
  const g = c.g;
  const wall = variant === "choza" ? ["#2c2238", "#3e3150", "#524268", "#685a80"] : ["#3d2516", "#52321e", "#674029", "#7d4f33", "#8e5d3b"];
  wallPlanks(g, wall, variant.length);
  windowView(g, 60, 70, 54, 46);
  windowView(g, W - 114, 70, 54, 46);
  floorBoards(g, ["#2e1c0e", "#4a2e18", "#5e3c20", "#714a28"]);
  // Alfombra tejida.
  for (let y = FLOOR + 22; y < FLOOR + 44; y++) for (let x = 150; x < 330; x++) {
    const band = ((y - FLOOR) / 4) | 0;
    const zig = ((x + band * 3) % 12) < 6;
    px(g, x, y, band % 3 === 0 ? "#c8323c" : zig ? "#f2c14e" : "#2a6a8a");
  }
  if (variant === "tienda") {
    // Mostrador y estantes llenos de frascos.
    shelf(g, 150, 90, 180, 3);
    shelf(g, 150, 130, 180, 5);
    for (let y = 170; y < FLOOR; y++) for (let x = 130; x < 350; x++) px(g, x, y, dither(["#4a2a14", "#5e361a", "#764522", "#8e562b"], 0.8 - (y - 170) / 60, x, y));
    for (let x = 130; x < 350; x++) px(g, x, 170, "#a46a38", 1, 3);
    for (let i = 0; i < 6; i++) blob(g, 160 + i * 34, 164, 6, 8, ["#3a1020", i % 2 ? "#e0405a" : "#7ad7ff", "#ffffff"], i, 0);
  } else if (variant === "choza") {
    // Calderos, hierbas colgando, cristales.
    for (let i = 0; i < 9; i++) {
      const x = 140 + i * 24;
      for (let y = 40; y < 60 + (i % 3) * 8; y++) px(g, x, y, "#3d6a2a");
      blob(g, x, 64 + (i % 3) * 8, 5, 4, ["#2a4a1a", "#4a8a3a", "#7ac05a"], i, 0.2);
    }
    blob(g, 240, 200, 26, 16, ["#141414", "#2a2a2a", "#444444"], 4, 0.05);
    for (let k = 0; k < 20; k++) px(g, 222 + hash2(k, 1, 1) * 36, 186 + hash2(1, k, 1) * 6, "#7affd8", 2, 2);
    lampGlow(g, 240, 186, 70, "rgba(90,255,200,ALPHA)", 0.35);
    for (let i = 0; i < 4; i++) blob(g, 400 + i * 12, 196, 4, 10, ["#2a1a40", "#7a4ad8", "#c8a0ff"], i, 0.1);
  } else {
    // Hamaca, mesa, estante.
    for (let x = 300; x < 440; x++) {
      const sag = Math.sin(((x - 300) / 140) * Math.PI) * 22;
      for (let k = 0; k < 6; k++) px(g, x, 120 + sag + k, k % 2 ? "#c8323c" : "#f2c14e");
    }
    px(g, 296, 100, "#52321e", 4, 116); px(g, 440, 100, "#52321e", 4, 116);
    for (let y = 176; y < FLOOR; y++) for (let x = 60; x < 170; x++) if (y < 182 || x < 66 || x > 164) px(g, x, y, dither(["#4a2a14", "#5e361a", "#764522"], 0.7, x, y));
    shelf(g, 200, 100, 90, 9);
    blob(g, 110, 168, 10, 8, ["#3a1a10", "#c8803a", "#ffe0a0"], 2, 0);
  }
  // Lámpara colgante y su luz.
  px(g, W / 2, 40, "#2a1a0c", 1, 30);
  blob(g, W / 2, 76, 7, 7, ["#8a5a10", "#f2c14e", "#fff2b0"], 1, 0);
  lampGlow(g, W / 2, 80, 170, "rgba(255,190,90,ALPHA)", 0.32);
  return c.canvas;
}

function cave(deep: boolean) {
  const c = makeCanvas(W, H);
  const g = c.g;
  const rock = ["#0e0c10", "#18151a", "#231f26", "#2f2a32", "#3c363f", "#4a4350"];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const strata = Math.sin(y / 9 + fbm(x / 40, y / 40, 3) * 6) * 0.12;
    const v = fbm(x / 26, y / 18, deep ? 9 : 5, 3) * 0.75 + strata + (y > FLOOR ? 0.15 : 0) - Math.abs(x - W / 2) / 1400;
    px(g, x, y, dither(rock, v, x, y));
  }
  // Estalactitas.
  for (let i = 0; i < 26; i++) {
    const x = hash2(i, 3, 1) * W;
    const len = 12 + hash2(3, i, 2) * 40;
    for (let y = 0; y < len; y++) {
      const wdt = Math.max(1, (1 - y / len) * 6);
      for (let k = -wdt; k <= wdt; k++) px(g, x + k, y, dither(rock, 0.55 - k / 20, x + k, y));
    }
  }
  // Cristales que brillan.
  const crystal = deep ? ["#3a1040", "#8a2ad8", "#e0a0ff"] : ["#0a3040", "#2aa8d8", "#a8f0ff"];
  for (let i = 0; i < 9; i++) {
    const x = 20 + hash2(i, 5, 4) * (W - 40);
    const y = FLOOR - 4 - hash2(5, i, 4) * 6;
    for (let k = 0; k < 3; k++) {
      const h = 8 + hash2(i, k, 6) * 16;
      for (let yy = 0; yy < h; yy++) px(g, x + k * 4, y - yy, crystal[yy < 2 ? 0 : yy < h - 3 ? 1 : 2], 3 - (yy > h - 4 ? 1 : 0), 1);
    }
    lampGlow(g, x + 4, y - 8, 40, deep ? "rgba(180,90,255,ALPHA)" : "rgba(80,200,255,ALPHA)", 0.25);
  }
  // Huesos y calaveras.
  for (let i = 0; i < 7; i++) {
    const x = 30 + hash2(i, 9, 2) * (W - 60);
    const y = FLOOR + 6 + hash2(9, i, 2) * 40;
    px(g, x, y, "#c8c0b0", 12, 2);
    if (i % 2) { blob(g, x + 14, y - 2, 4, 3.5, ["#6a6458", "#c8c0b0", "#ece6d8"], i, 0); px(g, x + 12, y - 3, "#100c0a", 1, 1); px(g, x + 15, y - 3, "#100c0a", 1, 1); }
  }
  // Antorchas.
  for (const x of [70, W - 70]) {
    px(g, x - 1, 120, "#52321e", 3, 26);
    blob(g, x, 114, 4, 7, ["#c03a10", "#f5a524", "#fff2b0"], x, 0.2);
    lampGlow(g, x, 112, 110, "rgba(255,140,60,ALPHA)", 0.38);
  }
  return c.canvas;
}

function temple(deep: boolean) {
  const c = makeCanvas(W, H);
  const g = c.g;
  const stone = ["#2a2218", "#3a3022", "#4e422e", "#64563c", "#7c6c4c", "#948260"];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const row = (y / 14) | 0;
    const off = row % 2 ? 16 : 0;
    const joint = y % 14 === 0 || (x + off) % 32 === 0;
    const v = 0.4 + (hash2(((x + off) / 32) | 0, row, 2) - 0.5) * 0.3 - Math.abs(x - W / 2) / 900 + (y > FLOOR ? 0.1 : 0);
    px(g, x, y, joint ? "#1c160e" : dither(stone, v, x, y));
  }
  // Friso dorado con glifos.
  for (let x = 0; x < W; x++) {
    for (let y = 44; y < 60; y++) {
      const glyph = ((x / 16) | 0) % 2 ? (Math.abs((x % 16) - 8) + Math.abs(y - 52) < 6) : ((x % 16) < 3 || (y - 44) % 8 < 2);
      px(g, x, y, glyph ? "#f2d76a" : "#8f6716");
    }
  }
  // Columnas con jaguar.
  for (const x0 of [40, 140, W - 180, W - 80]) {
    for (let y = 60; y < FLOOR; y++) for (let x = x0; x < x0 + 40; x++) px(g, x, y, dither(stone, 0.85 - (x - x0) / 46, x, y));
    blob(g, x0 + 20, 100, 12, 10, ["#6b4a10", "#b88a1f", "#f2d76a"], x0, 0.1);
    px(g, x0 + 14, 98, "#2a1800", 3, 2); px(g, x0 + 23, 98, "#2a1800", 3, 2);
  }
  if (deep) {
    // Altar central con el Saber de la Vida.
    for (let y = 150; y < FLOOR; y++) for (let x = 200; x < 280; x++) px(g, x, y, dither(stone, 0.9 - (x - 200) / 90, x, y));
    blob(g, 240, 132, 14, 14, ["#2a6a2a", "#5aca5a", "#d8ffd0"], 3, 0);
    lampGlow(g, 240, 132, 120, "rgba(120,255,140,ALPHA)", 0.4);
  }
  for (const x of [90, W - 90]) {
    blob(g, x, 150, 8, 12, ["#c03a10", "#f5a524", "#fff2b0"], x, 0.25);
    lampGlow(g, x, 148, 130, "rgba(255,150,60,ALPHA)", 0.4);
  }
  return c.canvas;
}

/**
 * Muebles de StarterVillage (vista frontal, compatibles con esta escena de lado): chimenea,
 * estantería, estufa, reloj, cuadro, matas, barriles… Se piden bajo demanda y se pintan sobre
 * el interior en cuanto cargan (una sola vez). [nombre, centro x, base y]
 */
const MUEBLES: Partial<Record<InteriorId, [string, number, number][]>> = {
  casa: [["sv:stove_anim", 36, FLOOR], ["sv:bookshelf", 214, FLOOR], ["sv:plant_fern", 176, FLOOR], ["sv:painting", 250, 62], ["sv:wall_clock_anim", 372, 112], ["sv:candle_anim", 112, 176], ["sv:wardrobe", 452, FLOOR]],
  tienda: [["sv:barrel_rack", 70, FLOOR], ["sv:food_crate", 400, FLOOR], ["sv:plant_flowering", 452, FLOOR], ["sv:painting", 240, 34], ["sv:kitchen_counter", 390, 140]],
  choza: [["sv:plant_fern", 108, FLOOR], ["sv:plant_flowering", 372, FLOOR], ["sv:candle_anim", 330, FLOOR], ["sv:dresser", 52, FLOOR]],
};
const amueblado = new Set<InteriorId>();
function amueblar(id: InteriorId, c: HTMLCanvasElement) {
  const lista = MUEBLES[id];
  if (!lista || amueblado.has(id)) return;
  const listos = lista.map(([n]) => decoReady(n));
  if (listos.some((r) => !r)) {
    // Aún cargan: se reintenta en un momento (las imágenes ya se pidieron).
    setTimeout(() => amueblar(id, c), 300);
    return;
  }
  amueblado.add(id);
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  lista.forEach(([, x, base], i) => {
    const { img, meta } = listos[i]!;
    g.drawImage(img, 0, 0, meta.w, meta.h, Math.round(x - meta.w / 2), Math.round(base - meta.h), meta.w, meta.h);
  });
}

const cache = new Map<InteriorId, HTMLCanvasElement>();

export function interior(id: InteriorId): HTMLCanvasElement {
  let c = cache.get(id);
  if (!c) {
    c = id === "casa" || id === "tienda" || id === "choza" ? house(id) : id === "cueva" ? cave(false) : id === "cueva-fondo" ? cave(true) : id === "templo" ? temple(false) : temple(true);
    cache.set(id, c);
  }
  if (typeof window !== "undefined") amueblar(id, c);
  return c;
}
