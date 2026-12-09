import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PDFDocument } from "pdf-lib";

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
  pageCount: number;
  optimized: boolean;
}

/**
 * Parses an untrusted PDF without enabling scripting/XFA, rejects malformed
 * files and embedded JavaScript/attachments, then tries an object-stream
 * rewrite. The original is retained whenever the rewrite is not smaller.
 *
 * This is a local PDF safety inspection, not a signature-based antivirus.
 */
export async function inspectAndOptimizeCreatorDrivePdf(
  input: Uint8Array,
): Promise<CreatorDrivePdfInspection> {
  if (input.byteLength < 8 || Buffer.from(input.subarray(0, 5)).toString("ascii") !== "%PDF-") {
    throw new Error("El archivo no contiene una cabecera PDF válida.");
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(input),
    useWorkerFetch: false,
    useSystemFonts: true,
    enableXfa: false,
    stopAtErrors: true,
    isEvalSupported: false,
  });

  let pdf: Awaited<typeof loadingTask.promise> | null = null;
  let pageCount = 0;

  try {
    pdf = await loadingTask.promise;
    pageCount = pdf.numPages;

    if (!Number.isSafeInteger(pageCount) || pageCount < 1 || pageCount > MAX_PDF_PAGES) {
      throw new Error("El PDF debe tener entre 1 y " + MAX_PDF_PAGES + " páginas.");
    }

    const javascriptActions = await pdf.getJavaScript();
    if (javascriptActions && javascriptActions.length > 0) {
      throw new Error("El PDF contiene acciones JavaScript activas y no se puede subir.");
    }

    const attachments = await pdf.getAttachments();
    if (attachments && Object.keys(attachments).length > 0) {
      throw new Error("El PDF contiene archivos adjuntos incrustados y no se puede subir.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("El PDF")) throw error;
    throw new Error("No se pudo validar la estructura del PDF. Prueba con otro archivo.");
  } finally {
    if (pdf) {
      try {
        await pdf.cleanup();
      } catch {
        // A cleanup failure must not hide the inspection result.
      }
    }
    try {
      await loadingTask.destroy();
    } catch {
      // PDF.js may already have destroyed the loading task.
    }
  }

  try {
    const document = await PDFDocument.load(new Uint8Array(input), {
      updateMetadata: false,
    });
    const rewritten = await document.save({
      useObjectStreams: true,
      addDefaultPage: false,
      objectsPerTick: 50,
      updateFieldAppearances: false,
    });
    const optimized = rewritten.byteLength < input.byteLength;
    const output = optimized ? new Uint8Array(rewritten) : new Uint8Array(input);

    return {
      bytes: output,
      originalBytes: input.byteLength,
      optimizedBytes: output.byteLength,
      pageCount,
      optimized,
    };
  } catch {
    // Some valid PDFs cannot be rewritten safely by pdf-lib. Keep the original
    // only after PDF.js has parsed it and the active-content checks have passed.
    return {
      bytes: new Uint8Array(input),
      originalBytes: input.byteLength,
      optimizedBytes: input.byteLength,
      pageCount,
      optimized: false,
    };
  }
}
