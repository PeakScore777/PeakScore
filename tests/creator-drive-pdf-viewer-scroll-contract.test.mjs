import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const drive = readFileSync(new URL("../components/creator/CreatorDrive.tsx", import.meta.url), "utf8");
const viewer = readFileSync(new URL("../components/creator/CreatorPdfViewer.tsx", import.meta.url), "utf8");

test("solo la barra larga del documento controla todas las páginas PDF", () => {
  assert.match(drive, /const viewerScrollRef = useRef<HTMLElement>\(null\)/);
  assert.match(drive, /ref=\{viewerScrollRef\}[\s\S]*?overflow-y-auto/);
  assert.match(drive, /scrollRootRef=\{viewerScrollRef\}/);
  assert.match(viewer, /scrollRootRef: React\.RefObject<HTMLElement \| null>/);
  assert.match(viewer, /pdfjs\.getDocument\(\{ data: bytes \}\)/);
  assert.match(viewer, /Array\.from\(\{ length: pdfDocument\.numPages \}/);
  assert.match(viewer, /data-pdf-page=\{pageNumber\}/);
  assert.match(viewer, /page\.render\(/);
  assert.match(viewer, /addEventListener\("scroll", handleScroll/);
  assert.match(viewer, /removeEventListener\("scroll", handleScroll/);
  assert.match(viewer, /scrollIntoView\(\{ behavior: "smooth"/);
  assert.doesNotMatch(viewer, /overflow-auto|overflow-y-auto|overflow-scroll/);
});

test("al abrir el PDF se oculta el scroll del navegador y queda el del documento", () => {
  assert.match(drive, /body\.style\.overflow = "hidden"/);
  assert.match(drive, /root\.style\.overflow = "hidden"/);
  assert.match(drive, /body\.style\.overflow = previousBodyOverflow/);
  assert.match(drive, /root\.style\.overflow = previousRootOverflow/);
  assert.match(drive, /overflow-hidden overscroll-none bg-\[#0b0b0b\]/);
  assert.match(drive, /\[scrollbar-width:auto\]/);
  assert.match(drive, /\[&::\-webkit-scrollbar\]:w-2\.5/);
  assert.match(drive, /\[&::\-webkit-scrollbar-thumb\]:min-h-\[110px\]/);
});

test("PDF.js destruye la tarea de carga y no llama destroy en PDFDocumentProxy", () => {
  assert.match(viewer, /destroyLoadingTask = \(\) =>/);
  assert.match(viewer, /loadingTask\.destroy\(\)/);
  assert.match(viewer, /if \(destroyLoadingTask\) void destroyLoadingTask\(\)/);
  assert.doesNotMatch(viewer, /loadedDocument\.destroy\(\)/);
});
