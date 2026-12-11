import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const channel = read("../components/creator/CreatorChannelVideos.tsx");
const gate = read("../components/aprender/PremiumCreatorContentGate.tsx");
const driveGate = read("../app/explorador/material/[fileId]/page.tsx");
const fontRecovery = read("../components/layout/FontResumeRecovery.tsx");
const migration = read("../supabase/migrations/20261211030458_creator_public_premium_drive_material_cards.sql");
const creatorChannelGuardMigration = read("../supabase/migrations/20261211031341_creator_channel_drive_metadata_public_channel_guard.sql");

test("el canal lista metadatos seguros de materiales Drive y abre la compuerta Premium", () => {
  assert.match(channel, /get_creator_channel_drive_materials/);
  assert.match(channel, /router\.push\("\/explorador\/material\//);
  assert.match(channel, /effective_access_policy/);
  assert.doesNotMatch(channel, /\.from\("creator_drive_files"\)/);
});

test("la ruta de un PDF Premium nunca entrega el archivo original", () => {
  assert.match(driveGate, /get_creator_channel_drive_material/);
  assert.match(driveGate, /PremiumCreatorContentGate/);
  assert.match(driveGate, /canFollow=\{false\}/);
  assert.match(migration, /get_creator_channel_drive_materials/);
  assert.match(migration, /get_creator_channel_drive_material\(/);
  assert.match(creatorChannelGuardMigration, /c\.visibility in/);
  assert.match(creatorChannelGuardMigration, /c\.publication_status = 'published'/);
  assert.match(migration, /grant execute on function public\.get_creator_channel_drive_materials[\s\S]*?to authenticated/);
  assert.doesNotMatch(
    migration.slice(migration.indexOf("returns table ("), migration.indexOf("language sql")),
    /object_path|signed_url|storage_url/i,
  );
});

test("el resumen del modal Premium se vuelve a consultar al abrirlo", () => {
  assert.match(gate, /get_creator_channel_premium_summary/);
  assert.match(gate, /currentPremiumMaterialCount/);
  assert.match(gate, /currentPremiumMaterialBreakdown/);
});

test("las tipografías locales se recuperan al volver de una pestaña suspendida", () => {
  assert.match(fontRecovery, /visibilitychange/);
  assert.match(fontRecovery, /pageshow/);
  assert.match(fontRecovery, /document\.fonts\.load/);
});

test("la materia usa Gominola y el mensaje de bloqueo usa la fuente Pixel", () => {
  assert.match(gate, /\.ps-premium-subject\s*\{[\s\S]*?font-family:\s*var\(--font-name-jellybean\)/);
  assert.match(gate, /\.ps-premium-exclusive-message\s*\{[\s\S]*?font-family:\s*var\(--font-press-start\)/);
  assert.match(gate, /className="ps-premium-exclusive-message relative/);
  assert.match(gate, /className="ps-premium-subject[^"]*font-normal/);
});

test("PREMIUM usa tipografía más gominola, letras separadas y Chroma continuo", () => {
  assert.match(gate, /:global\\(\\.ps-premium-wordmark\\)\\s*\\{[\\s\\S]*?font-family:\\s*var\\(--font-name-sakura\\)/);
  assert.match(gate, /:global\\(\\.ps-premium-wordmark-text\\)/);
  assert.match(gate, /font-family: var\\(--font-name-sakura\\), var\\(--font-name-jellybean\\)/);
  assert.match(gate, /letter-spacing: \.045em/);
  assert.match(gate, /-webkit-text-stroke: 1\.25px/);
  assert.match(gate, /PREMIUM[\\s\\S]*?background-size: 100% 100%, 360% 100%/);
  assert.match(gate, /@keyframes ps-premium-chroma-flow[\\s\\S]*?100% 50%/);
  assert.match(gate, /@keyframes ps-premium-gummy-glow/);
  assert.doesNotMatch(gate, /"PREMIUM"\\.split\\("\\."\\)/);
  assert.match(gate, /font-family: var\\(--font-name-jellybean\\), system-ui, sans-serif/);
  assert.match(gate, /font-family: var\\(--font-press-start\\), monospace/);
});;
