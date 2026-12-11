import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const loading = read("../app/explorador/[id]/loading.tsx");
const page = read("../components/aprender/PublishedCreatorContent.tsx");

test("el reproductor conserva el SpiralLoader original de PeakScore y no usa el anillo nuevo", () => {
  assert.ok(loading.includes("const SPIRAL_DOTS = ["));
  assert.ok(loading.includes("function SpiralLoader({ label }: { label: string })"));
  assert.ok(loading.includes('animationDuration: "900ms"'));
  assert.ok(loading.includes('<SpiralLoader label="Cargando vídeo..." />'));
  assert.ok(!loading.includes("border-white/20 bg-white/[.08]"));
  assert.ok(!loading.includes("border-2 border-white/25 border-t-white/80"));
});

test("F5 reserva el reproductor con su proporción final mientras se resuelve el video", () => {
  assert.match(loading, /aria-busy="true"/);
  assert.match(loading, /aria-label="Cargando vídeo y contenido relacionado"/);
  assert.match(loading, /aspect-video w-full overflow-hidden rounded-\[14px\] bg-\[#0b0b0b\]/);
  assert.match(loading, /animate-spin rounded-full border-2/);
  assert.match(page, /aspect-video w-full/);
});

test("el título, canal, acciones y descripción tienen placeholders en su posición final", () => {
  assert.match(loading, /h-6 w-\[min\(72%,620px\)\]/);
  assert.match(loading, /size-10 shrink-0 rounded-full/);
  assert.match(loading, /Channel identity and video actions/);
  assert.match(loading, /View count and description/);
  assert.match(loading, /h-3 w-\[94%\]/);
});

test("la columna derecha reserva siete recomendaciones con las mismas miniaturas reales de PeakScore", () => {
  assert.match(loading, /grid-cols-\[minmax\(0,1fr\)_430px\]/);
  assert.match(page, /xl:grid-cols-\[minmax\(0,1fr\)_430px\]/);
  assert.match(loading, /aria-label="Cargando vídeos recomendados"/);
  assert.match(loading, /Array\.from\(\{ length: 7 \}\)/);
  assert.match(loading, /w-\[142px\]/);
  assert.match(page, /w-\[142px\]/);
  assert.match(loading, /space-y-3/);
});

test("el fallback mantiene la geometría responsive del explorador sin desplazar sus columnas", () => {
  assert.match(loading, /max-w-\[1600px\]/);
  assert.match(loading, /xl:grid-cols-\[minmax\(0,1fr\)_430px\]/);
  assert.match(loading, /aspect-video/);
  assert.match(loading, /sm:px-6/);
});
