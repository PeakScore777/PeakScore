import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const { data, error } = await supabase.rpc("get_miguel_security_status");
  if (error) {
    if (error.code === "42883" || error.code === "PGRST202") {
      return NextResponse.json({
        error: "Miguel todavía no está desplegado en esta base de datos. No podemos confirmar que sus defensas automáticas estén activas.",
        code: "MIGUEL_NOT_DEPLOYED",
      }, {
        status: 503,
        headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
      });
    }

    return fail(
      error.code === "42501"
        ? "Solo el Founder puede consultar los incidentes de seguridad."
        : "No se pudo verificar el estado de seguridad. No asumas que Miguel está operativo.",
      error.code === "42501" ? 403 : 503,
    );
  }

  return NextResponse.json({ security: data }, {
    status: 200,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const body = await readBodyWithinLimit(request, 2_048);
  if (body === null) return fail("La solicitud supera el tamaño permitido o no es válida.", 413);

  let payload: {
    action?: unknown;
    incident_id?: unknown;
    target_user_id?: unknown;
    reason?: unknown;
  };
  try { payload = JSON.parse(body); }
  catch { return fail("El formato de la solicitud no es válido.", 400); }

  const reason = typeof payload.reason === "string" ? payload.reason.trim().slice(0, 500) : "";
  if (reason.length < 3) {
    return fail("Escribe una razón de al menos 3 caracteres para dejar constancia.", 400);
  }

  if (payload.action === "resolve_urgent_hold") {
    const targetUserId = typeof payload.target_user_id === "string" ? payload.target_user_id : "";
    if (!UUID.test(targetUserId) || targetUserId === user.id) {
      return fail("El miembro indicado no es válido.", 400);
    }

    const { data, error } = await supabase.rpc("resolve_miguel_urgent_hold", {
      p_target_user_id: targetUserId,
      p_reason: reason,
    });
    if (error || data !== true) {
      const denied = error?.code === "42501";
      const invalid = error?.code === "22023";
      return fail(
        denied ? "Solo el Founder puede levantar una contención urgente." :
          invalid ? "El miembro o la razón no son válidos." :
            "No se pudo levantar la contención urgente.",
        denied ? 403 : invalid ? 400 : 503,
      );
    }

    return NextResponse.json({ success: true, action: "resolve_urgent_hold", target_user_id: targetUserId }, {
      status: 200,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  }

  const incidentId = typeof payload.incident_id === "string" ? payload.incident_id : "";
  if (payload.action !== "resolve" || !UUID.test(incidentId)) {
    return fail("El incidente o la acción de resolución no son válidos.", 400);
  }

  const { data, error } = await supabase.rpc("resolve_miguel_security_incident", {
    p_incident_id: incidentId,
    p_resolution: reason,
  });
  if (error || data !== true) {
    const denied = error?.code === "42501";
    const invalid = error?.code === "22023";
    return fail(
      denied ? "Solo el Founder puede resolver incidentes de seguridad." :
        invalid ? "El incidente o el motivo no son válidos." :
          "No se pudo resolver el incidente.",
      denied ? 403 : invalid ? 400 : 503,
    );
  }

  return NextResponse.json({ success: true, action: "resolve", incident_id: incidentId }, {
    status: 200,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
