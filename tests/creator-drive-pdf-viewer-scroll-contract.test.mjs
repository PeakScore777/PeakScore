import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const drive = readFileSync(new URL("../components/creator/CreatorDrive.tsx", import.meta.url), "utf8");
const viewer = readFileSync(new URL("../components/creator/CreatorPdfViewer.tsx", import.meta.url), "utf8");

test("el visor usa una lista de páginas PDF dentro de la barra vertical de la derecha", () => {
  assert.match(drive, /<CreatorPdfViewer[\s\S]*?fileUrl=\{viewerUrl\}/);
  assert.doesNotMatch(drive, /<iframe[\s\S]*?Vista previa de /);
  assert.match(viewer, /pdfjs\.getDocument\(\{ data: bytes \}\)/);
  assert.match(viewer, /Array\.from\(\{ length: pdfDocument\.numPages \}/);
  assert.match(viewer, /overflow-auto overscroll-contain/);
  assert.match(viewer, /\[scrollbar-color:#315b87_#202124\]/);
  assert.match(viewer, /data-pdf-page=\{pageNumber\}/);
  assert.match(viewer, /page\.render\(/);
  assert.match(viewer, /scrollIntoView\(\{ behavior: "smooth"/);
});
