import { NextResponse } from "next/server";
import { buildWorld } from "@/lib/game/world/map";
import { buildInframundo } from "@/lib/game/world/inferno";
import { COFRE_ORO, GASTOS, MISIONES } from "@/lib/game/server/economia";
import { rpc, type Partida } from "@/lib/game/server/partida";
import { NO_STORE, dbError, fail, guardedJson } from "@/lib/game/server/seguridad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let chestIds: Set<string> | null = null;
/** Cofres que existen de verdad en los dos mapas (se calcula una vez). */
function chests() {
  if (!chestIds) chestIds = new Set([...buildWorld().pois, ...buildInframundo().pois].filter((p) => p.kind === "cofre").map((p) => p.id));
  return chestIds;
}

/**
 * Oro del juego. El navegador dice el motivo; el servidor decide el monto:
 * - gasto:<posada|pozo|tienda-pocion|tienda-pluma|portal> con precio fijo,
 * - cofre:<id> una sola vez por cofre real,
 * - mision:<id> una sola vez y solo si el bestiario validado tiene las criaturas,
 * - derrota: pierde el 10 % (nunca suma).
 */
export async function POST(request: Request) {
  const g = await guardedJson<{ motivo?: unknown }>(request, { bucket: "oro", maxBytes: 256, requireUser: true });
  if (!g.ok) return g.response;
  const motivo = g.body.motivo;
  if (typeof motivo !== "string" || motivo.length > 60) return fail("Motivo inválido.", 400);

  let monto = 0;
  let unico: string | null = null;
  const [tipo, ref = ""] = motivo.split(":");
  if (tipo === "gasto" && ref in GASTOS) {
    monto = -GASTOS[ref].monto;
    unico = GASTOS[ref].unico ?? null;
  } else if (tipo === "cofre" && chests().has(ref)) {
    monto = COFRE_ORO;
    unico = `cofre:${ref}`;
  } else if (tipo === "mision" && ref in MISIONES) {
    const p = await rpc<Partida>("juego_partida_obtener", { p_user: g.userId, p_oro_local: 0, p_xp_local: 0 });
    if (!p.ok) return p.notMigrated ? fail("La partida en la nube aún no está activa.", 503) : dbError("oro partida", { code: p.code });
    const m = MISIONES[ref];
    const hechas = m.especies.reduce((a, e) => a + (p.data.bestiario[e] ?? 0), 0);
    if (hechas < m.meta) return fail("Aún no liberas las criaturas de esta misión.", 409);
    monto = m.oro;
    unico = `mision:${ref}`;
  } else if (tipo === "derrota" && ref === "") {
    const p = await rpc<Partida>("juego_partida_obtener", { p_user: g.userId, p_oro_local: 0, p_xp_local: 0 });
    if (!p.ok) return p.notMigrated ? fail("La partida en la nube aún no está activa.", 503) : dbError("oro partida", { code: p.code });
    monto = -Math.floor(p.data.oro * 0.1);
    if (monto === 0) return NextResponse.json({ estado: "ok", partida: p.data }, { headers: NO_STORE });
  } else {
    return fail("Motivo inválido.", 400);
  }

  const r = await rpc<{ estado: string; partida: Partida }>("juego_oro", { p_user: g.userId, p_monto: monto, p_unico: unico });
  if (!r.ok) return r.notMigrated ? fail("La partida en la nube aún no está activa.", 503) : dbError("oro", { code: r.code });
  return NextResponse.json(r.data, { headers: NO_STORE });
}
