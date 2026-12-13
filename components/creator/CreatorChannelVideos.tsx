"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronRight, Eye, FileText, X } from "lucide-react";
import { ModularCubeLoader } from "@/components/loading-ui/modular-cube-loader";
import { supabase } from "@/lib/supabase/browser";
import CreatorPdfViewer from "./CreatorPdfViewer";
import CreatorPdfThumbnail from "./CreatorPdfThumbnail";
import ChispasChannelRail from "./ChispasChannelRail";

type ChannelItem = {
  id: string;
  title: string;
  description: string | null;
  content_type: "course";
  access_type: "free" | "premium";
  subject: string;
  created_at: string;
  published_at: string | null;
  thumbnail_url: string | null;
  thumbnail_fallback_url: string | null;
  preview_video_url: string | null;
  view_count: number;
};

type ChannelMode = "content" | "chispas" | "material";

type DriveFolderAccessPolicy = "professor_only" | "paid_students" | "all_students";

type ChannelDocument = {
  id: string;
  folder_id: string | null;
  original_filename: string;
  mime_type: string;
  created_at: string;
  access_policy: DriveFolderAccessPolicy;
  effective_access_policy: DriveFolderAccessPolicy;
  view_count: number;
};

type ChannelPublishedMaterial = {
  id: string;
  title: string;
  subject: string;
  material_type: string;
  original_filename: string;
  mime_type: string;
  previewUrl: string | null;
  previewIsBlurred: boolean;
  view_count: number;
};

type CreatorContentAccess = "free" | "premium";

type CreatorMaterialAssetForPreview = {
  object_path: string;
  mime_type: string;
};

async function createCreatorPdfPreviewUrls(
  assets: CreatorMaterialAssetForPreview[],
  allowSourcePreview = true,
): Promise<Map<string, string>> {
  const signedUrlByPath = new Map<string, string>();
  if (!allowSourcePreview) return signedUrlByPath;

  const paths = Array.from(new Set(
    assets
      .filter((asset) => asset.mime_type === "application/pdf" && Boolean(asset.object_path))
      .map((asset) => asset.object_path),
  ));
  if (paths.length === 0) return signedUrlByPath;

  const { data, error } = await supabase.storage
    .from("creator-content")
    .createSignedUrls(paths, 60 * 60);
  if (error) {
    console.warn("[CreatorChannelVideos] Bulk PDF preview signing failed; retrying individually.", error);
  }

  (data ?? []).forEach((asset, index) => {
    const path = asset.path || paths[index];
    if (path && asset.signedUrl) signedUrlByPath.set(path, asset.signedUrl);
  });

  const missingPaths = paths.filter((path) => !signedUrlByPath.has(path));
  const retries = await Promise.all(
    missingPaths.map(async (path) => {
      const { data: signed, error: signError } = await supabase.storage
        .from("creator-content")
        .createSignedUrl(path, 60 * 60);
      if (signError || !signed?.signedUrl) {
        console.warn("[CreatorChannelVideos] Could not sign published PDF preview.", { path, error: signError });
        return null;
      }
      return { path, signedUrl: signed.signedUrl };
    }),
  );

  retries.forEach((result) => {
    if (result) signedUrlByPath.set(result.path, result.signedUrl);
  });
  return signedUrlByPath;
}

async function loadCreatorMaterialViewCounts(contentIds: string[]): Promise<Map<string, number>> {
  const entries = await Promise.all(
    contentIds.map(async (contentId) => {
      try {
        const { data, error } = await supabase.rpc("get_creator_content_engagement", {
          p_content_id: contentId,
        });
        if (error) throw error;
        const row = Array.isArray(data) ? data[0] : data;
        const count = Number(row?.view_count ?? 0);
        return [contentId, Number.isFinite(count) ? Math.max(0, count) : 0] as const;
      } catch (error) {
        console.warn("[CreatorChannelVideos] Could not load published material view count.", {
          contentId,
          error,
        });
        return [contentId, 0] as const;
      }
    }),
  );

  return new Map(entries);
}

const ITEMS_PER_CAROUSEL_PAGE = 5;
const ITEMS_PER_VIDEO_PAGE = 20;
const CAROUSEL_ARROW_THRESHOLD = ITEMS_PER_CAROUSEL_PAGE;

function describeLoadError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  if (error && typeof error === "object") {
    const value = error as Record<string, unknown>;
    return {
      name: typeof value.name === "string" ? value.name : "SupabaseError",
      message: typeof value.message === "string" ? value.message : "Error sin mensaje",
      code: typeof value.code === "string" ? value.code : undefined,
      details: typeof value.details === "string" ? value.details : undefined,
      hint: typeof value.hint === "string" ? value.hint : undefined,
      status: typeof value.status === "number" || typeof value.status === "string" ? value.status : undefined,
    };
  }
  return { name: "UnknownError", message: String(error) };
}

function ChannelCarousel({
  label,
  children,
  hasMore,
  loadingMore,
  onLoadMore,
}: {
  label: string;
  children: ReactNode;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(hasMore);
  const pendingForwardRef = useRef(false);
  const pendingForwardWidthRef = useRef<number | null>(null);
  const [pendingForward, setPendingForward] = useState(false);

  const updateArrows = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    setCanGoBack(viewport.scrollLeft > 3);
    setCanGoForward(viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 3 || hasMore);
  }, [hasMore]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const frame = window.requestAnimationFrame(() => {
      if (pendingForwardRef.current && pendingForwardWidthRef.current !== null && !loadingMore) {
        if (viewport.scrollWidth > pendingForwardWidthRef.current + 2) {
          pendingForwardRef.current = false;
          pendingForwardWidthRef.current = null;
          setPendingForward(false);
          viewport.scrollBy({ left: viewport.clientWidth, behavior: "smooth" });
        } else {
          pendingForwardRef.current = false;
          pendingForwardWidthRef.current = null;
          setPendingForward(false);
        }
      }
      updateArrows();
    });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateArrows) : null;
    observer?.observe(viewport);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [children, loadingMore, updateArrows]);

  const move = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    if (direction > 0 && viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth - 8) {
      if (hasMore && !loadingMore) {
        pendingForwardWidthRef.current = viewport.scrollWidth;
        pendingForwardRef.current = true;
        setPendingForward(true);
        onLoadMore();
      }
      return;
    }
    viewport.scrollBy({ left: direction * viewport.clientWidth, behavior: "smooth" });
  };

  return (
    <div className="relative">
      <div
        ref={viewportRef}
        role="region"
        aria-label={label}
        onScroll={updateArrows}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      {canGoBack && (
        <button type="button" aria-label={"Volver en " + label} onClick={() => move(-1)}
          style={{ top: "calc(50% - 4px)", left: "-19px" }}
          className="absolute z-[40] isolate flex size-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#333333] bg-[#080808] text-[#eef2ee] shadow-[0_4px_18px_rgba(0,0,0,0.6)] transition hover:bg-[#080808] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#888888]">
          <ChevronRight className="h-6 w-6 rotate-180" strokeWidth={2.5} />
        </button>
      )}
      {canGoForward && (
        <button type="button" aria-label={"Ver más en " + label} onClick={() => move(1)}
          disabled={loadingMore && pendingForward}
          style={{ top: "calc(50% - 4px)", right: "-19px" }}
          className="absolute z-[40] isolate flex size-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#333333] bg-[#080808] text-[#eef2ee] shadow-[0_4px_18px_rgba(0,0,0,0.6)] transition hover:bg-[#080808] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#888888] disabled:cursor-wait disabled:opacity-60">
          <ChevronRight className="h-6 w-6" strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}

const PDF_COVER_MAX_CONCURRENT = 2;
const PDF_COVER_TIMEOUT_MS = 12_000;
const PDF_COVER_CACHE_LIMIT = 24;

type PdfCoverQueueEntry = {
  signal: AbortSignal;
  start: () => void;
  cancel: () => void;
};

const pdfCoverQueue: PdfCoverQueueEntry[] = [];
const pdfCoverBlobCache = new Map<string, Blob>();
let activePdfCoverRenders = 0;

function pumpPdfCoverQueue() {
  while (activePdfCoverRenders < PDF_COVER_MAX_CONCURRENT && pdfCoverQueue.length > 0) {
    const next = pdfCoverQueue.shift();
    if (!next) return;
    if (next.signal.aborted) {
      next.cancel();
      continue;
    }
    next.start();
  }
}

function schedulePdfCover<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("La portada ya no se necesita.", "AbortError"));
      return;
    }

    let started = false;
    const entry: PdfCoverQueueEntry = {
      signal,
      start: () => {
        if (started) return;
        started = true;
        signal.removeEventListener("abort", handleAbort);
        activePdfCoverRenders += 1;
        void Promise.resolve()
          .then(work)
          .then(resolve, reject)
          .finally(() => {
            activePdfCoverRenders = Math.max(0, activePdfCoverRenders - 1);
            pumpPdfCoverQueue();
          });
      },
      cancel: () => {
        const queuedIndex = pdfCoverQueue.indexOf(entry);
        if (queuedIndex >= 0) pdfCoverQueue.splice(queuedIndex, 1);
        signal.removeEventListener("abort", handleAbort);
        reject(new DOMException("La portada ya no se necesita.", "AbortError"));
      },
    };

    function handleAbort() {
      if (!started) entry.cancel();
    }

    signal.addEventListener("abort", handleAbort, { once: true });
    pdfCoverQueue.push(entry);
    pumpPdfCoverQueue();
  });
}

function rememberPdfCover(fileId: string, blob: Blob) {
  pdfCoverBlobCache.delete(fileId);
  pdfCoverBlobCache.set(fileId, blob);
  while (pdfCoverBlobCache.size > PDF_COVER_CACHE_LIMIT) {
    const oldestFileId = pdfCoverBlobCache.keys().next().value;
    if (!oldestFileId) break;
    pdfCoverBlobCache.delete(oldestFileId);
  }
}

