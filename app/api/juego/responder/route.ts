import { NextResponse } from "next/server";
import { CARD_ID, checkAnswer, isZone, revealCard } from "@/lib/game/server/bank";
import { rewardAnswer } from "@/lib/game/server/rewards";
import { isContexto, saveEvidence } from "@/lib/game/server/evidencias";
import { combatAnswer } from "@/lib/game/server/partida";
import { NO_STORE, fail, guardedJson } from "@/lib/game/server/seguridad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/**
 * Revisa una respuesta en el servidor y devuelve la explicación.
 *
 * - `opcion: null` = se agotó el tiempo. Se muestra la respuesta y la
 *   explicación, pero no hay acierto de combate, ni recompensa, ni evidencia.
 * - Con `combate`, la base revisa la respuesta contra la que guardó al
 *   asignar la pregunta y suma el acierto en la misma transacción. Una
 *   pregunta que no es de ese combate, o un combate ajeno o cerrado, se rechaza.
 * - Con sesión, la recompensa y la evidencia se guardan ANTES de responder;
 *   la respuesta dice si quedaron registradas (`registro`).
 */
export async function POST(request: Request) {
  const g = await guardedJson<{ zona?: unknown; id?: unknown; opcion?: unknown; contexto?: unknown; combate?: unknown; intento?: unknown }>(request, { bucket: "responder", maxBytes: 1_024, requireUser: false });
  if (!g.ok) return g.response;
  const { body, userId } = g;
  if (!isZone(body.zona)) return fail("Esa zona no existe.", 404);
  if (typeof body.id !== "string" || !CARD_ID.test(body.id)) return fail("Esa carta no existe.", 404);
  if (body.opcion !== null && (typeof body.opcion !== "string" || body.opcion.length === 0 || body.opcion.length > 200)) return fail("Esa opción no es válida.", 400);
  if (body.combate !== undefined && (typeof body.combate !== "string" || !UUID.test(body.combate))) return fail("Ese combate no es válido.", 400);
  if (body.intento !== undefined && (typeof body.intento !== "string" || !UUID.test(body.intento))) return fail("Intento inválido.", 400);
  const cardId = body.id;

  // Tiempo agotado: solo la explicación. Con sesión, antes de mostrarla se
  // deja constancia: la pregunta del combate queda respondida (ya no suma) y
  // la carta queda como intento fallido del día (ya no paga PeakCoins).
  if (body.opcion === null) {
    const r = revealCard(body.zona, cardId);
    if (!r) return fail("Esa carta no existe.", 404);
    if (userId) {
      if (typeof body.combate === "string") {
        const c = await combatAnswer(userId, body.combate, cardId, null);
        if (!c.ok && !c.notMigrated) return fail("No se pudo registrar la respuesta. Intenta otra vez.", 503);
      }
      const marked = await rewardAnswer(userId, cardId, r.tipo, false);
      if (marked === "error") return fail("No se pudo registrar la respuesta. Intenta otra vez.", 503);
    }
    return NextResponse.json(
      { correcta: false, agotado: true, respuesta: r.answer, explicacion: r.explanation, conceptos: r.conceptos, tipo: r.tipo, recompensa: null, modo: r.modo, competencia: r.competencia, porque: null, registro: "ninguno" },
      { headers: NO_STORE },
    );
  }

  // Una respuesta elegida siempre trae su contexto (el juego lo manda siempre):
  // sin él no se revela la respuesta, para que no sirva de "chuleta" gratis.
  if (!isContexto(body.contexto)) return fail("Falta el contexto de la respuesta.", 400);

  const result = checkAnswer(body.zona, cardId, body.opcion);
  if (!result) return fail("Esa carta no existe.", 404);
  if (!result.valid) return fail("Esa opción no es de esta carta.", 400);

  // Combate: la base decide si la pregunta es de ese combate y suma el acierto.
  let combate: { estado: string; aciertos?: number } | null = null;
  if (typeof body.combate === "string") {
    if (!userId) return fail("Inicia sesión para pelear en la nube.", 401);
    const r = await combatAnswer(userId, body.combate, cardId, body.opcion);
    if (!r.ok) return r.notMigrated ? fail("La partida en la nube aún no está activa.", 503) : fail("No se pudo registrar la respuesta. Intenta otra vez.", 503);
    if (r.data.estado === "rechazado") return fail("Esa pregunta no es de este combate.", 409);
    combate = { estado: r.data.estado, aciertos: r.data.aciertos };
  }

  let recompensa: { monedas: number; saldo: number } | null = null;
  let registro: "ok" | "ninguno" | "error" = "ninguno";
  if (userId && isContexto(body.contexto)) {
    const contexto = body.contexto;
    const intento = typeof body.intento === "string" ? body.intento : null;
    // Ambas son atómicas y se serializan por usuario en la base.
    const [reward, evidence] = await Promise.all([
      rewardAnswer(userId, cardId, result.tipo, result.correct),
      saveEvidence(userId, { cardId, conceptos: result.conceptos, modo: result.modo, contexto, competencia: result.competencia, correcta: result.correct, intento }),
    ]);
    if (reward === "error" || evidence === "error") registro = "error";
    else {
      recompensa = reward;
      registro = reward || evidence === "ok" ? "ok" : "ninguno";
    }
  }

  return NextResponse.json(
    {
      correcta: result.correct, respuesta: result.answer, explicacion: result.explanation, conceptos: result.conceptos, tipo: result.tipo,
      recompensa, modo: result.modo, competencia: result.competencia, porque: result.correct ? null : result.porque, registro,
      ...(combate ? { combate } : {}),
    },
    { headers: NO_STORE },
  );
}
