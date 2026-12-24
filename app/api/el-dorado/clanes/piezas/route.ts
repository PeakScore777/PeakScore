import { currentUserId } from "@/lib/game/server/rewards";
import { fail } from "@/lib/game/server/seguridad";
import { ok } from "@/lib/game/server/online";
import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Diseño del reino del jugador: todas las piezas de su clan, el honor disponible y si puede construir.
 * Es ligero a propósito: el editor lo consulta cada pocos segundos para que dos sesiones del mismo clan vean lo mismo.
 */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return fail("Inicia sesión para ver tu reino.", 401);
  if (!hasServiceRole) return fail("El Dorado en línea aún no está activo en este servidor.", 503);
  const { data: mi } = await supabaseAdmin.from("el_clan_miembros").select("clan_id,rol").eq("user_id", userId).maybeSingle();
  if (!mi) return ok({ clan: null, piezas: [], puede: false, activo: true });
  const [pz, c] = await Promise.all([
    supabaseAdmin.from("el_clan_piezas").select("id,pieza,variante,gx,gy,rot,w,h,actualizado_at").eq("clan_id", mi.clan_id).order("creado_at", { ascending: true }).limit(2000),
    supabaseAdmin.from("el_clanes").select("honor_disponible").eq("id", mi.clan_id).maybeSingle(),
  ]);
  if (pz.error) return ok({ clan: mi.clan_id, piezas: [], puede: false, activo: false, honor: c.data?.honor_disponible ?? 0 });
  const filas = pz.data ?? [];
  const version = filas.reduce((m, q) => (q.actualizado_at > m ? q.actualizado_at : m), "") + ":" + filas.length;
  return ok({ clan: mi.clan_id, piezas: filas.map((q) => ({ id: q.id, pieza: q.pieza, variante: q.variante, gx: q.gx, gy: q.gy, rot: q.rot, w: q.w, h: q.h })), version, puede: mi.rol === "lider" || mi.rol === "colider", honor: c.data?.honor_disponible ?? 0, activo: true });
}
