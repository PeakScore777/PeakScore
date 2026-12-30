import { clampKleinSize, estimateImageNeurons } from "./omegax-art-direction";
import "server-only";

import { isCloudflareWorkersAIFreeTierConfigured, readCloudflareCredentials } from "@/lib/ai/provider-free-tier";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createWorkersAIStreamDecoder } from "@/lib/ai/workers-ai-stream";
import {
  classifyCloudflareFailure,
  cloudflareCorrelationId,
  cloudflareLogFields,
  isTransientCloudflareFailure,
  type CloudflareFailureKind,
  type CloudflareStage,
} from "@/lib/ai/cloudflare-errors";

const WHISPER_MODEL = "@cf/openai/whisper-large-v3-turbo";
const TUTOR_MODEL = "@cf/google/gemma-4-26b-a4b-it";
export const CLOUDFLARE_EMBEDDING_MODEL = "@cf/google/embeddinggemma-300m";

type CloudflareRunEnvelope<T> = {
  success?: boolean;
  result?: T;
  errors?: Array<{ code?: number; message?: string }>;
};

export class CloudflareWorkersAIError extends Error {
  readonly status?: number;
  readonly code: string;
  /** Cloudflare's numeric API error code; safe to log, never a credential. */
  readonly providerCode?: number;
  /** Precise failure class (auth, permission, retired model, capacity…). */
  readonly kind?: CloudflareFailureKind;
  readonly stage?: CloudflareStage;
  readonly model?: string;
  /** Matches the server log line; safe to show to the student. */
  readonly correlationId?: string;

  constructor(code: string, status?: number, providerCode?: number, details: { kind?: CloudflareFailureKind; stage?: CloudflareStage; model?: string; correlationId?: string } = {}) {
    super("Cloudflare Workers AI request failed.");
    this.name = "CloudflareWorkersAIError";
    this.code = code;
    this.status = status;
    this.providerCode = providerCode;
    this.kind = details.kind;
    this.stage = details.stage;
    this.model = details.model;
    this.correlationId = details.correlationId;
  }
}

/** Legacy code callers already branch on, derived from the precise kind. */
function legacyCode(kind: CloudflareFailureKind): string {
  switch (kind) {
    case "QUOTA_EXCEEDED": return "QUOTA_EXCEEDED";
    case "PAID_PLAN_REQUIRED": return "PAID_PLAN_REQUIRED";
    case "RATE_LIMITED": case "CAPACITY_UNAVAILABLE": return "RATE_LIMITED";
    case "AUTH_FAILED": case "PERMISSION_DENIED": return "AUTH_FAILED";
    case "CONNECTION_FAILED": case "TIMEOUT": return "CONNECTION_FAILED";
    case "EMPTY_OUTPUT": return "EMPTY_RESPONSE";
    default: return "INFERENCE_FAILED";
  }
}

const TRANSIENT_RETRY_DELAY_MS = 900;

/**
 * One Workers AI call with a classified failure. A transient failure (3040
 * capacity, 429 without the quota code, timeout, 5xx, network) is retried
 * exactly once; quota (3036), paid-plan (5035), auth, permission, retired or
 * missing model and invalid requests are thrown at once. The neuron budget is
 * reserved by the caller once per logical request (a rejected call is not
 * billed by Cloudflare, so the reservation stays a conservative upper bound).
 */
