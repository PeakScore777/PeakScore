import { NextResponse } from "next/server";
import { ART_HERO_SIZE, detectArtTemplate, imageInfo } from "@/lib/ai/omegax-art-direction";
import { referencesFor, referenceBytesOk, type ArtReference } from "@/lib/ai/omegax-art-references";
import { GoogleGenAI } from "@google/genai";
import { betterPicture, imageCheckPrompt, MAX_PAINTINGS, pictureDefects, publishable, readImageCheck, type ImageCheck } from "@/lib/ai/omegax-image-check";
import { calmPrompt, compileSpec, personOf, sanitizeImageSpec, specToScene } from "@/lib/ai/omegax-image-spec";
import { loadCharacterReferences } from "@/lib/ai/omegax-referencias-personajes";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { isRealHistory } from "@/lib/ai/omegax-topic-intent";
import { isHistoryScene, personajesCredit, personajesEn } from "@/lib/ai/omegax-personajes";
import path from "node:path";
import { CloudflareWorkersAIError, generateCloudflareIllustrationBrief, generateWithCloudflareImage, isCloudflareWorkersAIConfigured } from "@/lib/ai/cloudflare-workers-ai";
import {
  OMEGAX_CLASS_SCENE_STYLE,
  ORBY_ILLUSTRATION_BRIEF_SYSTEM_PROMPT,
  buildFallbackOrbyIllustrationBrief,
  buildOrbyIllustrationBriefUserPrompt,
  buildOrbyIllustrationPrompt,
  getOrbyIllustrationLabels,
  sanitizeOrbyIllustrationBrief,
  type OrbyIllustrationBrief,
} from "@/lib/ai/orby-illustration";
import { authMessage, requireUser } from "@/lib/supabase/require-user";
import { createClient } from "@/lib/supabase/server";
import { classifyOutOfScopeRequest, getOutOfScopeReply, normalizeIcfesSubject } from "@/lib/ai/orby-scope";
import { ICFES_GENERAL, isExamMaterialRequest, type IcfesClassSubject } from "@/lib/ai/icfes-subject";
import { consumeUserRateLimit, getContentLengthError, isSameOriginMutation } from "@/lib/security/request-guards";
import { isGeminiFreeTierConfigured, isGeminiLiveAdultTester } from "@/lib/ai/provider-free-tier";

