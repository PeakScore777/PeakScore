// Posición de cada pieza en cada instante de la mitosis: la secuencia 3D usa la misma geometría que nombra y señala el tablero.
import { writeFileSync } from "node:fs";
const { mitosisAt } = await import("../../lib/ai/drawing/scenes/mitosis.ts");
const out = {}; for (const plant of [false, true]) out[plant ? "vegetal" : "animal"] = Array.from({ length: 49 }, (_, i) => { const s = mitosisAt(i / 8, plant); return { t: i / 8, o: Object.fromEntries(s.objects.map((o) => [o.id, { h: o.hull, k: o.strokes.map((x) => [x.k, x.w ?? 0, x.o ?? 1, x.k === "line" && /huso/.test(o.id) ? x.d : ""]) }])) }; });
writeFileSync("/tmp/mitosis.json", JSON.stringify(out));
