import { NextResponse } from "next/server";
import { recipe } from "@/lib/game/server/economia";
import { matchRecipe } from "@/lib/game/rpg/items.mjs";
import { rpc, type Partida } from "@/lib/game/server/partida";
import { NO_STORE, dbError, fail, guardedJson } from "@/lib/game/server/seguridad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Forja en una transacción del servidor: la receta, los precios y los requisitos salen del servidor. */
export async function POST(request: Request) {
  const g = await guardedJson<{ receta?: unknown; mesa?: unknown }>(request, { bucket: "forja", maxBytes: 1024, requireUser: true });
  if (!g.ok) return g.response;
  if (typeof g.body.receta !== "string" || g.body.receta.length > 60) return fail("Esa receta no existe.", 400);
  const r0 = recipe(g.body.receta);
  if (!r0) return fail("Esa receta no existe.", 404);
  // Mesa de crafteo: si llega, la forma tiene que ser exactamente la de la receta (misma regla que el cliente).
  if (g.body.mesa !== undefined) {
    const mesa = Array.isArray(g.body.mesa) && g.body.mesa.length === 9
      ? g.body.mesa.map((c) => (c && typeof c === "object" && typeof (c as { m?: unknown }).m === "string" && Number.isInteger((c as { n?: unknown }).n) && (c as { n: number }).n >= 1 && (c as { n: number }).n <= 9 ? { m: (c as { m: string }).m, n: (c as { n: number }).n } : null))
      : null;
    if (!mesa || matchRecipe(mesa)?.id !== g.body.receta) return fail("Esa forma no fabrica nada.", 400);
  }
  const r = await rpc<{ estado: string; faltan?: string[]; partida: Partida }>("juego_forjar", {
    p_user: g.userId, p_item: r0.resultado, p_ranura: r0.ranura, p_materiales: r0.materiales, p_oro: r0.oro, p_nivel: r0.nivel, p_requiere: r0.requiere ?? null,
  });
  if (!r.ok) return r.notMigrated ? fail("La partida en la nube aún no está activa.", 503) : dbError("forja", { code: r.code });
  return NextResponse.json(r.data, { headers: NO_STORE });
}
