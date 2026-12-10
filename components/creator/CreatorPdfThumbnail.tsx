"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { FileText, LoaderCircle } from "lucide-react";

const MAX_ACTIVE_RENDERS = 2;
const MAX_CACHED_THUMBNAILS = 120;
const thumbnailCache = new Map<string, Promise<string | null>>();
let activeRenders = 0;
const waitingRenders: Array<() => void> = [];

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

async function renderFirstPage(url: string): Promise<string | null> {
  let loadingTask: { promise: Promise<import("pdfjs-dist").PDFDocumentProxy>; destroy: () => Promise<void> } | null = null;
  let canvas: HTMLCanvasElement | null = null;

  try {
    const response = await fetch(url, {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!response.ok) throw new Error("No se pudo cargar el PDF.");

    const bytes = new Uint8Array(await response.arrayBuffer());
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();

    loadingTask = pdfjs.getDocument({
      data: bytes,
      useSystemFonts: true,
    });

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

    // A compact WebP data URL avoids creating long-lived object URLs for every card.
    try {
      return canvas.toDataURL("image/webp", 0.82);
    } catch {
      return canvas.toDataURL("image/png");
    }
  } catch {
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

function getThumbnail(cacheKey: string, url: string): Promise<string | null> {
  const cached = thumbnailCache.get(cacheKey);
  if (cached) return cached;

  const task = runWithRenderLimit(() => renderFirstPage(url));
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

type Props = {
  cacheKey: string;
  url: string;
  title: string;
  className?: string;
};

export default function CreatorPdfThumbnail({ cacheKey, url, title, className = "" }: Props) {
  const [visible, setVisible] = useState(false);
  const [thumbnail, setThumbnail] = useState<string | null>(() => null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (visible || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const host = document.getElementById("creator-pdf-thumbnail-" + cacheKey);
    if (!host) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "420px 0px" });

    observer.observe(host);
    return () => observer.disconnect();
  }, [cacheKey, visible]);

  useEffect(() => {
    if (!visible || !url) return;
    let cancelled = false;
    setFailed(false);

    void getThumbnail(cacheKey, url).then((result) => {
      if (cancelled) return;
      setThumbnail(result);
      setFailed(!result);
    });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, url, visible]);

  return (
    <div
      id={"creator-pdf-thumbnail-" + cacheKey}
      className={"flex h-full w-full items-center justify-center overflow-hidden bg-[#242424] " + className}
    >
      {thumbnail ? (
        <Image
          src={thumbnail}
          alt={"Primera página de " + title}
          width={420}
          height={540}
          unoptimized
          decoding="async"
          draggable={false}
          className="h-full w-full bg-white object-contain p-2"
        />
      ) : failed ? (
        <div className="flex flex-col items-center justify-center gap-3 text-[#ededed]">
          <span className="flex size-14 items-center justify-center rounded-xl border border-[#454545] bg-[#303030]">
            <FileText className="h-7 w-7" strokeWidth={1.7} />
          </span>
          <span className="text-xs font-semibold text-[#d5d5d5]">Documento PDF</span>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 text-[#d5d5d5]">
          <span className="flex size-12 items-center justify-center rounded-xl border border-[#454545] bg-[#303030]">
            {visible
              ? <LoaderCircle className="h-5 w-5 animate-spin" />
              : <FileText className="h-6 w-6" strokeWidth={1.7} />}
          </span>
          <span className="text-[10px] font-semibold">{visible ? "Generando vista previa…" : "Vista previa PDF"}</span>
        </div>
      )}
    </div>
  );
}
