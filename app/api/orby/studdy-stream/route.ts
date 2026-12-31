import { asTutor, saysOwnName, TUTORS, tutorIdOf } from "@/lib/ai/omegax-tutors";
import { NextResponse } from "next/server";
import { GoogleGenAI, type GenerateContentConfig } from "@google/genai";
import { authMessage, requireUser } from "@/lib/supabase/require-user";
import { createClient } from "@/lib/supabase/server";
import { createGate, mayAsk, pathDirective, readClassPath } from "@/lib/ai/omegax-class-path";
import { intentDirective } from "@/lib/ai/omegax-topic-intent";
import type { FormalResult } from "@/lib/ai/omegax-question-feedback";
import { CloudflareWorkersAIError, isCloudflareWorkersAIConfigured, streamCloudflareText } from "@/lib/ai/cloudflare-workers-ai";
import { normalizeOrbyStudyTopic } from "@/lib/ai/orby-class-start";
import { resolveIcfesClassSubject } from "@/lib/ai/icfes-subject";
import { composeOmegaXSystemPrompt } from "@/lib/ai/omegax-prompt-composer";
import { knowledgeDirective, type Depth } from "@/lib/ai/omegax-knowledge";
import { classifyOutOfScopeRequest, getOutOfScopeReply } from "@/lib/ai/orby-scope";
import {
  OMEGAX_ANSWER_KEY_SYSTEM_PROMPT,
  OMEGAX_STREAM_SYSTEM_PROMPT,
  buildOmegaXAnswerKeyPrompt,
  buildOmegaXTurnPrompt,
  parseOmegaXOptions,
  createOmegaXLineParser,
  type OmegaXAction,
  type OmegaXClassEvent,
} from "@/lib/ai/omegax-stream-protocol";
import { isGeminiFreeTierConfigured, isGeminiLiveAdultTester, shouldBlockGeminiApiForStudentAudience } from "@/lib/ai/provider-free-tier";
import { getContentLengthError, isSameOriginMutation } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const noStore = { "Cache-Control": "private, no-store" };
const EVENTS: readonly OmegaXClassEvent[] = ["start", "continue", "student", "no-answer", "resume"];

/** Models tried in order; an unavailable model falls through to the next, then to Cloudflare. */
/** How long a model may take to start, and to go on, before the class stops waiting for it. */
const FIRST_WORD_MS = 7_000, NEXT_WORD_MS = 8_000;

function classModels(): string[] {
  const configured = process.env.OMEGAX_CLASS_MODEL?.trim() ?? "";
  // Google retired 2.5 Flash for new API users; 3.5 Flash-Lite is the recommended free model.
  const chain = ["gemini-3.5-flash-lite", "gemini-3.5-flash"];
  return /^gemini-[a-z0-9.-]{3,40}$/i.test(configured) ? [configured, ...chain.filter((model) => model !== configured)] : chain;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.normalize("NFC").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(-max) : "";
}

/** Keeps the BEGINNING when it is too long: the plan, the phase and the method of the block come first in `teaching`. */
function cleanHead(value: unknown, max: number): string {
  return clean(value, Number.MAX_SAFE_INTEGER).slice(0, max);
}

type Provider = "gemini" | "cloudflare" | null;

// After every Gemini model fails, go straight to Cloudflare for a while so
// each block does not pay for the failed attempts again.
let geminiUnavailableUntil = 0;

/**
 * Why a block did not arrive, in one word, so the console says what to do:
 * a cancellation is not a failure, and quota, outage, bad request and network
 * are not the same problem.
 */
function parseFormalResult(value: unknown): FormalResult | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const letter = (input: unknown) => typeof input === "string" && /^[A-D]$/.test(input) ? input : null;
  const id = typeof raw.id === "string" ? raw.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) : "";
  const answer = letter(raw.answer);
  if (!id || !answer) return undefined;
  const extra: Partial<Record<"skill" | "why" | "chosenText" | "answerText" | "stem" | "difficulty" | "concept", string>> = {};
  for (const [key, max] of [["skill", 80], ["why", 300], ["chosenText", 200], ["answerText", 200], ["stem", 300], ["difficulty", 20], ["concept", 80]] as const) {
    const text = typeof raw[key] === "string" ? raw[key].replace(/\s+/g, " ").trim().slice(0, max) : "";
    if (text) extra[key] = text;
  }
  return { id, chosen: letter(raw.chosen), answer, ...extra };
}