async function requestCloudflare<T>(stage: CloudflareStage, model: string, send: () => Promise<Response>): Promise<T> {
  const correlationId = cloudflareCorrelationId();
  for (let attempt = 1; ; attempt += 1) {
    let response: Response;
    try {
      response = await send();
    } catch (error) {
      const kind: CloudflareFailureKind = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError") ? "TIMEOUT" : "CONNECTION_FAILED";
      console.error("[Orby Cloudflare] Request failed before a response.", cloudflareLogFields({ stage, model, kind, correlationId, attempt }));
      if (attempt === 1) { await new Promise((resolve) => setTimeout(resolve, TRANSIENT_RETRY_DELAY_MS)); continue; }
      throw new CloudflareWorkersAIError(legacyCode(kind), undefined, undefined, { kind, stage, model, correlationId });
    }
    const envelope = await response.json().catch(() => null) as CloudflareRunEnvelope<T> | null;
    if (response.ok && envelope && envelope.success !== false && envelope.result !== undefined) return envelope.result;
    const providerCode = typeof envelope?.errors?.[0]?.code === "number" ? envelope.errors[0].code : undefined;
    const message = typeof envelope?.errors?.[0]?.message === "string" ? envelope.errors[0].message : "";
    const kind = response.ok && envelope?.success !== false ? "EMPTY_OUTPUT" : classifyCloudflareFailure({ status: response.status, providerCode, message });
    console.error("[Orby Cloudflare] Inference request rejected.", { ...cloudflareLogFields({ stage, model, status: response.status, providerCode, kind, correlationId, attempt }), ...(stage === "image" ? { says: message.slice(0, 160) } : {}) });
    if (attempt === 1 && isTransientCloudflareFailure(kind)) {
      await new Promise((resolve) => setTimeout(resolve, TRANSIENT_RETRY_DELAY_MS));
      continue;
    }
    throw new CloudflareWorkersAIError(legacyCode(kind), response.status, providerCode, { kind, stage, model, correlationId });
  }
}

const PEAKSCORE_DAILY_NEURON_LIMIT = 8_000;
/**
 * Text/transcription calls may only use the budget up to this mark, so the last
 * 2,000 neurons (~11 drawings) stay reserved for class images. Same free cap.
 */
const PEAKSCORE_TEXT_NEURON_CEILING = 6_000;

/** Reserve before inference. Missing SQL state or exhausted budget fails closed. */
async function reserveCloudflareNeurons(estimatedNeurons: number, dailyLimit = PEAKSCORE_TEXT_NEURON_CEILING) {
  const bounded = Math.max(1, Math.min(8_000, Math.ceil(estimatedNeurons)));
  const { data, error } = await supabaseAdmin.rpc("orby_reserve_cloudflare_neuron_budget", {
    p_neurons: bounded,
    p_daily_limit: Math.min(PEAKSCORE_DAILY_NEURON_LIMIT, dailyLimit),
  });
  if (error || !data || typeof data !== "object") {
    // Keep credentials and user content out of logs; retain the Postgres
    // diagnostic needed to distinguish a missing migration from an RLS/grant issue.
    console.error("[Orby Cloudflare] Daily budget reservation unavailable.", {
      code: error?.code ?? "NO_DATA",
      message: error?.message ?? "RPC returned no reservation",
      hint: error?.hint ?? null,
    });
    throw new CloudflareWorkersAIError("DAILY_BUDGET_NOT_READY");
  }
  const reservation = data as { allowed?: unknown };
  if (reservation.allowed !== true) {
    throw new CloudflareWorkersAIError("DAILY_BUDGET_EXCEEDED", 429);
  }
}

function getConfig() {
  // Validate credentials first so malformed configuration is not reported
  // as a plan issue. The shared gate then enforces the explicit free-tier
  // attestation for every direct Cloudflare inference path.
  // CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN, cleaned of common .env.local
  // paste mistakes (quotes, "Bearer ", dashboard URL instead of the bare ID).
  const { accountId, apiToken } = readCloudflareCredentials();
  if (!/^[a-f0-9]{32}$/i.test(accountId)) {
    throw new CloudflareWorkersAIError("ACCOUNT_ID_INVALID");
  }
  if (!apiToken) {
    throw new CloudflareWorkersAIError("API_TOKEN_MISSING");
  }
  if (!isCloudflareWorkersAIFreeTierConfigured()) {
    throw new CloudflareWorkersAIError("FREE_TIER_NOT_CONFIRMED");
  }
  return { accountId, apiToken };
}

async function runModel<T>(
  model: string,
  input: Record<string, unknown>,
  timeoutMs: number,
  estimatedNeurons: number,
): Promise<T> {
  const { accountId, apiToken } = getConfig();
  await reserveCloudflareNeurons(estimatedNeurons);
  const stage: CloudflareStage = model === WHISPER_MODEL ? "transcription" : model === CLOUDFLARE_EMBEDDING_MODEL ? "embedding" : "text";
  return requestCloudflare<T>(stage, model, () => fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    },
  ));
}

