import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function hasPdfLib() {
  try {
    require.resolve("pdf-lib");
    return true;
  } catch {
    return false;
  }
}

if (hasPdfLib()) {
  console.log("[Creator Drive] pdf-lib está instalado.");
  process.exit(0);
}

console.warn(
  "[Creator Drive] Falta pdf-lib en node_modules. Sincronizando las dependencias declaradas en package.json y package-lock.json…",
);

const command = process.platform === "win32" ? "npm.cmd" : "npm";
const result = spawnSync(
  command,
  ["install", "--no-audit", "--no-fund", "--prefer-offline"],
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

if (result.status !== 0 || !hasPdfLib()) {
  console.error(
    "[Creator Drive] pdf-lib sigue sin estar disponible. Ejecuta manualmente: npm install pdf-lib@1.17.1",
  );
  process.exit(result.status ?? 1);
}

// Turbopack may retain the earlier failed module-resolution result.
rmSync(".next", { recursive: true, force: true });

console.log("[Creator Drive] pdf-lib quedó instalado y la caché de Next.js fue limpiada.");
