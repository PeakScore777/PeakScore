"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { FileText } from "lucide-react";

const MAX_ACTIVE_RENDERS = 2;
const MAX_CACHED_THUMBNAILS = 120;
const thumbnailCache = new Map<string, Promise<string | null>>();
let activeRenders = 0;
const waitingRenders: Array<() => void> = [];

type ThumbnailSnapshot = {
  status: "idle" | "loading" | "ready" | "error";
  src: string | null;
};

const EMPTY_THUMBNAIL_SNAPSHOT: ThumbnailSnapshot = {
  status: "idle",
  src: null,
};
const thumbnailSnapshots = new Map<string, ThumbnailSnapshot>();
const thumbnailListeners = new Map<string, Set<() => void>>();

function getThumbnailSnapshot(key: string): ThumbnailSnapshot {
  return thumbnailSnapshots.get(key) ?? EMPTY_THUMBNAIL_SNAPSHOT;
}

function subscribeToThumbnail(key: string, listener: () => void) {
  const listeners = thumbnailListeners.get(key) ?? new Set<() => void>();
  listeners.add(listener);
  thumbnailListeners.set(key, listeners);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) thumbnailListeners.delete(key);
  };
}

function publishThumbnailSnapshot(key: string, next: ThumbnailSnapshot) {
  const current = getThumbnailSnapshot(key);
  if (current.status === next.status && current.src === next.src) return;

  thumbnailSnapshots.set(key, next);
  thumbnailListeners.get(key)?.forEach((listener) => listener());
}

function runWithRenderLimit<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeRenders += 1;
      void task()
        .then(resolve, reject)
        .finally(() => {
          activeRenders = Math.max(0, activeRenders - 1);
          const next = waitingRenders.shift();
          if (next) next();
        });
    };

    if (activeRenders < MAX_ACTIVE_RENDERS) start();
    else waitingRenders.push(start);
  });
}

