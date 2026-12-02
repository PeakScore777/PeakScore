import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [page, guardMigration, queueMigration, reviewRoute, chatStyles, plainChatMigration, directInsultMigration, currentMessageContextMigration] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201210000_rafael_community_conduct_guard.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201211000_rafael_review_queue_access.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/api/admin/community/rafael-review-queue/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201214000_rafael_warning_mentions.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201215000_rafael_direct_insult_patterns.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202035000_rafael_current_message_context_guard.sql", import.meta.url), "utf8"),
]);

testCase("Rafael is a read-only archangel guardian with the uploaded PNG artwork", () => {
  assert.match(page, /const RAFAEL_BOT_ID = "system-guardian:rafael"/);
  assert.match(page, /avatar_url: "\/images\/community\/bots\/rafael-avatar\.png"/);
  assert.match(page, /bannerUrl: "\/images\/community\/bots\/rafael-banner\.png"/);
  assert.match(page, /bannerType: "image"/);
  assert.match(page, /\[\.\.\.memberRows, KERUV_BOT_MEMBER, RAFAEL_BOT_MEMBER, MIGUEL_BOT_MEMBER\]/);
  assert.match(page, /\[RAFAEL_BOT_ID, RAFAEL_BOT_PROFILE\]/);
  assert.match(page, /if \(systemGuardian\)/);
  assert.doesNotMatch(page, /communityKeruvMetadata/);
});

