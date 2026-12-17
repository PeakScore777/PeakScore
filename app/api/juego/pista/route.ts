import { NextResponse, after } from "next/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { currentUserId, markHint } from "@/lib/game/server/rewards";
import { CARD_ID, hintFor, isZone } from "@/lib/game/server/bank";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

/** Pluma del búho: descarta dos opciones incorrectas de las que ve el jugador. */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const raw = await readBodyWithinLimit(request, 2_048);
  if (raw === null) return fail("La solicitud es demasiado grande.", 413);

  let body: { zona?: unknown; id?: unknown; opciones?: unknown };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return fail("La solicitud no tiene un formato válido.", 400);
  }
  if (!isZone(body.zona)) return fail("Esa zona no existe.", 404);
  if (typeof body.id !== "string" || !CARD_ID.test(body.id)) return fail("Esa carta no existe.", 404);
  const opciones = body.opciones;
  if (!Array.isArray(opciones) || opciones.length !== 4 || !opciones.every((o) => typeof o === "string" && o.length <= 200)) {
    return fail("Las opciones no son válidas.", 400);
  }
  const descartar = hintFor(body.zona, body.id, opciones as string[]);
  if (!descartar) return fail("Esa carta no existe.", 404);
  const cardId = body.id;
  after(async () => { await markHint(await currentUserId(), cardId); });
  return NextResponse.json({ descartar }, { headers: NO_STORE });
}
