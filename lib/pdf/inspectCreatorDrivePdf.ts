import { createRequire } from "node:module";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const requireFromProject = createRequire(path.join(process.cwd(), "package.json"));

async function compressPdfLosslessly(
  input: Buffer,
  options: { lossy: false; stripMetadata: false; stripAttachments: false },
) {
  // Resolve the optional native addon at runtime so Turbopack can build the
  // inspection route even before node_modules has been synchronized.
  const packageEntry = requireFromProject.resolve("qpdf-compress");
  const { compress } = await import(/* webpackIgnore: true, turbopackIgnore: true */ pathToFileURL(packageEntry).href);
  if (typeof compress !== "function") {
    throw new Error("qpdf-compress no expone la función compress.");
  }
  return compress(input, options);
}

const workerPath = path.join(
  process.cwd(),
  "node_modules",
  "pdfjs-dist",
  "legacy",
  "build",
  "pdf.worker.mjs",
);

pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).toString();

const MAX_PDF_PAGES = 500;

export interface CreatorDrivePdfInspection {
  bytes: Uint8Array;
  originalBytes: number;
  optimizedBytes: number;
  savingsBytes: number;
  savingsPercent: number;
  pageCount: number;
  optimized: boolean;
  reason: "compressed" | "no_savings" | "signed" | "interactive_form" | "color_managed" | "tagged_document" | "optimization_failed";
}

type PdfJsDocument = Awaited<ReturnType<typeof pdfjsLib.getDocument>["promise"]>;

async function openPdf(bytes: Uint8Array) {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(bytes),
    useWorkerFetch: false,
    useSystemFonts: true,
    enableXfa: false,
    stopAtErrors: true,
  });

  try {
    const document = await loadingTask.promise;
    return { loadingTask, document };
  } catch (error) {
    await loadingTask.destroy().catch(() => undefined);
    throw error;
  }
}

async function closePdf(loadingTask: ReturnType<typeof pdfjsLib.getDocument>, document: PdfJsDocument) {
  try {
    await document.cleanup();
  } catch {
    // A cleanup failure must not hide the inspection result.
  }
  try {
    await loadingTask.destroy();
  } catch {
    // PDF.js may already have destroyed the loading task.
  }
}

async function validatePdfBytes(bytes: Uint8Array, expectedPageCount?: number) {
  const { loadingTask, document } = await openPdf(bytes);
  try {
    if (!Number.isSafeInteger(document.numPages)
      || document.numPages < 1
      || document.numPages > MAX_PDF_PAGES
      || (expectedPageCount !== undefined && document.numPages !== expectedPageCount)) {
      return false;
    }

    const javascriptActions = await document.getJSActions();
    if (javascriptActions && javascriptActions.size > 0) return false;

    const attachments = await document.getAttachments();
    if (attachments && attachments.size > 0) return false;

    return true;
  } finally {
    await closePdf(loadingTask, document);
  }
}

function unchangedResult(
  input: Uint8Array,
  pageCount: number,
  reason: CreatorDrivePdfInspection["reason"],
): CreatorDrivePdfInspection {
  return {
    bytes: new Uint8Array(input),
    originalBytes: input.byteLength,
    optimizedBytes: input.byteLength,
    savingsBytes: 0,
    savingsPercent: 0,
    pageCount,
    optimized: false,
    reason,
  };
}

/**
 * Inspects untrusted PDFs and tries QPDF/mozjpeg's lossless optimization mode.
 *
 * It never enables lossy image recompression or DPI downsampling. It preserves
 * the original when the lossless result is not smaller, and skips rewriting
 * signed or interactive-form PDFs to protect their functionality.
 *
 * This is structural/content inspection, not a signature-based antivirus.
 */
