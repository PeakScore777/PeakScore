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
 * Guarda las evidencias de una respuesta que el servidor ya revisó. Solo el
 * servidor escribe (service_role); si la migración aún no está aplicada no
 * hace nada y el juego sigue con su caché local.
 */
export async function saveEvidence(userId: string | null, rows: { conceptId: string; cardId: string; modo: Modo; contexto: Contexto; competencia: string | null; correcta: boolean }[]) {
  if (!userId || !hasServiceRole || rows.length === 0) return;
  // Tope diario: nadie aprende con más de 1.500 respuestas en un día, y así un
  // bot no puede llenar la tabla.
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count, error: countError } = await supabaseAdmin
    .from("juego_evidencias")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  if (countError) {
    if (!isNotMigrated(countError.code)) console.error("[Juego] Evidence count failed.", { code: countError.code });
    return;
  }
  if ((count ?? 0) >= 1500) return;
  const { error } = await supabaseAdmin.from("juego_evidencias").insert(
    rows.map((r) => ({ user_id: userId, concept_id: r.conceptId, card_id: r.cardId, modo: r.modo, contexto: r.contexto, competencia: r.competencia, correcta: r.correcta })),
  );
  if (error && !isNotMigrated(error.code)) console.error("[Juego] Evidence insert failed.", { code: error.code });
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
    .select("concept_id, modo, contexto, competencia, correcta, created_at")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return { status: isNotMigrated(error.code) ? ("sin-migrar" as const) : ("error" as const), rows: [] };
  return { status: "ok" as const, rows: data ?? [] };
}
