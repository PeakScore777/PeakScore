import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const drive = readFileSync(new URL("../components/creator/CreatorDrive.tsx", import.meta.url), "utf8");

test("el visor PDF permite desplazamiento vertical en el documento y no solo en miniaturas", () => {
  assert.match(drive, /<main className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-\[#202124\]">/);
  assert.match(drive, /<iframe[\s\S]*?scrolling="yes"/);
  assert.match(drive, /scrolling="yes"[\s\S]*?tabIndex=\{0\}/);
  assert.match(drive, /style=\{\{ display: "block" \}\}/);
  assert.match(drive, /\[overscroll-behavior:contain\]/);
  assert.match(drive, /scrollbar=1/);
});
