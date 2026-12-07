import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { OMEGAX_CLASS_VOICE_NAME, OMEGAX_CLASS_VOICE_STYLE, ORBY_VOICE_NAME, ORBY_VOICE_STYLE } from "@/lib/ai/orby-voice-config";
import { normalizeGeminiTtsAudio } from "@/lib/ai/orby-tts-audio";
import { classifyGeminiTtsFailure } from "@/lib/ai/orby-tts-errors";
import { GEMINI_API_STUDENT_AUDIENCE_BLOCK, isGeminiFreeTierConfigured, isGeminiLiveAdultTester, shouldBlockGeminiApiForStudentAudience } from "@/lib/ai/provider-free-tier";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = "gemini-3.8-flash-lite-tts";

// The live class uses the best TTS model this key can reach (full Flash TTS
// sounds closer to Gemini Live than Flash-Lite). Cached for 10 minutes.
let classTtsModelCache: { model: string; at: number } | null = null;
async function pickClassTtsModel(apiKey: string): Promise<string> {
  const configured = process.env.OMEGAX_CLASS_TTS_MODEL?.trim() ?? "";
  if (/^gemini-[a-z0-9.-]+-tts$/i.test(configured)) return configured;
  if (classTtsModelCache && Date.now() - classTtsModelCache.at < 600_000) return classTtsModelCache.model;
  let chosen = MODEL;
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
      headers: { "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(3_000),
      cache: "no-store",
    });
    const payload = await response.json().catch(() => null) as { models?: Array<{ name?: string }> } | null;
    const names = (payload?.models ?? []).map((model) => String(model.name ?? "").replace("models/", "")).filter((name) => /tts/i.test(name));
    const score = (name: string) => {
      const version = Number(name.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
      const tier = /lite/i.test(name) ? 1 : /flash/i.test(name) ? 3 : /pro/i.test(name) ? 2 : 0;
      return tier * 100 + version - (/preview/i.test(name) ? 0.01 : 0);
    };
    const best = names.sort((a, b) => score(b) - score(a))[0];
    if (best) chosen = best;
  } catch {
    // Keep the default model.
  }
  classTtsModelCache = { model: chosen, at: Date.now() };
  return chosen;
}
const MAX_TEXT_LENGTH = 900;
const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

