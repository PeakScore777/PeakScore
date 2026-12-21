#!/usr/bin/env node
/**
 * Catálogo de recursos en tiempo de ejecución de El Dorado.
 *
 * assets-source/el-dorado/ es la biblioteca original: no se modifica. Este
 * script copia SOLO lo que el juego usa a public/game/el-dorado/ (sin
 * re-escalar: el motor dibuja con nearest-neighbor) y escribe un manifiesto
 * con dimensiones, cuadros, fps, pivotes y velocidades leídos de los metadatos
 * de cada paquete (sheet.json de Top-Down Animals; el catálogo de StarterVillage).
 *
 * Uso: node scripts/el-dorado/build-runtime-assets.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = path.join(ROOT, "assets-source/el-dorado");
const OUT = path.join(ROOT, "public/game/el-dorado");

const copy = (from, to) => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  return fs.statSync(to).size;
};
let bytes = 0;

// ---------------------------------------------------------------- Top-Down Animals (12 especies, 4 direcciones)
const ANIMALS = path.join(SRC, "top-down-animals/animals");
const fauna = {};
for (const species of fs.readdirSync(ANIMALS).sort()) {
  const sheet = JSON.parse(fs.readFileSync(path.join(ANIMALS, species, "sheet.json"), "utf8"));
  bytes += copy(path.join(ANIMALS, species, "sheet.png"), path.join(OUT, "animales", `${species}.png`));
  const anims = {};
  for (const [name, a] of Object.entries(sheet.animations)) {
    anims[name] = {
      rows: a.rows,
      frames: a.frames,
      fps: a.fps,
      loop: Boolean(a.loop),
      ...(a.hold_last ? { holdLast: true } : {}),
      ...(a.speed_px_per_frame ? { speed: a.speed_px_per_frame } : {}),
      ...(a.impact_frames ? { impact: a.impact_frames } : {}),
    };
  }
  fauna[species] = { image: `/game/el-dorado/animales/${species}.png`, fw: sheet.frame_width, fh: sheet.frame_height, pivot: sheet.pivot, anims };
}

// ---------------------------------------------------------------- StarterVillage (32x32): edificios y animales de granja
// El catálogo del paquete trae ancho, alto y número de cuadros de cada archivo.
const catalogHtml = fs.readFileSync(path.join(SRC, "StarterVillage/CATALOG.html"), "utf8");
const entries = new Map();
for (const m of catalogHtml.matchAll(/\{"p":"(32x32\/[^"]+)","w":(\d+),"h":(\d+),"n":(\d+),"c":"([^"]+)"\}/g)) {
  entries.set(m[1], { w: Number(m[2]), h: Number(m[3]), n: Number(m[4]) });
}
const BUILDINGS = [
  "barn", "blacksmith_forge_anim", "chapel", "chapel_night", "fountain_anim", "house_large_blue", "house_large_red",
  "house_small_blue", "house_small_green", "house_small_red", "house_night_red", "inn", "inn_night",
  "market_stall_bread", "market_stall_fruit", "market_stall_green", "shop_bakery", "shop_potions", "shop_smithy_sign",
  "well", "windmill_anim",
];
const village = { buildings: {}, animals: {} };
for (const name of BUILDINGS) {
  const rel = `32x32/buildings/${name}.png`;
  const meta = entries.get(rel);
  if (!meta) throw new Error(`Sin metadatos en el catálogo: ${rel}`);
  bytes += copy(path.join(SRC, "StarterVillage", rel), path.join(OUT, "aldea", `${name}.png`));
  village.buildings[name] = { image: `/game/el-dorado/aldea/${name}.png`, w: meta.w / meta.n, h: meta.h, frames: meta.n };
}
// Animales de granja que Top-Down Animals no tiene (vaca, oveja, cerdo, pato). Solo izquierda/derecha.
for (const species of ["cow", "sheep", "pig", "duck"]) {
  const anims = {};
  for (const anim of ["idle", "walk", "swim"]) {
    for (const side of ["left", "right"]) {
      const rel = `32x32/animals/${species}_${anim}_${side}.png`;
      const meta = entries.get(rel);
      if (!meta) continue;
      bytes += copy(path.join(SRC, "StarterVillage", rel), path.join(OUT, "granja", `${species}_${anim}_${side}.png`));
      anims[anim] ??= { frames: meta.n, fw: meta.w / meta.n, fh: meta.h, sides: {} };
      anims[anim].sides[side] = `/game/el-dorado/granja/${species}_${anim}_${side}.png`;
    }
  }
  village.animals[species] = anims;
}

// ---------------------------------------------------------------- StarterVillage: decoración, cultivos, muebles y animaciones
// Cada archivo es una tira horizontal (n cuadros); el catálogo da ancho total, alto y cuadros.
const FPS = { campfire: 10, lamp_post: 6, chest_open: 8, chimney_smoke: 8, falling_leaves: 8, fireflies: 8, flag_banner: 8, laundry_line: 6, fireplace_anim: 8, candle_anim: 8, stove_anim: 8, wall_clock_anim: 2, door_open_anim: 8 };
const deco = {};
for (const cat of ["nature", "props", "animations", "interior", "farming/crops"]) {
  const dir = path.join(SRC, "StarterVillage/32x32", cat);
  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith(".png")) continue;
    const rel = `32x32/${cat}/${file}`;
    const meta = entries.get(rel);
    if (!meta) continue;
    const name = file.replace(/\.png$/, "");
    const out = `sv/${cat.split("/").pop()}/${name}.png`;
    bytes += copy(path.join(SRC, "StarterVillage", rel), path.join(OUT, out));
    deco[`sv:${name}`] = { image: `/game/el-dorado/${out}`, w: meta.w / meta.n, h: meta.h, frames: meta.n, fps: meta.n > 1 ? FPS[name] ?? 8 : 0 };
  }
}
// Habitantes (12 oficios). Tiras por dirección: idle (4 cuadros, 6 fps) y walk (6 cuadros, 10 fps).
const vecinos = {};
for (const role of fs.readdirSync(path.join(SRC, "StarterVillage/32x32/characters")).sort()) {
  const anims = {};
  for (const anim of ["idle", "walk"]) for (const dir of ["down", "up", "left", "right"]) {
    const rel = `32x32/characters/${role}/${role}_${anim}_${dir}.png`;
    const meta = entries.get(rel);
    if (!meta) continue;
    bytes += copy(path.join(SRC, "StarterVillage", rel), path.join(OUT, "vecinos", `${role}_${anim}_${dir}.png`));
    anims[anim] ??= { fw: meta.w / meta.n, fh: meta.h, frames: meta.n, fps: anim === "walk" ? 10 : 6, dirs: {} };
    anims[anim].dirs[dir] = `/game/el-dorado/vecinos/${role}_${anim}_${dir}.png`;
  }
  if (anims.idle && anims.walk) vecinos[role] = anims;
}

// ---------------------------------------------------------------- Serene Village Revamped (32x32): casas, árboles, rocas y adornos
// La hoja trae los objetos separados por transparencia: se recortan por componentes conexas y
// se guardan sueltos (sin re-escalar). Los árboles en hilera se cortan por columnas medidas a mano.
const sharp = (await import("sharp")).default;
const SR = path.join(SRC, "SERENE_VILLAGE_REVAMPED");
const sheet = sharp(path.join(SR, "Serene_Village_32x32.png")).ensureAlpha();
const { data: px, info } = await sheet.clone().raw().toBuffer({ resolveWithObject: true });
const alpha = (x, y) => px[(y * info.width + x) * 4 + 3];
const comps = (x0, y0, x1, y1) => {
  const seen = new Uint8Array(info.width * info.height);
  const out = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!alpha(x, y) || seen[y * info.width + x]) continue;
    const q = [[x, y]]; seen[y * info.width + x] = 1;
    let bx0 = x, bx1 = x, by0 = y, by1 = y, n = 0;
    while (q.length) {
      const [cx, cy] = q.pop(); n++;
      bx0 = Math.min(bx0, cx); bx1 = Math.max(bx1, cx); by0 = Math.min(by0, cy); by1 = Math.max(by1, cy);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < x0 || ny < y0 || nx >= x1 || ny >= y1 || seen[ny * info.width + nx] || !alpha(nx, ny)) continue;
        seen[ny * info.width + nx] = 1; q.push([nx, ny]);
      }
    }
    out.push({ x: bx0, y: by0, w: bx1 - bx0 + 1, h: by1 - by0 + 1, n });
  }
  return out;
};
const cut = async (name, r) => {
  const out = `serene/${name}.png`;
  fs.mkdirSync(path.join(OUT, "serene"), { recursive: true });
  await sharp(path.join(SR, "Serene_Village_32x32.png")).extract({ left: r.x, top: r.y, width: r.w, height: r.h }).png().toFile(path.join(OUT, out));
  bytes += fs.statSync(path.join(OUT, out)).size;
  deco[`sr:${name}`] = { image: `/game/el-dorado/${out}`, w: r.w, h: r.h, frames: 1, fps: 0 };
};
// Casas: 24 modelos (rojo, verde, azul; pequeñas, grandes, con chimenea). Las componentes grandes de la parte baja.
const casas = comps(0, 680, info.width, info.height).filter((c) => c.w >= 70 && c.h >= 90 && c.w <= 150).sort((a, b) => a.y - b.y || a.x - b.x);
// Color del techo: promedio del tercio superior.
const colorDe = (c) => {
  let r = 0, g = 0, b = 0;
  for (let y = c.y; y < c.y + c.h * 0.3; y++) for (let x = c.x; x < c.x + c.w; x++) {
    const i = (y * info.width + x) * 4;
    if (px[i + 3]) { r += px[i]; g += px[i + 1]; b += px[i + 2]; }
  }
  return r > g && r > b ? "roja" : g > b ? "verde" : "azul";
};
const cuenta = { roja: 0, verde: 0, azul: 0 };
for (const c of casas) { const col = colorDe(c); await cut(`casa_${col}_${++cuenta[col]}`, c); }
// Árboles sueltos (fila 404–480) y arboledas (bloques de varios árboles).
for (const [i, [x0, x1]] of [[290, 350], [352, 414], [416, 480], [482, 546], [548, 600]].entries()) await cut(`arbol_${i + 1}`, { x: x0, y: 400, w: x1 - x0, h: 82 });
for (const [i, r] of [{ x: 288, y: 486, w: 160, h: 90 }, { x: 448, y: 486, w: 160, h: 90 }, { x: 288, y: 584, w: 160, h: 92 }, { x: 448, y: 584, w: 160, h: 92 }].entries()) await cut(`arboleda_${i + 1}`, r);
// Rocas, macetas de flores, buzones y letreros (parte media izquierda de la hoja).
const chicos = comps(0, 456, 260, 680).filter((c) => c.n > 120 && c.w <= 64 && c.h <= 64);
let r = 0;
for (const c of chicos) await cut(`adorno_${++r}`, c);
// Fogata y agua animadas (tiras de 32 px).
for (const [name, file, frames, fps] of [["fogata", "campfire_32x32.png", 4, 8], ["olas", "water_waves_32x32.png", 14, 8]]) {
  const out = `serene/${name}.png`;
  bytes += copy(path.join(SR, "Animated stuff", file), path.join(OUT, out));
  const meta = await sharp(path.join(SR, "Animated stuff", file)).metadata();
  deco[`sr:${name}`] = { image: `/game/el-dorado/${out}`, w: meta.width / frames, h: meta.height, frames, fps };
}

// ---------------------------------------------------------------- Pipoya (16x16): piedra de murallas y portones de las fortalezas
bytes += copy(path.join(SRC, "Pipoya RPG Tileset 16x16/[Base]BaseChip_pipo.png"), path.join(OUT, "tiles", "basechip.png"));
const tiles = { image: "/game/el-dorado/tiles/basechip.png", size: 16 };
// Niebla de Pipoya (texturas de 320×240 que se repiten): bosque, cementerio y páramo.
const niebla = {};
for (const n of [1, 2, 3, 4, 5, 6, 7]) {
  bytes += copy(path.join(SRC, `Pipoya RPG Tileset 16x16/Fog/fog${n}.png`), path.join(OUT, "niebla", `fog${n}.png`));
  niebla[`fog${n}`] = `/game/el-dorado/niebla/fog${n}.png`;
}

// Catálogo para el mapa (lado servidor/sin imágenes): nombre → tamaño del dibujo.
fs.writeFileSync(path.join(ROOT, "lib/game/world/deco-catalog.ts"), `// Generado por scripts/el-dorado/build-runtime-assets.mjs. No editar a mano.\n// Tamaño de cada adorno (px del cuadro) para colocarlo y bloquear su base en el mapa.\nexport const DECO_SIZE: Record<string, [number, number]> = ${JSON.stringify(Object.fromEntries(Object.entries(deco).map(([n, d]) => [n, [d.w, d.h]])))};\n`);

// ---------------------------------------------------------------- Créditos y licencias
fs.writeFileSync(path.join(OUT, "CREDITOS.md"), `# Créditos de arte de El Dorado

Estos archivos son una selección de los paquetes originales en \`assets-source/el-dorado/\`,
integrada dentro del juego terminado. No se distribuyen como paquete independiente.

- **Top-Down Animals** — Pixelwright Studio. Licencia en \`assets-source/el-dorado/top-down-animals/LICENSE.txt\`.
  "Animals: Top-Down Animals by Pixelwright Studio".
- **Starter Village** — TheTogi. Licencia en \`assets-source/el-dorado/StarterVillage/LICENSE.txt\`. "Art by TheTogi".
- **Serene Village Revamped** — LimeZu, Creative Commons Atribución 4.0 Internacional (CC BY 4.0). https://limezu.itch.io/serenevillagerevamped
  "Serene Village Revamped by LimeZu (CC BY 4.0)". Casas, árboles, arboledas, rocas, adornos, fogata y olas (recortados de la hoja de 32 px, sin cambios de color).
- **Pipoya RPG Tileset 16x16** — Pipoya, https://pipoya.itch.io/ . Licencia del autor: uso comercial y personal, se puede editar, no se puede redistribuir ni revender. Piedra y arcos de las fortalezas y niebla ambiental.
`);

const manifest = { version: 2, fauna, village, tiles, deco, vecinos, niebla };
fs.writeFileSync(path.join(OUT, "manifest.json"), `${JSON.stringify(manifest)}\n`);
console.log(`Adornos: ${Object.keys(deco).length} · Vecinos: ${Object.keys(vecinos).length} · Animales: ${Object.keys(fauna).length} especies · Granja: ${Object.keys(village.animals).length} · Edificios: ${Object.keys(village.buildings).length} · ${(bytes / 1024).toFixed(0)} KB copiados`);