function classifyClassFailure(status: number, detail: string): string {
  if (status === 429 || /quota|rate ?limit|resource_exhausted/i.test(detail)) return "quota";
  if (status === 401 || status === 403) return "auth";
  if (status === 400) return "bad-request";
  if (status >= 500) return "provider-outage";
  if (/abort|cancel/i.test(detail)) return "cancelled";
  if (/fetch|network|timeout|socket|ENOTFOUND|ECONN/i.test(detail)) return "network";
  return "error: " + detail.slice(0, 90);
}

function errorDetail(error: unknown): string {
  const status = (error as { status?: unknown })?.status;
  const message = error instanceof Error ? error.message : String(error);
  return ((typeof status === "number" ? status + " " : "") + message).replace(/AIza[0-9A-Za-z_-]+/g, "[key]").replace(/\s+/g, " ").slice(0, 220);
}

async function resolveProvider(email: string | null | undefined): Promise<Provider> {
  // Gemini API stays blocked for students; adult testers on local/Preview may use it.
  if (isGeminiFreeTierConfigured() && (!shouldBlockGeminiApiForStudentAudience() || isGeminiLiveAdultTester(email))) return "gemini";
  if (isCloudflareWorkersAIConfigured()) return "cloudflare";
  return null;
}

/** Availability probe for the Start button and the voice choice. */
export async function GET() {
  const supabase = await createClient();
  const { user, failure } = await requireUser(supabase, { attempts: 1 });
  if (failure) return NextResponse.json({ available: false, reason: failure.reason, transient: failure.transient }, { status: failure.status, headers: noStore });
  const provider = await resolveProvider(user.email);
  // The reason lets the browser log (and show) why the streamed class was not chosen.
  const reason = provider ? "OK" : !isCloudflareWorkersAIConfigured() ? "CLOUDFLARE_NOT_CONFIGURED" : "NO_PROVIDER";
  return NextResponse.json({ available: Boolean(provider), provider, geminiVoice: provider === "gemini", reason }, { headers: noStore });
}

