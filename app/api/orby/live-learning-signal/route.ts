import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { normalizeIcfesSubject } from "@/lib/ai/orby-scope";
import { getContentLengthError, isSameOriginMutation } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.normalize("NFC").trim().slice(0, maxLength) : "";
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginMutation(request)) return jsonError("La solicitud no es válida.", 403);
    const sizeError = getContentLengthError(request, 6_000);
    if (sizeError) return jsonError(sizeError.message, sizeError.status);

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return jsonError("Inicia sesión para guardar tu progreso.", 401);

    const { data: rateLimit, error: rateLimitError } = await supabaseAdmin.rpc("orby_take_rate_limit", {
      p_user_id: user.id,
      p_bucket: "omegax_live_learning_signal",
      p_max_requests: 36,
      p_window_seconds: 3600,
    });
    if (rateLimitError || !rateLimit || typeof rateLimit !== "object") {
      return jsonError("El registro de aprendizaje no está disponible.", 503);
    }
    const rate = rateLimit as { allowed?: unknown; retryAfter?: unknown };
    if (rate.allowed !== true) {
      const retryAfter = typeof rate.retryAfter === "number" && Number.isFinite(rate.retryAfter)
        ? Math.max(1, Math.min(3600, Math.ceil(rate.retryAfter)))
        : 60;
      return NextResponse.json(
        { saved: false, reason: "rate_limited" },
        { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } },
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return jsonError("La señal de aprendizaje no es válida.", 400);

    const subject = normalizeIcfesSubject(body.subject);
    const topic = cleanText(body.topic, 160);
    const concept = cleanText(body.concept, 160);
    const learningState = cleanText(body.learningState, 32);
    const allowedStates = new Set(["understands", "needs_review", "misconception", "struggling"]);
    const confidence = typeof body.confidence === "number" && Number.isFinite(body.confidence)
      ? Math.max(0, Math.min(1, body.confidence))
      : 0;
    const misconception = cleanText(body.misconception, 400);
    const teachingHint = cleanText(body.teachingHint, 400);
    const conversationId = typeof body.conversationId === "string" ? body.conversationId : "";

    if (!subject || !topic || !concept || !allowedStates.has(learningState)) {
      return jsonError("Faltan el área, el tema, el concepto o el estado de comprensión.", 400);
    }
    // A signal must come from an actual student answer, not from the tutor's
    // own explanation, silence, a greeting or an unverified assumption.
    if (confidence < 0.8) {
      return NextResponse.json({ saved: false, reason: "insufficient_evidence" }, {
        headers: { "Cache-Control": "no-store" },
      });
    }
    if (conversationId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)) {
      return jsonError("La conversación no es válida.", 400);
    }

    const { error } = await supabaseAdmin.from("orby_student_learning_signals").insert({
      user_id: user.id,
      conversation_id: conversationId || null,
      subject,
      topic,
      concept,
      learning_state: learningState,
      misconception: misconception || null,
      teaching_hint: teachingHint || null,
      confidence,
    });
    if (error) {
      console.error("[OmegaX Live Learning] Signal persistence failed.", { code: error.code });
      return jsonError("No se pudo guardar esta observación de aprendizaje.", 503);
    }

    return NextResponse.json({ saved: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("No se pudo registrar el progreso de esta clase.", 500);
  }
}
