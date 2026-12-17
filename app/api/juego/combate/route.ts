import { NextResponse } from "next/server";
import { BONO_JEFE, ESPECIES, combatReward, requiredHits } from "@/lib/game/server/economia";
import { rpc, type Partida } from "@/lib/game/server/partida";
import { NO_STORE, dbError, fail, guardedJson } from "@/lib/game/server/seguridad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
type Tipo = "normal" | "elite" | "jefe";

/**
 * Combates validados en el servidor.
 * - iniciar: registra la criatura (especie real, nivel acotado al del jugador).
 * - cerrar: si el servidor contó los aciertos suficientes para ESE combate,
 *   calcula el premio (oro, experiencia, botín y bono único de jefe) y lo
 *   guarda en la partida. Un combate solo se cierra una vez.
 */
export async function POST(request: Request) {
  const g = await guardedJson<{ accion?: unknown; especie?: unknown; tipo?: unknown; nivel?: unknown; jefe?: unknown; id?: unknown }>(request, { bucket: "combate", maxBytes: 512, requireUser: true });
  if (!g.ok) return g.response;
  const { body, userId } = g;

  if (body.accion === "iniciar") {
    if (typeof body.especie !== "string" || !ESPECIES.has(body.especie)) return fail("Esa criatura no existe.", 400);
    if (body.tipo !== "normal" && body.tipo !== "elite" && body.tipo !== "jefe") return fail("Tipo de combate inválido.", 400);
    if (typeof body.nivel !== "number" || !Number.isInteger(body.nivel) || body.nivel < 1 || body.nivel > 60) return fail("Nivel inválido.", 400);
    let jefe: string | null = null;
    if (body.jefe !== undefined && body.jefe !== null) {
      if (typeof body.jefe !== "string" || !(body.jefe in BONO_JEFE) || body.tipo !== "jefe") return fail("Ese jefe no existe.", 400);
      jefe = body.jefe;
    }
    const tipo = body.tipo as Tipo;
    const r = await rpc<string>("juego_combate_iniciar", { p_user: userId, p_especie: body.especie, p_tipo: tipo, p_nivel: body.nivel, p_requeridos: requiredHits(tipo), p_jefe: jefe });
    if (!r.ok) return r.code === "P0001" ? fail("Ya peleaste muchísimo hoy. Descansa y vuelve mañana.", 429) : r.notMigrated ? fail("La partida en la nube aún no está activa.", 503) : dbError("combate iniciar", { code: r.code });
    return NextResponse.json({ id: r.data }, { headers: NO_STORE });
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
