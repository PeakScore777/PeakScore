import { NextResponse } from "next/server";
import { EQUIPO } from "@/lib/game/rpg/items.mjs";
import { rpc, type Partida } from "@/lib/game/server/partida";
import { NO_STORE, dbError, fail, guardedJson } from "@/lib/game/server/seguridad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Poner o quitar equipo. Solo se puede poner lo que el servidor dice que forjaste. */
export async function POST(request: Request) {
  const g = await guardedJson<{ ranura?: unknown; item?: unknown }>(request, { bucket: "forja", maxBytes: 256, requireUser: true });
  if (!g.ok) return g.response;
  const { ranura, item } = g.body;
  if (ranura !== "arma" && ranura !== "armadura" && ranura !== "accesorio") return fail("Ranura inválida.", 400);
  if (item !== null && (typeof item !== "string" || !(item in EQUIPO) || EQUIPO[item].ranura !== ranura)) return fail("Ese objeto no existe.", 400);
  const r = await rpc<{ estado: string; partida: Partida }>("juego_equipar", { p_user: g.userId, p_ranura: ranura, p_item: item });
  if (!r.ok) return r.notMigrated ? fail("La partida en la nube aún no está activa.", 503) : dbError("equipo", { code: r.code });
  return NextResponse.json(r.data, { headers: NO_STORE });
}
