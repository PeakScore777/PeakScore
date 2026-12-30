import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateCloudflareText, isCloudflareWorkersAIConfigured } from "@/lib/ai/cloudflare-workers-ai";
import { isCloudflareWorkersAIFreeTierConfigured } from "@/lib/ai/provider-free-tier";
import { getContentLengthError, isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { caseAsChallenge, getCase } from "@/lib/nemesis/cases";
import { CHALLENGE_BY_ID, TIER_TONE } from "@/lib/nemesis/challenges";
import { checkAnswer } from "@/lib/nemesis/debate";
import { evaluateLocally } from "@/lib/nemesis/evaluation";
import {
  NEMESIS_SYSTEM_PROMPT,
  buildUserPrompt,
  localDebate,
  parseDebateReply,
  reconcileScores,
  sanitizeMemory,
  type DebateAction,
} from "@/lib/nemesis/prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 45;

/**
 * The debate of a NEMESIS challenge. Free providers only: the free-tier
 * Cloudflare Workers AI model the OmegaX tutor already uses. Gemini is not
 * used here (it is closed to the student audience). When that model is not
 * configured, rate limited or answers something unusable, the structural
 * evaluation and the prepared counterargument of the challenge answer instead,
 * and the response says so (`source: "local"`).
 */
const headers = { "Cache-Control": "private, no-store" };
const LIMIT = 16 * 1024;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

// Soft per-instance limiter: a student cannot drain the free quota by looping. (The shared daily budget is guarded in the provider itself.)
const hits = new Map<string, number[]>();
function tooMany(userId: string): boolean {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < 10 * 60_000);
  if (recent.length >= 24) {
    hits.set(userId, recent);
    return true;
  }
  recent.push(now);
  hits.set(userId, recent);
  if (hits.size > 5_000) for (const key of hits.keys()) { hits.delete(key); break; }
  return false;
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("FORBIDDEN", 403);
  const size = getContentLengthError(request, LIMIT);
  if (size) return fail(size.message, size.status);
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return fail("UNAUTHENTICATED", 401);

  let body: Record<string, unknown>;
  try {
    body = JSON.parse((await readBodyWithinLimit(request, LIMIT)) ?? "") as Record<string, unknown>;
  } catch {
    return fail("BAD_REQUEST", 400);
  }

  const file = typeof body.challengeId === "string" ? getCase(body.challengeId.slice(0, 60)) : undefined;
  const challenge = file ? caseAsChallenge(file) : typeof body.challengeId === "string" ? CHALLENGE_BY_ID[body.challengeId] : undefined;
  const action: DebateAction | null = body.action === "counter" || body.action === "verdict" ? body.action : null;
  if (!challenge || !action) return fail("BAD_REQUEST", 400);
  const answer = checkAnswer(typeof body.answer === "string" ? body.answer : "");
  if (!answer.ok) return fail("ANSWER_INVALID", 422);
  const grudges = typeof body.grudges === "number" ? Math.max(0, Math.min(6, Math.trunc(body.grudges))) : 0;
  const firstAnswer = typeof body.firstAnswer === "string" ? body.firstAnswer.slice(0, 1500) : undefined;
  if (action === "verdict" && !firstAnswer) return fail("BAD_REQUEST", 400);

  const input = {
    challenge,
    action,
    answer: answer.text,
    firstAnswer,
    counter: typeof body.counter === "string" ? body.counter.slice(0, 900) : undefined,
    evidenceRequest: typeof body.evidenceRequest === "string" ? body.evidenceRequest.slice(0, 500) : undefined,
    memory: sanitizeMemory(body.memory),
    grudges,
    tierTone: file ? `Competencia Saber 11: ${file.competency}.` : TIER_TONE[challenge.tier],
    english: file?.lang === "en",
  };

  const revised = action === "verdict";
  const local = evaluateLocally(answer.text, challenge, { revised });
  const fallback = localDebate(input, revised);

  const modelAvailable = isCloudflareWorkersAIConfigured() && isCloudflareWorkersAIFreeTierConfigured();
  if (!modelAvailable || tooMany(user.id)) {
    return NextResponse.json({ source: "local", reason: modelAvailable ? "RATE_LIMITED" : "MODEL_NOT_CONFIGURED", ...fallback }, { headers });
  }

  try {
    const raw = await generateCloudflareText(NEMESIS_SYSTEM_PROMPT, buildUserPrompt(input), action === "counter" ? 900 : 700);
    const parsed = parseDebateReply(raw, action);
    if (!parsed) return NextResponse.json({ source: "local", reason: "UNUSABLE_REPLY", ...fallback }, { headers });
    const scores = reconcileScores(parsed.scores, local);
    return NextResponse.json(
      {
        source: "model",
        thesis: fallback.thesis,
        counter: parsed.counter ?? fallback.counter,
        evidenceRequest: parsed.evidenceRequest ?? fallback.evidenceRequest,
        line: parsed.line,
        scores,
        notes: { ...local.notes, ...parsed.notes },
        emotion: parsed.emotion,
        ...(parsed.board ? { board: parsed.board } : {}),
        evasive: parsed.evasive || local.evasive,
      },
      { headers },
    );
  } catch {
    return NextResponse.json({ source: "local", reason: "PROVIDER_ERROR", ...fallback }, { headers });
  }
}