/**
 * Streams one block of the class as NDJSON actions. The browser starts
 * speaking and drawing from the first line, and asks for the next block
 * while the current one is still being taught.
 */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "La solicitud no es válida." }, { status: 403, headers: noStore });
  const sizeError = getContentLengthError(request, 32 * 1024);
  if (sizeError) return NextResponse.json({ error: sizeError.message }, { status: sizeError.status, headers: noStore });

  const supabase = await createClient();
  const { user, failure } = await requireUser(supabase);
  if (failure) return NextResponse.json({ error: authMessage(failure, "Inicia sesión para continuar la clase."), code: failure.reason, transient: failure.transient }, { status: failure.status, headers: noStore });

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const topic = normalizeOrbyStudyTopic(body?.topic);
  // "answer-key": the controlled second request for the key of a Saber 11
  // question the model wrote without one (see lib/ai/omegax-formal-question.ts).
  const keyRequest = body?.event === "answer-key";
  const event = keyRequest ? "continue" as OmegaXClassEvent : EVENTS.includes(body?.event as OmegaXClassEvent) ? body?.event as OmegaXClassEvent : null;
  if (!topic || !event) return NextResponse.json({ error: "La clase no es válida." }, { status: 400, headers: noStore });
  const keyQuestion = keyRequest && body?.question && typeof body.question === "object" ? body.question as Record<string, unknown> : null;
  const keyOptions = keyQuestion ? parseOmegaXOptions(clean(keyQuestion.options, 900)) : null;
  if (keyRequest && (!keyQuestion || !keyOptions || clean(keyQuestion.stem, 400).split(/\s+/).length < 4)) {
    return NextResponse.json({ error: "La pregunta no es válida." }, { status: 400, headers: noStore });
  }
  const message = clean(body?.message, body?.event === "resume" ? 2_000 : 600);
  if (event === "student" && !message) return NextResponse.json({ error: "Falta el mensaje del estudiante." }, { status: 400, headers: noStore });

  const provider = await resolveProvider(user.email);
  if (!provider) {
    return NextResponse.json({ error: "El motor de la clase no está disponible en este momento." }, { status: 503, headers: noStore });
  }

  const encoder = new TextEncoder();
  const emit = (controller: ReadableStreamDefaultController<Uint8Array>, action: OmegaXAction) =>
    controller.enqueue(encoder.encode(JSON.stringify(action) + "\n"));

  // Off-topic interruptions get a local, deterministic redirect.
  const outOfScope = event === "student" ? classifyOutOfScopeRequest(message) : null;
  if (outOfScope) {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        emit(controller, { a: "say", text: getOutOfScopeReply(outOfScope, message) });
        controller.close();
      },
    });
    return new Response(stream, { headers: { ...noStore, "Content-Type": "application/x-ndjson; charset=utf-8" } });
  }

  // The area the student chose, validated here too (never guessed): an
  // explicit area wins, otherwise the topic decides, and a class about the
  // exam itself keeps the general Saber 11 context instead of a made-up area.
  const title = clean(body?.title, 80) || topic;
  const subject = resolveIcfesClassSubject(clean(body?.subject, 80), topic + " " + title);

  // Only the modules this class needs travel (the core always does): see lib/ai/omegax-prompt-composer.ts.
  const composedPrompt = keyRequest ? OMEGAX_ANSWER_KEY_SYSTEM_PROMPT : composeOmegaXSystemPrompt(OMEGAX_STREAM_SYSTEM_PROMPT, { subject, topic: topic + " " + title, message }).prompt;
  // The manner of the teacher the student chose. It never changes what is taught.
  const tutor = tutorIdOf(body?.tutor);
  const systemPrompt = tutor && !keyRequest ? asTutor(composedPrompt, tutor) : composedPrompt;
  const manner = tutor && !keyRequest ? "\n\n" + TUTORS[tutor].manner : "";
  const concept = clean(body?.concept, 120);
  const depth = (typeof body?.depth === "number" && body.depth >= 1 && body.depth <= 5 ? Math.round(body.depth) : 2) as Depth;
  // The order of the class is enforced here too, not only in the browser: what the stage does not allow never leaves the server.
  const path = keyRequest ? null : readClassPath(body?.path);
  const gate = path ? createGate(path) : null;
  const turnPrompt = keyRequest && keyQuestion && keyOptions ? buildOmegaXAnswerKeyPrompt({
    subject,
    context: clean(keyQuestion.context, 900),
    stem: clean(keyQuestion.stem, 400),
    options: keyOptions,
  }) : buildOmegaXTurnPrompt({
    topic,
    title,
    subject,
    objective: clean(body?.objective, 160),
    concept,
    knowledge: knowledgeDirective({ topic: topic + " " + title, concept, message: event === "student" ? message : "", subject, depth }),
    taught: (Array.isArray(body?.taught) ? body.taught : []).slice(-12).map((item) => clean(item, 90)).filter(Boolean),
    // The compact learning state of the class (bounded by the client and here).
    session: clean(body?.session, 1_400),
    // Pedagogical memory + stage of the method, and the intent of what the
    // student said, both decided by the client's code (bounded here).
    teaching: cleanHead(body?.teaching, 5_000),
    intent: cleanHead(body?.intent, 2_400),
    // The deterministic grade of a formal Saber 11 answer, validated: only a
    // letter A–D and an id survive.
    formalResult: parseFormalResult(body?.formalResult),
    exactTopic: intentDirective(topic, title),
    ...(path ? { stage: pathDirective(path) + (event === "student" && /icfes|saber\s*11|examen|p[oó]nme una pregunta|eval[uú]ame/i.test(message) && !mayAsk(path, "formal") ? "\nPIDE LA PREGUNTA SABER 11 ANTES DE TIEMPO: dile con cariño que llega al terminar los objetivos que faltan y sigue enseñando." : "") } : {}),
    event,
    message,
    transcript: clean(body?.transcript, 6_000),
    board: clean(body?.board, 3_000),
    queued: clean(body?.queued, 1_500),
    lastQuestion: clean(body?.lastQuestion, 300),
    openingVariant: Math.floor(Math.random() * 4),
    imagesAvailable: body?.imagesAvailable !== false,
    visualDue: body?.visualDue === true,
    // Rotates with the block number from a random start, so consecutive blocks never share a format.
    blockFormat: (typeof body?.formatSeed === "number" && Number.isFinite(body.formatSeed) ? Math.floor(Math.abs(body.formatSeed)) : 0) + (typeof body?.blockIndex === "number" && Number.isFinite(body.blockIndex) ? Math.floor(body.blockIndex) : 0),
    blockIndex: typeof body?.blockIndex === "number" && Number.isFinite(body.blockIndex) ? Math.min(400, Math.max(0, Math.floor(body.blockIndex))) : 0,
  });

  const userPrompt = tutor && !keyRequest ? asTutor(turnPrompt, tutor) : turnPrompt;

  const asked = Date.now();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let emitted = 0;
      const parser = createOmegaXLineParser((action) => {
        if (gate && !gate.pass(action)) { console.info("[OmegaX Class] Out of order, not sent.", { kind: action.a, dropped: gate.dropped() }); return; }
        emitted += 1;
        if (emitted === 1) console.info("[OmegaX Class] First line.", { ms: Date.now() - asked, event });
        emit(controller, tutor && (action.a === "say" || action.a === "ask") ? { ...action, text: saysOwnName(action.text, tutor) } : action);
      });
      try {
        let geminiDone = false;
        let lastDetail = "";
        // Set when the client asked for this block to stop (an interruption, a
        // new block, leaving the class): never a provider failure.
        let cancelled = false;
        if (provider === "gemini" && Date.now() >= geminiUnavailableUntil) {
          const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY?.trim() ?? "" });
          // Thinking adds seconds before the first line: turn it off (2.5: budget 0,
          // 3.x: minimal level). If a model rejects that, retry it with defaults.
          const attempts = classModels().flatMap((model) => [{ model, fast: true }, { model, fast: false }]);
          let lastStatus = 0;
          // One line per block instead of one per attempt, and a cancellation
          // is never reported as a provider failure: the class aborts the
          // previous request whenever the student interrupts or a new block
          // replaces it, and those aborts filled the console with
          // "Gemini model failed … This operation was aborted".
          const failures: string[] = [];
          for (const { model, fast } of attempts) {
            if (request.signal.aborted || emitted) break;
            if (!fast && lastStatus !== 400) continue;
            // A model that says nothing for a while is replaced, not waited for: the student was left in silence for up to 30 seconds. Once it
            // is speaking, a long gap ends the block with what already arrived and the class goes on from there.
            const late = new AbortController();
            let deadline = setTimeout(() => late.abort(), FIRST_WORD_MS);
            try {
              const config = {
                systemInstruction: systemPrompt + manner,
                // A key is a decision, not prose: no creativity, one short line.
                temperature: keyRequest ? 0 : 0.75,
                maxOutputTokens: keyRequest ? 400 : 4_000,
                abortSignal: AbortSignal.any([request.signal, late.signal]),
                ...(fast ? { thinkingConfig: model.startsWith("gemini-2.5") ? { thinkingBudget: 0 } : { thinkingLevel: "MINIMAL" } } : {}),
              } as GenerateContentConfig;
              const response = await client.models.generateContentStream({
                model,
                contents: [{ role: "user", parts: [{ text: userPrompt }] }],
                config,
              });
              for await (const chunk of response) {
                if (request.signal.aborted) break;
                clearTimeout(deadline);
                deadline = setTimeout(() => late.abort(), NEXT_WORD_MS);
                if (typeof chunk.text === "string" && chunk.text) parser.push(chunk.text);
              }
              geminiDone = true;
              break;
            } catch (modelError) {
              lastStatus = Number((modelError as { status?: unknown }).status) || 0;
              lastDetail = errorDetail(modelError);
              if (late.signal.aborted && !request.signal.aborted) {
                failures.push(model + (fast ? " (fast)" : "") + ": silent for too long");
                lastStatus = 0;
                if (emitted) { geminiDone = true; break; }
                continue;
              }
              if (request.signal.aborted || (modelError as { name?: unknown }).name === "AbortError") {
                // Asked for by the client (interruption, a new block, leaving
                // the class): nothing failed, so no fallback and no pause.
                cancelled = true;
                break;
              }
              failures.push(model + (fast ? " (fast)" : "") + ": " + classifyClassFailure(lastStatus, lastDetail));
              if (emitted) { geminiDone = true; break; }
            } finally { clearTimeout(deadline); }
          }
          if (cancelled) {
            console.info("[OmegaX Class] Block cancelled by the student.", { emitted });
          } else if (failures.length) {
            console.warn("[OmegaX Class] Gemini did not deliver this block.", { attempts: failures.length, failures: failures.slice(0, 4), lastStatus });
          }
          // Only a real provider outage pauses Gemini, and briefly. A request the
          // student cancelled (interrupting the teacher) aborts Gemini too; that
          // used to switch the whole class to Cloudflare for 5 minutes.
          if (!geminiDone && !emitted && !cancelled && !request.signal.aborted && (lastStatus === 429 || lastStatus >= 500)) {
            geminiUnavailableUntil = Date.now() + 30_000;
          }
        }
        if (!geminiDone && !emitted && !cancelled && !request.signal.aborted) {
          if (!isCloudflareWorkersAIConfigured()) throw new Error("Gemini falló (" + lastDetail + ") y Cloudflare no está configurado.");
          try {
            // Streamed: every NDJSON line reaches the class as soon as it is
            // complete (the parser keeps a partial line until its newline).
            // The student's request signal cancels the upstream call.
            await streamCloudflareText(systemPrompt + manner, userPrompt, {
              maxTokens: keyRequest ? 300 : 1_800,
              signal: request.signal,
              onText: (text) => parser.push(text),
            });
          } catch (cloudflareError) {
            if (request.signal.aborted) throw cloudflareError;
            // Some actions already reached the class: keep them (no retry of the block).
            if (emitted) throw Object.assign(new Error("PARTIAL_BLOCK"), { partial: true });
            throw new Error("Gemini: " + (lastDetail || "omitido") + " | Cloudflare: " + (cloudflareError instanceof CloudflareWorkersAIError ? cloudflareError.code + " " + (cloudflareError.providerCode ?? "") : errorDetail(cloudflareError)));
          }
        }
        parser.end();
        // An empty block used to be filled with a fixed "Dame un segundo…" line;
        // when the model kept returning nothing usable, the teacher said that same
        // sentence again and again. Now it is a silent, retryable error instead.
        if (!emitted && !request.signal.aborted) throw new Error("EMPTY_BLOCK");
      } catch (error) {
        // A cut after some actions were sent: the block stands as delivered.
        if ((error as { partial?: unknown }).partial === true) {
          parser.end();
          try { controller.close(); } catch { /* already closed */ }
          return;
        }
        const quota = (error instanceof CloudflareWorkersAIError && (error.code === "QUOTA_EXCEEDED" || error.code === "DAILY_BUDGET_EXCEEDED"))
          || /429|quota|RESOURCE_EXHAUSTED/i.test(error instanceof Error ? error.message : "");
        const detail = errorDetail(error);
        console.error("[OmegaX Class] Stream failed:", provider, detail);
        if (!request.signal.aborted) {
          controller.enqueue(encoder.encode(JSON.stringify({ error: quota ? "quota" : "provider", detail }) + "\n"));
        }
      } finally {
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });
  return new Response(stream, { headers: { ...noStore, "Content-Type": "application/x-ndjson; charset=utf-8", "X-Accel-Buffering": "no" } });
}
