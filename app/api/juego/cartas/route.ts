import { NextResponse } from "next/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { consumeLimit } from "@/lib/game/server/seguridad";
import { currentUserId } from "@/lib/game/server/rewards";
import { buildCards, CARD_ID, isZone } from "@/lib/game/server/bank";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const MAX_IDS = 80;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

function idList(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_IDS) return null;
  if (!value.every((id) => typeof id === "string" && CARD_ID.test(id))) return null;
  return [...new Set(value as string[])];
}

/**
 * Cartas para una partida. El navegador dice qué conceptos le toca repasar y el
 * servidor devuelve las preguntas con las opciones barajadas, sin la respuesta.
 */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const raw = await readBodyWithinLimit(request, 8_192);
  if (raw === null) return fail("La solicitud es demasiado grande.", 413);
  const limit = await consumeLimit(request, "cartas", await currentUserId());
  if (limit === "limite") return fail("Vas muy rápido. Espera unos segundos.", 429);
  if (limit === "no-disponible") return fail("El servidor no está disponible en este momento.", 503);

  let body: { zona?: unknown; reconocer?: unknown; recordar?: unknown; aplicar?: unknown; definir?: unknown };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return fail("La solicitud no tiene un formato válido.", 400);
  }
  if (!isZone(body.zona)) return fail("Esa zona no existe.", 404);
  const reconocer = idList(body.reconocer);
  const recordar = idList(body.recordar);
  const aplicar = idList(body.aplicar);
  const definir = idList(body.definir);
  if (!reconocer || !recordar || !aplicar || !definir) return fail("La lista de cartas no es válida.", 400);

  return NextResponse.json(buildCards(body.zona, reconocer, recordar, aplicar, definir), { headers: NO_STORE });
}
