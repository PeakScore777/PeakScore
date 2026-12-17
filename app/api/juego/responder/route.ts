import { NextResponse, after } from "next/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { CARD_ID, checkAnswer, isZone } from "@/lib/game/server/bank";
import { currentUserId, rewardAnswer } from "@/lib/game/server/rewards";
import { isContexto, saveEvidence } from "@/lib/game/server/evidencias";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

/** Revisa una respuesta en el servidor y devuelve la explicación. */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const raw = await readBodyWithinLimit(request, 1_024);
  if (raw === null) return fail("La solicitud es demasiado grande.", 413);

  let body: { zona?: unknown; id?: unknown; opcion?: unknown; contexto?: unknown };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return fail("La solicitud no tiene un formato válido.", 400);
  }
  if (!isZone(body.zona)) return fail("Esa zona no existe.", 404);
  if (typeof body.id !== "string" || !CARD_ID.test(body.id)) return fail("Esa carta no existe.", 404);
  if (typeof body.opcion !== "string" || body.opcion.length > 200) return fail("Esa opción no es válida.", 400);

  const result = checkAnswer(body.zona, body.id, body.opcion);
  if (!result) return fail("Esa carta no existe.", 404);
  if (!result.valid) return fail("Esa opción no es de esta carta.", 400);

  // Evidencia de aprendizaje: la escribe el servidor con el resultado que él mismo revisó.
  // El contexto lo dice el juego; si no es uno válido, no se guarda nada.
  if (isContexto(body.contexto)) {
    const contexto = body.contexto;
    const cardId = body.id;
    const checked = result;
    after(async () => {
      await saveEvidence(await currentUserId(), checked.conceptos.map((conceptId) => ({ conceptId, cardId, modo: checked.modo, contexto, competencia: checked.competencia, correcta: checked.correct })));
    });
  }

  // Toda respuesta revisada se registra; solo el primer intento correcto del día
  // en esa carta paga PeakCoins (con tope diario). Se paga después de responder.
  {
    const cardId = body.id;
    const tipo = result.tipo;
    const correcta = result.correct;
    after(async () => { await rewardAnswer(await currentUserId(), cardId, tipo, correcta); });
  }
  const recompensa = null;

  return NextResponse.json(
    {
      correcta: result.correct, respuesta: result.answer, explicacion: result.explanation, conceptos: result.conceptos, tipo: result.tipo, recompensa,
      // Para el registro de dominio: qué modalidad y competencia evidencia, y por qué la opción elegida no era.
      modo: result.modo, competencia: result.competencia, porque: result.correct ? null : result.porque,
    },
    { headers: NO_STORE },
  );
}
