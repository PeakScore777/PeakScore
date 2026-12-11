import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fail(error: string, status: number) {
  return NextResponse.json({ error }, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginMutation(request)) return fail("Origen no autorizado.", 403);

  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return fail("Identificador de auditoría inválido.", 400);
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) return fail("No se pudo verificar el rol administrativo.", 500);
  if (profile?.role !== "admin") return fail("No tienes permiso para revisar videos.", 403);

  const rawBody = await readBodyWithinLimit(request, 8_000);
  if (rawBody === null) return fail("La solicitud supera el tamaño permitido.", 413);

  let body: unknown;
  try { body = JSON.parse(rawBody); } catch { return fail("Solicitud inválida.", 400); }
  if (!body || typeof body !== "object") return fail("Solicitud inválida.", 400);

  const input = body as Record<string, unknown>;
  const action = input.action;
  const note = typeof input.note === "string"
    ? input.note.normalize("NFC").replace(/\s+/g, " ").trim()
    : "";

  if (action !== "clear" && action !== "takedown") return fail("Acción no permitida.", 400);
  if (note.length > 1000 || (action === "takedown" && note.length < 10)) {
    return fail("Para retirar una publicación escribe un motivo de entre 10 y 1.000 caracteres.", 400);
  }

  const { data, error } = await supabaseAdmin.rpc("review_creator_video_human_audit", {
    p_audit_id: id,
    p_admin_id: user.id,
    p_action: action,
    p_note: note || null,
  });

  if (error) {
    const status = error.code === "42501" ? 403
      : error.code === "P0002" ? 409
      : error.code === "22023" ? 400
      : 500;
    return fail(status === 409
      ? "Esta publicación ya fue revisada. Actualiza la cola."
      : status === 403
        ? "No tienes permiso para realizar esta acción."
        : status === 400
          ? "La acción o el motivo no son válidos."
          : "No se pudo guardar la revisión.", status);
  }

  return NextResponse.json({ success: true, result: data }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
