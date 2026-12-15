/**
 * El Inframundo: el segundo mundo, detrás del portal de las ruinas.
 * Ríos de lava, llanuras de ceniza, campos de huesos y obsidiana, una
 * fortaleza y el trono del Rey del Abismo. Usa los mismos tipos de suelo que
 * la selva y después se recolorea (el agua se vuelve lava, el pasto ceniza).
 */
import { CELL, FOOTPRINT, T, TILE, type ObjectKind, type Poi, type SpawnZone, type NpcSpawn, type Terrain, type WorldMap, type WorldObject, type Zone } from "./map";
import { fbm, hash2, makeCanvas, seeded } from "./pixel";

export const INF_W = 96;
export const INF_H = 80;
/** Nivel para cruzar el portal sin pagar, y lo que cuesta despertarlo antes. */
export const PORTAL_LEVEL = 20;
export const PORTAL_PRICE = 1500;

const t2p = (t: number) => t * TILE + TILE / 2;
type Pt = [number, number];

const GATE = { x: 12, y: 40 };
/** Donde aparece el héroe al cruzar. */
export const INF_START = { x: t2p(GATE.x + 1), y: t2p(GATE.y + 3) };
const BONES = { x: 34, y: 16 };
const CRYSTAL = { x: 30, y: 64 };
const FORT = { x: 62, y: 22 };
const MARKET = { x: 50, y: 46 };
const THRONE = { x: 84, y: 54 };
const CRYPT = { x: 15, y: 12 };
const FORGE = { x: 86, y: 72 };

const LAVA: Pt[][] = [
  [[0, 30], [14, 28], [26, 32], [40, 30], [54, 34], [66, 38], [78, 36], [96, 40]],
  [[44, 80], [46, 68], [42, 58], [46, 52]],
  [[70, 0], [72, 10], [76, 18], [74, 28], [78, 36]],
];
const PATHS: Pt[][] = [
  [[GATE.x, GATE.y], [24, 42], [38, 44], [MARKET.x, MARKET.y]],
  [[24, 42], [28, 32], [BONES.x, BONES.y + 3]],
  [[24, 42], [26, 54], [CRYSTAL.x, CRYSTAL.y - 3]],
  [[MARKET.x, MARKET.y], [56, 36], [FORT.x, FORT.y + 4]],
  [[MARKET.x, MARKET.y], [64, 50], [76, 54], [THRONE.x - 4, THRONE.y]],
  [[CRYSTAL.x, CRYSTAL.y], [44, 66], [60, 64], [76, 58]],
  [[BONES.x, BONES.y + 3], [24, 14], [CRYPT.x, CRYPT.y + 4]],
  [[76, 58], [80, 66], [FORGE.x, FORGE.y + 4]],
];

export const INF_ZONES: Zone[] = [
  { id: "inf-puerta", nombre: "Puerta de las Almas", x: t2p(GATE.x), y: t2p(GATE.y), r: 7 * TILE, nivel: "Segura" },
  { id: "inf-ceniza", nombre: "Llanura de Ceniza", x: t2p(38), y: t2p(42), r: 12 * TILE, nivel: "Nivel 18–20" },
  { id: "inf-huesos", nombre: "Osario de los Olvidados", x: t2p(BONES.x), y: t2p(BONES.y), r: 11 * TILE, nivel: "Nivel 19–22" },
  { id: "inf-cristal", nombre: "Grietas de Cristal Negro", x: t2p(CRYSTAL.x), y: t2p(CRYSTAL.y), r: 11 * TILE, nivel: "Nivel 20–23" },
  { id: "inf-mercado", nombre: "Mercado de Almas", x: t2p(MARKET.x), y: t2p(MARKET.y), r: 6 * TILE, nivel: "Segura" },
  { id: "inf-fortaleza", nombre: "Fortaleza del Abismo", x: t2p(FORT.x), y: t2p(FORT.y), r: 12 * TILE, nivel: "Nivel 22–25" },
  { id: "inf-cripta", nombre: "Cripta del Nigromante", x: t2p(CRYPT.x), y: t2p(CRYPT.y), r: 7 * TILE, nivel: "Nivel 23+" },
  { id: "inf-forja", nombre: "Forja Infernal", x: t2p(FORGE.x), y: t2p(FORGE.y), r: 8 * TILE, nivel: "Nivel 25+" },
  { id: "inf-trono", nombre: "Trono del Rey Zarkhul", x: t2p(THRONE.x), y: t2p(THRONE.y), r: 12 * TILE, nivel: "Nivel 24+" },
];
export const INF_SAFE = ["inf-puerta", "inf-mercado"];

