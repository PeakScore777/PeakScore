import { NextResponse, after } from "next/server";
import { CARD_ID, checkAnswer, isZone } from "@/lib/game/server/bank";
import { rewardAnswer } from "@/lib/game/server/rewards";
import { isContexto, saveEvidence } from "@/lib/game/server/evidencias";
import { combatHit } from "@/lib/game/server/partida";
import { NO_STORE, fail, guardedJson } from "@/lib/game/server/seguridad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Revisa una respuesta en el servidor y devuelve la explicación. */
export async function POST(request: Request) {
  const g = await guardedJson<{ zona?: unknown; id?: unknown; opcion?: unknown; contexto?: unknown; combate?: unknown }>(request, { bucket: "responder", maxBytes: 1_024, requireUser: false });
  if (!g.ok) return g.response;
  const { body, userId } = g;
  if (!isZone(body.zona)) return fail("Esa zona no existe.", 404);
  if (typeof body.id !== "string" || !CARD_ID.test(body.id)) return fail("Esa carta no existe.", 404);
  if (typeof body.opcion !== "string" || body.opcion.length > 200) return fail("Esa opción no es válida.", 400);
  if (body.combate !== undefined && (typeof body.combate !== "string" || !UUID.test(body.combate))) return fail("Ese combate no es válido.", 400);

  const result = checkAnswer(body.zona, body.id, body.opcion);
  if (!result) return fail("Esa carta no existe.", 404);
  if (!result.valid) return fail("Esa opción no es de esta carta.", 400);
  const cardId = body.id;

  // El acierto suma al combate ANTES de responder: así, cuando el juego cierra
  // el combate, el servidor ya contó todos sus aciertos. Solo cuenta si el
  // combate es de esta cuenta y está abierto (lo comprueba la base).
  if (userId && result.correct && typeof body.combate === "string") {
    await combatHit(userId, body.combate, cardId);
  }

  // Sin contexto = se agotó el tiempo (el juego manda una opción cualquiera):
  // se muestra la explicación, pero no paga ni cuenta como evidencia.
  if (userId && isContexto(body.contexto)) {
    const tipo = result.tipo;
    const correcta = result.correct;
    const contexto = isContexto(body.contexto) ? body.contexto : null;
    after(async () => {
      // Recompensa y evidencia, cada una atómica y serializada por usuario en la base.
      await rewardAnswer(userId, cardId, tipo, correcta);
      if (contexto) await saveEvidence(userId, { cardId, conceptos: result.conceptos, modo: result.modo, contexto, competencia: result.competencia, correcta });
    });
  }

  return NextResponse.json(
    {
      correcta: result.correct, respuesta: result.answer, explicacion: result.explanation, conceptos: result.conceptos, tipo: result.tipo, recompensa: null,
      modo: result.modo, competencia: result.competencia, porque: result.correct ? null : result.porque,
    },
    { headers: NO_STORE },
  );
}
