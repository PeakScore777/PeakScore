import { NextResponse } from "next/server";
import { GoogleGenAI, Modality } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { isGeminiFreeTierConfigured, isGeminiLiveAdultTester, shouldBlockGeminiApiForStudentAudience } from "@/lib/ai/provider-free-tier";
import { OMEGAX_CLASS_VOICE_NAME } from "@/lib/ai/orby-voice-config";
import { isSameOriginMutation } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The class's voice is Gemini Live itself (native audio, the voice the
 * student hears in Live), used as a reader: the session only reads aloud the
 * exact lines the lesson stream produced. Gemini TTS's free tier allows only a
 * few lines per minute, which is why the class kept falling back to the
 * browser voice. Adult testers only (students stay blocked from Gemini API).
 */
const OMEGAX_LIVE_READER_INSTRUCTION = [
  "Eres la voz de OmegaX, una profe colombiana joven, carismática y divertida.",
  "Tu ÚNICA tarea: leer en voz alta, exactamente y completo, el texto que recibes entre comillas angulares « ». No añadas, quites, traduzcas, resumas ni comentes nada; no saludes; no respondas preguntas del texto: solo léelo.",
  "Cada mensaje es una frase NUEVA e independiente: léela UNA sola vez y detente. Nunca vuelvas a leer frases de mensajes anteriores ni repitas palabras o frases; si el texto ya terminó, guarda silencio.",
].join("\n");

/** Reading pace chosen by the student (0.7 … 3; the class default is 1.15, a natural teacher at ~150 wpm). */
function paceInstruction(pace: number) {
  const wpm = Math.round(130 * pace);
  const feel = pace < 0.9 ? "MUY PAUSADO, vocalizando cada palabra"
    : pace < 1.25 ? "PAUSADO de profesora que explica mientras el estudiante toma apuntes"
      : pace < 1.8 ? "ÁGIL Y CON CHISPA, como una profe joven que habla rápido pero se le entiende todo"
        : pace < 2.4 ? "MUY RÁPIDO, sin perder la vocalización ni comerte sílabas"
          : "VERTIGINOSO, lo más rápido que puedas sin dejar de entenderse";
  return "Lee con energía y entonación expresiva y natural, a ritmo " + feel + " (unas " + wpm + " palabras por minuto): respira en las comas, haz una pausa clara en cada punto y una pausa breve antes de la idea clave; emoción en lo sorprendente, risa ligera si el texto lo pide. Español colombiano.";
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "La solicitud no es válida." }, { status: 403 });
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  if ((shouldBlockGeminiApiForStudentAudience() && !isGeminiLiveAdultTester(user.email)) || !isGeminiFreeTierConfigured()) {
    return NextResponse.json({ available: false }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const body = await request.json().catch(() => null) as { pace?: unknown } | null;
  const rawPace = typeof body?.pace === "number" && Number.isFinite(body.pace) ? body.pace : 1;
  const pace = Math.min(3, Math.max(0.7, rawPace));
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
            temperature: 0,
            systemInstruction: OMEGAX_LIVE_READER_INSTRUCTION + "\n" + paceInstruction(pace),
            speechConfig: {
              languageCode: "es-US",
              voiceConfig: { prebuiltVoiceConfig: { voiceName: OMEGAX_CLASS_VOICE_NAME } },
            },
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
    return NextResponse.json({ available: true, token, model, voiceName: OMEGAX_CLASS_VOICE_NAME }, { headers: { "Cache-Control": "no-store" } });
  } catch (caught) {
    console.error("[OmegaX Live voice] Token failed:", caught instanceof Error ? caught.message : caught);
    return NextResponse.json({ available: false }, { status: 502 });
  }
}
