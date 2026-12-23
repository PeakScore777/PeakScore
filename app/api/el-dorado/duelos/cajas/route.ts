import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { currentUserId } from "@/lib/game/server/rewards";
import { ok } from "@/lib/game/server/online";
import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Si la migración de cajas aún no está aplicada, la función no existe: la interfaz muestra "próximamente". */
const NO_EXISTE = new Set(["42883", "PGRST202", "42P01"]);

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return fail("Inicia sesión para ver las cajas.", 401);
  if (!hasServiceRole) return ok({ disponible: false });
  const { data, error } = await supabaseAdmin.rpc("el_cajas_info", { p_user: userId });
  if (error) {
    if (NO_EXISTE.has(error.code ?? "")) return ok({ disponible: false });
    console.error("[Cajas] No se pudo leer la información.", { code: error.code });
    return fail("No se pudieron cargar las cajas.", 503);
  }
  return ok({ disponible: true, ...(data as Record<string, unknown>) });
}

export async function POST(request: Request) {
  const g = await guardedJson<{ caja?: unknown }>(request, { bucket: "pvp", maxBytes: 256, requireUser: true });
  if (!g.ok) return g.response;
  if (!hasServiceRole) return fail("Las cajas aún no están disponibles.", 503);
  const caja = typeof g.body.caja === "string" && /^[a-z0-9_]{2,30}$/.test(g.body.caja) ? g.body.caja : null;
  if (!caja) return fail("Caja no válida.", 400);
  const { data, error } = await supabaseAdmin.rpc("el_caja_comprar", { p_user: g.userId!, p_caja: caja });
  if (error) {
    if (NO_EXISTE.has(error.code ?? "")) return fail("Las cajas aún no están disponibles.", 503);
    console.error("[Cajas] No se pudo comprar.", { code: error.code });
    return fail("No se pudo abrir la caja.", 503);
  }
  const fila = (Array.isArray(data) ? data[0] : data) as { premio_id: string | null; nombre: string | null; tipo: string; valor: number; rareza: string | null; saldo: number } | undefined;
  if (!fila) return fail("No se pudo abrir la caja.", 503);
  if (fila.tipo === "sin_saldo") return fail("No te alcanzan las monedas para esta caja.", 409);
  return ok({ premio: { id: fila.premio_id, nombre: fila.nombre, tipo: fila.tipo, valor: fila.valor, rareza: fila.rareza }, saldo: fila.saldo });
}
