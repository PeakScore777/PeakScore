import "server-only";

import { createClient } from "@/lib/supabase/server";
import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";
import { isNotMigrated } from "@/lib/avatar/avatar-ownership";
import type { Modo } from "./bank";

export const CONTEXTOS = ["combate", "elite", "jefe", "npc", "repaso", "diagnostico", "simulador", "exploracion"] as const;
export type Contexto = (typeof CONTEXTOS)[number];

export function isContexto(value: unknown): value is Contexto {
  return typeof value === "string" && (CONTEXTOS as readonly string[]).includes(value);
}

/**
 * Guarda las evidencias de una respuesta que el servidor ya revisó, con una
 * sola llamada atómica: la base valida el lote (1 a 5 conceptos), toma el
 * candado del usuario y aplica el tope de 1.500 por día de Bogotá. O entra
 * el lote completo o no entra nada. Si la migración aún no está, no hace nada.
 */
export async function saveEvidence(
  userId: string | null,
  e: { cardId: string; conceptos: string[]; modo: Modo; contexto: Contexto; competencia: string | null; correcta: boolean; intento: string | null },
): Promise<"ok" | "omitido" | "error"> {
  if (!userId || !hasServiceRole || e.conceptos.length === 0) return "omitido";
  const { error } = await supabaseAdmin.rpc("juego_registrar_evidencias", {
    p_user: userId, p_card: e.cardId, p_conceptos: e.conceptos.slice(0, 5), p_modo: e.modo, p_contexto: e.contexto, p_competencia: e.competencia, p_correcta: e.correcta, p_intento: e.intento,
  });
  if (!error) return "ok";
  if (isNotMigrated(error.code)) return "omitido";
  console.error("[Juego] Evidence insert failed.", { code: error.code });
  return "error";
}

/**
 * Evidencias del estudiante con su propia sesión (RLS: solo las suyas). Las
 * más recientes primero, con tope para no descargar historiales enormes.
 */
export async function loadEvidence(limit = 4000) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { status: "anon" as const, rows: [] };
  const { data, error } = await supabase
    .from("juego_evidencias")
    .select("concept_id, modo, contexto, competencia, correcta, con_pista, created_at")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return { status: isNotMigrated(error.code) ? ("sin-migrar" as const) : ("error" as const), rows: [] };
  return { status: "ok" as const, rows: data ?? [] };
}
