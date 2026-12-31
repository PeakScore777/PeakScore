"use client";

import type { OrbyBoard, OrbyBoardVisual } from "@/lib/ai/orby-board";
import { isOrbyIllustrationRegion, type OrbyIllustrationLabel } from "@/lib/ai/orby-illustration";
import { removeBackdrop } from "@/lib/ai/orby-image-backdrop";
import { illustrationErrorFromResponse, OrbyIllustrationError, runOrbyIllustrationPipeline } from "@/lib/ai/orby-illustration-pipeline";

export type OrbyGeneratedIllustration = {
  /** Displayable now (an in-memory URL until storage finishes). */
  imagePath: string;
  labels: OrbyIllustrationLabel[];
  /** What must be written under a picture of a real person (illustration, imagined face). */
  note?: string;
  /** Where each documented person's head is (percent), and what the picture really shows. */
  people?: Array<{ name: string; x: number; top: number }>;
  seen?: string;
  /** Background storage in the student's private space (null when persist is false). */
  stored: Promise<{ path: string } | { error: OrbyIllustrationError }> | null;
  attempts: number;
};

type GeneratedPayload = { mime: string; base64: string; labels: OrbyIllustrationLabel[] };

/**
 * Generates one teaching illustration on the free image route and shows it at
 * once; compression + upload to the student's private space run afterwards
 * and never take a valid picture off the board. Each stage fails with its own
 * typed error (see orby-illustration-pipeline). Shared by the Live tool, the
 * turn-based board and the streamed class.
 */
