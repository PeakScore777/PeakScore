import { NextResponse } from "next/server";
import { CARD_ID, hintFor, isZone, validOptions } from "@/lib/game/server/bank";
import { markHint } from "@/lib/game/server/rewards";
import { NO_STORE, fail, guardedJson } from "@/lib/game/server/seguridad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Pluma del búho: descarta dos opciones incorrectas de las que ve el jugador.
 * Con sesión, la pista se registra en la base ANTES de devolverla (con el
 * mismo candado que las respuestas): esa carta ya no paga ese día, y la
 * primera pista queda guardada, así que repetirla devuelve las mismas dos.
 * Si no se puede registrar, no se entrega.
 */
export async function POST(request: Request) {
  const g = await guardedJson<{ zona?: unknown; id?: unknown; opciones?: unknown }>(request, { bucket: "pista", maxBytes: 2_048, requireUser: false });
  if (!g.ok) return g.response;
  const { body, userId } = g;
  if (!isZone(body.zona)) return fail("Esa zona no existe.", 404);
  if (typeof body.id !== "string" || !CARD_ID.test(body.id)) return fail("Esa carta no existe.", 404);
  if (!validOptions(body.zona, body.id, body.opciones)) return fail("Las opciones no son de esta carta.", 400);
  const descartar = hintFor(body.zona, body.id, body.opciones);
  if (!descartar) return fail("Esa carta no existe.", 404);

  if (userId) {
    const stored = await markHint(userId, body.id, descartar);
    if (stored === "error") return fail("No se pudo usar la pluma. Inténtalo de nuevo.", 503);
    if (Array.isArray(stored)) {
      // Lo guardado manda; si por alguna razón no son de estas opciones, no se entrega.
      if (!stored.every((o) => (body.opciones as string[]).includes(o))) return fail("No se pudo usar la pluma en esta carta.", 409);
      return NextResponse.json({ descartar: stored }, { headers: NO_STORE });
    }
  }
  // Sin sesión (o sin la migración) no hay recompensas que proteger.
  return NextResponse.json({ descartar }, { headers: NO_STORE });
}
