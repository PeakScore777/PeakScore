import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [page, guardMigration, queueMigration, reviewRoute, chatStyles, plainChatMigration, directInsultMigration, currentMessageContextMigration] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261201222234_rafael_community_conduct_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261201222403_rafael_review_queue_access.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/admin/community/rafael-review-queue/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261201225212_rafael_warning_mentions.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261201230157_rafael_direct_insult_patterns.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202025455_20261202035000_rafael_current_message_context_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

const chatLiveCss = await readFile(new URL("../app/comunidad/community-chat-live.css", import.meta.url), "utf8");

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

testCase("Rafael and Miguel use natural Discord-style archangel profiles", () => {
  assert.ok(page.includes('const RAFAEL_BOT_ABOUT = "Me gusta que las cosas estén en armonía.'));
  assert.ok(page.includes('const MIGUEL_BOT_ABOUT = "Prefiero observar antes de actuar.'));
  assert.ok(page.includes('statusText: "Restauración"'));
  assert.ok(page.includes('statusText: "Seguridad"'));
  assert.ok(page.includes('label: "Arcángel"'));
  assert.ok(page.includes('avatarUrl: "/images/community/bots/rafael-avatar.png"'));
  assert.ok(page.includes('avatarUrl: "/images/community/bots/miguel-avatar.png"'));
  assert.ok(page.includes('bannerUrl: "/images/community/bots/rafael-banner.png"'));
  assert.ok(page.includes('bannerUrl: "/images/community/bots/miguel-banner.png"'));
});

testCase("Archangel bios are justified and membership date retains its intended spacing", () => {
  const archangelStyles = chatStyles.slice(chatStyles.indexOf("/* Archangel profiles:"), chatStyles.indexOf("/* The status bubble tail is part of the idle profile design"));
  assert.ok(archangelStyles.includes("text-align:justify!important"));
  assert.ok(archangelStyles.includes("text-align-last:left!important"));
  assert.ok(archangelStyles.includes("margin:21px 0 0!important"));
  assert.ok(archangelStyles.includes("margin:10px 0 6px!important"));
  assert.ok(archangelStyles.includes("overflow-y:auto!important"));
});

testCase("Archangel avatar and status positions follow the shared profile layout, with a permanent two-dot bubble tail", () => {
  const rowStart = chatStyles.indexOf(".ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {");
  const avatarStart = chatStyles.indexOf(".ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor {");
  const bubbleStart = chatStyles.indexOf(".ps-community-editor-preview-avatar-row > .ps-community-note-bubble {", avatarStart);
  const bubbleStyleStart = chatStyles.indexOf("/* Discord-style status note:");
  const tailStart = chatStyles.indexOf("/* The status bubble tail is part of the idle profile design");
  const archangelStyleStart = chatStyles.indexOf("/* Archangel profiles:");
  assert.ok(rowStart >= 0 && avatarStart > rowStart && bubbleStart > avatarStart);
  assert.ok(bubbleStyleStart > 0 && archangelStyleStart > bubbleStyleStart && tailStart > archangelStyleStart);
  const sharedRow = chatStyles.slice(rowStart, avatarStart);
  const sharedAvatar = chatStyles.slice(avatarStart, bubbleStart);
  const bubbleBodyStart = chatStyles.indexOf(".ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card > .ps-community-editor-preview-body", bubbleStart);
  const sharedBubble = chatStyles.slice(bubbleStart, bubbleBodyStart);
  const archangelStyles = chatStyles.slice(archangelStyleStart, tailStart);
  const bubbleTail = chatStyles.slice(tailStart);
  assert.ok(sharedRow.includes("top:136px!important"));
  assert.ok(sharedRow.includes("margin:0!important"));
  assert.ok(sharedAvatar.includes("left:22px!important"));
  assert.ok(sharedAvatar.includes("top:-11px!important"));
  assert.ok(sharedBubble.includes("left:149px!important"));
  assert.ok(sharedBubble.includes("top:23.5px!important"));
  const idleBubbleStyles = chatStyles.slice(bubbleStyleStart, chatStyles.indexOf("/* KÉRUV public profile:", bubbleStyleStart));
  assert.ok(idleBubbleStyles.includes("overflow: visible !important"));
  assert.ok(!archangelStyles.includes(".ps-community-editor-preview-avatar-row"));
  assert.ok(!archangelStyles.includes(".ps-community-note-bubble"));
  assert.ok(bubbleTail.includes(".ps-community-note-bubble::before"));
  assert.ok(bubbleTail.includes(".ps-community-note-bubble::after"));
  assert.ok(bubbleTail.includes("width:9px!important"));
  assert.ok(bubbleTail.includes("height:9px!important"));
  assert.ok(bubbleTail.includes("width:5px!important"));
  assert.ok(bubbleTail.includes("height:5px!important"));
  assert.ok(bubbleTail.includes("box-shadow:0 0 0 2px #232428!important"));
});

testCase("Each guardian uses its own avatar in desktop and mobile rosters", () => {
  assert.equal((page.match(/<Image src=\{member\.avatar_url \?\? COMMUNITY_ROLE_ICON_PATHS\.bot\}/g) ?? []).length, 2);
  assert.doesNotMatch(page, /src="\/images\/bots\/keruv-avatar\.webp"/);
  assert.match(page, /avatarUrl: "\/images\/community\/bots\/rafael-avatar\.png"/);
});

testCase("Guardian badges use the author-specific avatar instead of KERUV's fallback", () => {
  // Rafael y Miguel usan el icono de arcángel; el resto, el avatar propio del bot.
  assert.match(page, /COMMUNITY_ARCANGEL_BOT_IDS = new Set<string>\(\[RAFAEL_BOT_ID, MIGUEL_BOT_ID\]\)/);
  assert.match(page, /return avatarUrl \?\? COMMUNITY_ROLE_ICON_PATHS\.bot;/);
  assert.ok((page.match(/getCommunityBotRoleIcon\(/g) ?? []).length >= 3);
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
  assert.match(chatLiveCss, /\.community-chat-message-bot-normal \.community-chat-message-body/);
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
  const escalationMigration = await readFile(new URL("../supabase/migrations/20261202010133_rafael_keruv_escalation.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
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
  
testCase("Rafael warnings are marked on the message itself without a separate pill", () => {
  // La píldora se retiró (3f3f78bd1); el aviso se distingue por la clase del propio mensaje.
  assert.match(page, /community-chat-message-rafael-warning/);
  assert.doesNotMatch(page, /community-chat-rafael-warning-pill/);
  assert.match(page, /const isRafaelWarning = botKey === "rafael" && Boolean\(commandKey\?\.startsWith\("warning_"\)\)/);
  assert.match(chatLiveCss, /\.community-chat-message-rafael-warning \.community-chat-message-body/);
  assert.match(chatLiveCss, /239 68 68/);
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