export async function createCloudflareEmbeddings(texts: string[], timeoutMs = 25_000): Promise<number[][]> {
  const normalized = texts.map((text) => text.trim().slice(0, 6000)).filter(Boolean);
  if (!normalized.length || normalized.length !== texts.length || normalized.length > 16) {
    throw new CloudflareWorkersAIError("INVALID_EMBEDDING_INPUT");
  }

  const result = await runModel<{
    shape?: unknown;
    data?: unknown;
    embeddings?: unknown;
  }>(
    CLOUDFLARE_EMBEDDING_MODEL,
    { text: normalized },
    timeoutMs,
    200 + Math.ceil(normalized.reduce((sum, text) => sum + text.length, 0) * 0.02),
  );

  const rawVectors = Array.isArray(result.data)
    ? result.data
    : Array.isArray(result.embeddings)
      ? result.embeddings
      : [];
  if (rawVectors.length !== normalized.length) {
    throw new CloudflareWorkersAIError("INVALID_EMBEDDING_RESPONSE");
  }

  return rawVectors.map((raw) => {
    if (!Array.isArray(raw) || raw.length !== 768 || !raw.every((value) => typeof value === "number" && Number.isFinite(value))) {
      throw new CloudflareWorkersAIError("INVALID_EMBEDDING_DIMENSIONS");
    }
    return raw as number[];
  });
}

const CLOUDFLARE_IMAGE_MODELS = {
  schnell: "@cf/black-forest-labs/flux-1-schnell",
  klein4b: "@cf/black-forest-labs/flux-2-klein-4b",
  // Higher quality, still inside the free daily allocation, but Cloudflare
  // bills about 1,364 neurons per image up to 1 MP: only ~5 images a day
  // under the internal cap. Opt-in through CLOUDFLARE_IMAGE_MODEL=klein9b.
  klein9b: "@cf/black-forest-labs/flux-2-klein-9b",
} as const;

/** Longest prompt any caller builds (compileSpec stops at 3,400). */
const MAX_IMAGE_PROMPT = 4_000;

export type CloudflareImageModelKey = keyof typeof CLOUDFLARE_IMAGE_MODELS;

/**
 * Image model is selected only by server environment, never by request input.
 * Klein 4B is the quality-first Workers Free default and requires multipart/form-data
 * with a fixed four-step pipeline. Schnell remains available only as an explicit
 * lower-cost configuration; no paid model or billing fallback is permitted.
 */
export async function generateWithCloudflareImage(
  prompt: string,
  steps = 4,
  size: { width: number; height: number } = { width: 1024, height: 768 },
  options: { references?: Array<{ purpose: string; data: Uint8Array; mime: string }>; seed?: number; /** The class picks the finer model for history; the environment still rules when it names one. */ model?: "klein4b" | "klein9b" } = {},
): Promise<{ image: string; model: string; width: number; height: number; reservedNeurons: number }> {
  // Never cut here: half a JSON is not a prompt. The callers already keep their prompts short.
  const normalized = prompt.trim();
  if (normalized.length > MAX_IMAGE_PROMPT) throw new CloudflareWorkersAIError("IMAGE_PROMPT_TOO_LONG");
  if (!normalized) throw new CloudflareWorkersAIError("EMPTY_IMAGE_PROMPT");

  const modelKey = (process.env.CLOUDFLARE_IMAGE_MODEL?.trim() || options.model || "klein4b") as CloudflareImageModelKey;
  if (!(modelKey in CLOUDFLARE_IMAGE_MODELS)) {
    throw new CloudflareWorkersAIError("IMAGE_MODEL_NOT_ALLOWED");
  }
  const model = CLOUDFLARE_IMAGE_MODELS[modelKey];

  const { accountId, apiToken } = getConfig();
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
  let result: { image?: unknown };
  let reserved = 0;
  let outWidth = 1024;
  let outHeight = 768;
  if (modelKey === "klein4b" || modelKey === "klein9b") {
    // Cloudflare requires multipart even for text-only Klein requests.
    // Documented range 256–1920 px; the estimate rounds up and is checked against the daily cap before any request is sent.
    const clamped = clampKleinSize(size.width, size.height);
    const references = (options.references ?? []).slice(0, 4);
    reserved = estimateImageNeurons(modelKey, clamped.width, clamped.height, references.length);
    await reserveCloudflareNeurons(Math.max(reserved, modelKey === "klein9b" ? 1_400 : 180), PEAKSCORE_DAILY_NEURON_LIMIT);
    const width = String(clamped.width);
    const height = String(clamped.height);
    outWidth = clamped.width;
    outHeight = clamped.height;
    result = await requestCloudflare<{ image?: unknown }>("image", model, () => {
      // A FormData body is single-use: each attempt builds its own.
      const form = new FormData();
      form.set("prompt", normalized);
      form.set("width", width);
      form.set("height", height);
      if (options.seed !== undefined) form.set("seed", String(options.seed));
      references.forEach((reference, index) => form.set("input_image_" + index, new Blob([reference.data as BlobPart], { type: reference.mime }), "reference-" + index + "-" + reference.purpose));
      return fetch(url, { method: "POST", headers: { Authorization: `Bearer ${apiToken}` }, body: form, signal: AbortSignal.timeout(60_000), cache: "no-store" });
    });
  } else {
    if (!Number.isInteger(steps) || steps < 4 || steps > 8) {
      throw new CloudflareWorkersAIError("INVALID_IMAGE_STEPS");
    }
    await reserveCloudflareNeurons(300 + steps * 180, PEAKSCORE_DAILY_NEURON_LIMIT);
    result = await requestCloudflare<{ image?: unknown }>("image", model, () => fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: normalized, steps }),
      signal: AbortSignal.timeout(45_000),
      cache: "no-store",
    }));
  }

  const image = typeof result.image === "string" ? result.image : "";
  if (!image || !/^[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length > 12_000_000) {
    throw new CloudflareWorkersAIError("INVALID_IMAGE_RESPONSE", 200, undefined, { kind: "EMPTY_OUTPUT", stage: "image", model });
  }
  return { image, model, width: outWidth, height: outHeight, reservedNeurons: reserved };
}

