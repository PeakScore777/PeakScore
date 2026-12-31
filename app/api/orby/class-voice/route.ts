import { NextResponse } from "next/server";
import { GoogleGenAI, Modality } from "@google/genai";
import { authMessage, requireUser } from "@/lib/supabase/require-user";
import { createClient } from "@/lib/supabase/server";
import { isGeminiFreeTierConfigured, isGeminiLiveAdultTester, shouldBlockGeminiApiForStudentAudience } from "@/lib/ai/provider-free-tier";
import { readerInstruction } from "@/lib/ai/omegax-delivery";
import { REPLICATION_BODY_LIMIT, readVoiceSample, replicationStatus } from "@/lib/ai/omegax-my-voice";
import { classVoiceFor } from "@/lib/ai/orby-voice-config";
import { getContentLengthError, isSameOriginMutation } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The class's voice is Gemini Live itself (native audio, the voice the
 * student hears in Live), used as a reader: the session only reads aloud the
 * exact lines the lesson stream produced. Gemini TTS's free tier allows only a
 * few lines per minute, which is why the class kept falling back to the
 * browser voice. Adult testers only (students stay blocked from Gemini API).
 */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "La solicitud no es válida." }, { status: 403 });
  const sizeError = getContentLengthError(request, REPLICATION_BODY_LIMIT);
  if (sizeError) return NextResponse.json({ error: sizeError.message }, { status: sizeError.status });
  const supabase = await createClient();
  const { user, failure } = await requireUser(supabase, { attempts: 1 });
  if (failure) return NextResponse.json({ error: authMessage(failure, "Inicia sesión."), code: failure.reason, transient: failure.transient }, { status: failure.status, headers: { "Cache-Control": "no-store" } });
  if ((shouldBlockGeminiApiForStudentAudience() && !isGeminiLiveAdultTester(user.email)) || !isGeminiFreeTierConfigured()) {
    return NextResponse.json({ available: false }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const body = await request.json().catch(() => null) as { pace?: unknown; tutor?: unknown; voice?: unknown; sample?: unknown } | null;
  const tutor = classVoiceFor(body?.tutor, body?.voice);
  const rawPace = typeof body?.pace === "number" && Number.isFinite(body.pace) ? body.pace : 1;
  const pace = Math.min(3, Math.max(0.7, rawPace));
  // His own voice: only where the account has it, only with a sample he recorded and accepted. It is used for this token and not kept.
  const own = replicationStatus().available ? readVoiceSample(body?.sample) : null;
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const model = "gemini-3.8-live";
  const now = Date.now();
  try {
    const googleAI = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1alpha", timeout: 12_000 } });
    const authToken = await googleAI.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(now + 2 * 60 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(now + 60 * 1000).toISOString(),
        liveConnectConstraints: {
          model,
          config: {
            responseModalities: [Modality.AUDIO],
            // 0 gave every sentence the same melody. No languageCode either: native audio chooses it from the text and the instruction.
            temperature: 0.8,
            systemInstruction: readerInstruction(tutor.style, pace),
            speechConfig: { voiceConfig: own ? { replicatedVoiceConfig: { mimeType: own.mimeType, voiceSampleAudio: own.data } } : { prebuiltVoiceConfig: { voiceName: tutor.name } } },
            contextWindowCompression: { slidingWindow: {} },
            // A text transcript of the audio Live produces: the page uses it to
            // know when the sentence has been fully said and stop a repeat.
            outputAudioTranscription: {},
          },
        },
      },
    });
    const token = typeof authToken.name === "string" ? authToken.name : "";
    if (!token) return NextResponse.json({ available: false }, { status: 502 });
    return NextResponse.json({ available: true, token, model, voiceName: own ? "propia" : tutor.name, acting: process.env.OMEGAX_VOICE_ACTING !== "off" }, { headers: { "Cache-Control": "no-store" } });
  } catch (caught) {
    console.error("[OmegaX Live voice] Token failed:", caught instanceof Error ? caught.message : caught);
    return NextResponse.json({ available: false }, { status: 502 });
  }
}
