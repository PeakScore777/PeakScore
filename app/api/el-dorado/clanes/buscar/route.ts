import { currentUserId } from "@/lib/game/server/rewards";
import { fail } from "@/lib/game/server/seguridad";
import { call, ok } from "@/lib/game/server/online";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Buscar clanes por nombre o etiqueta (información pública; nunca la ubicación). */
export async function GET(request: Request) {
  if (!(await currentUserId())) return fail("Inicia sesión para buscar clanes.", 401);
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 40);
  const r = await call("el_buscar", { p_texto: q });
  return r.ok ? ok({ clanes: r.data }) : r.response;
}