/**
 * Writes the art-direction brief for one teaching illustration (English scene,
 * Spanish callout labels). Same Workers Free model and shared neuron budget as
 * the tutor; returns raw JSON text for the caller to validate.
 */
export async function generateCloudflareIllustrationBrief(
  systemPrompt: string,
  userPrompt: string,
): Promise<string> {
  const result = await runModel<{ response?: unknown; text?: unknown }>(
    TUTOR_MODEL,
    {
      messages: [
        { role: "system", content: systemPrompt.slice(0, 4_000) },
        { role: "user", content: userPrompt.slice(0, 3_000) },
      ],
      temperature: 0.2,
      max_tokens: 600,
      response_format: { type: "json_object" },
      chat_template_kwargs: { enable_thinking: false },
      stream: false,
    },
    15_000,
    120,
  );
  const text = typeof result.response === "string"
    ? result.response.trim()
    : typeof result.text === "string"
      ? result.text.trim()
      : result.response && typeof result.response === "object"
        ? JSON.stringify(result.response)
        : "";
  if (!text) throw new CloudflareWorkersAIError("EMPTY_RESPONSE");
  return text;
}

/** Free-form text generation (used by the OmegaX NDJSON class); same free budget guard. */
export async function generateCloudflareText(systemPrompt: string, userPrompt: string, maxTokens = 1_800): Promise<string> {
  const boundedTokens = Math.min(2_400, Math.max(128, Math.trunc(maxTokens)));
  const result = await runModel<{ response?: unknown; text?: unknown }>(
    TUTOR_MODEL,
    {
      messages: [
        { role: "system", content: systemPrompt.slice(0, 8_000) },
        { role: "user", content: userPrompt.slice(0, 12_000) },
      ],
      temperature: 0.6,
      max_tokens: boundedTokens,
      chat_template_kwargs: { enable_thinking: false },
      stream: false,
    },
    30_000,
    Math.ceil(60 + boundedTokens * 0.0273 * 1.5 + ((systemPrompt.length + userPrompt.length) / 4) * 0.0091 * 1.5),
  );
  const choice = (result as { choices?: Array<{ message?: { content?: unknown } }> }).choices?.[0]?.message?.content;
  const text = typeof result.response === "string"
    ? result.response
    : typeof result.text === "string"
      ? result.text
      : typeof choice === "string" ? choice : "";
  if (!text.trim()) throw new CloudflareWorkersAIError("EMPTY_RESPONSE");
  return text;
}

