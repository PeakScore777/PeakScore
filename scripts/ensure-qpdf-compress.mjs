import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const MINIMUM_NODE_MAJOR = 22;

function getNativeBinaryPath() {
  try {
    const entry = require.resolve("qpdf-compress");
    const packageRoot = path.resolve(path.dirname(entry), "..");
    return path.join(packageRoot, "build", "Release", "qpdf_compress.node");
  } catch {
    return null;
  }
}

function hasWorkingInstall() {
  const binaryPath = getNativeBinaryPath();
  return Boolean(binaryPath && existsSync(binaryPath));
}

const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < MINIMUM_NODE_MAJOR) {
  console.error(
    "[Creator Drive] qpdf-compress requiere Node.js 22 o superior. " +
    "Versión actual: " + process.versions.node + ". Actualiza Node y reinstala dependencias.",
  );
  process.exit(1);
}

if (hasWorkingInstall()) {
  console.log("[Creator Drive] qpdf-compress está instalado con su binario nativo.");
  process.exit(0);
}

console.warn(
  "[Creator Drive] Falta el motor nativo de compresión PDF. " +
  "Sincronizando dependencias y binarios…",
);

const command = process.platform === "win32" ? "npm.cmd" : "npm";
const result = spawnSync(
  command,
  ["install", "--no-audit", "--no-fund"],
  {
    cwd: process.cwd(),
    stdio: "inherit",
    shell: process.platform === "win32",
  },
);

if (result.error) {
  console.error("[Creator Drive] No se pudo ejecutar npm install:", result.error.message);
  process.exit(1);
}

if (result.status !== 0 || !hasWorkingInstall()) {
  console.error(
    "[Creator Drive] qpdf-compress no quedó instalado. " +
    "Ejecuta npm install qpdf-compress@0.8.2 y revisa los requisitos de Node 22.",
  );
  process.exit(result.status ?? 1);
}

rmSync(".next", { recursive: true, force: true });
console.log("[Creator Drive] Compresor PDF instalado; caché de Next.js limpiada.");
