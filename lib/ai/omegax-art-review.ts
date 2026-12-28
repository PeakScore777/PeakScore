/**
 * Two-stage review of an OmegaX picture. Passing the first stage never means
 * the picture is good: it means the file is sound. Only a named person looking
 * at the picture can pass the second. Nothing here sets `expert: true` for
 * anyone: that flag stays in the asset registry, edited by hand after a
 * specialist signs.
 */
import { validateAsset, type AssetRecord } from "./omegax-assets";
import type { RasterArt } from "./omegax-assets";

export type Check = { id: string; ok: boolean; detail: string };

/** What the build script measured on the real files (never guessed from the registry). */
export type MeasuredFiles = {
  /** Per layer: share of fully transparent pixels and whether the opaque area is a plain rectangle. */
  layers?: Array<{ id: string; transparentShare: number; rectangular: boolean }>;
  /** Bytes of the variant the first paint uses. */
  firstPaintBytes?: number;
  /** Real resolution of the largest source file. */
  sourceWidth?: number;
  sourceHeight?: number;
};

export const FIRST_PAINT_BUDGET_BYTES = 250 * 1024;
/** A layer that is "cut out" must be mostly empty around its subject; a layer that is a crop is rejected. */
export const MIN_LAYER_TRANSPARENCY = 0.08;

export function technicalReview(asset: AssetRecord, raster: RasterArt | undefined, measured: MeasuredFiles = {}): { passed: boolean; checks: Check[] } {
  const checks: Check[] = [];
  const problems = validateAsset(asset, raster);
  checks.push({ id: "registro-y-licencia", ok: problems.length === 0, detail: problems.join("; ") || "registro, licencia, anclas y variantes válidos" });
  if (asset.format === "raster" || asset.format === "raster-layered") {
    checks.push({ id: "archivo-raster", ok: Boolean(raster), detail: raster ? "archivos declarados" : "sin archivos raster" });
    const sw = measured.sourceWidth ?? 0;
    checks.push({ id: "resolucion-fuente", ok: sw >= 1600, detail: `ancho real de la fuente: ${sw || "no medido"} px (mínimo 1600)` });
    checks.push({ id: "carga-inicial", ok: (measured.firstPaintBytes ?? Infinity) <= FIRST_PAINT_BUDGET_BYTES, detail: `primera carga: ${measured.firstPaintBytes ?? "no medida"} B (máx ${FIRST_PAINT_BUDGET_BYTES})` });
    for (const layer of measured.layers ?? []) {
      checks.push({ id: "capa-" + layer.id, ok: !layer.rectangular && layer.transparentShare >= MIN_LAYER_TRANSPARENCY, detail: `transparencia ${(layer.transparentShare * 100).toFixed(1)} %, ${layer.rectangular ? "recorte rectangular" : "silueta real"}` });
    }
    if (asset.format === "raster-layered" && !(measured.layers ?? []).length) checks.push({ id: "capas-medidas", ok: false, detail: "capas sin medir" });
  } else {
    checks.push({ id: "formato-vectorial", ok: true, detail: "vectorial: sin archivos raster que medir" });
  }
  return { passed: checks.every((check) => check.ok), checks };
}

export const VISUAL_CHECKS = [
  "se-reconoce-el-tema",
  "riqueza-visual",
  "composicion",
  "proporciones",
  "sin-deformaciones",
  "sin-cortes",
  "sin-texto-ilegible",
  "sin-detalles-aleatorios",
  "no-es-icono-generico",
  "estilo-acorde-al-tema",
] as const;
export type VisualCheck = (typeof VISUAL_CHECKS)[number];

/** Filled in by a person after looking at the picture at 1918, 1366, 820 and mobile widths. */
export type VisualReview = {
  reviewer: string;
  date: string;
  viewedAt: string[];
  checks: Record<VisualCheck, boolean>;
  notes: string;
};

export type Verdict = "rechazado-tecnico" | "pendiente-revision-visual" | "rechazado-visual" | "aprobado-por-persona";

export function reviewVerdict(technical: { passed: boolean }, visual?: VisualReview | null): Verdict {
  if (!technical.passed) return "rechazado-tecnico";
  if (!visual) return "pendiente-revision-visual";
  const complete = VISUAL_CHECKS.every((id) => typeof visual.checks[id] === "boolean");
  const named = visual.reviewer.trim().length >= 2 && /^\d{4}-\d{2}-\d{2}$/.test(visual.date) && visual.viewedAt.length >= 2;
  if (!complete || !named) return "pendiente-revision-visual";
  return VISUAL_CHECKS.every((id) => visual.checks[id]) ? "aprobado-por-persona" : "rechazado-visual";
}

/**
 * Whether an asset may be shown as finished art. A fallback or a record with no
 * human visual review is never "final"; it can still be used, labelled as such.
 */
export function mayPresentAsFinal(asset: AssetRecord, verdict: Verdict): boolean {
  return asset.status === "approved" && verdict === "aprobado-por-persona";
}

/** `expert` is never derived: it is read from the registry, where only a person writes it. */
export function expertSigned(asset: AssetRecord): boolean {
  return asset.review.scientific?.expert === true;
}
