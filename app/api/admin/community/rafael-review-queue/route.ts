import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? 30);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, Math.trunc(rawLimit))) : 30;

  const { data, error } = await supabase.rpc("get_rafael_review_queue", { p_limit: limit });
  if (error) {
    const denied = error.code === "42501";
    return fail(denied ? "Solo el Founder puede consultar los casos de RAFAEL." : "No se pudo cargar la cola de revisión.", denied ? 403 : 503);
  }

  return NextResponse.json(
    { cases: data ?? [] },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const body = await readBodyWithinLimit(request, 2_048);
  if (body === null) return fail("La solicitud supera el tamaño permitido o no es válida.", 413);

  let payload: { case_id?: unknown; resolution?: unknown };
  try { payload = JSON.parse(body); }
  catch { return fail("El formato de la solicitud no es válido.", 400); }

  const caseId = typeof payload.case_id === "string" ? payload.case_id : "";
  const resolution = typeof payload.resolution === "string" ? payload.resolution.trim() : "";
  if (!UUID_PATTERN.test(caseId) || resolution.length < 3 || resolution.length > 500) {
    return fail("Indica un caso válido y una resolución de 3 a 500 caracteres.", 400);
  }

  const { data, error } = await supabase.rpc("resolve_rafael_review_case", {
    p_case_id: caseId,
    p_resolution: resolution,
  });
  if (error || data !== true) {
    const denied = error?.code === "42501";
    const invalid = error?.code === "22023";
    return fail(
      denied ? "Solo el Founder puede cerrar casos de RAFAEL."
        : invalid ? "El caso o la resolución no son válidos."
          : "El caso ya no está pendiente o no se pudo actualizar.",
      denied ? 403 : invalid ? 400 : 409,
    );
  }

  return NextResponse.json(
    { success: true, case_id: caseId, status: "reviewed" },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
