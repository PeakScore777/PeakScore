export type FortalezaDatos = {
  etapa: number;
  color: string;
  estandarte: string;
  emblema: string;
  /** Niveles reales, de 0 a 40. No se convierten a tramos en la UI. */
  niveles: Record<string, number>;
  suma?: number;
};

type ManifestMember = { slug: string; files: Array<{ path: string }> };
type VillageManifest = { members: ManifestMember[] };
type CharacterSheet = { idle: HTMLImageElement; walk: HTMLImageElement };
type LegacyBuilding = { image: string; w: number; h: number; frames: number };
type LegacyManifest = { village: { buildings: Record<string, LegacyBuilding> }; tiles: { image: string; size: number } };
export type FortalezaAssets = {
  /** Catálogo original: los edificios que se construyen directamente en las parcelas siguen usándolo. */
  m: LegacyManifest;
  imgs: Record<string, HTMLImageElement>;
  village: Record<string, HTMLImageElement>;
  map: HTMLImageElement | null;
  gate: HTMLImageElement | null;
  torch: HTMLImageElement | null;
  chest: HTMLImageElement | null;
  fire: HTMLImageElement | null;
  characters: CharacterSheet[];
};

export const W = 720;
export const H = 480;
export const PAD_FORTALEZA = 64;
export const ETAPAS = ["Aldea", "Fortín", "Castillo de piedra", "Fortaleza real", "Ciudadela imperial"] as const;

/** La categoría del castillo depende de sus murallas, no del nivel global del clan. */
export function etapaFortaleza(nivelMurallas: number): number {
  const nivel = Math.max(0, Math.min(40, Math.floor(Number.isFinite(nivelMurallas) ? nivelMurallas : 0)));
  if (nivel >= 25) return 5;
  if (nivel >= 17) return 4;
  if (nivel >= 9) return 3;
  if (nivel >= 1) return 2;
  return 1;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();
function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar el recurso de fortaleza: " + src));
    img.src = src;
  });
  imageCache.set(src, pending);
  void pending.catch(() => imageCache.delete(src));
  return pending;
}
async function optionalImage(src: string): Promise<HTMLImageElement | null> {
  try { return await loadImage(src); } catch { return null; }
}

let assetsPromise: Promise<FortalezaAssets> | null = null;
export function loadFortalezaAssets(): Promise<FortalezaAssets> {
  assetsPromise ??= (async () => {
    const response = await fetch("/game/el-dorado/clanes/medieval/manifest.json");
    if (!response.ok) throw new Error("No se pudo leer el catálogo medieval (HTTP " + response.status + ").");
    const manifest = await response.json() as VillageManifest;
    const legacyResponse = await fetch("/game/el-dorado/manifest.json");
    if (!legacyResponse.ok) throw new Error("No se pudo leer el catálogo original de edificios.");
    const m = await legacyResponse.json() as LegacyManifest;
    const legacyNames = [
      "house_small_green", "house_small_red", "house_large_red", "house_large_blue", "inn",
      "market_stall_bread", "market_stall_fruit", "shop_bakery", "shop_potions", "shop_smithy_sign",
      "blacksmith_forge_anim", "barn", "windmill_anim", "chapel", "fountain_anim", "well",
    ];
    const [villageEntries, legacyEntries] = await Promise.all([
      Promise.all((manifest.members ?? []).map(async (member) => {
      const file = member.files?.[0]?.path;
      if (!file) return null;
      const img = await optionalImage("/game/el-dorado/clanes/medieval/" + file);
      return img ? [member.slug, img] as const : null;
      })),
      Promise.all(legacyNames.map(async (name) => {
        const src = m.village.buildings[name]?.image;
        const img = src ? await optionalImage(src) : null;
        return img ? [name, img] as const : null;
      })),
    ]);
    const village = Object.fromEntries(villageEntries.filter((entry): entry is readonly [string, HTMLImageElement] => entry !== null));
    const imgs = Object.fromEntries(legacyEntries.filter((entry): entry is readonly [string, HTMLImageElement] => entry !== null));
    const [map, gate, torch, chest, fire] = await Promise.all([
      optionalImage("/game/el-dorado/clanes/fortress/map.png"),
      optionalImage("/game/el-dorado/clanes/fortress/gate.png"),
      optionalImage("/game/el-dorado/clanes/fortress/torch.png"),
      optionalImage("/game/el-dorado/clanes/fortress/chest.png"),
      optionalImage("/game/el-dorado/clanes/fortress/fire.png"),
    ]);
    const characterResults = await Promise.all(Array.from({ length: 9 }, async (_, i) => {
      const base = "/game/el-dorado/clanes/fortress/characters/character-" + (i + 1) + "/";
      const [idle, walk] = await Promise.all([optionalImage(base + "idle.png"), optionalImage(base + "walk.png")]);
      return idle && walk ? { idle, walk } : null;
    }));
    return {
      m,
      imgs,
      village,
      map,
      gate,
      torch,
      chest,
      fire,
      characters: characterResults.filter((item): item is CharacterSheet => item !== null),
    };
  })().catch((error: unknown) => {
    assetsPromise = null;
    throw error;
  });
  return assetsPromise;
}

