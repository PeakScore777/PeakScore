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
  architecture,
  signupPage,
  loginPage,
  envExample,
  securityRoute,
  miguelCommandsRoute,
  rolesRoute,
  moderationRoute,
  communityPage,
  categoriesRoute,
  spacesRoute,
  spacesMembersRoute,
  brandingRoute,
  lifecycleRoute,
  rolesCatalogRoute,
  spacesModerationRoute,
  spacesAssetsRoute,
] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261203004111_miguel_phase_two_security_controls.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261203004058_miguel_raid_guardian.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261203004104_miguel_raid_concurrency_and_edit_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261203004108_miguel_resolution_audit.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261203004110_miguel_incident_detection_audit.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/channels/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityFounderStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../docs/MIGUEL-DISCORD-SECURITY-ARCHITECTURE.md", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/register/user/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/login/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../.env.example", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/miguel/security/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/miguel/commands/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/roles/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/moderation/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/categories/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/spaces/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/spaces/members/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/branding/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/lifecycle/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/roles/catalog/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/spaces/moderation/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/spaces/assets/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

test("Miguel audit constraints preserve the existing action vocabulary", () => {
  for (const migration of [resolutionMigration, detectionMigration]) {
    assert.ok(migration.includes("action_key"));
    assert.equal(
      migration.toLowerCase().includes("alter table private.community_security_audit add constraint"),
      false,
    );
  }
  // MIGUEL uses a separate private ledger with a deliberately narrow action set.
  assert.ok(phaseTwoMigration.includes("create table if not exists private.community_miguel_urgent_actions"));
  assert.ok(phaseTwoMigration.includes("'temporary_timeout_applied'"));
  assert.ok(phaseTwoMigration.includes("'already_restricted'"));
  assert.ok(phaseTwoMigration.includes("'founder_exempt'"));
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
  assert.match(phaseTwoMigration, /if v_channel_id is null then[\s\S]*?order by channel\.position asc, channel\.created_at asc/);
  assert.match(miguelCommandsRoute, /active_admin_change_incident/);
  assert.match(miguelCommandsRoute, /Cambios administrativos acelerados/);
  assert.match(miguelCommandsRoute, /No realiza baneos ni expulsiones automáticas/);
  assert.match(miguelCommandsRoute, /No realiza baneos ni expulsiones automáticas/);
});

test("Founder uses /miguel help to inspect security tools without a separate panel", () => {
  assert.ok(communityPage.includes("/api/community/miguel/commands"));
  assert.ok(communityPage.includes("/miguel help"));
  assert.ok(miguelCommandsRoute.includes("function helpEmbed()"));
  for (const command of ["/miguel help", "/miguel estado", "/miguel incidentes", "/miguel acciones", "/miguel bots", "/miguel novedades"]) {
    assert.ok(miguelCommandsRoute.includes(command));
  }
  assert.match(miguelCommandsRoute, /verifyFounder\(supabase\)/);
  assert.match(miguelCommandsRoute, /comandos de MIGUEL están reservados exclusivamente al Founder/i);
  assert.match(miguelCommandsRoute, /no ejecuta baneos, expulsiones ni cambios destructivos/);
  assert.doesNotMatch(communityPage, /MiguelSecurityPanel/);
});

