import { NextResponse } from "next/server";
import { GoogleGenAI, Modality } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { isGeminiFreeTierConfigured, isGeminiLiveAdultTester, shouldBlockGeminiApiForStudentAudience } from "@/lib/ai/provider-free-tier";
import { liveInstruction, parseLiveContext } from "@/lib/nemesis/live-persona";
import { isSameOriginMutation } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MODEL = "gemini-3.8-live";
/** A darker prebuilt voice than the teacher's. */
const VOICE = process.env.NEMESIS_LIVE_VOICE?.trim() || "Kore";

/**
 * One-use token for a spoken conversation with Nemesis. Same gate as the class
 * voice of OmegaX: Google's terms do not allow this API with minors, so
 * students never get it. `probe` only answers whether it is available.
 */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "La solicitud no es válida." }, { status: 403 });
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ available: false, error: "Inicia sesión." }, { status: 401, headers: NO_STORE });
  const blocked = shouldBlockGeminiApiForStudentAudience() && !isGeminiLiveAdultTester(user.email);
  if (blocked || !isGeminiFreeTierConfigured()) return NextResponse.json({ available: false, reason: blocked ? "audience" : "configuration" }, { headers: NO_STORE });
  const body: unknown = await request.json().catch(() => null);
  if ((body as { probe?: unknown } | null)?.probe === true) return NextResponse.json({ available: true }, { headers: NO_STORE });
  const now = Date.now();
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY?.trim() ?? "", httpOptions: { apiVersion: "v1alpha", timeout: 12_000 } });
    const minted = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(now + 15 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(now + 60 * 1000).toISOString(),
        liveConnectConstraints: {
          model: MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            temperature: 0.8,
            systemInstruction: liveInstruction(parseLiveContext(body)),
            speechConfig: { languageCode: "es-US", voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
            contextWindowCompression: { slidingWindow: {} },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        },
      },
    });
    if (typeof minted.name !== "string" || !minted.name) return NextResponse.json({ available: false }, { status: 502, headers: NO_STORE });
    return NextResponse.json({ available: true, token: minted.name, model: MODEL }, { headers: NO_STORE });
  } catch (caught) {
    console.error("[nemesis live] no se pudo crear el token:", caught instanceof Error ? caught.message : caught);
    return NextResponse.json({ available: false }, { status: 502, headers: NO_STORE });
  }
}