const asset = (a: FortalezaAssets, slug: string) => a.village[slug] ?? null;
function drawGrass(g: CanvasRenderingContext2D, a: FortalezaAssets) {
  const grass = asset(a, "village-grass-tile-32");
  g.imageSmoothingEnabled = false;
  if (grass) {
    for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) g.drawImage(grass, x, y);
  } else {
    g.fillStyle = "#557d35";
    g.fillRect(0, 0, W, H);
  }
  // A subtle, deterministic ground variation keeps the lawn from looking like one flat rectangle.
  g.globalAlpha = 0.12;
  g.fillStyle = "#213f24";
  for (let y = 12; y < H; y += 34) for (let x = ((y / 34) % 2) * 17 + 10; x < W; x += 34) g.fillRect(x, y, 2, 2);
  g.globalAlpha = 1;
}
function drawPath(g: CanvasRenderingContext2D, a: FortalezaAssets, x: number, y: number, width: number, height: number) {
  const path = asset(a, "village-dirt-path-32");
  if (!path) return;
  g.save();
  g.beginPath();
  g.rect(x, y, width, height);
  g.clip();
  for (let py = y; py < y + height; py += 32) for (let px = x; px < x + width; px += 32) g.drawImage(path, px, py);
  g.restore();
}
function drawVillage(g: CanvasRenderingContext2D, a: FortalezaAssets, slug: string, cx: number, base: number, scale = 1, shadow = true) {
  const img = asset(a, slug);
  if (!img) return;
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  if (shadow) {
    g.save();
    g.globalAlpha = 0.28;
    g.fillStyle = "#10180f";
    g.beginPath();
    g.ellipse(cx, base - 2, width * 0.42, Math.max(3, height * 0.085), 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.drawImage(img, Math.round(cx - width / 2), Math.round(base - height), width, height);
}
function drawFenceHorizontal(g: CanvasRenderingContext2D, a: FortalezaAssets, x: number, y: number, count: number) {
  const img = asset(a, "village-fence-section");
  if (!img) return;
  for (let i = 0; i < count; i++) g.drawImage(img, x + i * 32, y, 32, 20);
}
function drawFenceVertical(g: CanvasRenderingContext2D, a: FortalezaAssets, x: number, y: number, count: number) {
  const img = asset(a, "village-fence-section");
  if (!img) return;
  for (let i = 0; i < count; i++) {
    const px = x, py = y + i * 32;
    g.save();
    g.translate(px + 10, py + 16);
    g.rotate(Math.PI / 2);
    g.drawImage(img, -16, -10, 32, 20);
    g.restore();
  }
}

/** Etapa de fortín: recinto cerrado con puerta y camino de acceso, no dos filas aisladas. */
function drawPalisade(g: CanvasRenderingContext2D, a: FortalezaAssets, nivelPorton: number, t: number, includeGround: boolean) {
  const left = 104, right = 616, top = 88, bottom = 392;
  drawFenceHorizontal(g, a, left, top, 16);
  drawFenceVertical(g, a, left - 4, top + 16, 9);
  drawFenceVertical(g, a, right - 16, top + 16, 9);
  drawFenceHorizontal(g, a, left, bottom, 6);
  drawFenceHorizontal(g, a, 424, bottom, 6);
  if (includeGround) drawPath(g, a, 328, bottom + 16, 64, H - bottom - 16);
  if (a.gate) {
    const frame = nivelPorton <= 0 ? 5 : Math.min(5, Math.floor((Math.max(1, nivelPorton) - 1) / 7));
    const anim = nivelPorton <= 0 ? frame : (Math.floor(t / 170) % 10 <= 5 ? Math.floor(t / 170) % 10 : 10 - (Math.floor(t / 170) % 10));
    const selected = nivelPorton <= 0 ? 5 : Math.min(5, Math.max(frame, anim));
    g.drawImage(a.gate, selected * 80, 0, 80, 80, 320, 340, 80, 80);
  }
  for (const [x, y] of [[left - 10, top - 2], [right - 10, top - 2], [left - 10, bottom - 10], [right - 10, bottom - 10]] as const) {
    drawVillage(g, a, "village-flag", x + 10, y + 10, 0.9, false);
  }
}

function drawBanner(g: CanvasRenderingContext2D, x: number, y: number, color: string, patron: string, phase: number) {
  g.fillStyle = "#49331d";
  g.fillRect(x, y - 42, 3, 42);
  g.fillStyle = "#e4bc5b";
  g.fillRect(x - 2, y - 45, 7, 3);
  const flagW = 20, flagH = 26;
  for (let col = 0; col < flagW; col++) {
    const wave = Math.round(Math.sin((col + phase) / 3) * 1.5);
    g.fillStyle = color;
    g.fillRect(x + 3 + col, y - 41 + wave, 1, flagH);
    g.fillStyle = "rgba(255,238,185,.58)";
    if (patron === "franjas" && col % 6 < 2) g.fillRect(x + 3 + col, y - 31 + wave, 1, 7);
    if (patron === "cruz" && (col === 9 || col === 10)) g.fillRect(x + 3 + col, y - 41 + wave, 1, flagH);
    if (patron === "diagonal") g.fillRect(x + 3 + col, y - 41 + wave + Math.floor(col * flagH / flagW), 1, 2);
    if (patron === "partido" && col >= 10) g.fillRect(x + 3 + col, y - 41 + wave, 1, flagH);
    if (patron === "chevron") g.fillRect(x + 3 + col, y - 28 + wave - Math.abs(col - 10), 1, 2);
  }
  g.fillStyle = "#ffdf82";
  g.fillRect(x + 11, y - 31, 4, 4);
}
function drawTorch(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, t: number) {
  const frame = Math.floor(t / 110) % 4;
  g.drawImage(img, frame * 16, 0, 16, 16, x, y, 16, 16);
}
function drawGate(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, level: number, t: number) {
  const frame = level <= 0
    ? 5
    : Math.min(5, Math.max(Math.floor((level - 1) / 7), Math.floor(t / 190) % 6));
  g.drawImage(img, frame * 80, 0, 80, 80, x, y, 80, 80);
}
function drawCharacter(g: CanvasRenderingContext2D, image: HTMLImageElement, frame: number, x: number, footY: number, scale = 1) {
  const sheetFrames = Math.max(1, Math.floor(image.naturalWidth / 32));
  const selected = frame % sheetFrames;
  const size = 32 * scale;
  g.drawImage(image, selected * 32, 0, 32, 32, Math.round(x - size / 2), Math.round(footY - size), size, size);
}
function drawPatrols(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, t: number, stage: number) {
  if (!a.characters.length) return;
  const n = (key: string) => Math.max(0, d.niveles[key] ?? 0);
  const total = Math.max(n("torres"), n("vigia"));
  if (total <= 0) return;
  const count = Math.min(10, 2 + Math.floor(Math.max(0, total - 1) / 5) + Math.floor(n("vigia") / 4));
  const cx = stage >= 3 ? 466 : 360;
  const cy = stage >= 3 ? 244 : 235;
  const rx = stage >= 3 ? 105 : 185;
  const ry = stage >= 3 ? 62 : 110;
  for (let i = 0; i < count; i++) {
    const angle = t * 0.00018 + i * (Math.PI * 2 / count);
    const x = cx + Math.cos(angle) * rx;
    const y = cy + Math.sin(angle) * ry;
    const guard = a.characters[i % a.characters.length];
    const frame = Math.floor(t / 145 + i * 1.7) % 4;
    drawCharacter(g, guard.walk, frame, x, y, stage >= 3 ? 1 : 1.1);
  }
  if (n("vigia") > 0) {
    const guard = a.characters[(count + 3) % a.characters.length];
    drawCharacter(g, guard.idle, Math.floor(t / 520) % 4, stage >= 3 ? 430 : 360, stage >= 3 ? 136 : 110, 1.1);
  }
}

function drawCourtyard(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, t: number, stage: number) {
  const n = (key: string) => Math.max(0, d.niveles[key] ?? 0);
  if (stage < 3) {
    const home = n("salon") >= 25 ? "village-church" : n("salon") >= 9 ? "village-tavern" : n("salon") > 0 ? "village-cottage-a" : "village-cottage-b";
    drawVillage(g, a, home, 360, 270, n("salon") > 0 ? 1.45 : 1.6);
  } else if (n("salon") > 0) {
    const main = n("salon") >= 25 ? "village-church" : n("salon") >= 9 ? "village-tavern" : "village-cottage-a";
    drawVillage(g, a, main, 454, 205, 1.13);
  } else {
    drawVillage(g, a, "village-cottage-b", 454, 205, 1.08);
  }

  if (n("biblioteca") > 0) {
    const slug = n("biblioteca") >= 25 ? "village-church" : n("biblioteca") >= 9 ? "village-tavern" : "village-shop";
    drawVillage(g, a, slug, stage >= 3 ? 350 : 230, stage >= 3 ? 270 : 220, 1.02);
  }
  if (n("cuartel") > 0) drawVillage(g, a, n("cuartel") >= 25 ? "village-tavern" : "village-cottage-a", stage >= 3 ? 348 : 500, stage >= 3 ? 320 : 292, 1.12);
  if (n("herreria") > 0) drawVillage(g, a, "village-blacksmith", stage >= 3 ? 566 : 520, stage >= 3 ? 320 : 292, 1.2);
  if (n("establos") > 0) drawVillage(g, a, "village-stable", stage >= 3 ? 560 : 245, stage >= 3 ? 230 : 345, 1.18);
  if (n("almacen") > 0) {
    drawVillage(g, a, n("almacen") >= 25 ? "village-tavern" : "village-shop", stage >= 3 ? 458 : 475, stage >= 3 ? 330 : 350, 1.04);
    if (a.chest) {
      const frame = Math.floor(t / 180) % 4;
      g.drawImage(a.chest, frame * 32, 0, 32, 32, stage >= 3 ? 510 : 520, stage >= 3 ? 292 : 330, 32, 32);
    }
    drawVillage(g, a, "village-barrel", stage >= 3 ? 530 : 565, stage >= 3 ? 328 : 350, 1.15, false);
    drawVillage(g, a, "village-crate-32", stage >= 3 ? 398 : 410, stage >= 3 ? 330 : 350, 1.15, false);
  }
  if (n("herreria") > 0 && a.fire) {
    const frame = Math.floor(t / 130) % 5;
    g.drawImage(a.fire, frame * 32, 0, 32, 32, stage >= 3 ? 542 : 545, stage >= 3 ? 280 : 255, 32, 32);
  }
  if (n("jardines") > 0) {
    const wellX = stage >= 3 ? 466 : 360;
    const wellY = stage >= 3 ? 290 : 355;
    drawVillage(g, a, "village-well-32", wellX, wellY, 1.35);
    const flowers = Math.min(8, 2 + Math.floor(n("jardines") / 5));
    for (let i = 0; i < flowers; i++) {
      const angle = i * Math.PI * 2 / flowers;
      drawVillage(g, a, "village-flower-bed", wellX + Math.cos(angle) * 76, wellY + Math.sin(angle) * 35, 1.1, false);
    }
    if (n("jardines") >= 9) {
      drawVillage(g, a, "village-bush", wellX - 104, wellY + 24, 1.5, false);
      drawVillage(g, a, "village-bush", wellX + 106, wellY + 24, 1.5, false);
    }
    if (n("jardines") >= 17) {
      drawVillage(g, a, "village-bench", wellX - 86, wellY - 24, 1.25, false);
      drawVillage(g, a, "village-bench", wellX + 86, wellY - 24, 1.25, false);
    }
  }
  if (n("establos") >= 17) drawVillage(g, a, "village-cart", stage >= 3 ? 590 : 195, stage >= 3 ? 340 : 340, 1.2, false);
  if (n("estandartes") > 0) {
    const flags = Math.min(8, 1 + Math.floor(n("estandartes") / 4));
    for (let i = 0; i < flags; i++) {
      const x = stage >= 3 ? 310 + (i % 4) * 104 : 140 + (i % 4) * 146;
      const y = stage >= 3 ? 102 + Math.floor(i / 4) * 220 : 92 + Math.floor(i / 4) * 260;
      drawBanner(g, x, y, d.color, d.estandarte, t / 180 + i);
    }
  }
}

function drawStoneFallback(g: CanvasRenderingContext2D, a: FortalezaAssets, porton: number) {
  const wall = asset(a, "village-stone-wall");
  if (!wall) return;
  const thickness = 16;
  const left = 92, right = 628, top = 72, bottom = 400;
  const drawRun = (x: number, y: number, width: number, vertical = false) => {
    if (!vertical) {
      for (let px = x; px < x + width; px += 32) g.drawImage(wall, px, y, 32, thickness);
    } else {
      for (let py = y; py < y + width; py += 32) {
        g.save();
        g.translate(x + 8, py + 16);
        g.rotate(Math.PI / 2);
        g.drawImage(wall, -16, -8, 32, thickness);
        g.restore();
      }
    }
  };
  drawRun(left, top, right - left);
  drawRun(left, bottom, 210);
  drawRun(420, bottom, 208);
  drawRun(left, top, bottom - top, true);
  drawRun(right - thickness, top, bottom - top, true);
  if (porton > 0 && a.gate) drawGate(g, a.gate, 320, 350, porton, 0);
}

function drawFortifiedWalls(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, t: number, stage: number, includeGround: boolean) {
  if (stage === 2) {
    drawPalisade(g, a, d.niveles.porton ?? 0, t, includeGround);
    return;
  }
  if (stage >= 3 && a.map) {
    g.drawImage(a.map, 0, 0, W, H);
    if (a.gate) drawGate(g, a.gate, 400, 350, d.niveles.porton ?? 0, t);
    if (stage >= 4 && a.torch) {
      const torches = [[399, 126], [495, 126], [574, 175], [319, 206]] as const;
      for (const [x, y] of torches) drawTorch(g, a.torch, x, y, t);
      if (d.niveles.porton >= 25) {
        drawTorch(g, a.torch, 390, 358, t + 160);
        drawTorch(g, a.torch, 485, 358, t + 360);
      }
    }
    if (stage >= 5) {
      drawVillage(g, a, "village-flag", 264, 120, 1.1, false);
      drawVillage(g, a, "village-flag", 642, 120, 1.1, false);
    }
    return;
  }
  if (stage >= 3) {
    drawStoneFallback(g, a, d.niveles.porton ?? 0);
    return;
  }
  if (includeGround) drawPath(g, a, W / 2 - 20, 260, 40, H - 260);
  if (a.gate && d.niveles.porton > 0) drawGate(g, a.gate, W / 2 - 40, 334, d.niveles.porton, t);
}

export function drawFortaleza(
  g: CanvasRenderingContext2D,
  a: FortalezaAssets,
  d: FortalezaDatos,
  t: number,
  transparentGround = false,
) {
  const levels = (key: string) => Math.max(0, Math.min(40, d.niveles[key] ?? 0));
  const stage = etapaFortaleza(levels("murallas"));
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, W, H);
  if (stage < 3 && !transparentGround) drawGrass(g, a);
  drawFortifiedWalls(g, a, d, t, stage, !transparentGround);
  drawCourtyard(g, a, d, t, stage);
  drawPatrols(g, a, d, t, stage);
}
