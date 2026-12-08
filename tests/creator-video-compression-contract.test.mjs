import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [wizard, bridge, worker, packageJson] = await Promise.all([
  readFile(new URL("../components/creator/CreatorCourseWizard.tsx", import.meta.url), "utf8"),
  readFile(new URL("../lib/creator/compress-video.ts", import.meta.url), "utf8"),
  readFile(new URL("../lib/creator/video-compression.worker.ts", import.meta.url), "utf8"),
  readFile(new URL("../package.json", import.meta.url), "utf8").then(JSON.parse),
]);

testCase("creator compresses a course video before it is reserved and uploaded", () => {
  const compressionIndex = wizard.indexOf("compressCreatorVideo(chapter.file");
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
  assert.match(wizard, /new Worker/);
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
