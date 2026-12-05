import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(message: string, status: number, code?: string) {
  return NextResponse.json({ error: message, ...(code ? { code } : {}) }, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const raw = await readBodyWithinLimit(request, 8_192);
  if (raw === null) return fail("La solicitud supera el tamaño permitido.", 413);

  let payload: {
    channel_id?: unknown;
    question?: unknown;
    options?: unknown;
    duration_hours?: unknown;
    allow_multiple?: unknown;
  };
  try {
    payload = JSON.parse(raw);
  } catch {
    return fail("El formato de la encuesta no es válido.", 400);
  }

  const channelId = typeof payload.channel_id === "string" ? payload.channel_id : "";
  const question = typeof payload.question === "string" ? payload.question.trim() : "";
  const options = Array.isArray(payload.options)
    ? payload.options.filter((item): item is string => typeof item === "string").map((item) => item.trim())
    : [];
  const durationHours = Number(payload.duration_hours ?? 24);
  const allowMultiple = payload.allow_multiple === true;

  if (!UUID_PATTERN.test(channelId)) return fail("El canal no es válido.", 400);
  if (question.length < 3 || question.length > 300) return fail("La pregunta debe tener entre 3 y 300 caracteres.", 400);
  if (options.length < 2 || options.length > 10
    || options.some((option) => option.length < 1 || option.length > 80)
    || new Set(options.map((option) => option.toLocaleLowerCase("es"))).size !== options.length) {
    return fail("Añade entre 2 y 10 respuestas distintas, de máximo 80 caracteres.", 400);
  }
  if (![1, 4, 8, 24, 72, 168, 336].includes(durationHours)) return fail("La duración no es válida.", 400);

  const { data, error } = await supabase.rpc("create_community_message_poll", {
    p_channel_id: channelId,
    p_question: question,
    p_options: options,
    p_duration_hours: durationHours,
    p_allow_multiple: allowMultiple,
  });
  if (error || !data?.length) {
    const code = error?.code ?? "POLL_CREATE_EMPTY_RESULT";
    discardCommunityBackendDiagnostic("[community-polls] create RPC failed", { code });

    if (code === "42501") {
      return fail("No tienes permisos para publicar una encuesta en este canal.", 403, code);
    }
    if (code === "22023") {
      return fail("Revisa la pregunta, las respuestas y la duración de la encuesta.", 400, code);
    }
    return fail("No se pudo publicar la encuesta.", 503, code);
  }

  const created = data[0] as { message_id: string; poll_id: string };
  return NextResponse.json({
    success: true,
    message_id: created.message_id,
    poll_id: created.poll_id,
  }, {
    status: 201,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}


function discardCommunityBackendDiagnostic(..._details: unknown[]): void {
  // Backend and bot diagnostics are intentionally not written to terminal output.
  void _details;
}
