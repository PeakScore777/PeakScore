import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [guards, knowledgeRoute, pdfExtractor, imageSanitizer] = await Promise.all([
  readFile(new URL("../lib/security/request-guards.ts", import.meta.url), "utf8").then((text) => text.replace(/\\r\\n?/g, "\\n")),
  readFile(new URL("../app/api/admin/orby/knowledge/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\\r\\n?/g, "\\n")),
  readFile(new URL("../lib/pdf/extractPdfPages.ts", import.meta.url), "utf8").then((text) => text.replace(/\\r\\n?/g, "\\n")),
  readFile(new URL("../lib/security/sanitize-raster-image.ts", import.meta.url), "utf8").then((text) => text.replace(/\\r\\n?/g, "\\n")),
]);

testCase("request body byte ceiling is enforced while streaming", () => {
  assert.match(guards, /export async function readBodyBytesWithinLimit[\\s\\S]*?request\\.body\\.getReader\\(\\)/);
  assert.match(guards, /total \\+= value\\.byteLength[\\s\\S]*?if \\(total > maxBytes\\)[\\s\\S]*?await reader\\.cancel\\(\\)/);
  assert.match(guards, /export async function readBodyWithinLimit[\\s\\S]*?readBodyBytesWithinLimit\\(request, maxBytes\\)/);
  assert.match(guards, /export async function readFormDataWithinLimit[\\s\\S]*?readBodyBytesWithinLimit\\(request, maxBytes\\)/);
});

testCase("legacy Admin PDF importer and Orby signed-upload endpoint are removed", () => {
  assert.equal(existsSync(new URL("../app/dashboard/import-pdf/page.tsx", import.meta.url)), false);
  assert.equal(existsSync(new URL("../app/api/import.pdf/route.ts", import.meta.url)), false);
  assert.equal(existsSync(new URL("../app/api/admin/orby/knowledge/upload-url/route.ts", import.meta.url)), false);
});

testCase("Orby processed knowledge is read-only; PDF ingestion is no longer exposed", () => {
  assert.match(knowledgeRoute, /export async function GET\\(\\)/);
  assert.doesNotMatch(knowledgeRoute, /export async function POST/);
  assert.doesNotMatch(knowledgeRoute, /extractPdfPages|createSignedUploadUrl|orby_knowledge_ingest|storage\\.from\\(/);
});

testCase("PDF.js extraction disables XFA and fails closed on malformed input", () => {
  assert.match(pdfExtractor, /enableXfa:\\s*false/);
  assert.match(pdfExtractor, /stopAtErrors:\\s*true/);
  assert.match(pdfExtractor, /pdfjsLib\\.getDocument\\(/);
  assert.doesNotMatch(pdfExtractor, /enableScripting:\\s*true/);
});

testCase("community image sanitizer re-encodes raster files and fails closed if personal metadata survives", () => {
  assert.match(imageSanitizer, /loadImage\\(bytes\\)/);
  assert.match(imageSanitizer, /createCanvas\\(size\\.width, size\\.height\\)/);
  assert.match(imageSanitizer, /canvas\\.encode\\("png"\\)/);
  assert.match(imageSanitizer, /canvas\\.encode\\("jpeg", 90\\)/);
  assert.match(imageSanitizer, /canvas\\.encode\\("webp", 90\\)/);
  assert.match(imageSanitizer, /function hasPersonalMetadata[\\s\\S]*?EXIF[\\s\\S]*?XMP/);
  assert.match(imageSanitizer, /EXIF\\/GPS/);
  assert.match(imageSanitizer, /stripWebpPrivateMetadata\\(output\\)/);
  assert.match(imageSanitizer, /stripPngPrivateMetadata\\(output\\)/);
  assert.match(imageSanitizer, /stripJpegPrivateMetadata\\(output\\)/);
  assert.match(imageSanitizer, /hasPersonalMetadata\\(output, declaredMime\\)/);
  assert.match(imageSanitizer, /No se pudo procesar la imagen\\. Prueba con otra foto\\./);
  assert.doesNotMatch(imageSanitizer, /No se pudo garantizar la eliminación de metadatos privados/);
  assert.match(imageSanitizer, /\\["eXIf", "tEXt", "zTXt", "iTXt", "tIME", "iCCP"\\]/);
  assert.match(imageSanitizer, /\\["EXIF", "XMP ", "ICCP"\\]/);
});

testCase("admin image uploads bound multipart bodies before parsing", async () => {
  const [englishImage, gameImage] = await Promise.all([
    readFile(new URL("../app/api/admin/english-question-image/upload/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\\r\\n?/g, "\\n")),
    readFile(new URL("../app/api/admin/game-content/upload/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\\r\\n?/g, "\\n")),
  ]);
  assert.match(englishImage, /readFormDataWithinLimit\\(request, MAX_REQUEST_BYTES\\)/);
  assert.match(gameImage, /readFormDataWithinLimit\\(request, MAX_REQUEST_BYTES\\)/);
  assert.doesNotMatch(englishImage, /await request\\.formData\\(\\)/);
  assert.doesNotMatch(gameImage, /await request\\.formData\\(\\)/);
});
