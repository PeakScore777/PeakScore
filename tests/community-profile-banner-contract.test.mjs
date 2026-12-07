import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [page, route, migration, cosmeticsMigration, bannerGifMigration, sanitizer, studio, globalCss, profileCss, posterApplyRoute, posterCollectionMigration, posterCollectionRoute, thumbnailRoute] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/profile/[userId]/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121223000_community_profile_studio_appearance.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121235000_community_profile_cosmetics_and_status.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261125234523_community_profile_banner_gif_uploads.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/security/sanitize-raster-image.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityProfileStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/globals.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/poster-collection/apply/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261128215132_community_poster_collection.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/poster-collection/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/poster-collection/thumbnail/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);
const communityCss = await readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
const css = globalCss + "\n" + profileCss + "\n" + communityCss;

test("community member summaries keep the banner dark and apply the selected two-color theme to the profile body", () => {
  for (const field of ["card_color", "plate_style", "accent_color", "avatar_frame", "avatar_decoration_id", "profile_frame_id", "profile_effect_id", "status_expires_at"]) {
    assert.match(page, new RegExp(field));
  }
  assert.match(page, /className=\"ps-community-editor-preview-banner has-user-banner\"/);
  assert.ok(page.includes('backgroundColor: "#20242D"'));
  assert.ok(page.includes('"--editor-theme-gradient": "linear-gradient(180deg, "'));
  assert.ok(page.includes("selectedCommunityProfile.cardColor"));
  assert.ok(page.includes("selectedCommunityProfile.themeColorSecondary"));
  assert.ok(page.includes("communityThemeText(selectedCommunityProfile.cardColor"));
  assert.match(page, /selectedCommunityProfile\.bannerType === "video" \?/);
  assert.match(page, /\{selectedCommunityProfile\.bannerUrl \? \(/);
  assert.match(page, /src=\{selectedCommunityProfile\.bannerUrl\}/);
  assert.match(page, /src=\{DEFAULT_COMMUNITY_BANNER\}/);
  assert.match(page, /selectedCommunityProfile\.bannerType === "video" \?/);
  assert.match(page, /is-plate-/);
  assert.match(page, /selectedCommunityProfile\.avatarFrame \?\? "none"/);
  assert.match(page, /frame-" \+ \(selectedCommunityProfile\.avatarFrame/);
  assert.match(css, /\.ps-community-editor-preview-banner/);
  assert.match(css, /\.ps-community-editor-preview-card/);
});

test("avatar and banner uploads enforce origin, ownership, per-asset size limits and GIF sanitization", () => {
  assert.match(route, /isSameOriginMutation\(request\)/);
  assert.match(route, /await supabase\.auth\.getUser\(\)/);
  assert.match(route, /userId !== user\.id/);
  assert.match(route, /kind !== "avatar" && kind !== "banner"/);
  assert.match(route, /const isAvatar = kind === "avatar"/);
  assert.match(route, /const maxBytes = isAvatar \? MAX_AVATAR_BYTES : MAX_BANNER_BYTES/);
  assert.match(route, /const bucket = isAvatar \? "community-profile-avatars" : "community-profile-banners"/);
  assert.match(route, /\[ "image\/png", "image\/jpeg", "image\/webp", "image\/gif" \]/);
  assert.match(studio, /image\/gif/);
  assert.match(route, /sanitizeRasterImage/);
  assert.match(sanitizer, /function sanitizeGif/);
  assert.match(sanitizer, /validateGifLzw/);
  assert.match(sanitizer, /frameCount > 60/);
  assert.match(sanitizer, /totalDelayCentiseconds > 3000/);
  assert.match(route, /MAX_AVATAR_BYTES = 5 \* 1024 \* 1024/);
  assert.match(route, /MAX_BANNER_BYTES = 8 \* 1024 \* 1024/);
  assert.match(route, /upsert: false/);
  assert.match(route, /consume_community_attachment_rate_limit/);
  assert.match(route, /community-profile-avatars/);
  assert.match(route, /community-profile-banners/);
  assert.match(route, /supabaseAdmin\.from\("community_member_profiles"\)/);
  assert.match(bannerGifMigration, /community_member_profiles_banner_path_check/);
  assert.match(bannerGifMigration, /array\['image\/png', 'image\/jpeg', 'image\/webp', 'image\/gif'\]/);
});

test("image removal clears only a generated storage path belonging to the authenticated owner", () => {
  const remove = route.slice(route.indexOf("export async function DELETE"));
  assert.match(remove, /userId !== user\.id/);
  assert.match(remove, /OWNED_OBJECT_PATH\.test\(previousPath\)/);
  assert.match(remove, /previousPath\.startsWith\(user\.id \+ "\/"\)/);
  assert.match(remove, /\.update\(\{ \[pathColumn\]: null, \.\.\.\(kind === "banner" \? \{ banner_poster_id: null \} : \{\}\) \}\)/);
  assert.match(remove, /\(!isCatalogueBanner \|\| isLegacyOwnedPosterCopy\) && previousPath/);
  assert.match(remove, /\.from\(bucket\)\.remove\(\[previousPath\]\)/);
});

test("all visual appearance settings are restricted to first-party presets", () => {
  assert.match(route, /ACCENT_COLORS/);
  assert.match(route, /AVATAR_FRAMES/);
  assert.match(route, /PLATE_STYLES/);
  assert.match(studio, /AVATAR_DECORATIONS\.map/);
  assert.match(studio, /PROFILE_FRAMES\.map/);
  assert.match(studio, /PROFILE_EFFECTS\.map/);
  assert.match(studio, /const accentColor = DEFAULT_ACCENT/);
  assert.doesNotMatch(studio, /ACCENTS\.map|Color de acento/);
  assert.match(studio, /PLATES\.map/);
  assert.match(migration, /accent_color/);
  assert.match(migration, /avatar_frame/);
  assert.match(migration, /community-profile-banners/);
  assert.match(cosmeticsMigration, /avatar_decoration_id/);
  assert.match(cosmeticsMigration, /profile_frame_id/);
  assert.match(cosmeticsMigration, /profile_effect_id/);
  assert.match(cosmeticsMigration, /image\/gif/);
});

test("catalogue MP4 posters persist by catalogue reference and update the live banner without copying the file", () => {
  assert.match(posterApplyRoute, /from\(CATALOGUE_BUCKET\)\.getPublicUrl\(poster\.file_path\)\.data\.publicUrl/);
  assert.match(posterApplyRoute, /\.update\(\{ banner_path: null, banner_poster_id: poster\.id \}\)/);
  assert.match(posterApplyRoute, /bannerType: "video"/);
  assert.match(posterApplyRoute, /persisted: confirmed\.banner_path === null && confirmed\.banner_poster_id === poster\.id/);
  assert.match(posterCollectionMigration, /'community-profile-banners'/);
  assert.match(posterCollectionMigration, /'video\/mp4', 'video\/webm'/);

  const applyStart = studio.indexOf("async function applyPosterCollectionItem");
  const applyEnd = studio.indexOf("function handleAvatarFileSelection", applyStart);
  assert.ok(applyStart >= 0 && applyEnd > applyStart, "poster apply handler exists");
  const applyHandler = studio.slice(applyStart, applyEnd);
  assert.doesNotMatch(applyHandler, /warmProfileBannerVideo|canplay|onPlaying|fetch\(/);
  assert.match(applyHandler, /setProfile\(\(current\) => \(\{ \.\.\.current, bannerUrl: poster\.url, bannerType: "video" \}\)\)/);
  assert.match(applyHandler, /setPendingPosterId\(poster\.id\)/);
  assert.match(applyHandler, /setPosterCollectionOpen\(false\)/);
  assert.match(applyHandler, /setPosterCollectionTarget\(null\)/);

  // Selecting a poster stages a draft; persistence happens only from Save.
  assert.match(studio, /if \(pendingPosterId\) \{[\s\S]*?fetch\("\/api\/community\/poster-collection\/apply"/);
  assert.match(studio, /posterPayload\.persisted !== true/);
  assert.match(studio, /setSavedSnapshot\(\(current\) => \(\{ \.\.\.current, bannerUrl: nextBannerUrl, bannerType: nextBannerType, bannerPreviewUrl: nextBannerPreviewUrl, bannerPosterId: nextBannerPosterId \}\)\)/);
  assert.match(studio, /onSaved\(\{ bannerUrl: nextBannerUrl, bannerType: nextBannerType, bannerPreviewUrl: nextBannerPreviewUrl, bannerPosterId: nextBannerPosterId \}\)/);

  assert.match(studio, /autoPlay[\s\S]{0,80}muted[\s\S]{0,80}loop[\s\S]{0,80}playsInline/);
  assert.match(studio, /profile\.bannerUrl && profile\.bannerType === "video" \? \([\s\S]*?<video[\s\S]*?preload="metadata"[\s\S]*?onLoadedData=\{\(event\) => event\.currentTarget\.pause\(\)\}[\s\S]*?\) : \([\s\S]*?src=\{profile\.bannerUrl \|\| DEFAULT_COMMUNITY_BANNER\}/);
  assert.match(studio, /function PosterCollectionVideoPreview[\s\S]*?const shouldLoadVideo = eager \|\| isNearViewport[\s\S]*?new IntersectionObserver[\s\S]*?preload=\{shouldLoadVideo \? "metadata" : "none"\}/);
  assert.doesNotMatch(studio, /if \(eager\) \{\s*setIsNearViewport\(true\)/);
  assert.match(page, /selectedCommunityProfile\.bannerType === "video"/);
  assert.match(page, /setSelectedCommunityProfile\(\(current\) => current\?\.userId === memberId/);
});


test("poster catalogue endpoint runs independent catalogue, membership and role reads concurrently", () => {
  const getStart = posterCollectionRoute.indexOf("export async function GET()");
  const getEnd = posterCollectionRoute.indexOf("export async function POST", getStart);
  assert.ok(getStart >= 0 && getEnd > getStart, "poster catalogue GET exists");
  const get = posterCollectionRoute.slice(getStart, getEnd);
  assert.match(get, /await supabase\.auth\.getUser\(\)/);
  assert.match(get, /await Promise\.all\(\[/);
  assert.match(get, /from\("community_poster_collection"\)/);
  assert.match(get, /from\("community_member_profiles"\)/);
  assert.match(get, /from\("profiles"\)/);
  assert.match(get, /\.limit\(60\)/);
  assert.match(get, /canManage: !profileError && profile\?\.role === "admin"/);
});

test("poster banner collection load failures stay neutral and expose a retry action", () => {
  assert.match(studio, /posterCollectionLoadUnavailable/);
  assert.match(studio, /setPosterCollectionRetryKey\(\(current\) => current \+ 1\)/);
  assert.match(studio, /requestTimeout = window\.setTimeout\(\(\) => controller\.abort\(\), 12000\)/);
  assert.doesNotMatch(studio, /La colección tardó más de 2\.3 segundos en responder/);
});


test("poster catalogue uploads persist small sanitized JPG previews alongside MP4/WebM media", () => {
  assert.match(studio, /async function createPosterThumbnail\(file: File\)/);
  assert.match(studio, /canvas\.toBlob\(resolve, "image\/jpeg", 0\.78\)/);
  assert.match(studio, /form\.set\("thumbnail", posterThumbnailFile\)/);
  assert.match(posterCollectionRoute, /sanitizeRasterImage/);
  assert.match(posterCollectionRoute, /MAX_THUMBNAIL_BYTES = 450 \* 1024/);
  assert.match(posterCollectionRoute, /thumbnail_path: thumbnailPath/);
  assert.match(posterCollectionRoute, /thumbnailUrl: data\.thumbnail_path \? publicUrl\(data\.thumbnail_path\) : null/);
  assert.match(posterCollectionRoute, /thumbnailUrl: item\.thumbnail_path \? publicUrl\(item\.thumbnail_path\) : null/);
  assert.match(posterCollectionRoute, /remove\(cleanupPaths\)/);
});

test("profile API returns static poster previews and resolves poster/nameplate metadata in parallel", () => {
  assert.match(route, /select\("file_path,content_type,thumbnail_path"\)/);
  assert.match(route, /bannerPreviewUrl = poster\.thumbnail_path/);
  assert.match(route, /bannerPosterId,/);
  assert.match(route, /publicAssetUrl\("community-poster-collection"/);
  assert.match(route, /const \[\s*nameplateAssetResult,\s*posterLookupResult,\s*\] = await Promise\.all/);
});

test("legacy equipped MP4 banners cache their first decoded frame as an immutable catalogue thumbnail", () => {
  assert.match(page, /async function persistCommunityPosterThumbnail\(posterId: string, video: HTMLVideoElement\)/);
  assert.match(page, /fetch\("\/api\/community\/poster-collection\/thumbnail"/);
  assert.match(page, /communityPosterThumbnailRequestsRef\.current\.add\(posterId\)/);
  assert.match(page, /selectedCommunityProfile\.bannerPreviewUrl === DEFAULT_COMMUNITY_BANNER/);
  assert.match(page, /communityPosterThumbnailRequestsRef\.current\.add\(posterId\)/);
});


test("on-demand poster thumbnail caching is restricted to the member who equips that video", () => {
  assert.match(thumbnailRoute, /isSameOriginMutation\(request\)/);
  assert.match(thumbnailRoute, /await supabase\.auth\.getUser\(\)/);
  assert.match(thumbnailRoute, /banner_poster_id !== rawId/);
  assert.match(thumbnailRoute, /sanitizeRasterImage/);
  assert.match(thumbnailRoute, /MAX_THUMBNAIL_BYTES = 450 \* 1024/);
  assert.match(thumbnailRoute, /\.is\("thumbnail_path", null\)/);
  assert.match(thumbnailRoute, /cacheControl: "31536000"/);
  assert.match(thumbnailRoute, /\.remove\(\[path\]\)/);
});


test("profile opens refresh stale cache data and keep custom banners instead of replacing failures with default art", () => {
  assert.match(page, /cacheTimestamp\?: number/);
  assert.match(page, /Date\.now\(\) - cached\.cacheTimestamp < 15_000/);
  assert.match(page, /communityProfileFetchesRef\.current\.delete\(memberId\)/);
  assert.match(page, /const previewUrl = currentProfile\.bannerType === "video"/);
  assert.match(page, /bannerUrl: previewUrl/);
  assert.match(page, /bannerFailed: true/);
  assert.match(page, /\) : selectedCommunityProfile\.bannerFailed \?/);
  assert.match(page, /ps-community-profile-banner-unavailable/);
  assert.match(page, /Never discard a user's custom asset and silently substitute the generic banner/);
});

test("profile identity and optional metadata reads start concurrently on a cold open", () => {
  assert.match(route, /const readBaseProfile = \(\) => supabase\.from\("community_member_profiles"\)/);
  assert.match(route, /const readSupportingProfileData = \(\) => Promise\.all\(\[/);
  assert.match(route, /let \[profileResult, supportingProfileData\] = await Promise\.all\(\[/);
  assert.match(route, /readBaseProfile\(\),\s*readSupportingProfileData\(\)/);
});

test("signature visual catalogue loading uses a neutral retry state instead of a red error", async () => {
  const catalog = await readFile(new URL("../components/community/CommunityNameplateCatalog.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  assert.match(catalog, /const \[loadUnavailable, setLoadUnavailable\] = useState\(false\)/);
  assert.match(catalog, /setLoadUnavailable\(true\)/);
  assert.match(catalog, /onClick=\{\(\) => void refresh\(false\)\}/);
  assert.match(catalog, /catalogRequestTimeout = window\.setTimeout\(\(\) => catalogController\.abort\(\), 10000\)/);
  assert.doesNotMatch(catalog, /La colección tardó más de 2 segundos en responder/);
});


test("profile card opens as soon as server data is ready while visual assets load progressively", () => {
  assert.match(page, /!communityProfileStudioOpen && !communityProfileLoading && selectedCommunityProfile && \(/);
  assert.match(page, /setCommunityProfileLoading\(true\)/);
  assert.match(page, /await prepareCommunityProfile\(memberId\)/);
  assert.match(page, /setCommunityProfileLoading\(false\)/);
  assert.match(page, /void preloadCommunityProfileBanner\(sourceProfile\)/);
  assert.match(page, /void preloadCommunityProfileMedia\(sourceProfile\)/);

  const prepareStart = page.indexOf("const prepareCommunityProfile = useCallback");
  const prepareEnd = page.indexOf("const prefetchCommunityProfile", prepareStart);
  assert.ok(prepareStart >= 0 && prepareEnd > prepareStart, "profile preparation callback exists");
  const preparation = page.slice(prepareStart, prepareEnd);
  assert.doesNotMatch(preparation, /await preloadCommunityProfileBanner/);
  assert.doesNotMatch(preparation, /await preloadCommunityProfileMedia/);

  const revealStart = page.indexOf("const finishCommunityProfileBannerReveal");
  const revealEnd = page.indexOf("const handleCommunityProfileBannerError", revealStart);
  assert.ok(revealStart >= 0 && revealEnd > revealStart, "banner reveal callback exists");
  assert.doesNotMatch(page.slice(revealStart, revealEnd), /setCommunityProfileLoading\(false\)/);
});

test("community scrolling and repeated rows use isolated layout work", () => {
  assert.match(css, /community-chat-scroll,[\s\S]*?overscroll-behavior: contain/);
  assert.match(css, /community-chat-message,[\s\S]*?contain: layout style/);
});

test("profile preparation keeps bounded asset preloads off the critical reveal path", () => {
  assert.match(page, /const prepareCommunityProfile = useCallback/);
  assert.match(page, /await preloadCommunityProfileImage\(bannerUrl, 2200\)/);
  assert.match(page, /await preloadCommunityProfileVideo\(bannerUrl, 2200\)/);
  assert.match(page, /await prepareCommunityProfile\(memberId\)/);
  assert.match(page, /void preloadCommunityProfileBanner\(sourceProfile\)/);
  assert.doesNotMatch(page, /communityProfileDeadlineTimerRef/);
  assert.doesNotMatch(page, /El perfil superó el límite de 2,8 segundos/);
});


test("a stalled profile stays in a neutral loader and retries automatically without invalidating the request", () => {
  assert.match(page, /communityProfileRetryTimerRef = useRef<number \| null>\(null\)/);
  assert.match(page, /communityProfileRetryAttemptsRef = useRef\(new Map<string, number>\(\)\)/);
  assert.match(page, /window\.setTimeout\(\(\) => controller\.abort\(\), 12_000\)/);
  assert.match(page, /Math\.min\(1_000 \* \(2 \*\* Math\.min\(attempt - 1, 4\)\), 15_000\)/);
  assert.match(page, /setCommunityProfileError\("Reintentando conexión"\)/);
  assert.match(page, /dispatchCommunityProfileOpenEvent\(memberId\)/);
  assert.doesNotMatch(page, /communityProfileDeadlineTimerRef/);
  assert.doesNotMatch(page, /El perfil superó el límite de 2,8 segundos/);
  assert.doesNotMatch(page, /No se pudo cargar el perfil/);
});


test("community pauses backend connections offline and shows only a neutral connection notice", async () => {
  assert.match(page, /const COMMUNITY_OFFLINE_MESSAGE = "Sin conexión a internet/);
  assert.match(page, /window\.addEventListener\("offline", handleOffline\)/);
  assert.match(page, /window\.addEventListener\("online", handleOnline\)/);
  const supabaseBrowser = await readFile(new URL("../lib/supabase/browser.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  assert.match(supabaseBrowser, /supabase\.auth\.stopAutoRefresh\(\)/);
  assert.match(supabaseBrowser, /document\.addEventListener\("visibilitychange", syncAuthRefresh\)/);
  assert.match(supabaseBrowser, /supabase\.auth\.startAutoRefresh\(\)/);
  assert.match(supabaseBrowser, /supabase\.realtime\.disconnect\(\)/);
  assert.match(supabaseBrowser, /supabase\.realtime\.connect\(\)/);
  assert.doesNotMatch(page, /supabase\.realtime\.disconnect\(\)/);
  assert.match(page, /if \(!activeChannelId \|\| !userId \|\| !isCommunityOnline\) return/);
  assert.match(page, /if \(!userId \|\| !isCommunityOnline\) return/);
  assert.match(page, /is-network-offline/);
  assert.doesNotMatch(page, /console\.warn\(/);
  assert.doesNotMatch(page, /console\.debug\(/);
  assert.doesNotMatch(page, /commandError instanceof Error \? commandError\.message/);
  assert.doesNotMatch(page, /sendError\.message/);
  assert.doesNotMatch(page, /payload\?\.error \?\? "No se pudo eliminar el mensaje/);
  assert.match(css, /community-chat-error\.is-network-offline/);
});
