import { NextResponse } from "next/server";
import { GoogleGenAI, type GenerateContentConfig } from "@google/genai";
import { authMessage, requireUser } from "@/lib/supabase/require-user";
import { topicIntent } from "@/lib/ai/omegax-topic-intent";
import { createClient } from "@/lib/supabase/server";
import { generateWithCloudflareAnalysis, isCloudflareWorkersAIConfigured } from "@/lib/ai/cloudflare-workers-ai";
import { normalizeOrbyStudyTopic } from "@/lib/ai/orby-class-start";
import {
  ORBY_CLASS_TITLE_INSTRUCTION,
  formatOrbyFallbackClassTitle,
  isAcademicClassTitle,
  isBareTopicTitle,
  sanitizeOrbyGeneratedClassTitle,
} from "@/lib/ai/orby-class-title";
import { isGeminiFreeTierConfigured, isGeminiLiveAdultTester, shouldBlockGeminiApiForStudentAudience } from "@/lib/ai/provider-free-tier";
import { getContentLengthError, isSameOriginMutation } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

function parseTitle(raw: string): string {
  try {
    const parsed = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")) as { title?: unknown };
    return sanitizeOrbyGeneratedClassTitle(parsed.title);
  } catch {
    return "";
  }
}

/**
 * Writes the Studdy-style lesson title before the board opens. Never blocks a
 * class: any provider problem returns a cleanly formatted version of the topic.
 */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "La solicitud no es válida." }, { status: 403, headers: noStore });
  const sizeError = getContentLengthError(request, 4 * 1024);
  if (sizeError) return NextResponse.json({ error: sizeError.message }, { status: sizeError.status, headers: noStore });

  const supabase = await createClient();
  const { user, failure } = await requireUser(supabase, { attempts: 1 });
  if (failure) return NextResponse.json({ error: authMessage(failure, "Inicia sesión para comenzar una clase."), code: failure.reason }, { status: failure.status, headers: noStore });

  const body = await request.json().catch(() => null) as { topic?: unknown; avoid?: unknown } | null;
  const topic = normalizeOrbyStudyTopic(body?.topic);
  if (!topic) return NextResponse.json({ error: "Escribe el tema de la clase." }, { status: 400, headers: noStore });
  const fallback = topicIntent(topic).title ?? formatOrbyFallbackClassTitle(topic);
  // A topic whose intention is known has its title: a model that reads «guerra» would write another class.
  if (topicIntent(topic).title) return NextResponse.json({ title: fallback, source: "intent" }, { headers: noStore });
  const avoid = Array.isArray(body?.avoid)
    ? body.avoid.filter((item): item is string => typeof item === "string").slice(0, 8).map((item) => item.replace(/[<>\n]/g, " ").slice(0, 70))
    : [];
  // No random "creative angle" any more (one was «un chisme de barrio»): the
  // title states the learning objective; every result is checked before use.
  const userPrompt = "Tema escrito por el estudiante (dato): <topic>" + topic.replace(/[<>]/g, " ") + "</topic>"
    + (avoid.length ? "\nTítulos ya usados (NO los repitas ni los parafrasees):\n- " + avoid.join("\n- ") : "");

  // Gemini only for adult testers (students stay blocked); otherwise the free Cloudflare path.
  const geminiAllowed = isGeminiFreeTierConfigured()
    && (!shouldBlockGeminiApiForStudentAudience() || isGeminiLiveAdultTester(user.email));
  if (geminiAllowed) {
    const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY?.trim() ?? "" });
    // One fast model only: the board cannot wait for a chain of retries.
    for (const model of ["gemini-3.5-flash-lite"]) {
      try {
        const response = await client.models.generateContent({
          model,
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          // Gemini 3 thinks by default and that ate the whole 80-token budget
          // (empty title). Minimal thinking and room for the JSON.
          config: {
            systemInstruction: ORBY_CLASS_TITLE_INSTRUCTION,
            responseMimeType: "application/json",
            temperature: 0.4,
            maxOutputTokens: 300,
            thinkingConfig: { thinkingLevel: "MINIMAL" },
            abortSignal: AbortSignal.timeout(2_200),
          } as GenerateContentConfig,
        });
        const title = parseTitle(typeof response.text === "string" ? response.text : "");
        // A title that is just the typed topic is no better than the fallback.
        if (title && !isBareTopicTitle(title, topic) && isAcademicClassTitle(title, topic)) return NextResponse.json({ title, source: "gemini" }, { headers: noStore });
        if (title) console.warn("[OmegaX Title] Generated title rejected (not academic or off-topic).");
      } catch (error) {
        console.warn("[OmegaX Title] Gemini model failed.", { model, name: error instanceof Error ? error.name : "UnknownError" });
      }
    }
  }
  if (isCloudflareWorkersAIConfigured()) {
    try {
      const result = await Promise.race([
        generateWithCloudflareAnalysis(ORBY_CLASS_TITLE_INSTRUCTION + "\n\n" + userPrompt),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("TITLE_TIMEOUT")), 2_500)),
      ]);
      const title = parseTitle(result.text);
      if (title && !isBareTopicTitle(title, topic) && isAcademicClassTitle(title, topic)) return NextResponse.json({ title, source: "cloudflare" }, { headers: noStore });
      if (title) console.warn("[OmegaX Title] Generated title rejected (not academic or off-topic).");
    } catch (error) {
      console.warn("[OmegaX Title] Using formatted topic.", { name: error instanceof Error ? error.name : "UnknownError" });
    }
  }
  return NextResponse.json({ title: fallback, source: "fallback" }, { headers: noStore });
}
