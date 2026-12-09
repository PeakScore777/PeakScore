import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const drive = readFileSync(new URL("../components/creator/CreatorDrive.tsx", import.meta.url), "utf8");
const viewer = readFileSync(new URL("../components/creator/CreatorPdfViewer.tsx", import.meta.url), "utf8");

test("la barra vertical larga del visor controla las páginas PDF y no se crea una segunda", () => {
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
  assert.match(viewer, /scrollRootRef\.current/);
  assert.match(viewer, /scrollIntoView\(\{ behavior: "smooth"/);
  assert.doesNotMatch(viewer, /overflow-auto|overflow-y-auto|overflow-scroll/);
  assert.doesNotMatch(viewer, /ref=\{scrollRootRef\}[\s\S]*?className="[^"]*overflow-/);
});
