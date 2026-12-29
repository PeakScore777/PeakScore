import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [migration, escalationMigration, page, styles, rafaelTimeoutMigration, timeoutGuardMigration, rafaelVisibilityMigration, messageRoute, attachmentRoute] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261202011616_keruv_timeout_notice_visibility_and_vote_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202010133_rafael_keruv_escalation.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-chat-live.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202145505_rafael_owns_automatic_timeout_notice.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202145525_community_timeout_insert_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202145624_rafael_timeout_notice_visibility.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

testCase("Only the target member and platform admin can read their own Rafael timeout notice", () => {
  assert.match(rafaelVisibilityMigration, /community_bot_messages_read_own_rafael_timeout/);
  assert.match(rafaelVisibilityMigration, /bot_key = 'rafael'/);
  assert.match(rafaelVisibilityMigration, /command_key = 'automatic_timeout'/);
  assert.ok(rafaelVisibilityMigration.includes("metadata ->> 'target_user_id' = auth.uid()::text"));
  assert.ok(rafaelVisibilityMigration.includes("private.has_space_permission(channel.space_id, 'view_channels')"));
  assert.ok(rafaelVisibilityMigration.includes("private.can_view_private_community_channel"));
  assert.match(rafaelVisibilityMigration, /command_key <> 'automatic_timeout'/);
});

testCase("Poll votes use the same server-side send permission and reject timed-out members", () => {
  assert.match(migration, /private\.has_space_permission\(channel\.space_id, 'send_messages'\)/);
  assert.match(migration, /Poll is unavailable or participation is restricted/);
  assert.match(migration, /create or replace function public\.vote_community_message_poll/);
});

