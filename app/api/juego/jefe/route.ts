import { NextResponse } from "next/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { currentUserId, isJefe, rewardBoss } from "@/lib/game/server/rewards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/**
 * Botín de un jefe. El servidor decide si se lo ganó: mira los aciertos que
 * él mismo registró ese día, no lo que diga el navegador.
 */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "La solicitud no es válida." }, { status: 403, headers: NO_STORE });
  const raw = await readBodyWithinLimit(request, 256);
  if (raw === null) return NextResponse.json({ error: "La solicitud es demasiado grande." }, { status: 413, headers: NO_STORE });
  let body: { jefe?: unknown };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return NextResponse.json({ error: "La solicitud no tiene un formato válido." }, { status: 400, headers: NO_STORE });
  }
  if (!isJefe(body.jefe)) return NextResponse.json({ error: "Ese jefe no existe." }, { status: 404, headers: NO_STORE });
  const result = await rewardBoss(await currentUserId(), body.jefe);
  return NextResponse.json(result, { headers: NO_STORE });
}
