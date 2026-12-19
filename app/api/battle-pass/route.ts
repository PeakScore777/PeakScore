import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isNotMigrated } from "@/lib/avatar/avatar-ownership";
import battlePass from "@/lib/avatar/battle-pass.json";
import passPool from "@/lib/avatar/battle-pass-pool.json";

type PoolOffer = { offerId: string; name: string; rarity: string; unit: number; piece: { id: string; variant?: string; colors?: Record<string, string> } };
const POOL = new Map((passPool.pool as PoolOffer[]).map((o) => [o.offerId, o]));

/** Premio personalizado de una casilla, listo para la pantalla del pase. */
function swapReward(row: { offer_id: string | null; compensation_coins: number }) {
  if (!row.offer_id) {
    const amount = Number(row.compensation_coins ?? 0);
    return { kind: "coins", amount, name: `${amount} PeakCoins (ya tenías este premio)`, rarity: "rare" };
  }
  const o = POOL.get(row.offer_id);
  if (!o) return null;
  return { kind: "offer", offerId: o.offerId, name: o.name, rarity: o.rarity, value: o.unit, piece: o.piece };
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/** Estado del Pase Estelar del estudiante: estrellas, premium y lo reclamado. */
export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ signedIn: false, ready: false, stars: 0, premium: false, claims: [] }, { headers: NO_STORE });
  }

  const { data, error } = await supabase.rpc("get_my_battle_pass", { p_season_id: battlePass.season.id });
  if (error) {
    if (!isNotMigrated(error.code)) console.error("[BattlePass] Status failed.", { code: error.code });
    return NextResponse.json({ signedIn: true, ready: false, stars: 0, premium: false, claims: [] }, { headers: NO_STORE });
  }
  const row = Array.isArray(data) ? data[0] : data;
  const { data: profile } = await supabase.from("profiles").select("coins").eq("id", user.id).maybeSingle();
  // Si ya tienes un premio, el servidor te asigna otro (misma categoría o rareza) o PeakCoins.
  const swaps: Record<string, unknown> = {};
  const { data: swapRows, error: swapError } = await supabase.rpc("get_my_battle_pass_swaps", { p_season_id: battlePass.season.id });
  if (swapError) {
    if (!isNotMigrated(swapError.code)) console.error("[BattlePass] Swaps failed.", { code: swapError.code });
  } else {
    for (const r of (swapRows ?? []) as { level: number; track: string; offer_id: string | null; compensation_coins: number }[]) {
      const reward = swapReward(r);
      if (reward) swaps[`${r.level}:${r.track}`] = reward;
    }
  }
  return NextResponse.json({
    signedIn: true,
    ready: true,
    stars: Number(row?.stars ?? 0),
    premium: Boolean(row?.premium),
    claims: Array.isArray(row?.claims) ? row.claims : [],
    week: Number(row?.week ?? 0),
    missions: row?.missions ?? {},
    coins: Number(profile?.coins ?? 0),
    swaps,
  }, { headers: NO_STORE });
}
