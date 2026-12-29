import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [page, theme, spacesStudio, verificationMigration, readMigration, founderStudio, globalBrandingRoute, globalBrandingMigration, assetRoute] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/peakscore-community-theme.module.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunitySpacesStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261125120000_community_space_verification.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261125121000_community_channel_reads.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityFounderStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/branding/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261125122000_community_global_branding.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/spaces/assets/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

const meetingRoom = await readFile(new URL("../components/community/CommunityMeetingRoom.tsx", import.meta.url), "utf8");
const mediaSettings = await readFile(new URL("../components/community/MeetingMediaSettingsModal.tsx", import.meta.url), "utf8");

testCase("unread channel markers restore per-user reads and count messages from other members", () => {
  assert.match(page, /community_channel_reads/);
  assert.match(page, /markChannelRead/);
  assert.match(page, /requestCommunityVerification|requestCommunityVerification/);
  assert.match(page, /payload\.new/);
  assert.match(page, /row\.author_id === userId/);
  assert.match(page, /visibilitychange/);
  assert.match(page, /community-unread-count/);
  assert.match(page, /Math\.min\(99/);
  assert.match(readMigration, /create table if not exists public\.community_channel_reads/);
  assert.match(readMigration, /enable row level security/i);
  assert.match(readMigration, /user_id = \(select auth\.uid\(\)\)/);
  assert.match(readMigration, /community_channels channel/);
  assert.match(readMigration, /get_community_unread_counts/);
  assert.match(page, /get_community_unread_counts/);
});

testCase("community appearance offers PeakScore palettes and a custom hue on a light or dark surface", () => {
  assert.match(page, /useState<CommunityAppearanceMode>\("onyx"\)/);
  assert.match(page, /COMMUNITY_APPEARANCE_PALETTES/);
  assert.match(page, /appearanceMode === option\.id/);
  assert.match(page, /appearanceSecondaryColor/);
  assert.match(page, /community:appearance:/);
  assert.match(page, /community-appearance-swatch/);
  assert.match(page, /appearanceSurfaceMode/);
  assert.match(page, /communityCanvasStyle/);
  assert.match(theme, /community-appearance-popover/);
  assert.match(theme, /community-appearance-custom/);
  assert.match(theme, /community-chroma-opacity/);
});

testCase("audio preferences use real browser devices inside the meeting room", () => {
  assert.doesNotMatch(page, /community-user-audio-controls/);
  assert.match(meetingRoom, /MeetingMediaSettingsModal/);
  assert.match(meetingRoom, /toggleMicrophone/);
  assert.match(mediaSettings, /createMediaStreamDestination\(\)/);
  assert.match(meetingRoom, /enumerateDevices/);
  assert.match(mediaSettings, /setSinkId/);
  assert.match(mediaSettings, /\.stop\(\)/);
  assert.doesNotMatch(page, /community-audio-popover/);
});

testCase("verification requests are member-scoped and founder review is audited server-side", () => {
  assert.match(page, /request_community_space_verification/);
  assert.match(page, /community-verification-request/);
  assert.match(page, /activeSpace\.verification_status !== "verified"/);
  assert.match(spacesStudio, /review_community_space_verification/);
  assert.match(spacesStudio, /Aprobar verificación/);
  assert.match(spacesStudio, /Rechazar solicitud/);
  assert.match(spacesStudio, /Retirar verificación/);
  assert.match(verificationMigration, /private\.is_community_founder\(\)/);
  assert.match(verificationMigration, /request_community_space_verification/);
  assert.match(verificationMigration, /review_community_space_verification/);
  assert.match(verificationMigration, /community_security_audit/);
  assert.match(verificationMigration, /verification_status in \('unverified','pending','verified','rejected'\)/);
});

testCase("the old community experience remains readable when new verification columns are not deployed", () => {
  assert.match(page, /PGRST204/);
  assert.match(page, /legacySpaces/);
  assert.match(spacesStudio, /legacySpaces/);
  assert.match(spacesStudio, /verification_status: "unverified"/);
});

testCase("the founder can configure the global server name, icon and banner through protected APIs", () => {
  assert.match(founderStudio, /tabButton\("branding", "Perfil del servidor"/);
  assert.match(founderStudio, /saveGlobalBranding/);
  assert.match(founderStudio, /uploadGlobalBrandingAsset/);
  assert.match(founderStudio, /community-profile-avatars/);
  assert.match(founderStudio, /Cambiar portada/);
  assert.match(founderStudio, /Cambiar icono/);
  assert.match(globalBrandingRoute, /verifyCommunityFounder/);
  assert.match(globalBrandingRoute, /update_community_global_branding/);
  assert.match(globalBrandingMigration, /private\.is_community_founder\(\)/);
  assert.match(globalBrandingMigration, /community_global_branding_updated/);
  assert.match(globalBrandingMigration, /update_community_space_asset/);
  assert.match(assetRoute, /isGlobalCommunity/);
  assert.match(assetRoute, /sanitizeRasterImage/);
  assert.match(page, /activeSpace\?\.icon_url/);
  assert.match(page, /peakscore-community-mark\.svg/);
});