test("The docs explicitly keep unsupported protections pending", () => {
  assert.match(architecture, /DM restrictions/);
  assert.match(architecture, /Invitation pause/);
  assert.match(architecture, /Conditional CAPTCHA/);
  assert.match(architecture, /Malware scanning/);
  assert.match(architecture, /applied to the connected Supabase production database/i);
  assert.match(architecture, /matching application branch/i);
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

test("High-severity RAFAEL threat events trigger an immediate reversible MIGUEL global hold", () => {
  assert.match(phaseTwoMigration, /after insert on private\.community_guardian_warning_events/);
  assert.match(phaseTwoMigration, /private\.miguel_prevent_high_severity_threat\(\)/);
  assert.match(phaseTwoMigration, /community_messages_02_miguel_high_threat_guard/);
  assert.match(phaseTwoMigration, /community_comments_02_miguel_high_threat_guard/);
  assert.match(phaseTwoMigration, /before insert or update of body, attachment_alt\s+on public\.community_messages/i);
  assert.match(phaseTwoMigration, /before insert or update of body\s+on public\.community_message_comments/i);
  assert.match(phaseTwoMigration, /private\.rafael_classify_community_message\(v_classification_text\)/);
  assert.match(phaseTwoMigration, /private\.keruv_record_blocked_attempt\([\s\S]*?'threat'/);
  assert.match(phaseTwoMigration, /v_attempt_id := case when tg_op = 'UPDATE' then gen_random_uuid\(\) else new\.id end/);
  assert.match(phaseTwoMigration, /new\.category = 'private_information'/);
  assert.match(phaseTwoMigration, /event\.category = 'private_information'/);
  assert.match(phaseTwoMigration, /category in \('threat', 'private_information'\)/);
  assert.match(phaseTwoMigration, /severity text not null check \(severity in \('high', 'moderate'\)\)/);
  assert.match(phaseTwoMigration, /'severity', new\.severity/);
  assert.match(phaseTwoMigration, /\(new\.category = 'threat' and new\.severity = 'high'\)/);
  assert.match(phaseTwoMigration, /or new\.category = 'private_information'/);
  assert.match(phaseTwoMigration, /if new\.user_id = v_founder_id then/);
  assert.match(phaseTwoMigration, /v_duration_minutes := case when v_prior_urgent_count = 0 then 60 else 1440 end/);
  assert.match(phaseTwoMigration, /interval '30 days'/);
  assert.match(phaseTwoMigration, /join public\.community_channels prior_channel/);
  assert.match(phaseTwoMigration, /prior_channel\.space_id\s*=\s*'00000000-0000-4000-8000-000000000001'::uuid/);
  assert.match(phaseTwoMigration, /community_miguel_global_holds/);
  assert.match(phaseTwoMigration, /community_miguel_urgent_actions/);
  assert.match(phaseTwoMigration, /temporary_timeout_applied/);
  assert.match(phaseTwoMigration, /already_restricted/);
  assert.match(phaseTwoMigration, /founder_exempt/);
  assert.doesNotMatch(phaseTwoMigration, /insert into private\.community_member_restrictions/i);
  assert.doesNotMatch(phaseTwoMigration, /moderate_community_member\s*\(/i);
});

test("The authenticated member can read only their own Miguel global hold", () => {
  assert.match(phaseTwoMigration, /create or replace function public\.get_my_miguel_global_hold\(\)/);
  assert.match(phaseTwoMigration, /if auth\.uid\(\) is null then/);
  assert.match(phaseTwoMigration, /where hold\.user_id = auth\.uid\(\)/);
  assert.match(phaseTwoMigration, /grant execute on function public\.get_my_miguel_global_hold\(\) to authenticated/i);
  assert.match(communityPage, /supabase\.rpc\("get_my_miguel_global_hold"\)/);
});
test("Miguel's urgent hold is enforced for global messages, edits, comments, reactions and polls only", () => {
  const globalSpaceId = "00000000-0000-4000-8000-000000000001";
  assert.match(phaseTwoMigration, /private\.enforce_miguel_global_hold\(\)/);
  assert.match(phaseTwoMigration, /community_messages_01_miguel_urgent_hold/);
  assert.match(phaseTwoMigration, /community_comments_01_miguel_urgent_hold/);
  assert.match(phaseTwoMigration, /community_reactions_01_miguel_urgent_hold/);
  assert.match(phaseTwoMigration, /community_poll_votes_01_miguel_urgent_hold/);
  assert.ok(phaseTwoMigration.includes(globalSpaceId));
  assert.match(phaseTwoMigration, /MIGUEL_URGENT_GLOBAL_HOLD/);
  assert.match(phaseTwoMigration, /private\.community_miguel_global_holds/);
  assert.match(phaseTwoMigration, /if not v_global_channel then\s+return new/);
  assert.match(phaseTwoMigration, /public\.get_my_miguel_global_hold\(\)/);
  assert.match(attachmentsRoute, /get_my_miguel_global_hold/);
  assert.match(attachmentsRoute, /MIGUEL_URGENT_GLOBAL_HOLD/);
  assert.match(messagesRoute, /MIGUEL_URGENT_GLOBAL_HOLD/);
  assert.match(communityPage, /isCommunityMiguelUrgentHeld/);
  assert.match(communityPage, /activeSpace\?\.space_type !== "preicfes"/);
  assert.match(communityPage, /Contención urgente de MIGUEL/);
});

test("KÉRUV phone-number edits are recorded for Miguel without persisting the private data", () => {
  assert.match(phaseTwoMigration, /create or replace function public\.edit_community_message\([\s\S]*?KERUV_PHONE_NUMBER[\s\S]*?keruv_record_blocked_attempt\([\s\S]*?'private_information'/);
  assert.match(phaseTwoMigration, /return '1970-01-01 00:00:00\+00'::timestamptz/);
  assert.match(communityPage, /editResultTimestamp === 0/);
  assert.match(communityPage, /KÉRUV bloqueó la edición porque contiene un número de teléfono/);
});

test("High-severity threat edits persist the Rafael warning and Miguel response without saving the edited text", () => {
  assert.match(phaseTwoMigration, /private\.rafael_classify_community_message\(p_body\)/);
  assert.match(phaseTwoMigration, /if v_category = 'threat' and v_severity = 'high' then[\s\S]*?keruv_record_blocked_attempt\([\s\S]*?gen_random_uuid\(\)[\s\S]*?'threat'/);
  assert.match(phaseTwoMigration, /return '1970-01-02 00:00:00\+00'::timestamptz/);
  assert.match(communityPage, /editResultTimestamp === 86_400_000/);
  assert.match(communityPage, /RAFAEL detectó una amenaza grave en la edición/);
});

test("Only the Founder can revoke an urgent hold, with a required audit reason", () => {
  assert.match(phaseTwoMigration, /public\.resolve_miguel_urgent_hold\(/);
  assert.match(phaseTwoMigration, /private\.is_platform_admin\(\)/);
  assert.match(phaseTwoMigration, /security_urgent_hold_resolved/);
  assert.match(phaseTwoMigration, /char_length\(v_reason\) < 3 or char_length\(v_reason\) > 500/);
  assert.match(securityRoute, /action === "resolve_urgent_hold"/);
  assert.match(securityRoute, /resolve_miguel_urgent_hold/);
  assert.match(securityRoute, /payload\.action === "resolve_urgent_hold"/);
  
  assert.match(miguelCommandsRoute, /urgent_actions_last_24_hours/);
  assert.match(miguelCommandsRoute, /recent_urgent_actions/);
  
  
  
  assert.match(communityPage, /communityMiguelUrgentHoldReason \|\|/);
  assert.match(communityPage, /setCommunityMiguelUrgentHoldReason/);
});

test("Miguel pauses only sensitive admin writes after six operations in two minutes", () => {
  assert.match(phaseTwoMigration, /community_miguel_admin_holds/);
  assert.match(phaseTwoMigration, /v_change_count < 6/);
  assert.match(phaseTwoMigration, /interval '2 minutes'/);
  assert.match(phaseTwoMigration, /v_now \+ interval '15 minutes'/);
  assert.match(phaseTwoMigration, /private\.miguel_block_admin_changes_during_incident\(\)/);
  const adminGuardStart = phaseTwoMigration.indexOf("create or replace function private.miguel_block_admin_changes_during_incident()");
  assert.ok(adminGuardStart >= 0);
  assert.match(phaseTwoMigration.slice(adminGuardStart), /pg_advisory_xact_lock\([\s\S]*?peakscore-community-miguel-admin-change-burst/);
  assert.match(phaseTwoMigration, /MIGUEL_ADMIN_ACTION_HOLD/);
  assert.match(phaseTwoMigration, /before insert on private\.community_security_audit/);
  assert.match(phaseTwoMigration, /new\.actor_user_id = \([\s\S]*?founder\.founder_user_id/);
  assert.match(phaseTwoMigration, /coalesce\(audit_event\.details ->> 'automated', 'false'\) <> 'true'/);
  assert.match(phaseTwoMigration, /active_admin_holds/);
  assert.match(miguelCommandsRoute, /active_admin_holds/);
  assert.match(miguelCommandsRoute, /Contenciones activas/);
  
  assert.match(rolesRoute, /MIGUEL_ADMIN_ACTION_HOLD/);
  assert.match(moderationRoute, /MIGUEL_ADMIN_ACTION_HOLD/);
  assert.match(channelRoute, /MIGUEL_ADMIN_ACTION_HOLD/);
});

test("Miguel emergency notices are visible only to the affected member, administrators, moderators and Founder", () => {
  assert.match(phaseOneMigration, /bot_key = 'miguel'/);
  assert.match(phaseOneMigration, /urgent_containment/);
  assert.match(phaseOneMigration, /metadata ->> 'target_user_id'/);
  assert.match(phaseOneMigration, /role_key in \('administrador', 'moderador'\)/);
  assert.match(phaseTwoMigration, /private\.miguel_align_rafael_urgent_notice\(\)/);
  assert.match(phaseTwoMigration, /community_bot_messages_02_miguel_rafael_urgent_copy/);
  assert.ok(phaseTwoMigration.includes("MIGUEL aplicó una contención temporal y reversible en PeakScore Community cuando corresponde a una amenaza grave."));
  assert.match(phaseTwoMigration, /'MIGUEL · Acción urgente automática · Sin baneo permanente'/);
});

test("All sensitive community-admin APIs explain the Miguel administrative hold", () => {
  for (const route of [rolesRoute, moderationRoute, categoriesRoute, spacesRoute, spacesMembersRoute, brandingRoute, lifecycleRoute, channelRoute, rolesCatalogRoute, spacesModerationRoute, spacesAssetsRoute]) {
    assert.match(route, /MIGUEL_ADMIN_ACTION_HOLD/);
    assert.match(route, /423/);
  }
});

test("The first threatening message can return its urgent hold after Rafael removes the row", () => {
  assert.match(messagesRoute, /urgentHoldAfterModeration/);
  assert.match(messagesRoute, /get_my_miguel_global_hold/);
  assert.match(messagesRoute, /urgentStatus\.expires_at/);
  assert.match(attachmentsRoute, /urgentHoldAfterModeration/);
  assert.match(attachmentsRoute, /urgentRpcNotDeployed/);
  assert.match(attachmentsRoute, /PGRST202/);
  assert.match(attachmentsRoute, /remove\(\[storagePath\]\)/);
  assert.match(attachmentsRoute, /urgentStatus\.expires_at/);
  assert.match(communityPage, /activateMiguelUrgentHoldFromResponse\(payload\.urgent_hold\)/);
});

test("Urgent hold countdown state is initialized after the active-space state and is scoped to PreICFES", () => {
  assert.ok(communityPage.indexOf("const [activeSpace, setActiveSpace]") < communityPage.indexOf("const isCommunityMiguelUrgentHeld"));
  assert.match(communityPage, /activeSpace\?\.space_type === "preicfes"/);
  assert.match(communityPage, /const isCommunityMiguelUrgentHeld = activeSpace\?\.space_type !== "preicfes"/);
  assert.match(communityPage, /communityMiguelUrgentHoldReason \|\|/);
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
  assert.match(phaseTwoMigration, /if v_channel_id is null then[\s\S]*?order by channel\.position asc, channel\.created_at asc/);
  assert.match(miguelCommandsRoute, /active_admin_change_incident/);
  assert.match(miguelCommandsRoute, /Cambios administrativos acelerados/);
  assert.match(miguelCommandsRoute, /No realiza baneos ni expulsiones automáticas/);
  assert.match(miguelCommandsRoute, /No realiza baneos ni expulsiones automáticas/);
});

test("Miguel command responses publish the Founder help and read-only security inventory", () => {
  assert.match(miguelCommandsRoute, /action === "help"/);
  assert.match(miguelCommandsRoute, /action === "estado"/);
  assert.match(miguelCommandsRoute, /action === "incidentes"/);
  assert.match(miguelCommandsRoute, /action === "acciones"/);
  assert.match(miguelCommandsRoute, /action === "bots"/);
  assert.match(miguelCommandsRoute, /action === "novedades"/);
  assert.match(miguelCommandsRoute, /publishBotMessage\(channelId, commandKey, responseText, metadata\)/);
  assert.match(miguelCommandsRoute, /loadSecurityStatus\(supabase\)/);
  assert.match(miguelCommandsRoute, /active_admin_holds/);
});

test("The docs explicitly keep unsupported protections pending", () => {
  assert.match(architecture, /DM restrictions/);
  assert.match(architecture, /Invitation pause/);
  assert.match(architecture, /Conditional CAPTCHA/);
  assert.match(architecture, /Malware scanning/);
  assert.match(architecture, /applied to the connected Supabase production database/i);
  assert.match(architecture, /matching application branch/i);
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

test("High-severity RAFAEL threat events trigger an immediate reversible MIGUEL global hold", () => {
  assert.match(phaseTwoMigration, /after insert on private\.community_guardian_warning_events/);
  assert.match(phaseTwoMigration, /private\.miguel_prevent_high_severity_threat\(\)/);
  assert.match(phaseTwoMigration, /community_messages_02_miguel_high_threat_guard/);
  assert.match(phaseTwoMigration, /community_comments_02_miguel_high_threat_guard/);
  assert.match(phaseTwoMigration, /before insert or update of body, attachment_alt\s+on public\.community_messages/i);
  assert.match(phaseTwoMigration, /before insert or update of body\s+on public\.community_message_comments/i);
  assert.match(phaseTwoMigration, /private\.rafael_classify_community_message\(v_classification_text\)/);
  assert.match(phaseTwoMigration, /private\.keruv_record_blocked_attempt\([\s\S]*?'threat'/);
  assert.match(phaseTwoMigration, /v_attempt_id := case when tg_op = 'UPDATE' then gen_random_uuid\(\) else new\.id end/);
  assert.match(phaseTwoMigration, /\(new\.category = 'threat' and new\.severity = 'high'\)/);
  assert.match(phaseTwoMigration, /or new\.category = 'private_information'/);
  assert.match(phaseTwoMigration, /if new\.user_id = v_founder_id then/);
  assert.match(phaseTwoMigration, /v_duration_minutes := case when v_prior_urgent_count = 0 then 60 else 1440 end/);
  assert.match(phaseTwoMigration, /interval '30 days'/);
  assert.match(phaseTwoMigration, /join public\.community_channels prior_channel/);
  assert.match(phaseTwoMigration, /prior_channel\.space_id\s*=\s*'00000000-0000-4000-8000-000000000001'::uuid/);
  assert.match(phaseTwoMigration, /community_miguel_global_holds/);
  assert.match(phaseTwoMigration, /community_miguel_urgent_actions/);
  assert.match(phaseTwoMigration, /temporary_timeout_applied/);
  assert.match(phaseTwoMigration, /already_restricted/);
  assert.match(phaseTwoMigration, /founder_exempt/);
  assert.doesNotMatch(phaseTwoMigration, /insert into private\.community_member_restrictions/i);
  assert.doesNotMatch(phaseTwoMigration, /moderate_community_member\s*\(/i);
});

test("Miguel's urgent hold is enforced for global messages, edits, comments, reactions and polls only", () => {
  const globalSpaceId = "00000000-0000-4000-8000-000000000001";
  assert.match(phaseTwoMigration, /private\.enforce_miguel_global_hold\(\)/);
  assert.match(phaseTwoMigration, /community_messages_01_miguel_urgent_hold/);
  assert.match(phaseTwoMigration, /community_comments_01_miguel_urgent_hold/);
  assert.match(phaseTwoMigration, /community_reactions_01_miguel_urgent_hold/);
  assert.match(phaseTwoMigration, /community_poll_votes_01_miguel_urgent_hold/);
  assert.ok(phaseTwoMigration.includes(globalSpaceId));
  assert.match(phaseTwoMigration, /MIGUEL_URGENT_GLOBAL_HOLD/);
  assert.match(phaseTwoMigration, /private\.community_miguel_global_holds/);
  assert.match(phaseTwoMigration, /if not v_global_channel then\s+return new/);
  assert.match(phaseTwoMigration, /public\.get_my_miguel_global_hold\(\)/);
  assert.match(attachmentsRoute, /get_my_miguel_global_hold/);
  assert.match(attachmentsRoute, /MIGUEL_URGENT_GLOBAL_HOLD/);
  assert.match(messagesRoute, /MIGUEL_URGENT_GLOBAL_HOLD/);
  assert.match(communityPage, /isCommunityMiguelUrgentHeld/);
  assert.match(communityPage, /activeSpace\?\.space_type !== "preicfes"/);
  assert.match(communityPage, /Contención urgente de MIGUEL/);
});

test("Only the Founder can revoke an urgent hold, with a required audit reason", () => {
  assert.match(phaseTwoMigration, /public\.resolve_miguel_urgent_hold\(/);
  assert.match(phaseTwoMigration, /private\.is_platform_admin\(\)/);
  assert.match(phaseTwoMigration, /security_urgent_hold_resolved/);
  assert.match(phaseTwoMigration, /char_length\(v_reason\) < 3 or char_length\(v_reason\) > 500/);
  assert.match(securityRoute, /action === "resolve_urgent_hold"/);
  assert.match(securityRoute, /resolve_miguel_urgent_hold/);
  assert.match(securityRoute, /payload\.action === "resolve_urgent_hold"/);
  
  assert.match(miguelCommandsRoute, /urgent_actions_last_24_hours/);
  assert.match(miguelCommandsRoute, /recent_urgent_actions/);
  
  
  assert.match(communityPage, /communityMiguelUrgentHoldReason \|\|/);
  assert.match(communityPage, /setCommunityMiguelUrgentHoldReason/);
});

test("Miguel pauses only sensitive admin writes after six operations in two minutes", () => {
  assert.match(phaseTwoMigration, /community_miguel_admin_holds/);
  assert.match(phaseTwoMigration, /v_change_count < 6/);
  assert.match(phaseTwoMigration, /interval '2 minutes'/);
  assert.match(phaseTwoMigration, /v_now \+ interval '15 minutes'/);
  assert.match(phaseTwoMigration, /private\.miguel_block_admin_changes_during_incident\(\)/);
  const adminGuardStart = phaseTwoMigration.indexOf("create or replace function private.miguel_block_admin_changes_during_incident()");
  assert.ok(adminGuardStart >= 0);
  assert.match(phaseTwoMigration.slice(adminGuardStart), /pg_advisory_xact_lock\([\s\S]*?peakscore-community-miguel-admin-change-burst/);
  assert.match(phaseTwoMigration, /MIGUEL_ADMIN_ACTION_HOLD/);
  assert.match(phaseTwoMigration, /before insert on private\.community_security_audit/);
  assert.match(phaseTwoMigration, /new\.actor_user_id = \([\s\S]*?founder\.founder_user_id/);
  assert.match(phaseTwoMigration, /coalesce\(audit_event\.details ->> 'automated', 'false'\) <> 'true'/);
  assert.match(phaseTwoMigration, /active_admin_holds/);
  assert.match(miguelCommandsRoute, /active_admin_holds/);
  assert.match(miguelCommandsRoute, /Contenciones activas/);
  
  assert.match(rolesRoute, /MIGUEL_ADMIN_ACTION_HOLD/);
  assert.match(moderationRoute, /MIGUEL_ADMIN_ACTION_HOLD/);
  assert.match(channelRoute, /MIGUEL_ADMIN_ACTION_HOLD/);
});

test("Miguel emergency notices are visible only to the affected member, administrators, moderators and Founder", () => {
  assert.match(phaseOneMigration, /bot_key = 'miguel'/);
  assert.match(phaseOneMigration, /urgent_containment/);
  assert.match(phaseOneMigration, /metadata ->> 'target_user_id'/);
  assert.match(phaseOneMigration, /role_key in \('administrador', 'moderador'\)/);
  assert.match(phaseTwoMigration, /'MIGUEL · Acción urgente automática · Sin baneo permanente'/);
});

test("All sensitive community-admin APIs explain the Miguel administrative hold", () => {
  for (const route of [rolesRoute, moderationRoute, categoriesRoute, spacesRoute, spacesMembersRoute, brandingRoute, lifecycleRoute, channelRoute]) {
    assert.match(route, /MIGUEL_ADMIN_ACTION_HOLD/);
    assert.match(route, /423/);
  }
});

test("The first threatening message can return its urgent hold after Rafael removes the row", () => {
  assert.match(messagesRoute, /urgentHoldAfterModeration/);
  assert.match(messagesRoute, /get_my_miguel_global_hold/);
  assert.match(messagesRoute, /urgentStatus\.expires_at/);
  assert.match(attachmentsRoute, /urgentHoldAfterModeration/);
  assert.match(attachmentsRoute, /remove\(\[storagePath\]\)/);
  assert.match(attachmentsRoute, /urgentStatus\.expires_at/);
  assert.match(communityPage, /activateMiguelUrgentHoldFromResponse\(payload\.urgent_hold\)/);
});

test("Urgent hold countdown state is initialized after the active-space state and is scoped to PreICFES", () => {
  assert.ok(communityPage.indexOf("const [activeSpace, setActiveSpace]") < communityPage.indexOf("const isCommunityMiguelUrgentHeld"));
  assert.match(communityPage, /activeSpace\?\.space_type === "preicfes"/);
  assert.match(communityPage, /const isCommunityMiguelUrgentHeld = activeSpace\?\.space_type !== "preicfes"/);
  assert.match(communityPage, /communityMiguelUrgentHoldReason \|\|/);
});
