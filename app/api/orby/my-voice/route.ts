import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { replicationStatus } from "@/lib/ai/omegax-my-voice";
import { isGeminiLiveAdultTester } from "@/lib/ai/provider-free-tier";

export const dynamic = "force-dynamic";

/** Whether «Usar mi voz» can be turned on here. A voice is biometric data: only accounts of confirmed adults, never a student's by default. */
export async function GET() {
  const headers = { "Cache-Control": "private, no-store" }, supabase = await createClient(), { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ available: false, reason: "Inicia sesión." }, { status: 401, headers });
  if (!isGeminiLiveAdultTester(user.email)) return NextResponse.json({ available: false, reason: "Solo está pensada para cuentas de personas adultas autorizadas." }, { headers });
  return NextResponse.json(replicationStatus(), { headers });
}
