#!/usr/bin/env node
/**
 * NOTA: la clase ya NO necesita este script: genera cada imagen de historia completa, de una vez, con la ficha JSON
 * (lib/ai/omegax-image-spec.ts). Esto solo sirve para precargar láminas por capas si algún día se quiere.
 *
 * OMEGAX · ILUSTRACIONES DE HISTORIA con FLUX.2 Klein 9B en Cloudflare Workers AI (cuota diaria gratuita).
 *   npm run ilustraciones -- septima-1948              genera una escena (sin nombre: las que falten, hasta agotar --max, 4)
 *   npm run ilustraciones -- septima-1948 --otra       la vuelve a pintar con otra semilla
 *   npm run ilustraciones -- --modelo klein4b          más barato y menos fino
 *   npm run ilustraciones -- --desde foto.png septima-1948   usa una imagen hecha en otra parte (AI Studio, Leonardo…)
 *   npm run ilustraciones -- --aprobar gaitan-1948     la enseña en clase · --quitar <escena> vuelve a la lámina anterior
 *   npm run ilustraciones -- --ver                     muestra las instrucciones sin gastar nada
 * Las claves se leen de .env.local y nunca se imprimen. Gemini solo MIRA la imagen (dónde está cada cosa); no la crea.
 */
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { CATALOGO, instruccion } from "./ilustraciones/catalogo.mjs";
import { capas, ficha, leerRevision } from "./ilustraciones/lamina.mjs";

