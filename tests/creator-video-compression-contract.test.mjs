import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [wizard, bridge, worker, packageJson, globalCss] = await Promise.all([
  readFile(new URL("../components/creator/CreatorCourseWizard.tsx", import.meta.url), "utf8"),
  readFile(new URL("../lib/creator/compress-video.ts", import.meta.url), "utf8"),
  readFile(new URL("../lib/creator/video-compression.worker.ts", import.meta.url), "utf8"),
  readFile(new URL("../package.json", import.meta.url), "utf8").then(JSON.parse),
  readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
]);

testCase("creator compresses a course video before it is reserved and uploaded", () => {
  const compressionIndex = wizard.indexOf("await compressCreatorVideo(videoFile");
  const uploadIndex = wizard.indexOf("file: compressed.file", compressionIndex);
  assert.notEqual(compressionIndex, -1);
  assert.ok(uploadIndex > compressionIndex);
  assert.match(wizard, /finally\s*\{\s*await compressed\.cleanup\(\)/);
});

testCase("source and final size limits are separately configurable", () => {
  assert.match(bridge, /CREATOR_VIDEO_SOURCE_LIMIT_BYTES = 1024 \* 1024 \* 1024/);
  assert.match(bridge, /Math\.min\(450, Math\.max\(15, safeValue\)\)/);
  assert.match(bridge, /NEXT_PUBLIC_CREATOR_VIDEO_MAX_MB/);
});

testCase("conversion uses a worker, WebCodecs and chunked disk output", () => {
  assert.match(bridge, /new Worker/);
  assert.match(worker, /new Input\(/);
  assert.match(worker, /new BlobSource\(file/);
  assert.match(worker, /hardwareAcceleration: "prefer-hardware"/);
  assert.match(worker, /new StreamTarget\(/);
  assert.match(worker, /chunkSize: 4 \* 1024 \* 1024/);
  assert.match(worker, /conversion\.isValid/);
  assert.match(worker, /conversion\.onProgress/);
  assert.match(worker, /MIN_VIDEO_BITRATE/);
});

testCase("resumable TUS receives the generated MP4 or WebM payload", () => {
  assert.match(wizard, /await uploadWithTus\(file, path/);
  assert.match(wizard, /file: compressed\.file/);
  assert.match(worker, /new File\(\[outputBlob\]/);
  assert.match(worker, /mimeType = "video\/webm"/);
});

testCase("the compression contract is included in npm test", () => {
  assert.equal(packageJson.scripts["test:creator-video-compression"], "node --test tests/creator-video-compression-contract.test.mjs");
  assert.match(packageJson.scripts.test, /npm run test:creator-video-compression/);
});


testCase("signed resumable uploads include the user's JWT and path-bound signature", () => {
  assert.ok(wizard.includes('authorization: `Bearer ${accessToken}`'));
  assert.ok(wizard.includes('"x-signature": token'));
  assert.ok(wizard.includes("supabase.auth.getSession()"));
});

testCase("course review removes access badges and provides a seekable optimized preview", () => {
  const reviewStart = wizard.indexOf("{step === visibilityStep && (");
  const progressStart = wizard.indexOf("const modalNextDisabled", reviewStart);
  const review = wizard.slice(reviewStart, progressStart);
  assert.notEqual(reviewStart, -1);
  assert.ok(!review.includes("Vista previa de publicación"));
  assert.ok(!review.includes("Etiqueta de acceso"));
  assert.ok(review.includes("controls"));
  assert.ok(review.includes("playsInline"));
  assert.ok(review.includes("videoPreviewUrl"));
});

testCase("rights confirmation uses a custom animated checkmark", () => {
  assert.ok(wizard.includes("checked={rightsConfirmed}"));
  assert.ok(wizard.includes("rightsConfirmed ?"));
  assert.ok(wizard.includes("<Check className="));
  assert.ok(wizard.includes("<RightsCheckAnimation checked={rightsConfirmed} />"));
  // El checkbox nativo está oculto: el foco de teclado debe verse en la tarjeta.
  assert.ok(wizard.includes("focus-within:ring-2"));
});

testCase("upload progress uses the shared accessible progress card", async () => {
  const progress = await readFile(new URL("../components/creator/CreatorUploadProgress.tsx", import.meta.url), "utf8");
  assert.match(wizard, /<CreatorUploadProgress\s+progress=\{uploadProgress\}/);
  assert.ok(progress.includes("aria-valuenow={percentage}"));
  assert.ok(progress.includes("prefers-reduced-motion: reduce"));
  assert.ok(progress.includes('role="progressbar"'));
  assert.ok(progress.includes("Math.min(100, Math.round(progress))"));
});

testCase("Creator routes use the slim navy scrollbar", () => {
  assert.ok(wizard.includes("creator-course-wizard"));
  assert.ok(globalCss.includes("html:has(.creator-course-wizard)"));
  assert.ok(globalCss.includes("scrollbar-width: thin"));
  assert.ok(globalCss.includes("width: 6px"));
  assert.ok(globalCss.includes("#193452"));
});