// Live-class images for adult testers (local/Preview): one per lesson block
// would exhaust the 8/hour student bucket in minutes. Per-process window;
// the shared Cloudflare neuron budget still caps total cost.
const classImageWindows = new Map<string, number[]>();
function allowClassImage(userId: string, limit = 40, windowMs = 3_600_000): boolean {
  const now = Date.now();
  const recent = (classImageWindows.get(userId) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) return false;
  recent.push(now);
  classImageWindows.set(userId, recent);
  return true;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Every failure says which kind it is, so the board can tell a permanent
 * problem (validation, auth, permission, configuration: never retried, no
 * retry button) from a recoverable one (connection, capacity).
 */
export type ImageFailureCategory = "validation" | "auth" | "permission" | "configuration" | "quota" | "connection" | "capacity" | "model" | "decode";

function jsonError(message: string, status: number, category: ImageFailureCategory = status === 401 ? "auth" : status === 403 ? "permission" : status === 503 ? "configuration" : "validation", code?: string) {
  return NextResponse.json({ error: message, category, transient: category === "connection" || category === "capacity", stage: category === "validation" ? "validation" : "generate", ...(code ? { code } : {}) }, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.normalize("NFC").trim().slice(0, max) : "";
}

async function loadReferenceBytes(refs: ArtReference[]) {
  const out: Array<{ purpose: string; data: Uint8Array; mime: string }> = [];
  for (const ref of refs) {
    try {
      const data = new Uint8Array(await readFile(path.join(process.cwd(), "public", "omegax-art", "refs", ref.file)));
      if (referenceBytesOk(ref, data)) out.push({ purpose: ref.purpose, data, mime: ref.file.endsWith(".png") ? "image/png" : "image/jpeg" });
    } catch { /* a missing reference is skipped, never invented */ }
  }
  return out;
}

type GeneratedIllustration = Awaited<ReturnType<typeof generateWithCloudflareImage>>;

/** On the owner's machine a painted history scene is kept on disk: Bolívar crossing the Andes is painted once, not every time the server restarts. */
const KEPT = path.join(process.cwd(), ".omegax-ilustraciones");
const keptFile = (key: string) => path.join(KEPT, createHash("sha256").update(key).digest("hex").slice(0, 32) + ".json");
async function readKept(key: string): Promise<GeneratedIllustration | null> { if (process.env.NODE_ENV === "production") return null; try { return JSON.parse(await readFile(keptFile(key), "utf8")) as GeneratedIllustration; } catch { return null; } }
async function keep(key: string, made: GeneratedIllustration) { if (process.env.NODE_ENV === "production") return; try { await mkdir(KEPT, { recursive: true }); await writeFile(keptFile(key), JSON.stringify(made)); } catch { /* only a saving */ } }

/** Recently generated illustrations, newest last (bounded: ~60 PNGs of ~300 KB). */
const illustrationCache = new Map<string, GeneratedIllustration>();
const illustrationsInFlight = new Map<string, Promise<GeneratedIllustration>>();
const ILLUSTRATION_CACHE_LIMIT = 60;

async function cachedIllustration(key: string, generate: () => Promise<GeneratedIllustration>, onCache?: (use: "hit" | "shared" | "miss") => void): Promise<GeneratedIllustration> {
  const cached = illustrationCache.get(key);
  if (cached) {
    illustrationCache.delete(key);
    illustrationCache.set(key, cached);
    onCache?.("hit");
    return cached;
  }
  const pending = illustrationsInFlight.get(key);
  if (pending) { onCache?.("shared"); return pending; }
  onCache?.("miss");
  const run = generate()
    .then((result) => {
      if (result.image) {
        illustrationCache.set(key, result);
        while (illustrationCache.size > ILLUSTRATION_CACHE_LIMIT) illustrationCache.delete(illustrationCache.keys().next().value as string);
      }
      return result;
    })
    .finally(() => illustrationsInFlight.delete(key));
  illustrationsInFlight.set(key, run);
  return run;
}

/** Looks at the finished picture (free Gemini tier, small copy, 5 s at most). Null means review failed and must not be treated as approval. */
async function lookAt(image: string, names: string[], scene: string): Promise<ImageCheck | null> {
  try {
    const { default: sharp } = await import("sharp");
    const small = await sharp(Buffer.from(image, "base64")).resize({ width: 768 }).jpeg({ quality: 82 }).toBuffer();
    const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY?.trim() ?? "" });
    const answer = await client.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/jpeg", data: small.toString("base64") } }, { text: imageCheckPrompt(names, scene) }] }],
      config: { temperature: 0, maxOutputTokens: 400, responseMimeType: "application/json", abortSignal: AbortSignal.timeout(5_000) },
    });
    return readImageCheck(answer.text ?? "", names);
  } catch (error) {
    console.warn("[Orby Image Generation] Semantic review unavailable; the image will not be approved for a history-class tester.", { errorName: error instanceof Error ? error.name : "UnknownError" });
    return null;
  }
}
const lookedAt = new Map<string, ImageCheck>();
/** Prompts the provider's content filter refused (its hash): the same words are never sent again while the server is up. */
const refused = new Set<string>();
const hashOf = (text: string) => createHash("sha256").update(text).digest("hex");

/** The file really opens and there is something in it: a header alone proves neither. Null when this machine cannot decode. */
async function opens(bytes: Buffer): Promise<boolean | null> {
  const sharp = await import("sharp").then((module) => module.default, () => null);
  if (!sharp) return null;
  try {
    const { channels } = await sharp(bytes, { failOn: "truncated" }).stats();
    return channels.slice(0, 3).some((channel) => channel.stdev > 4);
  } catch { return false; }
}

