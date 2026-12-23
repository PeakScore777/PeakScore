import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { currentUserId, ensurePvpPassOffer } from "@/lib/game/server/rewards";
import { ok } from "@/lib/game/server/online";
import { NIVELES, puntosPvp } from "@/lib/game/duelos/pase-pvp";
import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Reclamo = { nivel: number; estado: "otorgado" | "ya_tenia" };

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return fail("Inicia sesión para consultar tus recompensas.", 401);
  if (!hasServiceRole) return fail("Las recompensas del pase aún no están disponibles.", 503);

  const { data, error } = await supabaseAdmin
    .from("el_pvp_pase_reclamos")
    .select("nivel,estado")
    .eq("user_id", userId)
    .order("nivel", { ascending: true });

  if (error) {
    console.error("[Duelos] No se pudieron leer los reclamos del pase.", { code: error.code });
    return fail("No se pudieron cargar tus recompensas.", 503);
  }

  return ok({
    reclamados: ((data ?? []) as Reclamo[]).map((r) => ({ nivel: Number(r.nivel), estado: r.estado })),
  });
}

export async function POST(request: Request) {
  const g = await guardedJson<{ nivel?: unknown }>(request, {
    bucket: "pvp",
    maxBytes: 512,
    requireUser: true,
  });
  if (!g.ok) return g.response;
  if (!hasServiceRole) return fail("Las recompensas del pase aún no están disponibles.", 503);

  const nivel = typeof g.body.nivel === "number" && Number.isInteger(g.body.nivel)
    ? NIVELES.find((n) => n.nivel === g.body.nivel)
    : null;
  if (!nivel) return fail("Recompensa no válida.", 400);

  // El servidor vuelve a calcular los puntos con estadísticas persistidas.
  const { data: stats, error: statsError } = await supabaseAdmin
    .from("el_pvp_jugadores")
    .select("victorias,empates,derrotas")
    .eq("user_id", g.userId!)
    .maybeSingle();
  if (statsError) return fail("No se pudieron verificar tus puntos de Duelos.", 503);

  const puntos = stats
    ? puntosPvp(Number(stats.victorias ?? 0), Number(stats.empates ?? 0), Number(stats.derrotas ?? 0))
    : 0;
  if (puntos < nivel.puntos) {
    return fail(`Necesitas ${nivel.puntos} puntos para reclamar esta recompensa.`, 409);
  }

  try {
    const offerId = nivel.kind === "pieza" ? nivel.pieza?.offerId ?? null : null;
    if (nivel.kind === "pieza") {
      if (!offerId) return fail("Esta recompensa no está configurada.", 503);
      await ensurePvpPassOffer(offerId);
    }

    const { data, error } = await supabaseAdmin.rpc("el_pvp_pase_reclamar", {
      p_user: g.userId!,
      p_nivel: nivel.nivel,
      p_tipo: nivel.kind,
      p_monedas: nivel.kind === "coins" ? Number(nivel.monedas ?? 0) : 0,
      p_offer_id: offerId,
    });

    if (error) {
      console.error("[Duelos] No se pudo entregar la recompensa del pase.", { code: error.code });
      return fail("No se pudo entregar la recompensa. Inténtalo de nuevo.", 500);
    }

    const row = (Array.isArray(data) ? data[0] : data) as { estado?: string; saldo?: number } | null;
    if (!row?.estado) return fail("El servidor no confirmó la recompensa.", 500);
    if (row.estado === "faltan") return fail("Todavía no tienes los puntos necesarios.", 409);

    return ok({
      estado: row.estado,
      nivel: nivel.nivel,
      saldo: Number(row.saldo ?? 0),
      nombre: nivel.kind === "coins" ? `${nivel.monedas} PeakCoins` : nivel.pieza?.name ?? "Recompensa",
    });
  } catch (error) {
    console.error("[Duelos] Error preparando recompensa del pase.", {
      code: (error as { code?: string }).code,
    });
    return fail("No se pudo preparar esta recompensa.", 500);
  }
}
