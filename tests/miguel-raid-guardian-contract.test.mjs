import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [page, migration, messageRoute, securityRoute] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202170000_miguel_raid_guardian.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/miguel/security/route.ts", import.meta.url), "utf8"),
]);

test("Miguel remains a system guardian with the uploaded archangel artwork", () => {
  assert.match(page, /const MIGUEL_BOT_ID = "system-guardian:miguel"/);
  assert.match(page, /avatarUrl: "\/images\/community\/bots\/miguel-avatar\.png"/);
  assert.match(page, /bannerUrl: "\/images\/community\/bots\/miguel-banner\.png"/);
  assert.match(page, /miguel: \{ id: MIGUEL_BOT_ID, member: MIGUEL_BOT_MEMBER, profile: MIGUEL_BOT_PROFILE \}/);
});

test("Miguel detects bursts of recently created accounts, not ordinary established members", () => {
  assert.match(migration, /after insert on public\.community_member_profiles/);
  assert.match(migration, /users\.created_at/);
  assert.match(migration, /interval '24 hours'/);
  assert.match(migration, /joined_at >= v_now - interval '2 minutes'/);
  assert.match(migration, /if v_join_count < 8 then/);
  assert.match(migration, /interval '15 minutes'/);
  assert.match(migration, /interval '20 minutes'/);
});

test("Miguel enforces raid containment inside PostgreSQL for messages, comments and reactions", () => {
  assert.match(migration, /community_messages_00_miguel_raid_guard/);
  assert.match(migration, /community_comments_00_miguel_raid_guard/);
  assert.match(migration, /community_reactions_00_miguel_raid_guard/);
  assert.match(migration, /MIGUEL_RAID_NEW_MEMBER_HOLD/);
  assert.match(migration, /role_key in \('fundador', 'administrador', 'moderador', 'profesor', 'docente'\)/);
  assert.match(messageRoute, /MIGUEL_RAID_NEW_MEMBER_HOLD/);
  assert.match(messageRoute, /COMMUNITY_RAID_NEW_MEMBER_HOLD/);
});

test("Miguel's incident notices and security logs are Founder-private", () => {
  assert.match(migration, /private\.community_miguel_incidents/);
  assert.match(migration, /private\.is_platform_admin\(\)/);
  assert.match(migration, /bot_key in \('keruv', 'rafael', 'miguel'\)/);
  assert.match(migration, /bot_key = 'rafael'[\s\S]*?private\.has_space_permission/);
  assert.match(migration, /'MIGUEL detectó una concentración inusual/);
  assert.match(migration, /'footer', 'MIGUEL · Seguridad de PeakScore · Aviso privado para el Founder'/);
});

test("Founder can inspect or resolve a Miguel incident through authenticated server routes", () => {
  assert.match(migration, /public\.get_miguel_security_status\(\)/);
  assert.match(migration, /public\.resolve_miguel_security_incident\(/);
  assert.match(securityRoute, /export async function GET\(\)/);
  assert.match(securityRoute, /export async function POST\(request: Request\)/);
  assert.match(securityRoute, /resolve_miguel_security_incident/);
  assert.match(securityRoute, /isSameOriginMutation\(request\)/);
});

test("Miguel does not automatically kick, ban or time out members", () => {
  assert.match(migration, /'automatically_bans_members', false/);
  assert.doesNotMatch(migration, /moderate_community_member|community_member_restrictions|p_action\s*:=\s*'ban'/);
});
