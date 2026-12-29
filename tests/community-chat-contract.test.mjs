import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [page, route, deleteRoute, migration, sanitizer, styles, editMigration, socialMentionSearch, socialMentionResolution, socialProfiles, socialMentionCompatibility, privateMentionResolution, profileRoute, roleBadgesView, livePage, communityStyles, profileUiStyles, legacyProjection, communityThemeCss, massMentionMigration, imageOnlyMigration, pollMigration, pollRealtimeMigration, api, pollFounderHelperFix, pollIrreversibleMigration, pollNoChangeMigration, pollExpirationMigration, typingRealtimeMigration, keruvPublicChatPolicy, chatCoreStyles, keruvCommandRoute, , staffAttachmentMigration, communityMeetingStyles, meetingComponent, meetingChannelIndexMigration, meetingSessionChannelIndexMigration] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121161453_community_channel_chat_messages.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/security/sanitize-raster-image.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121017000_community_message_editing_and_mentions.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121161524_community_member_profile_mentions.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121161528_community_member_profile_mentions_resolution.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121161520_community_independent_member_profiles.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121161649_community_social_mention_compatibility.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121161849_community_private_mention_target_visibility.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/profile/[userId]/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121161616_community_public_role_badges_view.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/en-vivo/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121162133_retire_legacy_game_profile_community_projection.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/peakscore-community-theme.module.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261130153658_20261130110000_community_everyone_mentions.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261130182341_community_chat_image_only.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261130180538_community_founder_polls.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261130182610_community_poll_realtime.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/polls/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261130193201_community_poll_founder_helper_fix.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261130194936_community_poll_irreversible_votes.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261130195223_community_poll_no_change.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261130200201_community_poll_expiration_cleanup.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261201040654_community_typing_broadcast_private_channels.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202040253_keruv_public_protection_chat.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-chat-live.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/keruv/commands/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261204214256_keruv_founder_clean_chat.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261205150000_community_staff_only_image_attachments.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-meetings.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityMeetingRoom.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261205172624_community_meeting_messages_channel_fk_index.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261205172932_community_meeting_messages_session_channel_fk_index.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

const cleanChatRpcFix = await readFile(new URL("../supabase/migrations/20261204214636_keruv_founder_clean_chat_rpc_fix.sql", import.meta.url), "utf8");

const rafaelTimeoutVisibility = await readFile(new URL("../supabase/migrations/20261202145624_rafael_timeout_notice_visibility.sql", import.meta.url), "utf8");

testCase("channel replies are first-class messages and target checks preserve channel isolation", () => {
  assert.match(migration, /reply_to_message_id uuid/);
  assert.match(migration, /private\.can_reply_to_community_message\(reply_to_message_id, channel_id\)/);
  assert.match(migration, /grant usage on schema private to authenticated/i);
  assert.match(migration, /revoke all on function private\.can_reply_to_community_message\(uuid, uuid\)[\s\S]*?from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function private\.can_reply_to_community_message\(uuid, uuid\)[\s\S]*?to authenticated/i);
  assert.match(route, /reply_to_message_id: replyTo/);
  assert.match(page, /community-chat-reply-reference/);
  assert.doesNotMatch(page, /from\("community_message_comments"\)|commentsFor|sendComment/);
});

testCase("reaction aggregates return emoji totals and viewer state without member identities", () => {
  assert.match(migration, /reaction_counts jsonb/);
  assert.match(migration, /viewer_reactions text\[\]/);
  assert.match(migration, /jsonb_object_agg/);
  assert.match(page, /Object\.entries\(message\.reaction_counts\)/);
  assert.match(page, /message\.viewer_reactions\.includes\(emoji\)/);
  assert.doesNotMatch(page, /\.select\("id,message_id,user_id,reaction"\)/);
});

