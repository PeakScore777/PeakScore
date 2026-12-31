import { NextResponse } from "next/server";
import { requireUser } from "@/lib/supabase/require-user";
import { createClient } from "@/lib/supabase/server";
import { getContentLengthError, isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The student's own class state (paused classes and mastery book). Every query runs with the student's session, so RLS decides
 * and not this file. Until the migration 20261227210000_omegax_student_state.sql is applied it answers 501 NO_TABLE and the
 * class keeps working with the browser copy.
 */
const headers = { "Cache-Control": "private, no-store" };
const LIMIT = 210 * 1024;
const MAX_CLASSES = 20;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });
const kindOf = (v: unknown) => (v === "class" || v === "mastery" ? v : null);
const keyOf = (v: unknown) => (typeof v === "string" && /^[a-z0-9:-]{1,160}$/.test(v) ? v : null);
/**
 * Three different failures, told apart so the class reacts to each: the table was never created (501, asking again is useless),
 * the row security said no (403, useless too), and the database could not answer now (503, asked again later).
 */
const dbFailure = (code?: string) => {
  const [error, status] = code === "42P01" || code === "PGRST205" ? ["NO_TABLE", 501] as const : code === "42501" ? ["RLS_DENIED", 403] as const : ["UNAVAILABLE", 503] as const;
  console.warn("[OmegaX Class State] " + error, { code: code || "sin respuesta" });
  return fail(error, status);
};

async function session() {
  const supabase = await createClient();
  return { supabase, ...await requireUser(supabase) };
}

export async function GET(request: Request) {
  const { supabase, user, failure } = await session();
  if (failure) return fail(failure.reason, failure.status);
  const params = new URL(request.url).searchParams;
  const kind = kindOf(params.get("kind")), key = keyOf(params.get("key"));
  if (!kind || !key) return fail("BAD_REQUEST", 400);
  const { data, error } = await supabase.from("omegax_student_state").select("seq,data").eq("user_id", user.id).eq("kind", kind).eq("key", key).maybeSingle();
  if (error) return dbFailure(error.code);
  return NextResponse.json({ item: data ?? null }, { headers });
}

export async function PUT(request: Request) {
  if (!isSameOriginMutation(request)) return fail("FORBIDDEN", 403);
  const size = getContentLengthError(request, LIMIT);
  if (size) return fail(size.message, size.status);
  const { supabase, user, failure } = await session();
  if (failure) return fail(failure.reason, failure.status);
  let body: Record<string, unknown>;
  try { body = JSON.parse(await readBodyWithinLimit(request, LIMIT) ?? "") as Record<string, unknown>; } catch { return fail("BAD_REQUEST", 400); }
  const kind = kindOf(body?.kind), key = keyOf(body?.key);
  const seq = typeof body?.seq === "number" && Number.isSafeInteger(body.seq) && body.seq > 0 && body.seq < Date.now() + 86_400_000 ? body.seq : null;
  if (!kind || !key || !seq || !body.data || typeof body.data !== "object" || Array.isArray(body.data)) return fail("BAD_REQUEST", 400);
  // An older copy (another tab, a slow request) never overwrites a newer one: a trigger in the table enforces it atomically.
  const { error } = await supabase.from("omegax_student_state").upsert({ user_id: user.id, kind, key, seq, data: body.data }, { onConflict: "user_id,kind,key" });
  if (error) return dbFailure(error.code);
  if (kind === "class") {
    const { data: extra } = await supabase.from("omegax_student_state").select("key").eq("user_id", user.id).eq("kind", "class").order("seq", { ascending: false }).range(MAX_CLASSES, MAX_CLASSES + 19);
    if (extra?.length) await supabase.from("omegax_student_state").delete().eq("user_id", user.id).eq("kind", "class").in("key", extra.map((row) => row.key as string));
  }
  return NextResponse.json({ saved: true }, { headers });
}

export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) return fail("FORBIDDEN", 403);
  const { supabase, user, failure } = await session();
  if (failure) return fail(failure.reason, failure.status);
  const key = keyOf(new URL(request.url).searchParams.get("key"));
  if (!key) return fail("BAD_REQUEST", 400);
  const { error } = await supabase.from("omegax_student_state").delete().eq("user_id", user.id).eq("kind", "class").eq("key", key);
  if (error) return dbFailure(error.code);
  return NextResponse.json({ deleted: true }, { headers });
}
