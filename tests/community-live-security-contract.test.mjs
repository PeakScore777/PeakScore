import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [migration, livePage, socialProfiles, supabaseAdminClient, supabaseBrowserClient, packageJson, packageLock] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261121014000_harden_community_live_session_ownership_and_definer_paths.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/en-vivo/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121020000_community_independent_member_profiles.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/supabase/admin.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/supabase/browser.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../package.json", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../package-lock.json", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

testCase("live-session updates retain host ownership after the update", () => {
  assert.match(
    migration,
    /create policy community_live_sessions_update_owner_scheduled[\s\S]*?for update to authenticated[\s\S]*?using\s*\([\s\S]*?host_id\s*=\s*\(select auth\.uid\(\)\)[\s\S]*?with check\s*\([\s\S]*?host_id\s*=\s*\(select auth\.uid\(\)\)/i,
  );
  assert.match(
    migration,
    /with check\s*\([\s\S]*?role_key\s*=\s*'profesor'/i,
  );
  assert.match(
    migration,
    /host_id, status and provider_room_name remain non-updatable by clients/i,
  );
  assert.doesNotMatch(
    migration,
    /grant\s+update\s+on\s+public\.community_live_sessions/i,
  );
});

testCase("SECURITY DEFINER functions use an empty execution search path", () => {
  assert.match(
    migration,
    /alter function public\.ensure_current_user_season\(\)\s+set search_path to ''/i,
  );
  assert.match(
    migration,
    /alter function public\.sync_community_public_profile\(\)\s+set search_path to ''/i,
  );
});


testCase("live session hosts use the independent community identity, not the game profile", () => {
  assert.match(livePage, /from\("community_member_profiles"\)/);
  assert.match(livePage, /display_name,avatar_path/);
  assert.match(livePage, /community-profile-avatars/);
  assert.doesNotMatch(livePage, /community_public_profiles/);
  assert.match(livePage, /from\("profiles"\)\s*\.select\("role"\)\.eq\("id", user\.id\)/);
  assert.match(socialProfiles, /create table if not exists public\.community_member_profiles/);
});


testCase("live schedule never claims a media stream exists before a real room provider is connected", () => {
  assert.match(livePage, /Evento en curso/);
  assert.match(livePage, /Sala multimedia pendiente/);
  assert.match(livePage, /La emisión de cámara, micrófono y pantalla se activará cuando se conecte LiveKit/);
  assert.doesNotMatch(livePage, /Transmisión activa/);
  assert.doesNotMatch(livePage, /Acceso protegido/);
});


testCase("live schedule details are available without exposing provider credentials or pretending to join", () => {
  assert.match(livePage, /Ver detalles/);
  assert.match(livePage, /community-live-detail-dialog/);
  assert.match(livePage, /aria-modal="true"/);
  assert.match(livePage, /Sala multimedia todavía no habilitada/);
  assert.match(livePage, /No necesitas conceder permisos del dispositivo todavía/);
  assert.doesNotMatch(livePage, /provider_room_name|access_token|LIVEKIT_API_SECRET/);
});

testCase("Supabase service-role credentials are restricted to server-only modules", () => {
  assert.match(supabaseAdminClient, /^import "server-only";/);
  assert.match(supabaseAdminClient, /process\.env\.SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(supabaseBrowserClient, /SUPABASE_SERVICE_ROLE_KEY|service_role/i);
  assert.match(supabaseBrowserClient, /NEXT_PUBLIC_SUPABASE_ANON_KEY/);
});

testCase("cross-spawn remains pinned to the patched security release", () => {
  const app = JSON.parse(packageJson);
  const lock = JSON.parse(packageLock);
  assert.equal(app.overrides?.["cross-spawn"], "7.1.1");
  assert.equal(lock.packages?.["node_modules/cross-spawn"]?.version, "7.1.1");
});