async function renderFirstPage(source: string | File): Promise<string | null> {
  let loadingTask: { promise: Promise<import("pdfjs-dist").PDFDocumentProxy>; destroy: () => Promise<void> } | null = null;
  let canvas: HTMLCanvasElement | null = null;

  try {
    // Locally selected documents are parsed from their File bytes directly.
    // This avoids fetching a temporary blob: URL, which may fail in embedded
    // upload dialogs even though the selected PDF itself is valid.
    let bytes: Uint8Array;
    if (typeof source === "string") {
      const response = await fetch(source, {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("No se pudo cargar el PDF.");
      bytes = new Uint8Array(await response.arrayBuffer());
    } else {
      bytes = new Uint8Array(await source.arrayBuffer());
    }

    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();

    loadingTask = pdfjs.getDocument({ data: bytes });

    const pdf = await loadingTask.promise;
    if (pdf.numPages < 1) return null;

    const page = await pdf.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(1.35, 420 / baseViewport.width, 540 / baseViewport.height);
    const viewport = page.getViewport({ scale: Math.max(0.35, scale) });

    canvas = window.document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("No se pudo preparar la vista previa.");

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);

    const renderTask = page.render({
      canvas,
      canvasContext: context,
      viewport,
      background: "#ffffff",
    });
    await renderTask.promise;

    try {
      return canvas.toDataURL("image/webp", 0.82);
    } catch {
      return canvas.toDataURL("image/png");
    }
  } catch (error) {
    console.warn("[CreatorPdfThumbnail] Could not render the first PDF page.", error);
    return null;
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    if (loadingTask) {
      await loadingTask.destroy().catch(() => undefined);
    }
  }
}

function getThumbnail(cacheKey: string, source: string | File): Promise<string | null> {
  const cached = thumbnailCache.get(cacheKey);
  if (cached) return cached;

  const task = runWithRenderLimit(() => renderFirstPage(source));
  thumbnailCache.set(cacheKey, task);
  void task.then((result) => {
    if (!result && thumbnailCache.get(cacheKey) === task) thumbnailCache.delete(cacheKey);
  });

  if (thumbnailCache.size > MAX_CACHED_THUMBNAILS) {
    const oldestKey = thumbnailCache.keys().next().value;
    if (oldestKey && oldestKey !== cacheKey) thumbnailCache.delete(oldestKey);
  }

  return task;
}

export async function createCreatorPdfPagePreviewFile(file: File): Promise<File | null> {
  if (file.type !== "application/pdf" || file.size === 0) return null;
  const dataUrl = await renderFirstPage(file);
  if (!dataUrl) return null;
  const response = await fetch(dataUrl);
  if (!response.ok) return null;
  const blob = await response.blob();
  if (!blob.type.startsWith("image/") || blob.size === 0) return null;
  const extension = blob.type === "image/png" ? "png" : "webp";
  return new File([blob], "premium-material-preview." + extension, {
    type: blob.type,
    lastModified: Date.now(),
  });
}

type Props = {
  cacheKey: string;
  url?: string;
  file?: File;
  title: string;
  className?: string;
};

export default function CreatorPdfThumbnail({ cacheKey, url, file, title, className = "" }: Props) {
  const subscribe = useCallback(
    (listener: () => void) => subscribeToThumbnail(cacheKey, listener),
    [cacheKey],
  );
  const getSnapshot = useCallback(
    () => getThumbnailSnapshot(cacheKey),
    [cacheKey],
  );
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const [nativePreviewUrl, setNativePreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- use the provided remote URL when there is no local File.
      setNativePreviewUrl(url ?? null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- expose the object URL created for the local PDF preview.
    setNativePreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file, url]);

  useEffect(() => {
    const source = file ?? url;
    if (!source) return;

    let cancelled = false;
    const startRendering = () => {
      if (cancelled) return;
      const current = getThumbnailSnapshot(cacheKey);
      if (current.status === "ready" || current.status === "loading") return;

      publishThumbnailSnapshot(cacheKey, {
        status: "loading",
        src: null,
      });

      void getThumbnail(cacheKey, source).then((src) => {
        if (cancelled) return;
        publishThumbnailSnapshot(cacheKey, src
          ? { status: "ready", src }
          : { status: "error", src: null });
      });
    };

    const host = document.getElementById("creator-pdf-thumbnail-" + cacheKey);
    if (!host || typeof IntersectionObserver === "undefined") {
      startRendering();
      return () => {
        cancelled = true;
      };
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        startRendering();
        observer.disconnect();
      }
    }, { rootMargin: "420px 0px" });

    observer.observe(host);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [cacheKey, url, file]);

  return (
    <div
      id={"creator-pdf-thumbnail-" + cacheKey}
      className={"flex h-full w-full items-center justify-center overflow-hidden bg-[#242424] " + className}
    >
      {snapshot.status === "ready" && snapshot.src ? (
        <Image
          src={snapshot.src}
          alt={"Primera página de " + title}
          width={420}
          height={540}
          unoptimized
          decoding="async"
          draggable={false}
          className="h-full max-h-full w-auto max-w-[88%] rounded-sm bg-white object-contain p-1.5 shadow-[0_5px_22px_rgba(0,0,0,.45)]"
        />
      ) : snapshot.status === "error" && nativePreviewUrl ? (
        <iframe
          src={nativePreviewUrl + "#page=1&toolbar=0&navpanes=0&scrollbar=0&view=FitH"}
          title={"Vista previa de " + title}
          aria-label={"Primera página de " + title}
          tabIndex={-1}
          className="h-full w-full border-0 bg-white"
        />
      ) : snapshot.status === "error" ? (
        <div className="flex flex-col items-center justify-center gap-3 text-[#ededed]">
          <span className="flex size-14 items-center justify-center rounded-xl border border-[#454545] bg-[#303030]">
            <FileText className="h-7 w-7" strokeWidth={1.7} />
          </span>
          <span className="text-xs font-semibold text-[#d5d5d5]">No se pudo generar la miniatura</span>
        </div>
      ) : snapshot.status === "loading" ? (
        <div className="flex h-full w-full items-center justify-center overflow-hidden bg-[#252525] p-3" aria-label="Generando miniatura del PDF">
          <div className="flex h-[88%] max-h-[220px] w-[68%] animate-pulse flex-col gap-3 rounded-sm bg-[#eeeeeb] p-4 shadow-[0_5px_22px_rgba(0,0,0,.35)]">
            <span className="h-2 w-2/3 rounded bg-[#c9ccc8]" />
            <span className="h-1.5 w-full rounded bg-[#d8dad7]" />
            <span className="h-1.5 w-5/6 rounded bg-[#d8dad7]" />
            <span className="h-1.5 w-full rounded bg-[#d8dad7]" />
            <span className="mt-3 h-16 w-full rounded bg-[#dfe1de]" />
            <span className="h-1.5 w-3/4 rounded bg-[#d8dad7]" />
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 text-[#d5d5d5]">
          <span className="flex size-12 items-center justify-center rounded-xl border border-[#454545] bg-[#303030]">
            <FileText className="h-6 w-6" strokeWidth={1.7} />
          </span>
          <span className="text-[10px] font-semibold">Vista previa PDF</span>
        </div>
      )}
    </div>
  );
}
