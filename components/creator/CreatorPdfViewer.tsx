"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Download,
  LoaderCircle,
  Minus,
  Plus,
  Redo2,
  Undo2,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type PdfTool = "move" | "pen" | "highlighter" | "eraser" | "rectangle" | "note" | "crop";
type PdfPoint = { x: number; y: number };
type PdfAnnotationKind = "pen" | "highlighter" | "rectangle" | "note";
type PdfAnnotation = {
  id: string;
  pageNumber: number;
  kind: PdfAnnotationKind;
  color: string;
  width: number;
  points: PdfPoint[];
  text?: string;
};

type PdfCropSelection = { start: PdfPoint; end: PdfPoint };

type CreatorPdfViewerProps = {
  fileId: string;
  fileUrl: string;
  title: string;
  scrollRootRef: React.RefObject<HTMLElement | null>;
  allowDownload?: boolean;
  onViewed?: () => void;
  onCloseRequested?: () => void;
  onRegisterCloseRequest?: (handler: (() => void) | null) => void;
};

type PdfPageProps = {
  document: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  scrollRootRef: React.RefObject<HTMLElement | null>;
  annotations: PdfAnnotation[];
  activeTool: PdfTool;
  selectedColor: string;
  strokeWidth: number;
  eraserSize: number;
  onAnnotationCommit: (annotation: PdfAnnotation) => void;
  onAnnotationErase: (annotationId: string) => void;
  onCropComplete: (message: string) => void;
  onPageRendered?: () => void;
};

const HIGHLIGHTER_COLOR = "#fff000";

const ANNOTATION_COLORS = [
  "#000000", "#ffffff", "#dedfe0", "#bcbec2", "#999b9e", "#727478",
  "#b50967", "#ed1c24", "#f15a24", "#ff9f00", "#ffc20e", "#fff000",
  "#8de522", "#38d500", "#008c63", "#00a3c7", "#0758e9", "#4a00bb",
  "#5d00d2", "#7700a8", "#f3d1c1", "#c8a07a", "#955d35", "#663a2b",
  "#e75ee9", "#ffc28d", "#fff68c", "#90eec2", "#81cae9", "#c2b5fa",
];

function PdfPenIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-7 w-7">
      <path d="M7.2 3.2h9.6l-1.6 9.1H8.8L7.2 3.2Z" fill="#f4f7fb" stroke="#aebdca" strokeWidth="1.25" strokeLinejoin="round" />
      <path d="m8.8 12.3 3.2 8.4 3.2-8.4" fill="#dce8f5" stroke="#f5f8fc" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M10.1 7.1h3.8M10.7 10h2.6" stroke="#26384b" strokeWidth="1.2" strokeLinecap="round" />
      <path d="m11.1 17.5.9 3.2.9-3.2" fill="#0878ff" stroke="#0878ff" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function PdfHighlighterIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-7 w-7">
      <path d="m7.1 3.4 10.5 1.2-.6 7.1L6.5 10.5l.6-7.1Z" fill="#ffe100" stroke="#d3bd00" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="m6.5 10.5 10.5 1.2-5.2 8.6-6.3-.7 1-9.1Z" fill="#f6df00" stroke="#d3bd00" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="m8.1 13 6.8.8" stroke="#fff6a1" strokeWidth="1.1" strokeLinecap="round" />
      <path d="m6.2 20.1 2.1.2" stroke="#eee8b0" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function PdfEraserIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-7 w-7">
      <path d="m4.5 14.2 8.2-9a2 2 0 0 1 2.9-.1l4 3.7a2 2 0 0 1 .1 2.9l-7.1 7.8H9.1l-4.4-2.5a2 2 0 0 1-.2-2.8Z" fill="#d9dde1" stroke="#f0f2f4" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="m10.1 8 7.3 6.8M12.6 19.5h7" stroke="#777f88" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function distanceToSegmentPx(point: PdfPoint, start: PdfPoint, end: PdfPoint, width: number, height: number) {
  const px = point.x * width;
  const py = point.y * height;
  const sx = start.x * width;
  const sy = start.y * height;
  const dx = end.x * width - sx;
  const dy = end.y * height - sy;
  const lengthSquared = dx * dx + dy * dy;
  const projection = lengthSquared > 0
    ? Math.max(0, Math.min(1, ((px - sx) * dx + (py - sy) * dy) / lengthSquared))
    : 0;
  return Math.hypot(px - (sx + projection * dx), py - (sy + projection * dy));
}

