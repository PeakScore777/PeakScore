// Lets `node --test` import the pure modules of lib as TypeScript:
// extensionless relative imports resolve to ".ts" and each file is transpiled.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = new URL("../../lib/", import.meta.url);

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/lib/")) {
    const url = new URL(specifier.slice(6) + ".ts", ROOT);
    if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith(ROOT.href) && !/\.[cm]?[jt]s$/.test(specifier)) {
    const url = new URL(specifier + ".ts", context.parentURL);
    if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith(ROOT.href) && url.endsWith(".ts")) {
    const source = await readFile(fileURLToPath(url), "utf8");
    const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }, fileName: fileURLToPath(url) });
    return { format: "module", source: outputText, shortCircuit: true };
  }
  return nextLoad(url, context);
}
