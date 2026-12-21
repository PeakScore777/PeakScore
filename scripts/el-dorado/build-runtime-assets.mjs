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

// ---------------------------------------------------------------- Pipoya (16x16): piedra de murallas y portones de las fortalezas
bytes += copy(path.join(SRC, "Pipoya RPG Tileset 16x16/[Base]BaseChip_pipo.png"), path.join(OUT, "tiles", "basechip.png"));
const tiles = { image: "/game/el-dorado/tiles/basechip.png", size: 16 };

// ---------------------------------------------------------------- Créditos y licencias
fs.writeFileSync(path.join(OUT, "CREDITOS.md"), `# Créditos de arte de El Dorado

Estos archivos son una selección de los paquetes originales en \`assets-source/el-dorado/\`,
integrada dentro del juego terminado. No se distribuyen como paquete independiente.

- **Top-Down Animals** — Pixelwright Studio. Licencia en \`assets-source/el-dorado/top-down-animals/LICENSE.txt\`.
  "Animals: Top-Down Animals by Pixelwright Studio".
- **Starter Village** — TheTogi. Licencia en \`assets-source/el-dorado/StarterVillage/LICENSE.txt\`. "Art by TheTogi".
- **Serene Village Revamped** — LimeZu, CC BY 4.0 (atribución obligatoria). Aún no se usa en el juego.
- **Pipoya RPG Tileset 16x16** — Pipoya (piedra, arcos y portones de las fortalezas de clan).
`);

const manifest = { version: 1, fauna, village, tiles };
fs.writeFileSync(path.join(OUT, "manifest.json"), `${JSON.stringify(manifest)}\n`);
console.log(`Animales: ${Object.keys(fauna).length} especies · Granja: ${Object.keys(village.animals).length} · Edificios: ${Object.keys(village.buildings).length} · ${(bytes / 1024).toFixed(0)} KB copiados`);