export async function createOrbyTeachingIllustration(input: {
  assistantName: "OmegaX" | "Orby";
  subject: string;
  topic: string;
  prompt: string;
  context?: string;
  signal: AbortSignal;
  /** English scene + labels already written by the class model (skips the server brief). */
  scene?: string;
  /** The picture as a JSON spec (lib/ai/omegax-image-spec.ts); the server compiles it for the model. */
  spec?: unknown;
  labels?: Array<{ text: string; region: string; part: string }>;
  /** Smaller, faster image for the live class. */
  fast?: boolean;
  /** false = keep it in memory for this class only (no upload round-trip). */
  persist?: boolean;
  /** Paint the image's backdrop in this board colour so it looks drawn on the board. */
  boardColor?: [number, number, number];
  /** Realistic class style: a full scene keeps its whole frame (no backdrop removal). */
  mode?: "scene" | "specimen";
  /** Per-stage timings (ms) for the class log: network, server, decode, prepare. */
  onTiming?: (stage: "response" | "decoded" | "prepared", data: Record<string, string | number | boolean>) => void;
}): Promise<OrbyGeneratedIllustration> {
  let labels: OrbyIllustrationLabel[] = [], note: string | undefined, people: OrbyGeneratedIllustration["people"], seen: string | undefined;
  let sourceBlob: Blob | null = null;
  const started = performance.now();
  const mark = (stage: "response" | "decoded" | "prepared", data: Record<string, string | number | boolean> = {}) =>
    input.onTiming?.(stage, { ms: Math.round(performance.now() - started), ...data });
  const result = await runOrbyIllustrationPipeline<GeneratedPayload, ImageBitmap>({
    signal: input.signal,
    generate: async () => {
      let response: Response;
      try {
        response = await fetch("/api/orby/generate-image", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.any([input.signal, AbortSignal.timeout(60_000)]),
          body: JSON.stringify({
            assistantName: input.assistantName,
            subject: input.subject,
            topic: input.topic,
            prompt: input.prompt,
            context: input.context ?? "",
            ...(input.scene ? { scene: input.scene, labels: input.labels ?? [] } : {}),
            ...(input.spec ? { spec: input.spec } : {}),
            ...(input.fast ? { fast: true, source: "omegax-class" } : {}),
            ...(input.mode ? { mode: input.mode } : {}),
          }),
        });
      } catch (error) {
        if (input.signal.aborted) throw error;
        throw new OrbyIllustrationError("No hubo conexión con el generador de imágenes.", "generate", { transient: true });
      }
      const payload = await response.json().catch(() => ({})) as { imageDataUrl?: unknown; labels?: unknown; error?: unknown; code?: unknown; stage?: unknown; transient?: unknown; correlationId?: unknown; timings?: { briefMs?: unknown; generateMs?: unknown; cache?: unknown } };
      // Time to the full response (network + server), with the server's own
      // split: brief (text model), image generation, and cache use.
      mark("response", {
        status: response.status,
        serverBriefMs: typeof payload.timings?.briefMs === "number" ? payload.timings.briefMs : -1,
        serverGenerateMs: typeof payload.timings?.generateMs === "number" ? payload.timings.generateMs : -1,
        cache: typeof payload.timings?.cache === "string" ? payload.timings.cache : "unknown",
      });
      if (!response.ok || typeof payload.imageDataUrl !== "string") throw illustrationErrorFromResponse(response.status, payload);
      const match = payload.imageDataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) throw new OrbyIllustrationError("La ilustración generada no tiene un formato válido.", "decode");
      if (typeof (payload as { note?: unknown }).note === "string") note = (payload as { note: string }).note.slice(0, 160);
      const looked = payload as { people?: unknown; seen?: unknown };
      if (typeof looked.seen === "string") seen = looked.seen.slice(0, 200);
      if (Array.isArray(looked.people)) people = looked.people.flatMap((p: { name?: unknown; x?: unknown; top?: unknown } | null) => (typeof p?.name === "string" && typeof p.x === "number" && typeof p.top === "number" ? [{ name: p.name, x: p.x, top: p.top }] : [])).slice(0, 2);
      const parsedLabels: OrbyIllustrationLabel[] = Array.isArray(payload.labels)
        ? payload.labels.flatMap((raw: unknown) => {
          if (!raw || typeof raw !== "object") return [];
          const item = raw as { text?: unknown; region?: unknown };
          return typeof item.text === "string" && item.text.trim() && isOrbyIllustrationRegion(item.region)
            ? [{ text: item.text.trim().slice(0, 28), region: item.region }]
            : [];
        }).slice(0, 6)
        : [];
      return { mime: match[1], base64: match[2], labels: parsedLabels };
    },
    decode: async (raw) => {
      labels = raw.labels;
      const binary = atob(raw.base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      try {
        sourceBlob = new Blob([bytes], { type: raw.mime });
        const bitmap = await createImageBitmap(sourceBlob);
        mark("decoded", { bytes: bytes.length });
        return bitmap;
      } catch {
        throw new OrbyIllustrationError("La imagen generada no se pudo decodificar.", "decode");
      }
    },
    show: async (bitmap) => {
      // A full class scene keeps its whole frame: no backdrop to remove, so
      // the decoded file is shown as it came (skips a canvas redraw and a
      // 1024×768 PNG re-encode, a few hundred ms on the class's critical path).
      if (input.mode === "scene" && sourceBlob) {
        mark("prepared", { path: "direct" });
        return URL.createObjectURL(sourceBlob);
      }
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new OrbyIllustrationError("No se pudo preparar la ilustración.", "compress");
      context.drawImage(bitmap, 0, 0);
      // A full scene (a street, a sky, a crowd) has no backdrop to remove:
      // flood-filling its bright edges would eat the sky or the smoke.
      if (input.boardColor && input.mode !== "scene") removeBackdrop(context, canvas.width, canvas.height, input.boardColor);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        (value) => value ? resolve(value) : reject(new OrbyIllustrationError("No se pudo preparar la ilustración.", "compress")),
        "image/png",
      ));
      mark("prepared", { path: "canvas" });
      return URL.createObjectURL(blob);
    },
    store: input.persist === false ? undefined : async (bitmap) => {
      const renderCompressed = async (maxDimension: number, quality: number) => {
        const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new OrbyIllustrationError("No se pudo optimizar la ilustración.", "compress");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
          (blob) => blob ? resolve(blob) : reject(new OrbyIllustrationError("No se pudo comprimir la ilustración.", "compress")),
          "image/jpeg",
          quality,
        ));
      };
      let compressed = await renderCompressed(1280, 0.8);
      if (compressed.size > 1_000_000) compressed = await renderCompressed(1024, 0.66);
      if (compressed.size > 1_000_000) throw new OrbyIllustrationError("La ilustración es demasiado pesada para el almacenamiento gratuito.", "compress");
      const form = new FormData();
      form.append("image", new File([compressed], "orby-clase-" + crypto.randomUUID() + ".jpg", { type: "image/jpeg" }));
      let uploadResponse: Response;
      try {
        uploadResponse = await fetch("/api/orby/images", {
          method: "POST",
          credentials: "same-origin",
          body: form,
          signal: AbortSignal.any([input.signal, AbortSignal.timeout(20_000)]),
        });
      } catch {
        throw new OrbyIllustrationError("No se pudo guardar la ilustración (sin conexión).", "storage");
      }
      const uploaded = await uploadResponse.json().catch(() => ({})) as { saved?: unknown; path?: unknown; error?: unknown };
      if (!uploadResponse.ok || uploaded.saved !== true || typeof uploaded.path !== "string") {
        throw new OrbyIllustrationError(typeof uploaded.error === "string" ? uploaded.error : "No se pudo guardar la ilustración en tu espacio privado.", "storage");
      }
      return "/api/orby/images?path=" + encodeURIComponent(uploaded.path);
    },
    release: (bitmap) => bitmap.close(),
  });
  return { imagePath: result.imagePath, labels, note, people, seen, stored: result.stored, attempts: result.attempts };
}

/** First pending illustration slot on a board, if any. */
export function findOrbyIllustrationSlot(board: OrbyBoard | undefined): number {
  return board?.visuals?.findIndex((visual) => visual.type === "illustration-request" && visual.status !== "failed") ?? -1;
}

/** Replaces one visual in place, keeping its layout element and index. */
export function replaceOrbyBoardVisual(board: OrbyBoard, index: number, visual: OrbyBoardVisual): OrbyBoard {
  if (!board.visuals || index < 0 || index >= board.visuals.length) return board;
  const visuals = board.visuals.slice();
  visuals[index] = visual;
  return { ...board, visuals };
}