export const MODELOS = { klein9b: "@cf/black-forest-labs/flux-2-klein-9b", klein4b: "@cf/black-forest-labs/flux-2-klein-4b" };
const ANCHO = 1520, ALTO = 912, MP = Math.ceil(ANCHO * ALTO / 1_048_576);
export const neuronas = (m, refs) => Math.ceil(m === "klein9b" ? 1363.64 + (MP - 1) * 181.82 + refs * 181.82 : 104.2 * MP + refs * 21.48);
export function leerEnv(textos) { const env = {}; for (const t of textos) for (const l of t.split(/\r?\n/)) { const m = l.trim().match(/^(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*)$/); if (!m) continue; const v = m[2].trim(); env[m[1]] = /^(["']).*\1$/.test(v) ? v.slice(1, -1) : v.replace(/\s+#.*$/, ""); } return env; }

export async function pintar({ env, modelo, prompt, semilla, referencia, referencias, ancho = ANCHO, alto = ALTO, pedir = fetch }) {
  const cuenta = (env.CLOUDFLARE_ACCOUNT_ID ?? "").match(/[a-f0-9]{32}/i)?.[0], token = (env.CLOUDFLARE_API_TOKEN ?? "").replace(/^bearer\s+/i, "").trim();
  if (!cuenta || !token) throw new Error("Faltan CLOUDFLARE_ACCOUNT_ID o CLOUDFLARE_API_TOKEN en .env.local. Compruébalo con: npm run doctor:omegax");
  if (env.PEAKSCORE_CLOUDFLARE_FREE_TIER_CONFIRMED !== "true") throw new Error("PEAKSCORE_CLOUDFLARE_FREE_TIER_CONFIRMED no es true: confirma primero que tu cuenta es Workers Free, para que nada pueda cobrarse.");
  const f = new FormData(); f.set("prompt", prompt); f.set("width", String(ancho)); f.set("height", String(alto)); f.set("seed", String(semilla)); if (referencia) f.set("input_image_0", new Blob([referencia], { type: "image/png" }), "referencia.png"); (referencias ?? []).slice(0, 4).forEach((r, i) => f.set("input_image_" + i, new Blob([r.data], { type: r.mime }), "referencia-" + i + ".png"));
  const r = await pedir(`https://api.cloudflare.com/client/v4/accounts/${cuenta}/ai/run/${MODELOS[modelo]}`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: f, signal: AbortSignal.timeout(120_000) });
  const j = await r.json().catch(() => null), img = j?.result?.image; if (!r.ok || typeof img !== "string") throw new Error(`Cloudflare respondió ${r.status}: ${j?.errors?.[0]?.message ?? "sin imagen"}`);
  return Buffer.from(img, "base64");
}
export async function revisar({ env, imagen, entrada, pedir = fetch }) {
  if (!env.GEMINI_API_KEY || env.PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED !== "true") return null;
  const lista = Object.entries(entrada.partes).map(([id, d]) => `- ${id}: ${d}`).join("\n"), modelo = env.OMEGAX_CLASS_MODEL || "gemini-3.5-flash-lite";
  const text = `This is a classroom history illustration. For each item say whether it is really visible and give its tight box as box_2d [ymin, xmin, ymax, xmax], 0-1000. Be strict: if it is not clearly there, visible is false. Do not identify any person.\n${lista}\nAlso report repeated_people (two foreground people that look like copies), text_in_image, photo_or_3d, blood. Answer only JSON: {"parts":[{"id":"","visible":true,"box_2d":[0,0,0,0]}],"repeated_people":false,"text_in_image":false,"photo_or_3d":false,"blood":false}`;
  const r = await pedir(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, { method: "POST", headers: { "x-goog-api-key": env.GEMINI_API_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/png", data: imagen.toString("base64") } }, { text }] }], generationConfig: { temperature: 0, responseMimeType: "application/json" } }), signal: AbortSignal.timeout(60_000) });
  if (!r.ok) return null; const j = await r.json().catch(() => null); return leerRevision(j?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "", entrada);
}

async function main(args) {
  const quita = (n) => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1]; }, marca = (n) => { const i = args.indexOf(n); if (i < 0) return false; args.splice(i, 1); return true; };
  const sharp = (await import("sharp")).default, FICHAS = "lib/ai/drawing/ilustraciones.ts", DIR = "public/omegax/ilustraciones", ORIG = "ilustraciones-originales";
  const lee = () => (existsSync(FICHAS) ? JSON.parse(readFileSync(FICHAS, "utf8").match(/const ilustraciones = (.*);/)[1]) : {}), escribe = (d) => { mkdirSync("lib/ai/drawing", { recursive: true }); writeFileSync(FICHAS, `/** Written by scripts/omegax-ilustraciones.mjs: the history pictures painted by the image model. Do not edit by hand. */\nconst ilustraciones = ${JSON.stringify(d)};\nexport default ilustraciones;\n`); };
  const aprobar = quita("--aprobar"), quitar = quita("--quitar"), desde = quita("--desde"), modelo = quita("--modelo") ?? "klein9b", max = Number(quita("--max") ?? 4), otra = marca("--otra"), ver = marca("--ver");
  if (aprobar) { const d = lee(); if (!d[aprobar]) throw new Error("No hay ilustración de " + aprobar); d[aprobar].aprobada = true; escribe(d); return console.log("Aprobada: " + aprobar); }
  if (quitar) { const d = lee(); delete d[quitar]; escribe(d); return console.log("Quitada: " + quitar); }
  if (!MODELOS[modelo]) throw new Error("Modelo no permitido. Usa klein9b o klein4b.");
  const mal = args.filter((a) => !CATALOGO[a]); if (mal.length) throw new Error("No conozco: " + mal.join(", ") + ". Escenas: " + Object.keys(CATALOGO).join(", "));
  if (desde && args.length !== 1) throw new Error("--desde necesita el nombre de una sola escena.");
  const lista = args.length ? args : Object.keys(CATALOGO).filter((k) => !lee()[k]).slice(0, max);
  if (ver) { for (const k of lista) console.log(`\n── ${k} ──\n${instruccion(CATALOGO[k])}`); return; }
  const env = { ...leerEnv([".env", ".env.local"].filter((f) => existsSync(f)).map((f) => readFileSync(f, "utf8"))), ...process.env }; mkdirSync(DIR, { recursive: true }); mkdirSync(ORIG, { recursive: true });
  let fallos = 0;
  for (const k of lista) {
    const e = CATALOGO[k], png = `${ORIG}/${k}.png`, antes = lee()[k]?.semilla ?? 0, semilla = otra ? antes + 1 + Math.floor(Math.random() * 9000) : 1948;
    let img;
    if (desde) img = await sharp(desde).resize(ANCHO, ALTO, { fit: "cover" }).png().toBuffer();
    else { const ref = e.referencia && existsSync(`${ORIG}/${e.referencia}.png`) ? await sharp(`${ORIG}/${e.referencia}.png`).resize(500, 300).png().toBuffer() : undefined; console.log(`Pintando ${k} con ${modelo} (≈${neuronas(modelo, ref ? 1 : 0)} neuronas de las 10.000 gratis del día)…`); img = await sharp(await pintar({ env, modelo, prompt: instruccion(e), semilla, referencia: ref })).png().toBuffer(); }
    // El original se guarda siempre: ya se gastó la cuota y es lo que hay que mirar.
    writeFileSync(png, img); const r = await revisar({ env, imagen: img, entrada: e }).catch(() => null);
    if (r && (r.faltan.length || r.avisos.length)) console.log("  ⚠️  " + [r.faltan.length ? "no se ve: " + r.faltan.join(", ") : "", ...r.avisos].filter(Boolean).join("; "));
    if (r && (r.faltan.length || r.avisos.includes("hay sangre o heridas"))) { fallos += 1; console.log(`  ❌ ${k} no se usará en clase. Mírala en ${png} y repite con --otra`); continue; }
    if (!r) console.log("  ⚠️  Sin revisión de Gemini: la imagen entra sin etiquetas ni círculos (no sé dónde está cada cosa).");
    const cajas = r?.cajas ?? {}, piezas = await capas(img, e, cajas); piezas.forEach((p, i) => p && writeFileSync(`${DIR}/${k}-${i}.webp`, p.webp));
    escribe({ ...lee(), [k]: ficha(k, e, piezas, cajas, { modelo: desde ? "importada" : MODELOS[modelo], semilla, version: Date.now().toString(36), ...(e.aprobar ? { aprobada: false } : {}) }) });
    console.log(`  ✅ ${k}: ${Object.keys(cajas).length} zonas con nombre. Original en ${png}` + (e.aprobar ? `\n     Es un retrato: no sale en clase hasta que ejecutes  npm run ilustraciones -- --aprobar ${k}` : ""));
  }
  if (fallos) process.exitCode = 1;
}
if (process.argv[1]?.endsWith("omegax-ilustraciones.mjs")) main(process.argv.slice(2)).catch((e) => { console.error("❌ " + e.message); process.exit(1); });