function distSeg(px: number, py: number, a: Pt, b: Pt) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  const x = a[0] + t * dx - px;
  const y = a[1] + t * dy - py;
  return { d: Math.hypot(x, y), dx, dy };
}
function distLine(px: number, py: number, line: Pt[]) {
  let best = { d: Infinity, dx: 1, dy: 0 };
  for (let i = 0; i < line.length - 1; i++) {
    const r = distSeg(px, py, line[i], line[i + 1]);
    if (r.d < best.d) best = r;
  }
  return best;
}

export function buildInframundo(seed = 6661): WorldMap {
  const w = INF_W;
  const h = INF_H;
  const ground = new Uint8Array(w * h);
  const set = (x: number, y: number, v: Terrain) => { ground[y * w + x] = v; };
  const at = (x: number, y: number) => ground[y * w + x];
  const random = seeded(seed);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v: Terrain = T.DESERT; // ceniza
      const n = fbm(x / 8, y / 8, seed);
      if (n > 0.58) v = T.PARAMO; // ceniza clara
      if (n < 0.36) v = T.FIELD; // tierra quemada
      const border = Math.min(x, y, w - 1 - x, h - 1 - y);
      if (border < 2 + fbm(x / 5, y / 5, seed + 9) * 3) v = T.STONE;
      // Campos de obsidiana.
      if (Math.hypot(x - FORT.x, (y - FORT.y) * 1.2) < 11 + (fbm(x / 4, y / 4, seed + 3) - 0.5) * 4) v = T.STONE;
      if (Math.hypot(x - THRONE.x, (y - THRONE.y) * 1.1) < 10 + (fbm(x / 4, y / 4, seed + 4) - 0.5) * 4) v = T.STONE;
      if (Math.hypot(x - CRYSTAL.x, y - CRYSTAL.y) < 9 && fbm(x / 3, y / 3, seed + 6) > 0.45) v = T.SWAMP;
      // Lagos de lava.
      const lake = Math.hypot((x - 58) / 7, (y - 66) / 5) - (fbm(x / 4, y / 4, seed + 5) - 0.5) * 0.4;
      if (lake < 1.2) v = T.SAND;
      if (lake < 1) v = T.WATER;
      if (lake < 0.55) v = T.DEEP;
      for (const r of LAVA) {
        const d = distLine(x, y, r).d;
        const width = 1.1 + fbm(x / 5, y / 5, seed + 7) * 0.9;
        if (d < width + 1 && v !== T.WATER && v !== T.DEEP) v = T.SAND;
        if (d < width) v = T.WATER;
        if (d < width * 0.45) v = T.DEEP;
      }
      set(x, y, v);
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = { d: Infinity, dx: 1, dy: 0 };
      for (const line of PATHS) {
        const r = distLine(x, y, line);
        if (r.d < best.d) best = r;
      }
      if (best.d < 0.85 + fbm(x / 4, y / 4, seed + 11) * 0.5) {
        const cur = at(x, y);
        if (cur === T.WATER || cur === T.DEEP) set(x, y, Math.abs(best.dx) >= Math.abs(best.dy) ? T.BRIDGE_H : T.BRIDGE_V);
        else set(x, y, T.PATH);
      }
    }
  }
  const plaza = (cx: number, cy: number, r: number) => {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
      if (Math.hypot(x - cx, y - cy) - (fbm(x / 3, y / 3, seed + 13) - 0.5) * 2 < r) set(x, y, T.STONE);
    }
  };
  plaza(GATE.x, GATE.y, 4);
  plaza(MARKET.x, MARKET.y, 4);
  plaza(CRYPT.x, CRYPT.y + 3, 3.2);
  plaza(FORGE.x, FORGE.y + 3, 3.6);

  const objects: WorldObject[] = [];
  const pois: Poi[] = [];
  const keep: { x: number; y: number; r: number }[] = [];
  let next = 0;
  const add = (kind: ObjectKind, tx: number, ty: number, v = 0, ref?: string, id?: string) => {
    const o: WorldObject = { id: id ?? `inf-${kind}-${next++}`, kind, x: tx * TILE, y: ty * TILE, v, ref };
    objects.push(o);
    return o;
  };
  const reserve = (x: number, y: number, r: number) => keep.push({ x, y, r });

  // Puerta de las Almas: el portal de regreso y una hoguera.
  add("portal", GATE.x - 2.5, GATE.y - 1.5, 0, "mundo-1", "inf-portal");
  pois.push({ id: "inf-portal", kind: "portal", x: (GATE.x - 2.5) * TILE, y: (GATE.y - 1.5) * TILE + 12, r: 40, label: "Volver a El Dorado", ref: "mundo-1" });
  add("fogata", GATE.x + 1, GATE.y + 1.2, 0, "inf-fogata", "inf-fogata");
  pois.push({ id: "inf-fogata", kind: "fogata", x: (GATE.x + 1) * TILE, y: (GATE.y + 1.2) * TILE + 12, r: 44, label: "Hoguera de las Almas", ref: "inframundo" });
  for (const [dx, dy] of [[-3.5, -3], [3.5, -3], [-3.5, 3.4], [3.5, 3.4]]) add("antorcha", GATE.x + dx, GATE.y + dy);
  reserve(GATE.x, GATE.y, 6);

  // Mercado de Almas.
  add("fogata", MARKET.x, MARKET.y + 0.5, 0, "inf-fogata-2", "inf-fogata-2");
  pois.push({ id: "inf-fogata-2", kind: "fogata", x: MARKET.x * TILE, y: (MARKET.y + 0.5) * TILE + 12, r: 44, label: "Brasero del mercado", ref: "inframundo" });
  add("carpa-orco", MARKET.x - 3.5, MARKET.y - 2.5, 0);
  add("carpa-orco", MARKET.x + 3.5, MARKET.y - 2.5, 1);
  add("puesto", MARKET.x, MARKET.y + 3.2, 0);
  for (const [dx, dy] of [[-4.5, 2], [4.5, 2]]) add("farol", MARKET.x + dx, MARKET.y + dy);
  reserve(MARKET.x, MARKET.y, 6);

  // Fortaleza del Abismo (mazmorra con jefe) y el Trono (jefe final).
  add("empalizada", FORT.x - 6, FORT.y + 4);
  for (let i = -5; i <= 5; i += 1.2) { if (Math.abs(i) > 1.4) add("empalizada", FORT.x + i, FORT.y + 4.5, 1); }
  add("cueva", FORT.x, FORT.y, 0, "inf-fortaleza", "inf-fortaleza");
  pois.push({ id: "inf-fortaleza", kind: "fortaleza", x: FORT.x * TILE, y: FORT.y * TILE + 14, r: 46, label: "Fortaleza del Abismo", ref: "inf-fortaleza" });
  for (const dx of [-3, 3]) add("antorcha", FORT.x + dx, FORT.y + 1.5);
  reserve(FORT.x, FORT.y, 6);

  add("templo", THRONE.x, THRONE.y, 1, "inf-trono", "inf-trono");
  pois.push({ id: "inf-trono", kind: "templo", x: THRONE.x * TILE, y: THRONE.y * TILE + 16, r: 60, label: "Trono del Rey Zarkhul", ref: "inf-trono" });
  for (const dx of [-5, -2.5, 2.5, 5]) add("estatua", THRONE.x + dx, THRONE.y + 4.5, Math.abs(dx) > 3 ? 1 : 0);
  reserve(THRONE.x, THRONE.y, 8);

  // Cuevas: la Cripta del Nigromante y la Forja Infernal.
  add("cueva", CRYPT.x, CRYPT.y, 0, "inf-cripta", "inf-cripta");
  pois.push({ id: "inf-cripta", kind: "cueva", x: CRYPT.x * TILE, y: CRYPT.y * TILE + 14, r: 46, label: "Cripta del Nigromante", ref: "inf-cripta" });
  for (const dx of [-3, 3]) { add("antorcha", CRYPT.x + dx, CRYPT.y + 1.5); add("tumba", CRYPT.x + dx * 1.6, CRYPT.y + 3.5, 1); }
  reserve(CRYPT.x, CRYPT.y, 5);
  add("cueva", FORGE.x, FORGE.y, 0, "inf-forja", "inf-forja");
  pois.push({ id: "inf-forja", kind: "cueva", x: FORGE.x * TILE, y: FORGE.y * TILE + 14, r: 46, label: "Forja Infernal", ref: "inf-forja" });
  for (const dx of [-3.5, 3.5]) add("fogata", FORGE.x + dx, FORGE.y + 2);
  add("cristal", FORGE.x - 5, FORGE.y + 4, 2);
  add("cristal", FORGE.x + 5, FORGE.y + 4, 1);
  reserve(FORGE.x, FORGE.y, 6);

  // Osario: huesos, tumbas y pilares rotos.
  const rb = seeded(seed + 21);
  for (let i = 0; i < 30; i++) {
    const a = rb() * Math.PI * 2;
    const r = 2 + rb() * 8;
    add(rb() < 0.5 ? "huesos" : rb() < 0.6 ? "tumba" : "pilar", BONES.x + Math.cos(a) * r, BONES.y + Math.sin(a) * r * 0.8, Math.floor(rb() * 3));
  }
  // Grietas de cristal.
  for (let i = 0; i < 22; i++) {
    const a = rb() * Math.PI * 2;
    const r = 2 + rb() * 7;
    add("cristal", CRYSTAL.x + Math.cos(a) * r, CRYSTAL.y + Math.sin(a) * r * 0.8, Math.floor(rb() * 3));
  }

  // Cofres y letreros.
  const chests: [string, number, number][] = [["inf-cofre-1", 40, 12], ["inf-cofre-2", 22, 72], ["inf-cofre-3", 90, 20], ["inf-cofre-4", 70, 74]];
  for (const [id, tx, ty] of chests) {
    add("cofre", tx, ty, 0, id, id);
    pois.push({ id, kind: "cofre", x: tx * TILE, y: ty * TILE + 8, r: 26, label: "Cofre infernal", ref: id });
    reserve(tx, ty, 2);
  }
  const signs: [number, number, string][] = [
    [20, 43.6, "→ Mercado de Almas · ↑ Osario · ↓ Grietas de cristal"],
    [56, 40, "↑ Fortaleza del Abismo · → Trono. Nadie ha vuelto del trono."],
    [74, 56.6, "Aquí la niebla no olvida: recuerda todo lo que fallaste."],
  ];
  signs.forEach(([tx, ty, text], i) => {
    add("letrero", tx, ty, 0, text, `inf-letrero-${i}`);
    pois.push({ id: `inf-letrero-${i}`, kind: "letrero", x: tx * TILE, y: ty * TILE + 8, r: 30, label: "Leer", ref: text });
  });

  // Relleno: rocas negras, huesos sueltos y troncos calcinados.
  for (let ty = 2; ty < h - 2; ty += 1) {
    for (let tx = 2; tx < w - 2; tx += 1) {
      const g = at(tx, ty);
      if (g === T.WATER || g === T.DEEP || g === T.PATH || g === T.BRIDGE_H || g === T.BRIDGE_V || g === T.SAND) continue;
      if (keep.some((k) => Math.hypot(tx - k.x, ty - k.y) < k.r)) continue;
      const r = hash2(tx, ty, seed + 55);
      if (r < 0.035) add("roca", tx + random() * 0.6, ty + random() * 0.6, 3);
      else if (r < 0.05) add("huesos", tx + random() * 0.6, ty + random() * 0.6, Math.floor(random() * 3));
      else if (r < 0.058) add("tronco", tx + 0.3, ty + 0.3, 1);
      else if (r < 0.066 && g === T.STONE) add("cristal", tx + 0.3, ty + 0.3, Math.floor(random() * 3));
    }
  }

  const cw = (w * TILE) / CELL;
  const ch = (h * TILE) / CELL;
  const solid = new Uint8Array(cw * ch);
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    const g = at(Math.floor((cx * CELL) / TILE), Math.floor((cy * CELL) / TILE));
    if (g === T.WATER || g === T.DEEP) solid[cy * cw + cx] = 1;
  }
  for (const o of objects) {
    const f = FOOTPRINT[o.kind];
    if (!f) continue;
    for (let cy = Math.max(0, Math.floor((o.y - f[1]) / CELL)); cy <= Math.min(ch - 1, Math.floor((o.y - 1) / CELL)); cy++) {
      for (let cx = Math.max(0, Math.floor((o.x - f[0] / 2) / CELL)); cx <= Math.min(cw - 1, Math.floor((o.x + f[0] / 2 - 1) / CELL)); cx++) solid[cy * cw + cx] = 1;
    }
  }
  for (let cx = 0; cx < cw; cx++) { solid[cx] = 1; solid[(ch - 1) * cw + cx] = 1; }
  for (let cy = 0; cy < ch; cy++) { solid[cy * cw] = 1; solid[cy * cw + cw - 1] = 1; }

  const spawns: SpawnZone[] = [
    { id: "inf-ceniza", species: ["diablillo", "segador"], levels: [18, 20], x: t2p(36), y: t2p(44), r: 7 * TILE, count: 6 },
    { id: "inf-ceniza-sur", species: ["diablillo", "troll"], levels: [18, 21], x: t2p(26), y: t2p(54), r: 5 * TILE, count: 4 },
    { id: "inf-huesos", species: ["segador", "lich"], levels: [19, 22], x: t2p(BONES.x), y: t2p(BONES.y), r: 7 * TILE, count: 6 },
    { id: "inf-cristal", species: ["dracoide", "lich"], levels: [20, 23], x: t2p(CRYSTAL.x), y: t2p(CRYSTAL.y), r: 6 * TILE, count: 5 },
    { id: "inf-fortaleza", species: ["demonio", "troll", "dracoide"], levels: [22, 25], x: t2p(FORT.x), y: t2p(FORT.y + 9), r: 7 * TILE, count: 6 },
    { id: "inf-trono", species: ["demonio", "lich"], levels: [24, 27], x: t2p(THRONE.x - 6), y: t2p(THRONE.y + 9), r: 6 * TILE, count: 5, elite: true },
    { id: "inf-este", species: ["dracoide", "demonio"], levels: [21, 24], x: t2p(84), y: t2p(26), r: 6 * TILE, count: 4 },
    { id: "inf-cripta", species: ["gargola", "hechicero", "segador"], levels: [22, 25], x: t2p(CRYPT.x + 4), y: t2p(CRYPT.y + 9), r: 5 * TILE, count: 5 },
    { id: "inf-forja", species: ["gargola", "troll", "demonio"], levels: [24, 27], x: t2p(FORGE.x - 6), y: t2p(FORGE.y + 2), r: 6 * TILE, count: 5 },
    { id: "inf-norte", species: ["hechicero", "diablillo"], levels: [20, 23], x: t2p(52), y: t2p(10), r: 6 * TILE, count: 4 },
    { id: "inf-lago", species: ["diablillo", "dracoide"], levels: [20, 22], x: t2p(64), y: t2p(60), r: 5 * TILE, count: 4 },
  ];
  const npcs: NpcSpawn[] = [
    { id: "caronte", x: t2p(GATE.x + 2), y: t2p(GATE.y - 2), wander: 20, night: "quieto" },
    { id: "mefisto", x: t2p(MARKET.x - 1), y: t2p(MARKET.y + 1.6), wander: 26, night: "quieto" },
    { id: "alma", x: t2p(BONES.x - 4), y: t2p(BONES.y + 8), wander: 50, night: "quieto" },
    { id: "valkiria", x: t2p(58), y: t2p(32), wander: 120, night: "quieto" },
    { id: "aldric", x: t2p(30), y: t2p(46), wander: 140, night: "quieto" },
    { id: "kira", x: t2p(28), y: t2p(60), wander: 140, night: "quieto" },
    { id: "thorgar", x: t2p(78), y: t2p(62), wander: 140, night: "quieto" },
    { id: "vulkan", x: t2p(FORGE.x + 2), y: t2p(FORGE.y + 5), wander: 24, night: "quieto" },
  ];

  return {
    w, h, ground, solid, cw, ch, objects, pois, spawns, npcs, zones: INF_ZONES, seed,
    start: { ...INF_START },
  };
}

