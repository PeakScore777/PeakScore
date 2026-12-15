import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/**
 * ¿El jugador es administrador de PeakScore? Solo habilita los atajos del
 * juego (partida local). Las PeakCoins y los accesorios siguen validándose
 * en el servidor, así que esto no regala nada real.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ admin: false }, { headers: NO_STORE });
  const { data, error } = await supabaseAdmin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return NextResponse.json({ admin: !error && data?.role === "admin" }, { headers: NO_STORE });
}
