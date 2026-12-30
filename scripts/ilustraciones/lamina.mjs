import sharp from "sharp";
/** De una imagen pintada a las capas que dibuja la pizarra: primero la tinta, luego el color de lo que se va nombrando, al final todo. */
export const W = 1500, H = 900;
const px = async (img, channels) => (await img.toColourspace(channels === 1 ? "b-w" : "srgb").raw().toBuffer({ resolveWithObject: true })).data;
/** Papel en los bordes: la imagen se deshace en la pizarra sin dejar rectángulo, con un borde irregular como de acuarela. */
export function borde(x, y) {
  const o = 16 * Math.sin(y / 47 + 1.3 * Math.sin(x / 90)) + 11 * Math.sin(x / 31 + y / 71), d = Math.min(x, W - 1 - x, y, H - 1 - y) + o * Math.min(1, Math.min(x, W - 1 - x, y, H - 1 - y) / 24);
  const t = Math.max(0, Math.min(1, d / 78)); return t * t * (3 - 2 * t);
}
export async function capas(imagen, entrada, cajas) {
  const base = sharp(imagen).resize(W, H, { fit: "cover" }).removeAlpha(), rgb = await px(base.clone(), 3);
  const gris = await px(base.clone().greyscale(), 1), suave = await px(base.clone().greyscale().blur(9), 1), n = W * H, papel = Float32Array.from({ length: n }, (_, i) => borde(i % W, Math.floor(i / W)));
  const guarda = async (alfa, color, peso = 88) => {
    const out = Buffer.alloc(n * 4); let a = W, b = H, c = -1, d = -1;
    for (let i = 0; i < n; i += 1) { const v = Math.round(255 * alfa(i) * papel[i]); if (v > 2) { const x = i % W, y = Math.floor(i / W); if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } const q = color(i); out[i * 4] = q[0]; out[i * 4 + 1] = q[1]; out[i * 4 + 2] = q[2]; out[i * 4 + 3] = v; }
    if (c < a || d < b) return null; const caja = [a, b, c - a + 1, d - b + 1];
    return { caja, webp: await sharp(out, { raw: { width: W, height: H, channels: 4 } }).extract({ left: a, top: b, width: caja[2], height: caja[3] }).webp({ quality: 80, alphaQuality: peso }).toBuffer() };
  };
  const de = (i) => [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]], INK = [58, 44, 38], ultimo = entrada.capas.length - 1, out = [];
  // El primer paso: el dibujo a tinta de toda la escena con una aguada muy leve.
  const tinta = (i) => Math.max(0, Math.min(1, (1 - gris[i] / Math.max(1, suave[i])) * 3.4 - 0.12));
  out.push(await guarda((i) => { const t = tinta(i); return t + (1 - t) * 0.2; }, (i) => { const t = tinta(i), a = t + (1 - t) * 0.2, k = t / a, c = de(i); return [0, 1, 2].map((j) => Math.round(INK[j] * k + c[j] * (1 - k))); }, 45));
  for (let k = 1; k <= ultimo; k += 1) {
    if (k === ultimo) { out.push(await guarda(() => 1, de)); break; }
    const zonas = entrada.capas[k].flatMap((p) => cajas[p] ?? []); if (!zonas.length) { out.push(null); continue; }
    const f = 46, dentro = (i) => { const x = i % W, y = Math.floor(i / W); let m = 0; for (const [zx, zy, zw, zh] of zonas) { const cx = (x - zx - zw / 2) / (zw / 2 + f), cy = (y - zy - zh / 2) / (zh / 2 + f), r = (cx ** 4 + cy ** 4) ** 0.25; m = Math.max(m, Math.max(0, Math.min(1, (1 - r) * Math.min(zw + f, zh + f) / (2 * f)))); } return m * m * (3 - 2 * m); };
    out.push(await guarda(dentro, de));
  }
  return out;
}
/** Respuesta del modelo de visión → cajas en unidades de la lámina. Solo se acepta lo que dice ver y tiene una caja posible. */
export function leerRevision(texto, entrada) {
  let r; try { r = JSON.parse(String(texto).replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch { return null; }
  if (!Array.isArray(r?.parts)) return null; const cajas = {};
  for (const p of r.parts) {
    if (!p?.visible || !Object.hasOwn(entrada.partes, p.id) || !Array.isArray(p.box_2d) || p.box_2d.length !== 4 || !p.box_2d.every((v) => Number.isFinite(v) && v >= 0 && v <= 1000)) continue;
    const [y0, x0, y1, x1] = p.box_2d; if (y1 - y0 < 8 || x1 - x0 < 8) continue;
    cajas[p.id] = [[x0 * W / 1000, y0 * H / 1000, (x1 - x0) * W / 1000, (y1 - y0) * H / 1000].map((v) => Math.round(v * 10) / 10)];
  }
  return { cajas, faltan: entrada.debe.filter((p) => !cajas[p]), avisos: [r.repeated_people && "hay personas repetidas", r.text_in_image && "hay letras en la imagen", r.photo_or_3d && "parece foto o 3D", r.blood && "hay sangre o heridas"].filter(Boolean) };
}
/** La ficha que lee la pizarra (mismo formato que plates.json, con rutas propias). */
export function ficha(clave, entrada, piezas, cajas, extra) {
  // The name goes low in its box: over the coat or the ground, never over a face.
  const partes = {}, anclas = {};
  for (const [p, zonas] of Object.entries(cajas)) { partes[p] = zonas.map(([x, y, w, h]) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 2 * Math.PI; return [x + w / 2 + Math.cos(a) * w / 2, y + h / 2 + Math.sin(a) * h / 2].map((v) => Math.round(v * 10) / 10); })); const [x, y, w, h] = zonas[0]; anclas[p] = [Math.round(x + w / 2), Math.round(y + h * 0.84)]; }
  return { w: W, h: H, pasos: piezas.map((p, i) => (p ? { f: `/omegax/ilustraciones/${clave}-${i}.webp`, b: p.caja } : null)), partes, anclas, ...(entrada.textos ? { textos: entrada.textos } : {}), ...extra };
}
