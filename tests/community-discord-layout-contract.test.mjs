import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [page, globalStyles, profileStyles, communityThemeStyles, launcher, stylePage, saturnLoader, profileStudio, communityGlobalStyles, communityChatStyles, communityProfileStyles, liveSchedulePage] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/globals.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/peakscore-community-theme.module.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/layout/GlobalOrbyClassroomLauncher.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/perfil/estilo/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunitySaturnLoader.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityProfileStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-chat-live.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-profile-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/en-vivo/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);
const styles = globalStyles + "\n" + profileStyles + "\n" + communityThemeStyles + "\n" + communityGlobalStyles + "\n" + communityChatStyles + "\n" + communityProfileStyles;
const profileEditorStyles = profileStudio + "\n" + profileStyles + "\n" + communityProfileStyles + "\n" + communityChatStyles;

testCase("community keeps the Discord server rail, channel list and shared chat composer", () => {
  assert.match(page, /community-server-rail/);
  assert.match(page, /community-sidebar/);
  assert.match(page, /community-chat-column/);
  assert.match(page, /community-chat-header/);
  assert.match(page, /community-chat-scroll/);
  assert.match(page, /community-chat-composer/);
  assert.match(styles, /Discord-inspired live chat layout/);
  assert.match(styles, /PeakScore GameCode × Discord channel-chat interactions/);
  assert.match(styles, /--community-discord-bg:\s*#0b1020/);
  assert.match(styles, /community-server-mark[\s\S]*?var\(--font-silkscreen\)/);
  assert.match(styles, /PEAKSCORE COMMUNITY \/ GAMECODE SKIN/);
  assert.match(styles, /--ps-cyan:\s*#01c8ef/);
  assert.match(styles, /--ps-lime:\s*#7fe05c/);
  assert.match(styles, /--ps-gold:\s*#f6d64a/);
  assert.match(styles, /community-member-sidebar/);
  assert.match(styles, /community-chat-composer:focus-within/);
});

testCase("the live page remains reachable from the server rail but is removed from the channel list", () => {
  const channelListStart = page.indexOf('<nav className="community-channel-list"');
  const channelListEnd = page.indexOf("{groupedChannels.map", channelListStart);
  assert.ok(channelListStart >= 0 && channelListEnd > channelListStart);
  const communityNav = page.slice(channelListStart, channelListEnd);
  assert.doesNotMatch(communityNav, /En vivo|community-live-nav-pill|href=.*comunidad\/en-vivo/);
  const serverRailStart = page.indexOf('<nav className="community-server-rail"');
  const serverRailEnd = page.indexOf("</nav>", serverRailStart);
  assert.ok(serverRailStart >= 0 && serverRailEnd > serverRailStart);
  const serverRail = page.slice(serverRailStart, serverRailEnd);
  assert.match(serverRail, /aria-label="PeakScore Community"/);
  assert.doesNotMatch(serverRail, /comunidad\/en-vivo|Sesiones en vivo/);
  assert.match(liveSchedulePage, /Evento en curso/);
  assert.match(liveSchedulePage, /Sala multimedia pendiente/);
  assert.match(page, /CommunitySaturnLoader/);
});

testCase("community hydration uses full-page Saturn while voice meetings keep the Moon-Earth loader", () => {
  const loadingStart = page.indexOf("if (loading) {");
  const restrictionStart = page.indexOf("if (communityAccessRestriction)", loadingStart);
  assert.ok(loadingStart >= 0 && restrictionStart > loadingStart);
  const communityLoadingBranch = page.slice(loadingStart, restrictionStart);
  assert.match(communityLoadingBranch, /CommunitySaturnLoader/);
  assert.doesNotMatch(communityLoadingBranch, /CommunitySpaceJourneyLoader/);
  assert.match(page, /const loadCommunityMeetingRoom = \(\) => import\("@\/components\/community\/CommunityMeetingRoom"\)/);
  assert.match(page, /CommunityMeetingRoom = dynamic\(loadCommunityMeetingRoom/);
  assert.match(page, /import CommunitySaturnLoader from "@\/components\/community\/CommunitySaturnLoader"/);
});

testCase("the connection loader renders Saturn with separate back and front orbital rings", () => {
  assert.match(saturnLoader, /ps-community-saturn-ring-back/);
  assert.match(saturnLoader, /ps-community-saturn-ring-front/);
  assert.match(saturnLoader, /psCommunitySaturnPlanetClip/);
  assert.match(saturnLoader, /psCommunitySaturnBackClip/);
  assert.match(saturnLoader, /psCommunitySaturnFrontClip/);
  assert.match(saturnLoader, /psCommunitySaturnSurface/);
  assert.doesNotMatch(saturnLoader, /ps-community-planet-loader-spots|planet-loader-ring::after/);
});

testCase("messages form one chronological stream, not forum cards or nested comments", () => {
  assert.match(page, /rows\.slice\(\)\.reverse\(\)\.map/);
  assert.match(page, /visibleMessages\.map\(\(message, index\) => \{/);
  assert.match(page, /community-chat-message group/);
  assert.match(page, /community-date-divider/);
  assert.match(page, /groupedWithPrevious/);
  assert.doesNotMatch(page, /community-post-card|community-right-rail|community-feed-heading/);
  assert.doesNotMatch(page, /community-chat-thread|community-chat-replies|commentsFor/);
});

testCase("reply action sends a quoted first-class message instead of nesting a comment", () => {
  assert.match(page, /function beginReply\(message: Message\)/);
  assert.match(page, /fetch\("\/api\/community\/messages"[\s\S]{0,900}reply_to_message_id: submittedReply\?\.id \?\? null/);
  assert.match(page, /community-chat-composer-replying/);
  assert.match(page, /community-chat-reply-reference/);
  assert.match(page, /onClick=\{\(\) => \{[\s\S]{0,160}beginReply\(message\)/);
});

testCase("composer supports Enter, Shift+Enter, image picker and drag-and-drop without helper copy", () => {
  assert.match(page, /event\.key === "Enter" && !event\.shiftKey/);
  assert.match(page, /event\.nativeEvent\.isComposing/);
  assert.doesNotMatch(page, /community-chat-hint|Shift \+ Enter para nueva línea/);
  assert.match(page, /accept="image\/png,image\/jpeg,image\/webp"/);
  assert.match(page, /onDrop=\{\(event\) =>/);
  assert.match(page, /fetch\("\/api\/community\/attachments"/);
});

testCase("message reactions use emoji chips and a multi-choice picker", () => {
  assert.match(page, /const CHAT_REACTIONS = \[/);
  assert.match(page, /community-chat-reaction-chip/);
  assert.match(page, /community-chat-reaction-picker/);
  assert.match(page, /toggleReaction\(message, emoji\)/);
});

testCase("OmegaX floating launcher is hidden only inside community routes", () => {
  assert.match(launcher, /"\/comunidad"/);
  assert.match(launcher, /global OmegaX pill on the bottom-right corner/);
});


testCase("community visual system uses obsidian black surfaces with GameCode type and responsive member/profile rails", () => {
  const skin = styles.slice(styles.lastIndexOf("PEAKSCORE COMMUNITY — OBSIDIAN BLACK SYSTEM"));
  assert.ok(skin.length > 0);
  for (const token of ["#08090b", "#0e1014", "#050607", "#15181d"]) {
    assert.ok(skin.toLowerCase().includes(token.toLowerCase()), "Missing obsidian surface token: " + token);
  }
  assert.ok(styles.toLowerCase().includes("#20d8f2"));
  assert.ok(styles.toLowerCase().includes("#23a55a"));
  assert.match(styles, /font-family: var\(--font-silkscreen\)/);
  assert.match(styles, /@media \(max-width: 760px\)/);
  assert.match(styles, /community-chat-message-grouped/);
  assert.match(skin, /\.community-member-sidebar/);
  assert.match(skin, /--ps-discord-base:#08090b!important/);
  assert.match(skin, /\.community-live-layout[\s\S]*?background:#08090b!important/);
  assert.match(page, /useState<CommunityAppearanceMode>\("onyx"\)/);
  assert.match(page, /allowedModes\.includes\(savedMode as CommunityAppearanceMode\)/);
  assert.match(page, /COMMUNITY_APPEARANCE_PALETTES\.find\(\(palette\) => palette\.id === appearanceMode\)/);
});


testCase("community member profile reuses the editor preview as a read-only social dialog", () => {
  assert.match(page, /const openCommunityProfile = useCallback\(async \(memberId: string\) =>/);
  // Member rail and chat author controls open the canonical profile dialog directly.
  assert.match(page, /const requestOpenCommunityProfile = useCallback\(\(memberId: string\) =>/);
  assert.match(page, /dispatchCommunityProfileOpenEvent\(memberId\)/);
  assert.match(page, /window\.addEventListener\(COMMUNITY_PROFILE_OPEN_EVENT, handleProfileOpenRequest\)/);
  assert.match(page, /ps-community-profile-overlay/);
  assert.match(page, /ps-community-profile-dialog/);
  assert.match(page, /ps-community-profile-live-card/);
  assert.match(page, /ps-community-editor-preview-card/);
  assert.match(page, /className="ps-community-editor-preview-banner/);
  assert.match(page, /selectedCommunityProfile\.bannerType === "video"/);
  assert.match(page, /selectedCommunityProfile\.bannerUrl \? \(/);
  assert.match(page, /src=\{DEFAULT_COMMUNITY_BANNER\}/);
  assert.match(page, /ps-community-editor-preview-avatar/);
  assert.match(page, /ps-community-editor-presence-dot/);
  assert.match(page, /ps-community-editor-preview-name-static/);
  assert.match(page, /ps-community-editor-preview-about/);
  assert.match(page, /ps-community-profile-bio-readonly/);
  assert.match(page, /--editor-theme-body-text/);
  assert.match(page, /ps-community-editor-preview-meta/);
  assert.match(page, /MIEMBRO DESDE/);
  assert.match(page, /Abrir editor de perfil/);
  assert.match(page, /CommunityProfileStudio/);
  assert.doesNotMatch(page, /community-profile-tabs|Actividad|Mutuales|Lista de deseos/);
  assert.match(styles, /ps-community-profile-live-card/);
  assert.match(styles, /ps-community-profile-live-readonly-body/);
  assert.match(styles, /ps-community-profile-bio-readonly/);
  assert.match(styles, /width: min\(458px, calc\(100vw - 24px\)\)/);
});


testCase("member profiles use only complete cache entries and prepare media before display", () => {
  assert.match(page, /communityProfileCacheRef\.current\.get\(memberId\)/);
  assert.match(page, /cached\.appearanceReady/);
  assert.match(page, /cached\.accountNameReady/);
  assert.match(page, /cached\.bannerReady/);
  assert.match(page, /cached\.bannerReady\s*&& cacheIsFresh\s*\) \{\s*return Promise\.resolve\(cached\)/);
  assert.match(page, /fetch\("\/api\/community\/profile\/" \+ encodeURIComponent\(memberId\)/);
  assert.match(page, /void preloadCommunityProfileMedia\(sourceProfile\)\.catch/);
  assert.match(page, /setSelectedCommunityProfile\(resolvedProfile\)/);
  assert.match(page, /requestId !== communityProfileRequestRef\.current/);
  assert.match(page, /CommunityProfileStudio/);
});

testCase("new community profiles use the same editor cover and a safe avatar fallback", () => {
  assert.match(page, /ps-community-editor-preview-banner/);
  assert.match(page, /selectedCommunityProfile\.bannerType === "video"/);
  assert.match(page, /selectedCommunityProfile\.bannerUrl \? \(/);
  assert.match(page, /src=\{DEFAULT_COMMUNITY_BANNER\}/);
  assert.match(page, /backgroundColor: "#20242D"/);
  assert.match(page, /selectedCommunityProfile\.avatarUrl\s*\?/);
  assert.match(page, /DEFAULT_COMMUNITY_AVATAR/);
  assert.match(styles, /ps-community-profile-live-card/);
  assert.match(styles, /ps-community-editor-preview-avatar/);
});

testCase("PeakStyle categories open a collection and live-preview modal with PeakCoins actions", () => {
  assert.match(stylePage, /cosmeticModalOpen/);
  assert.match(stylePage, /peakstyle-picker-overlay/);
  assert.match(stylePage, /Tu equipamiento/);
  assert.match(stylePage, /Échale un vistazo a la tienda/);
  assert.match(stylePage, /selectedCosmeticPreviewId/);
  assert.match(stylePage, /peakstyle-picker-preview-card/);
  assert.doesNotMatch(stylePage, /[∅⌑]/u);
  assert.match(stylePage, /PeakCoins/);
  assert.match(styles, /peakstyle-picker-modal/);
  assert.match(styles, /peakstyle-picker-preview-stage/);
  assert.match(styles, /peakstyle-picker-preview-card/);
});

testCase("community profile dialog is read-only for other members and exposes the editor only to its owner", () => {
  const profileDialogStart = page.indexOf("!communityProfileStudioOpen && !communityProfileLoading && selectedCommunityProfile && (");
  assert.ok(profileDialogStart >= 0, "Could not locate the community profile dialog.");
  const profileMarkup = page.slice(profileDialogStart);
  assert.doesNotMatch(profileMarkup, /[🌟✨⭐]/u);
  assert.doesNotMatch(profileMarkup, /\/perfil\/estilo/);
  assert.match(profileMarkup, /ps-community-profile-overlay/);
  assert.match(profileMarkup, /ps-community-profile-dialog[^\n]*role="dialog"/);
  assert.match(profileMarkup, /ps-community-profile-close/);
  assert.match(profileMarkup, /ps-community-profile-live-readonly-body/);
  assert.match(profileMarkup, /ps-community-profile-bio-readonly/);
  assert.match(
    profileMarkup,
    /selectedCommunityProfile\.isOwnProfile\s*&&\s*\(\s*<button[^>]*className="ps-community-profile-editor-button"/,
  );
  assert.match(profileMarkup, /Abrir editor de perfil/);
  assert.doesNotMatch(profileMarkup, /community-profile-tabs/);
});



testCase("member profile keeps role assignments independently from the flat directory", () => {
  assert.match(page, /function effectiveCommunityRoleKeys/);
  assert.match(page, /withInheritedCommunityMemberRoles/);
  assert.match(page, /withInheritedCommunityProfileRoles/);
  const fullProfileStart = page.indexOf("ps-community-profile-dialog ps-community-profile-live-card");
  assert.ok(fullProfileStart >= 0);
  const fullProfile = page.slice(fullProfileStart);
  assert.ok(fullProfile.indexOf("ps-community-profile-bio-readonly") < fullProfile.indexOf('aria-label="Roles de comunidad"'));
});

testCase("member directory is flat, alphabetically ordered, independently scrollable and opens profiles", () => {
  assert.match(page, /const communityRoster = useMemo/);
  assert.match(page, /full_name\.localeCompare\(b\.full_name, "es", \{ sensitivity: "base" \}\)/);
  assert.match(page, /communityDesktopRoster\.map\(\(member\) =>/);
  assert.match(page, /Miembros/);
  assert.match(page, /community-member-sidebar-header/);
  assert.match(page, /community-member-online/);
  assert.match(page, /community-member-offline/);
  assert.match(page, /aria-label=\{isOnline \? "Conectado" : "Desconectado"\}/);
  assert.match(page, /requestOpenCommunityProfile\(member\.id\)/);
  const memberRail = page.slice(
    page.indexOf('<aside id="community-member-sidebar"'),
    page.indexOf("{founderStudioOpen && isFounder && ("),
  );
  assert.doesNotMatch(memberRail, /community-member-group|FOUNDER|ADMINS|MODERADORES|PROFESORES/);
  assert.match(memberRail, /communityRoster\.length \+ \(userId \? 1 : 0\)/);
});

testCase("own member presence becomes online only after Supabase confirms tracking", () => {
  assert.match(page, /const ownPresenceTrackedRef = useRef<string \| null>\(null\)/);
  assert.match(page, /const trackStatus = await presence\.track/);
  assert.match(page, /if \(trackStatus === "ok"\)/);
  assert.match(page, /ownPresenceTrackedRef\.current = userId/);
  assert.match(page, /memberIds\.add\(userId\)/);
  // CLOSED is emitted during deliberate cleanup/unmount and must not be treated as a failure.
  assert.match(page, /status === "CHANNEL_ERROR" \|\| status === "TIMED_OUT"/);
  assert.doesNotMatch(page, /status === "CHANNEL_ERROR" \|\| status === "TIMED_OUT" \|\| status === "CLOSED"/);
  assert.match(page, /presence\.on\("system", \{\},/);
  assert.match(page, /subscribe\(async \(status, subscribeError\)/);
  assert.match(page, /error: subscribeError/);
});

testCase("member count has no tile and the directory title has clear hierarchy", () => {
  const skin = styles.slice(styles.lastIndexOf("/* Header micro-adjustments requested"));
  assert.match(skin, /community-member-sidebar-header > strong[\s\S]*?border: 0 !important/);
  assert.match(skin, /community-member-sidebar-header > strong[\s\S]*?background: transparent !important/);
  assert.match(skin, /community-member-sidebar-heading > span[\s\S]*?font-size: 14px !important/);
});

testCase("signed-in member profile is ensured before loading the member roster", () => {
  assert.match(page, /Ensure the signed-in account has a community identity before the roster query/);
  assert.match(page, /encodeURIComponent\(authenticatedUserId\)/);
  assert.match(page, /ownProfilePayload\?\.profile\?\.userId === authenticatedUserId/);
  assert.match(page, /user_id: authenticatedUserId/);
  assert.match(page, /avatar_url: own\.avatarUrl \?\? null/);
});



testCase("mobile member directory opens from a right swipe instead of the channel title", () => {
  assert.match(page, /onTouchStart=\{handleCommunityTouchStart\}/);
  assert.match(page, /onTouchEnd=\{handleCommunityTouchEnd\}/);
  assert.match(page, /touch\.clientX >= serverRailWidth \+ width \* 0\.58/);
  assert.match(page, /setMemberListOpen\(shouldOpen\)/);
  assert.match(page, /setMemberListOpen\(false\)/);
  const titleStart = page.indexOf('<div className="community-chat-title">');
  const actionsStart = page.indexOf('<div className="community-chat-header-actions">', titleStart);
  assert.ok(titleStart >= 0 && actionsStart > titleStart);
  assert.doesNotMatch(page.slice(titleStart, actionsStart), /setMemberListOpen\(true\)/);
  assert.match(communityThemeStyles, /community-member-toggle\)\s*\{\s*display: inline-grid !important;/);
});

testCase("desktop roster includes the signed-in member while keeping the fixed profile dock", () => {
  const desktopRosterStart = page.indexOf("const communityDesktopRoster = useMemo(");
  const desktopRosterEnd = page.indexOf("const ownCommunityMember =", desktopRosterStart);
  assert.ok(desktopRosterStart >= 0 && desktopRosterEnd > desktopRosterStart);
  const desktopRoster = page.slice(desktopRosterStart, desktopRosterEnd);
  assert.doesNotMatch(desktopRoster, /member\.id !== userId/);
  assert.match(page, /communityDesktopRoster\.map\(\(member\) =>/);
  assert.match(page, /community-member-current-user/);
  assert.match(page, /community-member-own-dock/);
  assert.match(page, /onClick=\{\(\) => \{ requestOpenCommunityProfile\(userId\); \}\}/);

  // Mobile keeps its separate "Tu perfil" entry and does not duplicate it in "Otros miembros".
  assert.match(page, /communityMembers\.filter\(\(member\) => member\.id !== userId\)/);
  assert.match(page, /community-member-self-section/);
  assert.match(page, /community-member-self-row/);
  assert.match(page, /communityRoster\.map\(\(member\) =>/);
  const memberRailStart = page.indexOf('<aside id="community-member-sidebar"');
  const memberRailEnd = page.indexOf("{pollComposerOpen && isFounder && (", memberRailStart);
  assert.ok(memberRailStart >= 0 && memberRailEnd > memberRailStart);
  const memberRail = page.slice(memberRailStart, memberRailEnd);
  assert.doesNotMatch(memberRail, /community-user-panel-shell community-user-panel-dock/);
});


testCase("mobile navigation gives chat, channels and members the full viewport", () => {
  const phoneNavigation = communityThemeStyles.slice(
    communityThemeStyles.lastIndexOf("Phone navigation: chat, channels and members each own the full viewport."),
  );
  assert.notEqual(communityThemeStyles.lastIndexOf("Phone navigation: chat, channels and members each own the full viewport."), -1);
  assert.match(phoneNavigation, /@media \(max-width: 680px\)/);
  assert.match(phoneNavigation, /community-layout > \.community-server-rail\)[\s\S]*?display: none !important/);
  assert.match(phoneNavigation, /community-layout > \.community-chat-column\)[\s\S]*?inset: 0 !important[\s\S]*?width: 100% !important[\s\S]*?left: 0 !important/);
  assert.match(phoneNavigation, /community-layout > \.community-sidebar\)[\s\S]*?inset: 0 !important[\s\S]*?width: 100% !important[\s\S]*?translate3d\(-100%, 0, 0\)/);
  assert.match(phoneNavigation, /community-mobile-channels-open > \.community-sidebar[\s\S]*?translate3d\(0, 0, 0\)/);
  assert.match(phoneNavigation, /community-layout > \.community-member-sidebar\)[\s\S]*?inset: 0 !important[\s\S]*?width: 100% !important[\s\S]*?translate3d\(100%, 0, 0\)/);
  assert.match(phoneNavigation, /community-mobile-members-open > \.community-member-sidebar[\s\S]*?translate3d\(0, 0, 0\)/);
  assert.match(page, /community-sidebar-open/);
  assert.match(page, /setMobileChannelsOpen\(false\)/);
});

testCase("mobile members open as a full-screen channel-details view and the back button returns to chat", () => {
  assert.match(page, /community-member-channel-info/);
  assert.match(page, /community-member-details-tabs/);
  assert.match(page, /community-member-roster-heading/);
  assert.match(page, /onClick=\{returnToChatFromMembers\}/);
  assert.match(page, /aria-label="Volver al chat"/);
  const memberSheetHeader = page.slice(page.indexOf('className="community-member-mobile-view"'), page.indexOf("community-member-channel-info", page.indexOf('className="community-member-mobile-view"')));
  assert.match(memberSheetHeader, /className="community-chat-tool community-member-toggle community-chat-tool-active community-member-sheet-toggle"/);
  assert.match(memberSheetHeader, /<Users size=\{19\} strokeWidth=\{2\.2\}\/>/);
  assert.doesNotMatch(memberSheetHeader, /<ArrowLeft/);
  assert.match(communityThemeStyles, /community-member-mobile-view \.community-member-sidebar-header \.community-member-sheet-toggle\)[\s\S]*?display: inline-grid !important[\s\S]*?width: 42px !important/);
  const returnToChat = page.slice(page.indexOf("function returnToChatFromMembers()"), page.indexOf("function handleMobileMembersTransitionEnd"));
  assert.match(returnToChat, /setMobileChannelsOpen\(false\)/);
  assert.match(returnToChat, /setMobileMembersDismissing\(false\)/);
  assert.match(returnToChat, /setMemberListOpen\(false\)/);
  assert.match(returnToChat, /mobileChannelGestureRef\.current = null/);
  assert.match(returnToChat, /mobileMemberGestureRef\.current = null/);
  assert.match(returnToChat, /mobileSwipeFrameRef\.current/);
  assert.match(returnToChat, /style\.removeProperty\("transform"\)/);
  assert.match(styles, /community-member-sidebar\.community-member-sidebar-open\)[\s\S]*?inset: 0 !important;[\s\S]*?width: 100% !important;/);
  assert.match(page, /communityRoster\.map\(\(member\) =>/);
});


testCase("mobile navigation keeps the chat mounted and moves only the active drawer", () => {
  assert.match(page, /mobileChannelGestureRef = useRef/);
  assert.match(page, /mobileMemberGestureRef = useRef/);
  assert.match(page, /onTouchMove=\{handleCommunityTouchMove\}/);
  assert.match(page, /activeLayers\.channelSidebar\.style\.setProperty\([\s\S]{0,100}activeChannelGesture\.nextX/);
  assert.match(page, /activeLayers\.memberSidebar\.style\.setProperty\([\s\S]{0,100}activeMemberGesture\.nextX/);
  assert.doesNotMatch(page, /writeTransform\(activeLayers\.(serverRail|chatColumn)/);
  assert.match(page, /mobileSwipeLayersRef = useRef/);
  assert.match(page, /ref=\{communityLayoutRef\}/);
  assert.doesNotMatch(page, /setMobileNavigationDragX/);
  assert.match(communityGlobalStyles, /community-layout\.community-mobile-channel-gesture::after/);
  assert.match(page, /setMobileChannelsOpen\(true\)/);
  assert.match(page, /setMobileChannelsOpen\(false\)/);
});

testCase("swipe start does not rerender the community tree or promote stationary layers", () => {
  assert.doesNotMatch(page, /mobileChannelsGestureActive|setMobileChannelsGestureActive/);
  assert.match(page, /const isMobile = isMobileCommunityViewport/);
  assert.match(page, /community-mobile-channel-arming/);
  assert.match(page, /community-mobile-member-arming/);
  const swipeBudget = communityThemeStyles.slice(
    communityThemeStyles.lastIndexOf("Low-cost direct manipulation: only the drawer under the finger gets a GPU layer."),
  );
  assert.match(swipeBudget, /community-mobile-channel-arming \.community-sidebar/);
  assert.match(swipeBudget, /community-mobile-member-arming \.community-member-sidebar/);
  assert.match(swipeBudget, /community-mobile-navigating\.community-mobile-channel-gesture/);
  assert.match(swipeBudget, /will-change: auto !important/);
});

testCase("mobile channel drawer follows the finger, covers the old chat and releases by distance or velocity", () => {
  assert.match(page, /channelGesture\.nextX = channelGesture\.origin === "chat"[\s\S]*?Math\.max\(-channelGesture\.drawerWidth, Math\.min\(0, -channelGesture\.drawerWidth \+ deltaX\)\)[\s\S]*?Math\.max\(-channelGesture\.drawerWidth, Math\.min\(0, deltaX\)\)/);
  assert.match(page, /const commitDistance = Math\.max\(64, gesture\.width \* 0\.2\)/);
  assert.match(page, /gesture\.velocityX = gesture\.velocityX \* 0\.62 \+ sampledVelocity \* 0\.38/);
  assert.match(page, /velocityX >= 0\.52/);
  assert.match(page, /velocityX <= -0\.52/);
  assert.match(page, /panel\?\.style\.setProperty\("transform", `translate3d\(\$\{channelGesture\.nextX\}px, 0, 0\)`, "important"\)/);
  assert.match(communityThemeStyles, /community-mobile-channel-gesture::after/);
  assert.doesNotMatch(page.slice(page.indexOf("function handleCommunityTouchMove"), page.indexOf("function clearMobileChannelDrag(")), /event\.preventDefault\(\)/);
});

testCase("reselecting the current mobile channel closes the channel drawer without clearing chat messages", () => {
  const start = page.indexOf("async function selectChannel(channel: Channel)");
  const end = page.indexOf("\n  function updateCommunityTyping(", start);
  assert.ok(start >= 0 && end > start);
  const selectBlock = page.slice(start, end);
  assert.match(selectBlock, /const isCurrentChannel = channel\.id === activeChannelIdRef\.current \|\| channel\.id === activeChannelId/);
  assert.match(selectBlock, /if \(!isCurrentChannel\) \{[\s\S]*?setMessages\(cachedTimeline\)/);
  assert.match(selectBlock, /if \(!isCurrentChannel\) \{[\s\S]*?setActiveChannelId\(channel\.id\)/);
  assert.doesNotMatch(selectBlock, /if \(isCurrentChannel\)[\s\S]{0,400}setMessages\(\[\]\)/);
  assert.match(selectBlock, /setMobileChannelsOpen\(false\)/);
  assert.match(selectBlock, /setMemberListOpen\(false\)/);
});


testCase("touchmove is frame-synced and updates only the active opaque drawer; chat never moves", () => {
  const moveStart = page.indexOf("function handleCommunityTouchMove(");
  const moveEnd = page.indexOf("function clearMobileChannelDrag(", moveStart);
  assert.ok(moveStart >= 0 && moveEnd > moveStart);
  const hotPath = page.slice(moveStart, moveEnd);
  assert.match(hotPath, /window\.requestAnimationFrame\(\(\) =>/);
  assert.match(hotPath, /activeLayers\.channelSidebar\.style\.setProperty\([\s\S]{0,100}activeChannelGesture\.nextX/);
  assert.match(hotPath, /activeLayers\.memberSidebar\.style\.setProperty\([\s\S]{0,100}activeMemberGesture\.nextX/);
  assert.doesNotMatch(hotPath, /writeTransform\(activeLayers\.chatColumn/);
  assert.doesNotMatch(hotPath, /querySelector|getBoundingClientRect|event\.preventDefault\(\)/);
  assert.match(hotPath, /const activeLayers = mobileSwipeLayersRef\.current/);
  assert.match(page, /window\.cancelAnimationFrame\(mobileSwipeFrameRef\.current\)/);
  assert.doesNotMatch(hotPath, /setMobileNavigationDragX|setMobileChannelsOpen|setMemberListOpen|activeLayout\.style\.setProperty/);
  assert.match(hotPath, /layout\.classList\.add\("community-mobile-navigating"\)/);
  assert.match(communityThemeStyles, /community-mobile-navigating \.community-sidebar[\s\S]*?transition: none !important/);
  assert.match(communityThemeStyles, /community-mobile-navigating \.community-member-sidebar[\s\S]*?transition: none !important/);
});


testCase("mobile members open from the right while the chat stays stationary beneath the opaque sheet", () => {
  assert.match(page, /mobileMemberGestureRef = useRef/);
  assert.match(page, /touch\.clientX >= serverRailWidth \+ width \* 0\.58/);
  assert.match(page, /mobileSwipeLayersRef\.current = \{/);
  assert.match(page, /memberSidebar: layout\.querySelector<HTMLElement>\("\.community-member-sidebar"\)/);
  assert.match(page, /const expectsRight = channelGesture[\s\S]*?gesture\.origin === "members"/);
  assert.match(page, /memberGesture\.nextX = memberGesture\.origin === "chat"[\s\S]*?Math\.max\(0, Math\.min\(memberGesture\.width, memberGesture\.width \+ deltaX\)\)/);
  assert.match(page, /deltaX <= -commitDistance \|\| velocityX <= -0\.52/);
  assert.match(page, /activeLayers\.memberSidebar\.style\.setProperty\([\s\S]{0,100}activeMemberGesture\.nextX/);
  assert.doesNotMatch(page, /writeTransform\(activeLayers\.chatColumn/);
  assert.match(communityThemeStyles, /community-mobile-members-open > \.community-member-sidebar/);
  assert.match(communityThemeStyles, /transform: translate3d\(100%, 0, 0\) !important/);
});

testCase("swiping right from the members page returns to the same chat without moving the chat canvas", () => {
  assert.match(page, /else if \(memberListOpen && fromMembers\)[\s\S]*?origin: "members"/);
  assert.match(page, /origin: "members",[\s\S]*?nextX: width/);
  assert.match(page, /memberGesture\.nextX = memberGesture\.origin === "chat"[\s\S]*?Math\.max\(0, Math\.min\(memberGesture\.width, deltaX\)\)/);
  assert.match(page, /!\(deltaX >= commitDistance \|\| velocityX >= 0\.52\)/);
  assert.match(page, /setMobileChannelsOpen\(false\);\s*setMobileMembersDismissing\(false\);\s*setMemberListOpen\(shouldOpen\)/);
});

testCase("member sheet enters from the right over a stable chat viewport", () => {
  assert.match(page, /touch\.clientX >= serverRailWidth \+ width \* 0\.58/);
  assert.match(page, /memberGesture\.nextX = memberGesture\.origin === "chat"/);
  assert.match(communityThemeStyles, /community-layout\.community-mobile-members-open > \.community-member-sidebar/);
  assert.match(communityThemeStyles, /transform: translate3d\(0, 0, 0\) !important/);
  assert.match(communityThemeStyles, /community-mobile-navigating > \.community-member-sidebar/);
  assert.match(page, /setMemberListOpen\(shouldOpen\)/);
  assert.doesNotMatch(page, /writeTransform\(activeLayers\.chatColumn/);
});


testCase("mobile chat remains mounted in place and only the opaque drawer is transformed", () => {
  assert.match(communityThemeStyles, /community-layout \.community-chat-column\)[\s\S]*?transform: translate3d\(0, 0, 0\) !important/);
  assert.match(communityThemeStyles, /community-layout \.community-sidebar/);
  assert.match(communityThemeStyles, /community-layout \.community-member-sidebar/);
  assert.doesNotMatch(page, /writeTransform\(activeLayers\.chatColumn/);
  assert.match(page, /activeLayers\.channelSidebar\.style\.setProperty\([\s\S]{0,100}activeChannelGesture\.nextX/);
  assert.match(page, /activeLayers\.memberSidebar\.style\.setProperty\([\s\S]{0,100}activeMemberGesture\.nextX/);
});

testCase("mobile member swipe layer exists before the roster prewarm finishes", () => {
  assert.match(page, /<aside id="community-member-sidebar" className=\{\"community-member-sidebar\"/);
  assert.doesNotMatch(page, /\{\(memberListOpen \|\| mobileMembersMounted\) && \(/);
  assert.match(communityThemeStyles, /community-layout > \.community-member-sidebar/);
  assert.match(communityThemeStyles, /transform: translate3d\(100%, 0, 0\) !important/);
});

testCase("mobile member content is warmed during idle time, not mounted in touchstart", () => {
  const touchStart = page.slice(page.indexOf("function handleCommunityTouchStart"), page.indexOf("function handleCommunityTouchMove"));
  const touchMove = page.slice(page.indexOf("function handleCommunityTouchMove"), page.indexOf("function clearMobileChannelDrag"));
  assert.doesNotMatch(touchStart, /setMobileMembersMounted/);
  assert.doesNotMatch(touchMove, /setMobileMembersMounted/);
  assert.match(page, /const \[mobileMembersMounted, setMobileMembersMounted\] = useState\(true\)/);
  assert.match(page, /!mobileMembersMounted \|\| !isCommunityOnline/);
  assert.match(communityThemeStyles, /\.root :global\(\.community-layout\) \{[\s\S]*?touch-action: pan-y pinch-zoom !important/);
  assert.match(communityThemeStyles, /community-mobile-channel-gesture \.community-sidebar[\s\S]*?will-change: transform !important/);
  assert.match(communityThemeStyles, /\.community-member-mobile-view \.community-member-row \.community-member-nameplate\)[\s\S]*?font-size: 14px !important/);
});

testCase("mobile swipe layers are armed without forcing a roster render and released after vertical scrolling", () => {
  const touchStart = page.slice(page.indexOf("function handleCommunityTouchStart"), page.indexOf("function handleCommunityTouchMove"));
  const touchMove = page.slice(page.indexOf("function handleCommunityTouchMove"), page.indexOf("function clearMobileChannelDrag"));
  assert.match(touchStart, /classList\.add\("community-mobile-gesture-arming"\)/);
  assert.doesNotMatch(touchStart, /setMobileMembersMounted\(true\)/);
  assert.match(touchMove, /classList\.remove\("community-mobile-gesture-arming",\s*"community-mobile-channel-arming",\s*"community-mobile-member-arming"\)/);
  assert.doesNotMatch(touchMove, /setMobileMembersMounted/);
  assert.match(communityThemeStyles, /community-mobile-gesture-arming \.community-chat-column[\s\S]*?will-change: auto !important/);
  assert.match(communityThemeStyles, /community-member-mobile-view \.community-member-row \.community-member-nameplate[\s\S]*?font-size: 14px/);
});

testCase("mobile member roster warms up during idle time before the first swipe", () => {
  assert.match(page, /setMobileMembersMounted\(true\)/);
  assert.match(page, /mobileMembersMounted \|\| !isCommunityOnline/);
  assert.match(page, /setMobileMembersMounted\(true\)/);
  assert.match(page, /cancelIdleCallback/);
  assert.match(communityThemeStyles, /transition-duration: 200ms !important/);
  assert.match(communityThemeStyles, /overscroll-behavior-y: contain !important/);
});

testCase("dark member roster stays obsidian while light mode keeps only the own profile card black", () => {
  const rosterBlack = communityThemeStyles.slice(communityThemeStyles.lastIndexOf("Member roster: hard black surfaces"));
  assert.notEqual(communityThemeStyles.lastIndexOf("Member roster: hard black surfaces"), -1);
  assert.match(rosterBlack, /community-member-sidebar\)[\s\S]*?background:#050607!important/);
  assert.match(rosterBlack, /community-member-sidebar-header[\s\S]*?background:#050607!important/);
  assert.match(rosterBlack, /community-member-sidebar-scroll[\s\S]*?background:#050607!important/);
  assert.match(rosterBlack, /community-member-row:hover[\s\S]*?background:#0d0f12!important/);
  assert.match(rosterBlack, /community-member-sidebar-footer[\s\S]*?background:#050607!important/);
  assert.match(rosterBlack, /scrollbar-color:#1b1e24 #050607!important/);

  const lightMobile = communityThemeStyles.slice(communityThemeStyles.lastIndexOf("Mobile light mode: the channel-details sheet is white throughout."));
  assert.notEqual(communityThemeStyles.lastIndexOf("Mobile light mode: the channel-details sheet is white throughout."), -1);
  assert.match(lightMobile, /@media \(max-width: 680px\)/);
  assert.match(lightMobile, /data-community-surface="light"/);
  for (const selector of [
    "community-member-sidebar",
    "community-member-sidebar-header",
    "community-member-channel-info",
    "community-member-details-tabs",
    "community-member-sidebar-scroll",
    "community-member-roster-list",
  ]) assert.ok(lightMobile.includes(selector), "missing white mobile member surface: " + selector);
  assert.match(lightMobile, /community-member-self-section[\s\S]*?background: #ffffff !important/);
  assert.match(lightMobile, /community-member-self-heading[\s\S]*?background: #ffffff !important/);
  assert.match(lightMobile, /community-member-self-label[\s\S]*?color: #202630 !important/);
  assert.match(lightMobile, /community-member-self-row[\s\S]*?background: #111419 !important/);

  const finalLightOverrides = communityChatStyles.slice(communityChatStyles.lastIndexOf("Foldable/phone light mode: the channel identity block and the complete"));
  assert.notEqual(communityChatStyles.lastIndexOf("Foldable/phone light mode: the channel identity block and the complete"), -1);
  assert.match(finalLightOverrides, /community-member-channel-info[\s\S]*?background:#fff!important/);
  assert.match(finalLightOverrides, /community-member-self-section[\s\S]*?background:#fff!important/);
  assert.match(finalLightOverrides, /community-member-self-heading[\s\S]*?background:#fff!important/);
  assert.match(finalLightOverrides, /community-member-self-label[\s\S]*?color:#202630!important/);
  assert.match(finalLightOverrides, /community-member-self-row[\s\S]*?background:#050607!important/);
  assert.match(finalLightOverrides, /community-member-self-row \.community-member-copy[\s\S]*?color:#f2f4f7!important/);
});

testCase("profile editor and every community identity picker use obsidian black surfaces", () => {
  // The editor styles are lazy-loaded with CommunityProfileStudio; the shared
  // modal and portal styling lives in community-profile-global.css.
  const obsidianStudio = profileStudio + "\n" + communityProfileStyles;
  for (const selector of [
    ".ps-community-editor-v2",
    ".ps-community-editor-sidebar",
    ".ps-community-editor-main",
    ".ps-community-editor-settings-sidebar",
    ".ps-community-editor-workspace",
    ".ps-community-picker-modal",
    ".ps-community-color-picker",
    ".ps-community-status-modal",
    ".ps-community-avatar-crop-modal",
    ".ps-community-delete-confirm-modal",
  ]) assert.ok(obsidianStudio.includes(selector), "Missing black community surface: " + selector);
  assert.match(obsidianStudio, /\.ps-community-editor-v2\[data-surface-mode="dark"\],[\s\S]*?background:\s*#000\s*!important/);
  assert.match(obsidianStudio, /\.ps-community-editor-settings-sidebar\{overflow-y:auto!important/);
  assert.match(obsidianStudio, /\.ps-community-editor-preview-card \{[\s\S]*?background: var\(--editor-card/);
  assert.match(obsidianStudio, /\.ps-community-avatar-crop-modal\{[\s\S]*?background:#202127!important/);
  assert.match(obsidianStudio, /\.ps-community-delete-confirm-modal\{[\s\S]*?linear-gradient/);
  // The preview remains themed by the member's own card colors.
  assert.doesNotMatch(obsidianStudio, /\.ps-community-editor-preview-body\s*\{[^}]*background:\s*#000!important/);
});

testCase("light member-sheet Members button stays white with a dark people icon", () => {
  const memberButton = communityChatStyles.slice(communityChatStyles.lastIndexOf("Light foldable member-sheet control: keep the Members icon on a white button."));
  assert.notEqual(communityChatStyles.lastIndexOf("Light foldable member-sheet control: keep the Members icon on a white button."), -1);
  assert.match(memberButton, /community-member-sheet-toggle,[\s\S]*?background:#fff!important/);
  assert.match(memberButton, /community-member-sheet-toggle:hover,[\s\S]*?background:#fff!important/);
  assert.match(memberButton, /community-member-sheet-toggle:active,[\s\S]*?background:#fff!important/);
  assert.match(memberButton, /community-member-sheet-toggle > svg[\s\S]*?stroke:#263246!important/);
  assert.match(memberButton, /community-member-sheet-toggle::before[\s\S]*?display:none!important/);
  assert.match(page, /community-member-sheet-toggle/);
  assert.match(page, /<Users size=\{19\} strokeWidth=\{2\.2\}\/>/);
});

testCase("foldable light member sheet matches the white-band, black-own-card reference", () => {
  const reference = communityChatStyles.slice(communityChatStyles.lastIndexOf("Foldable light roster reference: white navigation bands, black own card, soft member rows."));
  assert.notEqual(communityChatStyles.lastIndexOf("Foldable light roster reference: white navigation bands, black own card, soft member rows."), -1);
  assert.match(reference, /@media[\s\S]*?max-width: 680px[\s\S]*?max-width: 1180px[\s\S]*?pointer: coarse/);
  assert.match(reference, /community-member-sidebar-header[\s\S]*?background:#fff!important/);
  assert.match(reference, /community-member-channel-info[\s\S]*?background:#fff!important/);
  assert.match(reference, /community-member-details-tabs[\s\S]*?background:#fff!important/);
  assert.match(reference, /community-member-details-tab\.is-active::after[\s\S]*?background:#8065f3!important/);
  assert.match(reference, /community-member-self-section[\s\S]*?background:#fff!important/);
  assert.match(reference, /community-member-self-heading[\s\S]*?background:#fff!important/);
  assert.match(reference, /community-member-self-label[\s\S]*?color:#202630!important/);
  assert.match(reference, /community-member-self-row[\s\S]*?background:#050607!important/);
  assert.match(reference, /community-member-sidebar-scroll \.community-member-row:not\(\.community-member-self-row\)[\s\S]*?background:#f0f2f6!important/);
  assert.match(reference, /community-member-row:not\(\.community-member-self-row\):hover[\s\S]*?background:#e9edf3!important/);
});

testCase("profile editor Avatar settings sit below the live profile preview on foldables", () => {
  assert.match(profileEditorStyles, /@media \(min-width: 681px\) and \(max-width: 1180px\) and \(orientation: portrait\)/);
  assert.match(profileEditorStyles, /@media \(min-width: 681px\) and \(max-width: 1180px\) and \(orientation: portrait\)[\s\S]*?\.ps-community-editor-settings-sidebar/);
  assert.match(profileEditorStyles, /@media \(max-width: 680px\)[\s\S]*?\.ps-community-editor-settings-sidebar/);
});

testCase("mobile profile editor title follows the selected light or dark surface", () => {
  assert.match(profileEditorStyles, /\.ps-community-editor-v2\[data-surface-mode="dark"\] \.ps-community-editor-header h1/);
  assert.match(profileEditorStyles, /\.ps-community-editor-v2\[data-surface-mode="light"\] \.ps-community-editor-header h1/);
  assert.match(profileEditorStyles, /\.ps-community-editor-header h1/);
});

testCase("banner collection grid has no horizontal scrollbar and a premium vertical scrollbar", () => {
  const bannerGridRuleStart = profileStudio.lastIndexOf(".ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid {");
  assert.ok(bannerGridRuleStart >= 0, "Could not locate the current poster collection scroll surface.");
  const bannerScroll = profileStudio.slice(bannerGridRuleStart);
  assert.match(bannerScroll, /overflow-x:hidden!important/);
  assert.match(bannerScroll, /overflow-y:auto!important/);
  assert.match(profileStudio, /ps-community-poster-collection-grid[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
  assert.match(bannerScroll, /scrollbar-width:thin!important/);
  assert.match(profileStudio, /scrollbar-color:#292e35 #080a0d!important/);
  assert.match(profileStudio, /ps-community-poster-collection-grid::-webkit-scrollbar \{[\s\S]*?width:6px!important;[\s\S]*?height:0!important/);
  assert.match(profileStudio, /ps-community-poster-collection-grid::-webkit-scrollbar:horizontal \{[\s\S]*?display:none!important/);
  assert.match(profileStudio, /ps-community-poster-collection-grid::-webkit-scrollbar-thumb \{[\s\S]*?linear-gradient\(180deg,#303741 0%,#252b33 50%,#1b2027 100%\)/);
  assert.match(profileStudio, /ps-community-poster-collection-grid::-webkit-scrollbar-thumb:hover/);
});

testCase("community popouts, member profile cards and inline menus share the black theme", () => {
  const profileObsidian = profileStyles.slice(profileStyles.lastIndexOf("Obsidian community finish"));
  const menuObsidian = communityThemeStyles.slice(communityThemeStyles.lastIndexOf("Black chrome for the community"));
  assert.notEqual(profileStyles.lastIndexOf("Obsidian community finish"), -1);
  assert.notEqual(communityThemeStyles.lastIndexOf("Black chrome for the community"), -1);
  assert.match(profileObsidian, /\.ps-community-member-popout__card \{[\s\S]*?background:#07090c!important/);
  assert.match(profileObsidian, /\.ps-community-member-popout__menu,[\s\S]*?background:#0b0e12!important/);
  assert.match(profileObsidian, /\.ps-community-profile-dialog \{[\s\S]*?background:#07090c!important/);
  assert.match(menuObsidian, /\.community-appearance-popover/);
  assert.match(menuObsidian, /\.community-server-menu/);
  assert.match(menuObsidian, /\.community-message-context-menu/);
  assert.match(menuObsidian, /\.community-message-delete-dialog/);
  assert.match(menuObsidian, /background:#080a0d!important/);
});


testCase("community scrollbars use one premium obsidian treatment and hide horizontal chrome", () => {
  const scrollbarSkin = communityThemeStyles.slice(communityThemeStyles.lastIndexOf("Premium community scrollbar system"));
  assert.notEqual(communityThemeStyles.lastIndexOf("Premium community scrollbar system"), -1);
  assert.match(scrollbarSkin, /scrollbar-width: thin !important/);
  assert.match(scrollbarSkin, /scrollbar-color: rgba\(119, 132, 150, \.58\) transparent !important/);
  assert.match(scrollbarSkin, /linear-gradient\(180deg, #4b5665 0%, #303946 100%\)/);
  assert.match(scrollbarSkin, /::-webkit-scrollbar:horizontal[\s\S]*?display: none !important/);
  assert.match(scrollbarSkin, /scrollbar-gutter: stable/);
});

testCase("chat hover controls do not trigger full-page React renders", () => {
  assert.doesNotMatch(page, /hoveredMessageActionsFor|setHoveredMessageActionsFor/);
  assert.match(communityThemeStyles, /community-chat-message:hover \.community-chat-message-actions/);
  assert.match(communityThemeStyles, /community-chat-composer-wrap[\s\S]*?backdrop-filter: none !important/);
});


testCase("the channel sidebar does not show the professor application entry", () => {
  const channelListStart = page.indexOf('<nav className="community-channel-list"');
  const channelListEnd = page.indexOf("{groupedChannels.map", channelListStart);
  assert.ok(channelListStart >= 0 && channelListEnd > channelListStart);
  const communitySidebar = page.slice(channelListStart, channelListEnd);
  assert.doesNotMatch(communitySidebar, /Ser profesor|\/comunidad\/ser-profesor/);
});


testCase("the Founder header keeps only the settings chevron", () => {
  const headerStart = page.indexOf('<div className="community-server-header');
  const founderTriggerStart = page.indexOf('{isFounder ? (', headerStart);
  const memberFallbackStart = page.indexOf(') : (', founderTriggerStart);
  assert.ok(headerStart >= 0 && founderTriggerStart > headerStart && memberFallbackStart > founderTriggerStart);
  const founderHeader = page.slice(founderTriggerStart, memberFallbackStart);
  assert.match(founderHeader, /className="community-server-menu-trigger"/);
  assert.doesNotMatch(founderHeader, /community-server-name|activeSpace\?\.name/);
  assert.match(founderHeader, /className="community-server-chevron-button"/);
  assert.match(founderHeader, /ChevronDown size=\{18\} strokeWidth=\{2\.5\}/);
  assert.match(founderHeader, /aria-controls="community-server-founder-menu"/);
  assert.match(founderHeader, /onClick=\{\(\) => setCommunityServerMenuOpen/);
  assert.match(page, /Configuración de la comunidad/);
  assert.match(communityThemeStyles, /community-server-menu-trigger \.community-server-chevron-button[\s\S]*?visibility: visible !important;[\s\S]*?opacity: 1 !important;/);
});


testCase("member roster order follows the role catalogue positions rather than a separate hard-coded priority list", () => {
  assert.match(page, /function communityMemberRolePriority\(member: CommunityMemberSummary\): number/);
  assert.match(page, /role\.position \?\? COMMUNITY_ROLE_PRESENTATION\[role\.role_key\]\?\.position/);
  assert.match(page, /fundador:[\s\S]*?position: 0[\s\S]*administrador:[\s\S]*?position: 10[\s\S]*moderador:[\s\S]*?position: 20[\s\S]*profesor:[\s\S]*?position: 30[\s\S]*docente:[\s\S]*?position: 40[\s\S]*colaborador_preicfes:[\s\S]*?position: 60[\s\S]*estudiante:[\s\S]*?position: 100/);
  assert.match(page, /communityMemberRolePriority\(a\) - communityMemberRolePriority\(b\)/);
  assert.doesNotMatch(page, /const rolePriority = \(member: CommunityMemberSummary\) =>/);
});


testCase("community theme toggle is placed after search and before Founder bots or member list", () => {
  assert.match(page, /const renderCommunityAppearancePicker = \(variant: "desktop" \| "mobile"\)/);
  assert.match(page, /renderCommunityAppearancePicker\(isMobileCommunityViewport \? "mobile" : "desktop"\)/);
  assert.match(page, /surfaceMode=\{appearanceSurfaceMode\}/);
  assert.match(page, /data-community-surface=\{appearanceSurfaceMode\}/);
  assert.match(communityGlobalStyles, /\.community-appearance-mode/);
  assert.match(communityChatStyles, /\.community-page\[data-community-surface="dark"\][\s\S]*?\.is-sun-mode[\s\S]*?color:#f6d35d!important/);
  assert.match(communityChatStyles, /\.community-page\[data-community-surface="light"\][\s\S]*?\.is-moon-mode[\s\S]*?color:#435574!important/);
});

testCase("day theme maps black community surfaces to bright layered panels with dark text", () => {
  assert.match(communityChatStyles, /body:has\(\.community-page\[data-community-surface="light"\]\)[\s\S]*?color-scheme:light!important/);
  assert.match(communityChatStyles, /\.community-page\.community-page\[data-community-surface="light"\] \.community-server-rail[\s\S]*?background:#e9edf2!important/);
  assert.match(communityChatStyles, /\.community-page\.community-page\[data-community-surface="light"\] \.community-chat-column,[\s\S]*?background:#f7f8fa!important/);
  assert.match(communityChatStyles, /\.community-page\.community-page\[data-community-surface="light"\] \.community-chat-composer[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /\.community-page\.community-page\[data-community-surface="light"\] \.community-chat-input,[\s\S]*?color:#202630!important/);
  assert.match(communityChatStyles, /\.community-page\.community-page\[data-community-surface="light"\] \.community-member-sidebar[\s\S]*?background:#eef1f5!important/);
  assert.match(communityChatStyles, /\.community-page\.community-page\[data-community-surface="light"\] \.ps-meetings-room,[\s\S]*?background:#050607!important/);
});


testCase("light theme keeps the channel list and member roster white while the own-profile dock stays black", () => {
  assert.match(communityChatStyles, /community-page\.community-page\.community-page\[data-community-surface="light"\] \.community-layout \.community-channel-list[\s\S]*?background:#f1f3f6!important/);
  assert.match(communityChatStyles, /community-page\.community-page\.community-page\[data-community-surface="light"\] \.community-layout \.community-channel-link:hover[\s\S]*?background:#e7ecf2!important/);
  assert.match(communityChatStyles, /community-page\.community-page\.community-page\[data-community-surface="light"\] \.community-chat-header-actions \.community-member-toggle:hover[\s\S]*?background:#edf1f6!important/);
  assert.match(communityChatStyles, /community-page\.community-page\.community-page\[data-community-surface="light"\] \.community-layout \.community-member-sidebar[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /community-member-sidebar-scroll,[\s\S]*?community-member-roster-list[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /community-member-own-dock,[\s\S]*?background:#050607!important/);

  const mobileLightDetails = communityGlobalStyles.slice(communityGlobalStyles.lastIndexOf("Mobile light-theme channel details: override the legacy obsidian layer."));
  assert.notEqual(communityGlobalStyles.lastIndexOf("Mobile light-theme channel details: override the legacy obsidian layer."), -1);
  assert.match(mobileLightDetails, /@media \(max-width: 1180px\) and \(orientation: portrait\), \(max-width: 680px\)/);
  assert.match(mobileLightDetails, /data-community-surface="light"/);
  assert.match(mobileLightDetails, /community-member-channel-info[\s\S]*?background: #ffffff !important/);
  assert.match(mobileLightDetails, /community-member-channel-copy strong[\s\S]*?color: #202630 !important/);
  assert.match(mobileLightDetails, /community-member-self-section[\s\S]*?background: #ffffff !important/);
  assert.match(mobileLightDetails, /community-member-self-label[\s\S]*?color: #202630 !important/);
  assert.match(mobileLightDetails, /community-member-self-row \{[\s\S]*?background: #050607 !important/);
});

testCase("light profile editor has no gray outer settings tray or black section frames", () => {
  const cleanSettings = profileEditorStyles.slice(profileEditorStyles.lastIndexOf(".ps-community-editor-settings-sidebar {"));
  assert.ok(cleanSettings.length > 0);
  assert.match(cleanSettings, /\.ps-community-editor-settings-sidebar \{[\s\S]*?background:transparent!important[\s\S]*?border:0!important[\s\S]*?box-shadow:none!important/);
  assert.match(cleanSettings, /\.ps-community-editor-settings-sidebar > \.ps-community-editor-settings-section \{[\s\S]*?border:0!important[\s\S]*?outline:0!important[\s\S]*?background:transparent!important[\s\S]*?box-shadow:none!important/);
  assert.match(cleanSettings, /\.ps-community-editor-avatar-tile/);
  assert.match(cleanSettings, /\.ps-community-editor-theme-stop/);
  assert.match(cleanSettings, /\.ps-community-editor-choice-row/);
});

testCase("light theme applies to profile editor and name appearance portals without recoloring user profile previews", () => {
  assert.match(communityChatStyles, /:root:has\(\.community-page\[data-community-surface="light"\]\) \.ps-community-editor-v2\.ps-community-editor-v2[\s\S]*?background:#f7f8fa!important/);
  assert.match(communityChatStyles, /:root:has\(\.community-page\[data-community-surface="light"\]\) \.ps-community-editor-main\.ps-community-editor-main[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /:root:has\(\.community-page\[data-community-surface="light"\]\) \.ps-community-picker-modal\.ps-community-picker-modal[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /\.ps-community-picker-modal :is\(\.ps-community-picker-header,\.ps-community-picker-collection,\.ps-community-picker-preview,\.ps-community-picker-footer\)/);
  assert.doesNotMatch(communityChatStyles, /\.ps-community-editor-preview-card\s*\{[^}]*background:#fff!important/);
});


testCase("light mode keeps default profile names legible, composer white, and member control pale", () => {
  assert.match(communityChatStyles, /\.community-chat-header-actions \.community-member-toggle:hover[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /form\.community-chat-composer[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /\.community-chat-composer \.community-chat-input[\s\S]*?color:#202a38!important[\s\S]*?-webkit-text-fill-color:#202a38!important/);
  assert.match(communityChatStyles, /\.ps-community-profile-name\.color-default[\s\S]*?color:#111923!important/);
  assert.match(communityChatStyles, /\.ps-community-profile-name\.color-default[\s\S]*?color:#fff!important/);
});

testCase("profile theme labels and hue spectrum remain visible in light-mode editor", () => {
  assert.match(communityChatStyles, /\.ps-community-editor-theme-stop-list \.ps-community-editor-theme-stop[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /\.ps-community-editor-theme-stop > span:not\(\.ps-community-editor-theme-stop-swatch\)[\s\S]*?color:#111923!important/);
  assert.match(communityChatStyles, /\.ps-community-color-picker-hue[\s\S]*?appearance:none!important[\s\S]*?linear-gradient\(90deg,#ff3018/);
  assert.match(communityChatStyles, /\.ps-community-editor-name-style-preview[\s\S]*?background:#fff!important/);
});

testCase("banner and visual-signature collection loaders use white surfaces in light mode", () => {
  assert.match(communityChatStyles, /\.ps-community-poster-collection-modal:not\(\.ps-community-nameplate-collection-modal\)[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /\.ps-community-nameplate-collection-modal[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /\.ps-community-poster-collection-loading[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /\.ps-community-pencil-loader[\s\S]*?color:#61738c!important/);
  assert.match(communityChatStyles, /\.ps-community-nameplate-content[\s\S]*?background:#fff!important/);
});

testCase("name appearance modal uses a white workspace and dark typography in light mode", () => {
  assert.match(communityChatStyles, /\.ps-community-picker-modal\.is-name-style-modal[\s\S]*?\.ps-community-name-style-controls[\s\S]*?background:#fff!important/);
  assert.match(communityChatStyles, /\.ps-community-name-font-option[\s\S]*?background:#f6f8fa!important[\s\S]*?color:#202a38!important/);
  assert.match(communityChatStyles, /\.ps-community-name-font-label[\s\S]*?color:#202a38!important/);
});


testCase("tablet community keeps chat full-width and opens members as an overlay drawer", () => {
  const tablet = communityThemeStyles.slice(
    communityThemeStyles.lastIndexOf("Tablet layout: keep channel navigation and chat side by side"),
  );
  assert.match(tablet, /@media \(min-width: 681px\) and \(max-width: 920px\)/);
  assert.match(tablet, /grid-template-columns: 60px minmax\(216px, 244px\) minmax\(0, 1fr\)/);
  assert.match(tablet, /transform: translateX\(calc\(100% \+ 18px\)\)/);
  assert.match(tablet, /community-member-sidebar\.community-member-sidebar-open/);
  assert.match(tablet, /visibility: visible !important/);
});


testCase("tablet swipes are frame-synced, promote only the moving drawer, and mount one member directory", () => {
  assert.ok(page.includes("mobileMembersDragFrameRef = useRef<number | null>(null)"));
  assert.ok(page.includes("mobileMembersDragFrameRef.current = window.requestAnimationFrame"));
  assert.ok(page.includes('!isMobileCommunityViewport && <div className="community-member-desktop-view">'));
  assert.ok(page.includes('isMobileCommunityViewport && <div className="community-member-mobile-view">'));
  assert.ok(page.includes('&& (!isMobileCommunityViewport || mobileChannelsOpen) && ('));
  assert.ok(page.includes("landscapeTouchTabletQuery"));
  assert.ok(page.includes('community-server-banner-video'));

  const tabletSwipeBudget = communityThemeStyles.slice(
    communityThemeStyles.lastIndexOf("Tablet portrait direct-manipulation budget."),
  );
  assert.ok(tabletSwipeBudget.includes("transition: none !important"));
  assert.ok(tabletSwipeBudget.includes("will-change: transform !important"));
  assert.ok(tabletSwipeBudget.includes("visibility: visible !important"));
  assert.ok(tabletSwipeBudget.includes("community-mobile-members-open > .community-member-sidebar"));
  assert.ok(tabletSwipeBudget.includes("backface-visibility: hidden"));
});


testCase("chat message hover is a local DOM affordance and never rerenders the full community page", () => {
  assert.ok(!page.includes("hoveredMessageId"));
  assert.ok(!page.includes("setHoveredMessageId"));
  assert.ok(page.includes("hoveredMessageActionsRef = useRef"));
  assert.ok(page.includes('actions?.classList.add("is-actions-visible")'));
  assert.ok(page.includes('actions?.classList.remove("is-actions-visible")'));
  assert.ok(communityChatStyles.includes(".community-chat-message:hover .community-chat-message-actions"));
  assert.ok(communityChatStyles.includes(".community-chat-message:focus-within .community-chat-message-actions"));
});


testCase("device viewport matrix keeps phones, iPad mini, iPads and touch-tablet landscape on swipe navigation", () => {
  const devices = [
    ["iPhone 18", 393, 852],
    ["iPhone 18 Pro", 402, 874],
    ["iPhone 18 Plus", 430, 932],
    ["iPhone 18 Pro Max", 440, 956],
    ["Foldable phone folded", 466, 678],
    ["Foldable phone unfolded", 890, 626],
    ["Android tablet portrait", 800, 1280],
    ["Android tablet landscape", 1280, 800],
    ["Large Android tablet portrait", 900, 1440],
    ["Large Android tablet landscape", 1440, 900],
    ["iPad mini portrait", 744, 1133],
    ["iPad mini landscape", 1133, 744],
    ["iPad 11 portrait", 820, 1180],
    ["iPad 11 landscape", 1180, 820],
    ["iPad Pro 11 portrait", 834, 1210],
    ["iPad Pro 11 landscape", 1210, 834],
    ["iPad Pro 13 portrait", 1032, 1376],
    ["iPad Pro 13 landscape", 1376, 1032],
  ];
  const usesSwipeNavigation = (width, height, pointerCoarse = true) =>
    width <= 680
    || (width >= 681 && width <= 1180 && height > width)
    || (pointerCoarse && width >= 681 && width <= 1440 && width > height);

  for (const [name, width, height] of devices) {
    assert.equal(usesSwipeNavigation(width, height), true, name + " must use swipe navigation");
  }
  assert.equal(usesSwipeNavigation(1366, 768, false), false, "desktop landscape must retain desktop navigation");

  assert.match(page, /landscapeTouchTabletQuery = "\(min-width: 681px\) and \(max-width: 1440px\) and \(orientation: landscape\) and \(\(pointer: coarse\) or \(max-aspect-ratio: 3\/2\)\)"/);
  assert.match(communityChatStyles, /\(max-aspect-ratio: 3\/2\)/);
  assert.match(communityThemeStyles, /community-mobile-channels-open > \.community-sidebar/);
  assert.match(communityThemeStyles, /community-mobile-members-open > \.community-member-sidebar/);
});


testCase("gesture hot path performs cached, frame-coalesced transform writes only", () => {
  const touchMoveStart = page.indexOf("function handleCommunityTouchMove(");
  const touchMoveEnd = page.indexOf("function clearMobileChannelDrag(", touchMoveStart);
  const hotPath = page.slice(touchMoveStart, touchMoveEnd);
  assert.match(hotPath, /window\.requestAnimationFrame\(\(\) =>/);
  assert.match(hotPath, /const activeLayers = mobileSwipeLayersRef\.current/);
  assert.doesNotMatch(hotPath, /querySelector|getBoundingClientRect|offsetWidth|clientWidth|setState|setMobile/);
  assert.doesNotMatch(hotPath, /event\.preventDefault\(\)/);
  assert.match(communityThemeStyles, /touch-action: pan-y pinch-zoom !important/);
  assert.match(communityThemeStyles, /will-change: transform !important/);
});
