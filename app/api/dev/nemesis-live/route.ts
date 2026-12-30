import { NextResponse } from "next/server";
import { GoogleGenAI, Modality, type FunctionDeclaration } from "@google/genai";
import { BOARD_TOOLS } from "@/lib/nemesis/board-tools";
import { LAB_MODELS, liveLabGate } from "@/lib/nemesis/dev/live-gate";
import { liveInstruction, parseLiveContext } from "@/lib/nemesis/live-persona";
import { isSameOriginMutation } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** One-use token for the Gemini Live laboratory. The key stays here; see live-gate.ts for who gets in. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { context?: unknown; model?: unknown; tester?: unknown; resume?: unknown } | null;
  const gate = liveLabGate(process.env, request.headers.get("host"), body?.tester);
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status, headers: NO_STORE });
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "La solicitud no es válida." }, { status: 403, headers: NO_STORE });
  const model = LAB_MODELS.find((m) => m === body?.model) ?? LAB_MODELS[0];
  const resume = typeof body?.resume === "string" && body.resume.length < 2000 ? body.resume : undefined;
  const now = Date.now();
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY?.trim() ?? "", httpOptions: { apiVersion: "v1alpha", timeout: 12_000 } });
    const minted = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(now + 15 * 60_000).toISOString(),
        newSessionExpireTime: new Date(now + 60_000).toISOString(),
        liveConnectConstraints: {
          model,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: liveInstruction(parseLiveContext(body?.context), true),
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: process.env.NEMESIS_LIVE_VOICE?.trim() || "Kore" } } },
            tools: [{ functionDeclarations: BOARD_TOOLS as unknown as FunctionDeclaration[] }],
            contextWindowCompression: { slidingWindow: {} },
            sessionResumption: resume ? { handle: resume } : {},
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        },
      },
    });
    if (!minted.name) return NextResponse.json({ error: "Google no devolvió un token." }, { status: 502, headers: NO_STORE });
    return NextResponse.json({ token: minted.name, model }, { headers: NO_STORE });
  } catch (caught) {
    console.error("[nemesis live-lab]", caught instanceof Error ? caught.message : caught);
    return NextResponse.json({ error: `Google rechazó la petición: ${caught instanceof Error ? caught.message.slice(0, 200) : "error desconocido"}` }, { status: 502, headers: NO_STORE });
  }
}