function annotationDistancePx(point: PdfPoint, annotation: PdfAnnotation, width: number, height: number) {
  const points = annotation.points;
  if (points.length === 0) return Number.POSITIVE_INFINITY;
  if (annotation.kind === "note" || points.length === 1) {
    return Math.hypot((point.x - points[0].x) * width, (point.y - points[0].y) * height);
  }
  if (annotation.kind === "rectangle") {
    const first = points[0];
    const last = points[points.length - 1];
    const tl = { x: Math.min(first.x, last.x), y: Math.min(first.y, last.y) };
    const tr = { x: Math.max(first.x, last.x), y: Math.min(first.y, last.y) };
    const br = { x: Math.max(first.x, last.x), y: Math.max(first.y, last.y) };
    const bl = { x: Math.min(first.x, last.x), y: Math.max(first.y, last.y) };
    return Math.min(
      distanceToSegmentPx(point, tl, tr, width, height),
      distanceToSegmentPx(point, tr, br, width, height),
      distanceToSegmentPx(point, br, bl, width, height),
      distanceToSegmentPx(point, bl, tl, width, height),
    );
  }
  let minimum = Number.POSITIVE_INFINITY;
  for (let index = 1; index < points.length; index += 1) {
    minimum = Math.min(minimum, distanceToSegmentPx(point, points[index - 1], points[index], width, height));
  }
  return minimum;
}


function drawAnnotation(
  context: CanvasRenderingContext2D,
  annotation: PdfAnnotation,
  width: number,
  height: number,
) {
  if (annotation.kind === "note") {
    const point = annotation.points[0];
    if (!point) return;
    const x = point.x * width;
    const y = point.y * height;
    const maxTextWidth = Math.min(260, width * 0.42);
    const padding = 9;
    const fontSize = 13;
    context.save();
    context.font = "600 " + fontSize + "px system-ui, sans-serif";
    const words = (annotation.text ?? "").split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? line + " " + word : word;
      if (line && context.measureText(next).width > maxTextWidth - padding * 2) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    const lineHeight = fontSize * 1.45;
    const boxWidth = Math.min(maxTextWidth, Math.max(90, ...lines.map((value) => context.measureText(value).width + padding * 2)));
    const boxHeight = lines.length * lineHeight + padding * 2;
    context.shadowColor = "rgba(0,0,0,.24)";
    context.shadowBlur = 8;
    context.fillStyle = "#fff1a8";
    context.fillRect(x, y, boxWidth, boxHeight);
    context.shadowBlur = 0;
    context.fillStyle = "#202020";
    lines.forEach((value, index) => context.fillText(value, x + padding, y + padding + fontSize + index * lineHeight, boxWidth - padding * 2));
    context.restore();
    return;
  }

  const points = annotation.points;
  if (points.length === 0) return;
  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = annotation.color;
  context.lineWidth = annotation.width;
  context.globalAlpha = annotation.kind === "highlighter" ? 0.34 : 1;

  if (annotation.kind === "rectangle") {
    const first = points[0];
    const last = points[points.length - 1] ?? first;
    context.strokeRect(
      Math.min(first.x, last.x) * width,
      Math.min(first.y, last.y) * height,
      Math.abs(last.x - first.x) * width,
      Math.abs(last.y - first.y) * height,
    );
    context.restore();
    return;
  }

  context.beginPath();
  context.moveTo(points[0].x * width, points[0].y * height);
  if (points.length === 1) {
    context.lineTo(points[0].x * width + 0.01, points[0].y * height + 0.01);
  } else {
    for (let index = 1; index < points.length; index += 1) {
      context.lineTo(points[index].x * width, points[index].y * height);
    }
  }
  context.stroke();
  context.restore();
}