export async function POST(request: Request) {
  let assistantName: "OmegaX" | "Orby" = "Orby";
  try {
    if (!isSameOriginMutation(request)) return jsonError("La solicitud no es válida.", 403);
    const sizeError = getContentLengthError(request, 16 * 1024);
    if (sizeError) return jsonError(sizeError.message, sizeError.status);

    const supabase = await createClient();
    const { user, failure } = await requireUser(supabase);
    if (failure) return jsonError(authMessage(failure, "Inicia sesión para generar un apoyo visual de estudio."), failure.status, failure.transient ? "connection" : undefined);

    const peekedBody = await request.clone().json().catch(() => null) as { source?: unknown } | null;
    const liveClassTester = peekedBody?.source === "omegax-class" && isGeminiLiveAdultTester(user.email);
    const limit = liveClassTester
      ? { allowed: allowClassImage(user.id), unavailable: false }
      : await consumeUserRateLimit(supabase, "orby-generate-image");
    if (limit.unavailable) return jsonError("La protección de generación de imágenes no está disponible.", 503, "connection");
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Has solicitado demasiadas imágenes. Inténtalo más tarde; no se activará ningún servicio de pago.", category: "quota", transient: false, code: "USER_RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": "3600", "Cache-Control": "no-store" } },
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonError("La solicitud de imagen no es válida.", 400);
    }

    assistantName = body.assistantName === "OmegaX" ? "OmegaX" : "Orby";
    const studentPrompt = cleanText(body.prompt, 1200);
    const subjectInput = cleanText(body.subject, 80);
    const topic = cleanText(body.topic, 180) || "Preparación Saber 11";
    const context = cleanText(body.context, 1800);
    if (studentPrompt.length < 5) return jsonError("Escribe qué concepto del ICFES quieres visualizar.", 400);

    // The class's own descriptions use metaphors ("la planta como cocina solar")
    // that the student-intent filter misreads; it only screens student text.
    const outOfScope = body.source === "omegax-class" ? null : classifyOutOfScopeRequest(studentPrompt);
    if (outOfScope) return jsonError(getOutOfScopeReply(outOfScope), 400);

    // The area is never guessed. An object of the exam itself (a booklet, an
    // answer sheet, the desk on test day) belongs to the general Saber 11
    // context and must not fail for lack of an area; anything academic still
    // needs one, and no area is invented for it.
    const area = normalizeIcfesSubject(subjectInput, [topic, studentPrompt, context].join(" "));
    const examMaterial = isExamMaterialRequest([studentPrompt, context, topic].join(" "));
    const subject: IcfesClassSubject | null = area ?? (examMaterial ? ICFES_GENERAL : null);
    if (!subject) {
      return jsonError("No pude identificar el área ICFES de «" + topic.slice(0, 60) + "». Elige Matemáticas, Lectura Crítica, Sociales y Ciudadanas, Ciencias Naturales o Inglés.", 400, "validation", "SUBJECT_REQUIRED");
    }
    if (assistantName === "Orby" && subject !== "Ciencias Naturales") {
      return jsonError("Orby está especializado en Ciencias Naturales. Para las demás áreas, continúa con OmegaX.", 400);
    }

    if (!isCloudflareWorkersAIConfigured()) {
      return jsonError("La generación visual gratuita no está configurada. Revisa la conexión de Cloudflare Workers AI.", 503);
    }

    // Two stages: a text model writes a concrete English scene + Spanish
    // callout labels; the diffusion model receives only a short English
    // scene in the house style. Labels are drawn by the board, never painted.
    // The live class already writes an English scene and Spanish labels in its
    // own stream: use them directly and skip the extra brief call (~2-4 s).
    // The live class asks for a realistic full scene or an atlas-style specimen.
    const mode = body.mode === "scene" || body.mode === "specimen" ? body.mode : undefined;
    // The class may send the picture as a JSON spec (omegax-image-spec.ts); it is checked here and compiled below, once the references are known.
    const spec = mode !== "specimen" && body.spec !== undefined ? sanitizeImageSpec(body.spec) : null;
    let brief: OrbyIllustrationBrief | null = body.scene === undefined && !spec ? null : sanitizeOrbyIllustrationBrief({
      mode,
      scene: spec ? specToScene(spec) : body.scene,
      elements: Array.isArray(body.labels)
        // Each label carries its own English "part" so Spanish never reaches the pixels.
        ? body.labels.slice(0, 6).map((label: { text?: unknown; region?: unknown; part?: unknown }) => ({
          label: label?.text,
          region: label?.region,
          description: label?.part,
        }))
        : [],
    });
    const briefStarted = Date.now();
    const usedBrief = !brief;
    if (!brief) try {
      const briefText = await generateCloudflareIllustrationBrief(
        ORBY_ILLUSTRATION_BRIEF_SYSTEM_PROMPT,
        buildOrbyIllustrationBriefUserPrompt({ subject, topic, request: studentPrompt, context }),
      );
      brief = sanitizeOrbyIllustrationBrief(JSON.parse(briefText));
    } catch (briefError) {
      // Budget/quota problems must stop here too; anything else degrades to
      // a deterministic, label-free prompt on the same free provider.
      if (briefError instanceof CloudflareWorkersAIError
        && ["QUOTA_EXCEEDED", "DAILY_BUDGET_EXCEEDED", "DAILY_BUDGET_NOT_READY", "PAID_PLAN_REQUIRED", "FREE_TIER_NOT_CONFIRMED"].includes(briefError.code)) {
        throw briefError;
      }
      console.warn("[Orby Image Generation] Brief unavailable; using fallback prompt.", {
        stage: "brief",
        errorName: briefError instanceof Error ? briefError.name : "UnknownError",
        kind: briefError instanceof CloudflareWorkersAIError ? briefError.kind : undefined,
        correlationId: briefError instanceof CloudflareWorkersAIError ? briefError.correlationId : undefined,
      });
    }
    if (!brief) brief = buildFallbackOrbyIllustrationBrief(topic, studentPrompt);
    if (mode && !brief.mode) brief = { ...brief, mode };
    // OmegaX classes get their own hand-drawn textbook art direction; Orby keeps its style.
    let prompt = buildOrbyIllustrationPrompt(brief, assistantName === "OmegaX" ? "omegax-class" : "orby");
    const labels = getOrbyIllustrationLabels(brief);

    const fast = body.fast === true;
    // Shared library: the same academic illustration (same prompt and size) is
    // generated once and reused by every class on this server, and concurrent
    // requests for it share one generation. Prompts are built only from the
    // academic scene, never from student data, so reuse is safe.
    // The class shows the painting across two board columns, so it is
    // generated at 1024×768 (no pixelation at that width). Klein 4B bills
    // by 512² output tiles (4 tiles here, about 105 neurons); the internal
    // budget already reserves 180 neurons per image at any size, so the
    // daily image count under the free cap does not change.
    // Main PC scenes (history, ecosystems: 16:9 art templates) ask for the documented 1920×1440 (4:3) on Klein; everything else stays 1024×768.
    // OMEGAX_HERO_IMAGES=0 turns it off. Never above what the API documents, never stretched.
    const heroTemplate = fast && assistantName === "OmegaX" && process.env.OMEGAX_HERO_IMAGES !== "0"
      && ["historical-scene", "ecosystem"].includes(detectArtTemplate(brief.scene));
    const history = fast && assistantName === "OmegaX" && brief.mode !== "specimen" && isRealHistory(topic) && isHistoryScene(brief.scene), people = history ? personajesEn(brief.scene) : [];
    // A scene is painted by Klein 4B (about 105 neurons: dozens a day). Only the portrait of one person goes to the finer
    // Klein 9B (about 1,364: five a day would use up everything), at just under one megapixel (its price jumps after it).
    const portrait = history && spec?.framing === "subject";
    const size = history ? { width: 1152, height: 864 } : heroTemplate ? { width: ART_HERO_SIZE.width, height: ART_HERO_SIZE.height } : { width: 1024, height: 768 };
    const briefMs = usedBrief ? Date.now() - briefStarted : 0;
    let cacheUse: "hit" | "shared" | "miss" = "miss";
    // References: only the registry's reviewed, licensed files, each with a purpose (none are registered yet).
    const registryRefs = await loadReferenceBytes(referencesFor(brief.scene));
    // Photos of documented people (only on the machine that has them): the model copies the face from the photo.
    const characterRefs = spec && brief.mode !== "specimen" ? await loadCharacterReferences(spec, registryRefs.length) : { refs: [], indices: {} };
    const loadedReferences = [...registryRefs, ...characterRefs.refs].slice(0, 4);
    if (spec && brief.mode !== "specimen") prompt = compileSpec(spec, { style: history ? undefined : OMEGAX_CLASS_SCENE_STYLE, references: characterRefs.indices });
    const cacheKey = (fast ? `class-${size.width}x${size.height}|` : "default|") + prompt + (characterRefs.refs.length ? "|photos:" + characterRefs.refs.length : "");
    const generateStarted = Date.now();
    const generated = await cachedIllustration(cacheKey, async () => {
      const kept = await readKept(cacheKey); if (kept) return kept;
      const send = async (text: string, model?: "klein9b") => {
        if (refused.has(hashOf(text))) throw new CloudflareWorkersAIError("CONTENT_REJECTED", undefined, undefined, { kind: "CONTENT_REJECTED" });
        try { return await generateWithCloudflareImage(text, 4, size, { references: loadedReferences, model }); } catch (error) {
          if (error instanceof CloudflareWorkersAIError && error.kind === "CONTENT_REJECTED") { refused.add(hashOf(text)); if (refused.size > 300) refused.delete(refused.values().next().value as string); }
          throw error;
        }
      };
      // The provider's filter refuses some history (fires, weapons) even without gore: once, the same moment is asked for in calmer words.
      const paint = (model?: "klein9b") => send(prompt, model).catch((error: unknown) => {
        const calmer = calmPrompt(prompt);
        if (!(error instanceof CloudflareWorkersAIError) || error.kind !== "CONTENT_REJECTED" || calmer === prompt) throw error;
        console.warn("[Orby Image Generation] Refused by the content filter; asking once more in calmer words.", { correlationId: error.correlationId });
        return send(calmer, model);
      });
      // The finer model costs about thirteen times more: when the day's free budget has no room for it, the light one paints the scene.
      const made = !portrait ? await paint() : await paint("klein9b").catch((error: unknown) => { if (error instanceof CloudflareWorkersAIError && (error.code === "DAILY_BUDGET_EXCEEDED" || error.kind === "MODEL_NOT_FOUND" || error.kind === "PAID_PLAN_REQUIRED")) return paint(); throw error; });
      if (history && imageInfo(Buffer.from(made.image, "base64"))) await keep(cacheKey, made); return made;
    }, (use) => { cacheUse = use; });
    const generateMs = Date.now() - generateStarted;
    // History only, and only where Gemini's free tier may be used (adult testers): students keep the picture without this step.
    const names = spec && history ? [...new Set(spec.subjects.flatMap((s) => personOf(s)?.name ?? []))].slice(0, 2) : [];
    let shown = generated, check: ImageCheck | null = lookedAt.get(cacheKey) ?? null;
    const semanticReviewRequired = Boolean(spec && history && liveClassTester);
    if (semanticReviewRequired && !check && !isGeminiFreeTierConfigured()) {
      return NextResponse.json({ error: "No se pudo verificar la ilustración histórica; se omitió para evitar mostrar una escena incorrecta.", code: "IMAGE_REVIEW_UNAVAILABLE", category: "connection", stage: "review", transient: true }, { status: 503 });
    }
    if (semanticReviewRequired && !check) {
      check = await lookAt(generated.image, names, brief.scene);
      // Painted again while it is wrong (three paintings at most, one for a portrait: it costs thirteen times more). The request is
      // the same and the seed changes, so the accident does too; the best of them stays.
      for (let painted = 1; check && pictureDefects(check) > 0 && painted < (portrait ? 1 : MAX_PAINTINGS); painted += 1) {
        const again = await generateWithCloudflareImage(prompt, 4, size, { references: loadedReferences }).catch(() => null);
        const second = again ? await lookAt(again.image, names, brief.scene) : null;
        const kept = betterPicture(check, second);
        console.info("[Orby Image Generation] Painted again.", { painted: painted + 1, writing: check.writing, broken: check.broken, matches: check.matches, kept });
        if (!again || !second) break;
        if (kept === "second") { shown = again; check = second; illustrationCache.set(cacheKey, again); await keep(cacheKey, again); }
      }
      if (check) { lookedAt.set(cacheKey, check); if (lookedAt.size > 200) lookedAt.delete(lookedAt.keys().next().value as string); }
    }
    if (semanticReviewRequired && !check) {
      return NextResponse.json({ error: "No se pudo comprobar que la ilustración corresponda al tema. No se mostrará una imagen sin verificar.", code: "IMAGE_REVIEW_FAILED", category: "connection", stage: "review", transient: true }, { status: 502 });
    }
    // HTTP 200 is not a picture of what is being explained: one that shows something else, contains fake writing or deformed anatomy is not published.
    if (check && !publishable(check)) {
      console.error("[Orby Image Generation] Rejected by the semantic gate.", { broken: check.broken, matches: check.matches });
      return NextResponse.json({ error: "La ilustración no mostraba bien lo que se está explicando.", code: "IMAGE_REJECTED_SEMANTIC", category: "decode", stage: "generate", transient: false }, { status: 502 });
    }
    // Stage timings (no prompt, no student data): brief, generation, cache.
    console.info("[Orby Image Generation] Timings.", { assistant: assistantName, briefMs, generateMs, cache: cacheUse, model: generated.model, promptChars: prompt.length, promptHash: createHash("sha256").update(prompt).digest("hex").slice(0, 10) });
    const imageData = shown.image;
    // Technical gate: a picture smaller than what was asked for (or a file that is not a picture) is rejected, not shown.
    const bytes = Buffer.from(imageData, "base64");
    const header = imageInfo(bytes);
    if (!header || header.width < shown.width * 0.9 || header.height < shown.height * 0.9) {
      console.error("[Orby Image Generation] Rejected by the technical gate.", { model: generated.model, asked: [generated.width, generated.height], got: header, bytes: bytes.length, firstBytes: bytes.subarray(0, 12).toString("hex") });
      return NextResponse.json({ error: `${assistantName} descartó la imagen porque no tenía la resolución pedida.`, code: "IMAGE_REJECTED_RESOLUTION", category: "decode", stage: "generate", transient: true }, { status: 502 });
    }
    if (await opens(bytes) === false) {
      console.error("[Orby Image Generation] The file does not open or is blank.", { model: generated.model, bytes: bytes.length });
      return NextResponse.json({ error: "La ilustración llegó dañada.", code: "IMAGE_REJECTED_DECODE", category: "decode", stage: "generate", transient: true }, { status: 502 });
    }
    // The format is read from the file itself: Cloudflare documents "Base64 string" and not which kind.
    const mimeType = header.mime;
    if (!imageData || imageData.length > 12_000_000) {
      console.error("[Orby Image Generation] Model returned no usable image.", { stage: "generate", model: generated.model });
      return NextResponse.json({ error: `${assistantName} no pudo preparar la imagen esta vez.`, code: "IMAGE_EMPTY_OUTPUT", category: "decode", stage: "generate", transient: false }, { status: 502 });
    }

    return NextResponse.json({
      imageDataUrl: "data:" + mimeType + ";base64," + imageData,
      mimeType,
      caption: "Apoyo visual generado para " + subject + ": " + topic + ". Úsalo junto con la explicación escrita y verifica las etiquetas o datos importantes.",
      labels,
      ...(personajesCredit(people) ? { note: personajesCredit(people) } : {}),
      ...(check ? { people: check.people, seen: check.seen } : {}),
      // Whether anybody looked at the picture: without it nothing may be said of what it shows.
      looked: Boolean(check),
      model: generated.model,
      dimensions: { width: header.width, height: header.height },
      timings: { briefMs, generateMs, cache: cacheUse },
    }, { headers: { "Cache-Control": "private, no-store", "Server-Timing": `brief;dur=${briefMs}, generate;dur=${generateMs}` } });
  } catch (error) {
    const typed = error as { code?: unknown };
    const exhaustedFreeQuota = error instanceof CloudflareWorkersAIError
      && (error.code === "QUOTA_EXCEEDED" || error.code === "DAILY_BUDGET_EXCEEDED");
    const temporarilyBusy = error instanceof CloudflareWorkersAIError
      && error.code === "RATE_LIMITED";
    const cf = error instanceof CloudflareWorkersAIError ? error : null;
    console.error("[Orby Image Generation] Request failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      code: typeof typed.code === "string" ? typed.code : undefined,
      kind: cf?.kind,
      stage: cf?.stage ?? "generate",
      status: cf?.status,
      providerCode: cf?.providerCode,
      model: cf?.model,
      correlationId: cf?.correlationId,
    });
    if (exhaustedFreeQuota) {
      return NextResponse.json({
        error: `Se agotó la cuota gratuita diaria de imágenes de ${assistantName}. No se activará ningún servicio de pago. Vuelve a intentarlo después del reinicio diario.`,
        code: "FREE_QUOTA_EXCEEDED",
        category: "quota",
        stage: "generate",
        transient: false,
      }, { status: 429, headers: { "Retry-After": "3600" } });
    }
    if (temporarilyBusy) {
      return NextResponse.json({
        error: "Cloudflare está temporalmente ocupado. La imagen no se enviará a otro proveedor; inténtalo de nuevo más tarde.",
        code: "PROVIDER_TEMPORARILY_BUSY",
        category: "capacity",
        stage: "generate",
        transient: true,
        correlationId: cf?.correlationId,
      }, { status: 429, headers: { "Retry-After": "30" } });
    }
    // The provider already got one retry for transient failures; the browser
    // may try once more only when the failure is transient.
    const kind = cf?.kind ?? "";
    const category: ImageFailureCategory = ["CAPACITY_UNAVAILABLE", "RATE_LIMITED"].includes(kind) ? "capacity"
      : ["TIMEOUT", "UPSTREAM_ERROR", "CONNECTION_FAILED"].includes(kind) || !cf ? "connection"
      : kind === "AUTH_FAILED" ? "auth"
      : kind === "PERMISSION_DENIED" || kind === "PAID_PLAN_REQUIRED" ? "permission"
      : kind === "MODEL_DEPRECATED" || kind === "MODEL_NOT_FOUND" ? "model"
      : kind === "INVALID_REQUEST" || kind === "CONTENT_REJECTED" ? "validation"
      : kind === "EMPTY_OUTPUT" ? "decode"
      : cf?.code === "DAILY_BUDGET_NOT_READY" || cf?.code === "FREE_TIER_NOT_CONFIRMED" || cf?.code === "API_TOKEN_MISSING" || cf?.code === "ACCOUNT_ID_INVALID" ? "configuration"
      : "connection";
    const transient = category === "connection" || category === "capacity";
    return NextResponse.json({
      // For the student; the reason travels apart in "code" and stays out of the screen.
      error: "La ilustración no se pudo preparar esta vez.",
      code: cf ? "IMAGE_" + (cf.kind ?? cf.code) : "IMAGE_FAILED",
      category,
      stage: "generate",
      transient,
      correlationId: cf?.correlationId,
    }, { status: 502 });
  }
}
