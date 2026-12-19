import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { isNotMigrated } from "@/lib/avatar/avatar-ownership";
import battlePass from "@/lib/avatar/battle-pass.json";
import passPool from "@/lib/avatar/battle-pass-pool.json";

const NAMES = new Map((passPool.pool as { offerId: string; name: string }[]).map((o) => [o.offerId, o.name]));

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

/** Reclama una recompensa. El servidor (función SQL) valida estrellas, premium y repeticiones. */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Inicia sesión para reclamar recompensas.", 401);

  const raw = await readBodyWithinLimit(request, 512);
  if (raw === null) return fail("La solicitud es demasiado grande.", 413);
  let payload: { level?: unknown; track?: unknown };
  try {
    payload = JSON.parse(raw);
  } catch {
    return fail("La solicitud no tiene un formato válido.", 400);
  }
  const level = Number(payload.level);
  const track = payload.track === "premium" ? "premium" : payload.track === "free" ? "free" : null;
  if (!Number.isInteger(level) || level < 1 || level > battlePass.levels.length || !track) return fail("Esa recompensa no existe.", 400);

  const { data, error } = await supabase.rpc("claim_battle_pass_reward", { p_season_id: battlePass.season.id, p_level: level, p_track: track });
  if (error) {
    if (isNotMigrated(error.code)) return fail("El Pase Estelar todavía no está activo.", 503);
    if (error.code === "42501") return fail("Esta recompensa es del pase premium.", 403);
    if (error.code === "P0001") return fail("Te faltan estrellas para este nivel.", 409);
    if (error.code === "P0003") return fail("La temporada no está activa.", 409);
    if (error.code === "P0002") return fail("Esa recompensa no existe.", 404);
    if (error.code === "P0004") return fail("Reclama primero el nivel anterior.", 409);
    console.error("[BattlePass] Claim failed.", { code: error.code });
    return fail("No se pudo reclamar. Intenta de nuevo.", 503);
  }
  const row = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({
    claimed: Boolean(row?.success) || Boolean(row?.already_owned),
    coinsGranted: Number(row?.coins_granted ?? 0),
    offerId: row?.offer_id ?? null,
    // Si te tocó una alternativa (ya tenías el premio), su nombre.
    offerName: row?.offer_id ? NAMES.get(row.offer_id) ?? null : null,
    alreadyOwned: Boolean(row?.already_owned),
    coins: Number(row?.new_balance ?? 0),
  }, { headers: NO_STORE });
}
