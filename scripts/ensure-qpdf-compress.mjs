import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

function getNativeBinaryPath() {
  try {
    const entry = require.resolve("qpdf-compress");
    const packageRoot = path.resolve(path.dirname(entry), "..");
    return path.join(packageRoot, "build", "Release", "qpdf_compress.node");
  } catch {
    return null;
  }
}

const binaryPath = getNativeBinaryPath();
const available = Boolean(binaryPath && existsSync(binaryPath));

if (available) {
  console.log("[Creator Drive] qpdf-compress está disponible.");
} else {
  console.warn(
    "[Creator Drive] Compresión PDF opcional no disponible. " +
    "PeakScore seguirá iniciando; la validación conserva el PDF original.",
  );
}

// This check is diagnostic-only: it never installs packages, accesses the
// network, mutates dependencies, or deletes the Next.js cache.
process.exit(0);