export async function inspectAndOptimizeCreatorDrivePdf(
  input: Uint8Array,
): Promise<CreatorDrivePdfInspection> {
  if (input.byteLength < 8 || Buffer.from(input.subarray(0, 5)).toString("ascii") !== "%PDF-") {
    throw new Error("El archivo no contiene una cabecera PDF válida.");
  }

  const { loadingTask, document } = await openPdf(input);
  let pageCount = 0;
  let hasInteractiveForms = Boolean(document.isPureXfa);

  try {
    pageCount = document.numPages;
    if (!Number.isSafeInteger(pageCount) || pageCount < 1 || pageCount > MAX_PDF_PAGES) {
      throw new Error("El PDF debe tener entre 1 y " + MAX_PDF_PAGES + " páginas.");
    }

    const javascriptActions = await document.getJSActions();
    if (javascriptActions && javascriptActions.size > 0) {
      throw new Error("El PDF contiene acciones JavaScript activas y no se puede subir.");
    }

    const attachments = await document.getAttachments();
    if (attachments && attachments.size > 0) {
      throw new Error("El PDF contiene archivos adjuntos incrustados y no se puede subir.");
    }

    // qpdf-compress flattens AcroForm fields. Preserve a fillable document
    // instead of changing its editing behavior just to save a few bytes.
    const fieldGetter = (document as typeof document & {
      getFieldObjects?: () => Promise<Map<string, unknown[]> | null>;
    }).getFieldObjects;
    if (typeof fieldGetter === "function") {
      const fieldObjects = await fieldGetter.call(document);
      hasInteractiveForms = Boolean(fieldObjects && fieldObjects.size > 0);
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("El PDF")) throw error;
    throw new Error("No se pudo validar la estructura del PDF. Prueba con otro archivo.");
  } finally {
    await closePdf(loadingTask, document);
  }

  if (hasInteractiveForms) {
    return unchangedResult(input, pageCount, "interactive_form");
  }

  // Rewriting a digitally signed PDF invalidates its byte-range signature.
  // Leave signed source documents byte-for-byte intact.
  const inputText = Buffer.from(input).toString("latin1");
  const signaturePattern = /\/ByteRange\s*\[\s*\d+/;
  if (signaturePattern.test(inputText)) {
    return unchangedResult(input, pageCount, "signed");
  }

  // These documents rely on embedded color-management/output-intent data.
  // The optimizer's structural rewrite can remove or replace those profiles,
  // so retain these PDFs byte-for-byte to avoid any color-fidelity change.
  if (/\/ICCBased\b|\/OutputIntents\b|\/DeviceCMYK\b|pdfaid:/i.test(inputText)) {
    return unchangedResult(input, pageCount, "color_managed");
  }

  // qpdf-compress removes the PDF structure tree. Keep tagged PDFs untouched
  // so screen-reader reading order and accessibility metadata remain intact.
  if (/\/StructTreeRoot\b|\/StructParents\b/i.test(inputText)) {
    return unchangedResult(input, pageCount, "tagged_document");
  }

  try {
    const candidate = await compressPdfLosslessly(Buffer.from(input), {
      lossy: false,
      stripMetadata: false,
      stripAttachments: false,
    });
    const candidateBytes = new Uint8Array(candidate);

    // Keep the source unless lossless processing demonstrably reduces bytes.
    if (candidateBytes.byteLength >= input.byteLength) {
      return unchangedResult(input, pageCount, "no_savings");
    }

    // Re-parse the result and compare its page count before trusting it.
    const candidateIsValid = await validatePdfBytes(candidateBytes, pageCount);
    if (!candidateIsValid) {
      console.error("[CreatorDrive PDF] The lossless optimizer returned an invalid candidate; original retained.");
      return unchangedResult(input, pageCount, "optimization_failed");
    }

    const savingsBytes = input.byteLength - candidateBytes.byteLength;
    const savingsPercent = Math.round((savingsBytes / input.byteLength) * 1000) / 10;

    return {
      bytes: candidateBytes,
      originalBytes: input.byteLength,
      optimizedBytes: candidateBytes.byteLength,
      savingsBytes,
      savingsPercent,
      pageCount,
      optimized: true,
      reason: "compressed",
    };
  } catch (error) {
    console.warn(
      "[CreatorDrive PDF] Lossless optimization was unavailable for this file; validated original retained.",
      error,
    );
    return unchangedResult(input, pageCount, "optimization_failed");
  }
}
