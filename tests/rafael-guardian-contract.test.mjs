import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [page, guardMigration, queueMigration, reviewRoute] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201210000_rafael_community_conduct_guard.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201211000_rafael_review_queue_access.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/api/admin/community/rafael-review-queue/route.ts", import.meta.url), "utf8"),
]);

testCase("Rafael is a read-only system guardian with the committed avatar and video banner", () => {
  assert.match(page, /const RAFAEL_BOT_ID = "system-guardian:rafael"/);
  assert.match(page, /avatar_url: "\/images\/bots\/rafael-avatar\.webp"/);
  assert.match(page, /bannerUrl: "\/images\/bots\/rafael-banner\.mp4"/);
  assert.match(page, /bannerType: "video"/);
  assert.match(page, /\[\.\.\.memberRows, KERUV_BOT_MEMBER, RAFAEL_BOT_MEMBER\]/);
  assert.match(page, /\[RAFAEL_BOT_ID, RAFAEL_BOT_PROFILE\]/);
  assert.match(page, /if \(systemGuardian\)/);
  assert.doesNotMatch(page, /communityKeruvMetadata/);
});

testCase("Each guardian uses its own avatar in desktop and mobile rosters", () => {
  assert.equal((page.match(/<Image src=\{member\.avatar_url \?\? COMMUNITY_ROLE_ICON_PATHS\.bot\}/g) ?? []).length, 2);
  assert.doesNotMatch(page, /src="\/images\/bots\/keruv-avatar\.webp"/);
  assert.match(page, /avatarUrl: "\/images\/bots\/rafael-avatar\.webp"/);
});

testCase("Guardian badges use the author-specific avatar instead of KERUV's fallback", () => {
  assert.equal((page.match(/message\.author\?\.avatar_url \?\? COMMUNITY_ROLE_ICON_PATHS\.bot/g) ?? []).length, 2);
  assert.match(page, /selectedCommunityProfile\.avatarUrl \?\? COMMUNITY_ROLE_ICON_PATHS\.bot/);
});

testCase("Rafael warns on narrowly defined direct attacks and explicit threats after message insert", () => {
  assert.match(guardMigration, /create or replace function private\.rafael_guard_community_message\(\)/);
  assert.match(guardMigration, /after insert on public\.community_messages/i);
  assert.match(guardMigration, /te voy a matar/);
  assert.match(guardMigration, /hijo de puta/);
  assert.match(guardMigration, /warning_.*v_category/s);
  assert.match(guardMigration, /insert into public\.community_bot_messages/);
  assert.match(guardMigration, /'rafael'/);
});

testCase("Rafael never bans or times out automatically and stores no original message body in its private ledger", () => {
  assert.doesNotMatch(guardMigration, /moderate_community_member\s*\(/i);
  assert.doesNotMatch(guardMigration, /p_action\s*:=\s*['"](?:ban|timeout)/i);
  assert.match(guardMigration, /create table if not exists private\.community_guardian_warning_events/);
  assert.match(guardMigration, /message_id, user_id, channel_id, category, severity/);
  assert.doesNotMatch(guardMigration, /community_guardian_warning_events\s*\([\s\S]{0,250}body\s*,/i);
  assert.match(guardMigration, /warning_count >= 3/);
  assert.match(guardMigration, /interval '30 days'/);
  assert.match(guardMigration, /RAFAEL no aplica baneos automáticamente/);
});

testCase("Rafael public warnings are readable only by channel-authorized members; Keruv stays Founder-private", () => {
  assert.match(guardMigration, /bot_key = 'rafael'/);
  assert.match(guardMigration, /private\.has_space_permission\(channel\.space_id, 'view_channels'\)/);
  assert.match(guardMigration, /private\.can_view_private_community_channel\(channel\.space_id\)/);
  assert.match(guardMigration, /private\.is_platform_admin\(\)/);
  assert.match(queueMigration, /on conflict \(user_id\) where status = 'pending'/i);
  assert.match(queueMigration, /private\.is_platform_admin\(\)/);
});

testCase("Founder-only queue API requires same-origin mutation and validates case resolution", () => {
  assert.match(reviewRoute, /isSameOriginMutation\(request\)/);
  assert.match(reviewRoute, /get_rafael_review_queue/);
  assert.match(reviewRoute, /resolve_rafael_review_case/);
  assert.match(reviewRoute, /resolution\.length < 3/);
  assert.match(reviewRoute, /resolution\.length > 500/);
});

testCase("bot messages are rendered with the corresponding system guardian identity", () => {
  assert.match(page, /getCommunityGuardianByKey\(bot\.bot_key\)\.member/);
  assert.match(page, /communityBotMetadata\(bot\.bot_key, bot\.metadata/);
  assert.match(page, /REGISTRO DE \{message\.author\?\.full_name/);
  assert.match(page, /\.from\("community_bot_messages"\)/);
});
