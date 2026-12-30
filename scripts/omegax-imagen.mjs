#!/usr/bin/env node
/**
 * OMEGAX · UNA IMAGEN DESDE UNA FICHA JSON, la misma que escribe la clase (lib/ai/omegax-image-spec.ts).
 *   npm run imagen -- scripts/ilustraciones/fichas/rojas-pinilla-1953.json            pinta la ficha con Klein 9B
 *   npm run imagen -- <ficha.json> --ver                                               muestra el JSON que recibiría el modelo, sin gastar nada
 *   npm run imagen -- <ficha.json> --prosa | --modelo klein4b | --otra
 * La imagen queda en ilustraciones-originales/<ficha>.png. Las claves se leen de .env.local y nunca se imprimen.
 * Pide Node 22.18 o más (lee los .ts directamente).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { MODELOS, leerEnv, neuronas, pintar } from "./omegax-ilustraciones.mjs";

async function main(args) {
  const quita = (n) => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1]; }, marca = (n) => { const i = args.indexOf(n); if (i < 0) return false; args.splice(i, 1); return true; };
  const modelo = quita("--modelo") ?? "klein9b", prosa = marca("--prosa"), ver = marca("--ver"), otra = marca("--otra"), archivo = args[0];
  if (!archivo) throw new Error("Falta la ficha. Ejemplo: npm run imagen -- scripts/ilustraciones/fichas/rojas-pinilla-1953.json");
  if (!MODELOS[modelo]) throw new Error("Modelo no permitido. Usa klein9b o klein4b.");
  const { compileSpec, sanitizeImageSpec } = await import("../lib/ai/omegax-image-spec.ts");
  const { loadCharacterReferences } = await import("../lib/ai/omegax-referencias-personajes.ts");
  const spec = sanitizeImageSpec(JSON.parse(readFileSync(archivo, "utf8")));
  if (!spec) throw new Error("La ficha no es válida: necesita moment, setting.place y al menos un sujeto con who y position.");
  const { refs, indices } = await loadCharacterReferences(spec);
  const prompt = compileSpec(spec, { format: prosa ? "prose" : "json", references: indices });
  if (ver) return console.log(prompt + `\n\n(${prompt.length} caracteres, ${refs.length} foto(s) de referencia)`);
  const env = { ...leerEnv([".env", ".env.local"].filter((f) => existsSync(f)).map((f) => readFileSync(f, "utf8"))), ...process.env };
  const ancho = 1152, alto = 864, nombre = path.basename(archivo, ".json"), destino = `ilustraciones-originales/${nombre}.png`;
  console.log(`Pintando ${nombre} con ${modelo} (≈${neuronas(modelo, refs.length)} neuronas de las 10 000 gratis de hoy)…`);
  const img = await pintar({ env, modelo, prompt, semilla: otra ? 1 + Math.floor(Math.random() * 99999) : 1953, referencias: refs, ancho, alto });
  mkdirSync("ilustraciones-originales", { recursive: true }); writeFileSync(destino, img);
  console.log(`✅ Lista: ${destino}. Mírala y mándame una captura para ajustar la ficha.`);
}
if (process.argv[1]?.endsWith("omegax-imagen.mjs")) main(process.argv.slice(2)).catch((e) => { console.error("❌ " + e.message); process.exit(1); });
