import "server-only";

import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";
import { isNotMigrated } from "@/lib/avatar/avatar-ownership";

/** Partida autoritativa tal como la devuelve la base. */
export type Partida = {
  oro: number; xp: number; nivel: number;
  inv: Record<string, number>; forjados: string[];
  gear: { arma?: string; armadura?: string; accesorio?: string };
  jefes: string[]; premios: string[]; bestiario: Record<string, number>; version: number;
};

export type DbResult<T> = { ok: true; data: T } | { ok: false; code: string | undefined; notMigrated: boolean };

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<DbResult<T>> {
  if (!hasServiceRole) return { ok: false, code: "no-service-role", notMigrated: true };
  const { data, error } = await supabaseAdmin.rpc(fn, args);
  if (error) {
    const notMigrated = isNotMigrated(error.code);
    if (!notMigrated) console.error(`[Juego] ${fn} failed.`, { code: error.code });
    return { ok: false, code: error.code, notMigrated };
  }
  return { ok: true, data: data as T };
}

export type CombatAnswer = { estado: "acierto" | "fallo" | "repetido" | "agotado" | "rechazado"; aciertos?: number; motivo?: string };

/**
 * Respuesta dentro de un combate: la base revisa (contra la respuesta que
 * guardó al asignar la pregunta) y suma el acierto en la misma transacción.
 * option null = tiempo agotado: nunca suma.
 */
export async function combatAnswer(userId: string, combate: string, cardId: string, option: string | null) {
  return rpc<CombatAnswer>("juego_combate_responder", { p_user: userId, p_combate: combate, p_card: cardId, p_opcion: option });
}
