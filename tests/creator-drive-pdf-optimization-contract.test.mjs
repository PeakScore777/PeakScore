import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compress } from "qpdf-compress";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const inspector = read("../lib/pdf/inspectCreatorDrivePdf.ts");
const endpoint = read("../app/api/creator/drive/inspect/route.ts");
const client = read("../components/creator/CreatorDrive.tsx");
const packageJson = JSON.parse(read("../package.json"));
const preflight = read("../scripts/ensure-qpdf-compress.mjs");

test("Creator Drive usa qpdf-compress en modo lossless", () => {
  assert.match(inspector, /createRequire\(path\.join\(process\.cwd\(\), "package\.json"\)\)/);
  assert.match(inspector, /resolve\("qpdf-compress"\)/);
  assert.match(inspector, /webpackIgnore: true, turbopackIgnore: true/);
  assert.match(inspector, /await import\(.*pathToFileURL\(packageEntry\)\.href\)/);
  assert.doesNotMatch(inspector, /from "qpdf-compress"/);
  assert.match(inspector, /compressPdfLosslessly\(Buffer\.from\(input\)/);
  assert.match(inspector, /lossy:\s*false/);
  assert.match(inspector, /stripMetadata:\s*false/);
  assert.match(inspector, /stripAttachments:\s*false/);
  assert.doesNotMatch(inspector, /lossy:\s*true/);
});

test("el original se conserva cuando el resultado no pesa menos", () => {
  assert.match(inspector, /candidateBytes\.byteLength\s*>=\s*input\.byteLength/);
  assert.match(inspector, /unchangedResult\(input, pageCount, "no_savings"\)/);
  assert.match(inspector, /const savingsBytes = input\.byteLength - candidateBytes\.byteLength/);
});

test("PDF firmados y formularios rellenables no se reescriben", () => {
  assert.match(inspector, /signaturePattern/);
  assert.match(inspector, /getFieldObjects/);
  assert.match(inspector, /fieldObjects\.size > 0/);
  assert.match(inspector, /"signed"/);
  assert.match(inspector, /"interactive_form"/);
  assert.match(inspector, /"color_managed"/);
  assert.match(inspector, /OutputIntents/);
  assert.match(inspector, /DeviceCMYK/);
  assert.match(inspector, /StructTreeRoot/);
  assert.match(inspector, /"tagged_document"/);
});

test("el resultado comprimido se vuelve a validar antes de guardarlo", () => {
  assert.match(inspector, /validatePdfBytes\(candidateBytes, pageCount\)/);
  assert.match(inspector, /candidateIsValid/);
});

test("la API informa los bytes originales y el ahorro real", () => {
  assert.match(endpoint, /X-PDF-Original-Bytes/);
  assert.match(endpoint, /X-PDF-Prepared-Bytes/);
  assert.match(endpoint, /X-PDF-Savings-Bytes/);
  assert.match(endpoint, /X-PDF-Savings-Percent/);
});

test("el panel distingue una reducción real de un PDF ya optimizado", () => {
  assert.match(client, /X-PDF-Savings-Percent/);
  assert.match(client, /X-PDF-Optimization-Reason/);
  assert.match(client, /No hubo ahorro sin pérdida/);
  assert.match(client, /perfil de color\/CMYK\/PDF-A/);
  assert.match(client, /PDF accesible\/etiquetado/);
  assert.match(client, /Sin pérdida:/);
});

test("si falla la optimización opcional, el PDF original sigue subiéndose sin aviso", () => {
  assert.ok(client.includes('const optimizationFailed = optimizationReason === "optimization_failed"'));
  assert.ok(client.includes('setUploadCompressionSummary(optimizationFailed ? "" : compressionSummary)'));
  assert.ok(client.includes('? "PDF listo para subir"'));
  assert.ok(client.includes("uploadPdfWithProgress(") && client.includes("preparedFile"));
  assert.doesNotMatch(client, /No se pudo optimizar con seguridad|Se conserva el PDF original/);
});
test("el proyecto fija Node 22 y comprueba el binario nativo antes de iniciar", () => {
  assert.equal(packageJson.engines?.node, ">=22.0.0");
  assert.equal(packageJson.dependencies?.["qpdf-compress"], "0.8.2");
  assert.equal(packageJson.scripts?.["check:qpdf"], "node scripts/ensure-qpdf-compress.mjs");
  assert.match(preflight, /qpdf_compress\.node/);
  assert.match(preflight, /diagnostic-only/);
  assert.match(preflight, /process\.exit\(0\)/);
  assert.doesNotMatch(preflight, /npm install|fetch\(/i);
  assert.match(preflight, /qpdf_compress\.node/);
});

function makeUncompressedTextPdf() {
  const prefix = "%PDF-1.4\n%PeakScore test fixture\n";
  const streamText = " ".repeat(24000) + "BT /F1 12 Tf 72 720 Td (PeakScore lossless compression test) Tj ET";
  const streamLength = Buffer.byteLength(streamText, "ascii");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + streamLength + " >>\nstream\n" + streamText + "\nendstream",
  ];

  let pdf = prefix;
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += (index + 1) + " 0 obj\n" + objects[index] + "\nendobj\n";
  }

  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += "xref\n0 6\n0000000000 65535 f \n";
  for (const offset of offsets.slice(1)) {
    pdf += String(offset).padStart(10, "0") + " 00000 n \n";
  }
  pdf += "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xrefOffset + "\n%%EOF\n";
  return Buffer.from(pdf, "ascii");
}

test("qpdf-compress reduce realmente un PDF con streams sin comprimir en modo lossless", async () => {
  const original = makeUncompressedTextPdf();
  const result = await compress(original, {
    lossy: false,
    stripMetadata: false,
    stripAttachments: false,
  });

  assert.ok(result.byteLength < original.byteLength, "el PDF de prueba debería reducirse sin pérdida");
  assert.ok(result.byteLength > 0);
  assert.ok(result.subarray(0, 5).toString("ascii") === "%PDF-");
});
