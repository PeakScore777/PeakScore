import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [
  phaseTwoMigration,
  phaseOneMigration,
  concurrencyMigration,
  resolutionMigration,
  detectionMigration,
  channelRoute,
  messagesRoute,
  attachmentsRoute,
  founderStudio,
  securityPanel,
  panelStyles,
  architecture,
  signupPage,
  loginPage,
  envExample,
] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261202180000_miguel_phase_two_security_controls.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202170000_miguel_raid_guardian.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202170500_miguel_raid_concurrency_and_edit_guard.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202172000_miguel_resolution_audit.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202173500_miguel_incident_detection_audit.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/channels/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../components/community/CommunityFounderStudio.tsx", import.meta.url), "utf8"),
  readFile(new URL("../components/community/MiguelSecurityPanel.tsx", import.meta.url), "utf8"),
  readFile(new URL("../components/community/MiguelSecurityPanel.module.css", import.meta.url), "utf8"),
  readFile(new URL("../docs/MIGUEL-DISCORD-SECURITY-ARCHITECTURE.md", import.meta.url), "utf8"),
  readFile(new URL("../app/register/user/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/login/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../.env.example", import.meta.url), "utf8"),
]);

test("Miguel audit constraints preserve the existing action vocabulary", () => {
  for (const migration of [resolutionMigration, detectionMigration, phaseTwoMigration]) {
    assert.match(migration, /check \(action_key ~ '\^\[a-z\]\[a-z0-9_\]\{2,63\}\$'\)/);
    assert.doesNotMatch(migration, /check \(action_key in \(/);
  }
  assert.match(architecture, /member_banned/);
  assert.match(architecture, /community_global_branding_updated/);
  assert.match(architecture, /profile_cosmetic_purchased/);
});

test("Founder can set per-channel slowmode from disabled to six hours", () => {
  assert.match(phaseTwoMigration, /add column if not exists slowmode_seconds integer not null default 0/i);
  assert.match(phaseTwoMigration, /slowmode_seconds between 0 and 21600/i);
  assert.match(phaseTwoMigration, /public\.set_community_channel_slowmode\(/);
  assert.match(phaseTwoMigration, /private\.is_community_founder\(\)/);
  assert.match(channelRoute, /set_community_channel_slowmode/);
  assert.match(channelRoute, /slowmode_seconds/);
  assert.match(founderStudio, /Modo lento del canal/);
  assert.match(founderStudio, /value=\{3600\}>1 hora/);
  assert.match(founderStudio, /value=\{21600\}>6 horas/);
});

test("Postgres enforces slowmode atomically and exempts trusted staff", () => {
  assert.match(phaseTwoMigration, /create or replace function private\.enforce_community_channel_slowmode\(\)/);
  assert.match(phaseTwoMigration, /pg_advisory_xact_lock/);
  assert.match(phaseTwoMigration, /peakscore-community-slowmode:/);
  assert.match(phaseTwoMigration, /role_key in \('fundador', 'administrador', 'moderador', 'profesor', 'docente'\)/);
  assert.match(phaseTwoMigration, /before insert on public\.community_messages/);
  assert.match(phaseTwoMigration, /COMMUNITY_CHANNEL_SLOWMODE:/);
  assert.match(messagesRoute, /retry_after_seconds/);
  assert.match(attachmentsRoute, /retry_after_seconds/);
  assert.match(messagesRoute, /status: 429|\n\s*429,/);
  assert.match(attachmentsRoute, /\n\s*429,/);
});

test("Miguel detects bursts of high-impact human admin operations without auto-punishing", () => {
  assert.match(phaseTwoMigration, /admin_change_burst/);
  assert.match(phaseTwoMigration, /v_change_count < 6/);
  assert.match(phaseTwoMigration, /interval '2 minutes'/);
  assert.match(phaseTwoMigration, /v_now \+ interval '15 minutes'/);
  assert.match(phaseTwoMigration, /coalesce\(new\.details ->> 'automated', 'false'\) = 'true'/);
  assert.match(phaseTwoMigration, /active_admin_change_incident/);
  assert.match(phaseTwoMigration, /admin_change_threshold/);
  assert.match(phaseTwoMigration, /community_security_audit_actor_created_idx/);
  assert.match(phaseTwoMigration, /security_incident_detected/);
  assert.match(phaseTwoMigration, /security_incident_resolved/);
  assert.match(securityPanel, /active_admin_change_incident/);
  assert.match(securityPanel, /Cambios administrativos/);
  assert.match(securityPanel, /No se ejecutan expulsiones ni baneos|no revierte operaciones/i);
  assert.match(securityPanel, /SIN BANEOS AUTOMÁTICOS/);
});

test("Miguel's Founder panel can select and resolve either incident type", () => {
  assert.match(securityPanel, /activeIncidents/);
  assert.match(securityPanel, /selectedIncidentId/);
  assert.match(securityPanel, /incident_key === "join_raid"/);
  assert.match(securityPanel, /incident_key === "admin_change_burst"/);
  assert.match(securityPanel, /action: "resolve"/);
  assert.match(panelStyles, /\.incidentChoices/);
  assert.match(panelStyles, /\.incidentChoiceActive/);
});

test("The docs explicitly keep unsupported protections pending", () => {
  assert.match(architecture, /DM restrictions/);
  assert.match(architecture, /Invitation pause/);
  assert.match(architecture, /Conditional CAPTCHA/);
  assert.match(architecture, /Malware scanning/);
  assert.match(architecture, /not active in\s+the connected production database/i);
  assert.match(architecture, /PreICFES/);
});

test("Password registration and login keep the existing Turnstile challenge wired to Supabase Auth", () => {
  for (const page of [signupPage, loginPage]) {
    assert.match(page, /@marsidev\/react-turnstile/);
    assert.match(page, /NEXT_PUBLIC_TURNSTILE_SITE_KEY/);
    assert.match(page, /captchaToken/);
  }
  assert.match(signupPage, /supabase\.auth\.signUp/);
  assert.match(signupPage, /supabase\.auth\.resend/);
  assert.match(loginPage, /supabase\.auth\.signInWithPassword/);
  assert.match(envExample, /NEXT_PUBLIC_TURNSTILE_SITE_KEY=/);
  assert.match(architecture, /Google OAuth signup\/login handlers do not pass/);
});

test("Miguel applies raid protection to PeakScore Community's explicit global space ID", () => {
  const globalSpaceId = "00000000-0000-4000-8000-000000000001";
  assert.ok(phaseOneMigration.includes(globalSpaceId));
  assert.ok(concurrencyMigration.includes(globalSpaceId));
  assert.match(phaseOneMigration, /channel\.space_id\s*=\s*'00000000-0000-4000-8000-000000000001'::uuid[\s\S]*?or channel\.space_id is null/);
  assert.match(concurrencyMigration, /channel\.space_id\s*=\s*'00000000-0000-4000-8000-000000000001'::uuid[\s\S]*?or channel\.space_id is null/);
  assert.match(attachmentsRoute, /targetChannel\.space_id\s*===\s*"00000000-0000-4000-8000-000000000001"/);
});