testCase("RAFAEL owns the automatic timeout notice and records the audited temporary restriction", () => {
  assert.match(rafaelTimeoutMigration, /restriction_type = 'timeout'/);
  assert.match(rafaelTimeoutMigration, /expires_at/);
  assert.match(rafaelTimeoutMigration, /automated_by', 'rafael'/);
  assert.match(rafaelTimeoutMigration, /member_timed_out/);
  assert.ok(rafaelTimeoutMigration.includes("    'rafael',\n    'automatic_timeout',"));
  assert.match(rafaelTimeoutMigration, /RAFAEL aplicó el silencio/);
  assert.match(rafaelTimeoutMigration, /founder_exempt/);
  assert.match(escalationMigration, /when v_warning_count = 3 then 10/);
  assert.match(escalationMigration, /when v_warning_count = 4 then 60/);
  assert.match(escalationMigration, /else 1440/);
});

testCase("The member can continue reading but sees a timer and loses write actions during timeout", () => {
  assert.match(page, /get_my_community_access_status/);
  assert.match(page, /communityTimeoutRestriction/);
  assert.match(page, /Silencio temporal/);
  assert.match(page, /className="community-chat-timeout-expiry"/);
  assert.match(page, /formatCommunityTimeoutCountdown/);
  assert.ok(page.includes("setInterval(tick, 1000)"));
  assert.match(page, /community-chat-timeout-countdown/);
  assert.match(page, /row.bot_key === "rafael" && row.command_key === "automatic_timeout"/);
  assert.match(page, /const isCommunityInteractionBlocked = isCommunityTimedOut \|\| isCommunityRaidHeld \|\| isCommunityMiguelUrgentHeld/);
  assert.match(page, /disabled=\{!canWriteActiveChannel \|\| sending \|\| isCommunityInteractionBlocked\}/);
  assert.match(page, /isCommunityInteractionBlocked \|\| !CHAT_REACTIONS\.includes\(reaction\)/);
  assert.match(page, /message\.commandKey\?\.startsWith\("warning_"\)/);
  assert.match(styles, /\.community-chat-rafael-warning-pill/);
  assert.match(styles, /\.community-chat-timeout-note/);
});


testCase("The timeout panel uses premium black graphite without status dots or colored rails", () => {
  const start = page.indexOf('<section className="community-chat-timeout-note"');
  const end = page.indexOf('</section>', start);
  assert.ok(start >= 0 && end > start);
  const panel = page.slice(start, end);
  assert.match(panel, /Silencio temporal/);
  assert.match(panel, /TIEMPO RESTANTE/);
  assert.match(panel, /community-chat-timeout-expiry/);
  assert.match(panel, /Puedes seguir leyendo/);
  assert.doesNotMatch(panel, /ShieldCheck|<svg|<Image|[🔒🔇⚠️🛡️]/u);
  const timeoutStyleStart = styles.indexOf("/* Premium monochrome timeout panel:");
  const timeoutStyleEnd = styles.indexOf("@media (max-width:620px)", timeoutStyleStart);
  assert.ok(timeoutStyleStart >= 0 && timeoutStyleEnd > timeoutStyleStart);
  const timeoutStyles = styles.slice(timeoutStyleStart, timeoutStyleEnd);
  assert.match(timeoutStyles, /font-family:ui-monospace/);
  assert.doesNotMatch(panel, /MEDIDA ACTIVA|RAFAEL \/ MODERACIÓN/);
  assert.doesNotMatch(timeoutStyles, /border-left|#8fce69|#a9df83|#d99f68|#f0ba79/);
  assert.match(timeoutStyles, /#1b1c1f/);
  assert.match(timeoutStyles, /#111214/);
  assert.match(timeoutStyles, /#303236/);
});

testCase("The timeout notice floats over the chat without a grey composer backdrop", () => {
  assert.match(page, /community-chat-composer-wrap-muted/);
  assert.match(page, /isCommunityInteractionBlocked && communityWriteHoldExpiresAt/);
  assert.match(styles, /\.community-chat-composer-wrap-muted\s*\{[\s\S]*?background:transparent!important/);
  assert.match(styles, /\.community-chat-composer-wrap-muted\s*\.community-chat-timeout-note\s*\{[\s\S]*?position:absolute!important/);
  assert.match(styles, /bottom:calc\(100% \+ 10px\)!important/);
  assert.match(styles, /z-index:20!important/);
  assert.match(styles, /@media \(max-width:680px\)[\s\S]*?community-chat-composer-wrap-muted[\s\S]*?left:10px!important/);
});

testCase("The database rejects direct message, comment and reaction inserts during an active timeout", () => {
  assert.match(timeoutGuardMigration, /community_messages_00_timeout_guard/);
  assert.match(timeoutGuardMigration, /community_reactions_00_timeout_guard/);
  assert.match(timeoutGuardMigration, /community_comments_00_timeout_guard/);
  assert.ok(timeoutGuardMigration.includes("private.is_community_timed_out()"));
  assert.match(timeoutGuardMigration, /COMMUNITY_TIMEOUT_ACTIVE/);
});

testCase("Message and image APIs reject active timeouts and return the exact expiry for the live countdown", () => {
  assert.match(messageRoute, /get_my_community_access_status/);
  assert.match(messageRoute, /COMMUNITY_TIMEOUT_ACTIVE/);
  assert.match(messageRoute, /423/);
  assert.match(messageRoute, /timeout:\s*\{/);
  assert.match(messageRoute, /expires_at: status\.expires_at/);
  assert.match(attachmentRoute, /get_my_community_access_status/);
  assert.match(attachmentRoute, /COMMUNITY_TIMEOUT_ACTIVE/);
  assert.match(attachmentRoute, /423/);
  assert.match(attachmentRoute, /timeout:\s*\{/);
  assert.match(attachmentRoute, /expires_at: status\.expires_at/);
});

testCase("A 423 during send immediately activates Rafael's local timeout state without restoring uploads", () => {
  assert.match(page, /activateTimeoutFromResponse\(payload\.timeout\)/);
  assert.match(page, /timeoutActivatedDuringSend/);
  assert.match(page, /submittedFile && !attachmentAcceptedByServer && !timeoutActivatedDuringSend/);
  assert.match(page, /submittedReply && !timeoutActivatedDuringSend/);
});

testCase("The countdown remains visible in tabular seconds and disables attachments while muted", () => {
  assert.match(page, /formatCommunityTimeoutCountdown/);
  assert.match(page, /communityTimeoutRemainingSeconds/);
  assert.ok(page.includes("disabled={isCommunityInteractionBlocked}"));
  assert.match(page, /Participación pausada/);
  assert.match(styles, /community-chat-timeout-countdown/);
});
