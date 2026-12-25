import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Demo externa del editor: no forma parte de la aplicación PeakScore.
    "react-image-editor/apps/demo/**",
    "assets-source/**",
    // Tiled uses the .tsx extension for XML tileset definitions, not React/TypeScript source.
    "public/assets/clans/medieval/**/*.tsx",
  ]),
]);

export default eslintConfig;