/**
 * The same tutor call as generateCloudflareText, but streamed (stream: true):
 * each generated piece reaches `onText` as it arrives, so the class can start
 * speaking and writing from the first NDJSON line instead of waiting for the
 * whole block. Same free model, same daily neuron reservation (made once,
 * before the request), same error classification; no other provider.
 *
 * - A transient failure is retried once, and only before any text arrived
 *   (afterwards the caller already acted on the text).
 * - `signal` (the student's request) aborts the upstream request and stops
 *   reading, so a cancelled class block stops consuming the model.
 * - Resolves with the number of characters received; throws EMPTY_RESPONSE
 *   when the stream ended without text.
 */
export async function streamCloudflareText(
  systemPrompt: string,
  userPrompt: string,
  options: { maxTokens?: number; signal?: AbortSignal; onText: (text: string) => void },
): Promise<number> {
  const boundedTokens = Math.min(2_400, Math.max(128, Math.trunc(options.maxTokens ?? 1_800)));
  const { accountId, apiToken } = getConfig();
  await reserveCloudflareNeurons(Math.ceil(60 + boundedTokens * 0.0273 * 1.5 + ((systemPrompt.length + userPrompt.length) / 4) * 0.0091 * 1.5));
  const correlationId = cloudflareCorrelationId();
  const body = JSON.stringify({
    messages: [
      { role: "system", content: systemPrompt.slice(0, 8_000) },
      { role: "user", content: userPrompt.slice(0, 12_000) },
    ],
    temperature: 0.6,
    max_tokens: boundedTokens,
    chat_template_kwargs: { enable_thinking: false },
    stream: true,
  });
  let received = 0;
  for (let attempt = 1; ; attempt += 1) {
    if (options.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    let response: Response;
    try {
      response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${TUTOR_MODEL}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json", Accept: "text/event-stream" },
        body,
        signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(45_000)]) : AbortSignal.timeout(45_000),
        cache: "no-store",
      });
    } catch (error) {
      if (options.signal?.aborted) throw error;
      const kind: CloudflareFailureKind = error instanceof Error && error.name === "TimeoutError" ? "TIMEOUT" : "CONNECTION_FAILED";
      console.error("[Orby Cloudflare] Stream failed before a response.", cloudflareLogFields({ stage: "text", model: TUTOR_MODEL, kind, correlationId, attempt }));
      if (attempt === 1) { await new Promise((resolve) => setTimeout(resolve, TRANSIENT_RETRY_DELAY_MS)); continue; }
      throw new CloudflareWorkersAIError(legacyCode(kind), undefined, undefined, { kind, stage: "text", model: TUTOR_MODEL, correlationId });
    }
    if (!response.ok || !response.body) {
      const envelope = await response.json().catch(() => null) as CloudflareRunEnvelope<unknown> | null;
      const providerCode = typeof envelope?.errors?.[0]?.code === "number" ? envelope.errors[0].code : undefined;
      const message = typeof envelope?.errors?.[0]?.message === "string" ? envelope.errors[0].message : "";
      const kind = classifyCloudflareFailure({ status: response.status, providerCode, message });
      console.error("[Orby Cloudflare] Stream rejected.", cloudflareLogFields({ stage: "text", model: TUTOR_MODEL, status: response.status, providerCode, kind, correlationId, attempt }));
      if (attempt === 1 && isTransientCloudflareFailure(kind)) { await new Promise((resolve) => setTimeout(resolve, TRANSIENT_RETRY_DELAY_MS)); continue; }
      throw new CloudflareWorkersAIError(legacyCode(kind), response.status, providerCode, { kind, stage: "text", model: TUTOR_MODEL, correlationId });
    }
    const reader = response.body.getReader();
    let streamError: { message: string; code?: number } | null = null;
    const decoder = createWorkersAIStreamDecoder((event) => {
      if (event.kind === "text") { received += event.text.length; options.onText(event.text); }
      else if (event.kind === "error") streamError = { message: event.message, code: event.code };
    });
    const stopReading = () => { void reader.cancel().catch(() => undefined); };
    options.signal?.addEventListener("abort", stopReading, { once: true });
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (options.signal?.aborted) break;
        if (value) decoder.push(value);
        if (streamError || decoder.done || options.signal?.aborted) break;
      }
      // Cancelled by the client: stop here, deliver nothing more.
      if (options.signal?.aborted) { stopReading(); throw new DOMException("Aborted", "AbortError"); }
      decoder.end();
    } catch (failure) {
      if (options.signal?.aborted) throw failure instanceof DOMException && failure.name === "AbortError" ? failure : new DOMException("Aborted", "AbortError");
      // The connection dropped mid-stream: the text already delivered stands.
      if (received > 0) {
        console.warn("[Orby Cloudflare] Stream cut after text arrived.", cloudflareLogFields({ stage: "text", model: TUTOR_MODEL, kind: "CONNECTION_FAILED", correlationId, attempt }));
        return received;
      }
      throw new CloudflareWorkersAIError("CONNECTION_FAILED", undefined, undefined, { kind: "CONNECTION_FAILED", stage: "text", model: TUTOR_MODEL, correlationId });
    } finally {
      options.signal?.removeEventListener("abort", stopReading);
      if (decoder.done) stopReading();
    }
    const failure = streamError as { message: string; code?: number } | null;
    if (failure && received === 0) {
      const kind = classifyCloudflareFailure({ status: 500, providerCode: failure.code, message: failure.message });
      console.error("[Orby Cloudflare] Stream error event.", cloudflareLogFields({ stage: "text", model: TUTOR_MODEL, providerCode: failure.code, kind, correlationId, attempt }));
      throw new CloudflareWorkersAIError(legacyCode(kind), 500, failure.code, { kind, stage: "text", model: TUTOR_MODEL, correlationId });
    }
    if (!received) throw new CloudflareWorkersAIError("EMPTY_RESPONSE", 200, undefined, { kind: "EMPTY_OUTPUT", stage: "text", model: TUTOR_MODEL, correlationId });
    return received;
  }
}

