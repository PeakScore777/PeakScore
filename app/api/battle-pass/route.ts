import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isNotMigrated } from "@/lib/avatar/avatar-ownership";
import battlePass from "@/lib/avatar/battle-pass.json";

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
  return NextResponse.json({
    signedIn: true,
    ready: true,
    stars: Number(row?.stars ?? 0),
    premium: Boolean(row?.premium),
    claims: Array.isArray(row?.claims) ? row.claims : [],
    week: Number(row?.week ?? 0),
    missions: row?.missions ?? {},
    coins: Number(profile?.coins ?? 0),
  }, { headers: NO_STORE });
}
