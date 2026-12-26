import {
  CELDA, SECTORES, avanceEmpalizada, componenteDe, elegirParadas, etapaPorMurallas, patiosCerrados, posicionEnRuta,
  rejillaAbierta, rejillaCastillo, rutaPatrulla, sectoresVisibles,
  type MapaCapas, type Rect, type Rejilla, type RutaPatrulla, type Sector,
} from "@/lib/game/clanes/fortaleza-capas";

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
type Direction4 = "down" | "up" | "left" | "right";
type KingdomManifestEntry = { key: string; file: string; frameW: number; frameH: number; frames: number; fps?: number };
type KingdomManifest = { name?: string; cellSize?: number; assets: KingdomManifestEntry[] };
export type KingdomSprite = { image: HTMLImageElement; frameW: number; frameH: number; frames: number; fps: number };
type LegacyBuilding = { image: string; w: number; h: number; frames: number };
type LegacyDeco = { image: string; w: number; h: number; frames?: number; fps?: number };
type VecinoPoseMeta = { fw: number; fh: number; frames: number; fps: number; dirs: Record<Direction4, string> };
type VecinoMeta = { idle: VecinoPoseMeta; walk: VecinoPoseMeta };
type FaunaAnimationMeta = { rows: Record<Direction4, number>; frames: number; fps: number; loop?: boolean };
type FaunaMeta = { image: string; fw: number; fh: number; anims: Record<string, FaunaAnimationMeta> };
type LegacyManifest = {
  village: { buildings: Record<string, LegacyBuilding>; animals?: Record<string, unknown> };
  tiles: { image: string; size: number };
  deco?: Record<string, LegacyDeco>;
  vecinos?: Record<string, VecinoMeta>;
  fauna?: Record<string, FaunaMeta>;
};
export type VecinoFrameBounds = { left: number; top: number; right: number; bottom: number; width: number; height: number };
export type VecinoPose = { dirs: Record<Direction4, HTMLImageElement>; bounds: Record<Direction4, VecinoFrameBounds[]>; frameW: number; frameH: number; frames: number; fps: number };
export type VecinoSprite = { idle: VecinoPose; walk: VecinoPose };
export type FaunaSprite = { image: HTMLImageElement; frameW: number; frameH: number; anims: Record<string, FaunaAnimationMeta>; bounds: Record<number, VecinoFrameBounds[]> };
export type FortalezaAssets = {
  /** Catálogo original: los edificios que se construyen directamente en las parcelas siguen usándolo. */
  m: LegacyManifest;
  imgs: Record<string, HTMLImageElement>;
  village: Record<string, HTMLImageElement>;
  /** 179 decoraciones y variantes de StarterVillage + Serene: ya están publicadas en /sv y /serene. */
  deco: Record<string, KingdomSprite>;
  /** Hojas direccionales reales de habitantes de aldea (vecinos, granjeros, comerciantes y niños). */
  vecinos: Record<string, VecinoSprite>;
  /** Fauna con ciclos idle/walk del manifiesto general de El Dorado. */
  fauna: Record<string, FaunaSprite>;
  /** Subconjunto curado de CastleKingdom; no se carga el pack fuente completo al navegador. */
  kingdom: Record<string, KingdomSprite>;
  /** Estructura del castillo (muros, torres, escaleras, suelos de piedra) sin césped ni caminos: ver scripts/fortaleza. */
  estructura: HTMLImageElement | null;
  capas: MapaCapas | null;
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
export function etapaFortaleza(etapaClan: number): number {
  const etapa = Math.floor(Number.isFinite(etapaClan) ? etapaClan : 1);
  return Math.max(1, Math.min(5, etapa));
}

/** La puerta del kit trae una animación de 12 pasos: abre y vuelve a cerrar. */
export function framePuerta(t: number, nivel: number): number {
  const secuencia = [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0] as const;
  const nivelSeguro = Math.max(0, Math.min(40, Math.floor(Number.isFinite(nivel) ? nivel : 0)));
  const duracion = Math.max(64, 110 - Math.floor(nivelSeguro / 10) * 10);
  const paso = Math.floor(Math.max(0, Number.isFinite(t) ? t : 0) / duracion) % secuencia.length;
  return secuencia[paso];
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

/** Mide la caja opaca de cada frame real. Evita que hojas con padding distinto produzcan NPC gigantes o diminutos. */
function medirFramesVisibles(image: HTMLImageElement, frameW: number, frameH: number, frames: number, row = 0): VecinoFrameBounds[] {
  const canvas = document.createElement("canvas"); canvas.width = frameW; canvas.height = frameH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const fallback = { left: Math.round(frameW * 0.2), top: Math.round(frameH * 0.08), right: Math.round(frameW * 0.8), bottom: frameH - 3, width: Math.round(frameW * 0.6), height: Math.max(1, Math.round(frameH * 0.78)) };
  if (!ctx) return Array.from({ length: frames }, () => fallback);
  const out: VecinoFrameBounds[] = [];
  for (let frame = 0; frame < frames; frame++) {
    ctx.clearRect(0, 0, frameW, frameH);
    try { ctx.drawImage(image, frame * frameW, row * frameH, frameW, frameH, 0, 0, frameW, frameH); }
    catch { out.push(fallback); continue; }
    let left = frameW, top = frameH, right = -1, bottom = -1;
    const data = ctx.getImageData(0, 0, frameW, frameH).data;
    for (let y = 0; y < frameH; y++) for (let x = 0; x < frameW; x++) {
      if (data[(y * frameW + x) * 4 + 3] <= 20) continue;
      if (x < left) left = x; if (x > right) right = x;
      if (y < top) top = y; if (y > bottom) bottom = y;
    }
    if (right < left || bottom < top) out.push(fallback);
    else out.push({ left, top, right, bottom, width: right - left + 1, height: bottom - top + 1 });
  }
  return out;
}

let assetsPromise: Promise<FortalezaAssets> | null = null;
export function loadFortalezaAssets(): Promise<FortalezaAssets> {
  assetsPromise ??= (async () => {
    const response = await fetch("/game/el-dorado/clanes/medieval/manifest.json");
    if (!response.ok) throw new Error("No se pudo leer el catálogo medieval (HTTP " + response.status + ").");
    const manifest = await response.json() as VillageManifest;
    const legacyResponse = await fetch("/game/el-dorado/manifest.json");
    if (!legacyResponse.ok) throw new Error("No se pudo leer el catálogo original de edificios.");
    // El paquete completo tiene miles de archivos fuente; solo se descargan los sprites curados que usa la capital.
    const kingdomResponse = await fetch("/game/el-dorado/clanes/kingdom/manifest.json");
    const kingdomManifest = kingdomResponse.ok
      ? await kingdomResponse.json() as KingdomManifest
      : { assets: [] as KingdomManifestEntry[] };
    const m = await legacyResponse.json() as LegacyManifest;
    // Cargamos exactamente los 21 edificios del manifiesto, no aliases que no existen en él.
    const legacyNames = Object.keys(m.village.buildings ?? {});
    const neighborNames = ["villager", "farmer", "merchant", "child", "elder", "innkeeper", "blacksmith", "fisherman", "guard", "priestess", "bard"] as const;
    const faunaNames = ["chicken", "cat", "dog", "rabbit", "horse"] as const;
    const directions = ["down", "up", "left", "right"] as const;
    const [villageEntries, legacyEntries, kingdomEntries, decoEntries, vecinoEntries, faunaEntries] = await Promise.all([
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
      Promise.all((kingdomManifest.assets ?? []).map(async (entry) => {
        const img = await optionalImage("/game/el-dorado/clanes/kingdom/" + entry.file);
        return img ? [entry.key, {
          image: img,
          frameW: entry.frameW,
          frameH: entry.frameH,
          frames: Math.max(1, entry.frames || 1),
          fps: Math.max(1, entry.fps || 6),
        }] as const : null;
      })),
      // Los 179 sprites de StarterVillage y Serene ya están publicados en /sv y /serene.
      // Sus dimensiones por frame salen del mismo manifest usado por el mapa del mundo.
      Promise.all(Object.entries(m.deco ?? {}).map(async ([key, entry]) => {
        const img = await optionalImage(entry.image);
        return img ? [key, {
          image: img,
          frameW: entry.w,
          frameH: entry.h,
          frames: Math.max(1, entry.frames || 1),
          fps: Math.max(1, entry.fps || 6),
        }] as const : null;
      })),
      Promise.all(neighborNames.map(async (name) => {
        const meta = m.vecinos?.[name];
        if (!meta) return null;
        const loadPose = async (pose: VecinoPoseMeta): Promise<VecinoPose | null> => {
          const loaded = await Promise.all(directions.map(async (dir) => {
            const image = await optionalImage(pose.dirs[dir]);
            return image ? [dir, image] as const : null;
          }));
          if (loaded.some((item) => item === null)) return null;
          const dirs = Object.fromEntries(loaded.filter((item): item is readonly [Direction4, HTMLImageElement] => item !== null)) as Record<Direction4, HTMLImageElement>;
          const bounds = Object.fromEntries(directions.map((dir) => [dir, medirFramesVisibles(dirs[dir], pose.fw, pose.fh, pose.frames)])) as Record<Direction4, VecinoFrameBounds[]>;
          return { dirs, bounds, frameW: pose.fw, frameH: pose.fh, frames: pose.frames, fps: pose.fps };
        };
        const [idle, walk] = await Promise.all([loadPose(meta.idle), loadPose(meta.walk)]);
        return idle && walk ? [name, { idle, walk }] as const : null;
      })),
      Promise.all(faunaNames.map(async (name) => {
        const meta = m.fauna?.[name];
        if (!meta) return null;
        const image = await optionalImage(meta.image);
        if (!image) return null;
        const rows = [...new Set(Object.values(meta.anims).flatMap((anim) => Object.values(anim.rows)))];
        const bounds = Object.fromEntries(rows.map((row) => {
          const frames = Math.max(1, ...Object.values(meta.anims).filter((anim) => Object.values(anim.rows).includes(row)).map((anim) => anim.frames));
          return [row, medirFramesVisibles(image, meta.fw, meta.fh, frames, row)];
        })) as Record<number, VecinoFrameBounds[]>;
        return [name, { image, frameW: meta.fw, frameH: meta.fh, anims: meta.anims, bounds }] as const;
      })),
    ]);
    const village = Object.fromEntries(villageEntries.filter((entry): entry is readonly [string, HTMLImageElement] => entry !== null));
    const imgs = Object.fromEntries(legacyEntries.filter((entry): entry is readonly [string, HTMLImageElement] => entry !== null));
    const kingdom = Object.fromEntries(kingdomEntries.filter((entry): entry is readonly [string, KingdomSprite] => entry !== null));
    const deco = Object.fromEntries(decoEntries.filter((entry): entry is readonly [string, KingdomSprite] => entry !== null));
    const vecinos: Record<string, VecinoSprite> = {};
    for (const entry of vecinoEntries) if (entry) vecinos[entry[0]] = entry[1];
    const fauna: Record<string, FaunaSprite> = {};
    for (const entry of faunaEntries) if (entry) fauna[entry[0]] = entry[1];
    const [estructura, capas, gate, torch, chest, fire] = await Promise.all([
      optionalImage("/game/el-dorado/clanes/fortress/capas/estructura.png"),
      fetch("/game/el-dorado/clanes/fortress/capas/mapa.json").then((r) => (r.ok ? r.json() as Promise<MapaCapas> : null)).catch(() => null),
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
      deco,
      vecinos,
      fauna,
      kingdom,
      estructura,
      capas,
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

export function etapaVisualDe(niveles: Record<string, number>): number {
  return etapaPorMurallas(niveles.murallas ?? 0);
}

export const asset = (a: FortalezaAssets, slug: string) => a.village[slug] ?? a.imgs[slug] ?? a.deco[slug]?.image ?? null;
const nivelDe = (d: FortalezaDatos, clave: string) => Math.max(0, Math.min(40, Math.floor(Number(d.niveles[clave] ?? 0)) || 0));

function drawGrass(g: CanvasRenderingContext2D, a: FortalezaAssets) {
  const grass = asset(a, "village-grass-tile-32");
  g.imageSmoothingEnabled = false;
  if (grass) {
    for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) g.drawImage(grass, x, y);
  } else {
    g.fillStyle = "#557d35";
    g.fillRect(0, 0, W, H);
  }
}

/** Dibujable ordenado por su línea de suelo: edificios y soldados se tapan entre sí como en una escena 3/4. */
type Dibujable = { y: number; dibujar: () => void };
export type Plano = { dibujables: Dibujable[]; bloques: Rect[] };

function sprite(g: CanvasRenderingContext2D, a: FortalezaAssets, plano: Plano, slug: string, cx: number, base: number, escala = 1, opciones: { sombra?: boolean; bloquea?: boolean } = {}) {
  const img = asset(a, slug);
  if (!img) return;
  const { sombra = true, bloquea = true } = opciones;
  const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
  if (bloquea) {
    const alto = Math.max(8, Math.round(h * 0.35));
    plano.bloques.push({ x: Math.round(cx - w / 2), y: Math.round(base - alto), w: Math.round(w), h: alto });
  }
  plano.dibujables.push({
    y: base,
    dibujar: () => {
      if (sombra) {
        g.save();
        g.globalAlpha = 0.28;
        g.fillStyle = "#10180f";
        g.beginPath();
        g.ellipse(cx, base - 2, w * 0.42, Math.max(3, h * 0.085), 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.drawImage(img, Math.round(cx - w / 2), Math.round(base - h), w, h);
    },
  });
}

export function drawBanner(g: CanvasRenderingContext2D, x: number, y: number, color: string, patron: string, phase: number) {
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
export function drawTorch(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, t: number) {
  const frame = Math.floor(t / 110) % 4;
  g.drawImage(img, frame * 16, 0, 16, 16, x, y, 16, 16);
}
export function drawGate(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, frame: number) {
  g.drawImage(img, frame * 80, 0, 80, 80, x, y, 80, 80);
}
function drawCharacter(g: CanvasRenderingContext2D, image: HTMLImageElement, frame: number, x: number, footY: number, mirar: number) {
  const sheetFrames = Math.max(1, Math.floor(image.naturalWidth / 32));
  const selected = frame % sheetFrames;
  g.save();
  if (mirar < 0) {
    g.translate(Math.round(x), 0);
    g.scale(-1, 1);
    g.drawImage(image, selected * 32, 0, 32, 32, -16, Math.round(footY - 32), 32, 32);
  } else {
    g.drawImage(image, selected * 32, 0, 32, 32, Math.round(x - 16), Math.round(footY - 32), 32, 32);
  }
  g.restore();
}

/* ───────────── Etapas 1 y 2: casa sola y empalizada de madera ───────────── */

const ANILLO = { izq: 104, der: 616, arriba: 88, abajo: 392 };
type Seccion = { horizontal: boolean; x: number; y: number };

/** Secciones de empalizada en el orden en que se levantan: lado izquierdo, norte, lado derecho y los dos tramos sur. */
function seccionesEmpalizada(): Seccion[] {
  const out: Seccion[] = [];
  for (let i = 8; i >= 0; i--) out.push({ horizontal: false, x: ANILLO.izq - 4, y: ANILLO.arriba + 16 + i * 32 });
  for (let i = 0; i < 16; i++) out.push({ horizontal: true, x: ANILLO.izq + i * 32, y: ANILLO.arriba });
  for (let i = 0; i < 9; i++) out.push({ horizontal: false, x: ANILLO.der - 16, y: ANILLO.arriba + 16 + i * 32 });
  for (let i = 5; i >= 0; i--) out.push({ horizontal: true, x: 424 + i * 32, y: ANILLO.abajo });
  for (let i = 5; i >= 0; i--) out.push({ horizontal: true, x: ANILLO.izq + i * 32, y: ANILLO.abajo });
  return out;
}
const SECCIONES = seccionesEmpalizada();
const PORTON_ALDEA = { x: 320, y: 340 };

/** Colisiones de la empalizada: solo las secciones ya levantadas y, sin portón mejorado, el hueco de la entrada. */
function bloquesEmpalizada(nivelMurallas: number, nivelPorton: number): Rect[] {
  const avance = avanceEmpalizada(nivelMurallas);
  if (avance <= 0) return [];
  const cuantas = Math.ceil(SECCIONES.length * avance);
  const bloques: Rect[] = SECCIONES.slice(0, cuantas).map((s) => (s.horizontal ? { x: s.x, y: s.y + 2, w: 32, h: 14 } : { x: s.x, y: s.y, w: 16, h: 32 }));
  if (cuantas >= SECCIONES.length && nivelPorton <= 0) bloques.push({ x: 296, y: ANILLO.abajo, w: 128, h: 16 });
  return bloques;
}

export function dibujarTorreMadera(g: CanvasRenderingContext2D, x: number, y: number, nivel: number) {
  if (nivel <= 0) return;
  const h = 34 + Math.min(4, nivel) * 4;
  const base = y;
  g.fillStyle = "rgba(19,28,16,.35)";
  g.beginPath(); g.ellipse(x, base + 2, 17, 5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#684322";
  for (const dx of [-11, 8]) {
    g.fillRect(x + dx, base - h, 4, h);
    g.fillStyle = "#ad7940"; g.fillRect(x + dx + 1, base - h, 1, h);
    g.fillStyle = "#684322";
  }
  g.fillStyle = "#9b6b35"; g.fillRect(x - 17, base - h, 34, 7);
  g.fillStyle = "#d5a05a"; g.fillRect(x - 17, base - h, 34, 2);
  g.fillStyle = "#5b3b22";
  for (const dx of [-20, -4, 13]) g.fillRect(x + dx, base - h - 7, 7, 10);
  if (nivel >= 3) {
    g.fillStyle = "#d5c093";
    g.fillRect(x - 12, base - h + 9, 4, 8);
    g.fillRect(x + 8, base - h + 9, 4, 8);
  }
  if (nivel >= 5) {
    g.fillStyle = "#8e2424"; g.fillRect(x - 2, base - h - 18, 2, 18);
    g.fillStyle = "#c83a30"; g.fillRect(x, base - h - 17, 13, 7);
  }
}

export function dibujarAntorcha(g: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const flicker = Math.floor(t / 120) % 3;
  g.fillStyle = "#53351f"; g.fillRect(x, y - 12, 4, 13);
  g.fillStyle = "#f58a24"; g.fillRect(x - 2, y - 17 - flicker, 8, 7);
  g.fillStyle = "#ffe5a0"; g.fillRect(x, y - 15 - flicker, 3, 4);
}

function dibujarRefuerzoPorton(g: CanvasRenderingContext2D, nivel: number, x: number, y: number) {
  if (nivel >= 3) {
    g.fillStyle = "#7b8794";
    g.fillRect(x - 5, y - 24, 8, 34);
    g.fillRect(x + 77, y - 24, 8, 34);
    g.fillRect(x - 5, y - 29, 90, 8);
    g.fillStyle = "#b5c0c9";
    for (let i = 0; i < 5; i++) g.fillRect(x + i * 17, y - 27, 10, 2);
  }
  if (nivel >= 5) {
    g.fillStyle = "#4d5a68";
    for (const px of [x + 15, x + 45, x + 67]) {
      g.fillRect(px, y - 5, 4, 42);
      g.fillStyle = "#e4bd68"; g.fillRect(px, y + 5, 4, 3);
      g.fillStyle = "#4d5a68";
    }
  }
  if (nivel >= 8) {
    g.fillStyle = "#aab4bf"; g.fillRect(x + 8, y + 5, 65, 4);
    for (let i = 0; i < 9; i++) g.fillRect(x + 10 + i * 7, y + 5, 3, 24);
  }
  if (nivel >= 16) {
    g.fillStyle = "#6b3d20"; g.fillRect(x + 38, y - 2, 5, 34);
    g.fillStyle = "#e7c879";
    for (const px of [x + 20, x + 32, x + 50, x + 62]) g.fillRect(px, y + 1, 3, 3);
  }
  if (nivel >= 25) {
    g.fillStyle = "#e5bf61"; g.fillRect(x + 34, y - 31, 14, 4); g.fillRect(x + 39, y - 36, 4, 14);
  }
}

function empalizada(g: CanvasRenderingContext2D, a: FortalezaAssets, nivelMurallas: number, nivelPorton: number, nivelTorres: number, t: number, portonAbierto: boolean) {
  const avance = avanceEmpalizada(nivelMurallas);
  if (avance <= 0) return;
  const fence = asset(a, "village-fence-section");
  const cuantas = Math.ceil(SECCIONES.length * avance);
  const completa = cuantas >= SECCIONES.length;
  if (fence) {
    for (const s of SECCIONES.slice(0, cuantas)) {
      if (s.horizontal) g.drawImage(fence, s.x, s.y, 32, 20);
      else {
        g.save(); g.translate(s.x + 10, s.y + 16); g.rotate(Math.PI / 2);
        g.drawImage(fence, -16, -10, 32, 20); g.restore();
      }
    }
  }
  if (!completa) return;
  // Niveles 5–7: refuerzos, torres de esquina y antorchas; la muralla ya no se queda congelada en madera.
  if (nivelMurallas >= 5) {
    g.fillStyle = "#5a3a22";
    for (let x = ANILLO.izq + 5; x < ANILLO.der - 12; x += 64) {
      g.fillRect(x, ANILLO.arriba - 5, 5, 30); g.fillRect(x, ANILLO.abajo - 5, 5, 30);
    }
    for (let y = ANILLO.arriba + 32; y < ANILLO.abajo; y += 64) {
      g.fillRect(ANILLO.izq - 8, y, 24, 5); g.fillRect(ANILLO.der - 16, y, 24, 5);
    }
  }
  if (nivelMurallas >= 6) {
    for (const x of [ANILLO.izq + 4, ANILLO.der - 4]) {
      dibujarTorreMadera(g, x, ANILLO.arriba + 8, Math.max(1, nivelTorres));
      dibujarTorreMadera(g, x, ANILLO.abajo - 3, Math.max(1, nivelTorres));
    }
  }
  if (nivelMurallas >= 7) {
    for (const [x, y] of [[ANILLO.izq + 30, ANILLO.arriba + 5], [ANILLO.der - 30, ANILLO.arriba + 5], [ANILLO.izq + 30, ANILLO.abajo - 5], [ANILLO.der - 30, ANILLO.abajo - 5]] as const) dibujarAntorcha(g, x, y, t);
  }
  if (nivelTorres > 0) {
    dibujarTorreMadera(g, 150, 182, nivelTorres);
    dibujarTorreMadera(g, 570, 182, nivelTorres);
  }
  if (a.gate) {
    const frame = nivelPorton > 0 ? (portonAbierto ? 5 : framePuerta(t, nivelPorton)) : 0;
    drawGate(g, a.gate, PORTON_ALDEA.x, PORTON_ALDEA.y, frame);
    dibujarRefuerzoPorton(g, nivelPorton, PORTON_ALDEA.x, PORTON_ALDEA.y + 5);
  }
  const flag = asset(a, "village-flag");
  if (flag) for (const [x, y] of [[ANILLO.izq - 10, ANILLO.arriba - 2], [ANILLO.der - 10, ANILLO.arriba - 2], [ANILLO.izq - 10, ANILLO.abajo - 10], [ANILLO.der - 10, ANILLO.abajo - 10]] as const) g.drawImage(flag, x + 2, y - 14, 16, 32);
}

/* ───────────── Edificios y objetos del pueblo ───────────── */

export function edificiosAldea(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, t: number, plano: Plano) {
  const n = (k: string) => nivelDe(d, k);
  const salon = n("salon");
  const casaSalon = salon >= 25 ? "village-church" : salon >= 17 ? "village-tavern" : salon >= 9 ? "village-tavern" : salon >= 5 ? "village-cottage-a" : "village-cottage-b";
  sprite(g, a, plano, casaSalon, 360, 262, salon >= 9 ? 2.65 : salon >= 5 ? 2.35 : 2);
  if (salon >= 3) {
    sprite(g, a, plano, "village-lamppost-32", 326, 266, 1.25, { sombra: false });
    sprite(g, a, plano, "village-lamppost-32", 394, 266, 1.25, { sombra: false });
  }
  if (salon >= 5) {
    sprite(g, a, plano, "village-market-stall", 420, 284, 1.15, { sombra: false });
    sprite(g, a, plano, "village-bench", 294, 282, 1.1, { sombra: false });
  }
  if (salon >= 9) {
    sprite(g, a, plano, "village-flag", 360, 166, 1.2, { sombra: false });
    sprite(g, a, plano, "village-bush", 315, 276, 1.5, { sombra: false });
    sprite(g, a, plano, "village-bush", 405, 276, 1.5, { sombra: false });
  }
  if (salon >= 17) sprite(g, a, plano, "village-cobblestone-32", 360, 310, 2.3, { sombra: false, bloquea: false });

  const biblioteca = n("biblioteca");
  if (biblioteca > 0) {
    sprite(g, a, plano, biblioteca >= 25 ? "village-church" : biblioteca >= 9 ? "village-tavern" : "village-shop", 210, 206, biblioteca >= 9 ? 1.5 : 1.2);
    if (biblioteca >= 5) {
      sprite(g, a, plano, "village-sign", 239, 188, 1, { sombra: false });
      sprite(g, a, plano, "village-lamppost-32", 180, 210, 0.9, { sombra: false });
    }
    if (biblioteca >= 17) {
      sprite(g, a, plano, "village-bench", 208, 218, 1.15, { sombra: false });
      sprite(g, a, plano, "village-flower-bed", 238, 225, 1, { sombra: false });
    }
  }

  const cuartel = n("cuartel");
  if (cuartel > 0) {
    sprite(g, a, plano, cuartel >= 25 ? "village-tavern" : cuartel >= 9 ? "village-stable" : "village-cottage-a", 504, 206, cuartel >= 9 ? 1.5 : 1.2);
    if (cuartel >= 3) {
      sprite(g, a, plano, "village-sign", 532, 186, 1, { sombra: false });
      sprite(g, a, plano, "village-crate-32", 478, 216, 1.1, { sombra: false });
    }
    if (cuartel >= 5) {
      sprite(g, a, plano, "village-scarecrow", 548, 224, 1.2, { sombra: false });
      sprite(g, a, plano, "village-cart", 464, 230, 1.2, { sombra: false });
    }
    if (cuartel >= 17) {
      dibujarTorreMadera(g, 540, 188, cuartel);
      sprite(g, a, plano, "village-flag", 492, 168, 1.2, { sombra: false });
    }
  }

  const herreria = n("herreria");
  if (herreria > 0) {
    sprite(g, a, plano, "village-blacksmith", 504, 316, herreria >= 9 ? 1.65 : 1.25);
    const frame = Math.floor(t / 130) % 5;
    plano.dibujables.push({ y: 320, dibujar: () => {
      if (a.fire) g.drawImage(a.fire, frame * 32, 0, 32, 32, 536, 296, 32 + (herreria >= 9 ? 8 : 0), 32 + (herreria >= 9 ? 8 : 0));
      if (herreria >= 5) dibujarAntorcha(g, 496, 300, t);
    } });
    plano.bloques.push({ x: 540, y: 308, w: 24, h: 18 });
    if (herreria >= 3) sprite(g, a, plano, "village-crate-32", 480, 330, 1.1, { sombra: false });
    if (herreria >= 5) sprite(g, a, plano, "village-barrel", 550, 337, 1.15);
    if (herreria >= 17) sprite(g, a, plano, "village-cart", 470, 350, 1.25, { sombra: false });
  }

  const establos = n("establos");
  if (establos > 0) {
    sprite(g, a, plano, establos >= 9 ? "village-barn" : "village-stable", 214, 326, establos >= 9 ? 1.55 : 1.2);
    if (establos >= 3) sprite(g, a, plano, "village-haystack", 248, 336, 1.2, { sombra: false });
    if (establos >= 5) {
      sprite(g, a, plano, "village-cart", 170, 340, 1.35, { sombra: false });
      sprite(g, a, plano, "village-barrel", 255, 325, 1.15);
    }
    if (establos >= 17) {
      sprite(g, a, plano, "village-flag", 214, 278, 1.1, { sombra: false });
      sprite(g, a, plano, "village-fence-section", 164, 346, 1.2, { sombra: false });
    }
  }

  const almacen = n("almacen");
  if (almacen > 0) {
    sprite(g, a, plano, almacen >= 17 ? "village-barn" : almacen >= 9 ? "village-tavern" : "village-shop", 268, 372, almacen >= 9 ? 1.5 : 1.2);
    sprite(g, a, plano, "village-barrel", 300, 372, 1.1, { bloquea: true });
    sprite(g, a, plano, "village-crate-32", 240, 396, 1.05, { sombra: false });
    if (almacen >= 3) {
      sprite(g, a, plano, "village-haystack", 226, 372, 1.1, { sombra: false });
      sprite(g, a, plano, "village-crate-32", 315, 388, 1.05, { sombra: false });
    }
    if (almacen >= 5) {
      sprite(g, a, plano, "village-market-stall", 250, 410, 1.1, { sombra: false });
      sprite(g, a, plano, "village-barrel", 285, 406, 1.1);
    }
  }
  if (establos >= 17) sprite(g, a, plano, "village-cart", 150, 340, 1, { sombra: false });
  jardin(g, a, plano, n("jardines"), 196, 270, 54, 26);
  estandartesAldea(g, plano, d, t, n("estandartes"), 168, 150);
}

function jardin(g: CanvasRenderingContext2D, a: FortalezaAssets, plano: Plano, nivel: number, cx: number, base: number, rx: number, ry: number) {
  if (nivel <= 0) return;
  sprite(g, a, plano, "village-well-32", cx, base);
  const flores = Math.min(8, 2 + Math.floor(nivel / 4));
  for (let i = 0; i < flores; i++) {
    const ang = i * Math.PI * 2 / flores;
    sprite(g, a, plano, "village-flower-bed", Math.round(cx + Math.cos(ang) * rx), Math.round(base - 8 + Math.sin(ang) * ry), 1, { sombra: false, bloquea: false });
  }
  if (nivel >= 3) {
    sprite(g, a, plano, "village-hedge-tile", cx - rx - 12, base - 4, 1.1, { sombra: false, bloquea: false });
    sprite(g, a, plano, "village-hedge-tile", cx + rx + 12, base - 4, 1.1, { sombra: false, bloquea: false });
  }
  if (nivel >= 5) {
    sprite(g, a, plano, "village-lamppost-32", cx - rx - 18, base - 25, 1, { sombra: false });
    sprite(g, a, plano, "village-lamppost-32", cx + rx + 18, base - 25, 1, { sombra: false });
  }
  if (nivel >= 9) {
    sprite(g, a, plano, "village-bush", cx - rx - 22, base + 14, 1.25, { sombra: false });
    sprite(g, a, plano, "village-bush", cx + rx + 22, base + 14, 1.25, { sombra: false });
  }
  if (nivel >= 17) {
    sprite(g, a, plano, "village-bench", cx - rx - 4, base - 22, 1.25, { sombra: false });
    sprite(g, a, plano, "village-bench", cx + rx + 4, base - 22, 1.25, { sombra: false });
  }
}

function estandartesAldea(g: CanvasRenderingContext2D, plano: Plano, d: FortalezaDatos, t: number, nivel: number, x0: number, base: number) {
  if (nivel <= 0) return;
  const total = Math.min(6, 1 + Math.floor(nivel / 4));
  for (let i = 0; i < total; i++) {
    const x = x0 + i * 62;
    plano.bloques.push({ x: x - 1, y: base - 6, w: 6, h: 6 });
    plano.dibujables.push({ y: base, dibujar: () => drawBanner(g, x, base, d.color, d.estandarte, t / 180 + i) });
  }
}

/* ───────────── Etapas 3 a 5: castillo de piedra por capas ───────────── */

type Capas = Record<string, HTMLCanvasElement>;
const capasCache = new WeakMap<HTMLImageElement, Capas>();

/** Recorta la imagen de estructura en un lienzo por sector y por patio, para dibujar solo lo que ya se construyó. */
function capasDeEstructura(img: HTMLImageElement, mapa: MapaCapas): Capas {
  const hecho = capasCache.get(img);
  if (hecho) return hecho;
  const celdasPor: Record<string, [number, number][]> = { ...mapa.sectores };
  mapa.patios.forEach((p, i) => { celdasPor["patio" + i] = p.celdas; });
  const out: Capas = {};
  for (const [capa, celdas] of Object.entries(celdasPor)) {
    const c = document.createElement("canvas");
    c.width = mapa.cols * CELDA;
    c.height = mapa.filas * CELDA;
    const x = c.getContext("2d");
    if (x) {
      x.imageSmoothingEnabled = false;
      for (const [cx, cy] of celdas) x.drawImage(img, cx * CELDA, cy * CELDA, CELDA, CELDA, cx * CELDA, cy * CELDA, CELDA, CELDA);
    }
    out[capa] = c;
  }
  capasCache.set(img, out);
  return out;
}

function sectorDeCelda(mapa: MapaCapas, cx: number, cy: number): Sector | null {
  for (const s of SECTORES) if (mapa.sectores[s].some(([x, y]) => x === cx && y === cy)) return s;
  return null;
}

function sueloPatio(g: CanvasRenderingContext2D, a: FortalezaAssets, patio: MapaCapas["patios"][number]) {
  const tierra = asset(a, "village-dirt-path-32");
  g.fillStyle = "#8d6a3f";
  for (const [cx, cy] of [...patio.celdas, ...patio.borde]) {
    if (tierra) g.drawImage(tierra, (cx * CELDA) % 32, (cy * CELDA) % 32, CELDA, CELDA, cx * CELDA, cy * CELDA, CELDA, CELDA);
    else g.fillRect(cx * CELDA, cy * CELDA, CELDA, CELDA);
  }
}

/** Edificios del pueblo fuera de las murallas, en el patio oeste: caben todos y no pisan el castillo. */
function edificiosPueblo(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, t: number, plano: Plano) {
  const n = (k: string) => nivelDe(d, k);
  const salon = n("salon");
  sprite(g, a, plano, salon >= 25 ? "village-church" : salon >= 17 ? "village-tavern" : salon >= 9 ? "village-tavern" : salon >= 5 ? "village-cottage-a" : "village-cottage-a", 64, 118, salon >= 9 ? 1.65 : 1.25);
  if (salon >= 3) {
    sprite(g, a, plano, "village-lamppost-32", 42, 116, 1, { sombra: false });
    sprite(g, a, plano, "village-lamppost-32", 88, 116, 1, { sombra: false });
  }
  if (salon >= 5) {
    sprite(g, a, plano, "village-market-stall", 100, 140, 1, { sombra: false });
    sprite(g, a, plano, "village-bench", 28, 140, 1, { sombra: false });
  }
  if (salon >= 9) {
    sprite(g, a, plano, "village-flag", 64, 60, 1, { sombra: false });
    sprite(g, a, plano, "village-bush", 34, 142, 1, { sombra: false });
    sprite(g, a, plano, "village-bush", 92, 142, 1, { sombra: false });
  }
  if (salon >= 17) sprite(g, a, plano, "village-cobblestone-32", 64, 166, 1.6, { sombra: false, bloquea: false });

  const cuartel = n("cuartel");
  if (cuartel > 0) {
    sprite(g, a, plano, cuartel >= 25 ? "village-tavern" : cuartel >= 9 ? "village-stable" : "village-cottage-b", 150, 118, cuartel >= 9 ? 1.45 : 1.15);
    if (cuartel >= 3) {
      sprite(g, a, plano, "village-sign", 176, 100, 0.9, { sombra: false });
      sprite(g, a, plano, "village-crate-32", 128, 128, 1, { sombra: false });
    }
    if (cuartel >= 5) {
      sprite(g, a, plano, "village-scarecrow", 190, 144, 1, { sombra: false });
      sprite(g, a, plano, "village-cart", 122, 146, 1, { sombra: false });
    }
    if (cuartel >= 17) {
      dibujarTorreMadera(g, 184, 106, cuartel);
      sprite(g, a, plano, "village-flag", 148, 78, 1, { sombra: false });
    }
  }

  const biblioteca = n("biblioteca");
  if (biblioteca > 0) {
    sprite(g, a, plano, biblioteca >= 25 ? "village-church" : biblioteca >= 9 ? "village-tavern" : "village-shop", 64, 208, biblioteca >= 9 ? 1.35 : 1.1);
    if (biblioteca >= 5) {
      sprite(g, a, plano, "village-sign", 90, 190, 0.9, { sombra: false });
      sprite(g, a, plano, "village-lamppost-32", 32, 212, 0.9, { sombra: false });
    }
    if (biblioteca >= 17) {
      sprite(g, a, plano, "village-bench", 36, 222, 1, { sombra: false });
      sprite(g, a, plano, "village-flower-bed", 94, 225, 1, { sombra: false });
    }
  }

  const herreria = n("herreria");
  if (herreria > 0) {
    sprite(g, a, plano, "village-blacksmith", 150, 208, herreria >= 9 ? 1.5 : 1.15);
    const frame = Math.floor(t / 130) % 5;
    plano.dibujables.push({ y: 212, dibujar: () => {
      if (a.fire) g.drawImage(a.fire, frame * 32, 0, 32, 32, 176, 186, herreria >= 9 ? 40 : 32, herreria >= 9 ? 40 : 32);
      if (herreria >= 5) dibujarAntorcha(g, 140, 194, t);
    } });
    plano.bloques.push({ x: 180, y: 198, w: 24, h: 18 });
    if (herreria >= 3) sprite(g, a, plano, "village-crate-32", 126, 228, 1, { sombra: false });
    if (herreria >= 5) sprite(g, a, plano, "village-barrel", 182, 236, 1, { sombra: false });
    if (herreria >= 17) sprite(g, a, plano, "village-cart", 124, 244, 1, { sombra: false });
  }

  const establos = n("establos");
  if (establos > 0) {
    sprite(g, a, plano, establos >= 9 ? "village-barn" : "village-stable", 66, 298, establos >= 9 ? 1.45 : 1.15);
    if (establos >= 3) sprite(g, a, plano, "village-haystack", 98, 304, 1, { sombra: false });
    if (establos >= 5) {
      sprite(g, a, plano, "village-cart", 30, 318, 1.1, { sombra: false });
      sprite(g, a, plano, "village-barrel", 104, 294, 1, { sombra: false });
    }
    if (establos >= 17) {
      sprite(g, a, plano, "village-flag", 66, 264, 1, { sombra: false });
      sprite(g, a, plano, "village-fence-section", 24, 330, 1, { sombra: false });
    }
  }

  const almacen = n("almacen");
  if (almacen > 0) {
    sprite(g, a, plano, almacen >= 17 ? "village-barn" : almacen >= 9 ? "village-tavern" : "village-shop", 152, 298, almacen >= 9 ? 1.45 : 1.15);
    sprite(g, a, plano, "village-barrel", 186, 300, 1, { bloquea: true });
    sprite(g, a, plano, "village-crate-32", 124, 322, 1, { sombra: false });
    if (almacen >= 3) {
      sprite(g, a, plano, "village-haystack", 126, 294, 1, { sombra: false });
      sprite(g, a, plano, "village-crate-32", 184, 324, 1, { sombra: false });
    }
    if (almacen >= 5) {
      sprite(g, a, plano, "village-market-stall", 150, 344, 1, { sombra: false });
      sprite(g, a, plano, "village-barrel", 104, 320, 1, { sombra: false });
    }
  }
  if (establos >= 17) sprite(g, a, plano, "village-cart", 40, 350, 1, { sombra: false });
  jardin(g, a, plano, n("jardines"), 112, 392, 56, 24);
  estandartesCastillo(g, plano, d, t, n("estandartes"));
}
function estandartesCastillo(g: CanvasRenderingContext2D, plano: Plano, d: FortalezaDatos, t: number, nivel: number) {
  if (nivel <= 0) return;
  const total = Math.min(6, 1 + Math.floor(nivel / 4));
  for (let i = 0; i < total; i++) {
    const x = 250 + i * 40;
    plano.bloques.push({ x: x - 1, y: 458, w: 6, h: 6 });
    plano.dibujables.push({ y: 464, dibujar: () => drawBanner(g, x, 464, d.color, d.estandarte, t / 180 + i) });
  }
}

function castillo(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, t: number, visibles: Sector[], portonAbierto: boolean) {
  const mapa = a.capas;
  if (!a.estructura || !mapa) return false;
  const capas = capasDeEstructura(a.estructura, mapa);
  g.imageSmoothingEnabled = false;
  for (const i of patiosCerrados(mapa, visibles)) {
    sueloPatio(g, a, mapa.patios[i]);
    g.drawImage(capas["patio" + i], 0, 0);
  }
  // De atrás hacia delante: la plataforma norte queda detrás de las torres y del ala sur.
  for (const s of ["norte", "torreNE", "torreO", "sur"] as Sector[]) if (visibles.includes(s)) g.drawImage(capas[s], 0, 0);
  if (visibles.includes("sur") && a.gate) {
    const nivelPorton = nivelDe(d, "porton");
    const frame = nivelPorton > 0 ? (portonAbierto ? 5 : framePuerta(t, nivelPorton)) : 0;
    drawGate(g, a.gate, mapa.porton[0], mapa.porton[1], frame);
    dibujarRefuerzoPorton(g, nivelPorton, mapa.porton[0], mapa.porton[1] + 5);
  }
  if (a.torch) for (const [x, y] of mapa.antorchas) {
    const s = sectorDeCelda(mapa, Math.floor(x / CELDA), Math.floor(y / CELDA));
    if (s && visibles.includes(s)) drawTorch(g, a.torch, x, y, t + x * 3);
  }
  const nivelMurallas = nivelDe(d, "murallas");
  const nivelTorres = nivelDe(d, "torres");
  if (nivelMurallas >= 8 && nivelTorres > 0) {
    for (const [x, y] of [[132, 175], [588, 175], [132, 374], [588, 374]] as const) {
      dibujarTorreMadera(g, x, y, nivelTorres);
      if (nivelTorres >= 5) {
        g.fillStyle = "#7d8998"; g.fillRect(x - 19, y - 50, 38, 7);
        g.fillStyle = "#c0c7cd"; g.fillRect(x - 19, y - 50, 38, 2);
      }
    }
  }
  if (nivelMurallas >= 16) {
    for (const [x, y] of [[170, 150], [550, 150], [170, 390], [550, 390]] as const) dibujarAntorcha(g, x, y, t);
  }
  if (nivelMurallas >= 28) {
    const flag = asset(a, "village-flag");
    if (flag) for (const [x, y] of [[190, 160], [530, 160], [190, 396], [530, 396]] as const) g.drawImage(flag, x - 8, y - 34, 24, 42);
  }
  if (a.chest && visibles.includes("torreO")) for (const [x, y] of mapa.cofres) g.drawImage(a.chest, 0, 0, 32, 32, x, y, 32, 32);
  if (visibles.includes("norte")) {
    const flag = asset(a, "village-flag");
    if (flag) for (const x of [418, 486]) g.drawImage(flag, x, 66, 16, 32);
  }
  return true;
}

/* ───────────── Soldados ───────────── */

type Patrulla = { ruta: RutaPatrulla; ficha: number; fase: number };
type PlanPatrullas = { rejilla: Rejilla; patrullas: Patrulla[] };
const planesCache = new Map<string, PlanPatrullas>();

type ZonaPatrulla = { semilla: [number, number]; filtro: (x: number, y: number) => boolean; paradas: number; fijas?: [number, number][]; maximo?: number };
function crearPatrullas(rejilla: Rejilla, cantidad: number, zonas: ZonaPatrulla[]): Patrulla[] {
  const out: Patrulla[] = [];
  const validas = zonas.map((z) => ({ z, comp: componenteDe(rejilla, z.semilla), usados: 0 })).filter((v) => v.comp.size > 8 || v.z.fijas);
  if (!validas.length) return out;
  for (let i = 0; i < cantidad; i++) {
    // Reparte entre zonas y respeta el tope de cada una (dos guardias en el portón, no una fila entera).
    const turno = validas.filter((v) => v.usados < (v.z.maximo ?? 99));
    if (!turno.length) break;
    const elegida = turno[i % turno.length];
    elegida.usados++;
    const { z, comp } = elegida;
    const paradas = z.fijas ?? elegirParadas(rejilla, comp, z.filtro, z.paradas, 7919 * (i + 1) + 13);
    const ruta = rutaPatrulla(rejilla, paradas);
    if (ruta && ruta.total >= 2) out.push({ ruta, ficha: i, fase: (i * 0.37) % 1 });
  }
  return out;
}

function soldados(d: FortalezaDatos, rejilla: Rejilla, clave: string, visibles: Sector[], stage: number, mapa: MapaCapas | null): PlanPatrullas {
  const hecho = planesCache.get(clave);
  if (hecho) return hecho;
  const n = (k: string) => nivelDe(d, k);
  const total = Math.max(n("torres"), n("vigia"));
  const cantidad = total <= 0 ? 0 : Math.min(10, 2 + Math.floor(Math.max(0, total - 1) / 5) + Math.floor(n("vigia") / 4));
  let patrullas: Patrulla[] = [];
  if (cantidad > 0 && stage >= 3 && mapa) {
    const zonas: ZonaPatrulla[] = [];
    if (visibles.includes("sur") && n("porton") > 0) zonas.push({ semilla: [28, 27], filtro: () => true, paradas: 2, fijas: [[28, 27], [28, 24]], maximo: 2 });
    if (mapa.patios.length && patiosCerrados(mapa, visibles).includes(0)) zonas.push({ semilla: [28, 13], filtro: () => true, paradas: 5 });
    if (visibles.includes("sur")) zonas.push({ semilla: [30, 19], filtro: (_x, y) => y >= 19 && y <= 20, paradas: 4 });
    zonas.push({ semilla: [28, 28], filtro: (x, y) => y >= 27 && x >= 14 && x <= 44, paradas: 4 });
    patrullas = crearPatrullas(rejilla, cantidad, zonas);
  } else if (cantidad > 0) {
    const libre = ([[14, 14], [30, 14], [22, 22], [8, 8]] as [number, number][]).find(([x, y]) => rejilla.libre[y * rejilla.cols + x] === 1);
    if (libre) patrullas = crearPatrullas(rejilla, cantidad, [{ semilla: libre, filtro: (x, y) => Math.hypot(x * CELDA - 360, y * CELDA - 240) > 70 && Math.hypot(x * CELDA - 360, y * CELDA - 240) < 190, paradas: 4 }]);
  }
  const plan = { rejilla, patrullas };
  if (planesCache.size > 64) planesCache.clear();
  planesCache.set(clave, plan);
  return plan;
}

const VELOCIDAD = 1.7; // celdas por segundo

function dibujarSoldados(g: CanvasRenderingContext2D, a: FortalezaAssets, plano: Plano, plan: PlanPatrullas, t: number): { enPorton: (cx: number, cy: number) => boolean } {
  const posiciones: { x: number; y: number }[] = [];
  for (const p of plan.patrullas) {
    const sheet = a.characters[p.ficha % Math.max(1, a.characters.length)];
    if (!sheet) continue;
    const dist = (t / 1000) * VELOCIDAD + p.fase * p.ruta.total;
    const pos = posicionEnRuta(p.ruta, dist);
    // el cuerpo se dibuja centrado en la celda; los pies quedan en su borde inferior
    const px = (pos.x + 0.5) * CELDA;
    const pie = (pos.y + 0.9) * CELDA;
    posiciones.push({ x: pos.x, y: pos.y });
    const frame = Math.floor(t / 145 + p.ficha * 1.7) % 4;
    const mirar = pos.dx !== 0 ? pos.dx : 1;
    plano.dibujables.push({ y: pie, dibujar: () => drawCharacter(g, sheet.walk, frame, px, pie, mirar) });
  }
  return { enPorton: (cx, cy) => posiciones.some((p) => Math.abs(p.x - cx) < 2.2 && Math.abs(p.y - cy) < 3.2) };
}

/* ───────────── Escena completa ───────────── */

export function drawFortaleza(
  g: CanvasRenderingContext2D,
  a: FortalezaAssets,
  d: FortalezaDatos,
  t: number,
  transparentGround = false,
) {
  const stage = etapaVisualDe(d.niveles);
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, W, H);
  if (!transparentGround) drawGrass(g, a);

  const n = (k: string) => nivelDe(d, k);
  const mapa = a.capas;
  const visibles = a.estructura && mapa && stage >= 3 ? sectoresVisibles(d.niveles) : [];
  const conCastillo = visibles.length > 0 && !!mapa;
  const portonOk = n("porton") > 0;

  // 1) Plano: edificios y objetos con sus huellas, que son también las colisiones.
  const plano: Plano = { dibujables: [], bloques: [] };
  if (conCastillo) edificiosPueblo(g, a, d, t, plano);
  else edificiosAldea(g, a, d, t, plano);
  if (!conCastillo) plano.bloques.push(...bloquesEmpalizada(n("murallas"), n("porton")));

  // 2) Rejilla de colisiones y soldados. El plan depende de la forma de la escena, no del tiempo: se guarda por esa forma.
  const rejilla = conCastillo && mapa
    ? rejillaCastillo(mapa, visibles, { portonPasable: portonOk, bloques: plano.bloques })
    : rejillaAbierta(W / CELDA, H / CELDA, plano.bloques);
  const forma = [conCastillo ? stage : Math.min(stage, 2), visibles.join("+"), portonOk ? 1 : 0, plano.bloques.length,
    ...["murallas", "torres", "vigia", "salon", "cuartel", "biblioteca", "herreria", "establos", "almacen", "jardines", "estandartes"].map(n)].join("|");
  const plan = soldados(d, rejilla, forma, visibles, conCastillo ? stage : Math.min(stage, 2), conCastillo ? mapa : null);
  const guardias = dibujarSoldados(g, a, plano, plan, t);
  const hueco = mapa?.hueco ?? [];
  const portonAbierto = conCastillo && hueco.length
    ? guardias.enPorton(hueco.reduce((s, [x]) => s + x, 0) / hueco.length, hueco.reduce((s, [, y]) => s + y, 0) / hueco.length)
    : guardias.enPorton(PORTON_ALDEA.x / CELDA + 2.5, ANILLO.abajo / CELDA + 1);

  // 3) Dibujo: construcciones fijas del terreno y, encima, todo lo que se ordena por profundidad.
  if (conCastillo) castillo(g, a, d, t, visibles, portonAbierto);
  else {
    empalizada(g, a, n("murallas"), n("porton"), n("torres"), t, portonAbierto);
    if (stage >= 3) fallbackPiedra(g, a, n("porton"));
  }
  plano.dibujables.sort((p, q) => p.y - q.y);
  for (const item of plano.dibujables) item.dibujar();
}

/** Si el arte del castillo no cargó, un muro de piedra sencillo hecho con el kit de la aldea (no con el mapa de Tiled). */
function fallbackPiedra(g: CanvasRenderingContext2D, a: FortalezaAssets, porton: number) {
  const wall = asset(a, "village-stone-wall");
  if (!wall) return;
  const left = 92, right = 628, top = 72, bottom = 400;
  for (let px = left; px < right; px += 32) { g.drawImage(wall, px, top, 32, 16); if (px < 296 || px >= 424) g.drawImage(wall, px, bottom, 32, 16); }
  for (let py = top; py < bottom; py += 32) { g.drawImage(wall, left, py, 16, 32); g.drawImage(wall, right - 16, py, 16, 32); }
  if (porton > 0 && a.gate) drawGate(g, a.gate, 320, 350, 0);
}