function PdfDocumentCover({
  file,
  onOpen,
  isPremium = false,
}: {
  file: ChannelDocument;
  onOpen: () => void;
  isPremium?: boolean;
}) {
  const cardRef = useRef<HTMLButtonElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverState, setCoverState] = useState<"waiting" | "loading" | "ready" | "error">("waiting");

  useEffect(() => {
    let cancelled = false;
    let timedOut = false;
    let timeoutId: number | null = null;
    const abortController = new AbortController();
    let destroyLoadingTask: (() => Promise<void>) | null = null;
    let observer: IntersectionObserver | null = null;

    const renderCover = async () => {
      if (cancelled || timedOut) return;
      setCoverState("loading");
      try {
        await schedulePdfCover(abortController.signal, async () => {
          if (cancelled || abortController.signal.aborted) return;

          const cachedBlob = pdfCoverBlobCache.get(file.id);
          if (cachedBlob) {
            const cachedUrl = URL.createObjectURL(cachedBlob);
            if (cancelled) {
              URL.revokeObjectURL(cachedUrl);
              return;
            }
            objectUrlRef.current = cachedUrl;
            setCoverUrl(cachedUrl);
            setCoverState("ready");
            return;
          }

          timeoutId = window.setTimeout(() => {
            timedOut = true;
            abortController.abort();
            void destroyLoadingTask?.();
            if (!cancelled) {
              console.warn("[CreatorChannelVideos] PDF cover exceeded its render deadline.", {
                fileId: file.id,
                timeoutMs: PDF_COVER_TIMEOUT_MS,
              });
              setCoverState("error");
            }
          }, PDF_COVER_TIMEOUT_MS);

          try {
            const response = await fetch("/api/creator/drive/" + encodeURIComponent(file.id), {
          cache: "no-store",
          signal: abortController.signal,
        });
        if (!response.ok) throw new Error("No se pudo cargar la portada del PDF.");

        const bytes = new Uint8Array(await response.arrayBuffer());
        if (cancelled || timedOut) return;

        const pdfjs = await import("pdfjs-dist");
        if (cancelled || timedOut || abortController.signal.aborted) return;
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();

        const task = pdfjs.getDocument({ data: bytes });
        let destroyPromise: Promise<void> | null = null;
        destroyLoadingTask = () => {
          if (!destroyPromise) {
            destroyPromise = task.destroy().catch(() => undefined);
          }
          return destroyPromise;
        };
        const pdfDocument = await task.promise;
        if (cancelled || timedOut) return;

        const page = await pdfDocument.getPage(1);
        if (cancelled || timedOut) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.min(0.38, 220 / baseViewport.width);
        const viewport = page.getViewport({ scale });
        const canvas = window.document.createElement("canvas");
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("No se pudo preparar la portada.");

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, canvasContext: context, viewport }).promise;
        if (cancelled || timedOut) return;

        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, "image/webp", 0.86);
        });
        if (!blob) throw new Error("No se pudo crear la portada.");

            rememberPdfCover(file.id, blob);
            const nextUrl = URL.createObjectURL(blob);
            if (cancelled || timedOut || abortController.signal.aborted) {
              URL.revokeObjectURL(nextUrl);
              return;
            }

            objectUrlRef.current = nextUrl;
            setCoverUrl(nextUrl);
            setCoverState("ready");
          } finally {
            if (timeoutId !== null) {
              window.clearTimeout(timeoutId);
              timeoutId = null;
            }
            await destroyLoadingTask?.();
          }
        });
      } catch (error) {
        if (!cancelled && !timedOut && !abortController.signal.aborted) {
          console.warn("[CreatorChannelVideos] Could not render a PDF cover.", {
            fileId: file.id,
            filename: file.original_filename,
            error,
          });
          setCoverState("error");
        }
      }
    };

    const element = cardRef.current;
    if (element && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer?.disconnect();
          void renderCover();
        }
      }, { rootMargin: "180px" });
      observer.observe(element);
    } else {
      void renderCover();
    }

    return () => {
      cancelled = true;
      abortController.abort();
      observer?.disconnect();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      void destroyLoadingTask?.();
    };
  }, [file.id, file.mime_type, file.original_filename]);

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={onOpen}
      aria-label={"Abrir documento " + file.original_filename}
      className={"group relative flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-[#111111] text-left transition hover:bg-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 " + (isPremium ? "ps-creator-premium-card-frame border-transparent" : "border-[#303030] hover:border-[#5a5a5a]")}
    >
      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-[#252525] p-4">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={"Portada de " + file.original_filename}
            loading="lazy"
            decoding="async"
            className={"h-full max-h-full w-auto max-w-full rounded-sm object-contain shadow-[0_5px_22px_rgba(0,0,0,.45)] " + (isPremium ? "scale-[1.08] blur-[7px] brightness-[.72]" : "")}
          />
        ) : coverState === "loading" ? (
          <div className="flex h-full w-[68%] animate-pulse flex-col gap-3 rounded-sm bg-[#eeeeeb] p-4 shadow-[0_5px_22px_rgba(0,0,0,.35)]">
            <span className="h-2 w-2/3 rounded bg-[#c9ccc8]" />
            <span className="h-1.5 w-full rounded bg-[#d8dad7]" />
            <span className="h-1.5 w-5/6 rounded bg-[#d8dad7]" />
            <span className="h-1.5 w-full rounded bg-[#d8dad7]" />
            <span className="mt-3 h-20 w-full rounded bg-[#dfe1de]" />
            <span className="h-1.5 w-3/4 rounded bg-[#d8dad7]" />
          </div>
        ) : (
          <div className={"flex h-full w-[68%] flex-col items-center justify-center rounded-sm border border-[#dcdcd8] bg-[#f0f0ed] text-[#d94f4f] shadow-[0_5px_22px_rgba(0,0,0,.35)] " + (isPremium ? "scale-[1.08] blur-[7px] brightness-[.72]" : "")}>
            <span className="rounded-md bg-[#e34d4d] px-3 py-1.5 text-xs font-black tracking-wide text-white">PDF</span>
            <span className="mt-3 text-[10px] font-semibold text-[#616161]">Documento</span>
          </div>
        )}
        <span className="absolute left-3 top-3 z-20 rounded-md border border-white/10 bg-black/65 px-2 py-1 text-[9px] font-bold uppercase tracking-[.12em] text-white/85">
          PDF
        </span>
        {isPremium && (
          <>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 bg-black/20" />
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/10">
              <span className="ps-creator-premium-chroma ps-creator-premium-card-word px-3 text-center text-[clamp(23px,2.8vw,34px)] uppercase leading-none" aria-label="PREMIUM">
                PREMIUM
              </span>
            </div>
          </>
        )}
      </div>

      <div className="flex min-h-[58px] w-full min-w-0 items-center gap-2.5 border-t border-[#292929] px-3 py-2.5">
        <span aria-hidden="true" className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-[#e34d4d] text-[8px] font-black text-white">
          PDF
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-bold text-[#eef2ee] group-hover:text-white" title={file.original_filename}>
            {file.original_filename}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[10px] tabular-nums text-[#aeb7b0]" title={file.view_count + " vistas verificadas"}>
          <Eye className="h-3.5 w-3.5" />
          {file.view_count}
        </span>
      </div>
    </button>
  );
}

function waitForVideoEvent(
  video: HTMLVideoElement,
  eventName: "loadedmetadata" | "loadeddata" | "seeked",
  signal: AbortSignal,
  timeoutMs = 8000,
) {
  return new Promise<void>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      video.removeEventListener(eventName, onReady);
      video.removeEventListener("error", onError);
      signal.removeEventListener("abort", onAbort);
    };
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const onReady = () => finish();
    const onError = () => finish(new Error("No se pudo leer el fotograma del vídeo."));
    const onAbort = () => finish(new DOMException("Se canceló la miniatura.", "AbortError"));
    const timeoutId = window.setTimeout(
      () => finish(new Error("El vídeo tardó demasiado en entregar un fotograma.")),
      timeoutMs,
    );

    if (signal.aborted) {
      onAbort();
      return;
    }

    video.addEventListener(eventName, onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
    signal.addEventListener("abort", onAbort, { once: true });

    const requiredState = eventName === "loadedmetadata"
      ? HTMLMediaElement.HAVE_METADATA
      : eventName === "loadeddata"
        ? HTMLMediaElement.HAVE_CURRENT_DATA
        : -1;
    if (requiredState >= 0 && video.readyState >= requiredState) onReady();
  });
}

async function createVideoPoster(videoUrl: string, signal: AbortSignal): Promise<Blob> {
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";

  try {
    if (signal.aborted) {
      throw new DOMException("Se canceló la miniatura.", "AbortError");
    }

    video.src = videoUrl;
    video.load();
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
      await waitForVideoEvent(video, "loadedmetadata", signal);
    }
    if (signal.aborted || !Number.isFinite(video.duration) || video.duration <= 0) {
      throw new Error("El vídeo no tiene una duración válida.");
    }

    const targetTime = Math.min(
      Math.max(video.duration * 0.15, 0.15),
      Math.max(video.duration - 0.1, 0.1),
    );
    const seeked = waitForVideoEvent(video, "seeked", signal);
    video.currentTime = targetTime;
    await seeked;

    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await waitForVideoEvent(video, "loadeddata", signal);
    }
    if (signal.aborted || !video.videoWidth || !video.videoHeight) {
      throw new Error("El vídeo no contiene un fotograma visible.");
    }

    const maxWidth = 960;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar la miniatura.");

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
    if (!blob || signal.aborted) {
      throw new Error("No se pudo generar la miniatura del vídeo.");
    }
    return blob;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}

async function cacheGeneratedThumbnail(item: ChannelItem, posterBlob: Blob) {
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const ownerId = claimsData?.claims?.sub;
  if (claimsError || typeof ownerId !== "string" || !ownerId) return;

  // Persist the original Blob directly. Its lifetime is independent of the
  // temporary object URL used by the thumbnail preview.
  if (!posterBlob.size || posterBlob.size > 2 * 1024 * 1024) {
    throw new Error("La miniatura generada supera el límite permitido.");
  }

  const assetId = crypto.randomUUID();
  const objectPath = ownerId + "/" + item.id + "/thumbnail/" + assetId + ".webp";
  const file = new File([posterBlob], "miniatura.webp", {
    type: "image/webp",
    lastModified: Date.now(),
  });

  const { error: insertError } = await supabase.from("creator_content_assets").insert({
    id: assetId,
    content_id: item.id,
    owner_id: ownerId,
    asset_type: "thumbnail",
    bucket_id: "creator-content",
    object_path: objectPath,
    original_filename: "miniatura.webp",
    mime_type: "image/webp",
    file_size_bytes: file.size,
  });
  if (insertError) throw insertError;

  const { error: reserveError } = await supabase.rpc("reserve_creator_content_upload", {
    p_asset_id: assetId,
  });
  if (reserveError) throw reserveError;

  const { data: signedData, error: signedError } = await supabase.storage
    .from("creator-content")
    .createSignedUploadUrl(objectPath);
  if (signedError || !signedData?.token) {
    throw signedError ?? new Error("No se pudo reservar la subida de la miniatura.");
  }

  const { error: uploadError } = await supabase.storage
    .from("creator-content")
    .uploadToSignedUrl(objectPath, signedData.token, file);
  if (uploadError) throw uploadError;

  const { error: completeError } = await supabase.rpc("complete_creator_content_upload", {
    p_asset_id: assetId,
  });
  if (completeError) throw completeError;

  // Only free, public videos get a CDN-readable copy. Premium images remain
  // private and are served later with a short-lived signed URL.
  if (item.access_type === "free") {
    const { error: publicCopyError } = await supabase.storage
      .from("creator-public-thumbnails")
      .upload(objectPath, file, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });
    if (publicCopyError) {
      console.warn("[CreatorChannelVideos] Private thumbnail saved; CDN copy will retry on next upload.", publicCopyError);
    }
  }
}

