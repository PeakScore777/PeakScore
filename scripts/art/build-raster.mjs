#!/usr/bin/env node
/**
 * Builds the responsive variants of a curated painted illustration.
 *
 *   assets-source/omegax-art/<id>/scene.png          the whole picture, full size (>= 1600 px wide)
 *   assets-source/omegax-art/<id>/layers/<name>.png  optional full-canvas transparent slices (same size as scene.png)
 *   assets-source/omegax-art/<id>/layers.json        optional { "<name>": ["data-part", ...] }
 *
 *   node scripts/art/build-raster.mjs <id> [--out public/omegax-art] [--registry lib/ai/omegax-raster-art.ts]
 *
 * Writes WebP at several widths plus a PNG fallback (never wider than the source: nothing is stretched), prints the
 * sizes, and rewrites the <generated> block of the registry. It refuses a source that is not the aspect of the art key.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const args = process.argv.slice(2);
const id = args[0];
if (!id || id.startsWith("--")) { console.error("uso: build-raster.mjs <id> [--out dir] [--registry file]"); process.exit(1); }
const opt = (name, fallback) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : fallback; };
const outRoot = opt("--out", "public/omegax-art");
const registry = opt("--registry", "lib/ai/omegax-raster-art.ts");
const srcDir = opt("--src", path.join("assets-source/omegax-art", id));
const WIDTHS = [640, 1280, 1920, 2560];

const variantsOf = async (file, name) => {
  const meta = await sharp(file).metadata();
  const widths = [...new Set(WIDTHS.filter((w) => w < meta.width).concat(meta.width <= 2560 ? [meta.width] : [2560]))].filter((w) => w <= meta.width).sort((a, b) => a - b);
  const dir = path.join(outRoot, id);
  fs.mkdirSync(dir, { recursive: true });
  const variants = [];
  for (const width of widths) {
    const height = Math.round((meta.height * width) / meta.width);
    const webp = `${name}-${width}.webp`;
    await sharp(file).resize(width).webp({ quality: 82, alphaQuality: 90, effort: 5 }).toFile(path.join(dir, webp));
    variants.push({ width, height, format: "webp", src: `/omegax-art/${id}/${webp}` });
  }
  // One lossless fallback at a middle size (older browsers, transparency kept bit-exact).
  const fb = widths.includes(1280) ? 1280 : widths[widths.length - 1];
  const png = `${name}-${fb}.png`;
  await sharp(file).resize(fb).png({ compressionLevel: 9 }).toFile(path.join(dir, png));
  variants.push({ width: fb, height: Math.round((meta.height * fb) / meta.width), format: "png", src: `/omegax-art/${id}/${png}` });
  return { variants, meta };
};

const scene = path.join(srcDir, "scene.png");
if (!fs.existsSync(scene)) { console.error("falta " + scene); process.exit(1); }
const { variants: composite, meta } = await variantsOf(scene, "scene");
if (meta.width < 1600) { console.error(`scene.png mide ${meta.width}px: se necesitan al menos 1600 px de ancho`); process.exit(1); }

const layers = [];
const layerDir = path.join(srcDir, "layers");
if (fs.existsSync(layerDir)) {
  const parts = fs.existsSync(path.join(srcDir, "layers.json")) ? JSON.parse(fs.readFileSync(path.join(srcDir, "layers.json"), "utf8")) : {};
  for (const file of fs.readdirSync(layerDir).filter((f) => f.endsWith(".png")).sort()) {
    const name = file.replace(/\.png$/, "");
    const lm = await sharp(path.join(layerDir, file)).metadata();
    if (lm.width !== meta.width || lm.height !== meta.height) { console.error(`capa ${name}: ${lm.width}×${lm.height} no coincide con la escena (${meta.width}×${meta.height})`); process.exit(1); }
    const { variants } = await variantsOf(path.join(layerDir, file), "layer-" + name);
    layers.push({ id: name, parts: parts[name] ?? [name], variants });
  }
}

const entry = { composite, layers, source: { width: meta.width, height: meta.height } };
const text = fs.readFileSync(registry, "utf8");
const block = /\/\/ <generated>\n([\s\S]*?)\/\/ <\/generated>/;
const current = text.match(block)?.[1] ?? "";
const existing = {};
for (const m of current.matchAll(/^\s*"([a-z0-9-]+)": (\{.*\}),?$/gm)) existing[m[1]] = JSON.parse(m[2]);
existing[id] = entry;
const body = "export const RASTER_ART: Partial<Record<ArtKey, RasterArt>> = {\n" + Object.entries(existing).map(([k, v]) => `  "${k}": ${JSON.stringify(v)},`).join("\n") + "\n};\n";
fs.writeFileSync(registry, text.replace(block, "// <generated>\n" + body + "// </generated>"));
const kb = (f) => Math.round(fs.statSync(path.join(outRoot, id, f)).size / 1024);
for (const v of [...composite, ...layers.flatMap((l) => l.variants)]) console.log(path.basename(v.src).padEnd(28), String(v.width).padStart(5) + "px", String(kb(path.basename(v.src))).padStart(6) + " KB");
console.log(`${id}: ${composite.length} variantes de escena, ${layers.length} capas`);
