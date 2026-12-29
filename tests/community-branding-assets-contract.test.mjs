import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [
  page,
  styles,
  assetsRoute,
  channelsRoute,
  founderStudio,
  brandingMigration,
  channelMigration,
  preicfesMigration,
  sanitizer,
  mediaMigration,
] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/peakscore-community-theme.module.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/spaces/assets/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/channels/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityFounderStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261125183625_community_banner_gif_assets.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261124230200_community_spaces_and_preicfes_isolation.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261124230100_community_role_and_channel_control.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/security/sanitize-raster-image.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261204222000_community_server_banner_video_audio.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

testCase("community header renders the normal server name without a verification tick and supports media covers", () => {
  assert.match(page, /community-server-header relative isolate flex/);
  assert.match(page, /community-server-banner-image/);
  assert.match(page, /community-server-banner-shade/);
  assert.match(page, /community-server-menu-trigger/);
  assert.doesNotMatch(page, /community-verified-dot|community-verified-tooltip/);
  assert.match(page, /activeSpaceBannerMediaKind === "video"/);
  assert.match(page, /activeSpaceBannerMediaKind === "audio"/);
  assert.match(page, /community-server-audio-toggle/);
  assert.match(page, /aria-label="Abrir configuración de PeakScore Community"/);
  assert.match(page, /\{isFounder && \(/);
  assert.match(page, /openFounderStudio\(/);
  assert.match(page, /setFounderStudioOpen\(true\)/);
  assert.match(styles, /\.root :global\(\.community-server-banner-image\)/);
  assert.match(styles, /\.root :global\(\.community-server-branding-edit\)/);
  assert.doesNotMatch(founderStudio, /ps-community-preview-verified/);
  assert.match(styles, /#69b1ff/);
});

testCase("only the Founder can upload community branding; icons stay static and banners support GIF, MP4 and WAV", () => {
  assert.match(assetsRoute, /verifyCommunityFounder\(user\.id\)/);
  assert.match(assetsRoute, /assetType === "banner" && file\.type === "image\/gif"/);
  assert.match(assetsRoute, /file\.type === "video\/mp4"/);
  assert.match(assetsRoute, /WAV_MIME_TYPES/);
  assert.match(assetsRoute, /isMp4Container/);
  assert.match(assetsRoute, /isWavContainer/);
  assert.match(assetsRoute, /assetType === "icon"/);
  assert.match(assetsRoute, /PNG, JPG o WebP estáticos/);
  assert.match(assetsRoute, /PNG, JPG, WebP, GIF, video MP4 o audio WAV/);
  assert.match(assetsRoute, /MAX_IMAGE_BYTES = 5 \* 1024 \* 1024/);
  assert.match(assetsRoute, /MAX_VIDEO_BYTES = 20 \* 1024 \* 1024/);
  assert.match(assetsRoute, /MAX_AUDIO_BYTES = 10 \* 1024 \* 1024/);
  assert.match(assetsRoute, /space\.id === "00000000-0000-4000-8000-000000000001"/);
  assert.match(assetsRoute, /Branding space lookup failed/);
  const publicFailureCalls = [...assetsRoute.matchAll(/return fail\(([\s\S]*?)\);/g)]
    .map(([, call]) => call)
    .join("\n");
  assert.doesNotMatch(publicFailureCalls, /error\.message|Supabase|bucket|migraci[oó]n/i);
});

testCase("the branding editor exposes image, GIF, MP4 and WAV banner uploads with accurate media previews", () => {
  assert.match(founderStudio, /accept="image\/png,image\/jpeg,image\/webp"/);
  assert.match(founderStudio, /accept="image\/png,image\/jpeg,image\/webp,image\/gif,video\/mp4,audio\/wav,audio\/x-wav"/);
  assert.match(founderStudio, /video src=\{globalBranding\.banner_url\} autoPlay muted loop playsInline/);
  assert.match(founderStudio, /audio src=\{globalBranding\.banner_url\} controls preload="none"/);
  assert.match(founderStudio, /communityBannerMediaKind\(globalBranding\.banner_path\)/);
  assert.match(founderStudio, /uploadGlobalBrandingAsset\("icon", file\)/);
  assert.match(founderStudio, /uploadGlobalBrandingAsset\("banner", file\)/);
  assert.match(founderStudio, /video MP4 \(máx\. 20 MB\) o audio WAV \(máx\. 10 MB\)/);
  assert.match(founderStudio, /Los videos se reproducen en bucle y sin sonido/);
  const previewStart = founderStudio.indexOf('alt="Portada de la comunidad"');
  const previewEnd = founderStudio.indexOf('<button type="submit"', previewStart);
  const preview = founderStudio.slice(previewStart, previewEnd);
  assert.ok(previewStart >= 0 && previewEnd > previewStart);
  assert.doesNotMatch(preview, /PEAKSCORE COMMUNITY/);
  assert.match(preview, /globalBranding\.name/);
});

testCase("only the Founder can administer text and PreICFES channels", () => {
  assert.match(channelsRoute, /verifyCommunityFounder\(user\.id\)/);
  assert.match(channelsRoute, /manage_community_channel/);
  assert.match(channelMigration, /Only the founder can manage PreICFES channels/);
  assert.match(preicfesMigration, /Only the founder can manage community channels/);
  assert.match(channelMigration, /private\.is_community_founder\(\)/);
});

testCase("the database allows GIF on banner_path but keeps icon_path static", () => {
  assert.match(brandingMigration, /community_spaces_icon_path_format/);
  assert.match(brandingMigration, /community_spaces_banner_path_format/);
  assert.ok(brandingMigration.includes("(png|jpg|webp)$"));
  assert.ok(brandingMigration.includes("(png|jpg|webp|gif)$"));
  assert.ok(brandingMigration.includes("'image/gif'"));
  assert.match(brandingMigration, /private\.is_community_founder\(\)/);
  assert.match(brandingMigration, /revoke all on function public\.update_community_space_asset/);
  assert.match(brandingMigration, /grant execute on function public\.update_community_space_asset/);
});

testCase("animated GIF sanitation remains bounded", () => {
  assert.match(sanitizer, /declaredMime === "image\/gif"/);
  assert.match(sanitizer, /frameCount > 60/);
  assert.match(sanitizer, /totalDelayCentiseconds > 3000/);
  assert.match(sanitizer, /width > 1024 \|\| height > 1024/);
});


testCase("database bucket, banner path constraints and Founder RPC accept MP4 video and WAV audio only as banner assets", () => {
  assert.match(mediaMigration, /community_spaces_banner_path_format[\s\S]*?\(png\|jpg\|webp\|gif\|mp4\|wav\)/);
  assert.match(mediaMigration, /video\/mp4/);
  assert.match(mediaMigration, /audio\/wav/);
  assert.match(mediaMigration, /file_size_limit, allowed_mime_types/);
  assert.match(mediaMigration, /private\.is_community_founder\(\)/);
  assert.match(mediaMigration, /p_asset_type = 'icon'[\s\S]*?\(png\|jpg\|webp\)/);
  assert.match(mediaMigration, /p_asset_type = 'banner'[\s\S]*?\(png\|jpg\|webp\|gif\|mp4\|wav\)/);
});
