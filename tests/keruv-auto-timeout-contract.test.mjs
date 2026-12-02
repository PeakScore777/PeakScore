import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [migration, escalationMigration, page, styles] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261202011000_keruv_timeout_notice_visibility_and_vote_guard.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202004500_rafael_keruv_escalation.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8"),
]);

testCase("Only the target member can read their own automatic KÉRUV timeout notice", () => {
  assert.match(migration, /create policy community_bot_messages_read_own_keruv_timeout/);
  assert.match(migration, /bot_key = 'keruv'/);
  assert.match(migration, /command_key = 'automatic_timeout'/);
  assert.match(migration, /metadata ->> 'target_user_id' = auth\.uid\(\)::text/);
  assert.match(migration, /private\.has_space_permission\(channel\.space_id, 'view_channels'\)/);
  assert.match(migration, /private\.can_view_private_community_channel/);
});

testCase("Poll votes use the same server-side send permission and reject timed-out members", () => {
  assert.match(migration, /private\.has_space_permission\(channel\.space_id, 'send_messages'\)/);
  assert.match(migration, /Poll is unavailable or participation is restricted/);
  assert.match(migration, /create or replace function public\.vote_community_message_poll/);
});

testCase("Timeout escalation writes a reversible, audited restriction and a separate KÉRUV chat notice", () => {
  assert.match(escalationMigration, /restriction_type = 'timeout'/);
  assert.match(escalationMigration, /expires_at/);
  assert.match(escalationMigration, /automated_by', 'keruv'/);
  assert.match(escalationMigration, /member_timed_out/);
  assert.match(escalationMigration, /'automatic_timeout'/);
  assert.match(escalationMigration, /founder_exempt/);
});

testCase("The member can continue reading but sees a timer and loses write actions during timeout", () => {
  assert.match(page, /get_my_community_access_status/);
  assert.match(page, /communityTimeoutRestriction/);
  assert.match(page, /KÉRUV aplicó un silencio temporal/);
  assert.match(page, /Podrás volver a escribir y reaccionar el/);
  assert.match(page, /disabled=\{activeChannel\?\.is_read_only \|\| sending \|\| isCommunityTimedOut\}/);
  assert.match(page, /isCommunityTimedOut \|\| !CHAT_REACTIONS\.includes\(reaction\)/);
  assert.match(page, /message\.commandKey\?\.startsWith\("warning_"\)/);
  assert.match(styles, /\.community-chat-rafael-warning-pill/);
  assert.match(styles, /\.community-chat-timeout-note/);
});