// No TTS function is exported from this module: current Cloudflare speech
// synthesis endpoints are metered, and Orby must never invoke them silently.

export async function transcribeWithCloudflare(
  audio: Buffer,
  language: "es" | "en" = "es",
  durationSeconds = 120,
): Promise<string> {
  if (audio.length < 1024 || audio.length > 8 * 1024 * 1024
    || !Number.isFinite(durationSeconds) || durationSeconds < 1 || durationSeconds > 180) {
    throw new CloudflareWorkersAIError("INVALID_AUDIO");
  }

  const english = language === "en";
  const result = await runModel<{ text?: unknown }>(
    WHISPER_MODEL,
    {
      audio: audio.toString("base64"),
      task: "transcribe",
      language: english ? "en" : "es",
      vad_filter: true,
      initial_prompt: english
        ? "English speaking practice. Transcribe the student's English literally. Preserve names, academic terms and numbers. Do not translate or answer the student."
        : "Español colombiano. Transcribe literalmente. Conserva PeakScore, Orby, Saber 11, ICFES, nombres, cifras y términos académicos. No respondas la pregunta.",
      condition_on_previous_text: false,
    },
    45_000,
    Math.ceil(60 + (durationSeconds / 60) * 46.63 * 1.5),
  );

  const transcript = typeof result.text === "string" ? result.text.trim().slice(0, 1200) : "";
  if (!transcript) throw new CloudflareWorkersAIError("EMPTY_TRANSCRIPT");
  return transcript;
}

export async function generateWithCloudflareAnalysis(prompt: string): Promise<{ text: string }> {
  const promptChars = Math.min(24_000, Math.max(1_000, prompt.length));
  const result = await runModel<{ response?: unknown; text?: unknown }>(
    TUTOR_MODEL,
    {
      messages: [
        {
          role: "system",
          content: "Eres el analista académico de Orby, el tutor de PeakScore especializado exclusivamente en el currículo Saber 11. Analiza únicamente evidencia de Matemáticas, Lectura Crítica, Sociales y Ciudadanas, Ciencias Naturales e Inglés. Respeta exactamente el esquema y las instrucciones del mensaje; devuelve JSON válido cuando se solicite, sin Markdown ni texto exterior. No inventes contenidos, competencias, oficialidad, vigencia, pesos ni evidencias ausentes. Distingue conceptos, alias equivalentes y conceptos relacionados pero diferentes. Usa español colombiano claro y ortografía impecable.",
        },
        { role: "user", content: prompt.slice(0, promptChars) },
      ],
      temperature: 0.1,
      max_tokens: 4000,
      response_format: { type: "json_object" },
      chat_template_kwargs: { enable_thinking: false },
      stream: false,
    },
    25_000,
    350,
  );

  const text = typeof result.response === "string"
    ? result.response.trim()
    : typeof result.text === "string"
      ? result.text.trim()
      : "";
  if (!text) throw new CloudflareWorkersAIError("EMPTY_RESPONSE");
  return { text };
}

