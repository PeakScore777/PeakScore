import { NextResponse } from "next/server";
import { loadEvidence } from "@/lib/game/server/evidencias";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/**
 * Evidencias de aprendizaje del estudiante, agrupadas por concepto, para
 * reconstruir su dominio en cualquier dispositivo. Solo lectura y solo las
 * propias (RLS). El dominio se calcula con lib/game/mastery.mjs.
 */
export async function GET() {
  const { status, rows } = await loadEvidence();
  if (status !== "ok") return NextResponse.json({ estado: status, conceptos: null }, { headers: NO_STORE });
  const conceptos: Record<string, { t: number; m: string; c: string; ok: boolean; k?: string }[]> = {};
  // Vienen de la más reciente a la más vieja; se guardan en orden cronológico.
  for (const r of [...rows].reverse()) {
    // Lo respondido con pista cuenta como práctica (autoeval), nunca como prueba de dominio.
    (conceptos[r.concept_id] ??= []).push({ t: Date.parse(r.created_at), m: r.con_pista ? "autoeval" : r.modo, c: r.contexto, ok: r.correcta, ...(r.competencia && !r.con_pista ? { k: r.competencia } : {}) });
  }
  return NextResponse.json({ estado: "ok", conceptos }, { headers: NO_STORE });
}
