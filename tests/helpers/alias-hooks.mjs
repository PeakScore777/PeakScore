// Resolves the project's own `lib/ai/omegax-*` modules for tests that load a
// single TypeScript file as a data: URL (where "@/lib/ai/x", "./x" and
// "../lib/ai/x.ts" cannot be resolved), and transpiles them when loaded.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const LIB = new URL("../../lib/ai/", import.meta.url);
const OWN = /^(?:@\/lib\/ai\/|\.\/|(?:\.\.\/)+lib\/ai\/)((?:omegax|orby|icfes)-[a-z0-9-]+)(?:\.ts)?$/;

// The drawing engine lives in its own folder: "@/lib/ai/drawing/x" from anywhere, and "./x" or "../x" between its own files.
const DRAWING = /^@\/lib\/ai\/(drawing\/[a-z0-9/-]+)$|^\.\/(drawing\/[a-z0-9/-]+)$/;

export async function resolve(specifier, context, nextResolve) {
  const drawing = DRAWING.exec(specifier);
  const inside = !drawing && /^\.{1,2}\//.test(specifier) && !specifier.endsWith(".ts") && context.parentURL?.startsWith(LIB.href + "drawing/");
  if (drawing || inside) {
    const url = drawing ? new URL((drawing[1] ?? drawing[2]) + ".ts", LIB) : new URL(specifier + ".ts", context.parentURL);
    if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
  }
  const match = OWN.exec(specifier);
  if (match) {
    const url = new URL(match[1] + ".ts", LIB);
    if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith(LIB.href) && url.endsWith(".ts")) {
    const source = await readFile(fileURLToPath(url), "utf8");
    const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: outputText, shortCircuit: true };
  }
  return nextLoad(url, context);
}
