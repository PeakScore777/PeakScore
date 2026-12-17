import { NextResponse } from "next/server";
import { BONO_JEFE, JEFE_DE_ESPECIE, combatReward, requiredHits, tipoPermitido } from "@/lib/game/server/economia";
import { buildCombatCards, isZone } from "@/lib/game/server/bank";
import { rpc, type Partida } from "@/lib/game/server/partida";
import { NO_STORE, dbError, fail, guardedJson } from "@/lib/game/server/seguridad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
type Tipo = "normal" | "elite" | "jefe";

function ids(v: unknown, max: number): string[] | null {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > max || !v.every((x) => typeof x === "string" && /^[a-z0-9-]{2,40}$/.test(x))) return null;
  return v as string[];
}

/**
 * Combates validados en el servidor.
 * - iniciar: registra la criatura (especie real, tipo permitido para esa
 *   especie, nivel acotado) y le ASIGNA las preguntas: el servidor arma las
 *   cartas a partir del plan de repaso, mezcla cartas propias y guarda en la
 *   base cada pregunta con sus cuatro opciones y su respuesta. Solo esas
 *   preguntas pueden sumar aciertos a ese combate.
 * - cerrar: si la base contó los aciertos suficientes, calcula el premio
 *   (oro, XP, botín y bono único de jefe) y lo guarda. Se cierra una vez.
 */
export async function POST(request: Request) {
  const g = await guardedJson<{
    accion?: unknown; especie?: unknown; tipo?: unknown; nivel?: unknown; id?: unknown;
    zona?: unknown; reconocer?: unknown; definir?: unknown; aplicar?: unknown;
  }>(request, { bucket: "combate", maxBytes: 4_096, requireUser: true });
  if (!g.ok) return g.response;
  const { body, userId } = g;

  if (body.accion === "iniciar") {
    if (typeof body.especie !== "string") return fail("Esa criatura no existe.", 400);
    if (body.tipo !== "normal" && body.tipo !== "elite" && body.tipo !== "jefe") return fail("Tipo de combate inválido.", 400);
    if (!tipoPermitido(body.especie, body.tipo)) return fail("Esa criatura no existe.", 400);
    if (typeof body.nivel !== "number" || !Number.isInteger(body.nivel) || body.nivel < 1 || body.nivel > 60) return fail("Nivel inválido.", 400);
    if (!isZone(body.zona)) return fail("Esa zona no existe.", 404);
    const reconocer = ids(body.reconocer, 40);
    const definir = ids(body.definir, 20);
    const aplicar = ids(body.aplicar, 10);
    if (!reconocer || !definir || !aplicar) return fail("Plan de cartas inválido.", 400);
    const tipo = body.tipo as Tipo;
    const cards = buildCombatCards(body.zona, { reconocer, definir, aplicar });
    if (cards.asignadas.length < requiredHits(tipo)) return fail("Plan de cartas inválido.", 400);
    const jefe = tipo === "jefe" ? JEFE_DE_ESPECIE[body.especie] ?? null : null;
    const r = await rpc<string>("juego_combate_iniciar", {
      p_user: userId, p_especie: body.especie, p_tipo: tipo, p_nivel: body.nivel, p_requeridos: requiredHits(tipo), p_jefe: jefe, p_preguntas: cards.asignadas,
    });
    if (!r.ok) return r.code === "P0001" ? fail("Ya peleaste muchísimo hoy. Descansa y vuelve mañana.", 429) : r.notMigrated ? fail("La partida en la nube aún no está activa.", 503) : dbError("combate iniciar", { code: r.code });
    // Al navegador van las cartas sin respuesta.
    return NextResponse.json({ id: r.data, questions: cards.questions, applies: cards.applies }, { headers: NO_STORE });
  }

  if (body.accion === "cerrar") {
    if (typeof body.id !== "string" || !UUID.test(body.id)) return fail("Ese combate no es válido.", 400);
    const read = await rpc<{ especie: string; tipo: Tipo; nivel: number; requeridos: number; aciertos: number; jefe: string | null; estado: string; segundos: number }[]>("juego_combate_leer", { p_user: userId, p_combate: body.id });
    if (!read.ok) return dbError("combate leer", { code: read.code });
    const c = read.data[0];
    if (!c) return fail("Ese combate no existe.", 404);
    if (c.estado !== "abierto") return NextResponse.json({ estado: "cerrado" }, { headers: NO_STORE });
    const reward = combatReward(c);
    const bono = c.jefe ? BONO_JEFE[c.jefe] ?? 0 : 0;
    const r = await rpc<{ estado: string; bono?: number; partida?: Partida }>("juego_combate_cerrar", { p_user: userId, p_combate: body.id, p_xp: reward.xp, p_oro: reward.oro, p_materiales: reward.materiales, p_bono: bono });
    if (!r.ok) return dbError("combate cerrar", { code: r.code });
    if (r.data.estado !== "ganado") return NextResponse.json({ estado: r.data.estado }, { headers: NO_STORE });
    return NextResponse.json({ estado: "ganado", premio: { xp: reward.xp, oro: reward.oro, materiales: reward.materiales, bono: r.data.bono ?? 0 }, partida: r.data.partida }, { headers: NO_STORE });
  }

  return fail("Acción inválida.", 400);
}
