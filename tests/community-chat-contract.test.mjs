import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [page, route, deleteRoute, migration, sanitizer, styles, editMigration, socialMentionSearch, socialMentionResolution, socialProfiles, socialMentionCompatibility, privateMentionResolution, profileRoute, roleBadgesView, livePage, communityStyles, profileUiStyles, legacyProjection, communityThemeCss, massMentionMigration, imageOnlyMigration, pollMigration, pollRealtimeMigration, api, pollFounderHelperFix, pollIrreversibleMigration, pollNoChangeMigration, pollExpirationMigration, typingRealtimeMigration, typingReadAccessScopeMigration, keruvPublicChatPolicy, chatCoreStyles, privatePostgresChangeTopicsMigration, meetingRoom, serverOwnedDeleteBroadcastsMigration, communityAttachmentAccessMigration, communityAttachmentAuthorPathMigration] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261121161453_community_channel_chat_messages.sql", import.meta.url), "utf8"),
  readFile(new URL("../lib/security/sanitize-raster-image.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261121017000_community_message_editing_and_mentions.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261121161524_community_member_profile_mentions.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261121161528_community_member_profile_mentions_resolution.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261121161520_community_independent_member_profiles.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261121161649_community_social_mention_compatibility.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261121161849_community_private_mention_target_visibility.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/profile/[userId]/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261121161616_community_public_role_badges_view.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/en-vivo/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8"),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261121162133_retire_legacy_game_profile_community_projection.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/peakscore-community-theme.module.css", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261130153658_community_everyone_mentions.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261130182341_community_chat_image_only.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261130180538_community_founder_polls.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261130182610_community_poll_realtime.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/polls/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261130193201_community_poll_founder_helper_fix.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261130194936_community_poll_irreversible_votes.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261130195223_community_poll_no_change.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261130200201_community_poll_expiration_cleanup.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201040654_community_typing_broadcast_private_channels.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204175942_community_realtime_broadcast_authorization.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202145624_rafael_timeout_notice_visibility.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/community-chat-live.css", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204182527_community_private_postgres_change_topics.sql", import.meta.url), "utf8"),
  readFile(new URL("../components/community/CommunityMeetingRoom.tsx", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204183111_community_server_owned_delete_broadcasts.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204184731_community_attachment_channel_access.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204185007_community_attachment_author_path_guard.sql", import.meta.url), "utf8"),
]);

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

testCase("Founder sees only the two compact composer actions; members open the image picker directly", () => {
  assert.match(page, /Subir una imagen/);
  assert.match(page, /Crear encuesta/);
  assert.match(page, /accept="image\/png,image\/jpeg,image\/webp"/);
  assert.match(page, /onClick=\{\(\) => fileInputRef\.current\?\.click\(\)\}/);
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
  assert.match(page, /\.on\("broadcast",\s*\{\s*event: "message_deleted"\s*\}/);
  assert.match(page, /payload\.message_id/);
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

testCase("expired community polls are deleted by backend cron and disappear from private Broadcast chat feeds", () => {
  assert.match(pollExpirationMigration, /create index if not exists community_message_polls_expires_at_idx/);
  assert.match(pollExpirationMigration, /cron\.schedule\(\s*'community-poll-expiration'\s*,\s*'10 seconds'/);
  assert.match(pollExpirationMigration, /delete from public\.community_messages/);
  assert.match(pollExpirationMigration, /poll\.expires_at <= statement_timestamp\(\)/);
  assert.match(pollExpirationMigration, /community-poll-expiration-history-cleanup/);
  assert.doesNotMatch(page, /\.on\("postgres_changes",\s*\{\s*event:\s*"DELETE",\s*schema:\s*"public",\s*table:\s*"community_messages"/);
  assert.match(page, /\.on\("broadcast",\s*\{\s*event:\s*"message_deleted"\s*\}/);
  assert.match(serverOwnedDeleteBroadcastsMigration, /create trigger community_messages_private_delete_broadcast[\s\S]*?after delete on public\.community_messages/i);
  assert.match(serverOwnedDeleteBroadcastsMigration, /'community-messages-' \|\| old\.channel_id::text/);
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
  assert.match(api, /console\.error\("\[community-polls\] create RPC failed", \{ code \}\)/);
  assert.match(api, /return fail\("No se pudo publicar la encuesta\.", 503, code\)/);
  assert.match(page, /const \[pollError, setPollError\] = useState\(""/);
  assert.match(page, /className="community-poll-error" role="alert"/);
  assert.match(page, /setPollError\(publishError instanceof Error \? publishError\.message/);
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
  assert.match(page, /message\.author\?\.roles\?\.filter\(\(role\) => role\.display_as_badge &&/);
  assert.match(page, /!\(message\.isBotMessage && role\.role_key === "bot"\)/);
  assert.match(page, /COMMUNITY_ROLE_ICON_PATHS\[role\.role_key\] \?\? COMMUNITY_ROLE_ICON_PATHS\.miembro/);
  assert.match(page, /className="community-chat-role-icon"/);
  assert.match(page, /className="community-chat-role-icon"[\s\S]*?community-chat-role-icon-image[\s\S]*?<time dateTime=\{message\.created_at\}/);
  assert.match(page, /aria-label=\{role\.label \+ "\. Ver información del rol"\}/);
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
  assert.match(communityStyles, /\.community-page \.community-member-avatar > i\.is-online/);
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
  const channelEffectStart = page.indexOf("if (!activeChannelId || !userId) return;");
  const presenceEffectStart = page.indexOf("// Global presence carries online state and the member's current voice-channel session.");
  const visibleMessagesStart = page.indexOf("const visibleMessages = useMemo");
  assert.ok(channelEffectStart >= 0 && presenceEffectStart > channelEffectStart && visibleMessagesStart > presenceEffectStart);
  const channelEffect = page.slice(channelEffectStart, presenceEffectStart);
  const presenceEffect = page.slice(presenceEffectStart, visibleMessagesStart);
  assert.doesNotMatch(channelEffect, /refreshStats\(/);
  const voicePresenceUpdaterStart = page.indexOf("const updateCommunityVoicePresence = useCallback");
  const voicePresenceUpdaterEnd = page.indexOf("const typingExpiryTimersRef", voicePresenceUpdaterStart);
  assert.ok(voicePresenceUpdaterStart >= 0 && voicePresenceUpdaterEnd > voicePresenceUpdaterStart);
  const voicePresenceUpdater = page.slice(voicePresenceUpdaterStart, voicePresenceUpdaterEnd);
  assert.match(
    voicePresenceUpdater,
    /presence\.track\(\{[\s\S]*?online_at: presenceOnlineAtRef\.current[\s\S]*?voice_channel_id: next\.channelId[\s\S]*?voice_space_id: next\.spaceId[\s\S]*?voice_joined_at: next\.joinedAt/,
  );
  assert.match(presenceEffect, /presenceReconnectKey/);
  assert.doesNotMatch(presenceEffect, /typing_channel_id|typing_name|typing_expires_at/);
  assert.doesNotMatch(page.slice(page.indexOf("function updateCommunityTyping"), page.indexOf("function updateComposerMentionSearch")), /presence\.track/);
  assert.match(channelEffect, /\.on\("broadcast", \{ event: "typing" \}/);
  assert.match(channelEffect, /community-messages-" \+ channelId, \{\s*config: \{ private: true \}/);
  assert.match(channelEffect, /await supabase\.auth\.getSession\(\)/);
  assert.match(channelEffect, /expires_at \* 1000 <= Date\.now\(\) \+ 30000/);
  assert.match(channelEffect, /supabase\.realtime\.setAuth\(activeSession\.access_token\)/);
  assert.match(typingRealtimeMigration, /create policy community_chat_typing_broadcast_read[\s\S]*?extension = 'broadcast'/);
  const scopedTypingReadPolicyStart = typingReadAccessScopeMigration.indexOf("create policy community_chat_typing_broadcast_read");
  const scopedTypingSendPolicyMarker = typingReadAccessScopeMigration.indexOf("create policy community_chat_typing_broadcast_send", scopedTypingReadPolicyStart);
  assert.ok(scopedTypingReadPolicyStart >= 0 && scopedTypingSendPolicyMarker > scopedTypingReadPolicyStart);
  const scopedTypingReadPolicy = typingReadAccessScopeMigration.slice(scopedTypingReadPolicyStart, scopedTypingSendPolicyMarker);
  assert.match(scopedTypingReadPolicy, /for\s+select\s+to\s+authenticated/i);
  assert.match(scopedTypingReadPolicy, /private\.has_space_permission\([\s\S]*?'view_channels'/);
  assert.match(scopedTypingReadPolicy, /private\.can_view_private_community_channel\(/);
  assert.match(scopedTypingReadPolicy, /private\.is_community_enabled\(\)/);
  assert.doesNotMatch(scopedTypingReadPolicy, /is_read_only\s*=\s*false|send_messages/);
  const scopedTypingSendPolicyStart = typingReadAccessScopeMigration.indexOf("create policy community_chat_typing_broadcast_send");
  const scopedTypingSendPolicyEnd = typingReadAccessScopeMigration.indexOf("commit;", scopedTypingSendPolicyStart);
  assert.ok(scopedTypingSendPolicyStart >= 0 && scopedTypingSendPolicyEnd > scopedTypingSendPolicyStart);
  const scopedTypingSendPolicy = typingReadAccessScopeMigration.slice(scopedTypingSendPolicyStart, scopedTypingSendPolicyEnd);
  assert.match(scopedTypingSendPolicy, /for\s+insert\s+to\s+authenticated/i);
  assert.match(scopedTypingSendPolicy, /private\.has_space_permission\(channel\.space_id, 'view_channels'\)/);
  assert.match(scopedTypingSendPolicy, /private\.has_space_permission\(channel\.space_id, 'send_messages'\)/);
  assert.match(scopedTypingSendPolicy, /channel\.is_read_only = false/);
  assert.match(scopedTypingSendPolicy, /private\.can_view_private_community_channel\(channel\.space_id\)/);
  assert.match(scopedTypingSendPolicy, /private\.is_community_enabled\(\)/);
  assert.match(scopedTypingSendPolicy, /realtime\.topic\(\)/);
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
  assert.match(presenceEffect, /\}, \[userId, presenceReconnectKey, activeSpace\?\.id\]\);/);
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
  const channelEffectStart = page.indexOf("if (!activeChannelId || !userId) return;");
  const presenceEffectStart = page.indexOf("// Global presence carries online state and the member's current voice-channel session.");
  const channelEffect = page.slice(channelEffectStart, presenceEffectStart);
  assert.match(channelEffect, /payload\.new && "author_id" in payload\.new && payload\.new\.author_id === userId/);
  assert.match(channelEffect, /window\.setTimeout\([\s\S]*?\}, 120\)/);
  assert.match(page, /\.\.\.current\.filter\(\(item\) => item\.channel_id === channelId && \([\s\S]*?item\.pending[\s\S]*?hydratedMessageIds\.has\(item\.id\)[\s\S]*?newestHydratedTimestamp[\s\S]*?\)\)/);
  assert.match(page, /The current tab already reconciles its own optimistic send/);
});

testCase("Rafael warnings have a visible alert marker and KÉRUV timeouts keep read access while disabling chat actions", () => {
  assert.match(page, /community-chat-rafael-warning-pill/);
  assert.match(page, /message\.commandKey\?\.startsWith\("warning_"\)/);
  assert.match(page, /communityTimeoutRestriction/);
  assert.match(page, /get_my_community_access_status/);
  assert.match(page, /<strong>\{isCommunityMiguelUrgentHeld \? "Contención urgente de MIGUEL" : isCommunityRaidHeld \? "Protección temporal de MIGUEL" : "Silencio temporal"\}<\/strong>/);
  assert.match(page, /className="community-chat-timeout-countdown"/);
  assert.match(page, /className="community-chat-timeout-expiry"/);
  assert.match(page, /<span className="community-chat-timeout-readonly">Puedes seguir leyendo<\/span>/);
  assert.match(page, /disabled=\{activeChannel\?\.is_read_only \|\| sending \|\| isCommunityInteractionBlocked\}/);
  assert.match(page, /const disabled = \(\s*!rawValue\.trim\(\) && !attachmentFile\s*\) \|\| sending \|\| uploadingAttachment \|\| Boolean\(activeChannel\?\.is_read_only\) \|\| isCommunityInteractionBlocked/);
  assert.match(page, /composerSendButtonRef\.current\.disabled !== disabled/);
  assert.match(page, /setCommunityTimeoutRestriction\(\{[\s\S]*expires_at: metadata\.expires_at/);
  assert.match(chatCoreStyles, /\.community-chat-rafael-warning-pill/);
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
  assert.match(keruvPublicChatPolicy, /community_bot_messages_read_own_rafael_timeout/);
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
  assert.match(page, /disabled=\{activeChannel\?\.is_read_only \|\| sending \|\| isCommunityInteractionBlocked\}/);
  assert.ok(page.includes("const disabled = ("));
  assert.ok(page.includes("!rawValue.trim() && !attachmentFile"));
  assert.ok(page.includes("Boolean(activeChannel?.is_read_only) || isCommunityInteractionBlocked;"));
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


testCase("all Community Postgres Changes topics are private and scoped to their real owner or space", () => {
  assert.match(page, /supabase\.channel\("community-roster-events-" \+ activeSpace\.id,\s*\{\s*config:\s*\{\s*private:\s*true\s*\}/);
  assert.match(page, /supabase\.channel\("community-access-status-" \+ userId,\s*\{\s*config:\s*\{\s*private:\s*true\s*\}/);
  assert.match(page, /supabase\.channel\("community-space-access-" \+ userId \+ "-" \+ spaceId,\s*\{\s*config:\s*\{\s*private:\s*true\s*\}/);
  assert.match(page, /supabase\.channel\("community-unread-" \+ activeSpaceId,\s*\{\s*config:\s*\{\s*private:\s*true\s*\}/);
  assert.match(page, /supabase\.channel\("community-presence",\s*\{[\s\S]*?config:\s*\{\s*private:\s*true/);
  assert.match(meetingRoom, /supabase\.channel\("peakscore-meeting-chat-" \+ meetingSessionId,\s*\{\s*config:\s*\{\s*private:\s*true\s*\}/);

  assert.match(privatePostgresChangeTopicsMigration, /create policy community_roster_events_private_topic_read[\s\S]*?private\.has_space_permission\(space\.id, 'view_channels'\)/);
  assert.match(privatePostgresChangeTopicsMigration, /create policy community_access_status_events_private_topic_read[\s\S]*?auth\.uid\(\)[\s\S]*?community-access-status-/);
  assert.match(privatePostgresChangeTopicsMigration, /create policy community_space_access_events_private_topic_read[\s\S]*?community-space-access-[\s\S]*?space\.id::text/);
  assert.match(privatePostgresChangeTopicsMigration, /create policy community_unread_private_topic_read[\s\S]*?private\.has_space_permission\(space\.id, 'view_channels'\)/);
  assert.match(privatePostgresChangeTopicsMigration, /create policy community_meeting_chat_private_topic_read[\s\S]*?meeting\.ended_at is null[\s\S]*?private\.has_space_permission\(channel\.space_id, 'view_channels'\)/);
  assert.doesNotMatch(privatePostgresChangeTopicsMigration, /for insert|with check/i);
});


testCase("deletions are broadcast by server triggers to their exact private channel or meeting", () => {
  assert.doesNotMatch(page, /\.on\("postgres_changes",\s*\{\s*event:\s*"DELETE",\s*schema:\s*"public",\s*table:\s*"community_messages"/);
  assert.doesNotMatch(meetingRoom, /\.on\("postgres_changes",\s*\{\s*event:\s*"DELETE",\s*schema:\s*"public",\s*table:\s*"community_meeting_messages"/);
  assert.match(page, /\.on\("broadcast",\s*\{\s*event:\s*"message_deleted"\s*\}/);
  assert.match(page, /payload\.channel_id !== channelId/);
  assert.match(meetingRoom, /\.on\("broadcast",\s*\{\s*event:\s*"message_deleted"\s*\}/);
  assert.match(meetingRoom, /payload\.session_id !== meetingSessionId/);
  assert.match(serverOwnedDeleteBroadcastsMigration, /create trigger community_messages_private_delete_broadcast[\s\S]*?after delete on public\.community_messages/i);
  assert.match(serverOwnedDeleteBroadcastsMigration, /'community-messages-' \|\| old\.channel_id::text/);
  assert.match(serverOwnedDeleteBroadcastsMigration, /create trigger community_meeting_messages_private_delete_broadcast[\s\S]*?after delete on public\.community_meeting_messages/i);
  assert.match(serverOwnedDeleteBroadcastsMigration, /'peakscore-meeting-chat-' \|\| old\.session_id::text/);
});

testCase("clients may publish only their own strict typing event, not impersonate members or forge deletion events", () => {
  assert.match(serverOwnedDeleteBroadcastsMigration, /event = 'typing'/);
  assert.match(serverOwnedDeleteBroadcastsMigration, /payload ->> 'user_id' = \(select auth\.uid\(\)\)::text/);
  assert.match(serverOwnedDeleteBroadcastsMigration, /jsonb_typeof\(payload -> 'typing'\) = 'boolean'/);
  assert.match(serverOwnedDeleteBroadcastsMigration, /\(payload - 'user_id' - 'typing'\) = '\{\}'::jsonb/);
  assert.match(serverOwnedDeleteBroadcastsMigration, /revoke all on function private\.broadcast_community_message_deleted\(\) from public, anon, authenticated/i);
  assert.match(serverOwnedDeleteBroadcastsMigration, /revoke all on function private\.broadcast_community_meeting_message_deleted\(\) from public, anon, authenticated/i);
});


testCase("Rafael timeout notices keep self-only row access and evaluate auth.uid once per statement", async () => {
  const rafaelTimeoutPolicy = await readFile(
    new URL("../supabase/migrations/20261204184347_rafael_timeout_rls_initplan.sql", import.meta.url),
    "utf8",
  );
  assert.match(
    rafaelTimeoutPolicy,
    /create policy community_bot_messages_read_own_rafael_timeout[\s\S]*?for\s+select\s+to\s+authenticated/i,
  );
  assert.match(rafaelTimeoutPolicy, /metadata ->> 'target_user_id'\) = \(select auth\.uid\(\)\)::text/);
  assert.match(rafaelTimeoutPolicy, /bot_key = 'rafael'[\s\S]*?command_key = 'automatic_timeout'/);
  assert.match(rafaelTimeoutPolicy, /private\.has_space_permission\(channel\.space_id, 'view_channels'\)/);
  assert.match(rafaelTimeoutPolicy, /private\.can_view_private_community_channel\(channel\.space_id\)/);
  assert.doesNotMatch(rafaelTimeoutPolicy, /metadata ->> 'target_user_id'\) = \(auth\.uid\(\)\)::text/);
});


testCase("community attachment downloads require active membership and visibility of the exact channel", () => {
  assert.match(communityAttachmentAccessMigration, /drop policy if exists community_attachments_read_visible_messages on storage\.objects/i);
  assert.match(communityAttachmentAccessMigration, /bucket_id = 'community-attachments'/);
  assert.match(communityAttachmentAccessMigration, /private\.is_community_enabled\(\)/);
  assert.match(communityAttachmentAccessMigration, /not private\.is_community_kicked\(\)/);
  assert.match(communityAttachmentAccessMigration, /message\.attachment_path = objects\.name/);
  assert.match(communityAttachmentAccessMigration, /channel\.is_archived = false/);
  assert.match(communityAttachmentAccessMigration, /private\.has_space_permission\(channel\.space_id, 'view_channels'\)/);
  assert.match(communityAttachmentAccessMigration, /private\.can_view_private_community_channel\(channel\.space_id\)/);
  assert.match(communityAttachmentAccessMigration, /create policy community_attachments_read_visible_messages[\s\S]*?for select\s+to authenticated/i);
});


testCase("messages cannot reference another member's attachment object", () => {
  assert.match(communityAttachmentAuthorPathMigration, /create policy community_message_attachment_path_owner_guard[\s\S]*?as restrictive[\s\S]*?for insert\s+to authenticated/i);
  assert.ok(communityAttachmentAuthorPathMigration.includes("attachment_path is null\n    or attachment_path ~ ("));
  assert.ok(communityAttachmentAuthorPathMigration.includes("' || (select auth.uid())::text"));
  assert.ok(communityAttachmentAuthorPathMigration.includes(String.raw\`/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(png|jpg|webp)$\`));
  assert.match(communityAttachmentAuthorPathMigration, /message\.attachment_path = objects\.name[\s\S]*?objects\.name ~ \([\s\S]*?message\.author_id::text/);
  assert.match(communityAttachmentAuthorPathMigration, /private\.has_space_permission\(channel\.space_id, 'view_channels'\)/);
  assert.match(communityAttachmentAuthorPathMigration, /private\.can_view_private_community_channel\(channel\.space_id\)/);
});
