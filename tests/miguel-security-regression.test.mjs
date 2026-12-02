import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [phaseTwo, phaseOne, concurrency, messageRoute, attachmentRoute, page, panel, panelCss, keruvGemini, deleteHardening] =
  await Promise.all([
    readFile(new URL("../supabase/migrations/20261202180000_miguel_phase_two_security_controls.sql", import.meta.url), "utf8"),
    readFile(new URL("../supabase/migrations/20261202170000_miguel_raid_guardian.sql", import.meta.url), "utf8"),
    readFile(new URL("../supabase/migrations/20261202170500_miguel_raid_concurrency_and_edit_guard.sql", import.meta.url), "utf8"),
    readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/community/MiguelSecurityPanel.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/community/MiguelSecurityPanel.module.css", import.meta.url), "utf8"),
    readFile(new URL("../lib/community/keruv-gemini.ts", import.meta.url), "utf8"),
    readFile(new URL("../supabase/migrations/20261202190000_community_content_delete_rls_hardening.sql", import.meta.url), "utf8"),
  ]);

test("Miguel panel fits the viewport and scrolls internally with a visible sticky header", () => {
  assert.match(panelCss, /z-index:\s*5000/);
  assert.match(panelCss, /width:\s*min\(760px/);
  assert.match(panelCss, /max-height:\s*min\(900px, calc\(100dvh - 32px\)\)/);
  assert.match(panelCss, /\.backdrop\s*\{[\s\S]*?z-index:\s*5000/);
  assert.match(panelCss, /@media \(max-width: 700px\)/);
  assert.match(panelCss, /\.header\s*\{[\s\S]*?position:\s*sticky/);
  assert.match(panelCss, /\.body\s*\{[\s\S]*?overflow-y:\s*auto/);
});

test("High-severity threats are blocked before persistence and recorded once for urgent response", () => {
  assert.match(phaseTwo, /private\.miguel_prevent_high_severity_threat\(\)/);
  assert.match(phaseTwo, /private\.rafael_classify_community_message\(v_classification_text\)/);
  assert.match(phaseTwo, /if v_category = 'threat' and v_severity = 'high' then/);
  assert.match(phaseTwo, /private\.keruv_record_blocked_attempt\([\s\S]*?'threat'/);
  assert.match(phaseTwo, /after insert on private\.community_guardian_warning_events/);
  assert.match(phaseTwo, /private\.miguel_respond_to_urgent_safety_event\(\)/);
  assert.match(phaseTwo, /create trigger community_messages_02_miguel_high_threat_guard/);
  assert.match(phaseTwo, /create trigger community_comments_02_miguel_high_threat_guard/);
});

test("A high-severity warning does not publish a stale no-timeout statement", () => {
  const start = phaseTwo.indexOf("create or replace function private.miguel_align_rafael_urgent_notice()");
  assert.ok(start >= 0);
  const end = phaseTwo.indexOf("revoke all on function private.miguel_align_rafael_urgent_notice()", start);
  assert.ok(end > start);
  const alignment = phaseTwo.slice(start, end);
  assert.match(alignment, /MIGUEL aplicó una contención temporal y reversible/);
  assert.doesNotMatch(alignment, /MIGUEL puede activar una contención/);
});

test("The 3-strike moderator does not turn every severe threat into a moderate-strike count", () => {
  const start = phaseTwo.indexOf("create or replace function private.miguel_respond_to_urgent_safety_event()");
  const urgent = phaseTwo.slice(start, phaseTwo.indexOf("create or replace function private.enforce_miguel_global_hold()", start));
  assert.match(urgent, /new\.category = 'threat' and new\.severity = 'high'/);
  assert.match(urgent, /duration_minutes/);
  assert.match(urgent, /'scope', 'global_community_only'/);
  assert.match(urgent, /Never bans or kicks/);
});

test("Urgent containment blocks messages, message edits, comments, reactions and poll votes", () => {
  assert.match(phaseTwo, /before insert or update of body on public\.community_messages/);
  assert.match(phaseTwo, /before insert or update of body on public\.community_message_comments/);
  assert.match(phaseTwo, /before insert on public\.community_reactions/);
  assert.match(phaseTwo, /before insert on public\.community_message_poll_votes/);
});

test("PreICFES remains outside global urgent-containment scope", () => {
  assert.match(phaseTwo, /if not v_global_channel then\s+return new/);
  assert.match(phaseTwo, /channel\.space_id = '00000000-0000-4000-8000-000000000001'::uuid/);
  assert.match(phaseTwo, /or channel\.space_id is null/);
});

test("New account raid controls remain race-safe and scoped", () => {
  assert.match(phaseOne, /pg_advisory_xact_lock/);
  assert.match(phaseOne, /v_join_count < 8/);
  assert.match(concurrency, /before insert or update of body on public\.community_messages/i);
  assert.match(phaseOne, /MIGUEL_RAID_NEW_MEMBER_HOLD/);
});

test("The Founder panel remains visible only to the Founder and surfaces active controls", () => {
  assert.match(page, /isFounder && <MiguelSecurityPanel\/>/);
  assert.match(panel, /activeUrgentAction/);
  assert.match(panel, /hasActiveSecurityAction/);
  assert.match(panel, /ESTADO NO VERIFICADO/);
});


test("The Founder can enroll and verify a TOTP second factor inside Miguel's security center", () => {
  assert.match(panel, /supabase\\.auth\\.mfa\\.listFactors\\(\\)/);
  assert.match(panel, /supabase\\.auth\\.mfa\\.enroll\\(/);
  assert.match(panel, /supabase\\.auth\\.mfa\\.challenge\\(/);
  assert.match(panel, /supabase\\.auth\\.mfa\\.verify\\(/);
  assert.match(panel, /getAuthenticatorAssuranceLevel\\(\\)/);
  assert.match(panel, /Autenticación en dos pasos/);
  assert.match(panel, /AAL2/);
});

test("MFA enrollment secret stays in the Founder panel and is not sent to a PeakScore API route", () => {
  assert.match(panel, /mfaSetup\\.secret/);
  assert.match(panel, /mfaSetup\\.qrCode/);
  assert.doesNotMatch(panel, /fetch\\([^)]*mfaSetup\\.secret/);
  assert.match(panel, /setMfaSetup\\(null\\)/);
});


test("Community attachment throttling happens before any Gemini moderation request", () => {
  const limiter = attachmentRoute.indexOf("consume_community_attachment_rate_limit");
  const gemini = attachmentRoute.indexOf("const keruvReview = await moderateKeruvMessageWithGemini");
  const permission = attachmentRoute.indexOf('const { data: mayAttach');
  assert.ok(permission >= 0 && limiter > permission && gemini > limiter,
    "attachment permission and hourly throttle must run before Gemini moderation");
  assert.match(attachmentRoute, /Retry-After.*3600/);
});


test("KÉRUV applies an atomic per-user Gemini budget before consuming the shared project budget", () => {
  assert.match(phaseTwo, /create or replace function public\\.consume_keruv_user_moderation_budget\\(p_user_id uuid\\)/);
  assert.match(phaseTwo, /v_minute_count > 3/);
  assert.match(phaseTwo, /v_day_count <= 20/);
  assert.match(phaseTwo, /least\\(current_limit\\.action_count \\+ 1, 4\\)/);
  assert.match(phaseTwo, /least\\(current_limit\\.action_count \\+ 1, 21\\)/);
  assert.match(phaseTwo, /revoke all on function public\\.consume_keruv_user_moderation_budget\\(uuid\\)[\\s\\S]*?from public, anon, authenticated/);
  assert.match(phaseTwo, /grant execute on function public\\.consume_keruv_user_moderation_budget\\(uuid\\)[\\s\\S]*?to service_role/);
  assert.match(keruvGemini, /consumeUserModerationBudget\\(input\\.userId\\)/);
  assert.ok(
    keruvGemini.indexOf("if (!(await consumeUserModerationBudget(input.userId)))")
      < keruvGemini.indexOf("if (!(await consumeBudget()))"),
    "per-user quota must be consumed before the shared Gemini quota",
  );
});

test("Message and attachment endpoints stop publishing when a per-user Gemini budget is exhausted", () => {
  for (const route of [messageRoute, attachmentRoute]) {
    assert.match(route, /keruvReview\\.status === "rate_limited"/);
    assert.match(route, /status: 429/);
    assert.match(route, /"Retry-After": String\\(keruvReview\\.retryAfter\\)/);
  }
});


test("Realtime typing broadcasts require channel membership and private-channel access to read", () => {
  const start = phaseTwo.indexOf("create policy community_chat_typing_broadcast_read");
  const end = phaseTwo.indexOf("drop policy if exists community_chat_typing_broadcast_send", start);
  assert.ok(start >= 0 && end > start);
  const policy = phaseTwo.slice(start, end);
  assert.match(policy, /private\\.has_space_permission\\(channel\\.space_id, 'view_channels'\\)/);
  assert.match(policy, /not channel\\.is_private\\s+or private\\.can_view_private_community_channel\\(channel\\.space_id\\)/);
  assert.match(policy, /channel\\.is_archived/);
  assert.doesNotMatch(policy, /event = 'typing'/,
    "the SELECT authorization probe occurs on channel join, before a typing event exists");
});

test("Realtime typing events cannot impersonate another member or smuggle extra payload fields", () => {
  const start = phaseTwo.indexOf("create policy community_chat_typing_broadcast_send");
  const end = phaseTwo.indexOf("comment on policy community_chat_typing_broadcast_send", start);
  assert.ok(start >= 0 && end > start);
  const policy = phaseTwo.slice(start, end);
  assert.match(policy, /event = 'typing'/);
  assert.match(policy, /payload->>'user_id' = \\(select auth\\.uid\\(\\)\\)::text/);
  assert.match(policy, /jsonb_typeof\\(payload->'typing'\\) = 'boolean'/);
  assert.match(policy, /payload - 'user_id' - 'typing' = '\\{\\}'::jsonb/);
  assert.match(policy, /private = true/);
});


test("Global online presence uses a private channel with membership-gated read and send policies", () => {
  assert.match(page, /community-presence",\s*\{\s*config:\s*\{\s*private:\s*true,\s*presence:/);
  for (const [name,action] of [
    ["community_presence_read", "select"],
    ["community_presence_send", "insert"],
  ]) {
    const start = phaseTwo.indexOf(`create policy ${name}`);
    const end = phaseTwo.indexOf(`comment on policy ${name}`, start);
    assert.ok(start >= 0 && end > start);
    const policy = phaseTwo.slice(start, end);
    assert.match(policy, /private = true/);
    assert.match(policy, /extension = 'presence'/);
    assert.match(policy, /community-presence/);
    assert.match(policy, /private\\.is_community_enabled\\(\\)/);
    assert.match(policy, /private\\.has_space_permission\\(/);
    assert.match(policy, new RegExp(`for ${action}\\\\s`));
  }
});


test("Ordinary members cannot delete other members' messages, comments or reactions", () => {
  for (const policy of [
    "community_founder_guard_messages",
    "community_space_guard_messages",
    "community_founder_guard_comments",
    "community_space_guard_comments",
    "community_founder_guard_reactions",
    "community_space_guard_reactions",
  ]) {
    assert.match(deleteHardening, new RegExp(`drop policy if exists ${policy}\\s+on public\\.`));
  }

  for (const [table, ownPolicy, ownColumn, founderPolicy] of [
    ["community_messages", "community_messages_delete_own", "author_id", "community_founder_delete_messages"],
    ["community_message_comments", "community_comments_delete_own", "author_id", "community_founder_delete_comments"],
    ["community_reactions", "community_reactions_delete_own", "user_id", "community_founder_delete_reactions"],
  ]) {
    const ownStart = deleteHardening.indexOf(`create policy ${ownPolicy}`);
    const ownEnd = deleteHardening.indexOf(");", ownStart);
    assert.ok(ownStart >= 0 && ownEnd > ownStart);
    const own = deleteHardening.slice(ownStart, ownEnd + 2);
    assert.match(own, /for delete\\s+to authenticated/);
    assert.match(own, new RegExp(`${ownColumn} = \\\\(select auth\\\\.uid\\\\(\\\\)\\\\)`));
    assert.match(own, /private\\.has_space_permission\\(channel\\.space_id, 'view_channels'\\)/);

    const founderStart = deleteHardening.indexOf(`create policy ${founderPolicy}`);
    const founderEnd = deleteHardening.indexOf(");", founderStart);
    assert.ok(founderStart >= 0 && founderEnd > founderStart);
    const founder = deleteHardening.slice(founderStart, founderEnd + 2);
    assert.match(founder, /for delete\\s+to authenticated/);
    assert.match(founder, /private\\.is_community_founder\\(\\)/);
  }

  assert.doesNotMatch(deleteHardening, /create policy [\\s\\S]{0,240}for all/i);
});