/**
 * Pasa un suelo pintado a paleta infernal: el agua se vuelve lava, el pasto y
 * la arena se vuelven ceniza y obsidiana.
 */
export function infernalize(src: HTMLCanvasElement): HTMLCanvasElement {
  const { canvas, g } = makeCanvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, src.width, src.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const gg = d[i + 1];
    const b = d[i + 2];
    const lum = (r * 0.3 + gg * 0.59 + b * 0.11) / 255;
    if (b > r + 12 && b >= gg - 10) {
      // Lava: de rojo oscuro a amarillo según el brillo del agua.
      const k = Math.min(1, lum * 1.6);
      d[i] = 150 + k * 105;
      d[i + 1] = 30 + k * 170;
      d[i + 2] = 10 + k * 60;
    } else {
      const k = Math.pow(lum, 1.15);
      d[i] = 26 + k * 120 + (r > gg ? 18 : 0);
      d[i + 1] = 14 + k * 62;
      d[i + 2] = 22 + k * 58;
    }
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

/** Fondo de pelea del Inframundo: cielo de brasas, agujas de obsidiana y lava. */
let battleCache: HTMLCanvasElement | null = null;
export function infernoBattle(): HTMLCanvasElement {
  if (battleCache) return battleCache;
  const W = 480;
  const H = 270;
  const FLOOR = 216;
  const { canvas, g } = makeCanvas(W, H);
  const sky = g.createLinearGradient(0, 0, 0, FLOOR);
  sky.addColorStop(0, "#12040a");
  sky.addColorStop(0.6, "#4a0c10");
  sky.addColorStop(1, "#b0301a");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, FLOOR);
  // Luna roja.
  g.fillStyle = "#ff6a3a";
  g.beginPath(); g.arc(360, 56, 22, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffb070";
  g.beginPath(); g.arc(354, 52, 16, 0, Math.PI * 2); g.fill();
  // Agujas de obsidiana (dos capas).
  for (const [base, color, n, hmin] of [[170, "#2a0a14", 9, 60], [200, "#14060a", 12, 40]] as const) {
    for (let i = 0; i < n; i++) {
      const x = (i / n) * W + hash2(i, 1, base) * 30;
      const hh = hmin + hash2(i, 2, base) * 90;
      const ww = 18 + hash2(i, 3, base) * 26;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(x - ww, base + 30); g.lineTo(x - 3, base - hh); g.lineTo(x + 3, base - hh + 6); g.lineTo(x + ww, base + 30);
      g.fill();
    }
  }
  // Suelo de basalto con grietas de lava.
  for (let y = FLOOR; y < H; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x / 14, y / 6, 77);
    const crack = Math.abs(fbm(x / 24, y / 10, 91) - 0.5) < 0.025;
    g.fillStyle = crack ? (hash2(x, y, 3) > 0.4 ? "#ffb03a" : "#ff5a1a") : n > 0.55 ? "#3a1a20" : n > 0.4 ? "#2a1016" : "#1a080c";
    g.fillRect(x, y, 1, 1);
  }
  g.fillStyle = "#ff7a2a";
  g.fillRect(0, FLOOR, W, 2);
  // Brasas.
  for (let i = 0; i < 70; i++) {
    g.fillStyle = hash2(i, 9, 1) > 0.5 ? "#ffd27a" : "#ff6a2a";
    g.fillRect(Math.floor(hash2(i, 7, 1) * W), Math.floor(hash2(i, 8, 1) * FLOOR), 1, 1);
  }
  battleCache = canvas;
  return canvas;
}

/** Cuevas del Inframundo: los interiores de siempre, pasados por el fuego. */
const caveCache = new Map<string, HTMLCanvasElement>();
export function infernoCave(base: HTMLCanvasElement, key: string): HTMLCanvasElement {
  let c = caveCache.get(key);
  if (!c) { c = infernalize(base); caveCache.set(key, c); }
  return c;
}
