"use client";

import type { OrbyBoard, OrbyBoardVisual } from "@/lib/ai/orby-board";
import { isOrbyIllustrationRegion, type OrbyIllustrationLabel } from "@/lib/ai/orby-illustration";
import { removeBackdrop } from "@/lib/ai/orby-image-backdrop";

export type OrbyGeneratedIllustration = {
  imagePath: string;
  labels: OrbyIllustrationLabel[];
};

/**
 * Generates one teaching illustration on the free image route, compresses it
 * locally and stores it in the student's private image space. Shared by the
 * Live tool handler and the turn-based board so both paths look identical.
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
  labels?: Array<{ text: string; region: string; part: string }>;
  /** Smaller, faster image for the live class. */
  fast?: boolean;
  /** false = keep it in memory for this class only (no upload round-trip). */
  persist?: boolean;
  /** Paint the image's backdrop in this board colour so it looks drawn on the board. */
  boardColor?: [number, number, number];
  /** Realistic class style: a full scene keeps its whole frame (no backdrop removal). */
  mode?: "scene" | "specimen";
}): Promise<OrbyGeneratedIllustration> {
  const generatedResponse = await fetch("/api/orby/generate-image", {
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
      ...(input.fast ? { fast: true, source: "omegax-class" } : {}),
      ...(input.mode ? { mode: input.mode } : {}),
    }),
  });
  const generated = await generatedResponse.json().catch(() => ({})) as {
    imageDataUrl?: unknown; labels?: unknown; error?: unknown;
  };
  if (!generatedResponse.ok || typeof generated.imageDataUrl !== "string") {
    throw new Error(typeof generated.error === "string" ? generated.error : "No se pudo generar la ilustración.");
  }
  const match = generated.imageDataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new Error("La ilustración generada no tiene un formato válido.");
  const labels: OrbyIllustrationLabel[] = Array.isArray(generated.labels)
    ? generated.labels.flatMap((raw: unknown) => {
      if (!raw || typeof raw !== "object") return [];
      const item = raw as { text?: unknown; region?: unknown };
      return typeof item.text === "string" && item.text.trim() && isOrbyIllustrationRegion(item.region)
        ? [{ text: item.text.trim().slice(0, 28), region: item.region }]
        : [];
    }).slice(0, 6)
    : [];

  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  const bitmap = await createImageBitmap(new Blob([bytes], { type: match[1] }));
  const renderCompressed = async (maxDimension: number, quality: number) => {
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo optimizar la ilustración.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("No se pudo comprimir la ilustración.")),
      "image/jpeg",
      quality,
    ));
  };
  if (input.persist === false) {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("No se pudo preparar la ilustración.");
      context.drawImage(bitmap, 0, 0);
      // A full scene (a street, a sky, a crowd) has no backdrop to remove:
      // flood-filling its bright edges would eat the sky or the smoke.
      if (input.boardColor && input.mode !== "scene") removeBackdrop(context, canvas.width, canvas.height, input.boardColor);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        (result) => result ? resolve(result) : reject(new Error("No se pudo preparar la ilustración.")),
        "image/png",
      ));
      return { imagePath: URL.createObjectURL(blob), labels };
    } finally {
      bitmap.close();
    }
  }
  let compressedImage: Blob;
  try {
    compressedImage = await renderCompressed(1280, 0.8);
    if (compressedImage.size > 1_000_000) compressedImage = await renderCompressed(1024, 0.66);
  } finally {
    bitmap.close();
  }
  if (compressedImage.size > 1_000_000) throw new Error("La ilustración sigue siendo demasiado pesada para el almacenamiento gratuito.");
  if (input.signal.aborted) throw new DOMException("Aborted", "AbortError");

  const form = new FormData();
  form.append("image", new File([compressedImage], "orby-clase-" + crypto.randomUUID() + ".jpg", { type: "image/jpeg" }));
  const uploadResponse = await fetch("/api/orby/images", {
    method: "POST",
    credentials: "same-origin",
    body: form,
    signal: AbortSignal.any([input.signal, AbortSignal.timeout(20_000)]),
  });
  const uploaded = await uploadResponse.json().catch(() => ({})) as { saved?: unknown; path?: unknown; error?: unknown };
  if (!uploadResponse.ok || uploaded.saved !== true || typeof uploaded.path !== "string") {
    throw new Error(typeof uploaded.error === "string" ? uploaded.error : "No se pudo guardar la ilustración en tu espacio privado.");
  }
  return { imagePath: "/api/orby/images?path=" + encodeURIComponent(uploaded.path), labels };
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

