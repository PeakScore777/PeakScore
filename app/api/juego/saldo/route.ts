import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/** Saldo de PeakCoins del estudiante (para el HUD del juego). */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ saldo: null }, { headers: NO_STORE });
  const { data } = await supabase.from("profiles").select("coins").eq("id", user.id).maybeSingle();
  return NextResponse.json({ saldo: data ? Number(data.coins ?? 0) : null }, { headers: NO_STORE });
}
