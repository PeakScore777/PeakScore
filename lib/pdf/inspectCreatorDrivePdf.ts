import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const workerPath = path.join(
  process.cwd(),
  "node_modules",
  "pdfjs-dist",
  "legacy",
  "build",
  "pdf.worker.mjs",
);

pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).toString();

type PdfLibSaveOptions = {
  useObjectStreams: boolean;
  addDefaultPage: boolean;
  objectsPerTick: number;
  updateFieldAppearances: boolean;
};

type PdfLibDocument = {
  save(options: PdfLibSaveOptions): Promise<Uint8Array>;
};

type PdfLibModule = {
  PDFDocument: {
    load(
      data: Uint8Array,
      options: { updateMetadata: boolean },
    ): Promise<PdfLibDocument>;
  };
};

function loadPdfLib(): PdfLibModule | null {
  try {
    // Resolve at runtime instead of creating a mandatory Turbopack import.
    // This prevents a stale local node_modules from breaking the entire app.
    const require = createRequire(import.meta.url);
    const moduleName = ["pdf", "-lib"].join("");
    const loaded = require(moduleName) as Partial<PdfLibModule>;
    return loaded.PDFDocument?.load ? loaded as PdfLibModule : null;
  } catch {
    return null;
  }
}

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
  });

  let pdf: Awaited<typeof loadingTask.promise> | null = null;
  let pageCount = 0;

  try {
    pdf = await loadingTask.promise;
    pageCount = pdf.numPages;

    if (!Number.isSafeInteger(pageCount) || pageCount < 1 || pageCount > MAX_PDF_PAGES) {
      throw new Error("El PDF debe tener entre 1 y " + MAX_PDF_PAGES + " páginas.");
    }

    const javascriptActions = await pdf.getJSActions();
    if (javascriptActions && javascriptActions.size > 0) {
      throw new Error("El PDF contiene acciones JavaScript activas y no se puede subir.");
    }

    const attachments = await pdf.getAttachments();
    if (attachments && attachments.size > 0) {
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

  const pdfLib = loadPdfLib();
  if (!pdfLib) {
    console.warn("[CreatorDrive PDF] pdf-lib no está instalado en este entorno; se conservará el PDF validado sin reescritura.");
    return {
      bytes: new Uint8Array(input),
      originalBytes: input.byteLength,
      optimizedBytes: input.byteLength,
      pageCount,
      optimized: false,
    };
  }

  try {
    const document = await pdfLib.PDFDocument.load(new Uint8Array(input), {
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
    // Some valid PDFs cannot be rewritten safely. Preserve the validated source.
    return {
      bytes: new Uint8Array(input),
      originalBytes: input.byteLength,
      optimizedBytes: input.byteLength,
      pageCount,
      optimized: false,
    };
  }
}