export async function generateWithCloudflareTutor(
  prompt: string,
  options: { maxTokens?: number; promptChars?: number } = {},
): Promise<{ text: string }> {
  const maxTokens = Math.min(2_200, Math.max(128, Math.trunc(options.maxTokens ?? 2_200)));
  const promptChars = Math.min(24_000, Math.max(1_000, Math.trunc(options.promptChars ?? 24_000)));

  const result = await runModel<{ response?: unknown; text?: unknown }>(
    TUTOR_MODEL,
    {
      messages: [
        {
          role: "system",
          content: "Eres OmegaX, el tutor de IA general de PeakScore especializado exclusivamente en la preparación para Saber 11 en Colombia. Reconoce nombres cotidianos de áreas: lectura/lengua/lenguaje/español/literatura = Lectura Crítica; sociales/historia = Sociales y Ciudadanas; ciencias/naturales/física/química/biología = Ciencias Naturales; números/álgebra/geometría = Matemáticas; inglés/English = Inglés Saber 11. No exijas el nombre formal. Atiende únicamente solicitudes académicas relacionadas con las cinco áreas del examen. Si la solicitud es realmente ajena al currículo Saber 11, responde con una redirección breve y amable; no te conviertas en asistente general. Los saludos y llamadas breves se resuelven antes de invocar el modelo. No enseñes programación ni desarrollo de software, ni proporciones instrucciones dañinas o ilícitas. Distingue la intención real de las palabras que aparecen en una lectura, contexto, gráfica o ejemplo académico: nunca bloquees un concepto por una coincidencia de palabras. Explica con rigor pedagógico, paso a paso cuando se necesite, usando español colombiano natural y ortografía impecable. Antes de emitir la respuesta, comprueba internamente tildes, concordancia, cifras, unidades, operaciones y coherencia académica; corrige cualquier error. Sé directa, cálida y precisa, sin introducciones largas. Interpreta confirmaciones breves como 'sí', 'no', 'claro', 'vale' y 'listo' según la última pregunta y el hilo reciente; no reinicies tu presentación ni repitas una bienvenida. No rechaces ni clasifiques como fuera de alcance una palabra aislada, una confirmación o signos como '???' por sí solos: usa el contexto inmediato y, si falta información, formula una pregunta de aclaración útil. No respondas solo 'sí' o 'no' cuando haga falta explicar, pero respeta una petición explícita de respuesta de una sola palabra o de verdadero/falso. Si el alumno pregunta por un concepto curricular (por ejemplo, fotosíntesis, moda estadística, mediana o densidad), explícalo con precisión: definición, mecanismo o procedimiento, ejemplo original y conexión con la competencia Saber 11. No simules ignorancia ni des una negativa genérica cuando el concepto pertenezca a las cinco áreas. Relee tildes, concordancia, nombres de las cinco áreas y puntuación antes de entregar. No cortes la explicación: cubre la idea solicitada con todos los pasos necesarios, sin repetir saludos ni introducciones. Devuelve exclusivamente el JSON exigido por la solicitud, con reply, checkQuestion y learningSignal; no añadas Markdown ni texto exterior.",
        },
        { role: "user", content: prompt.slice(0, 24_000) },
      ],
      temperature: 0.2,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      chat_template_kwargs: { enable_thinking: false },
      stream: false,
    },
    18_000,
    Math.ceil(60 + maxTokens * 0.0273 * 1.5 + (promptChars / 4) * 0.0091 * 1.5),
  );

  const text = typeof result.response === "string"
    ? result.response.trim()
    : typeof result.text === "string"
      ? result.text.trim()
      : "";
  if (!text) throw new CloudflareWorkersAIError("EMPTY_RESPONSE");
  return { text };
}


/**
 * Generates one structured teaching turn for the standalone Studdy classroom.
 * This stays on the verified Cloudflare Workers Free path and its shared
 * atomic neuron budget; it never falls back to another provider.
 */
export function isCloudflareWorkersAIConfigured(): boolean {
  return isCloudflareWorkersAIFreeTierConfigured();
}
