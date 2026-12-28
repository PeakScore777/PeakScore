// Measures real image files for the technical review: node scripts/art/measure-files.mjs <scene> [layer...]
// Prints JSON { sourceWidth, sourceHeight, layers: [{ id, transparentShare, rectangular }] }.
import sharp from "sharp";
import path from "node:path";

const [scene, ...layers] = process.argv.slice(2);
if (!scene) { console.error("uso: measure-files.mjs <escena> [capa...]"); process.exit(1); }

async function alphaStats(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  let clear = 0, minX = width, minY = height, maxX = -1, maxY = -1, opaque = 0;
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const a = data[(y * width + x) * 4 + 3];
    if (a < 8) { clear += 1; continue; }
    opaque += 1;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const box = Math.max(1, (maxX - minX + 1) * (maxY - minY + 1));
  // A crop fills its own bounding box almost entirely; a cut-out leaves holes around the subject.
  return { width, height, transparentShare: clear / (width * height), rectangular: opaque / box > 0.985 };
}

const scenePixels = await sharp(scene).metadata();
const out = { sourceWidth: scenePixels.width, sourceHeight: scenePixels.height, layers: [] };
for (const layer of layers) out.layers.push({ id: path.basename(layer).replace(/\.\w+$/, ""), ...(await alphaStats(layer)) });
console.log(JSON.stringify(out, null, 1));
