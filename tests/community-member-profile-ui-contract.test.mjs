import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [page, styles, studio, profileStylesLoader, communityGlobalStyles] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityProfileStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityProfileUiStyles.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

testCase("clicking a member or chat author opens the read-only profile dialog without a hover popout", () => {
  assert.match(page, /const openCommunityProfile = useCallback\(async \(memberId: string\) =>/);
  assert.match(page, /const requestOpenCommunityProfile = useCallback\(\(memberId: string\) =>/);
  assert.match(page, /function dispatchCommunityProfileOpenEvent\(memberId: string\)/);
  assert.match(page, /window\.dispatchEvent\(new CustomEvent<string>\(COMMUNITY_PROFILE_OPEN_EVENT/);
  assert.match(page, /void openCommunityProfile\(memberId\)/);
  assert.match(page, /onClick=\{\(\) => message\.author && requestOpenCommunityProfile\(message\.author\.id\)\}/);
  assert.match(page, /onClick=\{\(\) => requestOpenCommunityProfile\(message\.author!\.id\)\}/);
  assert.match(page, /requestOpenCommunityProfile\(member\.id\)/);
  assert.match(page, /ps-community-profile-overlay/);
  assert.match(page, /ps-community-profile-dialog/);
  assert.doesNotMatch(page, /openMemberHoverPreview|hoverCommunityProfile|ps-community-member-popout/);
});

testCase("the full profile is read-only and only its owner can open the profile editor", () => {
  assert.match(page, /ps-community-profile-dialog/);
  assert.match(page, /ps-community-profile-live-readonly-body/);
  assert.match(page, /ps-community-profile-bio-readonly/);
  assert.match(
    page,
    /selectedCommunityProfile\.isOwnProfile\s*&&\s*\(\s*<button[^>]*className="ps-community-profile-editor-button"/,
  );
  assert.match(page, /Abrir editor de perfil/);
  assert.match(page, /setCommunityProfileStudioOpen\(true\)/);
  assert.match(page, /CommunityProfileStudio/);
});
testCase("the owner profile editor action is positioned 20px lower beneath membership details", () => {
  assert.match(styles, /\.ps-community-profile-live-readonly-body \.ps-community-profile-editor-button[\s\S]*?margin-top:32px!important/);
});


testCase("the full profile shows banner, identity, roles, biography and membership details", () => {
  assert.match(page, /ps-community-editor-preview-banner/);
  assert.match(page, /selectedCommunityProfile\.bannerUrl \?/);
  assert.match(page, /ps-community-editor-preview-avatar/);
  assert.match(page, /ps-community-editor-presence-dot/);
  assert.match(page, /ps-community-editor-preview-name-static/);
  assert.match(page, /ps-community-profile-role-list/);
  assert.match(page, /ps-community-editor-preview-about/);
  assert.match(page, /ps-community-profile-bio-readonly/);
  assert.match(page, /ps-community-editor-preview-meta/);
  assert.match(page, /MIEMBRO DESDE/);
});

testCase("the profile dialog is responsive, accessible and respects reduced motion", () => {
  assert.match(page, /role="dialog"\s+aria-modal="true"/);
  assert.match(page, /aria-labelledby="ps-community-profile-title"/);
  assert.match(page, /aria-label="Cerrar perfil"/);
  assert.match(styles, /\.ps-community-profile-overlay\s*\{/);
  assert.match(styles, /\.ps-community-profile-dialog\s*\{/);
  assert.match(styles, /@media \(max-width: 560px\)/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
});


testCase("every community member handle is loaded before profile opening", async () => {
  const [communityPage, profileRoute, handleMigration, backfillMigration, profileStyles, profileStudio] = await Promise.all([
    readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
    readFile(new URL("../app/api/community/profile/[userId]/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
    readFile(new URL("../supabase/migrations/20261127133000_community_member_account_handles.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
    readFile(new URL("../supabase/migrations/20261127134000_backfill_missing_community_member_handles.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
    readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
    readFile(new URL("../components/community/CommunityProfileStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  ]);

  assert.doesNotMatch(communityPage, /\.select\("user_id,account_name"\)/);
  assert.match(communityPage, /\.select\("user_id,member_number,account_name,display_name,avatar_path/);
  assert.match(communityPage, /memberData\.forEach\(\(member\) => \{/);
  assert.match(communityPage, /memberAccountNames\.set\(member\.user_id, member\.account_name\.trim\(\)\)/);
  assert.match(communityPage, /const authenticatedUserId = userId/);
  assert.match(communityPage, /accountName: member\?\.account_name\?\.trim\(\) \|\| \(memberId === authenticatedUserId \? registeredAccountName\.trim\(\) : ""\)/);
  assert.match(communityPage, /accountNameReady: Boolean\(member\?\.account_name\?\.trim\(\) \|\| \(memberId === authenticatedUserId && registeredAccountName\.trim\(\)\)\)/);
  assert.match(communityPage, /account_name: memberAccountNames\.get\(member\.user_id\) \?\? null/);
  assert.match(communityPage, /selectedCommunityProfile\.accountName/);
  assert.match(communityPage, /"@" \+ selectedCommunityProfile\.accountName\.trim\(\)/);
  assert.match(communityPage, /ps-community-profile-public-handle/);
  assert.match(communityPage, /ps-community-profile-public-identity/);
  assert.match(profileStyles, /\.ps-community-profile-live-readonly-body > \.ps-community-editor-preview-about,[\s\S]*?\.ps-community-profile-live-readonly-body > \.ps-community-profile-role-section,[\s\S]*?\.ps-community-profile-live-readonly-body > \.ps-community-editor-preview-meta[\s\S]*?margin-left:10px!important/);
  assert.match(profileStyles, /\.ps-community-profile-public-identity[\s\S]*?flex-direction:column/);
  assert.match(profileStyles, /\.ps-community-profile-public-identity > \.ps-community-profile-public-handle[\s\S]*?background:transparent/);
  assert.match(profileStudio, /ps-community-profile-account-handle/);
  assert.match(profileRoute, /\.select\("user_id,display_name,avatar_path,pronouns,status_text,about,created_at"\)/);
  assert.match(profileRoute, /\.select\("account_name"\)/);
  assert.match(profileRoute, /accountName: accountNameResult\.error \? "" : accountNameResult\.data\?\.account_name \?\? ""/);
  assert.match(handleMigration, /alter column account_name set not null/);
  assert.match(handleMigration, /create unique index if not exists community_member_profiles_account_name_lower_uidx/);
  assert.match(backfillMigration, /insert into public\.community_member_profiles \(user_id, display_name, account_name\)/);
});


testCase("clicking a guardian mention opens the selected member's full profile", () => {
  assert.match(page, /function renderMessageBody\(/);
  assert.match(page, /onClick=\{\(\) => dispatchCommunityProfileOpenEvent\(mentionedUserId\)\}/);
  assert.match(page, /void openCommunityProfile\(memberId\)/);
  assert.match(page, /window\.addEventListener\(COMMUNITY_PROFILE_OPEN_EVENT, handleProfileOpenRequest\)/);
  assert.match(page, /communityMessageMentionsUser\(message\.body, userId\)/);
});


testCase("profile loader waits for decoded banner and avatar but has a hard 2.5s limit", () => {
  const openStart = page.indexOf("const openCommunityProfile = useCallback");
  const openEnd = page.indexOf("const finishCommunityProfileBannerReveal", openStart);
  const openFlow = page.slice(openStart, openEnd);
  const preparationStart = page.indexOf("const prepareCommunityProfile = useCallback");
  const preparationEnd = page.indexOf("const prefetchCommunityProfile", preparationStart);
  const preparationFlow = page.slice(preparationStart, preparationEnd);
  const imagePreloaderStart = page.indexOf("function preloadCommunityProfileImage(");
  const imagePreloaderEnd = page.indexOf("function preloadCommunityProfileVideo(", imagePreloaderStart);
  const imagePreloader = page.slice(imagePreloaderStart, imagePreloaderEnd);

  assert.match(openFlow, /createCommunityProfilePreview\(rosterMember, userId\)/);
  assert.match(openFlow, /setSelectedCommunityProfile\(immediateProfile\)/);
  assert.match(openFlow, /setCommunityProfileLoading\(true\)/);
  assert.doesNotMatch(openFlow, /setCommunityProfileLoading\(!immediateProfile\)/);
  assert.match(openFlow, /Promise\.race\(/);
  assert.match(openFlow, /COMMUNITY_PROFILE_OPEN_DEADLINE_MS/);
  assert.match(openFlow, /setCommunityProfileLoading\(false\)/);
  assert.match(openFlow, /setSelectedCommunityProfile\(null\)/);
  assert.match(openFlow, /exceededDeadline/);
  assert.doesNotMatch(openFlow, /retryDelay|Reintentando conexión/);
  assert.match(preparationFlow, /&& cached\.bannerReady/);
  assert.match(preparationFlow, /const \[bannerAssets\] = await Promise\.all\(\[/);
  assert.match(preparationFlow, /preloadCommunityProfileBanner\(sourceProfile\)/);
  assert.match(preparationFlow, /preloadCommunityProfileImage\(sourceProfile\.avatarUrl \|\| DEFAULT_COMMUNITY_AVATAR, 2200\)/);
  assert.doesNotMatch(preparationFlow, /void preloadCommunityProfileBanner/);
  assert.match(openFlow, /loadCommunityProfileUiStyles\(\)\.catch/);
  assert.match(imagePreloader, /Keep the timeout active until decoding finishes/);
  assert.match(page, /COMMUNITY_PROFILE_OPEN_DEADLINE_MS = 2450/);
  assert.match(page, /await preloadCommunityProfileImage\(previewUrl, 2000\)/);
  assert.match(page, /await preloadCommunityProfileImage\(bannerUrl, 2200\)/);
});


testCase("catalogue MP4 profile banners preload their poster before reveal and hydrate motion later", async () => {
  const profileRoute = await readFile(new URL("../app/api/community/profile/[userId]/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const openStart = page.indexOf("const openCommunityProfile = useCallback");
  const openEnd = page.indexOf("const finishCommunityProfileBannerReveal", openStart);
  const openFlow = page.slice(openStart, openEnd);
  const selectedCardStart = page.indexOf('<div className="ps-community-editor-preview-banner has-user-banner"');
  const selectedCardEnd = page.indexOf('<div className="ps-community-editor-preview-avatar-row"', selectedCardStart);
  const selectedBanner = page.slice(selectedCardStart, selectedCardEnd);

  assert.match(profileRoute, /bannerType = poster\.content_type === "video\/mp4" \|\| poster\.content_type === "video\/webm" \? "video" : "image"/);
  assert.match(openFlow, /prepareCommunityProfile\(memberId\)/);
  assert.match(openFlow, /COMMUNITY_PROFILE_OPEN_DEADLINE_MS/);
  assert.match(page, /await preloadCommunityProfileImage\(previewUrl, 2000\)/);
  assert.match(page, /await preloadCommunityProfileVideo\(bannerUrl, 2200\)/);
  assert.match(page, /void preloadCommunityProfileVideo\(bannerUrl, 2200\)\.catch/);
  assert.match(selectedBanner, /<video[\s\S]*?onLoadedData=\{\(event\) => \{[\s\S]*?finishCommunityProfileBannerReveal\(memberId\)/);
  assert.match(selectedBanner, /poster=\{selectedCommunityProfile\.bannerPreviewUrl \|\| DEFAULT_COMMUNITY_BANNER\}/);
  assert.match(selectedBanner, /ps-community-profile-banner-static-preview/);
  assert.match(selectedBanner, /onError=\{\(\) => handleCommunityProfileBannerError\(selectedCommunityProfile\.userId\)\}/);
  assert.match(selectedBanner, /onLoad=\{\(\) => finishCommunityProfileBannerReveal\(selectedCommunityProfile\.userId\)\}/);
  assert.match(page, /communityProfileBannerRevealRef\.current === memberId/);
  assert.match(openFlow, /setCommunityProfileLoading\(true\)/);
  assert.match(openFlow, /communityProfileRequestRef\.current \+= 1/);
  assert.match(openFlow, /communityProfileError/);
  assert.match(page, /communityProfileCacheRef\.current\.set\(memberId, fallbackProfile\)/);
});


testCase("legacy own-profile MP4 banners generate a one-time immutable static thumbnail after first frame", () => {
  assert.match(page, /async function persistCommunityPosterThumbnail\(posterId: string, video: HTMLVideoElement\)/);
  assert.match(page, /fetch\("\/api\/community\/poster-collection\/thumbnail"/);
  assert.match(page, /communityPosterThumbnailRequestsRef\.current\.add\(posterId\)/);
  assert.match(page, /selectedCommunityProfile\.bannerPreviewUrl === DEFAULT_COMMUNITY_BANNER/);
  assert.match(page, /selectedCommunityProfile\.bannerPosterId/);
});


testCase("profile UI styles load on profile intent while chat-only styles stay in the entry chunk", () => {
  assert.doesNotMatch(page, /import ["'][^"']*community-member-profile-ui\.css["']/);
  assert.doesNotMatch(page, /import ["'][^"']*community-profile-status-preview\.css["']/);
  assert.match(page, /import ["']\.\/community-chat-live\.css["']/);
  assert.match(page, /import ["']\.\.\/community-name-style\.css["']/);
  assert.doesNotMatch(page, /import ["'][^"']*community-name-effects\.css["']/);
  assert.match(page, /const loadCommunityProfileUiStyles = \(\) => import\("@\/components\/community\/CommunityProfileUiStyles"\)/);
  assert.match(page, /const loadCommunityNameEffectsStyles = \(\) => import\("@\/components\/community\/CommunityNameEffectsStyles"\)/);
  assert.match(page, /requestIdleCallback\(loadNameEffects, \{ timeout: 1200 \}\)/);
  const openStart = page.indexOf("const openCommunityProfile = useCallback");
  const openEnd = page.indexOf("const requestOpenCommunityProfile", openStart);
  const openFlow = page.slice(openStart, openEnd);
  const preparationStart = page.indexOf("const prepareCommunityProfile = useCallback");
  const preparationEnd = page.indexOf("const prefetchCommunityProfile", preparationStart);
  const preparationFlow = page.slice(preparationStart, preparationEnd);
  assert.match(openFlow, /await prepareCommunityProfile\(memberId\)/);
  assert.match(preparationFlow, /loadCommunityProfileUiStyles\(\)\.catch/);
  assert.doesNotMatch(openFlow, /profileUiStylesPromise/);
  assert.match(studio, /import ["']@\/app\/community-profile-status-preview\.css["']/);
  assert.match(profileStylesLoader, /import ["']@\/app\/comunidad\/community-profile-global\.css["']/);
  assert.doesNotMatch(profileStylesLoader, /community-editor-global\.css/);
  assert.match(studio, /import ["']@\/app\/comunidad\/community-editor-global\.css["']/);
  assert.doesNotMatch(page, /import ["'][^"']*community-profile-global\.css["']/);
  assert.match(communityGlobalStyles, /\.community-page \.community-layout/);
  assert.doesNotMatch(communityGlobalStyles, /\.ps-community-editor-v2/);
  assert.doesNotMatch(communityGlobalStyles, /ps-community-studio-/);
});

testCase("member roster paints before optional nameplate cosmetics finish", () => {
  const rosterStart = page.indexOf("async function loadCommunityMembers()");
  const rosterEnd = page.indexOf("const communityBotRoster", rosterStart);
  const roster = page.slice(rosterStart, rosterEnd);
  const cosmeticsStart = roster.indexOf("const nameplatePromise:");
  const accountStart = roster.indexOf("const [roleRowsResult, appearanceResult]");
  const paintIndex = roster.indexOf("setCommunityMembers(visibleMemberRows)");
  const cosmeticsHydrationIndex = roster.indexOf("void nameplatePromise.then");
  assert.ok(cosmeticsStart >= 0 && accountStart > cosmeticsStart);
  assert.ok(paintIndex > accountStart, "core roster is painted after required member data");
  assert.ok(cosmeticsHydrationIndex > paintIndex, "optional nameplates hydrate after roster paint");
  assert.doesNotMatch(roster.slice(0, paintIndex), /await nameplatePromise/);
  assert.match(roster, /nameplateReady: memberNameplatesReady/);
  assert.match(roster, /nameplateReady: true/);
  assert.equal((page.match(/\{communityMembersLoading && communityMembers\.length === 0 \? \(/g) ?? []).length, 2);
  assert.match(page, /Keep the last roster visible while the background refresh completes/);
});


testCase("community bootstrap validates auth alongside space and access reads", () => {
  const initializeStart = page.indexOf("async function initialize()");
  const initializeEnd = page.indexOf("void initialize();", initializeStart);
  const initializeFlow = page.slice(initializeStart, initializeEnd);
  assert.match(initializeFlow, /const \[\s*\{ data: \{ user \} \},\s*spaceResult,\s*accessStatusResult,\s*\] = await Promise\.all\(\[\s*supabase\.auth\.getUser\(\),\s*supabase\.from\("community_spaces"\)[\s\S]*?supabase\.rpc\("get_my_community_access_status"\)/);
  assert.ok(initializeFlow.indexOf("setActiveSpace(resolvedSpace)") < initializeFlow.indexOf("setUserId(user.id)"));
  assert.ok(initializeFlow.indexOf("join_community_space") < initializeFlow.indexOf("setUserId(user.id)"));
});


testCase("profile API consolidates member identity and appearance into one row query", () => {
  return readFile(new URL("../app/api/community/profile/[userId]/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")).then((route) => {
    assert.match(route, /user_id,display_name,avatar_path,pronouns,status_text,about,created_at,member_number,banner_path,banner_poster_id,card_color/);
    assert.doesNotMatch(route, /appearanceResult|memberNumberResult/);
    assert.match(route, /Server-Timing/);
  });
});
