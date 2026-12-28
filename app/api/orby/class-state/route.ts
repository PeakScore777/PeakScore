import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getContentLengthError, isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The student's own class state (paused classes and mastery book). Every query runs with the student's session, so RLS decides
 * and not this file. Until the migration 20261227210000_omegax_student_state.sql is applied it answers 503 NO_TABLE and the
 * class keeps working with the browser copy.
 */
const headers = { "Cache-Control": "private, no-store" };
const LIMIT = 210 * 1024;
const MAX_CLASSES = 20;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });
const kindOf = (v: unknown) => (v === "class" || v === "mastery" ? v : null);
const keyOf = (v: unknown) => (typeof v === "string" && /^[a-z0-9:-]{1,160}$/.test(v) ? v : null);
const missing = (code?: string) => code === "42P01" || code === "PGRST205";

async function session() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return { supabase, user: error ? null : user };
}

export async function GET(request: Request) {
  const { supabase, user } = await session();
  if (!user) return fail("UNAUTHENTICATED", 401);
  const params = new URL(request.url).searchParams;
  const kind = kindOf(params.get("kind")), key = keyOf(params.get("key"));
  if (!kind || !key) return fail("BAD_REQUEST", 400);
  const { data, error } = await supabase.from("omegax_student_state").select("seq,data").eq("user_id", user.id).eq("kind", kind).eq("key", key).maybeSingle();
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
  try { body = JSON.parse(await readBodyWithinLimit(request, LIMIT) ?? "") as Record<string, unknown>; } catch { return fail("BAD_REQUEST", 400); }
  const kind = kindOf(body?.kind), key = keyOf(body?.key);
  const seq = typeof body?.seq === "number" && Number.isSafeInteger(body.seq) && body.seq > 0 && body.seq < Date.now() + 86_400_000 ? body.seq : null;
  if (!kind || !key || !seq || !body.data || typeof body.data !== "object" || Array.isArray(body.data)) return fail("BAD_REQUEST", 400);
  // An older copy (another tab, a slow request) never overwrites a newer one: a trigger in the table enforces it atomically.
  const { error } = await supabase.from("omegax_student_state").upsert({ user_id: user.id, kind, key, seq, data: body.data }, { onConflict: "user_id,kind,key" });
  if (error) return fail(missing(error.code) ? "NO_TABLE" : "UNAVAILABLE", 503);
  if (kind === "class") {
    const { data: extra } = await supabase.from("omegax_student_state").select("key").eq("user_id", user.id).eq("kind", "class").order("seq", { ascending: false }).range(MAX_CLASSES, MAX_CLASSES + 19);
    if (extra?.length) await supabase.from("omegax_student_state").delete().eq("user_id", user.id).eq("kind", "class").in("key", extra.map((row) => row.key as string));
  }
  return NextResponse.json({ saved: true }, { headers });
}

export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) return fail("FORBIDDEN", 403);
  const { supabase, user } = await session();
  if (!user) return fail("UNAUTHENTICATED", 401);
  const key = keyOf(new URL(request.url).searchParams.get("key"));
  if (!key) return fail("BAD_REQUEST", 400);
  const { error } = await supabase.from("omegax_student_state").delete().eq("user_id", user.id).eq("kind", "class").eq("key", key);
  if (error) return fail(missing(error.code) ? "NO_TABLE" : "UNAVAILABLE", 503);
  return NextResponse.json({ deleted: true }, { headers });
}
