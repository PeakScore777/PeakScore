#!/usr/bin/env node
/**
 * OMEGAX · UNA IMAGEN DESDE UNA FICHA JSON, la misma que escribe la clase (lib/ai/omegax-image-spec.ts).
 *   npm run imagen -- scripts/ilustraciones/fichas/rojas-pinilla-1953.json            pinta la ficha (escena: Klein 4B; una sola figura: Klein 9B)
 *   npm run imagen -- <ficha.json> --ver                                               muestra el JSON que recibiría el modelo, sin gastar nada
 *   npm run imagen -- <ficha.json> --prosa | --modelo klein4b | --otra
 *   npm run imagen -- --guardadas                                                      saca las imágenes que la clase ya generó y guardó (no gasta nada)
 * La imagen queda en ilustraciones-originales/<ficha>.png (o .jpg, según lo que mande el modelo). Las claves se leen de .env.local y nunca se imprimen.
 * Pide Node 22.18 o más (lee los .ts directamente).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { MODELOS, leerEnv, neuronas, pintar } from "./omegax-ilustraciones.mjs";

const EXTENSION = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** Las que la clase pagó y descartó por no ser PNG también están aquí. */
async function guardadas(imageInfo) {
  const de = ".omegax-ilustraciones", a = "ilustraciones-originales/guardadas", archivos = existsSync(de) ? readdirSync(de).filter((f) => f.endsWith(".json")) : [];
  if (!archivos.length) return console.log("No hay imágenes guardadas todavía.");
  mkdirSync(a, { recursive: true });
  for (const f of archivos) {
    const { image, model } = JSON.parse(readFileSync(path.join(de, f), "utf8")), bytes = Buffer.from(image, "base64"), info = imageInfo(bytes);
    if (!info) { console.log(`❌ ${f}: no es una imagen (${bytes.length} bytes, empieza por ${bytes.subarray(0, 12).toString("hex")})`); continue; }
    const destino = `${a}/${f.slice(0, 10)}.${EXTENSION[info.mime]}`; writeFileSync(destino, bytes);
    console.log(`✅ ${destino}  ${info.mime} ${info.width}×${info.height}  ${model}`);
  }
}

async function main(args) {
  const { imageInfo } = await import("../lib/ai/omegax-art-direction.ts");
  if (args.includes("--guardadas")) return guardadas(imageInfo);
  const quita = (n) => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1]; }, marca = (n) => { const i = args.indexOf(n); if (i < 0) return false; args.splice(i, 1); return true; };
  const pedido = quita("--modelo"), prosa = marca("--prosa"), ver = marca("--ver"), otra = marca("--otra"), archivo = args[0];
  if (!archivo) throw new Error("Falta la ficha. Ejemplo: npm run imagen -- scripts/ilustraciones/fichas/rojas-pinilla-1953.json");
  const { compileSpec, sanitizeImageSpec } = await import("../lib/ai/omegax-image-spec.ts");
  const { loadCharacterReferences } = await import("../lib/ai/omegax-referencias-personajes.ts");
  const spec = sanitizeImageSpec(JSON.parse(readFileSync(archivo, "utf8")));
  if (!spec) throw new Error("La ficha no es válida: necesita moment, setting.place y al menos un sujeto con who y position.");
  const modelo = pedido ?? (spec.framing === "subject" ? "klein9b" : "klein4b");
  if (!MODELOS[modelo]) throw new Error("Modelo no permitido. Usa klein9b o klein4b.");
  const { refs, indices } = await loadCharacterReferences(spec);
  const prompt = compileSpec(spec, { format: prosa ? "prose" : "json", references: indices });
  if (ver) return console.log(prompt + `\n\n(${prompt.length} caracteres, ${refs.length} foto(s) de referencia)`);
  const env = { ...leerEnv([".env", ".env.local"].filter((f) => existsSync(f)).map((f) => readFileSync(f, "utf8"))), ...process.env };
  const ancho = 1152, alto = 864, nombre = path.basename(archivo, ".json");
  console.log(`Pintando ${nombre} con ${modelo} (≈${neuronas(modelo, refs.length)} neuronas de las 10 000 gratis de hoy)…`);
  const img = await pintar({ env, modelo, prompt, semilla: otra ? 1 + Math.floor(Math.random() * 99999) : 1953, referencias: refs, ancho, alto });
  const info = imageInfo(img); if (!info) throw new Error("Lo que respondió el modelo no es una imagen.");
  const destino = `ilustraciones-originales/${nombre}.${EXTENSION[info.mime]}`;
  mkdirSync("ilustraciones-originales", { recursive: true }); writeFileSync(destino, img);
  console.log(`✅ Lista: ${destino}. Mírala y mándame una captura para ajustar la ficha.`);
}
if (process.argv[1]?.endsWith("omegax-imagen.mjs")) main(process.argv.slice(2)).catch((e) => { console.error("❌ " + e.message); process.exit(1); });