testCase("Rafael and Miguel are registered as archangels with their uploaded avatar and banner artwork", () => {
  assert.match(page, /const RAFAEL_BOT_ABOUT = "Soy Rafael, Arcángel de la Restauración/);
  assert.match(page, /status_text: "Convivencia y restauración · Arcángel"/);
  assert.match(page, /roles: \[\{ role_key: "bot", label: "Arcángel"/);
  assert.match(page, /const MIGUEL_BOT_ID = "system-guardian:miguel"/);
  assert.match(page, /full_name: "MIGUEL"/);
  assert.match(page, /avatar_url: "\/images\/community\/bots\/miguel-avatar\.png"/);
  assert.match(page, /avatarUrl: "\/images\/community\/bots\/miguel-avatar\.png"/);
  assert.match(page, /bannerUrl: "\/images\/community\/bots\/miguel-banner\.png"/);
  assert.match(page, /statusText: "Seguridad comunitaria · Arcángel"/);
  assert.match(page, /label: "Arcángel"/);
  assert.match(page, /miguel: \{ id: MIGUEL_BOT_ID, member: MIGUEL_BOT_MEMBER, profile: MIGUEL_BOT_PROFILE \}/);
  assert.match(page, /\[MIGUEL_BOT_ID, MIGUEL_BOT_PROFILE\]/);
});

testCase("Archangel profiles keep their banner focal points, natural bios and aligned member metadata", () => {
  assert.match(page, /selectedCommunityProfile\.isSystemBot \? " is-system-bot" : ""/);
  assert.match(page, /statusText: "Restauración"/);
  assert.match(page, /statusText: "Seguridad"/);
  assert.match(page, /Me gusta que las cosas estén en armonía/);
  assert.match(page, /Prefiero observar antes de actuar/);
  assert.match(chatStyles, /is-system-bot[\\s\\S]*?object-position:50% 13%/);
  assert.match(chatStyles, /is-system-bot[\\s\\S]*?overflow-y:auto/);
  assert.match(chatStyles, /\.ps-community-profile-bio-readonly[\\s\\S]*?text-align:justify!important/);
  assert.match(chatStyles, /text-align-last:left!important/);
  assert.match(chatStyles, /is-system-bot[\\s\\S]*?margin:21px 0 0/);
  assert.match(chatStyles, /is-system-bot[\\s\\S]*?margin:10px 0 6px/);
});

testCase("Archangel avatar and status positions follow the shared profile layout, with a permanent two-dot bubble tail", () => {
  assert.match(chatStyles, /\.ps-community-editor-preview-avatar-row \{[\\s\\S]*?top:136px!important/);
  assert.match(chatStyles, /\.ps-community-editor-preview-avatar-anchor \{[\\s\\S]*?left:22px!important[\\s\\S]*?top:-11px!important/);
  assert.match(chatStyles, /\.ps-community-editor-preview-avatar-row > \.ps-community-note-bubble \{[\\s\\S]*?left:149px!important[\\s\\S]*?top:23\.5px!important/);
  assert.doesNotMatch(chatStyles, /is-system-bot[\\s\\S]{0,180}\.ps-community-editor-preview-avatar-row/);
  assert.match(chatStyles, /\.ps-community-editor-preview-avatar-row > \.ps-community-note-bubble \{[\\s\\S]*?overflow: visible !important/);
  assert.match(chatStyles, /avatar-row > \.ps-community-note-bubble::before/);
  assert.match(chatStyles, /avatar-row > \.ps-community-note-bubble::after/);
  assert.match(chatStyles, /width:9px!important[\\s\\S]*?height:9px!important[\\s\\S]*?box-shadow:0 0 0 2px #232428!important/);
  assert.match(chatStyles, /width:5px!important[\\s\\S]*?height:5px!important[\\s\\S]*?box-shadow:0 0 0 2px #232428!important/);
});

testCase("Each guardian uses its own avatar in desktop and mobile rosters", () => {
  assert.equal((page.match(/<Image src=\{member\.avatar_url \?\? COMMUNITY_ROLE_ICON_PATHS\.bot\}/g) ?? []).length, 2);
  assert.doesNotMatch(page, /src="\/images\/bots\/keruv-avatar\.webp"/);
  assert.match(page, /avatarUrl: "\/images\/community\/bots\/rafael-avatar\.png"/);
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

testCase("Rafael writes into the normal chat stream with a member mention, not a moderation embed", () => {
  assert.match(page, /getCommunityGuardianByKey\(bot\.bot_key\)\.member/);
  assert.match(page, /communityBotMetadata\(bot\.bot_key, bot\.metadata/);
  assert.match(page, /message\.isBotMessage && message\.botKey !== "rafael" && message\.botKey !== "keruv" && message\.botMetadata\?\.title/);
  assert.match(page, /message\.isBotMessage && message\.botKey === "rafael"/);
  assert.match(page, /community-chat-message-bot-normal/);
  assert.match(page, /message\.botMetadata\?\.description \?\? message\.body/);
  assert.match(chatStyles, /\.community-chat-message-bot-normal \.community-chat-message-body/);
  assert.match(chatStyles, /display: block !important/);
  assert.match(plainChatMigration, /channel_id, bot_key, command_key, body, metadata/);
  assert.match(plainChatMigration, /v_description,/);
  assert.match(plainChatMigration, /'description', v_description/);
  assert.match(plainChatMigration, /'rafael'/);
  assert.match(plainChatMigration, /RAFAEL no aplica baneos automáticamente/);
  assert.match(page, /\.from\("community_bot_messages"\)/);
});

testCase("Rafael warnings directly mention the targeted member using the app's safe mention token", () => {
  assert.match(plainChatMigration, /v_mention := '@\{' \|\| new\.author_id::text/);
  assert.equal((plainChatMigration.match(/v_description := v_mention/g) ?? []).length, 3);
  assert.ok(page.includes("const mentionPattern = /@everyone\\b|@\\{([0-9a-f-]{36})"));
});

testCase("Rafael catches standalone direct insults from the community regression report without flagging quoted/educational mentions", () => {
  assert.ok(directInsultMigration.includes("or v_body ~ '^[[:space:]]*(imbecil|idiota|estupido|pendejo|malparido|malparida|perra|basura|retrasado|maricon|mamador de pene|mamadora de pene)([[:space:][:punct:]]|$)'"));
  // The branch is anchored at the beginning of the message, so explanatory mentions
  // in the middle of a sentence are not caught by this standalone-insult rule.
  assert.ok(directInsultMigration.includes("or v_body ~ '^[[:space:]]*("));
  assert.ok(directInsultMigration.includes("mamadora de pene)([[:space:][:punct:]]|$)'"));
});


testCase("Rafael escalates three moderate violations to KÉRUV with progressive temporary timeouts", async () => {
  const escalationMigration = await readFile(new URL("../supabase/migrations/20261202004500_rafael_keruv_escalation.sql", import.meta.url), "utf8");
  assert.match(escalationMigration, /private\.keruv_apply_rafael_escalation/);
  assert.match(escalationMigration, /v_warning_count = 3 then 10/);
  assert.match(escalationMigration, /v_warning_count = 4 then 60/);
  assert.match(escalationMigration, /else 1440/);
  assert.match(escalationMigration, /automated_by', 'keruv'/);
  assert.match(escalationMigration, /'automatic_timeout'/);
  assert.match(escalationMigration, /founder_exempt/);
  assert.match(escalationMigration, /v_severity <> 'high'/);
  assert.match(escalationMigration, /private\.keruv_apply_rafael_escalation\(new\.author_id, new\.channel_id, new\.id, v_category\)/);
  assert.match(escalationMigration, /v_message\.author_id, v_message\.channel_id, v_message\.id, v_category/);
});
  
testCase("Rafael warning marker is red and uses no generic shield-check icon", () => {
  assert.match(page, /community-chat-rafael-warning-pill/);
  const warningPillStart = page.indexOf('className="community-chat-rafael-warning-pill"');
  assert.ok(warningPillStart >= 0);
  const warningPillEnd = page.indexOf("</span>", warningPillStart);
  assert.ok(warningPillEnd > warningPillStart);
  assert.doesNotMatch(page.slice(warningPillStart, warningPillEnd), /ShieldCheck|Check/);
  assert.match(chatStyles, /community-chat-rafael-warning-pill/);
  assert.match(chatStyles, /#ff7777/);
  assert.match(chatStyles, /239 68 68/);
});

testCase("A neutral follow-up cannot inherit a previous sexual-spam burst", () => {
  assert.match(currentMessageContextMigration, /v_current_sexual_term_count/);
  assert.match(currentMessageContextMigration, /if v_current_sexual_term_count > 0 then/);
  assert.match(currentMessageContextMigration, /v_recent_sexual_term_count \+ v_current_sexual_term_count >= 3/);
  assert.match(currentMessageContextMigration, /candidate\.id <> new\.id/);
  assert.match(currentMessageContextMigration, /current message itself must contain a sexual term/i);
  assert.match(currentMessageContextMigration, /if v_category is null then\s+return new/);
  assert.match(currentMessageContextMigration, /delete from public\.community_messages where id = new\.id/);
});

testCase("Rafael's SQL fallback excludes educational context from sexual-spam bursts", () => {
  assert.match(currentMessageContextMigration, /clase\|tarea\|biologia\|anatomia\|salud\|estudio/);
  assert.match(currentMessageContextMigration, /docente\\|profesor/);
  assert.match(currentMessageContextMigration, /'sexo', 'sexual', 'pene', 'tetas'/);
});