testCase("community attachments are private and only accept sanitized raster images", () => {
  assert.match(migration, /'community-attachments'[\s\S]{0,160}false[\s\S]{0,100}8388608/);
  assert.match(migration, /array\['image\/png', 'image\/jpeg', 'image\/webp'\]/);
  assert.match(imageOnlyMigration, /file_size_limit = 5242880/);
  assert.match(imageOnlyMigration, /array\['image\/png','image\/jpeg','image\/webp'\]/);
  assert.match(imageOnlyMigration, /attachment_path ~ .*png.*jpg.*webp/s);
  assert.doesNotMatch(imageOnlyMigration, /application\/pdf|docx|xlsx|pptx/);
  assert.match(migration, /community_attachments_read_visible_messages/);
  assert.match(route, /isSameOriginMutation\(request\)/);
  assert.match(route, /readFormDataWithinLimit\(request, MAX_REQUEST_BYTES\)/);
  assert.match(route, /MAX_IMAGE_BYTES = 5 \* 1024 \* 1024/);
  assert.match(route, /image\/webp"\]\.includes\(file\.type\)/);
  assert.match(route, /sanitizeRasterImage\(/);
  assert.match(route, /consume_community_attachment_rate_limit/);
  assert.match(route, /\.from\("community-attachments"\)\s*\.upload/);
  assert.match(route, /\.remove\(\[storagePath\]\)/);
  assert.match(sanitizer, /rejectAnimatedPng/);
  assert.match(sanitizer, /No se permiten imágenes animadas/);
  assert.match(sanitizer, /createCanvas/);
  assert.match(page, /createSignedUrls\(attachmentPaths, 3600\)/);
  assert.doesNotMatch(page, /application\/pdf|\/api\/community\/files|Subir un archivo/);
});

testCase("only Founder, Admin, Moderators and Professors can see and use the image attachment action", () => {
  const composerStart = page.indexOf('className="community-chat-composer"');
  const composerEnd = page.indexOf("</form>", composerStart);
  const composer = page.slice(composerStart, composerEnd);
  assert.ok(composerStart >= 0 && composerEnd > composerStart);
  assert.match(page, /const canAttachCommunityImages = isFounder \|\| Boolean\(/);
  assert.match(page, /role\.role_key === "administrador"[\s\S]*?role\.role_key === "moderador"[\s\S]*?role\.role_key === "profesor"/);
  assert.match(composer, /\{canAttachCommunityImages \? \(/);
  assert.doesNotMatch(composer, /aria-label="Adjuntar imagen"/);
  assert.match(composer, /disabled=\{!canAttachCommunityImages \|\| isCommunityInteractionBlocked\}/);
  assert.match(composer, /if \(isCommunityInteractionBlocked \|\| !canAttachCommunityImages\) return/);
  assert.match(page, /if \(submittedFile && !canAttachCommunityImages\)/);
  assert.match(composer, /isFounder && \([\s\S]*?Crear encuesta/);
  assert.match(composer, /<strong>Subir una imagen<\/strong>/);
  assert.match(route, /supabase\.rpc\("can_attach_community_files"/);
  assert.match(staffAttachmentMigration, /create or replace function public\.can_attach_community_files\(p_channel_id uuid\)/);
  assert.match(staffAttachmentMigration, /assignment\.role_key in \('administrador', 'moderador', 'profesor'\)/);
  assert.match(staffAttachmentMigration, /create policy community_message_attachment_staff_only[\s\S]*?as restrictive[\s\S]*?public\.can_attach_community_files\(channel_id\)/);
  assert.doesNotMatch(page, /founderDocumentTypes|isFounderDocument|application\/pdf|DOCX|XLSX|PPTX/);
});

testCase("Founder polls publish as channel messages and render in the message timeline", () => {
  assert.match(pollMigration, /message_id uuid not null unique references public\.community_messages\(id\)/);
  assert.match(pollMigration, /insert into public\.community_messages\(channel_id, author_id, body\)/);
  assert.match(pollMigration, /insert into public\.community_message_polls/);
  assert.match(page, /fetch\("\/api\/community\/polls"/);
  assert.match(page, /communityPollsByMessageId\[message\.id\]/);
  assert.match(page, /community-message-poll-card/);
  assert.match(page, /className="community-message-poll-question"/);
  assert.match(page, /renderMessageBody\(message\.body, userId, mentionDisplayNames\)/);
  assert.match(page, /!communityPollsByMessageId\[message\.id\]/);
  assert.doesNotMatch(page, /<ClipboardList size=\{16\}\/> Encuesta/);
  assert.doesNotMatch(page, /<small>\{closed \? "Finalizada" : "Activa"\}<\/small>/);
  assert.doesNotMatch(page, /community-message-poll-meta|<span>\{totalVotes\}/);
  assert.match(page, /showResults \? \(!hasVote \|\| poll\.allow_multiple\) : true/);
  assert.doesNotMatch(page, /aria-hidden="true">·</);
  const pollCardStart = page.indexOf('<section className="community-message-poll-card"');
  const pollCardEnd = page.indexOf("</section>", pollCardStart);
  assert.ok(pollCardStart >= 0 && pollCardEnd > pollCardStart);
  const pollCard = page.slice(pollCardStart, pollCardEnd);
  assert.doesNotMatch(pollCard, /poll\.expires_at|remainingLabel|remainingMs|Tiempo restante/);
  assert.match(page, /event: "DELETE",\s*schema: "public",\s*table: "community_messages"/s);
  assert.match(page, /toggleCommunityPollOption\(poll, optionIndex\)/);
  assert.match(page, /onClick=\{\(\) => void toggleCommunityPollOption\(poll, optionIndex\)\}/);
  assert.match(page, /pollVoteInFlightRef/);
  assert.match(page, /pollResultsVisibleByMessageId\[message\.id\]/);
  assert.match(page, /hasVote && !poll\.allow_multiple/);
  assert.match(page, /showResults && hasVote && poll\.allow_multiple && \(/);
  assert.doesNotMatch(page, /removeCommunityPollVote|Eliminar voto|p_option_indices: \[\]/);
  assert.match(page, /if \(selected\.has\(selectedIndex\)\) return/);
  assert.match(page, /A recorded single-choice vote is final/);
  assert.match(page, /Mostrar resultados/);
  assert.doesNotMatch(page, /Cambiar voto/);
  assert.doesNotMatch(page, /hasVote \? poll\.allow_multiple/);
  assert.match(page, /Volver al voto/);
  assert.match(page, /community-message-poll-progress/);
  assert.match(page, /poll\.total_voters/);
  assert.doesNotMatch(page, /onClick=\{\(\) => void voteCommunityPoll\(poll, selectedOptions\)\}/);
  assert.doesNotMatch(page, /community-message-poll-action-primary/);
  assert.match(communityThemeCss, /background: #0b0b0d/);
  assert.match(communityThemeCss, /#6269f5/);
  assert.match(page, /community-message-poll-action/);
  assert.doesNotMatch(page, /className="community-message-poll-action community-message-poll-action-primary"/);
});

testCase("expired community polls are deleted by backend cron and disappear from active chats", () => {
  assert.match(pollExpirationMigration, /create index if not exists community_message_polls_expires_at_idx/);
  assert.match(pollExpirationMigration, /cron\.schedule\(\s*'community-poll-expiration'\s*,\s*'10 seconds'/);
  assert.match(pollExpirationMigration, /delete from public\.community_messages/);
  assert.match(pollExpirationMigration, /poll\.expires_at <= statement_timestamp\(\)/);
  assert.match(pollExpirationMigration, /community-poll-expiration-history-cleanup/);
  assert.match(page, /event: "DELETE",\s*schema: "public",\s*table: "community_messages"/s);
});

testCase("poll votes cannot be withdrawn and multiple-choice selections are permanent", () => {
  assert.match(pollIrreversibleMigration, /cardinality\(p_option_indices\) < 1/);
  assert.match(pollIrreversibleMigration, /Poll votes cannot be removed/);
  assert.match(pollIrreversibleMigration, /existing_vote\.option_index = any\(p_option_indices\)/);
  assert.match(pollNoChangeMigration, /Poll votes cannot be changed or removed/);
  assert.match(pollNoChangeMigration, /existing_vote\.option_index = any\(p_option_indices\)/);
  assert.doesNotMatch(page, /removeCommunityPollVote|Eliminar voto|p_option_indices:\s*\[\]/);
  assert.match(page, /if \(selected\.has\(selectedIndex\)\) return/);
  assert.doesNotMatch(page, /Cambiar voto/);
  assert.match(api, /\[1, 4, 8, 24, 72, 168, 336\]\.includes\(durationHours\)/);
  assert.match(page, /<option value=\{336\}>2 semanas<\/option>/);
});

testCase("poll creation uses the real Founder helper and publication errors appear in the modal", () => {
  assert.match(pollFounderHelperFix, /private\.is_community_founder\(\)/);
  assert.doesNotMatch(pollFounderHelperFix, /private\.is_current_user_community_founder\(\)/);
  assert.match(api, /discardCommunityBackendDiagnostic\("\[community-polls\] create RPC failed", \{ code \}\)/);
  assert.match(api, /return fail\("No se pudo publicar la encuesta\.", 503, code\)/);
  assert.match(page, /const \[pollError, setPollError\] = useState\(""/);
  assert.match(page, /className="community-poll-error" role="alert"/);
  assert.match(page, /setPollError\([^\n]*COMMUNITY_OFFLINE_MESSAGE : "No se pudo publicar la encuesta\. Inténtalo de nuevo\."\)/);
});

testCase("poll result counts sync through Realtime without broadcasting individual votes", () => {
  assert.match(pollRealtimeMigration, /alter publication supabase_realtime add table public\.community_message_polls/i);
  assert.doesNotMatch(pollRealtimeMigration, /community_message_poll_votes/);
  assert.match(page, /table: "community_message_polls"[\s\S]*?vote_counts/);
});

testCase("the GameCode chat surface styles replies, emoji chips and image previews", () => {
  assert.match(styles, /community-chat-reply-reference/);
  assert.match(styles, /community-chat-reaction-chip/);
  assert.match(styles, /community-chat-attachment-image/);
  assert.match(styles, /community-chat-composer-replying/);
});

testCase("deleting an owned message removes its private attachment after the RLS-checked delete", () => {
  assert.match(deleteRoute, /isSameOriginMutation\(request\)/);
  assert.match(deleteRoute, /supabase\.auth\.getUser\(\)/);
  assert.match(deleteRoute, /message\.author_id !== user\.id/);
  assert.match(deleteRoute, /\.from\("community_messages"\)\s*\.delete\(\)/);
  assert.match(deleteRoute, /attachmentPath\.startsWith\(user\.id \+ "\/"\)/);
  assert.match(deleteRoute, /\.from\("community-attachments"\)\s*\.remove\(\[attachmentPath\]\)/);
  assert.match(page, /fetch\("\/api\/community\/messages\?message_id="/);
  assert.match(page, /setAttachmentFile\(null\);[\s\S]*?setReplyingTo\(null\)/);
});

testCase("reactions use aggregate RPC data and do not stream raw member identities", () => {
  assert.match(page, /rpc\("get_community_message_metrics", \{ p_message_ids: messageIds \}\)/);
  assert.match(page, /Object\.entries\(message\.reaction_counts\)/);
  assert.doesNotMatch(page, /table: "community_reactions"/);
  assert.doesNotMatch(page, /from\("community_reactions"\)\.select/);
});


testCase("message reaction and overflow popovers remain visible above neighbouring chat rows", () => {
  assert.match(page, /messageMenuFor === message\.id \|\| reactionPickerFor === message\.id/);
  assert.match(page, /setMessageMenuFor\(null\);\s*setMessageMenuPlacement\(null\);\s*setReactionPickerFor\(null\);/);
  assert.match(page, /setReactionPickerFor\(null\);[\s\S]*?setMessageMenuPlacement\(\{ messageId: message\.id, left, top: Math\.max\(viewportPadding, top\) \}\)/);
  assert.match(communityThemeCss, /community-chat-message:has\(\.community-chat-reaction-picker\)/);
  assert.match(communityThemeCss, /community-chat-message-actions\.is-actions-visible/);
  assert.match(communityThemeCss, /community-message-more-wrap\.is-menu-open > \.community-message-context-menu/);
  assert.match(communityThemeCss, /@media \(hover: none\), \(max-width: 680px\)/);
});


testCase("message options and reactions open as floating, compact theme-aware dropdowns", () => {
  assert.match(page, /community-message-context-menu-portal/);
  assert.match(page, /community-message-reaction-picker-portal/);
  assert.match(page, /CHAT_REACTIONS\.map\(\(emoji\)/);
  assert.match(page, /messageMenuPlacement\.left/);
  assert.match(page, /reactionPickerPlacement\.left/);
  assert.match(page, /createPortal\([\s\S]*?document\.body/);
  assert.match(page, /<span>Responder/);
  assert.match(page, /<span>Copiar texto/);
  assert.doesNotMatch(page, /Buscar emoji|community-message-reaction-search|reactionPickerSearch/);
  assert.doesNotMatch(page, /CHAT_REACTIONS\.slice\(0, 4\)|community-message-menu-quick-reactions|<span>Añadir reacción/);
  assert.doesNotMatch(page, /<Reply size=\{15\}\/><span>Responder/);
  assert.match(chatCoreStyles, /\.community-message-context-menu-portal/);
  assert.match(chatCoreStyles, /\.community-message-reaction-picker-portal/);
  assert.match(chatCoreStyles, /data-surface="light"/);
  assert.match(chatCoreStyles, /community-message-context-menu-item/);
  assert.doesNotMatch(chatCoreStyles, /community-message-menu-quick-reactions|community-message-reaction-search/);
});




testCase("message popovers keep internal clicks active and close when hovering a different message", () => {
  assert.match(page, /event\.composedPath\(\)\.some/);
  assert.match(page, /document\.addEventListener\("pointerdown", closeOnOutsidePointer\)/);
  assert.match(page, /document\.removeEventListener\("pointerdown", closeOnOutsidePointer\)/);
  assert.match(page, /onPointerDown=\{\(event\) => event\.stopPropagation\(\)\}/);
  assert.match(page, /onClick=\{\(event\) => event\.stopPropagation\(\)\}/);
  assert.match(page, /if \(messageMenuFor && messageMenuFor !== message\.id\)/);
  assert.match(page, /if \(reactionPickerFor && reactionPickerFor !== message\.id\)/);
  assert.match(page, /const hoveredMessageActionsRef = useRef<HTMLElement \| null>\(null\)/);
  assert.match(page, /hoveredMessageActionsRef\.current/);
  assert.match(communityThemeCss, /community-chat-message-actions:not\(\.is-actions-visible\):not\(\.is-menu-open\)/);

});

testCase("message action bar uses black surfaces in dark mode and white surfaces in light mode", () => {
  assert.match(communityThemeCss, /community-chat-message-actions[\s\S]*?margin-top: 3px/);
  assert.match(communityThemeCss, /background: #000000 !important/);
  assert.match(communityThemeCss, /background: #ffffff !important/);
  assert.match(communityThemeCss, /background: #1b1f26 !important/);
  assert.match(communityThemeCss, /background: #f0f2f5 !important/);
});

testCase("message editing is owner-scoped, server-timestamped and cannot change immutable message fields", () => {
  assert.match(editMigration, /revoke update on table public\.community_messages from authenticated/i);
  assert.match(editMigration, /revoke update \(body, edited_at\) on table public\.community_messages from authenticated/i);
  assert.match(editMigration, /create or replace function public\.edit_community_message/);
  assert.match(editMigration, /security definer[\s\S]*?set search_path = ''/i);
  assert.match(editMigration, /message\.author_id = v_user_id/);
  assert.match(editMigration, /channel\.is_archived = false/);
  assert.match(editMigration, /channel\.is_read_only = false/);
  assert.match(editMigration, /edited_at = clock_timestamp\(\)/);
  assert.match(page, /rpc\("edit_community_message"/);
  assert.match(page, /beginEdit\(message\)/);
  assert.match(page, /event\.key === "Escape"/);
  assert.match(page, /community-chat-edited-label/);
});

testCase("mention autocomplete and persisted mention labels use independent social identities", () => {
  assert.match(socialProfiles, /create table if not exists public\.community_member_profiles/);
  assert.match(socialMentionSearch, /create or replace function public\.search_community_member_profiles/);
  assert.match(socialMentionSearch, /security invoker/);
  assert.match(socialMentionSearch, /member_profile\.display_name/);
  assert.match(socialMentionSearch, /community_member_profiles/);
  assert.doesNotMatch(socialMentionSearch, /public\.profiles|community_public_profiles/);
  assert.match(socialMentionResolution, /create or replace function public\.resolve_community_mention_members/);
  assert.match(socialMentionResolution, /security invoker/);
  assert.match(socialMentionResolution, /community_member_profiles/);
  assert.doesNotMatch(socialMentionResolution, /public\.profiles|community_public_profiles/);
  assert.match(socialMentionCompatibility, /community_member_profiles/);
  assert.doesNotMatch(socialMentionCompatibility, /public\.profiles|community_public_profiles/);
  assert.match(privateMentionResolution, /channel\.is_private = false/);
  assert.match(privateMentionResolution, /target_role\.user_id = member_profile\.user_id/);
  assert.match(page, /rpc\("search_community_member_profiles"/);
  assert.match(page, /rpc\("resolve_community_mention_members"/);
  assert.match(page, /p_channel_id: activeChannelId/);
  assert.match(page, /@\{/);
  assert.match(page, /setMentionDisplayNames\(canonicalMentionNames\)/);
  assert.match(page, /renderMessageBody\(message\.body, userId, mentionDisplayNames\)/);
  assert.match(page, /community-chat-mention-suggestions/);
  assert.match(communityThemeCss, /community-chat-mention-self/);
  assert.doesNotMatch(page, /community_public_profiles|\/perfil\/ver\//);
  assert.match(page, /openCommunityProfile/);
  assert.match(page, /community-profile-overlay/);
  assert.match(page, /CommunityProfileStudio/);
  assert.match(page, /setCommunityProfileStudioOpen\(true\)/);
  // Profile cards are now a read-only dialog; only the profile owner gets edit access.
  assert.match(page, /ps-community-profile-overlay/);
  assert.match(page, /ps-community-profile-dialog/);
  assert.match(page, /selectedCommunityProfile\.isOwnProfile &&/);
  assert.match(page, /ps-community-profile-editor-button/);
  assert.match(page, /role="listbox" aria-label="Personas y avisos para mencionar"/);
  assert.match(page, /function insertMention\(member: MentionMember\)/);
  assert.match(page, /canMentionEveryone = isFounder/);
  assert.match(page, /mentionSearchQuery !== null/);
  assert.match(page, /mention_kind: "everyone"/);
  assert.match(page, /@everyone/);
  assert.match(page, /community-chat-mention-option-everyone/);
  assert.match(page, /community-chat-input-mirror/);
  assert.match(page, /const syncComposerPreview = useCallback\(\(rawValue: string, names = mentionDisplayNames\) =>/);
  assert.match(page, /COMMUNITY_COMPOSER_RICH_MENTION_TEST/);
  assert.match(page, /hasCommunityComposerRichMention\(rawValue\)/);
  assert.match(page, /layer\?\.classList\.toggle\("has-rich-mentions", hasRichMentions\)/);
  assert.match(page, /if \(mirror && hasRichMentions\)/);
  assert.match(page, /mirror\.replaceChildren\(fragment\)/);
  assert.match(page, /!hasCommunityComposerRichMention\(previousDraft\)[\s\S]*?!hasCommunityComposerRichMention\(nextVisible\)/);
  assert.match(communityThemeCss, /community-chat-input-layer\.has-rich-mentions \.community-chat-input-mirror/);
  assert.match(communityThemeCss, /community-chat-input-layer \.community-chat-input[\s\S]*?color: var\(--community-canvas-text/);
  assert.match(communityThemeCss, /\.community-chat-input-mirror\) \{\s*display: none/);
  assert.doesNotMatch(page, /const \[draft, setDraft\] = useState/);
  assert.doesNotMatch(page, /setDraft\(draftRef\.current\)/);
  assert.match(page, /setMentionDisplayNames\(\(current\) => \(\{ \.\.\.current, \[member\.user_id\]: safeName \}\)\)/);
  assert.match(communityThemeCss, /community-chat-input-layer/);
  assert.match(communityThemeCss, /#01c8ef/);
  assert.match(page, /\}, \[activeChannelId, mentionSearchQuery, userId, activeSpace\?\.id\]\);/);
  assert.match(massMentionMigration, /private\.is_community_admin\(\)/);
  assert.match(massMentionMigration, /community_messages_guard_everyone_mention/);
  assert.match(massMentionMigration, /char_length\(btrim\(coalesce\(p_query, ''\)\)\) between 0 and 40/);
  assert.match(massMentionMigration, /btrim\(coalesce\(p_query, ''\)\) = ''/);
  assert.match(page, /onClick=\{\(\) => insertMention\(member\)\}/);
  assert.match(page, /ps-community-profile-role-section/);
  assert.match(page, /ps-community-profile-role-list/);
  assert.match(page, /ps-community-profile-role-item/);
  assert.match(page, /function getPrimaryCommunityChatRoles\(roles: CommunityRole\[\] = \[\], isBotMessage = false\)/);
  assert.match(page, /getPrimaryCommunityChatRoles\(message\.author\?\.roles \?\? \[\], Boolean\(message\.isBotMessage\)\)\.map/);
  assert.match(page, /fundador:\s*0,[\s\S]*administrador:\s*10,[\s\S]*moderador:\s*20,[\s\S]*profesor:\s*30/);
  assert.match(page, /COMMUNITY_ROLE_ICON_PATHS\[role\.role_key\] \?\? COMMUNITY_ROLE_ICON_PATHS\.miembro/);
  assert.match(page, /className="community-chat-role-icon"/);
  assert.match(page, /className="community-chat-role-icon"[\s\S]*?community-chat-role-icon-image[\s\S]*?<time dateTime=\{message\.created_at\}/);
  assert.match(page, /aria-label=\{role\.label \+ "\. Ver información del rol"\}/);
  assert.match(page, /spaceBelow < cardHeight && spaceAbove > spaceBelow/);
  assert.match(page, /popout\.classList\.toggle\("opens-up"/);
  assert.match(chatCoreStyles, /community-chat-role-popout\.opens-up > \.community-chat-role-card/);
  assert.doesNotMatch(page, /className="community-role-badge"[\s\S]{0,160}\{role\.label\}/);
  assert.match(communityThemeCss, /\.root :global\(\.community-chat-role-icon\)/);
  assert.match(communityThemeCss, /\.root :global\(\.community-chat-role-icon-image\)/);
  assert.match(communityThemeCss, /username text is visually balanced with the 20px role mark/);
  assert.match(communityThemeCss, /font-size: 15px !important/);
  assert.match(communityThemeCss, /line-height: 20px !important/);
  assert.match(profileUiStyles, /\.ps-community-profile-role-list/);
  assert.match(profileUiStyles, /\.ps-community-profile-role-item/);
  assert.match(page, /onlineMemberIds/);
  assert.match(page, /community-presence/);
  // Member rows now express connection state through the avatar indicator,
  // not a separate text-presence column that wastes mobile width.
  assert.match(page, /community-member-online/);
  assert.match(page, /community-member-offline/);
  assert.match(page, /presence\.presenceState\(\)/);
  assert.match(profileRoute, /community_member_profiles/);
  assert.match(profileRoute, /isSameOriginMutation\(request\)/);
  assert.match(profileRoute, /sanitizeRasterImage\(/);
  assert.match(profileRoute, /consume_community_attachment_rate_limit/);
  assert.match(profileRoute, /userId !== user\.id/);
  assert.doesNotMatch(profileRoute, /from\("profiles"\)/);
  assert.match(profileRoute, /supabaseAdmin\.auth\.admin\.getUserById\(userId\)/);
  assert.match(profileRoute, /metadata\.full_name/);
  assert.match(profileRoute, /metadata\.name/);
  assert.doesNotMatch(profileRoute, /from\("community_public_profiles"\)/);
  assert.match(roleBadgesView, /with \(security_invoker = true\)/);
  assert.match(roleBadgesView, /community_member_roles/);
  assert.match(livePage, /from\("community_member_profiles"\)/);
  assert.doesNotMatch(livePage, /community_public_profiles/);
  assert.match(communityStyles, /\.ps-community-profile-overlay/);
  assert.match(communityStyles, /\.ps-community-profile-dialog/);
  assert.match(communityStyles, /\.ps-community-profile-actions button/);
  assert.match(profileUiStyles, /\.ps-community-profile-presence > i\.is-online/);
  assert.match(legacyProjection, /drop trigger if exists sync_community_public_profile_trigger/);
  assert.match(legacyProjection, /drop function if exists public\.sync_community_public_profile/);
  assert.match(legacyProjection, /revoke all on table public\.community_public_profiles/);
});


testCase("chat actions are optimistic and do not wait for full timeline hydration", () => {
  const sendStart = page.indexOf("async function sendMessage(");
  const pollStart = page.indexOf("async function createCommunityPoll(", sendStart);
  const reactionStart = page.indexOf("function applyLocalReaction(", pollStart);
  const replyStart = page.indexOf("function beginReply(", reactionStart);
  assert.ok(sendStart >= 0 && pollStart > sendStart && reactionStart > pollStart && replyStart > reactionStart);

  const sendBlock = page.slice(sendStart, pollStart);
  assert.ok(sendBlock.includes('const pendingId = "pending-" + crypto.randomUUID();'));
  assert.match(sendBlock, /setMessages\(\(current\) => \[\.\.\.current\.filter\([\s\S]*?pendingMessage/);
  assert.match(sendBlock, /fetch\("\/api\/community\/messages"/);
  assert.match(sendBlock, /payload\?\.message/);
  assert.match(sendBlock, /setMessages\(\(current\) => \[/);
  assert.doesNotMatch(sendBlock, /await loadMessages\(/);
  assert.doesNotMatch(sendBlock, /await refreshStats\(/);

  const reactionBlock = page.slice(reactionStart, replyStart);
  assert.match(reactionBlock, /pendingReactionKeysRef\.current\.has/);
  assert.match(reactionBlock, /applyLocalReaction\(message\.id, reaction, !alreadyReacted\)/);
  assert.match(reactionBlock, /p_message_ids: \[message\.id\]/);
  assert.doesNotMatch(reactionBlock, /await loadMessages\(/);

  const editStart = page.indexOf("async function saveMessageEdit(");
  const deleteStart = page.indexOf("async function deleteMessage(");
  const shareStart = page.indexOf("async function shareMessage(");
  assert.doesNotMatch(page.slice(editStart, page.indexOf("async function sendMessage(", editStart)), /await loadMessages\(/);
  assert.doesNotMatch(page.slice(deleteStart, shareStart), /await loadMessages\(/);
});

testCase("realtime subscriptions are coalesced and presence is channel-independent", () => {
  assert.match(page, /realtimeRefreshTimeoutRef\.current = window\.setTimeout/);
  assert.match(page, /\}, 120\);/);
  const channelEffectStart = page.indexOf("if (!activeChannelId || !userId || !isCommunityOnline) return;");
  const presenceEffectStart = page.indexOf("if (!userId || !isCommunityOnline) return;\n    let isPresenceEffectActive");
  const visibleMessagesStart = page.indexOf("const visibleMessages = useMemo");
  assert.ok(channelEffectStart >= 0 && presenceEffectStart > channelEffectStart && visibleMessagesStart > presenceEffectStart);
  const channelEffect = page.slice(channelEffectStart, presenceEffectStart);
  const presenceEffect = page.slice(presenceEffectStart, visibleMessagesStart);
  assert.doesNotMatch(channelEffect, /refreshStats\(/);
  assert.match(presenceEffect, /presence\.track\(\{\s*online_at: presenceOnlineAtRef\.current,/);
  assert.match(presenceEffect, /presenceReconnectKey/);
  assert.doesNotMatch(presenceEffect, /typing_channel_id|typing_name|typing_expires_at/);
  assert.doesNotMatch(page.slice(page.indexOf("function updateCommunityTyping"), page.indexOf("function updateComposerMentionSearch")), /presence\.track/);
  assert.match(channelEffect, /\.on\("broadcast", \{ event: "typing" \}/);
  assert.match(channelEffect, /community-messages-" \+ channelId, \{\s*config: \{ private: true \}/);
  assert.match(channelEffect, /await supabase\.auth\.getSession\(\)/);
  assert.match(channelEffect, /expires_at \* 1000 <= Date\.now\(\) \+ 30000/);
  assert.match(channelEffect, /supabase\.realtime\.setAuth\(activeSession\.access_token\)/);
  assert.match(typingRealtimeMigration, /create policy community_chat_typing_broadcast_read[\s\S]*?extension = 'broadcast'/);
  assert.match(typingRealtimeMigration, /create policy community_chat_typing_broadcast_send[\s\S]*?private\.has_space_permission\(channel\.space_id, 'send_messages'\)/);
  assert.match(typingRealtimeMigration, /private\.can_view_private_community_channel\(channel\.space_id\)/);
  assert.match(typingRealtimeMigration, /realtime\.topic\(\)/);
  assert.match(page, /typingCooldownTimeoutRef\.current = window\.setTimeout/);
  assert.match(page, /\}, 8000\);/);
  assert.match(page, /typingLastSentAtRef\.current === 0/);
  assert.doesNotMatch(page.slice(page.indexOf("function updateCommunityTyping"), page.indexOf("function updateComposerMentionSearch")), /Date\.now\(\)/);
  assert.match(page, /typingExpiryTimersRef\.current\.delete\(senderId\)/);
  assert.match(page, /next\.length === current\.length \? current : next/);
  assert.match(page, /readMarkerWriteTimersRef\.current\.has\(channelId\)/);
  assert.match(page, /The local unread marker remains immediate and survives tab close\/reload/);
  assert.match(page, /\.upsert\(\{ user_id: pending\.readerId, channel_id: channelId, last_read_at: pending\.readAt \}/);
  assert.match(presenceEffect, /refreshSession\(\)/);
  assert.match(page, /onAuthStateChange\(\(event, session\)/);
  assert.match(page, /const accessToken = session\.access_token/);
  assert.match(page, /supabase\.realtime\.setAuth\(accessToken\)/);
  assert.match(presenceEffect, /\}, \[userId, presenceReconnectKey, activeSpace\?\.id, isCommunityOnline\]\);/);
  assert.match(page, /requestId !== messageLoadRequestRef\.current \|\| activeChannelIdRef\.current !== channelId/);
});

testCase("the final Community skin uses GameCode palette and reserves pixel type for compact display UI", () => {
  const finalSkin = styles.slice(styles.lastIndexOf("PEAKSCORE × GAMECODE — final token and typography pass"));
  assert.ok(finalSkin.length > 0);
  for (const token of ["#0B1020", "#060916", "#0B1024", "#232836", "#01C8EF", "#7FE05C", "#8B93B5"]) {
    assert.ok(finalSkin.toLowerCase().includes(token.toLowerCase()), "Missing GameCode design token: " + token);
  }
  assert.match(finalSkin, /font-family: var\(--font-silkscreen\), monospace/);
  assert.match(finalSkin, /community-chat-message-pending/);
  assert.match(finalSkin, /background-image: none !important/);
  assert.doesNotMatch(page, /community-chat-pending-label/);
  assert.match(page, /community-chat-message-pending/);
});


testCase("remote inserts are coalesced without refetching the current user's optimistic message", () => {
  const channelEffectStart = page.indexOf("if (!activeChannelId || !userId || !isCommunityOnline) return;");
  const presenceEffectStart = page.indexOf("if (!userId || !isCommunityOnline) return;\n    let isPresenceEffectActive");
  const channelEffect = page.slice(channelEffectStart, presenceEffectStart);
  assert.match(channelEffect, /payload\.new && "author_id" in payload\.new && payload\.new\.author_id === userId/);
  assert.match(channelEffect, /window\.setTimeout\([\s\S]*?\}, 120\)/);
  assert.match(page, /\.\.\.current\.filter\(\(item\) => item\.channel_id === channelId && \([\s\S]*?item\.pending[\s\S]*?hydratedMessageIds\.has\(item\.id\)[\s\S]*?newestHydratedTimestamp[\s\S]*?\)\)/);
  assert.match(page, /The current tab already reconciles its own optimistic send/);
});

testCase("Rafael warnings have a visible alert marker and KÉRUV timeouts keep read access while disabling chat actions", () => {
  assert.match(page, /community-chat-message-rafael-warning/);
  assert.match(page, /message\.commandKey\?\.startsWith\("warning_"\)/);
  assert.match(page, /communityTimeoutRestriction/);
  assert.match(page, /get_my_community_access_status/);
  assert.match(page, /<strong>\{isCommunityMiguelUrgentHeld \? "Contención urgente de MIGUEL" : isCommunityRaidHeld \? "Protección temporal de MIGUEL" : "Silencio temporal"\}<\/strong>/);
  assert.match(page, /className="community-chat-timeout-countdown"/);
  assert.match(page, /className="community-chat-timeout-expiry"/);
  assert.match(page, /<span className="community-chat-timeout-readonly">Puedes seguir leyendo<\/span>/);
  assert.match(page, /disabled=\{!canWriteActiveChannel \|\| sending \|\| isCommunityInteractionBlocked\}/);
  assert.match(page, /const disabled = \(\s*!rawValue\.trim\(\) && !attachmentFile\s*\) \|\| sending \|\| uploadingAttachment \|\| !canWriteActiveChannel \|\| isCommunityInteractionBlocked/);
  assert.match(page, /composerSendButtonRef\.current\.disabled !== disabled/);
  assert.match(page, /setCommunityTimeoutRestriction\(\{[\s\S]*expires_at: metadata\.expires_at/);
  assert.match(chatCoreStyles, /\.community-chat-message-rafael-warning/);
  assert.match(chatCoreStyles, /\.community-chat-timeout-note/);
});

testCase("Rafael and Keruv bot messages resolve persisted member mentions to social display names", () => {
  assert.match(page, /function extractCommunityMentionIds\(bodies: string\[\]\)/);
  assert.match(page, /const botMentionIds = extractCommunityMentionIds\(botRows\.map\(\(bot\) => bot\.body\)\)/);
  assert.match(page, /...rows\.map\(\(row\) => row\.body\),\s*\.\.\.botRows\.map\(\(bot\) => bot\.body\)/);
  assert.match(page, /resolve_community_mention_members/);
  assert.match(page, /setMentionDisplayNames\(Object\.fromEntries/);
});


testCase("KÉRUV protection notices render as normal chat messages instead of registry cards", () => {
  assert.match(page, /message\.isBotMessage && message\.botKey !== "rafael" && message\.botKey !== "keruv" && message\.botMetadata\?\.title \?/);
  assert.match(page, /message\.body && !communityPollsByMessageId\[message\.id\]/);
});

testCase("guardian mentions are clickable and open the same member profile dialog as the roster", () => {
  assert.match(page, /onClick=\{\(\) => dispatchCommunityProfileOpenEvent\(mentionedUserId\)\}/);
  assert.match(page, /window\.addEventListener\(COMMUNITY_PROFILE_OPEN_EVENT, handleProfileOpenRequest\)/);
  assert.match(page, /void openCommunityProfile\(memberId\)/);
  assert.match(page, /resolve_community_mention_members/);
});

testCase("recipient mention highlights support both rich mention token formats and stay violet", () => {
  assert.match(page, /function communityMessageMentionsUser\(body: string, viewerId: string \| null\)/);
  assert.match(page, /communityMessageMentionsUser\(message\.body, userId\)/);
  assert.match(page, /community-chat-message-mentioned/);
});


testCase("KÉRUV public protection notices are readable in authorized channels but private actions remain scoped", () => {
  assert.match(keruvPublicChatPolicy, /bot_key = 'rafael'/);
  assert.match(keruvPublicChatPolicy, /bot_key = 'keruv'/);
  assert.match(keruvPublicChatPolicy, /left\(coalesce\(command_key, ''\), 11\) = 'protection_'/);
  assert.match(keruvPublicChatPolicy, /private\.has_space_permission\(channel\.space_id, 'view_channels'\)/);
  assert.match(keruvPublicChatPolicy, /private\.can_view_private_community_channel\(channel\.space_id\)/);
  assert.match(keruvPublicChatPolicy, /not private\.is_community_kicked\(\)/);
  assert.match(rafaelTimeoutVisibility, /community_bot_messages_read_own_rafael_timeout/);
});


testCase("KÉRUV protection messages render their body as normal chat text instead of inheriting the hidden bot-card body style", () => {
  assert.ok(page.includes('(message.isBotMessage && (message.botKey === "rafael" || message.botKey === "keruv") ? " community-chat-message-bot-normal" : "")'));
  assert.ok(chatCoreStyles.includes(".community-chat-message-bot-normal .community-chat-message-body"));
  assert.ok(chatCoreStyles.includes("display: block !important;"));
  assert.ok(page.includes('message.isBotMessage && message.botKey !== "rafael" && message.botKey !== "keruv"'));
  assert.ok(page.includes("message.body && !communityPollsByMessageId[message.id]"));
});


testCase("CommunityPage initializes activeSpace before effects and derived moderation holds", () => {
  const stateIndex = page.indexOf("const [activeSpace, setActiveSpace] = useState<CommunitySpace | null>(null)");
  const urgentHoldIndex = page.indexOf("const isCommunityMiguelUrgentHeld =");
  assert.ok(stateIndex >= 0, "activeSpace state must exist");
  assert.ok(urgentHoldIndex > stateIndex, "activeSpace is initialized before urgent-hold derivation");
});

testCase("community composer and send button honor all active write restrictions", () => {
  assert.match(page, /isCommunityInteractionBlocked = isCommunityTimedOut \|\| isCommunityRaidHeld \|\| isCommunityMiguelUrgentHeld/);
  assert.match(page, /disabled=\{!canWriteActiveChannel \|\| sending \|\| isCommunityInteractionBlocked\}/);
  assert.ok(page.includes("const disabled = ("));
  assert.ok(page.includes("!rawValue.trim() && !attachmentFile"));
  assert.ok(page.includes("!canWriteActiveChannel || isCommunityInteractionBlocked;"));
  assert.ok(page.includes("composerSendButtonRef.current.disabled = disabled;"));
});


testCase("remote chat events hydrate only changed rows and reconcile bot/deletion state locally", () => {
  assert.match(page, /const loadMessages = useCallback\(async \(channelId: string, onlyMessageIds\?: string\[\]\)/);
  assert.match(page, /\.in\("id", onlyMessageIds\)/);
  assert.match(page, /messageHydrationReadyChannelRef\.current === channelId \? targetedIds : undefined/);
  assert.match(page, /const pendingRealtimeMessageIds = pendingRealtimeMessageIdsRef\.current/);
  assert.match(page, /pendingRealtimeMessageIds\.add\(incomingId \?\? "\*"\)/);
  assert.match(page, /persistedById\.set\(item\.id, item\)/);
  assert.match(page, /setCommunityPollsByMessageId\(\(current\) => \(\{ \.\.\.current, \.\.\.pollsByMessageId \}\)\)/);
  assert.match(page, /setMentionDisplayNames\(\(current\) => \(\{ \.\.\.current, \.\.\.canonicalMentionNames \}\)\)/);
  assert.match(page, /const botMessage: Message =/);
  assert.match(page, /setMessages\(\(current\) => current\.filter\(\(item\) => item\.id !== deletedId\)\)/);
  assert.match(page, /delete next\[deletedId\]/);
});


testCase("PreICFES message hydration skips the global role badge query and uses space-scoped assignments", () => {
  const loadStart = page.indexOf("const loadMessages = useCallback");
  const loadEnd = page.indexOf("\n  }, [channels, activeSpaceId, activeSpaceType]);", loadStart);
  const loadFlow = page.slice(loadStart, loadEnd);
  assert.match(loadFlow, /activeSpaceType === "preicfes"\s*\?\s*Promise\.resolve\(\{ data: \[\], error: null \}\)\s*:\s*supabase\.from\("community_public_role_badges"\)/);
  assert.match(loadFlow, /activeSpaceType === "preicfes" && activeSpaceId && authorIds\.length\s*\?\s*supabase\.from\("community_space_member_roles"\)/);
  assert.match(loadFlow, /if \(activeSpaceType === "preicfes" && activeSpaceId && authorIds\.length\)/);
  assert.match(loadFlow, /supabase\.from\("community_role_catalog"\)/);
});


testCase("publishing a poll hydrates only its new message instead of the full channel history", () => {
  const createStart = page.indexOf("async function createCommunityPoll()");
  const createEnd = page.indexOf("async function toggleCommunityPollOption", createStart);
  const createFlow = page.slice(createStart, createEnd);
  assert.match(createFlow, /if \(payload\.message_id\)\s*\{\s*await loadMessages\(channel\.id, \[payload\.message_id\]\);\s*\} else \{\s*await loadMessages\(channel\.id\);\s*\}/);
});


testCase("poll hydration queries only the signed-in member's recorded votes", () => {
  assert.match(page, /const viewerVotesResult = pollIds\.length && userId\s*\? await supabase\.from\("community_message_poll_votes"\)[\s\S]*?\.in\("poll_id", pollIds\)[\s\S]*?\.eq\("user_id", userId\)/);
});


testCase("KÉRUV clean chat is Founder-only, confirmed, audited and scoped to the active channel", () => {
  assert.match(page, /cleanChatCommand\s*&&\s*!window\.confirm/);
  assert.match(page, /confirm_clean_chat: cleanChatCommand/);
  assert.match(page, /payload\.message\.command_key === "founder_clean_chat"/);
  assert.match(keruvCommandRoute, /verifyPlatformAdmin\(supabase\)/);
  assert.match(keruvCommandRoute, /payload\.confirm_clean_chat !== true/);
  assert.match(keruvCommandRoute, /supabase\.rpc\("keruv_clean_community_channel_chat"/);
  assert.match(keruvCommandRoute, /from\("community-attachments"\)[\s\S]*?remove\(batch\)/);
  assert.match(cleanChatRpcFix, /private\.is_community_founder\(\)/);
  assert.match(cleanChatRpcFix, /delete from public\.community_messages[\s\S]*?delete from public\.community_bot_messages/);
  assert.match(cleanChatRpcFix, /insert into private\.community_security_audit/);
  assert.doesNotMatch(cleanChatRpcFix, /delete from public\.community_channels/);
  assert.doesNotMatch(cleanChatRpcFix, /delete from public\.community_member_profiles/);
});

testCase("community attachment preview clears after confirmed upload and sent images open inside the chat", () => {
  assert.match(page, /className="community-chat-file-pending has-image-preview"/);
  assert.match(page, /className="community-chat-file-pending-image"/);
  assert.match(page, /attachmentAcceptedByServer = true/);
  assert.match(page, /setAttachmentFile\(\(current\) => current === submittedFile \? null : current\)/);
  assert.match(page, /!attachmentAcceptedByServer/);
  assert.match(page, /const attachmentPreviewUrl = useObjectUrl\(attachmentFile\)/);
  assert.doesNotMatch(page, /community-chat-file-pending[\s\S]{0,400}attachmentFile\.name/);
  assert.match(page, /onClick=\{\(\) => setAttachmentPreview\(\{/);
  assert.doesNotMatch(page, /<a href=\{message\.attachment_url\}[^>]*target="_blank"/);
});


const messageInsertRlsFix = await readFile(new URL("../supabase/migrations/20261205154653_community_message_insert_rls_recursion_fix.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));

testCase("community message inserts validate reply parents without recursive message-table RLS", () => {
  assert.ok(messageInsertRlsFix.includes("drop policy if exists community_messages_insert_as_self"));
  assert.ok(messageInsertRlsFix.includes("private.can_reply_to_community_message(reply_to_message_id, channel_id)"));
  assert.ok(messageInsertRlsFix.includes("private.can_write_community_channel(channel_id)"));
  assert.ok(messageInsertRlsFix.includes("private.can_access_community_space(channel.space_id)"));
  assert.ok(!messageInsertRlsFix.includes("from public.community_messages parent"));
});


testCase("channel chat keeps the composer pinned to the bottom on mobile and desktop", () => {
  const feedStart = page.indexOf('<div ref={feedScrollRef}');
  const composerStart = page.indexOf('className={"community-chat-composer-wrap"', feedStart);
  assert.ok(feedStart >= 0 && composerStart > feedStart, "the feed and composer must remain separate siblings");
  assert.match(communityStyles, /\.community-page \.community-chat-column[\s\S]{0,260}display: flex !important[\s\S]*?flex-direction: column !important/);
  assert.match(communityStyles, /\.community-page \.community-chat-column[\s\S]{0,320}display: flex !important[\s\S]*?flex-direction: column !important[\s\S]*?min-height: 0 !important/);
  assert.match(communityStyles, /flex: 1 1 0% !important/);
  assert.match(communityStyles, /flex: 0 0 auto !important/);
  assert.match(page, /new ResizeObserver\(preserveLatestMessage\)/);
  assert.match(page, /if \(!shouldStickToBottomRef\.current\) return;/);
});


testCase("VC in light community theme uses a white canvas without changing profile tiles or call controls", () => {
  const lightVcStart = communityMeetingStyles.lastIndexOf("/* Light community theme: brighten only the VC canvas.");
  assert.ok(lightVcStart >= 0, "the light VC surface override must be present");
  const lightVcRules = communityMeetingStyles.slice(lightVcStart, communityMeetingStyles.indexOf("/* Light theme typography", lightVcStart));
  assert.match(lightVcRules, /data-community-surface="light"/);
  assert.match(lightVcRules, /\.ps-meetings-room:not\(\.is-backgrounded\)[\s\S]*?background:#fff!important/);
  assert.match(lightVcRules, /\.ps-meetings-stage[\s\S]*?background:#fff!important/);
  assert.doesNotMatch(lightVcRules, /ps-meetings-camera-tile|ps-meetings-controls|ps-meetings-controlbar/);
});


testCase("VC light theme uses black control captions and profile name while raising the mobile solo tile by 60px", () => {
  const lightVcTypography = communityMeetingStyles.slice(communityMeetingStyles.lastIndexOf("/* Light theme typography for voice controls"));
  assert.match(lightVcTypography, /data-community-surface="light"/);
  assert.match(lightVcTypography, /\.ps-meetings-control-group > small[\s\S]*?color:#111318!important/);
  assert.match(lightVcTypography, /\.ps-meetings-camera-name-text[\s\S]*?color:#111318!important/);
  assert.match(lightVcTypography, /background:rgb\(255 255 255 \/ 94%\)!important/);
  assert.match(lightVcTypography, /translate3d\(0,-60px,0\)!important/);
  assert.doesNotMatch(lightVcTypography.slice(0, lightVcTypography.indexOf("/*", 4)), /\.ps-meetings-controls\s*\{/);
});


testCase("VC light theme renders chat, roster, reactions and all action popovers with white surfaces on desktop and mobile", () => {
  const lightPanels = communityMeetingStyles.slice(communityMeetingStyles.lastIndexOf("/* Light theme: every in-call popup/panel"));
  assert.match(lightPanels, /body:has\(\.community-page\[data-community-surface="light"\]\)/);
  for (const selector of [
    "ps-meetings-chat-panel",
    "ps-meetings-participants",
    "ps-meetings-reaction-panel",
    "ps-meetings-device-menu-portal",
    "ps-meetings-sound-menu",
    "ps-meetings-more-menu",
  ]) {
    assert.ok(lightPanels.includes(selector), `missing light theme surface rule for ${selector}`);
  }
  assert.match(lightPanels, /background:#fff!important/);
  assert.match(lightPanels, /color:#17191d!important/);
  assert.match(lightPanels, /@media \(max-width:760px\)/);
  assert.doesNotMatch(lightPanels, /\.ps-meetings-controlbar\s*\{[^}]*background:#fff!important/);
  assert.doesNotMatch(lightPanels, /\.ps-meetings-controlbar\s*\{[\s\S]*?background:#fff!important/);
});


testCase("VC light-theme final polish keeps device scroll thumb grey, removes separators and clears the fullscreen header", () => {
  const finalLightFixes = communityMeetingStyles.slice(communityMeetingStyles.lastIndexOf("/* Final light-theme corrections from VC review screenshots."));
  assert.match(finalLightFixes, /scrollbar-color:#858b94 #fff!important/);
  assert.match(finalLightFixes, /::-webkit-scrollbar-track[\s\S]*?background:#fff!important/);
  assert.match(finalLightFixes, /::-webkit-scrollbar-thumb[\s\S]*?#abb1ba 0%,#69717c 100%/);
  assert.match(finalLightFixes, /\.ps-meetings-device-menu > header\.is-separated[\s\S]*?border-top:0!important/);
  assert.match(finalLightFixes, /\.ps-meetings-volume-control[\s\S]*?border-bottom:0!important/);
  assert.match(finalLightFixes, /\.ps-meetings-chat-header > button:hover[\s\S]*?background:#f0f1f3!important/);
  assert.match(finalLightFixes, /\.ps-meetings-chat-header > button:focus-visible[\s\S]*?box-shadow:none!important/);
  assert.match(finalLightFixes, /\.ps-meetings-room\.is-fullscreen \.ps-meetings-fullscreen-topbar[\s\S]*?background:#fff!important/);
  assert.match(finalLightFixes, /\.ps-meetings-fullscreen-brand strong[\s\S]*?color:#17191d!important/);
});


testCase("meeting reaction panel has no Todos tile or expanded all-reactions catalogue", () => {
  assert.doesNotMatch(meetingComponent, /data-reaction-label=\{allReactionsOpen \? "Cerrar catálogo" : "Todos"\}/);
  assert.doesNotMatch(meetingComponent, /<small>\{allReactionsOpen \? "Cerrar" : "Todos"\}<\/small>/);
  assert.doesNotMatch(meetingComponent, /allReactionsOpen/);
  assert.doesNotMatch(meetingComponent, /MEETING_REACTION_NAMES|getMeetingReactionLabel/);
  assert.match(meetingComponent, /QUICK_MEETING_REACTIONS\.map/);
  assert.match(meetingComponent, /MEETING_REACTION_PRESETS\.map/);
  assert.match(meetingComponent, /MEETING_REACTION_GRID\]/);
});

testCase("teacher private channel locks have a white badge and inherit the channel glyph color in light theme", () => {
  assert.match(page, /channel\.slug === "sala-de-profesores" \|\| channel\.slug === "voz-de-profesores"/);
  assert.match(styles, /body:has\(\.community-page\[data-community-surface="light"\]\)[\s\S]*?community-private-channel-lock\.is-teacher-channel[\s\S]*?background:#fff!important/);
  assert.match(styles, /community-private-channel-lock\.is-teacher-channel[\s\S]*?color:inherit!important/);
  assert.match(styles, /community-private-channel-lock\.is-teacher-channel[\s\S]*?stroke:currentColor!important/);
});

testCase("quick reactions are shifted 7px right and use six columns after removing Todos", () => {
  const quickReactionShift = communityMeetingStyles.slice(communityMeetingStyles.lastIndexOf("/* The quick reaction row now has six options"));
  assert.match(quickReactionShift, /width:calc\(100% - 7px\)!important/);
  assert.match(quickReactionShift, /margin-left:7px!important/);
  assert.match(quickReactionShift, /grid-template-columns:repeat\(6,minmax\(0,1fr\)\)!important/);
});


testCase("meeting divider lines stay removed in both light and dark themes", () => {
  const globalMeetingRules = communityMeetingStyles.slice(communityMeetingStyles.lastIndexOf("/* Global divider removal requested for the meeting UI."));
  assert.match(globalMeetingRules, /\.ps-meetings-device-menu > header\.is-separated[\s\S]*?border-top:0!important/);
  assert.match(globalMeetingRules, /\.ps-meetings-device-menu \.ps-meetings-volume-control[\s\S]*?border-bottom:0!important/);
  assert.match(globalMeetingRules, /\.ps-meetings-reaction-panel \.ps-meetings-reaction-quick[\s\S]*?border-bottom:0!important/);
  assert.match(globalMeetingRules, /\.ps-meetings-reaction-panel \.ps-meetings-reaction-presets[\s\S]*?border-top:0!important/);
  assert.match(globalMeetingRules, /ps-meetings-reaction-panel > hr[\s\S]*?display:none!important/);
  assert.doesNotMatch(globalMeetingRules.slice(0, globalMeetingRules.indexOf("/*", 4)), /data-community-surface=/);
});


testCase("meeting messages have an index for the channel foreign key at community scale", () => {
  assert.match(meetingChannelIndexMigration, /create index if not exists community_meeting_messages_channel_id_idx/i);
  assert.match(meetingChannelIndexMigration, /on public\.community_meeting_messages\s*\(channel_id\)/i);
});


testCase("meeting session/channel composite foreign key is indexed for joins and cascades", () => {
  assert.match(meetingSessionChannelIndexMigration, /create index if not exists community_meeting_messages_session_channel_idx/i);
  assert.match(meetingSessionChannelIndexMigration, /on public\.community_meeting_messages\s*\(session_id, channel_id\)/i);
});

testCase("KÉRUV blocked-link notices are private to the author and source message", () => {
  assert.match(deleteRoute, /async function publishKeruvNotice\(\s*channelId: string,\s*key: string,\s*targetUserId: string,\s*sourceMessageId: string,/);
  assert.match(deleteRoute, /await publishKeruvNotice\(channelId, noticeKey, user\.id, attemptId\)/);
  assert.match(deleteRoute, /\.contains\("metadata",\s*\{\s*source_message_id: sourceMessageId,\s*target_user_id: targetUserId,/);
});


testCase("last message action pill stays fully framed and clear of the feed edge", () => {
  assert.ok(page.includes('index === visibleMessages.length - 1 ? " community-chat-message-last"'));
  assert.ok(chatCoreStyles.includes(".community-chat-message-last {"));
  assert.ok(chatCoreStyles.includes("z-index: 61 !important;"));
  assert.ok(chatCoreStyles.includes("content-visibility: visible !important;"));
  assert.ok(chatCoreStyles.includes("contain: none !important;"));
  assert.ok(chatCoreStyles.includes("overflow: visible !important;"));
  assert.ok(chatCoreStyles.includes("top: -11px !important;"));
  assert.ok(chatCoreStyles.includes("height: 38px !important;"));
  assert.ok(chatCoreStyles.includes("border-radius: 10px !important;"));
  assert.ok(communityStyles.includes("padding: 16px 0 38px !important;"));
});;


testCase("empty channel welcome heading uses black text in the light community theme", () => {
  assert.match(styles, /data-community-surface="light"\] \.community-layout \.community-chat-welcome h2\s*\{[\s\S]*?color:\s*#111318\s*!important[\s\S]*?-webkit-text-fill-color:\s*#111318\s*!important/);
});


testCase("tablet chat typography, channel title and emoji controls are enlarged without changing phone breakpoints", () => {
  assert.match(chatCoreStyles, /@media \(min-width: 768px\) and \(max-width: 1100px\)/);
  assert.match(chatCoreStyles, /community-chat-title h1[\s\S]*?font-size: 14px !important/);
  assert.match(chatCoreStyles, /community-chat-message-body[\s\S]*?font-size: 16px !important/);
  assert.match(chatCoreStyles, /community-chat-author-link[\s\S]*?font-size: 12px !important/);
  assert.match(chatCoreStyles, /community-chat-composer-emoji-picker button[\s\S]*?font-size: 24px !important/);
  assert.match(chatCoreStyles, /community-chat-reaction-picker button[\s\S]*?font-size: 22px !important/);
  assert.match(chatCoreStyles, /community-chat-composer-emoji-trigger svg[\s\S]*?width: 22px !important/);
});
