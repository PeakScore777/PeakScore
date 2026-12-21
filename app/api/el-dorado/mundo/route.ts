import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { call, ok } from "@/lib/game/server/online";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Mundo compartido: la base reparte a cada jugador en una instancia con cupo
 * (Realtime Free admite 200 conexiones y 100 mensajes/s por proyecto). El
 * canal privado `eldorado:<n>` solo deja entrar a quien tiene sesión ahí.
 */
export async function POST(request: Request) {
  const g = await guardedJson<{ accion?: unknown }>(request, { bucket: "mundo", maxBytes: 128, requireUser: true });
  if (!g.ok) return g.response;
  const fn = g.body.accion === "entrar" ? "el_mundo_entrar" : g.body.accion === "latido" ? "el_mundo_latido" : g.body.accion === "salir" ? "el_mundo_salir" : null;
  if (!fn) return fail("Acción no válida.", 400);
  const r = await call(fn, { p_user: g.userId });
  return r.ok ? ok(fn === "el_mundo_entrar" ? r.data : { estado: "ok" }) : r.response;
}
