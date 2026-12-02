import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [
  page,
  migration,
  concurrencyMigration,
  holdStatusMigration,
  auditMigration,
  detectionAuditMigration,
  messageRoute,
  attachmentRoute,
  securityRoute,
  miguelCommandsRoute,
  chatStyles,
] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202170000_miguel_raid_guardian.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202170500_miguel_raid_concurrency_and_edit_guard.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202171000_miguel_new_account_hold_status.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202172000_miguel_resolution_audit.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202173500_miguel_incident_detection_audit.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/miguel/security/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/miguel/commands/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8"),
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


test("Miguel serializes concurrent signup bursts and prevents message-edit bypasses", () => {
  assert.match(concurrencyMigration, /pg_advisory_xact_lock/);
  assert.match(concurrencyMigration, /peakscore-community-miguel-join-raid/);
  assert.match(concurrencyMigration, /before insert or update of body on public\.community_messages/i);
  assert.match(concurrencyMigration, /private\.miguel_guard_new_member_activity\(\)/);
});

test("Miguel exposes only the current account's own temporary hold state", () => {
  assert.match(holdStatusMigration, /v_user_id uuid := auth\.uid\(\)/);
  assert.match(holdStatusMigration, /users\.created_at/);
  assert.match(holdStatusMigration, /interval '20 minutes'/);
  assert.match(holdStatusMigration, /'active', v_expires_at is not null/);
  assert.match(holdStatusMigration, /grant execute on function public\.get_my_miguel_raid_hold\(\)\s+to authenticated/i);
});