function PdfPage({
  document,
  pageNumber,
  scale,
  scrollRootRef,
  annotations,
  activeTool,
  selectedColor,
  strokeWidth,
  eraserSize,
  onAnnotationCommit,
  onAnnotationErase,
  onCropComplete,
  onPageRendered,
}: PdfPageProps) {
  const pageWrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const annotationCanvasRef = useRef<HTMLCanvasElement>(null);
  const draftRef = useRef<PdfAnnotation | null>(null);
  const cropRef = useRef<PdfCropSelection | null>(null);
  const [visible, setVisible] = useState(false);
  const [pageSize, setPageSize] = useState({ width: 612 * scale, height: 792 * scale });
  const [renderError, setRenderError] = useState(false);
  const [draftAnnotation, setDraftAnnotation] = useState<PdfAnnotation | null>(null);
  const [draftCrop, setDraftCrop] = useState<PdfCropSelection | null>(null);

  useEffect(() => {
    const element = pageWrapperRef.current;
    const root = scrollRootRef.current;
    if (!element) return;

    if (!( "IntersectionObserver" in window)) {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { root, rootMargin: "900px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [scrollRootRef]);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    if (!visible) return;

    void (async () => {
      try {
        const page = await document.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale });
        setPageSize({ width: viewport.width, height: viewport.height });

        const canvas = canvasRef.current;
        const context = canvas?.getContext("2d", { alpha: false });
        if (!canvas || !context || cancelled) return;

        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.ceil(viewport.width * outputScale);
        canvas.height = Math.ceil(viewport.height * outputScale);
        canvas.style.width = viewport.width + "px";
        canvas.style.height = viewport.height + "px";
        context.setTransform(outputScale, 0, 0, outputScale, 0, 0);

        renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
        });
        await renderTask.promise;
        if (!cancelled && pageNumber === 1) onPageRendered?.();
      } catch (error) {
        if (!cancelled && !(error instanceof Error && error.name === "RenderingCancelledException")) {
          setRenderError(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [document, pageNumber, scale, visible, onPageRendered]);

  useEffect(() => {
    const overlay = annotationCanvasRef.current;
    if (!overlay) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    overlay.width = Math.ceil(pageSize.width * ratio);
    overlay.height = Math.ceil(pageSize.height * ratio);
    overlay.style.width = pageSize.width + "px";
    const context = overlay.getContext("2d");
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, pageSize.width, pageSize.height);
    annotations.forEach((annotation) => drawAnnotation(context, annotation, pageSize.width, pageSize.height));
    if (draftAnnotation) drawAnnotation(context, draftAnnotation, pageSize.width, pageSize.height);
    if (draftCrop) {
      context.save();
      context.setLineDash([7, 5]);
      context.lineWidth = 1.5;
      context.strokeStyle = "#777777";
      context.fillStyle = "rgba(150,150,150,.12)";
      const x = Math.min(draftCrop.start.x, draftCrop.end.x) * pageSize.width;
      const y = Math.min(draftCrop.start.y, draftCrop.end.y) * pageSize.height;
      const w = Math.abs(draftCrop.end.x - draftCrop.start.x) * pageSize.width;
      const h = Math.abs(draftCrop.end.y - draftCrop.start.y) * pageSize.height;
      context.fillRect(x, y, w, h);
      context.strokeRect(x, y, w, h);
      context.restore();
    }
  }, [annotations, draftAnnotation, draftCrop, pageSize]);

  function toPagePoint(event: ReactPointerEvent<HTMLCanvasElement>): PdfPoint {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp01((event.clientX - bounds.left) / Math.max(1, bounds.width)),
      y: clamp01((event.clientY - bounds.top) / Math.max(1, bounds.height)),
    };
  }

  function eraseAt(point: PdfPoint) {
    const bounds = annotationCanvasRef.current?.getBoundingClientRect();
    const visibleWidth = Math.max(1, bounds?.width ?? pageSize.width);
    const visibleHeight = Math.max(1, bounds?.height ?? pageSize.height);
    const radiusPx = eraserSize / 2;
    const nearby = annotations
      .filter((annotation) => annotation.pageNumber === pageNumber)
      .map((annotation) => {
        const visibleStrokeWidth = annotation.width * (visibleWidth / Math.max(1, pageSize.width));
        return {
          annotation,
          distance: annotationDistancePx(point, annotation, visibleWidth, visibleHeight),
          visibleStrokeWidth,
        };
      })
      .filter((entry) => entry.distance <= radiusPx + Math.max(0, entry.visibleStrokeWidth / 2))
      .sort((a, b) => a.distance - b.distance)[0];
    if (nearby) onAnnotationErase(nearby.annotation.id);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (activeTool === "move") return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = toPagePoint(event);

    if (activeTool === "note") {
      const text = window.prompt("Escribe tu nota para esta página:");
      if (text?.trim()) {
        onAnnotationCommit({
          id: crypto.randomUUID(),
          pageNumber,
          kind: "note",
          color: selectedColor,
          width: 1,
          points: [point],
          text: text.trim().slice(0, 600),
        });
      }
      return;
    }

    if (activeTool === "eraser") {
      eraseAt(point);
      return;
    }

    if (activeTool === "crop") {
      const selection = { start: point, end: point };
      cropRef.current = selection;
      setDraftCrop(selection);
      return;
    }

    const kind = activeTool === "highlighter"
      ? "highlighter"
      : activeTool === "rectangle"
        ? "rectangle"
        : "pen";
    const annotation: PdfAnnotation = {
      id: crypto.randomUUID(),
      pageNumber,
      kind,
      color: kind === "highlighter" ? HIGHLIGHTER_COLOR : selectedColor,
      width: kind === "highlighter" ? Math.max(16, strokeWidth * 3.5) : strokeWidth,
      points: [point],
    };
    draftRef.current = annotation;
    setDraftAnnotation(annotation);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    const point = toPagePoint(event);
    if (activeTool === "eraser" && event.buttons > 0) {
      eraseAt(point);
      return;
    }
    if (activeTool === "crop" && cropRef.current) {
      const next = { ...cropRef.current, end: point };
      cropRef.current = next;
      setDraftCrop(next);
      return;
    }
    if (draftRef.current) {
      const current = draftRef.current;
      const next = {
        ...current,
        points: current.kind === "rectangle"
          ? [current.points[0], point]
          : [...current.points, point],
      };
      draftRef.current = next;
      setDraftAnnotation(next);
    }
  }

  async function finishCrop(selection: PdfCropSelection) {
    const source = canvasRef.current;
    if (!source) {
      onCropComplete("No se pudo preparar el recorte.");
      return;
    }
    const left = Math.min(selection.start.x, selection.end.x);
    const top = Math.min(selection.start.y, selection.end.y);
    const width = Math.abs(selection.end.x - selection.start.x);
    const height = Math.abs(selection.end.y - selection.start.y);
    if (width < 0.015 || height < 0.015) {
      onCropComplete("Selecciona un área más grande para recortar.");
      return;
    }

    const sx = Math.round(left * source.width);
    const sy = Math.round(top * source.height);
    const sw = Math.max(1, Math.round(width * source.width));
    const sh = Math.max(1, Math.round(height * source.height));
    const cropCanvas = window.document.createElement("canvas");
    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const context = cropCanvas.getContext("2d");
    if (!context) {
      onCropComplete("No se pudo preparar el recorte.");
      return;
    }
    context.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
    const blob = await new Promise<Blob | null>((resolve) => cropCanvas.toBlob(resolve, "image/png"));
    if (!blob) {
      onCropComplete("No se pudo crear la imagen recortada.");
      return;
    }

    try {
      if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        onCropComplete("Recorte copiado al portapapeles.");
        return;
      }
    } catch {
      // Download the crop when clipboard access is unavailable.
    }

    const objectUrl = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = "PeakScore-recorte-pagina-" + pageNumber + ".png";
    anchor.click();
    URL.revokeObjectURL(objectUrl);
    onCropComplete("Recorte descargado como PNG.");
  }

  function handlePointerUp() {
    if (activeTool === "crop" && cropRef.current) {
      const selection = cropRef.current;
      cropRef.current = null;
      setDraftCrop(null);
      void finishCrop(selection);
      return;
    }

    if (draftRef.current) {
      const completed = draftRef.current;
      draftRef.current = null;
      setDraftAnnotation(null);
      if (completed.kind === "rectangle" && completed.points.length < 2) return;
      onAnnotationCommit(completed);
    }
  }

  return (
    <section
      ref={pageWrapperRef}
      data-pdf-page={pageNumber}
      aria-label={"Página " + pageNumber}
      className="relative mx-auto mb-4 w-fit max-w-full bg-white shadow-[0_3px_18px_rgba(0,0,0,.3)]"
      style={{ minHeight: pageSize.height, minWidth: Math.min(pageSize.width, 260) }}
    >
      {renderError ? (
        <div className="flex min-h-[300px] items-center justify-center px-8 text-sm text-[#555]">
          No se pudo representar esta página.
        </div>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            aria-label={"Contenido de la página " + pageNumber}
            className="block h-auto max-w-full"
            style={{ width: pageSize.width, maxWidth: "100%" }}
          />
          <canvas
            ref={annotationCanvasRef}
            aria-label={"Anotaciones de la página " + pageNumber}
            className={"absolute left-0 top-0 z-10 " + (activeTool === "move" ? "pointer-events-none" : "touch-none")}
            style={{
              maxWidth: "100%",
              height: "auto",
              pointerEvents: activeTool === "move" ? "none" : "auto",
              cursor: activeTool === "move" ? "default" : activeTool === "eraser" ? "cell" : "crosshair",
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          />
        </>
      )}
    </section>
  );
}

function isPdfAnnotation(value: unknown): value is PdfAnnotation {
  if (!value || typeof value !== "object") return false;
  const annotation = value as Partial<PdfAnnotation>;
  return typeof annotation.id === "string"
    && typeof annotation.pageNumber === "number"
    && ["pen", "highlighter", "rectangle", "note"].includes(annotation.kind ?? "")
    && Array.isArray(annotation.points)
    && annotation.points.every((point) => point && typeof point.x === "number" && typeof point.y === "number");
}

export default function CreatorPdfViewer({
  fileId,
  fileUrl,
  title,
  scrollRootRef,
  allowDownload = true,
  onViewed,
  onCloseRequested,
  onRegisterCloseRequest,
}: CreatorPdfViewerProps) {
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [viewportWidth, setViewportWidth] = useState(900);
  const [basePageWidth, setBasePageWidth] = useState(612);
  const [activeTool, setActiveTool] = useState<PdfTool>("pen");
  const [selectedColor, setSelectedColor] = useState("#0758e9");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [eraserSize, setEraserSize] = useState(8);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [eraserSettingsOpen, setEraserSettingsOpen] = useState(false);
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);
  const [annotationHistory, setAnnotationHistory] = useState<PdfAnnotation[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [annotationsLoaded, setAnnotationsLoaded] = useState(false);
  const [viewerUserId, setViewerUserId] = useState<string | null>(null);
  const [annotationsDirty, setAnnotationsDirty] = useState(false);
  const [savingAnnotations, setSavingAnnotations] = useState(false);
  const [annotationStatus, setAnnotationStatus] = useState("Cargando anotaciones…");
  const [closeConfirmationOpen, setCloseConfirmationOpen] = useState(false);
  const [closeSaveError, setCloseSaveError] = useState("");
  const viewedRef = useRef(false);
  const annotationRevisionRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let loadedDocument: PDFDocumentProxy | null = null;
    let destroyLoadingTask: (() => Promise<void>) | null = null;

    async function loadDocument() {
      setLoading(true);
      setError("");
      setPdfDocument(null);
      try {
        const response = await fetch(fileUrl, { cache: "no-store" });
        if (!response.ok) throw new Error("No se pudo descargar el documento.");
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (cancelled) return;

        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();

        const loadingTask = pdfjs.getDocument({ data: bytes });
        let destroyPromise: Promise<void> | null = null;
        destroyLoadingTask = () => {
          if (!destroyPromise) {
            destroyPromise = loadingTask.destroy().catch(() => undefined);
          }
          return destroyPromise;
        };

        loadedDocument = await loadingTask.promise;
        if (cancelled) {
          await destroyLoadingTask();
          return;
        }

        const firstPage = await loadedDocument.getPage(1);
        if (cancelled) {
          await destroyLoadingTask();
          return;
        }
        setBasePageWidth(firstPage.getViewport({ scale: 1 }).width);
        setPdfDocument(loadedDocument);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "No se pudo abrir este PDF.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadDocument();
    return () => {
      cancelled = true;
      if (destroyLoadingTask) void destroyLoadingTask();
    };
  }, [fileUrl]);

  useEffect(() => {
    let cancelled = false;

    const readLocalAnnotations = (userId: string) => {
      try {
        const raw = localStorage.getItem("peakscore:pdf-annotations:" + userId + ":" + fileId);
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.filter(isPdfAnnotation) : [];
      } catch {
        return [];
      }
    };

    const loadAnnotations = async () => {
      let restored: PdfAnnotation[] = [];
      let userId: string | null = null;
      try {
        const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
        const claimUserId = claimsData?.claims?.sub;
        if (!claimsError && typeof claimUserId === "string" && claimUserId) {
          userId = claimUserId;
          restored = readLocalAnnotations(userId);
          if (!cancelled) setViewerUserId(userId);
          const { data, error: annotationError } = await supabase
            .from("creator_drive_file_annotations")
            .select("annotations")
            .eq("file_id", fileId)
            .eq("viewer_id", userId)
            .maybeSingle();
          if (!annotationError && data && Array.isArray(data.annotations)) {
            restored = data.annotations.filter(isPdfAnnotation);
          }
        }
      } catch (loadError) {
        console.warn("[CreatorPdfViewer] Could not load cloud annotations; this account's local notes remain available.", loadError);
      }

      if (cancelled) return;
      setAnnotations(restored);
      setAnnotationHistory([restored]);
      setHistoryIndex(0);
      setAnnotationStatus(restored.length > 0 ? "Notas listas" : "Sin anotaciones");
      setAnnotationsLoaded(true);
    };

    void loadAnnotations();
    return () => {
      cancelled = true;
    };
  }, [fileId]);

  useEffect(() => {
    const element = scrollRootRef.current;
    if (!element) return;
    const measure = () => setViewportWidth(element.clientWidth || 900);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [pdfDocument, scrollRootRef]);

  const saveAnnotations = useCallback(async (): Promise<boolean> => {
    if (!annotationsLoaded || savingAnnotations) return false;
    if (!annotationsDirty) return true;

    const snapshot = annotations;
    const revision = annotationRevisionRef.current;
    const storageKey = "peakscore:pdf-annotations:" + (viewerUserId ?? "session") + ":" + fileId;

    if (!viewerUserId) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(snapshot));
      } catch (storageError) {
        console.warn("[CreatorPdfViewer] Could not save local annotation copy.", storageError);
        setAnnotationStatus("No se pudo guardar la copia local");
        return false;
      }
      const unchanged = annotationRevisionRef.current === revision;
      if (unchanged) setAnnotationsDirty(false);
      setAnnotationStatus("Notas guardadas en este dispositivo");
      return unchanged;
    }

    setSavingAnnotations(true);
    setAnnotationStatus("Guardando notas…");
    try {
      const { error: saveError } = await supabase
        .from("creator_drive_file_annotations")
        .upsert({
          file_id: fileId,
          viewer_id: viewerUserId,
          annotations: snapshot,
          updated_at: new Date().toISOString(),
        }, { onConflict: "file_id,viewer_id" });

      if (saveError) {
        console.warn("[CreatorPdfViewer] Cloud annotation save failed.", saveError);
        setAnnotationStatus("No se pudieron guardar las anotaciones");
        return false;
      }

      try {
        localStorage.setItem(storageKey, JSON.stringify(snapshot));
      } catch (storageError) {
        console.warn("[CreatorPdfViewer] Could not save local annotation copy.", storageError);
      }

      const unchanged = annotationRevisionRef.current === revision;
      if (unchanged) setAnnotationsDirty(false);
      setAnnotationStatus("Guardado en PeakScore");
      return unchanged;
    } catch (saveError) {
      console.warn("[CreatorPdfViewer] Cloud annotation save failed.", saveError);
      setAnnotationStatus("No se pudieron guardar las anotaciones");
      return false;
    } finally {
      setSavingAnnotations(false);
    }
  }, [annotations, annotationsDirty, annotationsLoaded, fileId, savingAnnotations, viewerUserId]);

  const requestClose = useCallback(() => {
    if (annotationsDirty) {
      setCloseSaveError("");
      setCloseConfirmationOpen(true);
      return;
    }
    onCloseRequested?.();
  }, [annotationsDirty, onCloseRequested]);

  useEffect(() => {
    onRegisterCloseRequest?.(requestClose);
    return () => onRegisterCloseRequest?.(null);
  }, [onRegisterCloseRequest, requestClose]);

  async function saveAndClose() {
    if (savingAnnotations || !annotationsLoaded) return;
    setCloseSaveError("");
    const saved = await saveAnnotations();
    if (saved) {
      setCloseConfirmationOpen(false);
      onCloseRequested?.();
    } else {
      setCloseSaveError("No se pudieron guardar las anotaciones. Revisa tu conexión e inténtalo de nuevo.");
    }
  }

  function discardAndClose() {
    setCloseConfirmationOpen(false);
    onCloseRequested?.();
  }

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, [contenteditable='true']")) return;
      if (closeConfirmationOpen) {
        setCloseConfirmationOpen(false);
        return;
      }
      setPaletteOpen(false);
      setEraserSettingsOpen(false);
      setActiveTool("move");
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [closeConfirmationOpen]);

  const pageScale = Math.max(0.45, Math.min(1.35, (viewportWidth - 72) / basePageWidth)) * zoom;
  const renderedPageWidth = basePageWidth * pageScale;
  const penToolsLeft = Math.max(150, (viewportWidth - renderedPageWidth) / 2 + renderedPageWidth * 0.21 + 130);

  const handleScroll = useCallback(() => {
    const container = scrollRootRef.current;
    if (!container) return;
    const anchor = container.getBoundingClientRect().top + 48;
    const pages = container.querySelectorAll<HTMLElement>("[data-pdf-page]");
    for (const page of pages) {
      if (page.getBoundingClientRect().bottom > anchor) {
        const pageNumber = Number(page.dataset.pdfPage);
        if (Number.isFinite(pageNumber)) setCurrentPage(pageNumber);
        break;
      }
    }
  }, [scrollRootRef]);

  useEffect(() => {
    const container = scrollRootRef.current;
    if (!container) return;
    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [handleScroll, scrollRootRef]);

  function goToPage(pageNumber: number) {
    if (!pdfDocument) return;
    const safePage = Math.max(1, Math.min(pdfDocument.numPages, Math.floor(pageNumber)));
    const page = scrollRootRef.current?.querySelector<HTMLElement>('[data-pdf-page="' + safePage + '"]');
    page?.scrollIntoView({ behavior: "smooth", block: "start" });
    setCurrentPage(safePage);
  }

  function commitAnnotations(next: PdfAnnotation[]) {
    setAnnotations(next);
    const nextHistory = [...annotationHistory.slice(0, historyIndex + 1), next].slice(-51);
    setAnnotationHistory(nextHistory);
    setHistoryIndex(nextHistory.length - 1);
    annotationRevisionRef.current += 1;
    setAnnotationsDirty(true);
    setAnnotationStatus("Cambios sin guardar");
  }

  function addAnnotation(annotation: PdfAnnotation) {
    commitAnnotations([...annotations, annotation]);
  }

  function removeAnnotation(annotationId: string) {
    commitAnnotations(annotations.filter((annotation) => annotation.id !== annotationId));
  }

  function undoAnnotation() {
    if (historyIndex <= 0) return;
    const nextIndex = historyIndex - 1;
    setHistoryIndex(nextIndex);
    setAnnotations(annotationHistory[nextIndex]);
    annotationRevisionRef.current += 1;
    setAnnotationsDirty(true);
    setAnnotationStatus("Cambios sin guardar");
  }

  function redoAnnotation() {
    if (historyIndex >= annotationHistory.length - 1) return;
    const nextIndex = historyIndex + 1;
    setHistoryIndex(nextIndex);
    setAnnotations(annotationHistory[nextIndex]);
    annotationRevisionRef.current += 1;
    setAnnotationsDirty(true);
    setAnnotationStatus("Cambios sin guardar");
  }

  const handlePageOneRendered = useCallback(() => {
    if (viewedRef.current) return;
    viewedRef.current = true;
    onViewed?.();
  }, [onViewed]);

  return (
    <div className="flex min-h-full w-full flex-col bg-[#202124] text-white">
      <div className="sticky top-0 z-30 border-b border-[#444444] bg-[#292929] shadow-[0_2px_8px_rgba(0,0,0,.2)]">
        <div className="relative flex min-h-12 flex-wrap items-center gap-2 bg-[#323232] px-3 py-1">
          <div className="flex shrink-0 items-center gap-2 text-xs font-semibold text-white/90">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={!pdfDocument || currentPage <= 1}
              aria-label="Página anterior"
              className="rounded p-1.5 hover:bg-white/10 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="number"
              min={1}
              max={pdfDocument?.numPages ?? 1}
              value={currentPage}
              onChange={(event) => goToPage(Number(event.target.value))}
              aria-label="Número de página"
              className="h-6 w-10 rounded-sm border border-white/10 bg-[#181818] text-center text-xs text-white outline-none focus:border-white/40"
            />
            <span className="text-white/65">/ {pdfDocument?.numPages ?? "—"}</span>
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={!pdfDocument || currentPage >= (pdfDocument?.numPages ?? 0)}
              aria-label="Página siguiente"
              className="rounded p-1.5 hover:bg-white/10 disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div
            className="z-20 flex min-w-[180px] flex-1 items-center justify-center gap-2 md:absolute md:top-1/2 md:min-w-0 md:flex-none md:-translate-y-1/2"
            style={{ left: penToolsLeft }}
          >
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setActiveTool("pen");
                  setEraserSettingsOpen(false);
                  setPaletteOpen((open) => !open);
                }}
                aria-label="Lápiz: color y tamaño"
                aria-expanded={paletteOpen}
                aria-pressed={activeTool === "pen"}
                aria-keyshortcuts="Escape"
                title="Lápiz"
                className={"relative inline-flex size-10 shrink-0 items-center justify-center rounded-md border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39baff] "
                  + (activeTool === "pen" ? "border-[#55bfff] bg-[#282828] shadow-[0_0_0_1px_rgba(85,191,255,.18)]" : "border-transparent hover:border-[#555] hover:bg-white/[.06]")}
              >
                <PdfPenIcon />
                <ChevronDown className="absolute bottom-0.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 text-[#e7edf4]" strokeWidth={2.7} />
              </button>
              {paletteOpen && (
                <div className="absolute left-0 top-full z-[60] mt-2 w-[min(402px,calc(100vw-24px))] rounded-md border border-[#4b4b4b] bg-[#242424] p-4 shadow-[0_16px_42px_rgba(0,0,0,.65)]">
                  <p className="mb-3 text-base font-semibold text-[#ededed]">Colores</p>
                  <div className="grid grid-cols-6 gap-x-3 gap-y-3">
                    {ANNOTATION_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        aria-label={"Seleccionar color " + color}
                        aria-pressed={selectedColor === color}
                        className={"size-11 rounded-full border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55bfff] "
                          + (selectedColor === color ? "border-white ring-2 ring-white/75 ring-offset-2 ring-offset-[#242424]" : "border-white/15 hover:scale-105")}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <div className="mt-5">
                    <p className="mb-2 text-base font-semibold text-[#ededed]">Tamaño</p>
                    <svg viewBox="0 0 340 64" className="mb-2 h-14 w-full" role="img" aria-label={"Vista previa del trazo de " + strokeWidth + " píxeles"}>
                      <path d="M22 44 C72 4 104 15 149 34 S235 58 315 18" fill="none" stroke={selectedColor} strokeWidth={Math.max(3, strokeWidth * 1.7)} strokeLinecap="round" />
                    </svg>
                    <input
                      type="range"
                      min={1}
                      max={12}
                      value={strokeWidth}
                      onChange={(event) => setStrokeWidth(Number(event.target.value))}
                      className="w-full accent-[#43c0ff]"
                      aria-label="Tamaño del lápiz"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTool((current) => current === "highlighter" ? "move" : "highlighter");
                setPaletteOpen(false);
                setEraserSettingsOpen(false);
              }}
              aria-label="Marcar resaltado"
              aria-pressed={activeTool === "highlighter"}
              title="Marcar resaltado"
              className={"inline-flex size-10 shrink-0 items-center justify-center rounded-md border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55bfff] "
                + (activeTool === "highlighter" ? "border-[#55bfff] bg-[#282828]" : "border-transparent hover:border-[#555] hover:bg-white/[.06]")}
            >
              <PdfHighlighterIcon />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const nextTool = activeTool === "eraser" ? "move" : "eraser";
                  setActiveTool(nextTool);
                  setPaletteOpen(false);
                  setEraserSettingsOpen(nextTool === "eraser");
                }}
                aria-label="Borrador: grosor"
                aria-expanded={eraserSettingsOpen}
                aria-pressed={activeTool === "eraser"}
                title="Borrador y grosor"
                className={"inline-flex size-10 shrink-0 items-center justify-center rounded-md border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55bfff] "
                  + (activeTool === "eraser" ? "border-[#55bfff] bg-[#282828]" : "border-transparent hover:border-[#555] hover:bg-white/[.06]")}
              >
                <PdfEraserIcon />
              </button>
              {eraserSettingsOpen && (
                <div className="absolute left-0 top-full z-[60] mt-2 w-[min(280px,calc(100vw-24px))] rounded-md border border-[#4b4b4b] bg-[#242424] p-4 shadow-[0_16px_42px_rgba(0,0,0,.65)]">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-[#ededed]">Grosor del borrador</p>
                    <span className="text-xs tabular-nums text-[#c5c5c5]">{eraserSize} px</span>
                  </div>
                  <div className="mb-3 flex h-12 items-center justify-center rounded-md bg-[#1b1b1b]">
                    <span aria-hidden="true" className="rounded-full bg-white/90" style={{ width: eraserSize, height: eraserSize }} />
                  </div>
                  <input type="range" min={4} max={36} step={2} value={eraserSize}
                    onChange={(event) => setEraserSize(Number(event.target.value))}
                    className="w-full accent-[#43c0ff]" aria-label="Grosor del borrador"
                    aria-valuetext={eraserSize + " píxeles"} />
                  <p className="mt-2 text-[11px] leading-4 text-[#9da49e]">Un tamaño pequeño borra solo los trazos que toques.</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((value) => Math.max(0.65, Number((value - 0.1).toFixed(2))))}
              disabled={zoom <= 0.65}
              aria-label="Alejar"
              className="rounded p-1.5 hover:bg-white/10 disabled:opacity-35"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-12 text-center text-xs tabular-nums text-white/80">{Math.round(pageScale * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((value) => Math.min(2.25, Number((value + 0.1).toFixed(2))))}
              disabled={zoom >= 2.25}
              aria-label="Acercar"
              className="rounded p-1.5 hover:bg-white/10 disabled:opacity-35"
            >
              <Plus className="h-4 w-4" />
            </button>
            {allowDownload && (
              <a
                href={fileUrl + (fileUrl.includes("?") ? "&" : "?") + "download=1"}
                download={title}
                className="ml-1 rounded p-1.5 text-white/80 transition hover:bg-white/10 hover:text-white"
                aria-label="Descargar PDF"
                title="Descargar PDF"
              >
                <Download className="h-4 w-4" />
              </a>
            )}
            <span className="mx-1 h-5 w-px bg-white/15" aria-hidden="true" />
            <button
              type="button"
              onClick={undoAnnotation}
              disabled={historyIndex <= 0}
              aria-label="Deshacer"
              title="Deshacer"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-[#d2d2d2] transition hover:bg-white/[.09] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={redoAnnotation}
              disabled={historyIndex >= annotationHistory.length - 1}
              aria-label="Rehacer"
              title="Rehacer"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-[#d2d2d2] transition hover:bg-white/[.09] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center text-sm text-white/65">
          <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Cargando páginas del documento...
        </div>
      ) : error ? (
        <div role="alert" className="flex min-h-[260px] items-center justify-center px-5 text-center text-sm text-[#e3b0b0]">
          {error}
        </div>
      ) : pdfDocument ? (
        <div className="w-full px-3 py-4">
          {annotationsDirty && !savingAnnotations && (
            <p className="mx-auto mb-3 max-w-fit rounded-full border border-[#454545] bg-[#292929] px-3 py-1 text-[10px] text-[#c8c8c8]" role="status">
              {annotationStatus}
            </p>
          )}
          {!annotationsLoaded && (
            <p className="mx-auto mb-3 max-w-fit text-[10px] text-[#929292]" role="status">Recuperando tus anotaciones…</p>
          )}
          <div className="mx-auto flex w-full flex-col items-center">
            {Array.from({ length: pdfDocument.numPages }, (_, index) => (
              <PdfPage
                key={index + 1}
                document={pdfDocument}
                pageNumber={index + 1}
                scale={pageScale}
                scrollRootRef={scrollRootRef}
                annotations={annotations.filter((annotation) => annotation.pageNumber === index + 1)}
                activeTool={activeTool}
                selectedColor={selectedColor}
                strokeWidth={strokeWidth}
                eraserSize={eraserSize}
                onAnnotationCommit={addAnnotation}
                onAnnotationErase={removeAnnotation}
                onCropComplete={() => undefined}
                onPageRendered={index === 0 ? handlePageOneRendered : undefined}
              />
            ))}
          </div>
        </div>
      ) : null}
      {closeConfirmationOpen && (
        <div className="fixed inset-0 z-[10090] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="creator-pdf-unsaved-title"
            aria-describedby="creator-pdf-unsaved-description"
            className="w-full max-w-[540px] rounded-[22px] border border-[#383838] bg-[#090909] px-6 py-6 text-white shadow-[0_25px_80px_rgba(0,0,0,.75)] sm:px-8 sm:py-7"
          >
            <h3 id="creator-pdf-unsaved-title" className="pr-3 text-xl font-extrabold leading-tight tracking-[-.025em] sm:text-2xl">
              ¿Estás seguro de salirte sin guardar los cambios?
            </h3>
            <p id="creator-pdf-unsaved-description" className="mt-3 text-sm leading-6 text-[#a8a8a8]">
              Tienes anotaciones que todavía no has guardado en este documento.
            </p>
            {closeSaveError && (
              <p role="alert" className="mt-4 rounded-lg border border-[#70403c] bg-[#291b1a] px-3 py-2 text-xs leading-5 text-[#e7b6b1]">
                {closeSaveError}
              </p>
            )}
            <footer className="mt-7 flex flex-col justify-end gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={discardAndClose}
                disabled={savingAnnotations}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#424242] bg-[#202020] px-5 text-xs font-bold text-[#f0f0f0] transition hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-40"
              >
                No guardar
              </button>
              <button
                type="button"
                onClick={() => void saveAndClose()}
                disabled={savingAnnotations || !annotationsLoaded}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white px-6 text-xs font-extrabold text-[#111] transition hover:bg-[#e5e5e5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingAnnotations && <LoaderCircle className="h-4 w-4 animate-spin" />}
                {savingAnnotations ? "Guardando…" : "Guardar"}
              </button>
              <button
                type="button"
                onClick={() => setCloseConfirmationOpen(false)}
                disabled={savingAnnotations}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full px-5 text-xs font-bold text-[#aeb6af] transition hover:bg-white/[.06] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Cancelar
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
