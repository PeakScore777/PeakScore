import { currentUserId } from "@/lib/game/server/rewards";
import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { call, ok } from "@/lib/game/server/online";
import { mergeMemory, newMemory, sanitizeMemory } from "@/lib/game/npc/memoria.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Memoria de los NPC guardada en la cuenta (se recupera en otro dispositivo). */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return fail("Inicia sesión.", 401);
  const r = await call<unknown>("el_memoria_leer", { p_user: userId });
  if (!r.ok) return r.response;
  return ok({ memoria: r.data ? sanitizeMemory(r.data) : newMemory() });
}

/** Guarda uniendo con lo que ya hay (nunca se pierden recuerdos de otro dispositivo). */
export async function POST(request: Request) {
  const g = await guardedJson<{ memoria?: unknown }>(request, { bucket: "partida", maxBytes: 60_000, requireUser: true });
  if (!g.ok) return g.response;
  const prev = await call<unknown>("el_memoria_leer", { p_user: g.userId });
  if (!prev.ok) return prev.response;
  const merged = mergeMemory(sanitizeMemory(prev.data), sanitizeMemory(g.body.memoria));
  const r = await call("el_memoria_guardar", { p_user: g.userId, p_datos: merged });
  return r.ok ? ok({ memoria: merged }) : r.response;
}