test("Incident detection and Founder resolution are recorded in the private security audit", () => {
  assert.match(detectionAuditMigration, /security_incident_detected/);
  assert.match(detectionAuditMigration, /after insert on private\.community_miguel_incidents/);
  assert.match(detectionAuditMigration, /automated_by', 'miguel'/);
  assert.match(auditMigration, /security_incident_resolved/);
  assert.match(auditMigration, /insert into private\.community_security_audit/);
  assert.match(auditMigration, /actor_user_id, target_user_id, action_key, reason, details/);
  assert.match(auditMigration, /private\.is_platform_admin\(\)/);
});

test("Miguel command console is Founder-only, and incident resolution stays on the authenticated server route", () => {
  assert.doesNotMatch(page, /MiguelSecurityPanel/);
  assert.match(page, /setComposerDraftNow\("\/miguel help"\)/);
  assert.match(page, /\/api\/community\/miguel\/commands/);
  assert.match(page, /getCommunityGuardianByKey\(payload\.message\.bot_key\)/);
  assert.match(miguelCommandsRoute, /is_current_platform_admin/);
  assert.match(miguelCommandsRoute, /Los comandos de MIGUEL están reservados exclusivamente al Founder/);
  assert.match(miguelCommandsRoute, /get_miguel_security_status/);
  assert.match(securityRoute, /export async function GET\(\)/);
  assert.match(securityRoute, /export async function POST\(request: Request\)/);
  assert.match(securityRoute, /resolve_miguel_security_incident/);
  assert.match(securityRoute, /resolve_miguel_urgent_hold/);
  assert.match(securityRoute, /isSameOriginMutation\(request\)/);
  assert.match(auditMigration, /security_incident_resolved/);
});

test("Miguel hold state reaches the chat, attachments, reactions and message editor", () => {
  assert.match(page, /supabase\.rpc\("get_my_miguel_raid_hold"\)/);
  assert.match(page, /isCommunityInteractionBlocked/);
  assert.match(page, /Protección temporal de MIGUEL/);
  assert.match(page, /communityWriteHoldRemainingSeconds/);
  assert.match(page, /disabled=\{activeChannel\?\.is_read_only \|\| sending \|\| isCommunityInteractionBlocked\}/);
  assert.match(messageRoute, /COMMUNITY_RAID_NEW_MEMBER_HOLD/);
  assert.match(attachmentRoute, /COMMUNITY_RAID_NEW_MEMBER_HOLD/);
  assert.match(attachmentRoute, /MIGUEL_RAID_NEW_MEMBER_HOLD/);
});

test("Miguel's security alerts use the premium security embed style and command-only dashboard reports no automatic bans", () => {
  assert.match(page, /tone\?: "success" \| "info" \| "warning" \| "security"/);
  assert.match(page, /botKey !== "rafael" && message\.botKey !== "keruv"/);
  assert.match(chatStyles, /community-chat-bot-embed\.is-security/);
  assert.match(miguelCommandsRoute, /No realiza baneos ni expulsiones automáticas/);
});

test("Miguel protects poll votes through the scoped database trigger, including SECURITY DEFINER RPC inserts", () => {
  assert.match(migration, /community_poll_votes_00_miguel_raid_guard/);
  assert.match(migration, /tg_table_name = 'community_message_poll_votes'/);
  assert.match(migration, /channel\.space_id is null/);
  assert.match(migration, /MIGUEL_RAID_NEW_MEMBER_HOLD/);
  assert.match(page, /voteError\.message\.includes\("MIGUEL_RAID_NEW_MEMBER_HOLD"\)/);
  assert.match(page, /await refreshMiguelRaidHold\(\)/);
});


test("Miguel's temporary hold is scoped to the global community and does not lock private classes", () => {
  assert.match(migration, /channel\.space_id is null/);
  assert.match(migration, /community_poll_votes_00_miguel_raid_guard/);
  assert.match(migration, /tg_table_name = 'community_message_poll_votes'/);
  assert.match(attachmentRoute, /targetChannel\.space_id === null/);
  assert.match(page, /activeSpace\?\.space_type === "preicfes"/);
});

test("Miguel stops bypasses through edits, image uploads, replies, reactions and poll votes", () => {
  assert.match(concurrencyMigration, /before insert or update of body on public\.community_messages/i);
  assert.match(migration, /community_comments_00_miguel_raid_guard/);
  assert.match(migration, /community_reactions_00_miguel_raid_guard/);
  assert.match(migration, /community_poll_votes_00_miguel_raid_guard/);
  assert.match(attachmentRoute, /get_my_miguel_raid_hold/);
  assert.match(page, /disabled=\{voting \|\| isCommunityInteractionBlocked\}/);
  assert.match(page, /disabled=\{activeChannel\?\.is_read_only \|\| sending \|\| isCommunityInteractionBlocked\}/);
});

test("Only an affected member sees their own live hold countdown; Founder inspects incidents through the command console", () => {
  assert.match(holdStatusMigration, /v_user_id uuid := auth\.uid\(\)/);
  assert.match(page, /isCommunityRaidHeld/);
  assert.match(page, /communityWriteHoldRemainingSeconds/);
  assert.match(page, /Protección temporal de MIGUEL/);
  assert.doesNotMatch(page, /MiguelSecurityPanel/);
  assert.match(miguelCommandsRoute, /\/miguel incidentes/);
  assert.match(securityRoute, /resolve_miguel_security_incident/);
  assert.match(auditMigration, /security_incident_resolved/);
});

test("Miguel never reports normal surveillance when the security status cannot be verified", () => {
  assert.match(securityRoute, /error.code === "42883" \|\| error.code === "PGRST202"/);
  assert.match(securityRoute, /MIGUEL_NOT_DEPLOYED/);
  assert.match(securityRoute, /No podemos confirmar que sus defensas automáticas estén activas/);
  assert.match(miguelCommandsRoute, /statusUnavailableMessage/);
  assert.match(miguelCommandsRoute, /No voy a mostrar una señal verde/);
  assert.match(miguelCommandsRoute, /MIGUEL nunca informa vigilancia normal cuando no puede comprobarla/);
});


  assert.match(securityRoute, /error\.code === "42883" \|\| error\.code === "PGRST202"/);
  assert.match(securityRoute, /MIGUEL_NOT_DEPLOYED/);
  assert.match(securityRoute, /No podemos confirmar que sus defensas automáticas estén activas/);
  assert.match(panel, /: !status \?/);
  assert.match(panel, /ESTADO NO VERIFICADO/);
  assert.match(panel, /setStatus\(null\)/);
  assert.match(panel, /error && status/);
  assert.match(panel, /const activeUrgentAction = status\?\.recent_urgent_actions\?\.some/);
  assert.match(panel, /const activeAdminHoldCount = status\?\.active_admin_holds\?\.length/);
  assert.match(panel, /hasActiveSecurityAction = activeIncidents\.length > 0 \|\| activeUrgentAction \|\| activeAdminHoldCount > 0/);
  assert.match(panel, /ACCIÓN DE SEGURIDAD ACTIVA/);
  assert.match(panel, /hasActiveSecurityAction &&/);
});