function jsonError(error: string, code: string, status: number) {
  return NextResponse.json({ error, code }, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return jsonError("Inicia sesión para escuchar a Orby.", "UNAUTHORIZED", 401);
    }

    // Gemini API is not eligible for PeakScore's student-facing audience.
    // Do not send speech text to the provider, even when API keys are configured.
    if (shouldBlockGeminiApiForStudentAudience() && !isGeminiLiveAdultTester(user.email)) {
      return jsonError(
        GEMINI_API_STUDENT_AUDIENCE_BLOCK.error,
        GEMINI_API_STUDENT_AUDIENCE_BLOCK.code,
        403,
      );
    }

    if (!isGeminiFreeTierConfigured()) {
      return jsonError(
        "La voz está desactivada: el servidor no ha confirmado el plan gratuito ni la autorización de uso de datos de Gemini. No se ha enviado ninguna solicitud al proveedor.",
        "GEMINI_FREE_TIER_NOT_CONFIRMED",
        503,
      );
    }

    // Free-tier Gemini requests may be used to improve Google's products.
    // Reuse the project's explicit production privacy approval for Live audio.
    if (process.env.NODE_ENV === "production" && process.env.ORBY_GEMINI_LIVE_ENABLED !== "true") {
      return jsonError(
        "La voz alternativa está desactivada mientras terminamos la configuración de privacidad de Gemini.",
        "TTS_PRIVACY_NOT_APPROVED",
        503,
      );
    }

    // TTS shares Gemini Live's explicit Preview opt-in. Production remains
    // closed unless its existing privacy flag is enabled. Google enforces
    // the model's free-tier quota and returns 429 when that quota is exhausted.

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return jsonError("La voz gratuita de Orby no está configurada.", "TTS_NOT_CONFIGURED", 503);
    }

    const body = await request.json().catch(() => null) as { text?: unknown; persona?: unknown } | null;
    // The live class uses an upbeat teacher voice; every other caller keeps Orby's voice.
    const classPersona = body?.persona === "omegax-class";
    const voiceName = classPersona ? OMEGAX_CLASS_VOICE_NAME : ORBY_VOICE_NAME;
    const voiceStyle = classPersona ? OMEGAX_CLASS_VOICE_STYLE : ORBY_VOICE_STYLE;
    const text = typeof body?.text === "string"
      ? body.text.replace(/\s+/g, " ").trim()
      : "";
    if (!text || text.length > MAX_TEXT_LENGTH) {
      return jsonError(
        "La frase de voz debe contener entre 1 y 900 caracteres.",
        "INVALID_TTS_INPUT",
        400,
      );
    }

    const { data: limitData, error: limitError } = await supabaseAdmin.rpc("orby_take_rate_limit", {
      p_user_id: user.id,
      p_bucket: "orby_voice_speech",
      p_max_requests: classPersona ? 40 : 20,
      p_window_seconds: 60,
    });
    if (limitError || !limitData || typeof limitData !== "object") {
      return jsonError("La voz de Orby no está disponible temporalmente.", "RATE_LIMIT_UNAVAILABLE", 503);
    }
    const limit = limitData as { allowed?: boolean; retryAfter?: number };
    if (!limit.allowed) {
      return NextResponse.json({
        error: "Orby necesita una pausa breve antes de seguir leyendo.",
        code: "RATE_LIMITED",
      }, {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(Math.max(1, Math.min(3600, Number(limit.retryAfter) || 60))),
        },
      });
    }

    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
    // Gemini 3.8 Flash TTS supports GenerateContent, not the Interactions API.
    // Calling interactions.create here returned provider errors for every
    // fallback utterance, leaving the student with text and no spoken answer.
    const ttsModel = classPersona ? await pickClassTtsModel(apiKey) : MODEL;
    const generation = await ai.models.generateContent({
      model: ttsModel,
      contents: [{
        role: "user",
        parts: [{
          text,
          // speechMetadata is request metadata, not text to be read aloud.
          speechMetadata: { style: voiceStyle },
        } as never],
      }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName } },
        },
      },
    });

    const audioPart = generation.candidates?.[0]?.content?.parts?.find(
      (part) => typeof part.inlineData?.data === "string" && part.inlineData.data.length > 0,
    );
    const audioBase64 = audioPart?.inlineData?.data;
    const audioMimeType = audioPart?.inlineData?.mimeType;
    if (typeof audioBase64 !== "string" || !audioBase64) {
      console.error("[Orby Gemini TTS] GenerateContent completed without inline audio.", {
        finishReason: generation.candidates?.[0]?.finishReason,
        promptFeedback: generation.promptFeedback?.blockReason,
      });
      return jsonError("Gemini no devolvió audio. La respuesta permanece disponible por escrito.", "TTS_EMPTY_AUDIO", 502);
    }

    // Unary Gemini 3.8 TTS returns a complete audio/wav RIFF file by default.
    // Preserve that header; only wrap raw audio/l16 PCM when explicitly indicated.
    const wav = normalizeGeminiTtsAudio(audioBase64, audioMimeType, MAX_AUDIO_BYTES);
    if (!wav) {
      console.error("[Orby Gemini TTS] Provider returned an unsupported or malformed audio payload.", {
        mimeType: audioMimeType,
        encodedLength: audioBase64.length,
        finishReason: generation.candidates?.[0]?.finishReason,
      });
      return jsonError("Gemini devolvió un audio con formato no válido.", "TTS_INVALID_AUDIO", 502);
    }
    return new Response(new Uint8Array(wav), {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Content-Length": String(wav.byteLength),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const failureKind = classifyGeminiTtsFailure(error);
    if (failureKind === "quota_exhausted") {
      return jsonError(
        "Se agotó la cuota gratuita de Gemini TTS. La respuesta sigue visible y no se activará un servicio de pago.",
        "FREE_TIER_TTS_QUOTA_EXCEEDED",
        429,
      );
    }
    if (failureKind === "rate_limited") {
      return NextResponse.json({
        error: "Gemini TTS está recibiendo demasiadas solicitudes temporalmente. Espera un momento.",
        code: "RATE_LIMITED",
      }, {
        status: 429,
        headers: { "Retry-After": "15", "Cache-Control": "no-store" },
      });
    }
    console.error("[Orby Gemini TTS] Speech generation failed.", {
      name: error instanceof Error ? error.name : "UnknownError",
      status: error && typeof error === "object" && "status" in error
        ? (error as { status?: unknown }).status
        : undefined,
    });
    return jsonError(
      "No se pudo generar el audio gratuito. La respuesta sigue disponible por escrito y no se usará otro proveedor.",
      "TTS_PROVIDER_ERROR",
      503,
    );
  }
}
