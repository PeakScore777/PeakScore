"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { ChevronLeft, ChevronRight, Download, LoaderCircle, Minus, Plus } from "lucide-react";

type CreatorPdfViewerProps = {
  fileUrl: string;
  title: string;
  scrollRootRef: React.RefObject<HTMLElement | null>;
  allowDownload?: boolean;
};

type PdfPageProps = {
  document: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  scrollRootRef: React.RefObject<HTMLElement | null>;
};

function PdfPage({ document, pageNumber, scale, scrollRootRef }: PdfPageProps) {
  const pageWrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [pageSize, setPageSize] = useState({ width: 612 * scale, height: 792 * scale });
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    const element = pageWrapperRef.current;
    const root = scrollRootRef.current;
    if (!element) return;

    if (!("IntersectionObserver" in window)) {
      const frame = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(frame);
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
  }, [document, pageNumber, scale, visible]);

  return (
    <section
      ref={pageWrapperRef}
      data-pdf-page={pageNumber}
      aria-label={"Página " + pageNumber}
      className="mx-auto mb-4 flex w-fit max-w-full justify-center bg-white shadow-[0_3px_18px_rgba(0,0,0,.3)]"
      style={{ minHeight: pageSize.height, minWidth: Math.min(pageSize.width, 260) }}
    >
      {renderError ? (
        <div className="flex min-h-[300px] items-center justify-center px-8 text-sm text-[#555]">
          No se pudo representar esta página.
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          aria-label={"Contenido de la página " + pageNumber}
          className="block h-auto max-w-full"
          style={{ width: pageSize.width, maxWidth: "100%" }}
        />
      )}
    </section>
  );
}

export default function CreatorPdfViewer({ fileUrl, title, scrollRootRef, allowDownload = true }: CreatorPdfViewerProps) {
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [viewportWidth, setViewportWidth] = useState(900);
  const [basePageWidth, setBasePageWidth] = useState(612);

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
    const element = scrollRootRef.current;
    if (!element) return;
    const measure = () => setViewportWidth(element.clientWidth || 900);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [pdfDocument]);

  const pageScale = Math.max(0.45, Math.min(1.35, (viewportWidth - 72) / basePageWidth)) * zoom;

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
  }, []);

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

  return (
    <div className="flex min-h-full w-full flex-col bg-[#202124] text-white">
      <div className="sticky top-0 z-20 flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#4b4b4b] bg-[#323232] px-3 py-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-white/90">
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

        <div className="flex items-center gap-2">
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
              href={fileUrl + "?download=1"}
              download={title}
              className="ml-1 rounded p-1.5 text-white/80 transition hover:bg-white/10 hover:text-white"
              aria-label="Descargar PDF"
              title="Descargar PDF"
            >
              <Download className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>

      <div className="w-full px-3 py-4">
        {loading ? (
          <div className="flex min-h-[260px] items-center justify-center text-sm text-white/65">
            <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Cargando páginas del documento...
          </div>
        ) : error ? (
          <div role="alert" className="flex min-h-[260px] items-center justify-center px-5 text-center text-sm text-[#e3b0b0]">
            {error}
          </div>
        ) : pdfDocument ? (
          <div className="mx-auto flex w-full flex-col items-center">
            {Array.from({ length: pdfDocument.numPages }, (_, index) => (
              <PdfPage
                key={index + 1}
                document={pdfDocument}
                pageNumber={index + 1}
                scale={pageScale}
                scrollRootRef={scrollRootRef}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
