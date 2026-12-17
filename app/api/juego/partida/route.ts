import { NextResponse } from "next/server";
import { rpc, type Partida } from "@/lib/game/server/partida";
import { NO_STORE, dbError, fail, guardedJson } from "@/lib/game/server/seguridad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Partida autoritativa de la cuenta. La primera vez se crea reconociendo, una
 * sola vez y con tope, una parte del progreso local (no es confiable): oro
 * hasta 300 y experiencia hasta el nivel 8. Después, el navegador no puede
 * cambiarla: solo las operaciones validadas del servidor.
 */
export async function POST(request: Request) {
  const g = await guardedJson<{ oroLocal?: unknown; xpLocal?: unknown }>(request, { bucket: "partida", maxBytes: 256, requireUser: true });
  if (!g.ok) return g.response;
  const oro = typeof g.body.oroLocal === "number" && Number.isFinite(g.body.oroLocal) ? Math.floor(g.body.oroLocal) : 0;
  const xp = typeof g.body.xpLocal === "number" && Number.isFinite(g.body.xpLocal) ? Math.floor(g.body.xpLocal) : 0;
  const r = await rpc<Partida>("juego_partida_obtener", { p_user: g.userId, p_oro_local: Math.max(0, oro), p_xp_local: Math.max(0, xp) });
  if (!r.ok) return r.notMigrated ? fail("La partida en la nube aún no está activa.", 503) : dbError("partida", { code: r.code });
  return NextResponse.json({ partida: r.data }, { headers: NO_STORE });
}