function CreatorChannelThumbnail({ item, canSeePremiumTitle = false, compact = false }: { item: ChannelItem; canSeePremiumTitle?: boolean; compact?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [primaryFailed, setPrimaryFailed] = useState(!item.thumbnail_url);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const [generatedPosterUrl, setGeneratedPosterUrl] = useState<string | null>(null);
  const [thumbnailVisible, setThumbnailVisible] = useState(false);
  const [thumbnailTimedOut, setThumbnailTimedOut] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const generatedPosterRef = useRef<string | null>(null);
  const imageLoadedRef = useRef(false);
  const thumbnailTimerRef = useRef<number | null>(null);
  const posterAbortRef = useRef<AbortController | null>(null);
  const imageUrl = primaryFailed ? item.thumbnail_fallback_url : item.thumbnail_url;
  const hasImage = Boolean(imageUrl) && !fallbackFailed;
  const displayedImageUrl = hasImage ? imageUrl : generatedPosterUrl;

  const resolveThumbnailLoad = useCallback(() => {
    // A late image is still useful: the deadline only ends the visible loader,
    // it must not cancel a thumbnail that is already downloading.
    imageLoadedRef.current = true;
    setImageLoaded(true);
    if (thumbnailTimerRef.current !== null) {
      window.clearTimeout(thumbnailTimerRef.current);
      thumbnailTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let observer: IntersectionObserver | null = null;
    let disposed = false;

    const startThumbnailDeadline = () => {
      if (disposed || imageLoadedRef.current || thumbnailTimerRef.current !== null) return;
      setThumbnailVisible(true);
      thumbnailTimerRef.current = window.setTimeout(() => {
        thumbnailTimerRef.current = null;
        // This is a visual deadline only. Never cancel extraction of the
        // actual video frame; it may finish just after the loader disappears.
        setThumbnailTimedOut(true);
      }, 2500);
    };

    const element = containerRef.current;
    if (element && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer?.disconnect();
          startThumbnailDeadline();
        }
      }, { rootMargin: "180px" });
      observer.observe(element);
    } else {
      startThumbnailDeadline();
    }

    return () => {
      disposed = true;
      observer?.disconnect();
      if (thumbnailTimerRef.current !== null) {
        window.clearTimeout(thumbnailTimerRef.current);
        thumbnailTimerRef.current = null;
      }
      posterAbortRef.current?.abort();
    };
  }, [item.id]);

  useEffect(() => {
    const needsGeneratedPoster = thumbnailVisible
      && (!item.thumbnail_url || primaryFailed)
      && (!item.thumbnail_fallback_url || fallbackFailed)
      && Boolean(item.preview_video_url);
    if (!needsGeneratedPoster || generatedPosterRef.current) return;

    let cancelled = false;
    let objectUrl: string | null = null;
    const abortController = new AbortController();
    posterAbortRef.current = abortController;

    const generate = async () => {
      if (cancelled || !item.preview_video_url) return;
      try {
        const posterBlob = await createVideoPoster(item.preview_video_url, abortController.signal);
        if (cancelled || abortController.signal.aborted) return;

        // The object URL is only for rendering; storage receives posterBlob
        // directly so unmounting this card cannot break an in-flight save.
        objectUrl = URL.createObjectURL(posterBlob);
        generatedPosterRef.current = objectUrl;
        setGeneratedPosterUrl(objectUrl);
        resolveThumbnailLoad();
        void cacheGeneratedThumbnail(item, posterBlob).catch((cacheError) => {
          console.warn("[CreatorChannelVideos] Could not persist the generated video thumbnail.", cacheError);
        });
      } catch (posterError) {
        if (!cancelled && !abortController.signal.aborted) {
          console.warn("[CreatorChannelVideos] Could not generate a legacy video poster.", posterError);
        }
      }
    };

    void generate();

    return () => {
      cancelled = true;
      abortController.abort();
      if (posterAbortRef.current === abortController) posterAbortRef.current = null;
      if (objectUrl && generatedPosterRef.current === objectUrl) {
        generatedPosterRef.current = null;
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [
    item.thumbnail_url,
    item.thumbnail_fallback_url,
    item.preview_video_url,
    primaryFailed,
    fallbackFailed,
    thumbnailVisible,
    resolveThumbnailLoad,
  ]);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={item.access_type === "premium"
        ? canSeePremiumTitle ? "Contenido Premium: " + item.title : "Vista previa de contenido Premium"
        : item.subject + ": " + item.title}
      className={
        "group/thumbnail relative aspect-video rounded-[18px] bg-[#111111] " +
        (compact
          ? item.access_type === "premium"
            ? "w-full overflow-hidden ps-creator-premium-card-frame"
            : "w-full overflow-hidden border border-[#292929]"
          : item.access_type === "premium"
            ? "overflow-visible ps-creator-premium-card-frame ps-creator-premium-uiverse-card"
            : "overflow-hidden")
      }
    >
      <div className="absolute inset-0 overflow-hidden rounded-[18px]">
        {displayedImageUrl ? (
          <Image
            src={displayedImageUrl}
            alt=""
            fill
            loading="lazy"
            sizes="(min-width: 1536px) 19vw, (min-width: 1024px) 24vw, (min-width: 640px) 31vw, 100vw"
            unoptimized
            className={item.access_type === "premium" ? "object-cover scale-[1.08] blur-[7px] brightness-[.72]" : "object-cover"}
            onLoad={resolveThumbnailLoad}
            onError={() => {
              // Allow the public fallback URL to load even after the loader deadline.
              if (!primaryFailed) setPrimaryFailed(true);
              else setFallbackFailed(true);
            }}
          />
        ) : null}
        {thumbnailVisible && !imageLoaded && !thumbnailTimedOut && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            <div className="scale-[0.46]">
              <ModularCubeLoader />
            </div>
          </div>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"
        />
        {!compact && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 p-2.5 pb-5 text-white sm:p-3 sm:pb-6">
            {item.access_type !== "premium" && (
              <p className="text-[9px] font-bold uppercase tracking-[.12em] text-white/80 sm:text-[10px]">
                {item.subject}
              </p>
            )}
            {(item.access_type !== "premium" || canSeePremiumTitle) && (
              <p className="mt-0.5 line-clamp-2 text-[12px] font-extrabold leading-snug text-white sm:text-[13px]">
                {item.title}
              </p>
            )}
          </div>
        )}
        {item.access_type === "premium" && compact && (
          <span className="absolute right-1.5 top-1.5 rounded-md border border-[#e7c96f]/40 bg-black/75 px-1.5 py-1 text-[8px] font-black tracking-[.12em] text-[#f0d98a]">
            PREMIUM
          </span>
        )}
        {item.access_type === "premium" && !compact && (
          /* From Uiverse.io by mrhyddenn - https://uiverse.io/mrhyddenn/massive-earwig-94
             MIT License, Copyright (c) mrhyddenn */
          <span className="ps-creator-premium-ribbon" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}

function CreatorChannelVideoRow({
  item,
  canSeePremiumTitle = false,
}: {
  item: ChannelItem;
  canSeePremiumTitle?: boolean;
}) {
  const isPremium = item.access_type === "premium";
  const displayTitle = isPremium && !canSeePremiumTitle ? "Contenido Premium" : item.title;
  const secondaryLabel = isPremium
    ? canSeePremiumTitle ? "Tu video Premium" : "Acceso Premium"
    : item.subject;

  return (
    <Link
      href={"/explorador/" + encodeURIComponent(item.id)}
      aria-label={isPremium && !canSeePremiumTitle
        ? "Ver acceso Premium de " + item.subject
        : "Reproducir video: " + item.title}
      className="group flex w-full min-w-0 items-center gap-3 py-3.5 text-left"
    >
      <div className="w-[43%] max-w-[164px] shrink-0 overflow-hidden rounded-xl">
        <CreatorChannelThumbnail item={item} canSeePremiumTitle={canSeePremiumTitle} compact />
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <p className={"text-[9px] font-bold uppercase tracking-[.12em] " + (isPremium ? "text-[#e7c96f]" : "text-[#9da69f]")}>
          {secondaryLabel}
        </p>
        <h3 className="mt-1 line-clamp-3 text-[13px] font-bold leading-[1.35] text-[#f0f2f0] group-hover:text-white">
          {displayTitle}
        </h3>
        {isPremium && !canSeePremiumTitle && (
          <p className="mt-1 text-[10px] text-[#a6a6a6]">Contenido exclusivo</p>
        )}
      </div>
    </Link>
  );
}


type CreatorChannelVideoQueryRow = {
  id: string;
  title?: string | null;
  description?: string | null;
  content_type: string;
  subject: string;
  created_at: string;
  published_at: string | null;
  access_type: string;
  premium_preview_path: string | null;
};

async function fetchCreatorChannelVideos(
  ownerId: string,
  accessType: CreatorContentAccess,
  page: number,
  includePremiumTitle = false,
): Promise<{
  items: ChannelItem[];
  total: number;
  pageCount: number;
  visibleCount: number;
}> {
  const offset = Math.max(0, page - 1) * ITEMS_PER_VIDEO_PAGE;
  let selectedRows: CreatorChannelVideoQueryRow[] = [];
  let total = 0;

  if (accessType === "premium" && !includePremiumTitle) {
    const { data, count, error } = await supabase
      .from("creator_contents")
      .select("id,subject,content_type,created_at,published_at,access_type,premium_preview_path", { count: "exact" })
      .eq("owner_id", ownerId)
      .eq("publication_status", "published")
      .eq("visibility", "public")
      .eq("content_type", "course")
      .eq("is_short", false)
      .eq("access_type", accessType)
      .order("published_at", { ascending: false })
      .range(offset, offset + ITEMS_PER_VIDEO_PAGE - 1);

    if (error) throw error;
    selectedRows = (data ?? []) as unknown as CreatorChannelVideoQueryRow[];
    total = count ?? offset + selectedRows.length;
  } else {
    const { data, count, error } = await supabase
      .from("creator_contents")
      .select("id,title,description,content_type,subject,created_at,published_at,access_type,premium_preview_path", { count: "exact" })
      .eq("owner_id", ownerId)
      .eq("publication_status", "published")
      .eq("visibility", "public")
      .eq("content_type", "course")
      .eq("is_short", false)
      .eq("access_type", accessType)
      .order("published_at", { ascending: false })
      .range(offset, offset + ITEMS_PER_VIDEO_PAGE - 1);

    if (error) throw error;
    selectedRows = (data ?? []) as unknown as CreatorChannelVideoQueryRow[];
    total = count ?? offset + selectedRows.length;
  }

  const currentRows = selectedRows;
  const pageCount = Math.max(1, Math.ceil(total / ITEMS_PER_VIDEO_PAGE));
  const visibleCount = currentRows.length;
  if (currentRows.length === 0) {
    return { items: [], total, pageCount, visibleCount };
  }

  const ids = currentRows.map((row) => row.id);

  if (accessType === "premium") {
    const items: ChannelItem[] = currentRows.map((row) => ({
      ...row,
      title: includePremiumTitle ? (row as { title?: string }).title ?? "" : "",
      description: includePremiumTitle ? (row as { description?: string | null }).description ?? null : null,
      content_type: "course",
      access_type: "premium",
      thumbnail_url: null,
      thumbnail_fallback_url: row.premium_preview_path
        ? supabase.storage.from("creator-public-thumbnails").getPublicUrl(row.premium_preview_path).data.publicUrl
        : null,
      preview_video_url: null,
      view_count: 0,
    }));
    return { items, total, pageCount, visibleCount };
  }

  const { data: assets, error: assetError } = await supabase
    .from("creator_content_assets")
    .select("id,content_id,object_path,created_at,asset_type")
    .eq("upload_status", "uploaded")
    .in("asset_type", ["thumbnail", "course_video"])
    .in("content_id", ids)
    .order("created_at", { ascending: true });

  if (assetError) {
    console.error("[CreatorChannelVideos] Could not load video and thumbnail assets.", assetError);
  }
  const thumbnailPathByContent = new Map<string, string>();
  const videoPathByContent = new Map<string, string>();
  for (const asset of assets ?? []) {
    if (asset.asset_type === "thumbnail") {
      thumbnailPathByContent.set(asset.content_id, asset.object_path);
    } else if (asset.asset_type === "course_video") {
      if (!videoPathByContent.has(asset.content_id)) {
        videoPathByContent.set(asset.content_id, asset.object_path);
      }
    }
  }

  // Always retain the video URL, even when a thumbnail record exists. If the
  // stored image/CDN copy is missing or corrupt, the card can extract a frame
  // from the source video instead of staying black.
  const thumbnailPaths = Array.from(new Set([
    ...thumbnailPathByContent.values(),
    ...videoPathByContent.values(),
  ]));
  const signedUrlByPath = new Map<string, string>();
  if (thumbnailPaths.length > 0) {
    const { data: signedImages, error: signingError } = await supabase.storage
      .from("creator-content")
      .createSignedUrls(thumbnailPaths, 60 * 60);

    if (signingError) {
      console.warn("[CreatorChannelVideos] Private media signing failed; public thumbnail fallback will be used.", signingError);
    }

    (signedImages ?? []).forEach((image, index) => {
      const objectPath = image.path || thumbnailPaths[index];
      if (image.signedUrl && objectPath) signedUrlByPath.set(objectPath, image.signedUrl);
    });
  }

  const items: ChannelItem[] = currentRows.map((row) => {
    const thumbnailPath = thumbnailPathByContent.get(row.id) ?? null;
    const videoPath = videoPathByContent.get(row.id) ?? null;
    const publicThumbnailUrl = accessType === "free" && thumbnailPath
      ? supabase.storage.from("creator-public-thumbnails").getPublicUrl(thumbnailPath).data.publicUrl
      : null;

    return {
      ...row,
      title: row.title ?? "",
      description: row.description ?? null,
      content_type: "course",
      access_type: accessType,
      thumbnail_url: thumbnailPath ? signedUrlByPath.get(thumbnailPath) ?? null : null,
      thumbnail_fallback_url: publicThumbnailUrl,
      preview_video_url: videoPath ? signedUrlByPath.get(videoPath) ?? null : null,
      view_count: 0,
    };
  });

  return { items, total, pageCount, visibleCount };
}

function ChannelPublishedMaterialCard({ item, isPremium = false }: { item: ChannelPublishedMaterial; isPremium?: boolean }) {
  const extension = item.original_filename.split(".").pop()?.trim().toUpperCase().slice(0, 5) || "ARCHIVO";
  const isPdf = item.mime_type === "application/pdf";
  const viewCount = Number.isFinite(item.view_count)
    ? Math.max(0, Math.trunc(item.view_count))
    : 0;

  return (
    <article className={"group relative flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-[#111111] text-left transition hover:bg-[#171717] " + (isPremium ? "ps-creator-premium-card-frame border-transparent" : "border-[#303030] hover:border-[#5a5a5a]")}>
      <Link
        href={"/explorador/" + item.id}
        prefetch={false}
        aria-label={"Abrir " + item.title}
        className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-[#252525] p-4"
      >
        {isPdf && (
          <span className="absolute left-3 top-3 z-10 rounded-md border border-white/10 bg-black/65 px-2 py-1 text-[9px] font-bold uppercase tracking-[.12em] text-white/85">
            PDF
          </span>
        )}
        {isPdf && item.previewUrl && isPremium && item.previewIsBlurred ? (
          <Image
            src={item.previewUrl}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 1280px) 19vw, (min-width: 1024px) 24vw, (min-width: 640px) 31vw, 100vw"
            className="scale-[1.08] object-cover blur-[3px] brightness-[.72]"
          />
        ) : isPdf && item.previewUrl ? (
          <CreatorPdfThumbnail
            cacheKey={"creator-published-material:" + item.id}
            url={item.previewUrl}
            title={item.original_filename}
            className={"absolute inset-0 " + (isPremium ? "scale-[1.08] blur-[7px] brightness-[.72]" : "")}
          />
        ) : (
          <div className={"flex h-full w-[68%] flex-col items-center justify-center rounded-sm border border-[#dcdcd8] bg-[#f0f0ed] text-[#d94f4f] shadow-[0_5px_22px_rgba(0,0,0,.35)] " + (isPremium ? "scale-[1.08] blur-[7px] brightness-[.72]" : "")}>
            <span className="rounded-md bg-[#e34d4d] px-3 py-1.5 text-xs font-black tracking-wide text-white">{extension}</span>
            <span className="mt-3 text-[10px] font-semibold text-[#616161]">Documento</span>
          </div>
        )}
        {isPremium && (
          <>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/20" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/10">
              <span className="ps-creator-premium-chroma ps-creator-premium-card-word relative z-10 px-3 text-center text-[clamp(23px,2.8vw,34px)] uppercase leading-none" aria-label="PREMIUM">
                PREMIUM
              </span>
            </div>
          </>
        )}
      </Link>

      <div className="flex min-h-[58px] w-full min-w-0 items-center gap-2.5 border-t border-[#292929] px-3 py-2.5">
        <span aria-hidden="true" className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-[#e34d4d] text-[8px] font-black text-white">
          {isPdf ? "PDF" : extension}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-bold text-[#eef2ee] group-hover:text-white" title={item.original_filename}>
            {item.original_filename}
          </span>
          <span className="mt-1 block truncate text-[10px] text-[#8d968f]">
            {item.subject} · {item.material_type}
          </span>
        </span>
        <span
          className="inline-flex min-w-[38px] shrink-0 items-center justify-center gap-1 text-[10px] font-semibold tabular-nums text-[#c5cbc5]"
          title={viewCount + " vistas verificadas"}
          aria-label={viewCount + " vistas"}
        >
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span className="inline-block min-w-[7px] text-center">{String(viewCount)}</span>
        </span>
      </div>
    </article>
  );
}

export default function CreatorChannelVideos({
  initialMode = "content",
  managementMode = false,
  initialOwnerId,
}: {
  initialMode?: ChannelMode;
  managementMode?: boolean;
  initialOwnerId?: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<ChannelItem[]>([]);
  const [premiumItems, setPremiumItems] = useState<ChannelItem[]>([]);
  const [documents, setDocuments] = useState<ChannelDocument[]>([]);
  const [freePublishedMaterials, setFreePublishedMaterials] = useState<ChannelPublishedMaterial[]>([]);
  const [premiumMaterials, setPremiumMaterials] = useState<ChannelPublishedMaterial[]>([]);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [premiumContentLoading, setPremiumContentLoading] = useState(true);
  const [documentLoading, setDocumentLoading] = useState(true);
  const [freePublishedMaterialLoading, setFreePublishedMaterialLoading] = useState(true);
  const [premiumMaterialLoading, setPremiumMaterialLoading] = useState(true);
  const [contentError, setContentError] = useState("");
  const [premiumContentError, setPremiumContentError] = useState("");
  const [documentError, setDocumentError] = useState("");
  const [freePublishedMaterialError, setFreePublishedMaterialError] = useState("");
  const [premiumMaterialError, setPremiumMaterialError] = useState("");
  const [mode, setMode] = useState<ChannelMode>(initialMode);
  const [documentPageLoading, setDocumentPageLoading] = useState(false);
  const [freePublishedMaterialPageLoading, setFreePublishedMaterialPageLoading] = useState(false);
  const [premiumMaterialPageLoading, setPremiumMaterialPageLoading] = useState(false);
  const [contentPageLoading, setContentPageLoading] = useState(false);
  const [premiumContentPageLoading, setPremiumContentPageLoading] = useState(false);
  const [materialPage, setMaterialPage] = useState(1);
  const [materialPageCount, setMaterialPageCount] = useState(1);
  const [documentTotal, setDocumentTotal] = useState(0);
  const [freePublishedMaterialPage, setFreePublishedMaterialPage] = useState(1);
  const [freePublishedMaterialPageCount, setFreePublishedMaterialPageCount] = useState(1);
  const [freePublishedMaterialTotal, setFreePublishedMaterialTotal] = useState(0);
  const [premiumMaterialPage, setPremiumMaterialPage] = useState(1);
  const [premiumMaterialPageCount, setPremiumMaterialPageCount] = useState(1);
  const [premiumMaterialTotal, setPremiumMaterialTotal] = useState(0);
  const [contentPage, setContentPage] = useState(1);
  const [contentPageCount, setContentPageCount] = useState(1);
  const [contentTotal, setContentTotal] = useState(0);
  const [contentLoadingCount, setContentLoadingCount] = useState<number | null>(null);
  const [premiumContentPage, setPremiumContentPage] = useState(1);
  const [premiumContentPageCount, setPremiumContentPageCount] = useState(1);
  const [premiumContentTotal, setPremiumContentTotal] = useState(0);
  const [premiumContentLoadingCount, setPremiumContentLoadingCount] = useState<number | null>(null);
  const [materialRefreshKey, setMaterialRefreshKey] = useState(0);
  const [channelContentRefreshKey, setChannelContentRefreshKey] = useState(0);
  const [activeDocument, setActiveDocument] = useState<ChannelDocument | null>(null);
  const closeActiveDocument = useCallback(() => setActiveDocument(null), []);
  useEffect(() => {
    const refreshMaterials = () => {
      setMaterialRefreshKey((value) => value + 1);
      setMaterialPage(1);
      setFreePublishedMaterialPage(1);
      setPremiumMaterialPage(1);
      setDocuments([]);
      setFreePublishedMaterials([]);
      setPremiumMaterials([]);
      setDocumentLoading(true);
      setFreePublishedMaterialLoading(true);
      setPremiumMaterialLoading(true);
    };
    const refreshChannelContent = () => {
      setChannelContentRefreshKey((value) => value + 1);
      setContentPage(1);
      setPremiumContentPage(1);
      setLoading(true);
      setPremiumContentLoading(true);
    };
    window.addEventListener("peakscore:creator-materials-refresh", refreshMaterials);
    window.addEventListener("peakscore:creator-content-refresh", refreshChannelContent);
    return () => {
      window.removeEventListener("peakscore:creator-materials-refresh", refreshMaterials);
      window.removeEventListener("peakscore:creator-content-refresh", refreshChannelContent);
    };
  }, []);

  const documentViewerScrollRef = useRef<HTMLDivElement>(null);
  const viewerCloseRequestRef = useRef<(() => void) | null>(null);
  const registerViewerCloseRequest = useCallback((handler: (() => void) | null) => {
    viewerCloseRequestRef.current = handler;
  }, []);
  const activeDocumentIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeDocumentIdRef.current = activeDocument?.id ?? null;
  }, [activeDocument?.id]);

  useEffect(() => {
    if (!activeDocument) return;
    const body = document.body;
    const root = document.documentElement;
    const previousBodyOverflow = body.style.overflow;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverscroll = body.style.overscrollBehavior;
    const previousRootOverscroll = root.style.overscrollBehavior;
    body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    root.style.overscrollBehavior = "none";
    return () => {
      body.style.overflow = previousBodyOverflow;
      root.style.overflow = previousRootOverflow;
      body.style.overscrollBehavior = previousBodyOverscroll;
      root.style.overscrollBehavior = previousRootOverscroll;
    };
  }, [activeDocument]);

  const recordDocumentView = useCallback(async (fileId: string) => {
    const { data, error } = await supabase.rpc("record_creator_drive_file_view", {
      p_file_id: fileId,
    });
    if (error) {
      console.warn("[CreatorChannelVideos] Could not record a rendered document view.", error);
      return;
    }
    const count = Number(data ?? 0);
    setDocuments((current) => current.map((file) => file.id === fileId ? { ...file, view_count: count } : file));
    setActiveDocument((current) => current?.id === fileId ? { ...current, view_count: count } : current);
  }, []);

  const recordActiveDocumentView = useCallback(() => {
    const fileId = activeDocumentIdRef.current;
    if (fileId) void recordDocumentView(fileId);
  }, [recordDocumentView]);

  const loadChannelItems = useCallback(async () => {
    if (contentPage === 1) setLoading(true);
    setContentError("");

    let userId = initialOwnerId ?? "";
    if (!userId) {
      const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
      const claimedUserId = claimsData?.claims?.sub;
      if (!claimsError && typeof claimedUserId === "string") userId = claimedUserId;
    }
    if (!userId) {
      const message = "No se pudo cargar la información del canal.";
      setContentError(message);
      setPremiumContentError(message);
      setDocumentError(message);
      setPremiumMaterialError(message);
      setItems([]);
      setPremiumItems([]);
      setDocuments([]);
      setPremiumMaterials([]);
      setContentTotal(0);
      setPremiumContentTotal(0);
      setDocumentTotal(0);
      setPremiumMaterialTotal(0);
      setOwnerId(null);
      setLoading(false);
      setPremiumContentLoading(false);
      setDocumentLoading(false);
      setFreePublishedMaterialLoading(false);
      setPremiumMaterialLoading(false);
      return;
    }

    setOwnerId(userId);

    try {
      const result = await fetchCreatorChannelVideos(userId, "free", contentPage);
      setItems((current) => contentPage > 1 ? [...current, ...result.items.filter((item) => !current.some((existing) => existing.id === item.id))] : result.items);
      setContentTotal(result.total);
      setContentPageCount(result.pageCount);
      setContentLoadingCount(result.visibleCount);
      if (contentPage > result.pageCount) setContentPage(result.pageCount);
    } catch (loadError) {
      console.error("[CreatorChannelVideos] Could not load free channel videos.", loadError);
      setContentError("No se pudo cargar el contenido publicado.");
      setItems([]);
      setContentTotal(0);
      setContentPageCount(1);
      setContentLoadingCount(0);
    } finally {
      setLoading(false);
      setContentPageLoading(false);
    }
  }, [contentPage, initialOwnerId, channelContentRefreshKey]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void loadChannelItems();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadChannelItems]);

  useEffect(() => {
    if (!ownerId) return;
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    void supabase.realtime.setAuth().then(() => {
      if (disposed) return;
      channel = supabase
        .channel("creator-channel-videos:" + ownerId, { config: { private: true } })
        .on("broadcast", { event: "channel_content_view_updated" }, (payload) => {
          const changedContentId = typeof payload?.content_id === "string" ? payload.content_id : "";
          if (!changedContentId) return;

          // Do not trust counters carried by WebSocket messages. Re-read the
          // authorized aggregate from Postgres for the exact published content.
          void supabase.rpc("get_creator_content_engagement", {
            p_content_id: changedContentId,
          }).then(({ data, error }) => {
            if (disposed || error) return;
            const row = Array.isArray(data) ? data[0] : data;
            const nextViewCount = Number(row?.view_count);
            if (!Number.isFinite(nextViewCount)) return;

            setItems((current) => current.map((item) => (
              item.id === changedContentId ? { ...item, view_count: nextViewCount } : item
            )));
            setPremiumItems((current) => current.map((item) => (
              item.id === changedContentId ? { ...item, view_count: nextViewCount } : item
            )));
            setFreePublishedMaterials((current) => current.map((item) => (
              item.id === changedContentId ? { ...item, view_count: nextViewCount } : item
            )));
            setPremiumMaterials((current) => current.map((item) => (
              item.id === changedContentId ? { ...item, view_count: nextViewCount } : item
            )));
          }, (error: unknown) => {
            console.warn("[CreatorChannelVideos] Could not refresh live view count.", error);
          });
        })
        .subscribe();
    }).catch((realtimeError) => {
      console.warn("[CreatorChannelVideos] Could not authorize realtime channel.", realtimeError);
    });

    return () => {
      disposed = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [ownerId]);

  useEffect(() => {
    if (!ownerId) return;

    let cancelled = false;
    void fetchCreatorChannelVideos(ownerId, "premium", premiumContentPage, managementMode)
      .then((result) => {
        if (cancelled) return;
        setPremiumItems((current) => premiumContentPage > 1 ? [...current, ...result.items.filter((item) => !current.some((existing) => existing.id === item.id))] : result.items);
        setPremiumContentTotal(result.total);
        setPremiumContentPageCount(result.pageCount);
        setPremiumContentLoadingCount(result.visibleCount);
        if (premiumContentPage > result.pageCount) setPremiumContentPage(result.pageCount);
      })
      .catch((loadError) => {
        if (cancelled) return;
        console.error("[CreatorChannelVideos] Could not load premium channel videos.", loadError);
        setPremiumContentError("No se pudo cargar el contenido Premium.");
        setPremiumItems([]);
        setPremiumContentTotal(0);
        setPremiumContentPageCount(1);
        setPremiumContentLoadingCount(0);
      })
      .finally(() => {
        if (!cancelled) {
          setPremiumContentLoading(false);
          setPremiumContentPageLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [ownerId, premiumContentPage, managementMode, channelContentRefreshKey]);

  useEffect(() => {
    if (!ownerId) return;

    let cancelled = false;
    const loadDocumentPage = async () => {
      setDocumentError("");

      try {
        const from = materialPage <= 1 ? 0 : (materialPage - 1) * ITEMS_PER_CAROUSEL_PAGE;
        const { data, error: documentsQueryError } = await supabase.rpc(
          "get_creator_channel_drive_materials",
          {
            p_creator_id: ownerId,
            p_limit: ITEMS_PER_CAROUSEL_PAGE,
            p_offset: from,
          },
        );

        if (cancelled) return;
        if (documentsQueryError) throw documentsQueryError;

        // This RPC exposes only channel-safe document metadata. The original PDF
        // remains private and is still protected by the Drive API + RLS.
        const documentRows = (data ?? []) as Array<{
          id: string;
          folder_id: string | null;
          original_filename: string;
          mime_type: string;
          created_at: string;
          effective_access_policy: DriveFolderAccessPolicy;
          total_count: number | string | null;
        }>;
        const totalDocuments = Number(documentRows[0]?.total_count ?? 0);
        const nextPageCount = totalDocuments > CAROUSEL_ARROW_THRESHOLD
          ? Math.ceil(totalDocuments / ITEMS_PER_CAROUSEL_PAGE)
          : 1;
        const documentIds = documentRows.map((file) => file.id);

        const { data: viewRows, error: viewCountError } = documentIds.length
          ? await supabase.rpc("get_creator_drive_file_view_counts", { p_file_ids: documentIds })
          : { data: [], error: null };
        if (cancelled) return;
        if (viewCountError) {
          console.warn("[CreatorChannelVideos] Could not load channel Drive view counts.", viewCountError);
        }
        const typedViewRows = (viewRows ?? []) as Array<{
          file_id: string;
          view_count: number | string | null;
        }>;
        const viewCountById = new Map<string, number>(
          typedViewRows.map((row) => [row.file_id, Number(row.view_count ?? 0)]),
        );
        const nextDocuments: ChannelDocument[] = documentRows.map((file) => ({
          id: file.id,
          folder_id: file.folder_id,
          original_filename: file.original_filename,
          mime_type: file.mime_type,
          created_at: file.created_at,
          access_policy: file.effective_access_policy,
          effective_access_policy: file.effective_access_policy,
          view_count: viewCountById.get(file.id) ?? 0,
        }));
        setDocuments((current) => materialPage > 1
          ? [...current, ...nextDocuments.filter((item) => !current.some((existing) => existing.id === item.id))]
          : nextDocuments);
        setDocumentTotal(totalDocuments);
        setMaterialPageCount(nextPageCount);
        if (materialPage > nextPageCount) setMaterialPage(nextPageCount);
      } catch (documentsLoadError) {
        if (!cancelled) {
          console.warn("[CreatorChannelVideos] Could not load the current Drive page.", documentsLoadError);
          setDocumentError("No se pudieron cargar los documentos.");
          setDocuments([]);
          setDocumentTotal(0);
          setMaterialPageCount(1);
        }
      } finally {
        if (!cancelled) {
          setDocumentLoading(false);
          setDocumentPageLoading(false);
        }
      }
    };

    void loadDocumentPage();
    return () => {
      cancelled = true;
    };
  }, [ownerId, materialPage, materialRefreshKey]);

  useEffect(() => {
    if (!ownerId) return;

    let cancelled = false;
    const loadFreePublishedMaterialPage = async () => {
      setFreePublishedMaterialError("");
      let failureStage = "consulta de creator_contents";
      try {
        const from = (freePublishedMaterialPage - 1) * ITEMS_PER_CAROUSEL_PAGE;
        const to = from + ITEMS_PER_CAROUSEL_PAGE - 1;
        const { data: rows, count, error } = await supabase
          .from("creator_contents")
          .select("id,title,subject,material_type,premium_preview_path", { count: "exact" })
          .eq("owner_id", ownerId)
          .eq("content_type", "material")
          .eq("access_type", "free")
          .eq("publication_status", "published")
          .eq("visibility", "public")
          .order("published_at", { ascending: false })
          .range(from, to);

        if (error) throw error;
        if (cancelled) return;

        const total = count ?? 0;
        setFreePublishedMaterialTotal(total);
        setFreePublishedMaterialPageCount(Math.max(1, Math.ceil(total / ITEMS_PER_CAROUSEL_PAGE)));
        const contentIds = (rows ?? []).map((row) => row.id);
        if (contentIds.length === 0) {
          setFreePublishedMaterials((current) => freePublishedMaterialPage > 1 ? current : []);
          return;
        }

        failureStage = "consulta de creator_content_assets";
        const { data: assets, error: assetsError } = await supabase
          .from("creator_content_assets")
          .select("content_id,object_path,original_filename,mime_type,created_at")
          .eq("owner_id", ownerId)
          .eq("asset_type", "material_file")
          .eq("upload_status", "uploaded")
          .in("content_id", contentIds)
          .order("created_at", { ascending: false });
        if (assetsError) throw assetsError;
        if (cancelled) return;

        const [signedPdfUrlByPath, viewCountByContentId] = await Promise.all([
          createCreatorPdfPreviewUrls(assets ?? [], true),
          loadCreatorMaterialViewCounts(contentIds),
        ]);
        if (cancelled) return;

        const assetByContentId = new Map<string, {
          object_path: string;
          original_filename: string;
          mime_type: string;
        }>();
        for (const asset of assets ?? []) {
          if (!assetByContentId.has(asset.content_id)) {
            assetByContentId.set(asset.content_id, {
              object_path: asset.object_path,
              original_filename: asset.original_filename,
              mime_type: asset.mime_type,
            });
          }
        }
        failureStage = "procesamiento de materiales publicados";
        const publishedMaterials: ChannelPublishedMaterial[] = (rows ?? []).flatMap((row) => {
          const asset = assetByContentId.get(row.id);
          if (!asset) return [];
          return [{
            id: row.id,
            title: row.title,
            subject: row.subject,
            material_type: row.material_type || "Documento",
            original_filename: asset.original_filename,
            mime_type: asset.mime_type,
            previewUrl: asset.mime_type === "application/pdf" ? signedPdfUrlByPath.get(asset.object_path) ?? null : null,
            previewIsBlurred: false,
            view_count: viewCountByContentId.get(row.id) ?? 0,
          }];
        });
        setFreePublishedMaterials((current) => freePublishedMaterialPage > 1
          ? [...current, ...publishedMaterials.filter((item) => !current.some((existing) => existing.id === item.id))]
          : publishedMaterials);
      } catch (loadError) {
        if (!cancelled) {
          console.warn("[CreatorChannelVideos] Could not load free published materials.", {
            stage: failureStage,
            error: describeLoadError(loadError),
          });
          setFreePublishedMaterialError("No se pudo cargar el material gratuito.");
          setFreePublishedMaterials([]);
          setFreePublishedMaterialTotal(0);
          setFreePublishedMaterialPageCount(1);
        }
      } finally {
        if (!cancelled) {
          setFreePublishedMaterialLoading(false);
          setFreePublishedMaterialPageLoading(false);
        }
      }
    };

        void loadFreePublishedMaterialPage();
    return () => {
      cancelled = true;
    };
  }, [ownerId, freePublishedMaterialPage, materialRefreshKey]);

  useEffect(() => {
    if (!ownerId) return;

    let cancelled = false;
    const loadPremiumMaterialPage = async () => {
      try {
        const from = (premiumMaterialPage - 1) * ITEMS_PER_CAROUSEL_PAGE;
        const to = from + ITEMS_PER_CAROUSEL_PAGE - 1;
        const { data: rows, count, error } = await supabase
          .from("creator_contents")
          .select("id,title,subject,material_type,premium_preview_path", { count: "exact" })
          .eq("owner_id", ownerId)
          .eq("content_type", "material")
          .eq("access_type", "premium")
          .eq("publication_status", "published")
          .eq("visibility", "public")
          .order("published_at", { ascending: false })
          .range(from, to);

        if (error) throw error;
        if (cancelled) return;

        const total = count ?? 0;
        const nextPageCount = total > CAROUSEL_ARROW_THRESHOLD
          ? Math.ceil(total / ITEMS_PER_CAROUSEL_PAGE)
          : 1;
        setPremiumMaterialTotal(total);
        setPremiumMaterialPageCount(nextPageCount);
        if (premiumMaterialPage > nextPageCount) setPremiumMaterialPage(nextPageCount);

        const contentIds = (rows ?? []).map((row) => row.id);
        if (contentIds.length === 0) {
          setPremiumMaterials([]);
          return;
        }

        const { data: assets, error: assetsError } = await supabase
          .from("creator_content_assets")
          .select("content_id,object_path,original_filename,mime_type,created_at")
          .eq("owner_id", ownerId)
          .eq("asset_type", "material_file")
          .eq("upload_status", "uploaded")
          .in("content_id", contentIds)
          .order("created_at", { ascending: false });

        if (assetsError) throw assetsError;
        if (cancelled) return;

        const [signedPdfUrlByPath, viewCountByContentId] = await Promise.all([
          createCreatorPdfPreviewUrls(assets ?? [], managementMode),
          loadCreatorMaterialViewCounts(contentIds),
        ]);
        if (cancelled) return;

        const assetByContentId = new Map<string, {
          object_path: string;
          original_filename: string;
          mime_type: string;
        }>();
        for (const asset of assets ?? []) {
          if (!assetByContentId.has(asset.content_id)) {
            assetByContentId.set(asset.content_id, {
              object_path: asset.object_path,
              original_filename: asset.original_filename,
              mime_type: asset.mime_type,
            });
          }
        }

        const publishedMaterials: ChannelPublishedMaterial[] = (rows ?? []).flatMap((row) => {
          const asset = assetByContentId.get(row.id);
          if (!asset) return [];
          return [{
            id: row.id,
            title: row.title,
            subject: row.subject,
            material_type: row.material_type || "Material ICFES",
            original_filename: asset.original_filename,
            mime_type: asset.mime_type,
            previewUrl: asset.mime_type === "application/pdf"
              ? (managementMode
                ? signedPdfUrlByPath.get(asset.object_path) ?? null
                : row.premium_preview_path
                  ? supabase.storage.from("creator-public-thumbnails").getPublicUrl(row.premium_preview_path).data.publicUrl
                  : null)
              : null,
            previewIsBlurred: Boolean(!managementMode && row.premium_preview_path),
            view_count: viewCountByContentId.get(row.id) ?? 0,
          }];
        });
        setPremiumMaterials((current) => premiumMaterialPage > 1 ? [...current, ...publishedMaterials.filter((item) => !current.some((existing) => existing.id === item.id))] : publishedMaterials);
      } catch (loadError) {
        if (!cancelled) {
          console.error("[CreatorChannelVideos] Could not load premium materials.", loadError);
          setPremiumMaterialError("No se pudo cargar el material Premium.");
          setPremiumMaterials([]);
          setPremiumMaterialTotal(0);
          setPremiumMaterialPageCount(1);
        }
      } finally {
        if (!cancelled) {
          setPremiumMaterialLoading(false);
          setPremiumMaterialPageLoading(false);
        }
      }
    };

    void loadPremiumMaterialPage();
    return () => {
      cancelled = true;
    };
  }, [ownerId, premiumMaterialPage, materialRefreshKey, managementMode]);

  const freeDriveDocuments = useMemo(
    () => documents.filter((file) => file.effective_access_policy === "all_students"),
    [documents],
  );
  const premiumDriveDocuments = useMemo(
    () => documents.filter((file) => file.effective_access_policy === "paid_students"),
    [documents],
  );

  const visibleItems = useMemo(() => items.slice().sort((a, b) =>
    new Date(b.published_at ?? b.created_at).getTime()
      - new Date(a.published_at ?? a.created_at).getTime(),
  ), [items]);

  const visiblePremiumItems = useMemo(() => premiumItems.slice().sort((a, b) =>
    new Date(b.published_at ?? b.created_at).getTime()
      - new Date(a.published_at ?? a.created_at).getTime(),
  ), [premiumItems]);

  return (
    <section className="mt-2 pb-9" aria-label="Contenido, Chispas y Material del canal">
      <style>{`
        @keyframes ps-creator-premium-chroma-shift {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        .ps-creator-premium-chroma {
          background-image: linear-gradient(100deg, #e7c96f 0%, #f2f2f2 17%, #e878c4 34%, #7d8cff 51%, #56d8dd 68%, #b8e875 84%, #e7c96f 100%);
          background-size: 300% 100%;
          background-clip: text;
          -webkit-background-clip: text;
          color: transparent;
          -webkit-text-fill-color: transparent;
          animation: ps-creator-premium-chroma-shift 6s linear infinite;
        }
        .ps-creator-premium-card-word {
          display: inline-block;
          font-family: var(--font-name-jellybean), system-ui, sans-serif;
          font-weight: 400;
          letter-spacing: .015em;
          -webkit-text-stroke: .45px rgba(255,255,255,.28);
          filter: drop-shadow(0 3px 0 rgba(18,10,24,.72)) drop-shadow(0 7px 12px rgba(0,0,0,.62));
        }
        /* From Uiverse.io by mrhyddenn - https://uiverse.io/mrhyddenn/massive-earwig-94
           MIT License, Copyright (c) mrhyddenn */
        .ps-creator-premium-uiverse-card {
          border-radius: 20px;
          background: linear-gradient(170deg, rgba(58, 56, 56, .623) 0%, rgb(31, 31, 31) 100%);
          box-shadow: 0 25px 50px rgba(0, 0, 0, .55);
          cursor: pointer;
          transition: all .3s;
        }
        .ps-creator-premium-uiverse-card:hover {
          transform: scale(.9);
        }
        .ps-creator-premium-ribbon {
          position: absolute;
          overflow: hidden;
          width: 150px;
          height: 150px;
          top: -10px;
          left: -10px;
          z-index: 40;
          display: flex;
          align-items: center;
          justify-content: center;
          perspective: 900px;
          transform-style: preserve-3d;
          filter:
            drop-shadow(0 2px 1px rgba(0, 0, 0, .48))
            drop-shadow(0 7px 5px rgba(0, 0, 0, .32))
            drop-shadow(0 14px 10px rgba(0, 0, 0, .2));
          pointer-events: none;
        }
        .ps-creator-premium-ribbon::before {
          content: "Premium";
          position: absolute;
          width: 150%;
          height: 40px;
          background-image:
            linear-gradient(180deg, rgba(255, 255, 255, .32) 0%, rgba(255, 255, 255, .08) 38%, rgba(145, 43, 17, .2) 100%),
            linear-gradient(45deg, #ff6547 0%, #ffb144 51%, #ff7053 100%);
          transform: rotate(-45deg) translateY(-20px) translateZ(10px) rotateX(-6deg);
          transform-origin: center center;
          transform-style: preserve-3d;
          backface-visibility: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #fff;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: .1em;
          text-transform: uppercase;
          border-top: 1px solid rgba(255, 255, 255, .58);
          border-bottom: 3px solid rgba(151, 47, 22, .48);
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, .28),
            inset 0 -3px 0 rgba(128, 37, 18, .22),
            0 3px 0 rgba(151, 47, 22, .72),
            0 8px 12px rgba(0, 0, 0, .34);
        }
        .ps-creator-premium-ribbon::after {
          content: "";
          position: absolute;
          width: 10px;
          bottom: 0;
          left: 0;
          height: 10px;
          z-index: -1;
          box-shadow: 140px -140px #cc3f47;
          background-image: linear-gradient(45deg, #ff512f 0%, #f09819 51%, #ff512f 100%);
        }
        @keyframes ps-creator-premium-border-chroma {
          0% { background-position: 0% 50%; filter: hue-rotate(0deg); }
          100% { background-position: 300% 50%; filter: hue-rotate(360deg); }
        }
        .ps-creator-premium-card-frame::after {
          content: "";
          position: absolute;
          z-index: 30;
          inset: 0;
          padding: 3px;
          border-radius: inherit;
          pointer-events: none;
          background: linear-gradient(100deg, #e7c96f 0%, #f2f2f2 17%, #e878c4 34%, #7d8cff 51%, #56d8dd 68%, #b8e875 84%, #e7c96f 100%);
          background-size: 300% 100%;
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          mask-composite: exclude;
          animation: ps-creator-premium-border-chroma 6s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-creator-premium-chroma,
          .ps-creator-premium-card-word,
          .ps-creator-premium-card-frame::after { animation: none !important; }
        }

        /* Hide only the category strip scrollbar; keep touch scrolling enabled. */
        .creator-channel-category-tabs {
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
        .creator-channel-category-tabs::-webkit-scrollbar {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
        }

      `}</style>
      <div className="border-b border-[#303030]">
        <div className="flex min-h-12 items-center justify-between gap-4">
          <div className="creator-channel-category-tabs flex max-w-full items-center gap-7 overflow-x-auto">
            <button
              type="button"
              onClick={() => setMode("content")}
              aria-pressed={mode === "content"}
              className={"relative -mb-px min-h-12 shrink-0 border-b-2 px-1 text-sm font-bold transition " + (mode === "content" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}
            >
              Contenido
            </button>
            <button
              type="button"
              onClick={() => setMode("chispas")}
              aria-pressed={mode === "chispas"}
              className={"relative -mb-px min-h-12 shrink-0 border-b-2 px-1 text-sm font-bold transition " + (mode === "chispas" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}
            >
              Chispas
            </button>
            <button
              type="button"
              onClick={() => setMode("material")}
              aria-pressed={mode === "material"}
              className={"relative -mb-px min-h-12 shrink-0 border-b-2 px-1 text-sm font-bold transition " + (mode === "material" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}
            >
              Material
            </button>
          </div>
        </div>
      </div>

      <div className="min-h-[280px] space-y-8 pt-6">
        {mode === "material" ? (
          documentLoading || freePublishedMaterialLoading || premiumMaterialLoading ? (
            <div className="flex min-h-[280px] items-center justify-center" role="status" aria-label="Cargando documentos">
              <ModularCubeLoader />
            </div>
          ) : (
            <div className="space-y-8">
              {documentError && (
                <p role="alert" className="rounded-xl border border-[#70403c] bg-[#291b1a] px-4 py-3 text-sm text-[#e7b6b1]">
                  {documentError}
                </p>
              )}
              {freePublishedMaterialError && documents.length === 0 && freePublishedMaterials.length === 0 && (
                <p role="alert" className="rounded-xl border border-[#70403c] bg-[#291b1a] px-4 py-3 text-sm text-[#e7b6b1]">
                  {freePublishedMaterialError}
                </p>
              )}
              {premiumMaterialError && (
                <p role="alert" className="rounded-xl border border-[#70403c] bg-[#291b1a] px-4 py-3 text-sm text-[#e7b6b1]">
                  {premiumMaterialError}
                </p>
              )}

              {(freeDriveDocuments.length > 0 || freePublishedMaterials.length > 0) && (
                <section aria-label="Material gratuito">
                  <h2 className="mb-4 text-base font-extrabold text-[#eef2ee]">Gratuitos</h2>
                  <ChannelCarousel
                    label="Material gratuito"
                    hasMore={materialPageCount > materialPage || freePublishedMaterialPageCount > freePublishedMaterialPage}
                    loadingMore={documentPageLoading || freePublishedMaterialPageLoading}
                    onLoadMore={() => {
                      if (materialPageCount > materialPage) {
                        setDocumentPageLoading(true);
                        setMaterialPage((page) => page + 1);
                      }
                      if (freePublishedMaterialPageCount > freePublishedMaterialPage) {
                        setFreePublishedMaterialPageLoading(true);
                        setFreePublishedMaterialPage((page) => page + 1);
                      }
                    }}
                  >
                    {freeDriveDocuments.map((file) => (
                      <div key={file.id} className="w-[calc((100%_-_12px)_/_2)] shrink-0 snap-start sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]">
                        <PdfDocumentCover file={file} onOpen={() => setActiveDocument(file)} />
                      </div>
                    ))}
                    {freePublishedMaterials.map((item) => (
                      <div key={item.id} className="w-[calc((100%_-_12px)_/_2)] shrink-0 snap-start sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]">
                        <ChannelPublishedMaterialCard item={item} />
                      </div>
                    ))}
                  </ChannelCarousel>
                </section>
              )}

              {(premiumDriveDocuments.length > 0 || premiumMaterials.length > 0) && (
                <section aria-label="Material Premium">
                  <h2 className="ps-creator-premium-chroma mb-4 w-fit text-xl font-black italic tracking-[.035em]">Premium</h2>
                  <ChannelCarousel
                    label="Material Premium"
                    hasMore={materialPageCount > materialPage || premiumMaterialPageCount > premiumMaterialPage}
                    loadingMore={documentPageLoading || premiumMaterialPageLoading}
                    onLoadMore={() => {
                      if (materialPageCount > materialPage) {
                        setDocumentPageLoading(true);
                        setMaterialPage((page) => page + 1);
                      }
                      if (premiumMaterialPageCount > premiumMaterialPage) {
                        setPremiumMaterialError("");
                        setPremiumMaterialPageLoading(true);
                        setPremiumMaterialPage((page) => page + 1);
                      }
                    }}
                  >
                    {premiumDriveDocuments.map((file) => (
                      <div key={file.id} className="w-[calc((100%_-_12px)_/_2)] shrink-0 snap-start sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]">
                        <PdfDocumentCover file={file} onOpen={() => router.push("/explorador/material/" + encodeURIComponent(file.id))} isPremium />
                      </div>
                    ))}
                    {premiumMaterials.map((item) => (
                      <div key={item.id} className="w-[calc((100%_-_12px)_/_2)] shrink-0 snap-start sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]">
                        <ChannelPublishedMaterialCard item={item} isPremium />
                      </div>
                    ))}
                  </ChannelCarousel>
                </section>
              )}

              {!documentError && !freePublishedMaterialError && !premiumMaterialError && documentTotal === 0 && freePublishedMaterialTotal === 0 && premiumMaterialTotal === 0 && (
                <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
                  <h2 className="text-base font-bold text-[#e5e9e5]">Todavía no hay documentos</h2>

                </div>
              )}
            </div>
          )
        ) : mode === "chispas" ? (
          <ChispasChannelRail key={ownerId ?? "no-owner"} creatorId={ownerId} gridMode />
        ) : (
          <div className="space-y-8">
            {loading ? (
              contentLoadingCount !== null && contentLoadingCount > 0 ? (
                <div aria-label="Cargando vídeos gratuitos">
                  <div className="space-y-3 sm:hidden">
                    {Array.from({ length: 4 }, (_, index) => (
                      <div key={index} className="flex items-center gap-3 border-b border-[#292929] py-3.5">
                        <div className="aspect-video w-[43%] max-w-[164px] shrink-0 animate-pulse rounded-xl bg-[#171717]" />
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="h-2 w-16 animate-pulse rounded bg-[#292929]" />
                          <div className="h-3 w-full animate-pulse rounded bg-[#222222]" />
                          <div className="h-3 w-3/4 animate-pulse rounded bg-[#222222]" />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="relative hidden grid-cols-2 gap-3 sm:grid sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" aria-hidden="true">
                    {Array.from({ length: 6 }, (_, index) => (
                      <div key={index} className="relative aspect-video overflow-hidden rounded-[18px] border border-[#292929] bg-[#111111]">
                        <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                          <div className="scale-[0.46]"><ModularCubeLoader /></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null
            ) : (
              <>
                {contentError && (
                  <p role="alert" className="rounded-xl border border-[#70403c] bg-[#291b1a] px-4 py-3 text-sm text-[#e7b6b1]">
                    {contentError}
                  </p>
                )}
                {visibleItems.length > 0 && (
                  <section aria-label="Vídeos gratuitos">
                    <h2 className="mb-2 text-base font-extrabold text-[#eef2ee]">Gratuitos</h2>
                    <div className="divide-y divide-[#292929] sm:hidden">
                      {visibleItems.map((item) => (
                        <CreatorChannelVideoRow key={item.id} item={item} />
                      ))}
                    </div>
                    <div className="hidden sm:block">
                      <ChannelCarousel
                        label="Vídeos gratuitos"
                        hasMore={contentPageCount > contentPage}
                        loadingMore={contentPageLoading}
                        onLoadMore={() => {
                          setContentPageLoading(true);
                          setContentPage((page) => page + 1);
                        }}
                      >
                        {visibleItems.map((item) => (
                          <Link key={item.id} href={"/explorador/" + item.id} className="group block w-[calc((100%_-_12px)_/_2)] shrink-0 snap-start sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]">
                            <CreatorChannelThumbnail item={item} />
                          </Link>
                        ))}
                        {contentPageLoading && Array.from({
                          length: Math.min(ITEMS_PER_VIDEO_PAGE, Math.max(0, contentTotal - (contentPage - 1) * ITEMS_PER_VIDEO_PAGE)),
                        }, (_, index) => (
                          <div key={"loading-free-" + index} className="w-[calc((100%_-_12px)_/_2)] shrink-0 snap-start sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]">
                            <div className="relative aspect-video overflow-hidden rounded-[18px] border border-[#292929] bg-[#111111]">
                              <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                                <div className="scale-[0.46]"><ModularCubeLoader /></div>
                              </div>
                              <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/50 to-transparent" />
                            </div>
                          </div>
                        ))}
                      </ChannelCarousel>
                    </div>
                    {contentPageCount > contentPage && (
                      <div className="mt-3 sm:hidden">
                        <button
                          type="button"
                          onClick={() => {
                            setContentPageLoading(true);
                            setContentPage((page) => page + 1);
                          }}
                          disabled={contentPageLoading}
                          className="flex h-10 w-full items-center justify-center rounded-full border border-[#3a3a3a] bg-[#151515] text-xs font-bold text-white transition hover:bg-[#202020] disabled:cursor-wait disabled:opacity-60"
                        >
                          {contentPageLoading ? "Cargando..." : "Ver más"}
                        </button>
                      </div>
                    )}
                  </section>
                )}
              </>
            )}

            {premiumContentLoading ? (
              premiumContentLoadingCount !== null && premiumContentLoadingCount > 0 ? (
                <div aria-label="Cargando vídeos Premium">
                  <div className="space-y-3 sm:hidden">
                    {Array.from({ length: 4 }, (_, index) => (
                      <div key={index} className="flex items-center gap-3 border-b border-[#292929] py-3.5">
                        <div className="aspect-video w-[43%] max-w-[164px] shrink-0 animate-pulse rounded-xl border border-[#66572f] bg-[#17150f]" />
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="h-2 w-16 animate-pulse rounded bg-[#3a3320]" />
                          <div className="h-3 w-full animate-pulse rounded bg-[#29251a]" />
                          <div className="h-3 w-3/4 animate-pulse rounded bg-[#29251a]" />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="relative hidden grid-cols-2 gap-3 sm:grid sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" aria-hidden="true">
                    {Array.from({ length: 6 }, (_, index) => (
                      <div key={index} className="relative aspect-video overflow-hidden rounded-[18px] border border-[#292929] bg-[#111111]">
                        <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                          <div className="scale-[0.46]"><ModularCubeLoader /></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null
            ) : (
              <>
                {premiumContentError && (
                  <p role="alert" className="rounded-xl border border-[#70403c] bg-[#291b1a] px-4 py-3 text-sm text-[#e7b6b1]">
                    {premiumContentError}
                  </p>
                )}
                {visiblePremiumItems.length > 0 && (
                  <section aria-label="Vídeos Premium">
                    <h2 className="ps-creator-premium-chroma mb-2 w-fit text-xl font-black italic tracking-[.035em]">Premium</h2>
                    <div className="divide-y divide-[#292929] sm:hidden">
                      {visiblePremiumItems.map((item) => (
                        <CreatorChannelVideoRow
                          key={item.id}
                          item={item}
                          canSeePremiumTitle={managementMode}
                        />
                      ))}
                    </div>
                    <div className="hidden sm:block">
                      <ChannelCarousel
                        label="Vídeos Premium"
                        hasMore={premiumContentPageCount > premiumContentPage}
                        loadingMore={premiumContentPageLoading}
                        onLoadMore={() => {
                          setPremiumContentError("");
                          setPremiumContentPageLoading(true);
                          setPremiumContentPage((page) => page + 1);
                        }}
                      >
                        {visiblePremiumItems.map((item) => (
                          <div key={item.id} className="block w-[calc((100%_-_12px)_/_2)] shrink-0 snap-start sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]">
                            <Link
                              href={"/explorador/" + encodeURIComponent(item.id)}
                              aria-label={managementMode ? "Reproducir tu video Premium: " + item.title : "Ver acceso Premium de " + item.subject}
                              className="block rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-[#e7c96f] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080808]"
                            >
                              <CreatorChannelThumbnail item={item} canSeePremiumTitle={managementMode} />
                            </Link>
                          </div>
                        ))}
                        {premiumContentPageLoading && Array.from({
                          length: Math.min(ITEMS_PER_VIDEO_PAGE, Math.max(0, premiumContentTotal - (premiumContentPage - 1) * ITEMS_PER_VIDEO_PAGE)),
                        }, (_, index) => (
                          <div key={"loading-premium-" + index} className="w-[calc((100%_-_12px)_/_2)] shrink-0 snap-start sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]">
                            <div className="relative aspect-video overflow-hidden rounded-[18px] border border-[#292929] bg-[#111111]">
                              <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                                <div className="scale-[0.46]"><ModularCubeLoader /></div>
                              </div>
                              <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/50 to-transparent" />
                            </div>
                          </div>
                        ))}
                      </ChannelCarousel>
                    </div>
                    {premiumContentPageCount > premiumContentPage && (
                      <div className="mt-3 sm:hidden">
                        <button
                          type="button"
                          onClick={() => {
                            setPremiumContentError("");
                            setPremiumContentPageLoading(true);
                            setPremiumContentPage((page) => page + 1);
                          }}
                          disabled={premiumContentPageLoading}
                          className="flex h-10 w-full items-center justify-center rounded-full border border-[#7c6832] bg-[#19160d] text-xs font-bold text-[#f0d98a] transition hover:bg-[#24200f] disabled:cursor-wait disabled:opacity-60"
                        >
                          {premiumContentPageLoading ? "Cargando..." : "Ver más"}
                        </button>
                      </div>
                    )}
                  </section>
                )}
              </>
            )}

            {!loading && !premiumContentLoading
              && !contentError && !premiumContentError
              && contentTotal === 0 && premiumContentTotal === 0 && (
                <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
                  <h2 className="text-base font-bold text-[#e5e9e5]">Todavía no hay vídeos publicados</h2>
                </div>
              )}
          </div>
        )}
      </div>

      {activeDocument && (
        <div className="fixed inset-0 z-[10060] flex flex-col overflow-hidden overscroll-none bg-[#0b0b0b] text-white">
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#303030] bg-[#171717] px-4">
            <div className="flex min-w-0 items-center gap-3">
              <span aria-hidden="true" className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-[#e34d4d] text-[8px] font-black text-white">PDF</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{activeDocument.original_filename}</p>
                <p className="text-[10px] text-[#879189]">Vista previa del documento</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const requestClose = viewerCloseRequestRef.current;
                if (requestClose) requestClose();
                else closeActiveDocument();
              }}
              aria-label="Cerrar documento"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-[#c3cbc5] transition hover:bg-white/[.08] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </header>
          <main
            ref={documentViewerScrollRef}
            tabIndex={0}
            aria-label="Desplazamiento del documento PDF"
            className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#202124] [scrollbar-color:#777777_#202124] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar-track]:bg-[#202124] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#777777] [&::-webkit-scrollbar-thumb:hover]:bg-[#9a9a9a]"
          >
            <CreatorPdfViewer
              key={activeDocument.id}
              fileId={activeDocument.id}
              fileUrl={"/api/creator/drive/" + encodeURIComponent(activeDocument.id)}
              title={activeDocument.original_filename}
              scrollRootRef={documentViewerScrollRef}
              onViewed={recordActiveDocumentView}
              onCloseRequested={closeActiveDocument}
              onRegisterCloseRequest={registerViewerCloseRequest}
            />
          </main>
        </div>
      )}
    </section>
  );
}
