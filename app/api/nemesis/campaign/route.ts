import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getContentLengthError, isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { isValidCampaign } from "@/lib/nemesis/campaign";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The student's own NEMESIS campaign (one row per account). Every query runs
 * with the student's session, so RLS decides and not this file. Until the
 * migration 20261228120000_nemesis_campaigns.sql is applied it answers 503
 * NO_TABLE and the campaign keeps working from the browser copy.
 */
const headers = { "Cache-Control": "private, no-store" };
const LIMIT = 120 * 1024;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });
const missing = (code?: string) => code === "42P01" || code === "PGRST205";

async function session() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  return { supabase, user: error ? null : user };
}

export async function GET() {
  const { supabase, user } = await session();
  if (!user) return fail("UNAUTHENTICATED", 401);
  const { data, error } = await supabase.from("nemesis_campaigns").select("seq,data").eq("user_id", user.id).maybeSingle();
  if (error) return fail(missing(error.code) ? "NO_TABLE" : "UNAVAILABLE", 503);
  return NextResponse.json({ item: data ?? null }, { headers });
}

export async function PUT(request: Request) {
  if (!isSameOriginMutation(request)) return fail("FORBIDDEN", 403);
  const size = getContentLengthError(request, LIMIT);
  if (size) return fail(size.message, size.status);
  const { supabase, user } = await session();
  if (!user) return fail("UNAUTHENTICATED", 401);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse((await readBodyWithinLimit(request, LIMIT)) ?? "") as Record<string, unknown>;
  } catch {
    return fail("BAD_REQUEST", 400);
  }
  const seq = typeof body?.seq === "number" && Number.isSafeInteger(body.seq) && body.seq > 0 && body.seq < Date.now() + 86_400_000 ? body.seq : null;
  if (!seq || !isValidCampaign(body.data)) return fail("BAD_REQUEST", 400);
  // user_id is never taken from the body; a trigger keeps the newest copy when two devices race.
  const { error } = await supabase.from("nemesis_campaigns").upsert({ user_id: user.id, seq, data: body.data }, { onConflict: "user_id" });
  if (error) return fail(missing(error.code) ? "NO_TABLE" : "UNAVAILABLE", 503);
  return NextResponse.json({ saved: true }, { headers });
}

/** "Nueva campaña", after the student confirmed it in the interface. */
export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) return fail("FORBIDDEN", 403);
  const { supabase, user } = await session();
  if (!user) return fail("UNAUTHENTICATED", 401);
  const { error } = await supabase.from("nemesis_campaigns").delete().eq("user_id", user.id);
  if (error) return fail(missing(error.code) ? "NO_TABLE" : "UNAVAILABLE", 503);
  return NextResponse.json({ deleted: true }, { headers });
}
