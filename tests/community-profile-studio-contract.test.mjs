import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [page, studio, globalsCss, profileUiCss, nameStyleBaseCss, nameStyleEditorCss, route, migration, memberNumberMigration, cosmeticsMigration, orbitRemovalMigration, expandedNameCatalogueMigration, discordVideoEffectsMigration, discordVideoEffectsRepeatMigration, decryptedName, decryptedAnimationMigration, fuzzyText, fuzzySettings, threeAnimationCatalogueMigration, fuzzyAnimationMigration, fuzzySettingsMigration, music, peakstyleManifest, nextConfig, shuffleAnimationMigration, shuffleName, shuffleVariantsMigration, mistfallName, haloSignalName, dominoFlowName, inklineName, gradientFlowMigration, layout, displayNameAnimationMigration, platformFontMigration, streetBlockLicense, actionCondensedLicense, cyberRacerLicense, epicRpgLicense, nameColorHelper, nameMotionVisibility, nameEffectsCss, communityThemeCss, memberProfileUiCss] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityProfileStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/globals.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-name-style.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-name-editor.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/profile/[userId]/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121223656_community_profile_studio_appearance.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261121224858_community_profile_member_number.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261125234000_community_profile_cosmetics_and_status.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261122140000_remove_orbit_avatar_decoration.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261123003040_community_display_name_expanded_catalogue.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261123010106_community_display_name_discord_video_effects.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261123010203_community_display_name_discord_video_effects.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),


  readFile(new URL("../components/community/DecryptedDisplayName.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261123010800_community_display_name_decrypted_text_animation.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/FuzzyText.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/fuzzy-text-settings.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261123011200_community_display_name_three_animation_catalogue.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261123011300_community_display_name_fuzzy_text_animation.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261123011400_community_display_name_fuzzy_settings.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/layout/PeakScoreMusicPlayer.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../public/community/peakstyle/manifest.json", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../next.config.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261123011500_community_display_name_shuffle_animation.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/ShuffleDisplayName.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261123011600_community_display_name_shuffle_variants.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/MistfallDisplayName.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/HaloSignalDisplayName.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/DominoFlowDisplayName.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/InklineDisplayName.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261124150000_community_display_name_gradient_flow.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/layout.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261123010300_community_display_name_entrance_animation.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261124150100_community_name_platform_fonts_and_chromaflow.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../public/licenses/fonts/Bungee-OFL.txt", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../public/licenses/fonts/Teko-OFL.txt", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../public/licenses/fonts/Oxanium-OFL.txt", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../public/licenses/fonts/Cinzel-OFL.txt", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/display-name-color.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/name-motion-visibility.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-name-effects.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/peakscore-community-theme.module.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);
const nameStyleCss = nameStyleBaseCss + "\n" + nameStyleEditorCss;
// Los estilos de comunidad salieron de globals.css y se cargan por ruta.
const communityRouteCss = (await Promise.all([
  "../app/comunidad/community-global.css",
  "../app/comunidad/community-profile-global.css",
  "../app/community-editor-global.css",
  "../app/community-profile-status-preview.css",
].map((path) => readFile(new URL(path, import.meta.url), "utf8")))).join("\n").replace(/\r\n?/g, "\n");
const nameEffectsLoader = await readFile(new URL("../components/community/CommunityNameEffectsStyles.tsx", import.meta.url), "utf8");
const editorLiveCss = await readFile(new URL("../app/community-editor-global.css", import.meta.url), "utf8");
// El editor también inyecta estilos en línea desde CommunityProfileStudio.tsx.
const css = [globalsCss, communityRouteCss, nameStyleCss, profileUiCss, studio].join("\n");





test("dark profile editor uses a pure-black canvas while preserving light-mode styling", () => {
  assert.match(studio, /data-surface-mode=\{surfaceMode\}/);
  assert.match(studio, /\.ps-community-editor-overlay\[data-surface-mode="dark"\]\s*\{\s*background:\s*#000\s*!important;/);
  assert.match(studio, /\.ps-community-editor-settings-sidebar\s*>\s*\.ps-community-editor-settings-section\s*\{\s*background:\s*#000\s*!important;/);
  assert.match(studio, /surfaceMode === "light"/);
});


test("profile editor is centered and scrollable on mobile/tablet without squeezing the preview card", () => {
  const responsiveFix = studio.slice(studio.lastIndexOf("Profile studio mobile/tablet correction"));
  assert.match(responsiveFix, /@media \(max-width: 900px\)/);
  assert.match(responsiveFix, /width: 100vw !important/);
  assert.match(responsiveFix, /max-width: 520px !important/);
  assert.match(responsiveFix, /overflow-y: auto !important/);
  assert.match(studio, /color: #f2f4f7 !important/);
});

test("status emoji picker shows the emoji grid directly without a search field", () => {
  assert.doesNotMatch(studio, /statusEmojiSearch|setStatusEmojiSearch|Encuentra el emoji perfecto|Buscar emojis/);
  assert.match(studio, /STATUS_EMOJI_CATEGORIES\.map\(\(category\) =>/);
  assert.match(studio, /STATUS_EMOJI_ITEMS\.filter\(\(item\) => statusEmojiCategory === "Todos" \|\| item\.category === statusEmojiCategory\)\.map\(\(item\) =>/);
  assert.match(studio, /className="ps-community-status-emoji-grid"/);
  assert.match(studio, /onClick=\{\(\) => insertStatusEmoji\(item\.emoji\)\}/);
});

test("Content Security Policy allows only the configured Supabase Realtime WebSocket origin", () => {
  assert.match(nextConfig, /const supabaseRealtimeOrigin = \(\(\) => \{/);
  assert.match(nextConfig, /return `wss:\/\/\$\{url\.host\}`/);
  assert.match(nextConfig, /supabaseOrigin,\s*supabaseRealtimeOrigin,\s*supabaseStorageOrigin/);
});

test("obsolete orbit avatar decoration is removed from the UI, API and persisted profiles", () => {
  assert.doesNotMatch(studio, /id: "orbit"|<Orbit/);
  assert.doesNotMatch(studio, /avatarDecorationId === "orbit"/);
  assert.doesNotMatch(studio, /AVATAR_DECORATIONS.*orbit/);
  assert.doesNotMatch(css, /is-decoration-orbit|ps-community-orbit/);
  assert.doesNotMatch(page, /"none" \| "orbit"/);
  assert.doesNotMatch(route, /"none", "orbit"/);
  assert.match(orbitRemovalMigration, /set avatar_decoration_id = 'none'[\s\S]*where avatar_decoration_id = 'orbit'/);
  assert.match(orbitRemovalMigration, /check \(avatar_decoration_id in \('none', 'bloom', 'electric', 'glitch'\)\)/);
});

test("profile editor imports semantic Lucide icons for inline controls", () => {
  assert.match(studio, /import \{[\s\S]*?Camera[\s\S]*?ImagePlus[\s\S]*?Pencil[\s\S]*?\} from "lucide-react"/);
  assert.doesNotMatch(studio, /Pipette|DisplayNameCustomColorPicker/);
  assert.doesNotMatch(studio, /<Frame size=\{13\}\/>/);
  assert.match(studio, /<ImagePlus size=\{28\}\/>/);
});

test("music player scopes local fallback state to the selected track without setState effects", () => {
  assert.match(music, /const \[fallbackState, setFallbackState\]/);
  assert.match(music, /selectedTrack: TrackId/);
  assert.match(music, /const hasFallbackForSelectedTrack = fallbackState\.selectedTrack === selectedTrack/);
  assert.match(music, /const audioUnavailable = hasFallbackForSelectedTrack && fallbackState\.unavailable/);
  assert.match(music, /src=\{audioUnavailable \? undefined : currentTrack\.src\}/);
  assert.match(music, /fallbackTrack: selectedTrack === "classic" \? "study" : "pixel"/);
  assert.match(music, /setFallbackState\(\{\s*selectedTrack,\s*fallbackTrack,\s*unavailable: true/s);
  assert.doesNotMatch(music, /setFallbackTrack\(null\)|setAudioUnavailable\(false\)/);
  assert.doesNotMatch(music, /console\.error\(/);
  assert.match(music, /preload="none"/);
});

test("the profile editor opens as a centered modal with a settings rail and live profile", () => {
  assert.match(page, /CommunityProfileStudio/);
  assert.match(studio, /createPortal\(/);
  assert.match(studio, /className="ps-community-editor-overlay"/);
  assert.match(studio, /role="dialog"/);
  assert.match(studio, /aria-modal="true"/);
  assert.match(studio, /ps-community-editor-settings-sidebar/);
  assert.match(studio, /ps-community-editor-preview-column/);
  assert.match(studio, /ps-community-editor-preview-card/);
  assert.match(css, /ps-community-editor-v2/);
});

test("responsive modal stacks the live profile above settings on mobile", () => {
  const start = editorLiveCss.lastIndexOf("height: 100dvh;");
  const mobile = editorLiveCss.slice(editorLiveCss.lastIndexOf("@media", start), start + 2400);
  assert.match(mobile, /\.ps-community-editor-workspace \{\s*display: flex;\s*flex-direction: column;/);
  assert.match(mobile, /\.ps-community-editor-settings-sidebar \{/);
  assert.match(mobile, /\.ps-community-editor-preview-column \{/);
  assert.match(mobile, /overflow-y: auto;/);
  assert.match(mobile, /\.ps-community-editor-savebar \{\s*position: sticky;/);
});

test("the founder studio uses a compact left rail, one avatar control and a central live profile", () => {
  assert.match(studio, /ps-community-editor-settings-sidebar/);
  assert.doesNotMatch(studio, /className="ps-community-editor-settings-section ps-community-editor-mobile-cosmetics"/);
  assert.match(studio, /<div className="ps-community-editor-settings-section-title">Avatar<\/div>/);
  assert.doesNotMatch(studio, /Avatar y decoración|Marcos y efectos de perfil/);
  assert.doesNotMatch(studio, /Fondo de la comunidad/);
  assert.match(studio, /Decorar banner de perfil/);
  assert.match(studio, /Apariencia del nombre/);
  assert.match(studio, /ps-community-editor-preview-column/);
  assert.match(studio, /ps-community-editor-preview-card/);
  assert.match(studio, /ps-community-editor-preview-about/);
  assert.doesNotMatch(studio, /ps-community-editor-community-column|aria-label="Tablero del perfil"/);
  assert.match(editorLiveCss, /grid-template-columns: minmax\(280px, 350px\) minmax\(0, 1fr\)/);
  assert.doesNotMatch(studio, /Tu identidad social es independiente/);
});

test("editor exposes image and GIF upload controls plus independent profile theme colors", () => {
  assert.match(studio, /ref=\{cardColorControlRef\} className="ps-community-editor-theme-picker-anchor"/);
  assert.doesNotMatch(studio, /Fondo de la comunidad/);
  assert.doesNotMatch(studio, /aria-label="Personalizar fondo de la comunidad"/);
  assert.doesNotMatch(studio, /onClick=\{onOpenCommunityAppearance\}/);
  assert.match(studio, /ps-community-avatar-picker-modal/);
  assert.match(studio, /Subir imagen/);
  assert.doesNotMatch(studio, /<strong>Elegir GIF<\/strong>|avatarGifInput/);
  assert.match(studio, /bannerImageInput/);
  assert.doesNotMatch(studio, /bannerGifInput/);
  assert.match(studio, /uploadAsset\("banner"/);
  assert.match(css, /\.ps-community-editor-preview-banner/);
});

test("profile status and image controls use clean Discord-like affordances", () => {
  assert.doesNotMatch(studio, /STATUS_EMOJIS|ps-community-note-bubble-emoji|ps-community-status-emoji-group/);
  assert.match(studio, /ps-community-note-bubble-edit/);
  assert.match(studio, /Borrar estado después de/);
  assert.match(studio, /limitStatusText\(statusDraft\.trim\(\), 60\)/);
  assert.match(studio, /ps-community-avatar-picker-options/);
  assert.match(studio, /ps-community-editor-banner-upload-actions/);
  assert.match(css, /height: min\(850px, calc\(100dvh - 32px\)\)/);
  assert.match(css, /min-height: 382px !important/);
  assert.match(css, /\.ps-community-note-bubble:hover/);
  assert.match(css, /:focus-visible[\s\S]*?outline: 2px solid #8ea1ff/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test("the add-status bubble keeps a stable hit target and never flickers on pointer exit", () => {
  assert.match(studio, /className=\{"ps-community-note-bubble status-note-discord" \+ \(status \? " has-status" : " is-empty"\)/);
  const bubbleStart = css.indexOf(".ps-community-note-bubble {\n  position: relative !important;");
  const hoverStart = css.indexOf(".ps-community-note-bubble:hover,\n.ps-community-note-bubble:focus-visible {", bubbleStart);
  assert.ok(bubbleStart >= 0 && hoverStart > bubbleStart);
  const baseRule = css.slice(bubbleStart, css.indexOf("\n}", bubbleStart) + 2);
  const hoverRule = css.slice(hoverStart, css.indexOf("\n}", hoverStart) + 2);
  assert.match(baseRule, /background: #2b2d31 !important/);
  assert.match(baseRule, /transform: none !important/);
  assert.doesNotMatch(baseRule, /transition:[^;]*transform/);
  assert.match(hoverRule, /transform: none !important/);
  assert.match(hoverRule, /background: #35373d !important/);
  assert.doesNotMatch(hoverRule, /translateY|scale\(/);
  assert.match(css, /\.ps-community-note-bubble:active \{ transform: none !important; \}/);
});

test("Keruv's profile biography is a personal Discord-style introduction, not a feature list", () => {
  assert.match(page, /const KERUV_BOT_ABOUT = "Soy de pocas palabras y mirada atenta/);
  assert.match(page, /Me gustan los patrones, los detalles que pasan desapercibidos/);
  assert.doesNotMatch(page, /Soy Kéruv, guardián celestial inspirado en los Ofanim\. Protejo los mensajes de la comunidad/);
});

test("desktop editor is a centered two-column modal with a profile settings rail", () => {
  assert.match(editorLiveCss, /\.ps-community-editor-v2 \{[\s\S]*?width: min\(1160px, calc\(100vw - 32px\)\)/);
  assert.match(editorLiveCss, /height: min\(850px, calc\(100dvh - 32px\)\)/);
  assert.match(editorLiveCss, /grid-template-columns: minmax\(280px, 350px\) minmax\(0, 1fr\)/);
  assert.match(editorLiveCss, /\.ps-community-editor-settings-sidebar \{/);
  assert.match(editorLiveCss, /\.ps-community-editor-preview-column \{/);
});

test("profile fields update in the center while font, plate and theme settings stay in the left rail", () => {
  assert.match(studio, /ps-community-editor-preview-card/);
  assert.match(studio, /ps-community-editor-preview-name-static/);
  assert.doesNotMatch(studio, /aria-label="Nombre público"/);
  assert.match(studio, /ps-community-editor-preview-pronouns/);
  assert.match(studio, /ps-community-note-bubble/);
  assert.match(studio, /ps-community-editor-preview-about/);
  assert.match(studio, /ps-community-editor-settings-sidebar/);
  assert.doesNotMatch(studio, /openAppearancePicker\("plate"\)/);
  assert.match(studio, /openAppearancePicker\("nameStyle"\)/);
  assert.doesNotMatch(studio, /Marcos y efectos de perfil|Acabado del nombre|Animación de perfil/);
  assert.doesNotMatch(studio, /setControlsOpen|data-active-section|data-section="banner"/);
  assert.match(css, /\.ps-community-editor-settings-sidebar/);
});

test("public member profile uses the live Discord-like banner, identity, roles and theme", () => {
  assert.match(page, /ps-community-editor-preview-banner/);
  assert.match(page, /ps-community-profile-default-banner-art/);
  assert.match(page, /ps-community-profile-role-section/);
  assert.match(page, /selectedCommunityProfile\.accountName/);
  assert.match(page, /"@" \+ selectedCommunityProfile\.accountName\.trim\(\)/);
  assert.match(profileUiCss, /\.ps-community-profile-live-banner/);
  assert.match(profileUiCss, /\.ps-community-profile-live-body/);
  assert.match(profileUiCss, /\.ps-community-profile-role-section/);
  assert.match(profileUiCss, /prefers-reduced-motion/);
});

test("saved frames and accent colors render on the member list and full profile dialog", () => {
  assert.match(page, /member\.avatar_frame \?\? "none"/);
  assert.match(page, /selectedCommunityProfile\.avatarFrame \?\? "none"/);
  assert.match(page, /selectedCommunityProfile\.accentColor \?\? "#3987FF"/);
  assert.match(page, /community-member-avatar frame-/);
  assert.match(css, /ps-community-profile-avatar\.frame-solar/);
  assert.match(css, /ps-community-profile-dialog\.is-profile-frame-aurora/);
  assert.match(css, /--community-accent/);
  assert.match(page, /avatar_decoration_id/);
  assert.match(page, /profile_frame_id/);
  assert.match(page, /profile_effect_id/);
  assert.match(page, /ps-community-profile-dialog/);
  assert.match(page, /onlineMemberIds\.includes\(selectedCommunityProfile\.userId\)/);
  assert.match(route, /member_number,banner_path,banner_poster_id,card_color,theme_color_secondary/);
  assert.match(route, /Optional public role badges unavailable/);
});

const displayNameLimitMigration = await readFile(
  new URL("../supabase/migrations/20261202035639_community_display_name_eleven_character_limit.sql", import.meta.url),
  "utf8",
);

test("identity fields persist and community display name is editable", () => {
  for (const key of ["displayName", "pronouns", "statusText", "about", "cardColor", "plateStyle", "avatarFrame"]) {
    assert.ok(studio.includes(key), "Missing editor state: " + key);
  }
  assert.match(studio, /id="ps-community-display-name-inline"/);
  assert.match(studio, /value=\{displayName\}/);
  assert.match(studio, /maxLength=\{11\}/);
  assert.match(studio, /event.target.value.slice\(0, 11\)/);
  assert.match(studio, /Máximo 11 caracteres/);
  assert.match(studio, /displayName: displayName\.trim\(\)/);
  assert.match(route, /const displayName = typeof payload\.displayName === "string"/);
  assert.match(route, /display_name: displayName/);
  assert.match(route, /displayName.length > 11/);
  assert.match(displayNameLimitMigration, /char_length\(btrim\(display_name\)\) between 2 and 11/);
  assert.match(displayNameLimitMigration, /left\(btrim\(display_name\), 11\)/);
  assert.match(displayNameLimitMigration, /left\(btrim\(coalesce/);
  assert.match(displayNameLimitMigration, /create or replace function public\.handle_new_community_member_profile/);
  assert.doesNotMatch(studio, /openAppearancePicker\("plate"\)/);
  assert.match(studio, /openAppearancePicker\("nameStyle"\)/);
  assert.match(studio, /confirmAvatarCrop/);
  assert.match(studio, /ps-community-color-picker-plane/);
  assert.match(studio, /ps-community-color-picker-hue/);
  assert.match(studio, /ps-community-color-picker-hex/);
  assert.match(studio, /ps-community-picker-modal/);
  assert.match(studio, /applyAppearancePicker/);
  assert.match(studio, /ps-community-editor-preview-card/);
  assert.match(studio, /Guardar cambios/);
  assert.match(studio, /onSaved\(/);
  assert.match(studio, /\/api\/community\/profile\//);
});

test("profile editor keeps its original save bar and only animates the loading icon", () => {
  assert.match(studio, /className=\{["]ps-community-editor-savebar/);
  assert.match(studio, /className="is-secondary"/);
  assert.match(studio, /className="is-primary"/);
  assert.match(studio, /¡No te olvides de guardar los cambios!/);
  assert.match(studio, /busy \? "Guardando…" : "Guardar"/);
  assert.match(studio, /LoaderCircle size=\{15\} className="ps-community-editor-save-spinner"/);
  assert.doesNotMatch(studio, /saveFeedback|ps-community-save-status-button|Cambios guardados|Tu perfil está actualizado/);
  assert.match(profileUiCss, /The save control keeps its original size and colors/);
  assert.match(profileUiCss, /\.ps-community-editor-save-spinner/);
  assert.match(profileUiCss, /ps-community-editor-save-rotate/);
});

test("avatar and banner uploads are owner-scoped, sanitized and rate-limited", () => {
  assert.match(studio, /uploadAsset\("avatar"/);
  assert.match(studio, /requestRemoveAsset\("avatar"\)/);
  assert.match(studio, /uploadAsset\("banner"/);
  assert.match(studio, /removeAsset\("banner"\)/);
  assert.match(route, /export async function POST/);
  assert.match(route, /export async function DELETE/);
  assert.match(route, /isSameOriginMutation\(request\)/);
  assert.match(route, /userId !== user\.id/);
  assert.match(route, /sanitizeRasterImage/);
  assert.match(route, /consume_community_attachment_rate_limit/);
  assert.match(route, /upsert: false/);
  assert.match(route, /kind !== "avatar" && kind !== "banner"/);
  assert.match(route, /MAX_AVATAR_BYTES/);
  assert.match(route, /MAX_BANNER_BYTES/);
  assert.match(route, /image\/gif/);
  assert.doesNotMatch(studio, /SUPABASE_SERVICE_ROLE_KEY|service_role/);
});

test("the community identity migration is additive and constrains native presets", () => {
  for (const column of ["banner_path", "card_color", "plate_style", "accent_color", "avatar_frame"]) {
    assert.match(migration, new RegExp("add column if not exists " + column));
  }
  for (const style of ["classic", "grid", "arcade", "signal"]) assert.ok(migration.includes("'" + style + "'"));
  for (const frame of ["none", "solar", "violet", "cyan", "ember"]) assert.ok(migration.includes("'" + frame + "'"));
  assert.match(migration, /community-profile-banners/);
  assert.match(route, /community_member_profiles/);
  for (const column of ["avatar_decoration_id", "profile_frame_id", "profile_effect_id", "status_expires_at"]) {
    assert.match(cosmeticsMigration, new RegExp("add column if not exists " + column));
  }
  assert.match(cosmeticsMigration, /check \(avatar_decoration_id in/);
  assert.match(cosmeticsMigration, /check \(profile_frame_id in/);
  assert.match(cosmeticsMigration, /check \(profile_effect_id in/);
  assert.doesNotMatch(route, /from\("profiles"\)|selected_character|\bcoins\b|\bxp\b|user\.email/);
});

test("the old education/game cosmetics store does not own community identity", () => {
  // The community editor uses only the dedicated nameplate equip slot; it
  // does not open or mutate the broader PeakStyle inventory or wallet.
  assert.match(studio, /if \(nameplateChanged\) \{[\s\S]*?fetch\("\/api\/profile\/cosmetics"/);
  assert.match(studio, /slot: "nameplate"/);
  assert.doesNotMatch(studio, /PeakCoins|selectedCharacter|profileEffectUrl|action: "buy"/);
  assert.doesNotMatch(page, /nameplateUrl|avatarFrameUrl|profileEffectUrl/);
  assert.match(page, /avatar_frame/);
  assert.match(page, /accent_color/);
});

test("community member numbers are stable, unique, positive public identifiers", () => {
  assert.match(page, /memberNumber: member\.member_number \?\? null/);
  assert.match(page, /member_number: member\.member_number/);

  assert.match(memberNumberMigration, /add column if not exists member_number bigint generated by default as identity/i);
  assert.match(memberNumberMigration, /create unique index if not exists community_member_profiles_member_number_uidx/);
  assert.match(memberNumberMigration, /check \(member_number > 0\)/);
  assert.match(route, /member_number,display_name/);
  assert.match(route, /memberNumber: profileResult\.data\.member_number \?\? null/);
  assert.match(route, /memberNumber: data\.member_number/);
  assert.match(studio, /accountTag\(profile\.accountName\)/);
  assert.match(studio, /id="ps-community-display-name-inline"/);
  assert.match(route, /const displayName = typeof payload\.displayName === "string"/);
  assert.match(route, /display_name: displayName/);
});

test("profile update is atomic and owner-scoped", () => {
  const patch = route.slice(route.indexOf("export async function PATCH"), route.indexOf("export async function POST"));
  assert.match(patch, /userId !== user\.id/);
  assert.match(patch, /supabaseAdmin\.from\("community_member_profiles"\)/);
  assert.match(patch, /display_name_animation: displayNameAnimation/);
  assert.match(patch, /avatar_frame: avatarFrame/);
  assert.match(patch, /accent_color: accentColor/);
  assert.doesNotMatch(patch, /appearanceUpdate|appearanceSaved =/);
});

test("avatar editor offers separate image and GIF uploads and no decoration control on founder branch", () => {
  assert.match(studio, /ps-community-avatar-picker-modal/);
  assert.match(studio, /Subir imagen/);
  assert.doesNotMatch(studio, /Elegir GIF|avatarGifInput/);
  assert.doesNotMatch(studio, /avatarGifInput/);
  assert.doesNotMatch(studio, /openAppearancePicker\("avatarDecoration"\)/);
  assert.doesNotMatch(studio, /ps-community-editor-decoration-tile/);
  assert.doesNotMatch(studio, /Marcos y efectos de perfil/);
});

test("founder branch keeps font and plate selectors while name effects stay in the backup branch", () => {
  assert.match(studio, /ps-community-picker-modal/);
  assert.doesNotMatch(studio, /openAppearancePicker\("plate"\)/);
  assert.match(studio, /openAppearancePicker\("nameStyle"\)/);
  assert.doesNotMatch(studio, /openAppearancePicker\("avatarDecoration"\)|openAppearancePicker\("profileFrame"\)|openAppearancePicker\("profileEffect"\)/);
  assert.doesNotMatch(studio, /Acabado del nombre|Animación de perfil|Color del nombre/);
  assert.match(studio, /ps-community-color-picker-plane/);
  assert.match(studio, /ps-community-color-picker-hue/);
  assert.match(studio, /ps-community-color-picker-hex/);
  assert.match(studio, /VISTA PREVIA/);
  assert.doesNotMatch(studio, /Nitro|Ir a la tienda|Tienda/);
  assert.match(css, /ps-community-picker-modal/);
});


test("final modal override keeps a Discord-like dark centered workspace", () => {
  const shell = editorLiveCss.slice(editorLiveCss.indexOf(".ps-community-editor-v2 {"), editorLiveCss.indexOf(".ps-community-editor-main {"));
  assert.match(shell, /background: var\(--ps-editor-bg\)/);
  assert.match(editorLiveCss, /--ps-editor-bg:\s*#0[0-9a-f]{5}/);
  assert.match(shell, /border-radius: \d+px/);
  assert.match(shell, /overflow: hidden/);
  assert.match(editorLiveCss, /@media \(max-width: 760px\)/);
});

test("identity studio uses a left appearance rail and a central live profile canvas", () => {
  assert.match(studio, /ps-community-editor-preview-column/);
  assert.match(studio, /ps-community-editor-preview-card/);
  assert.match(studio, /ps-community-editor-settings-sidebar/);
  assert.doesNotMatch(studio, /ps-community-editor-community-column/);
  assert.match(editorLiveCss, /\.ps-community-editor-settings-sidebar \{/);
  assert.doesNotMatch(studio, /Tu identidad social es independiente de tu progreso académico y de PeakStyle/);
});

test("avatar and banner uploads support sanitized user-owned images and GIFs", () => {
  assert.match(studio, /handleAvatarFileSelection/);
  assert.match(studio, /handleBannerFileSelection/);
  assert.match(studio, /setPendingAvatarFile\(cropped\)/);
  assert.match(studio, /setProfile\(\(current\) => \(\{ \.\.\.current, avatarUrl: previewDataUrl \}\)\)/);
  assert.match(studio, /uploadAsset\("avatar", pendingAvatarFile, true\)/);
  assert.match(studio, /setPendingBannerFile\(file\)/);
  assert.match(studio, /uploadAsset\("banner", pendingBannerFile, true\)/);
  assert.match(studio, /bannerImageInput/);
  assert.doesNotMatch(studio, /bannerGifInput/);
  assert.match(route, /kind !== "avatar" && kind !== "banner"/);
  assert.match(route, /MAX_BANNER_BYTES/);
  assert.match(route, /image\/gif/);
  assert.match(route, /sanitizeRasterImage/);
  assert.match(route, /community-profile-banners/);
});

test("community profile banners show the first-party fallback or the saved user image/GIF", () => {
  assert.match(page, /ps-community-editor-preview-banner/);
  assert.match(page, /ps-community-profile-default-banner-art/);
  assert.match(page, /selectedCommunityProfile\.bannerUrl/);
  assert.match(page, /\{selectedCommunityProfile\.bannerUrl \? \(/);
  assert.match(page, /src=\{selectedCommunityProfile\.bannerUrl\}/);
  assert.match(page, /src=\{DEFAULT_COMMUNITY_BANNER\}/);
  assert.match(page, /selectedCommunityProfile\.bannerType === "video" \?/);
  assert.match(css, /\.ps-community-editor-preview-banner/);
});

test("profile status is an editable Discord-style bubble and upload actions use semantic icons", () => {
  assert.doesNotMatch(studio, /STATUS_EMOJIS|ps-community-status-emoji-group|EMOJI DE ESTADO/);
  assert.match(studio, /ps-community-status-bubble/);
  assert.match(studio, /const nextStatus = limitStatusText\(statusDraft\.trim\(\), 60\)/);
  assert.match(studio, /setStatus\(nextStatus\)/);
  assert.doesNotMatch(studio, /<Orbit|<Activity|id: "orbit"/);
  assert.match(studio, /className="ps-community-avatar-choice-art"[\s\S]*?<ImagePlus size=\{28\}\/>/);
  assert.match(studio, /className="ps-community-avatar-choice-art is-collection-art"><Film size=\{28\}\/>/);
  assert.ok(studio.includes("<strong>Subir imagen</strong>"));
  assert.ok(studio.includes("<strong>Subir imagen</strong>"));
  assert.ok(studio.includes("<strong>Ver colección de banners</strong>"));
  assert.doesNotMatch(studio, /<Frame size=\{13\}\/> Marco/);
});


test("profile editor uses one shared upload state for avatar and banner assets", () => {
  assert.doesNotMatch(studio, /setPreviewMode|Smartphone/);
  assert.match(studio, /useState<"avatar" \| "banner" \| null>/);
  assert.match(studio, /uploadAsset\("banner"|removeAsset\("banner"/);
  assert.match(studio, /ps-community-editor-banner-upload-actions/);
});


test("Escape closes the topmost profile editor surface before the editor itself", () => {
  assert.match(studio, /if \(avatarCropUrl\) \{[\s\S]*?closeAvatarCrop\(\)/);
  assert.match(studio, /if \(statusEditorOpen\) \{[\s\S]*?setStatusEditorOpen\(false\)/);
  assert.match(studio, /if \(appearancePicker\) \{[\s\S]*?setAppearancePicker\(null\)/);
  assert.match(studio, /if \(colorPickerOpen\) \{[\s\S]*?setColorPickerOpen\(false\)/);
  assert.match(studio, /if \(avatarMenuOpen\) \{[\s\S]*?setAvatarMenuOpen\(false\)/);
});


test("community appearance controls stay outside the profile editor", () => {
  assert.doesNotMatch(studio, /Fondo de la comunidad|Personalizar el ambiente|Personalizar fondo de la comunidad/);
  assert.doesNotMatch(studio, /onOpenCommunityAppearance|communityAppearancePopover|ps-community-editor-community-theme-entry/);
  assert.doesNotMatch(page, /onOpenCommunityAppearance=|communityAppearancePopover=/);
  assert.match(page, /renderCommunityAppearancePicker\(isMobileCommunityViewport \? "mobile" : "desktop"\)/);
});


test("founder branch removes profile frame/effect controls while keeping the themed card", () => {
  assert.doesNotMatch(studio, /Marcos y efectos de perfil|openAppearancePicker\("profileEffect"\)|openAppearancePicker\("profileFrame"\)/);
  assert.doesNotMatch(studio, /Fondo de la comunidad/);
  assert.match(studio, /ps-community-editor-banner-decoration-section/);
  assert.match(studio, /ps-community-editor-preview-card/);
});

test("clicking the live avatar opens image/GIF choices and owner-only removal", () => {
  assert.match(studio, /ps-community-editor-preview-avatar-trigger/);
  assert.match(studio, /aria-label="Cambiar avatar"/);
  assert.match(studio, /ps-community-editor-avatar-menu-preview/);
  assert.match(studio, /Cambiar avatar/);
  assert.match(studio, /avatarMenuOpen/);
  assert.match(studio, /Eliminar avatar/);
  assert.match(css, /\.ps-community-editor-preview-avatar-trigger:hover/);
  assert.match(css, /\.ps-community-editor-avatar-menu/);
});

test("profile theme colors the lower card, leaves the banner separate and tints the avatar ring", () => {
  const latest = css.slice(css.lastIndexOf("Theme belongs to the profile card body"));
  assert.match(studio, /--editor-theme-gradient/);
  assert.match(studio, /backgroundColor: "#20242D"/);
  assert.match(latest, /\.ps-community-editor-preview-card > \.ps-community-editor-preview-body \{[\s\S]*?background: var\(--editor-theme-gradient/);
  assert.match(latest, /\.ps-community-editor-preview-card > \.ps-community-editor-banner-anchor > \.ps-community-editor-preview-banner \{[\s\S]*?background-color: var\(--editor-banner-background/);
  assert.match(css, /border-color: var\(--editor-card, #B7D7C3\) !important/);
  assert.match(page, /backgroundColor: "#20242D"/);
});
test("status text uses a comic thought bubble with a dotted tail, not a generic pill", () => {
  const latest = css;
  assert.match(studio, /ps-community-note-bubble/);
  assert.match(latest, /border-radius: 17px 17px 17px 8px/);
  assert.match(latest, /ps-community-editor-preview-avatar-row > \.ps-community-note-bubble::before[\s\S]*?border-radius: 50%/);
  assert.match(latest, /ps-community-editor-preview-avatar-row > \.ps-community-note-bubble::after[\s\S]*?border-radius: 50%/);
});

test("founder branch hides profile frame/effect tiles but preserves their old CSS data compatibility", () => {
  assert.doesNotMatch(studio, /ps-community-editor-cosmetic-live-preview is-frame|ps-community-editor-cosmetic-live-preview is-effect/);
  assert.doesNotMatch(studio, /Marcos y efectos de perfil/);
  assert.match(css, /ps-community-profile-frame-glint/);
  assert.match(css, /ps-community-profile-effect-reveal/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test("profile editor removes the identity footnote and keeps all editable identity fields in the card", () => {
  assert.doesNotMatch(studio, /Tu identidad social es independiente de tu progreso académico y de PeakStyle/);
  assert.match(studio, /ps-community-editor-preview-name-static/);
  assert.doesNotMatch(studio, /aria-label="Nombre público"/);
  assert.match(studio, /ps-community-editor-preview-pronouns/);
  assert.match(studio, /ps-community-editor-preview-about/);
  assert.match(studio, /ps-community-note-bubble/);
});


test("Escape closes the active profile child surface before the editor", () => {
  assert.match(studio, /if \(avatarCropUrl\) \{[\s\S]*?closeAvatarCrop\(\)/);
  assert.match(studio, /if \(statusEditorOpen\) \{[\s\S]*?setStatusEditorOpen\(false\)/);
  assert.match(studio, /if \(appearancePicker\) \{[\s\S]*?setAppearancePicker\(null\)/);
  assert.match(studio, /if \(colorPickerOpen\) \{[\s\S]*?setColorPickerOpen\(false\)/);
});


test("profile editor does not show community background controls", () => {
  assert.doesNotMatch(studio, /Fondo de la comunidad|Personalizar fondo de la comunidad|Personalizar el ambiente/);
  assert.match(studio, /--editor-theme-gradient/);
  assert.match(studio, /themeColorSecondary/);
});


test("the editor keeps the settings rail permanently visible without collapse controls", () => {
  assert.match(studio, /ps-community-editor-settings-sidebar/);
  assert.doesNotMatch(studio, /ChevronLeft|ChevronRight|ps-community-editor-sidebar-toggle|settingsCollapsed/);
});

test("the live profile canvas edits name, pronouns, status and biography in place", () => {
  assert.doesNotMatch(studio, /ps-community-brand-wordmark">PeakScore/);
  assert.match(studio, /ps-community-editor-preview-banner has-user-banner/);
  assert.match(studio, /id="ps-community-display-name-inline"[\s\S]*?value=\{displayName\}/);
  assert.doesNotMatch(studio, /aria-label="Nombre público"/);
  assert.ok(studio.includes("value={pronouns}"));
  assert.ok(studio.includes("maxLength={24}"));
  assert.match(studio, /onClick=\{openStatusEditor\}/);
  assert.match(studio, /<CommunityBiographyEditor[\s\S]*?value=\{about\}/);
});

test("biography keystrokes stay native and do not trigger React renders or forced layout", () => {
  const editorStart = studio.indexOf("const CommunityBiographyEditor = memo(function CommunityBiographyEditor");
  const editorEnd = studio.indexOf("\n});\n\nexport default function CommunityProfileStudio", editorStart);
  const editor = studio.slice(editorStart, editorEnd);
  assert.ok(editorStart >= 0 && editorEnd > editorStart);
  assert.match(editor, /defaultValue=\{value\}/);
  assert.match(studio, /const commitBiography = useCallback\(\(nextValue: string\) =>/);
  assert.match(studio, /const CommunityBiographyEditor = memo\(function CommunityBiographyEditor/);
  assert.match(editor, /onInput=\{\(event\) =>/);
  assert.match(editor, /countRef\.current\.textContent = length \+ "\/256"/);
  assert.match(editor, /onBlur=\{\(event\) => onCommit\(event\.currentTarget\.value\)\}/);
  assert.doesNotMatch(editor, /useState|setDraft|setAbout|scrollHeight|useLayoutEffect|value=\{draft\}/);
  assert.match(studio, /field-sizing:content !important/);
  assert.match(studio, /max-height:220px !important/);
});


test("profile popovers close on outside pointer interaction without dismissing the color slider", () => {
  assert.match(studio, /cardColorControlRef/);
  assert.match(studio, /avatarMenuAnchorRef/);
  assert.match(studio, /document\.addEventListener\("pointerdown", handleOutsidePointerDown, true\)/);
  assert.match(studio, /document\.removeEventListener\("pointerdown", handleOutsidePointerDown, true\)/);
  const outsideHandler = studio.slice(studio.lastIndexOf("statusEditorOpen && !statusModalRef"), studio.indexOf('document.addEventListener("pointerdown", handleOutsidePointerDown'));
  assert.ok(outsideHandler.length > 0);
  assert.doesNotMatch(outsideHandler, /setColorPickerOpen/);
  assert.match(studio, /if \(statusEditorOpen && !statusModalRef\.current\?\.contains\(target\)\) setStatusEditorOpen\(false\)/);
  assert.match(studio, /if \(avatarMenuOpen && !avatarMenuAnchorRef\.current\?\.contains\(target\)\)/);
  for (const overlay of ["ps-community-status-overlay", "ps-community-picker-overlay", "ps-community-avatar-crop-overlay"]) {
    assert.match(studio, new RegExp('className="[^"]*' + overlay + '"'));
  }
});

test("banner color picker keeps its hue spectrum rainbow despite shared input styling", () => {
  const latest = css.slice(css.lastIndexOf("Discord-like member plate, tone picker and dismissible profile popovers."));
  assert.match(latest, /\.ps-community-color-picker-hue/);
  assert.match(latest, /linear-gradient\(90deg,[\s\S]*?#ff0000[\s\S]*?#ffff00[\s\S]*?#00ff00[\s\S]*?#00ffff[\s\S]*?#0000ff[\s\S]*?#ff00ff/);
  assert.match(latest, /::-webkit-slider-thumb/);
  assert.match(latest, /::-moz-range-thumb/);
});

test("member plate selector previews the actual avatar, display name and community role", () => {
  assert.match(studio, /ps-community-picker-items is-plates/);
  assert.match(studio, /ps-community-picker-item is-plate-item/);
  assert.match(studio, /ps-community-picker-member-option is-plate-/);
  assert.match(studio, /ps-community-picker-member-avatar/);
  assert.match(studio, /ps-community-picker-member-copy/);
  assert.match(studio, /ps-community-picker-member-name is-plate-/);
  assert.match(studio, /profile\.roles\[0\]\?\.label \?\? "Miembro"/);
  assert.match(studio, /draftPlate/);
});

test("status editor restores the active expiry, previews the status and supports Enter to save", () => {
  assert.match(studio, /function openStatusEditor\(\)/);
  assert.match(studio, /setStatusDuration\("30m"\)/);
  assert.match(studio, /setStatusDuration\("1h"\)/);
  assert.match(studio, /setStatusDuration\("4h"\)/);
  assert.ok((studio.match(/onClick=\{openStatusEditor\}/g) || []).length >= 1);
  assert.match(studio, /¿Qué ganas de\.\.\./);
  assert.match(studio, /event\.key === "Enter" && !event\.shiftKey/);
  assert.match(studio, /className="[^"]*ps-community-status-overlay" onPointerDown/);
  assert.match(css, /\.ps-community-status-modal > footer button\.is-save/);
});


test("community profile editor has no right dashboard and keeps editable details in the center profile", async () => {
  assert.doesNotMatch(studio, /profileContentTab|setProfileContentTab|ps-community-editor-community-tabs/);
  assert.doesNotMatch(studio, /Juego favorito|Juegos que me gustan|Conecta un juego|Juegos en rotación|Quiero jugar|Conexiones de juego|Explorar actividad|Lista de deseos/);
  assert.doesNotMatch(studio, /ps-community-editor-community-column|aria-label="Tablero del perfil"/);
  assert.match(studio, /ps-community-editor-preview-name-static/);
  assert.doesNotMatch(studio, /aria-label="Nombre público"/);
  assert.match(studio, /ps-community-editor-preview-pronouns/);
  assert.match(studio, /ps-community-editor-preview-about/);
  assert.match(studio, /ps-community-editor-settings-sidebar/);
  assert.match(editorLiveCss, /\.ps-community-editor-settings-sidebar \{/);
});


test("profile studio uses the Discord left rail and central canvas on desktop, with stacked mobile layout", () => {
  assert.match(studio, /<CommunityBiographyEditor[\s\S]*?value=\{about\}/);
  assert.match(studio, /ps-community-editor-settings-sidebar/);
  assert.match(studio, /ps-community-editor-preview-column/);
  assert.doesNotMatch(studio, /ps-community-editor-community-column|aria-label="Tablero del perfil"/);
  assert.match(studio, /ref=\{cardColorControlRef\} className="ps-community-editor-theme-picker-anchor"/);
  assert.match(editorLiveCss, /\.ps-community-editor-settings-sidebar \{/);
  assert.match(editorLiveCss, /grid-template-columns: minmax\(280px, 350px\) minmax\(0, 1fr\)/);
  assert.match(css, /grid-template-areas: "profile" "settings"/);
  assert.match(css, /\.ps-community-editor-preview-avatar-row > \.ps-community-note-bubble/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});


test("profile settings rail remains visible at a stable width", () => {
  assert.match(studio, /ps-community-editor-settings-sidebar/);
  assert.doesNotMatch(studio, /ps-community-editor-sidebar-toggle|settingsCollapsed|is-sidebar-collapsed/);
  assert.match(editorLiveCss, /grid-template-columns: minmax\(280px, 350px\) minmax\(0, 1fr\)/);
});

test("editor save and reset bar is centered below the live profile", () => {
  const bar = editorLiveCss.slice(editorLiveCss.indexOf(".ps-community-editor-savebar {"));
  assert.match(bar, /position: sticky;/);
  assert.match(bar, /width: min\(100%, 480px\);/);
  assert.match(editorLiveCss, /\.ps-community-editor-preview-column \{[\s\S]*?align-items: center;/);
});

test("profile main name is editable inline while pronouns remain inline editable", () => {
  assert.match(studio, /id="ps-community-display-name-inline"/);
  assert.match(studio, /value=\{displayName\}/);
  assert.doesNotMatch(studio, /aria-label="Nombre público"/);
  assert.match(studio, /aria-label="Editar pronombres"/);
  assert.match(studio, /value=\{pronouns\}[\s\S]{0,120}maxLength=\{24\}/);
});

test("PeakStyle manifest points to the existing first-party cosmetic catalogue", () => {
  const manifest = JSON.parse(peakstyleManifest);
  assert.equal(manifest.product, "PeakStyle");
  assert.equal(manifest.assetRoot, "/profile-cosmetics");
  assert.deepEqual(Object.keys(manifest.categories).sort(), ["avatarFrames", "nameplates", "profileBanners", "profileEffects", "profileThemes"]);
  const items = Object.values(manifest.categories).flatMap((category) => category.items);
  assert.equal(items.length, 9);
  assert.ok(items.every((item) => item.status));
  assert.ok(items.some((item) => item.id === "effect-starfall" && item.animated === false));
  assert.equal(manifest.rules.onlyFirstPartyAssets, true);
  assert.equal(manifest.rules.requireStaticFallbackForMotion, true);
  assert.equal(manifest.rules.animateGalleryThumbnails, false);
  assert.equal(manifest.rules.respectReducedMotion, true);
  assert.match(studio, /Opciones disponibles/);
});


test("the editor receives realtime presence and anchors its status indicator over the avatar", () => {
  assert.match(studio, /isOnline: boolean/);
  assert.match(studio, /ps-community-editor-presence-dot/);
  assert.match(page, /isOnline=\{onlineMemberIds\.includes\(selectedCommunityProfile\.userId\)\}/);
  const latest = css.slice(css.lastIndexOf("profile polish: anchored presence"));
  assert.match(latest, /\.ps-community-editor-preview-avatar > \.ps-community-editor-presence-dot/);
  assert.match(css, /\.ps-community-profile-avatar > i,?[\s\S]*?position: absolute/);
  assert.match(latest, /\.ps-community-profile-avatar > i\.is-online/);
});

test("the founder profile editor shows an account @tag and editable identity", () => {
  assert.match(studio, /accountTag\(profile\.accountName\)/);
  assert.match(studio, /ps-community-editor-display-name-input/);
  assert.doesNotMatch(studio, /avatarDecorationId === "orbit"/);
  assert.match(studio, /ps-community-editor-avatar-tile/);
  assert.match(studio, /ps-community-name-font-option/);
});

test("mobile cosmetic selectors retain their live preview and the banner hue control has a rendered rainbow track", () => {
  assert.match(css, /\.ps-community-picker-preview \{[\s\S]*?display: flex !important/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*?grid-template-columns: minmax\(0,1fr\)/);
  assert.match(css, /\.ps-community-color-picker-hue::-webkit-slider-runnable-track/);
  assert.match(css, /\.ps-community-color-picker-hue::-moz-range-track/);
  assert.match(css, /linear-gradient\(90deg,#ff0000 0%,#ffff00/);
});


test("display name typography and colour controls remain available without entrance animations", () => {
  assert.match(studio, /type DisplayNameStyle = "classic" \| "tempo" \| "sakura"/);
  assert.match(studio, /openAppearancePicker\("nameStyle"\)/);
  assert.match(studio, /draftDisplayNameStyle/);
  assert.match(studio, /displayNameStyle/);
  assert.match(studio, /type DisplayNameEffect = "plain" \| "gradient" \| "gradient-flow" \| "neon"/);
  assert.match(studio, /type DisplayNameColor = "default" \| "pink" \| "green"/);
  assert.match(studio, /ps-community-name-font-grid/);
  assert.match(studio, /ps-community-name-color-grid/);
  assert.match(studio, /ps-community-name-prism-editor/);
  assert.match(studio, /Color de letra/);
  assert.doesNotMatch(studio, /DISPLAY_NAME_ANIMATIONS\.map\(\(item\) =>/);
  assert.doesNotMatch(studio, /Animación de entrada/);
  assert.match(studio, /className="ps-community-name-context-label">PERFIL/);
  assert.match(studio, /className="ps-community-name-context-label">MIEMBROS DE LA COMUNIDAD/);
  assert.match(studio, /className="ps-community-name-context-label">CHAT/);
  assert.match(studio, /ps-community-name-preview-profile-view/);
  assert.match(studio, /ps-community-name-preview-members-view/);
  assert.match(studio, /ps-community-name-preview-chat-view/);
  assert.match(route, /display_name_style: displayNameStyle/);
  assert.match(route, /display_name_effect: displayNameEffect/);
  assert.match(route, /display_name_color: displayNameColor/);
  assert.match(route, /display_name_animation: displayNameAnimation/);
  assert.match(route, /display_name_prism_colors: displayNamePrismColors/);
  assert.match(studio, /DISPLAY_NAME_GRADIENT_PRESETS/);
  assert.match(studio, /DISPLAY_NAME_SPECTRUM_PRESETS/);
  assert.match(studio, /aria-label="Paleta de colores de letra"/);
  assert.doesNotMatch(studio, /DisplayNameCustomColorPicker|Pipette|Elegir color personalizado|Color inicial|Color final/);
  assert.match(studio, /draftDisplayNamePrismColors/);
  assert.match(nameStyleCss, /--font-name-discord-display/);
  assert.match(nameStyleCss, /prefers-reduced-motion/);
});

test("profile display name is editable while typography remains independently customizable", () => {
  assert.match(studio, /const \[displayName, setDisplayName\] = useState/);
  assert.match(studio, /id="ps-community-display-name-inline"/);
  assert.match(studio, /maxLength=\{11\}/);
  assert.match(studio, /event.target.value.slice\(0, 11\)/);
  assert.match(studio, /Máximo 11 caracteres/);
  assert.match(studio, /displayName: displayName\.trim\(\)/);
  const patchRoute = route.slice(route.indexOf("export async function PATCH"));
  assert.match(patchRoute, /userId !== user\.id/);
  assert.match(patchRoute, /display_name: displayName/);
  assert.match(patchRoute, /displayName.length > 11/);
  assert.match(studio, /openAppearancePicker\("nameStyle"\)/);
});

test("profile preview keeps its saved two-color theme independent from community appearance", () => {
  assert.doesNotMatch(studio, /ps-community-editor-community-theme-entry|Personalizar el ambiente/);
  assert.match(studio, /"--editor-theme-gradient"/);
  assert.match(studio, /ps-community-editor-theme-stop-list/);
  assert.match(studio, /openThemeColorPicker\("top"\)/);
  assert.match(studio, /toggleThemeColorPicker\("bottom"\)/);
});
test("reset stays silent and editor scrolling remains native without visible scrollbars", () => {
  assert.match(studio, /function discardChanges\(\)/);
  assert.doesNotMatch(studio, /Cambios locales descartados/);
  assert.doesNotMatch(studio, /setNotice\(|Cambios locales descartados/);
  assert.match(studio, /setDisplayName\(savedSnapshot\.displayName/);
  assert.doesNotMatch(studio, /settingsCollapsed|ps-community-editor-sidebar-toggle/);
  assert.match(css, /scrollbar-width: none !important/);
  assert.match(editorLiveCss, /\.ps-community-editor-settings-sidebar::-webkit-scrollbar,\s*\.ps-community-editor-preview-body::-webkit-scrollbar/);
});

test("name-style picker stays open while scrolling and supports laptop trackpads", () => {
  const pickerStart = studio.indexOf('<div className="ps-community-picker-overlay">');
  const pickerEnd = studio.indexOf("</section>", pickerStart);
  assert.ok(pickerStart >= 0 && pickerEnd > pickerStart);
  assert.doesNotMatch(studio.slice(pickerStart, pickerEnd), /onPointerDown/);
  assert.doesNotMatch(studio, /if \(appearancePicker && !appearanceModalRef\.current\?\.contains\(target\)\)/);
  assert.match(studio, /const previousOverscrollBehavior = root\.style\.overscrollBehavior/);
  assert.match(studio, /root\.style\.overflow = "hidden"/);
  assert.match(nameStyleCss, /\.ps-community-picker-overlay\s*\{[^}]*position:fixed !important/s);
  assert.match(nameStyleCss, /overscroll-behavior:none !important/);
  assert.match(nameStyleCss, /\.ps-community-picker-collection,[\s\S]*?overflow-y:auto !important/);
  assert.match(nameStyleCss, /touch-action:pan-y !important/);
  assert.match(nameStyleCss, /scrollbar-width:thin !important/);
  assert.match(nameStyleCss, /\.ps-community-picker-modal\.is-name-style-modal \.ps-community-picker-collection::-webkit-scrollbar/);
  assert.match(nameStyleCss, /::-webkit-scrollbar-button[\s\S]*?display:none !important/);
  assert.match(nameStyleCss, /border-radius:999px !important/);
  assert.match(nameStyleCss, /background-color:#454954 !important/);
  assert.match(nameStyleCss, /grid-template-rows:auto minmax\(0,1fr\) auto !important/);
});

test("display-name style picker uses one live profile surface, synchronized member/chat names and expanded real fonts/effects", () => {
  assert.match(studio, /className="ps-community-name-style-profile-preview"/);
  assert.doesNotMatch(studio.slice(studio.indexOf("ps-community-name-preview-stage"), studio.indexOf('{appearancePicker !== "nameStyle"')), /ps-community-status-preview-bubble-wrap|ps-community-status-bubble/);
  assert.match(studio, /--status-theme-secondary/);
  assert.match(studio, /profile\.bannerUrl/);
  assert.match(studio, /profile\.avatarUrl/);
  assert.doesNotMatch(studio.slice(studio.indexOf('ps-community-name-preview-stage'), studio.indexOf('{appearancePicker !== "nameStyle"')), /ps-community-status-preview-bubble-wrap|ps-community-note-bubble|ps-community-name-profile-about|ps-community-name-profile-joined|memberTag\(profile\.memberNumber\)/);
  assert.match(studio, /is-name-style-" \+ draftDisplayNameStyle \+ " effect-" \+ draftDisplayNameEffect \+ " color-" \+ displayNameColorForEffect\(draftDisplayNameEffect, draftDisplayNameColor\)/);
  assert.match(studio, /"editorial"/);
  assert.match(studio, /label: "Cromo"/);
  assert.match(route, /"editorial"/);
  assert.match(route, /"toon"/);
  assert.match(expandedNameCatalogueMigration, /community_member_profiles_display_name_style_check/);
  assert.match(expandedNameCatalogueMigration, /community_member_profiles_display_name_effect_check/);
  assert.match(nameStyleCss, /--font-name-sakura/);
  assert.match(nameStyleCss, /effect-gummy/);
  assert.match(nameStyleCss, /effect-toon/);
});

test("name finishes remain implemented, persisted and selectable in Name Atelier", () => {
  assert.match(nameStyleCss, /effect-gummy/);
  assert.match(nameStyleCss, /effect-toon/);
  assert.match(nameStyleCss, /effect-prism/);
  assert.match(route, /"gummy"/);
  assert.match(route, /"toon"/);
  assert.match(route, /"prism"/);
  assert.match(studio, /Color de letra/);
  assert.match(studio, /draftDisplayNameColorMode === "single"/);
  assert.match(studio, /draftDisplayNameColorMode === "gradient"/);
  assert.match(studio, /draftDisplayNameColorMode === "spectrum"/);
  assert.match(studio, /draftDisplayNameColorMode === "automatic"/);
});

test("legacy name effects retain their paint layers while founder-intro exposes typography only", () => {
  assert.match(nameStyleCss, /effect-gummy/);
  assert.match(nameStyleCss, /effect-toon/);
  assert.match(nameStyleCss, /effect-prism/);
  assert.match(route, /display_name_gradient_start: displayNameGradientStart/);
  assert.match(route, /display_name_prism_colors: displayNamePrismColors/);
  assert.doesNotMatch(studio, /Acabado del nombre|Animación de perfil|Color del nombre/);
});

test("display-name studio offers the supported finishes and accessible motion", () => {
  for (const label of ["Tinta","Aurora","Neón","Cromo","Rebote","Gloss","Prisma"]) assert.ok(studio.includes('label: "' + label + '"'));
  assert.match(nameStyleCss, /prefers-reduced-motion/);
  assert.match(route, /DISPLAY_NAME_EFFECTS = new Set\(\["plain", "gradient", "gradient-flow", "neon", "toon", "pop", "gummy", "prism", "chromaflow"\]\)/);
  assert.match(discordVideoEffectsMigration, /'plain','gradient','neon','toon','pop','gummy','prism'/);
  assert.match(discordVideoEffectsRepeatMigration, /'plain','gradient','neon','toon','pop','gummy','prism'/);
});

test("name color controls include a persisted pure-black swatch", () => {
  assert.match(studio, /"black" \| "gray"/);
  assert.match(studio, /id: "black", label: "Negro", value: "#000000"/);
  assert.match(route, /"white", "black", "gray"/);
  assert.match(nameColorHelper, /black: "#000000"/);
});

test("poster collection opens directly on the full grid without search or subtitle", () => {
  assert.doesNotMatch(studio, /posterSearch|Buscar en carteles|ps-community-poster-search/);
  assert.doesNotMatch(studio, /Elige un diseño para decorar tu perfil\./);
  assert.match(studio, /posterCollectionItems\.length > 0 &&/);
  assert.match(studio, /posterCollectionItems\.map\(\(poster, index\) =>/);
  assert.doesNotMatch(studio, /posterCollectionItems\.filter\(\(poster\) => poster\.title/);
});

test("poster collection keeps one paused first-frame video thumbnail per animation", () => {
  assert.match(studio, /function PosterCollectionVideoPreview\(\s*\{[\s\S]*?src,/);
  assert.match(studio, /<PosterCollectionVideoPreview\s+src=\{poster\.url\}/);
  assert.match(studio, /new IntersectionObserver\(\(entries\) =>/);
  assert.match(studio, /const shouldLoadVideo = eager \|\| isNearViewport/);
  assert.match(studio, /preload=\{shouldLoadVideo \? "auto" : "none"\}/);
  assert.doesNotMatch(studio, /if \(eager\) \{\s*setIsNearViewport\(true\)/);
  assert.match(studio, /video\.pause\(\)/);
  assert.match(studio, /currentTime = 0\.08/);
  assert.match(studio, /observer\.observe\(video\)/);
  assert.doesNotMatch(studio, /createPosterThumbnailFile|generateLegacyPosterThumbnail|poster-thumbnail-optimize|Optimizar|posterCollectionPreviewObserver/);
});

test("poster collection uploads keep optional server previews with no Optimize endpoint", () => {
  assert.match(studio, /form\.set\("file", file\)/);
  assert.doesNotMatch(studio, /form\.set\("thumbnail", thumbnail\)|poster-thumbnail-optimize|Optimizar/);
  assert.match(studio, /thumbnailUrl\?: string \| null/);
});
test("name color controls offer a broad solid swatch palette and named gradient and spectrum presets", () => {
  assert.match(studio, /const DISPLAY_NAME_COLORS/);
  assert.match(studio, /id: "white", label: "Blanco", value: "#F8FAFC"/);
  assert.match(studio, /id: "coral", label: "Coral", value: "#FB7185"/);
  assert.match(studio, /id: "teal", label: "Turquesa", value: "#14B8A6"/);
  assert.match(studio, /aria-label="Paleta de colores de letra"/);
  assert.match(studio, /aria-label="Degradados de letra"/);
  assert.match(studio, /aria-label="Paletas de letra"/);
  assert.match(studio, /setDraftDisplayNameColor\(item\.id\)/);
  assert.match(studio, /DISPLAY_NAME_GRADIENT_PRESETS/);
  assert.match(studio, /DISPLAY_NAME_SPECTRUM_PRESETS/);
  assert.match(studio, /setDraftDisplayNameGradientStart\(preset\.start\)/);
  assert.match(studio, /setDraftDisplayNameGradientEnd\(preset\.end\)/);
  assert.match(studio, /setDraftDisplayNamePrismColors\(preset\.colors\.slice\(\)\)/);
  assert.doesNotMatch(studio, /DisplayNameCustomColorPicker|Pipette|Elegir color personalizado|Color inicial|Color final/);
});

test("default display-name typeface is self-hosted and applied consistently", () => {
  assert.match(nameStyleCss, /font-family:var\(--font-name-classic\)/);
});

test("legacy display-name animation data remains readable but is not executed on founder-intro", () => {
  assert.match(page, /function CommunityAnimatedName/);
  assert.match(page, /void animation;/);
  assert.match(page, /ps-community-name-static/);
  assert.match(studio, /function DisplayNameMotionPreview/);
  assert.match(studio, /void animation;/);
  assert.doesNotMatch(studio, /DISPLAY_NAME_ANIMATIONS\.map\(\(item\) =>/);
  assert.doesNotMatch(studio, /animation=\{item\.id\}/);
  assert.match(route, /display_name_animation: displayNameAnimation/);
  assert.match(route, /displayNameAnimation: DISPLAY_NAME_ANIMATIONS/);
  assert.match(nameStyleCss, /prefers-reduced-motion:reduce/);
});

test("founder-intro does not mount the retired entrance-animation gallery", () => {
  assert.doesNotMatch(studio, /DISPLAY_NAME_ANIMATIONS\.map\(\(item\) =>/);
  assert.doesNotMatch(studio, /className="ps-community-name-animation-grid"/);
  assert.doesNotMatch(studio, /Animación de entrada/);
  assert.match(studio, /ps-community-name-font-grid/);
  assert.match(studio, /Color de letra/);
});

test("profile and editor names render statically while preserving the selected typeface", () => {
  assert.match(page, /function CommunityAnimatedName/);
  assert.match(page, /void animation;/);
  assert.match(page, /ps-community-name-static/);
  assert.match(studio, /function DisplayNameMotionPreview/);
  assert.match(studio, /void animation;/);
  assert.doesNotMatch(studio, /DISPLAY_NAME_ANIMATIONS\.map\(\(item\) =>/);
  assert.match(studio, /ps-community-name-font-grid/);
});

test("Signal Break is retired from selectable display-name animations and legacy profiles fall back safely", () => {
  assert.doesNotMatch(studio, /signal-break|SignalBreakDisplayName/);
  assert.doesNotMatch(page, /signal-break|SignalBreakDisplayName/);
  assert.doesNotMatch(route, /signal-break/);
  assert.match(route, /displayNameAnimation: appearanceReady && DISPLAY_NAME_ANIMATIONS\.has\(appearance\?\.display_name_animation \?\? ""\) \? appearance\?\.display_name_animation : "decrypt"/);
  assert.match(route, /displayNameAnimation: DISPLAY_NAME_ANIMATIONS\.has\(data\.display_name_animation \?\? ""\) \? data\.display_name_animation : "decrypt"/);
});
test("display-name animation catalogue exposes only supported profile motions", () => {
  const expected = ["decrypt","shuffle-blur","shuffle-flip","shuffle","inkline","halo-signal","domino-flow","mistfall","depth-lift"];
  const catalogue = studio.slice(studio.indexOf("const DISPLAY_NAME_ANIMATIONS:"), studio.indexOf("const DISPLAY_NAME_COLORS:"));
  for (const preset of expected) assert.ok(catalogue.includes('id: "' + preset + '"'));
  assert.doesNotMatch(catalogue, /id: "(?:fuzzy-text|gradient-flow)"/);
  assert.equal((catalogue.match(/id: "(?:decrypt|shuffle-blur|shuffle-flip|shuffle|inkline|halo-signal|domino-flow|mistfall|depth-lift)", label:/g) ?? []).length, 9);
  const animationWhitelist = route.match(/const DISPLAY_NAME_ANIMATIONS = new Set\(\[([^\]]+)\]\)/)?.[1] ?? "";
  for (const removed of ["fuzzy-text","gradient-flow","eclipse","mercury","supernova","prismforge","royalfoil","velvetbloom","stardust","afterglow","inferno"]) {
    assert.ok(!catalogue.includes('id: "' + removed + '"'));
    assert.ok(!animationWhitelist.includes('"' + removed + '"'));
  }
  assert.match(nameStyleCss, /prefers-reduced-motion:reduce/);
  assert.match(route, /"decrypt","shuffle-blur","shuffle-flip","shuffle","inkline","halo-signal","domino-flow","mistfall","depth-lift"/);
  assert.doesNotMatch(studio, /animation=\{item\.id\}/);
  assert.doesNotMatch(studio, /DISPLAY_NAME_ANIMATIONS\.map\(\(item\) =>/);
});

test("final animation migration replaces GlyphStorm with Noise Reveal and normalizes stored values", () => {
  assert.match(threeAnimationCatalogueMigration, /'decrypt', 'signal-break', 'glyph-storm'/);
  assert.match(fuzzyAnimationMigration, /when display_name_animation = 'signal-break'/);
  assert.match(fuzzyAnimationMigration, /when display_name_animation = 'fuzzy-text'/);
  assert.match(fuzzyAnimationMigration, /set default 'decrypt'/);
  assert.match(fuzzyAnimationMigration, /display_name_animation in/);
  const allowedConstraint = fuzzyAnimationMigration.split("check (display_name_animation in (")[1] ?? "";
  assert.ok(allowedConstraint.length > 0);
  assert.match(allowedConstraint, /'decrypt', 'signal-break', 'fuzzy-text'/);
  assert.doesNotMatch(allowedConstraint, /'glyph-storm'|'none'|'typewriter'|'cascade'|'cinematic'|'orbit'|'magnetic'|'spotlight'|'wave'|'bounce'|'fold'/);
  assert.match(shuffleAnimationMigration, /'decrypt', 'signal-break', 'fuzzy-text', 'shuffle'/);
  assert.ok(shuffleVariantsMigration.includes("'shuffle-blur'"));
  assert.ok(shuffleVariantsMigration.includes("'shuffle-flip'"));
  assert.ok(shuffleVariantsMigration.includes("'shuffle'"));
});




test("platform-inspired name fonts use open alternatives consistently across the community UI", () => {
  // Las fuentes se sirven sin red: las variables viven en globals.css, no en next/font/google.
  assert.doesNotMatch(layout, /next\/font\/google/);
  assert.match(globalsCss, /--font-name-classic:/);
  assert.match(globalsCss, /--font-name-rounded:/);
  assert.match(globalsCss, /--font-name-discord-display/);
  assert.match(globalsCss, /--font-name-creator-sans/);
  assert.match(globalsCss, /--font-name-stream-mono/);
  assert.match(globalsCss, /--font-name-stencil:/);
  assert.match(globalsCss, /--font-name-techno:/);
  assert.match(globalsCss, /--font-name-street-block/);
  assert.match(globalsCss, /--font-name-action-condensed/);
  assert.match(globalsCss, /--font-name-cyber-racer/);
  assert.match(globalsCss, /--font-name-epic-rpg/);
  assert.match(nameStyleCss, /is-name-style-discord-display/);
  assert.match(nameStyleCss, /is-name-style-creator-sans/);
  assert.match(nameStyleCss, /is-name-style-stream-mono/);
  assert.match(nameStyleCss, /is-name-style-street-block/);
  assert.match(nameStyleCss, /is-name-style-action-condensed/);
  assert.match(nameStyleCss, /is-name-style-cyber-racer/);
  assert.match(nameStyleCss, /is-name-style-epic-rpg/);
  assert.match(studio, /id: "street-block", label: "Street Block"/);
  assert.match(studio, /id: "action-condensed", label: "Action Condensed"/);
  assert.match(studio, /id: "cyber-racer", label: "Cyber Racer"/);
  assert.match(studio, /id: "epic-rpg", label: "Epic RPG"/);
  for (const id of ["street-block", "action-condensed", "cyber-racer", "epic-rpg"]) assert.ok(page.includes(`"${id}"`));
  assert.match(route, /"discord-display", "creator-sans", "stream-mono", "street-block", "action-condensed", "cyber-racer", "epic-rpg"/);
  assert.match(platformFontMigration, /'discord-display'/);
  assert.match(platformFontMigration, /'street-block'/);
  assert.match(platformFontMigration, /'action-condensed'/);
  assert.match(platformFontMigration, /'cyber-racer'/);
  assert.match(platformFontMigration, /'epic-rpg'/);
  assert.match(platformFontMigration, /'chromaflow'/);
});


test("game-inspired display-name fonts ship their exact OFL copyright and license notices", () => {
  for (const license of [streetBlockLicense, actionCondensedLicense, cyberRacerLicense, epicRpgLicense]) {
    assert.match(license, /SIL OPEN FONT LICENSE Version 1\.1/);
    assert.match(license, /PERMISSION & CONDITIONS/);
    assert.match(license, /may be bundled/);
  }
  assert.match(streetBlockLicense, /Bungee Project Authors/);
  assert.match(actionCondensedLicense, /Teko Project Authors/);
  assert.match(cyberRacerLicense, /Oxanium Project Authors/);
  assert.match(epicRpgLicense, /Cinzel Project Authors/);
});
test("Pricedown is not bundled as a live webfont", () => {
  assert.doesNotMatch(layout, /Pricedown/i);
  assert.doesNotMatch(nameStyleCss, /Pricedown/i);
});

test("display-name animation storage exists before later catalogue migrations", () => {
  assert.match(displayNameAnimationMigration, /add column if not exists display_name_animation text not null default 'none'/);
  assert.match(mistfallName, /effectName/);
});

test("Gradient Flow is a name finish and not a selectable profile animation", () => {
  const catalogue = studio.slice(studio.indexOf("const DISPLAY_NAME_ANIMATIONS:"), studio.indexOf("const DISPLAY_NAME_COLORS:"));
  const effects = studio.slice(studio.indexOf("const DISPLAY_NAME_EFFECTS:"), studio.indexOf("type DisplayNameColorMode:"));
  assert.match(effects, /id: "gradient-flow", label: "Gradient Flow"/);
  assert.doesNotMatch(catalogue, /id: "gradient-flow"/);
  assert.match(studio, /"gradient-flow": "automatic"/);
  assert.match(page, /"gradient-flow"/);
  assert.match(route, /const DISPLAY_NAME_EFFECTS = new Set\([^\n]*"gradient-flow"/);
  assert.doesNotMatch(route, /DISPLAY_NAME_ANIMATIONS = new Set\(\[[^\]]*"gradient-flow"/);
  assert.match(nameEffectsCss, /\.effect-gradient-flow/);
  assert.match(nameEffectsCss, /effect-gradient-flow \.ps-depth-lift__face/);
  assert.match(nameEffectsCss, /effect-gradient-flow \.ps-name-animation-char::after/);
  assert.doesNotMatch(studio, /ps-gradient-flow-name/);
  assert.doesNotMatch(page, /ps-gradient-flow-name/);
  assert.match(gradientFlowMigration, /'gradient-flow'/);
  assert.match(gradientFlowMigration, /set display_name_animation = 'decrypt'/);
  assert.match(gradientFlowMigration, /where display_name_animation in \('signal-break', 'glitch'\)/);
});

test("legacy Shuffle animation modules remain isolated from the founder profile UI", () => {
  assert.ok(shuffleName.includes("new IntersectionObserver"));
  assert.ok(shuffleName.includes("updateVisibility(entries.some"));
  assert.doesNotMatch(shuffleName, /mouseenter|pointermove|onMouseEnter|triggerOnHover/);
  assert.doesNotMatch(studio, /ShuffleDisplayName|animation === "shuffle-/);
  assert.doesNotMatch(page, /ShuffleDisplayName|animation === "shuffle-/);
  assert.ok(route.includes('"shuffle-blur","shuffle-flip","shuffle"'));
});

test("legacy Hacking Decode component remains available but is not mounted on founder-intro", () => {
  assert.match(decryptedName, /speed = 40/);
  assert.match(decryptedName, /durationMs = 2200/);
  assert.match(decryptedName, /elapsed \/ safeDuration/);
  assert.match(decryptedName, /scheduledCount = Math\.floor\(progress \* order\.length\)/);
  assert.match(decryptedName, /sequential = true/);
  assert.match(decryptedName, /revealDirection = "random"/);
  assert.match(decryptedName, /scrambleColor = "#2bb673"/);
  assert.match(decryptedName, /animateOn === "mount"/);
  assert.match(decryptedName, /prefers-reduced-motion/);
  assert.doesNotMatch(studio, /DecryptedDisplayName/);
  assert.doesNotMatch(page, /DecryptedDisplayName/);
  assert.match(decryptedAnimationMigration, /where display_name_animation = 'glitch'/);
  assert.match(decryptedAnimationMigration, /set display_name_animation = 'decrypt'/);
});


test("Noise Reveal is fully removed from selectable and live animation renderers", () => {
  const catalogue = studio.slice(studio.indexOf("const DISPLAY_NAME_ANIMATIONS:"), studio.indexOf("const DISPLAY_NAME_COLORS:"));
  const animationWhitelist = route.match(/const DISPLAY_NAME_ANIMATIONS = new Set\(\[([^\]]+)\]\)/)?.[1] ?? "";
  assert.doesNotMatch(catalogue, /fuzzy-text|Noise Reveal/);
  assert.doesNotMatch(animationWhitelist, /fuzzy-text/);
  assert.doesNotMatch(studio, /import FuzzyText|<FuzzyText\s|animation === "fuzzy-text"|resolveFuzzyTextAppearance/);
  assert.doesNotMatch(page, /import FuzzyText|<FuzzyText\s|animation === "fuzzy-text"|resolveFuzzyTextAppearance/);
  assert.match(studio, /displayNameFuzzySettings/); // Persisted legacy data is retained, but no longer rendered as an animation.
  assert.match(route, /display_name_fuzzy_settings: displayNameFuzzySettings/);
  assert.match(fuzzySettingsMigration, /add column if not exists display_name_fuzzy_settings jsonb/);
});

test("retired Noise Reveal settings remain data-only and never create animation UI", () => {
  assert.doesNotMatch(studio, /Fuzzy Text|Color Split|Base Intensity|Hover Intensity|Fuzz Range|Slice Size|FPS|Transition Duration|Intro Duration|Glitch Interval|Glitch Duration/);
  assert.doesNotMatch(studio, /resolveFuzzyTextAppearance|<FuzzyText\s/);
  assert.doesNotMatch(page, /resolveFuzzyTextAppearance|<FuzzyText\s|fuzzySettings=\{/);
  assert.doesNotMatch(studio, /ps-community-fuzzy-customizer/);
  assert.match(studio, /displayNameFuzzySettings,/);
  assert.match(route, /display_name_fuzzy_settings: displayNameFuzzySettings/);
  assert.match(route, /normalizeFuzzyTextSettings\(payload\.displayNameFuzzySettings\)/);
  assert.match(fuzzySettingsMigration, /add column if not exists display_name_fuzzy_settings jsonb/);
  assert.match(nameStyleCss, /prefers-reduced-motion:reduce/);
});

test("Chromaflow is a distinct display-name effect with a lightweight animated spectrum", () => {
  assert.match(studio, /id: "chromaflow", label: "Chromaflow"/);
  assert.match(studio, /"chromaflow"/);
  assert.match(route, /"chromaflow"/);
  assert.match(nameStyleCss, /\.ps-community-name-effect-sample\.effect-chromaflow/);
  assert.match(nameStyleCss, /@keyframes ps-chromaflow-spectrum/);
  assert.match(nameStyleCss, /background-size:260% 100%/);
  assert.match(nameStyleCss, /prefers-reduced-motion:reduce/);
});


test("founder branch keeps font and colour controls while hiding entrance animations", () => {
  assert.match(studio, /ps-community-name-font-grid/);
  assert.match(studio, /Color de letra/);
  assert.doesNotMatch(studio, /DISPLAY_NAME_ANIMATIONS\.map\(\(item\) =>/);
  assert.doesNotMatch(studio, /Animación de entrada/);
  assert.match(page, /function CommunityAnimatedName/);
  assert.match(page, /void animation;/);
});

test("member rail keeps the selected name font inside a flexible copy column", () => {
  assert.match(communityThemeCss, /\.root :global\(\.community-member-copy\)\s*\{[\s\S]*?flex: 1 1 auto;[\s\S]*?min-width: 0;/);
  assert.match(communityThemeCss, /\.root :global\(\.community-member-copy \.community-member-nameplate\)/);
  assert.match(page, /<CommunityStaticName[\s\S]*?value=\{member\.full_name\}/);
  assert.match(page, /\+ " is-name-style-" \+ \(member\.display_name_style/);
});

test("profile, member and chat names stay static while the selected font and finish stay synchronized", () => {
  assert.match(page, /function CommunityStaticName/);
  assert.match(page, /<CommunityStaticName[\s\S]*?value=\{member\.full_name\}/);
  assert.match(page, /<CommunityAnimatedName key=\{selectedCommunityProfile\.userId\}/);
  assert.equal((page.match(/<CommunityAnimatedName/g) ?? []).length, 1);
  assert.match(page, /<CommunityStaticName[\s\S]*?value=\{message\.author\.full_name\}/);
  assert.match(page, /<CommunityStaticName[\s\S]*?value=\{member\.full_name\}/);
  assert.match(studio, /function DisplayNameMotionPreview/);
  assert.match(studio, /void animation;/);
  assert.match(studio, /ps-community-name-preview-profile-view/);
  assert.match(studio, /ps-community-name-preview-members-view/);
  assert.match(studio, /ps-community-name-preview-chat-view/);
});

test("selected effects are preserved on the animated glyph layer", () => {
  for (const effect of ["gradient", "neon", "toon", "pop", "gummy", "prism", "chromaflow"]) {
    assert.ok(nameStyleCss.includes(".ps-community-name-render.effect-" + effect));
  }
  assert.match(nameStyleCss, /@property --ps-chromaflow-shift/);
  assert.match(nameStyleCss, /\.ps-community-name-render\.effect-chromaflow\s*\{\s*animation:ps-chromaflow-shift/);
  assert.match(nameStyleCss, /\.ps-community-name-animation-sample\.effect-chromaflow/);
});

test("Mistfall and animated list names respect visibility and preview performance budgets", () => {
  assert.match(mistfallName, /new IntersectionObserver/);
  assert.match(mistfallName, /maxParticles = previewMode \? 120 : 520/);
  assert.match(mistfallName, /fps = previewMode \? 60 : 24/);
  assert.match(mistfallName, /window\.setTimeout\(\(\) => \{/);
  assert.match(mistfallName, /finished = false/);
  assert.match(mistfallName, /pctx\.font = `\$\{computed\.fontStyle\} \$\{computed\.fontWeight\} \$\{fontSize\}px \$\{computed\.fontFamily\}`/);
  assert.match(mistfallName, /\[text, previewMode, respectReducedMotion, effectName, chromaflow, styleKey\]/);
  assert.match(mistfallName, /styleKey = \[className, styleTokens\?\.\["--name-solid-color"\]/);
  assert.match(mistfallName, /particleStops = paletteStops\(selectedPalette\.length >= 2 \? selectedPalette/);
  assert.doesNotMatch(page, /fps=\{fuzzySettings\.fps\}/);
});



test("Chromaflow paints one coordinated full spectrum through every name renderer", () => {
  assert.match(studio, /id: "chromaflow", label: "Chromaflow"/);
  assert.match(page, /CommunityStaticName/);
  assert.match(nameEffectsCss, /effect-chromaflow/);
  assert.match(mistfallName, /effect === "chromaflow"/);
  assert.match(inklineName, /chromaflowGradientId/);
  assert.match(decryptedName, /--ps-chroma-position/);
  assert.match(shuffleName, /--ps-chroma-position/);
  assert.match(nameStyleCss, /\.ps-name-shuffle__track > span\s*\{/);
  assert.doesNotMatch(nameStyleCss, /\.ps-name-shuffle__track > span > span/);
  assert.match(dominoFlowName, /ps-domino-flow__glyph/);
  assert.match(nameStyleCss, /\.ps-domino-flow__tile[\s\S]*?animation:ps-domino-flow-topple/);
  assert.match(nameStyleCss, /\.ps-community-picker-modal\.is-name-style-modal \.ps-domino-flow__tile[\s\S]*?animation:ps-domino-flow-topple/);
  assert.doesNotMatch(nameStyleCss, /\.ps-community-name-preview-live \.ps-domino-flow__glyph\s*\{\s*animation:/);
  assert.match(nameStyleCss, /\.ps-name-shuffle:not\(\.ps-community-name-preview-live\) \.ps-name-shuffle__track/);
  assert.match(nameStyleCss, /\.ps-community-name-render\.effect-chromaflow \.ps-domino-flow__glyph/);
  assert.match(shuffleName, /forceVisible\?: boolean/);
  assert.match(shuffleName, /if \(forceVisible\)/);
  assert.match(studio, /function DisplayNameMotionPreview\([\s\S]*?void animation;\s*return <Tag className=\{className\} style=\{style\}>\{value\}<\/Tag>/);
  assert.equal((studio.match(/<DisplayNameMotionPreview /g) ?? []).length, 3);
  assert.match(shuffleName, /--ps-chroma-shift-end/);
  assert.match(haloSignalName, /--ps-chroma-position/);
  assert.match(dominoFlowName, /--ps-chroma-position/);
  assert.match(inklineName, /chromaflowGradientId/);
  assert.match(inklineName, /gummyGradientId/);
  assert.match(inklineName, /observeNameMotionVisibility/);
  assert.match(inklineName, /data-motion-visible=\{forceMotion \? "true" : "false"\}/);
  assert.match(inklineName, /--name-prism-gradient/);
  assert.match(inklineName, /gummy \? "url\(#" \+ gummyGradientId \+ "\)"/);
  assert.match(inklineName, /<linearGradient/);
  assert.match(mistfallName, /CHROMAFLOW_STOPS/);
  assert.match(mistfallName, /createLinearGradient/);
  assert.match(fuzzyText, /createLinearGradient/);
  assert.match(nameStyleCss, /background-size:var\(--ps-chroma-background-size,260%\) 100%/);
  assert.match(nameStyleCss, /--ps-chromaflow-shift: var\(--ps-chroma-shift-end,100%\)/);
  assert.match(studio, /draftDisplayNamePrismColors\.join\(","\)/);
  assert.match(page, /--ps-chroma-shift-end/);
  assert.match(nameStyleCss, /@keyframes ps-chromaflow-canvas-hue/);
  assert.match(nameStyleCss, /@keyframes ps-chromaflow-word-hue/);
  assert.doesNotMatch(studio, /ps-name-animation-char/);
  assert.doesNotMatch(page, /ps-name-animation-char/);
  assert.match(nameEffectsCss, /\.ps-name-animation-char::after/);
  const dominoKeyframes = nameStyleCss.slice(nameStyleCss.lastIndexOf("@keyframes ps-domino-flow-topple"));
  assert.match(dominoKeyframes, /rotateZ\(12deg\)/);
  assert.doesNotMatch(dominoKeyframes, /rotateZ\(82deg\)/);
  assert.match(nameStyleCss, /\.ps-domino-flow__tile\s*\{[\s\S]*?backface-visibility:visible !important/);
  assert.match(nameStyleCss, /\.ps-name-shuffle\[data-shuffle-active="false"\] \.ps-name-shuffle__sizer/);
});

test("profile, member and chat previews use the same static name treatment and selected font", () => {
  assert.ok(studio.includes("ps-community-name-preview-profile-view"));
  assert.ok(studio.includes("<DisplayNameMotionPreview tag=\"strong\" value={displayName || \"Tu nombre\"}"));
  assert.match(studio, /function DisplayNameMotionPreview/);
  assert.match(studio, /void animation;/);
  assert.match(nameStyleCss, /community-member-nameplate\.is-name-style-discord-display/);
  assert.match(nameStyleCss, /community-chat-author\.is-name-style-creator-sans/);
  assert.match(nameStyleCss, /var\(--name-solid-color/);
  assert.ok(nameStyleCss.includes("@media (max-width:780px)"));
  assert.ok(nameStyleCss.includes(".ps-community-picker-preview"));
});



test("chat name-style preview follows the selected swatch and finish instead of forcing purple", () => {
  const chatStart = studio.indexOf('<section className="ps-community-name-preview-chat-view">');
  const chatEnd = studio.indexOf("</section>", chatStart);
  assert.ok(chatStart >= 0 && chatEnd > chatStart);
  const chatPreview = studio.slice(chatStart, chatEnd);
  assert.match(chatPreview, /community-chat-author is-name-style-" \+ draftDisplayNameStyle \+ " effect-" \+ draftDisplayNameEffect \+ " color-" \+ displayNameColorForEffect/);
  assert.match(chatPreview, /--name-solid-color/);
  assert.match(chatPreview, /--name-gradient-start/);
  assert.match(chatPreview, /--name-prism-gradient/);
  const chatColorRules = nameStyleCss.split("}").filter((block) =>
    block.includes(".ps-community-name-chat-meta") && block.includes("strong.community-chat-author")
  ).join("}");
  assert.doesNotMatch(chatColorRules, /color:\s*#(?:a96bd2|b77be0|c08ae7)/i);
  assert.match(chatColorRules, /color:var\(--name-solid-color/);
});

test("profile editor stays silent on successful saves and uses a quiet Discord-like avatar flow", () => {
  assert.doesNotMatch(studio, /setNotice\(/);
  assert.doesNotMatch(studio, /PEAKSCORE \/ AVATAR|PEAKSCORE \/ IDENTIDAD|Tu archivo se valida y optimiza antes de guardarse|PNG, JPG, WebP o GIF · máximo 8 MB/);
  assert.match(studio, /onClick=\{\(\) => avatarInput\.current\?\.click\(\)\}/);
  assert.match(studio, /onClick=\{\(\) => avatarInput\.current\?\.click\(\)\}/);
  assert.match(studio, /function handleAvatarFileSelection\(file: File \| null\)/);
  assert.match(studio, /handleAvatarCropPointerMove/);
  assert.match(studio, /async function confirmAvatarCrop\(\)/);
  assert.match(studio, /ps-community-editor-banner-upload-button>svg/);
});

test("every font card uses the same Aa specimen so typefaces can be compared fairly", () => {
  const catalogueStart = studio.indexOf("const DISPLAY_NAME_STYLES");
  const catalogueEnd = studio.indexOf("\n];", catalogueStart);
  assert.ok(catalogueStart >= 0 && catalogueEnd > catalogueStart);
  const catalogue = studio.slice(catalogueStart, catalogueEnd);
  const samples = [...catalogue.matchAll(/sample: "([^"]+)"/g)].map((match) => match[1]);
  assert.ok(samples.length >= 20);
  assert.ok(samples.every((sample) => sample === "Aa"));
});

test("member/profile names use canonical swatches while channel chat names stay white", () => {
  assert.match(nameColorHelper, /DISPLAY_NAME_SOLID_PALETTE/);
  assert.ok(nameColorHelper.includes('pink: "#F06AA8"'));
  assert.ok(nameColorHelper.includes('green: "#55CFA3"'));
  assert.ok(nameColorHelper.includes('blue: "#63A9F5"'));
  assert.ok(nameColorHelper.includes('purple: "#A88AF2"'));
  assert.ok(nameColorHelper.includes("displayNameSolidColor"));
  assert.ok(!page.includes("displayNameSolidColor(message.author.display_name_color"));
  assert.match(page, /ps-community-name-render ps-community-profile-name ps-community-editor-preview-name-static/);
  assert.match(page, /displayNameSolidColor\(selectedCommunityProfile\.displayNameColor, selectedCommunityProfile\.displayNameGradientStart, readableProfileTextColor\(/);
  assert.match(studio, /ps-community-name-chat-meta>\.community-chat-author\.color-default.effect-plain \{[\s\S]*?--name-solid-color/);
  assert.match(page, /ps-community-profile-dialog/);
  assert.match(memberProfileUiCss, /\.ps-community-profile-live-body > \.ps-community-editor-preview-name-static/);
  assert.ok(page.includes("community-chat-name-render is-name-style-"));
  assert.doesNotMatch(page, /community-chat-author[^\n]*effect-/);
  assert.doesNotMatch(page, /community-chat-author[^\n]*color-/);
  assert.ok(nameEffectsCss.includes(".community-chat-author {"));
  assert.ok(nameEffectsCss.includes("color:#FFFFFF !important;"));
  assert.ok(nameEffectsCss.includes("-webkit-text-fill-color:#FFFFFF !important;"));
  assert.ok(page.includes("displayNameSolidColor(member.display_name_color"));
  assert.ok(page.includes("displayNameSolidColor(selectedCommunityProfile.displayNameColor"));
  assert.ok(nameStyleCss.includes(".ps-community-name-static.effect-neon"));
  assert.ok(nameStyleCss.includes(".ps-community-name-static.effect-gummy"));
});

test("display-name color controls follow the selected effect and expose relevant palettes", () => {
  assert.match(studio, /plain: "single"/);
  assert.match(studio, /gradient: "gradient"/);
  assert.match(studio, /gummy: "spectrum"/);
  assert.match(studio, /prism: "spectrum"/);
  assert.match(studio, /toon: "automatic"/);
  assert.match(studio, /chromaflow: "automatic"/);
  for (const mode of ["single","gradient","spectrum","automatic"]) {
    assert.match(studio, new RegExp('draftDisplayNameColorMode === "' + mode + '"'));
  }
  assert.match(studio, /Color de letra/);
  assert.match(studio, /setDraftDisplayNameGradientStart\(preset\.start\)/);
  assert.match(studio, /setDraftDisplayNameGradientEnd\(preset\.end\)/);
  assert.match(studio, /setDraftDisplayNamePrismColors\(preset\.colors\.slice\(\)\)/);
  assert.match(nameColorHelper, /AUTOMATIC_OR_SPECTRUM_EFFECTS = new Set\(\["toon", "gummy", "prism", "chromaflow", "gradient-flow"\]\)/);
  assert.match(nameColorHelper, /return "default"/);
  assert.match(fuzzySettings, /effect === "prism" \|\| effect === "gummy"/);
  assert.ok(!page.includes("displayNameColorForEffect(message.author.display_name_effect"));
  assert.ok(nameEffectsCss.includes(".community-chat-author {"));
  assert.ok(nameEffectsCss.includes("color:#FFFFFF !important;"));
  assert.ok(nameEffectsCss.includes("-webkit-text-fill-color:#FFFFFF !important;"));
  assert.match(page, /displayNameColorForEffect\(member\.display_name_effect/);
});

test("Chromaflow animates an inner paint layer without replacing each renderer's own motion", () => {
  assert.match(nameStyleCss, /\.ps-community-name-render\.effect-chromaflow \.ps-decrypted-content,[\s\S]*?\.ps-name-shuffle__content/);
  assert.match(nameStyleCss, /\.ps-community-name-render\.effect-chromaflow \.ps-halo-signal__text/);
  assert.match(nameStyleCss, /\.ps-community-name-render\.effect-chromaflow \.ps-domino-flow__word/);
  assert.match(nameStyleCss, /\.ps-community-name-render\.effect-chromaflow:not\(\.ps-name-plain\):not\(\.ps-gradient-flow-name\):not\(\.ps-name-preview-face\)[\s\S]*?animation:none !important/);
  assert.match(nameStyleCss, /\.ps-gradient-flow-name\.effect-chromaflow > \.ps-gradient-flow-face[\s\S]*?ps-gradient-flow-text 5\.2s ease-in-out infinite,ps-chromaflow-word-hue 8s linear infinite/);
});

test("Halo Signal and Domino Flow use one shared viewport observer and pause off-screen cycles", () => {
  assert.match(nameMotionVisibility, /let sharedNameMotionObserver: IntersectionObserver \| null/);
  assert.match(nameMotionVisibility, /new IntersectionObserver/);
  assert.match(nameMotionVisibility, /target\.dataset\.motionVisible = entry\.isIntersecting/);
  assert.match(haloSignalName, /observeNameMotionVisibility/);
  assert.match(inklineName, /observeNameMotionVisibility/);
  assert.match(dominoFlowName, /observeNameMotionVisibility/);
  assert.match(nameStyleCss, /data-motion-visible="false"/);
  assert.match(nameStyleCss, /animation-play-state:paused !important/);
  assert.match(nameStyleCss, /prefers-reduced-motion:reduce[\s\S]*?\.ps-halo-signal__glyph \{ animation:none !important/);
  assert.match(nameStyleCss, /\.ps-community-name-render:not\(\.ps-community-name-preview-live\)\.ps-inkline-name animateTransform \{\s*display:none !important/);
});


test("desktop name-style scrollbars stay invisible until the pointer reaches the edge", () => {
  assert.match(studio, /handlePickerScrollbarPointerMove/);
  assert.match(studio, /nearScrollbarEdge/);
  assert.match(studio, /bounds\.right - event\.clientX <= 18/);
  assert.match(studio, /onPointerMove=\{handlePickerScrollbarPointerMove\}/);
  assert.match(studio, /onPointerLeave=\{\(event\) => \{ event\.currentTarget\.dataset\.scrollbarVisible = "false"; \}\}/);
  assert.match(studio, /aria-label="Opciones de estilo y color"/);
  assert.match(studio, /aria-label="Vistas previas del nombre"/);
  assert.match(nameStyleCss, /scrollbar-color:transparent transparent !important/);
  assert.match(nameStyleCss, /data-scrollbar-visible="true"/);
  assert.match(nameStyleCss, /:has\(:focus-visible\)/);
  assert.match(nameStyleCss, /::-webkit-scrollbar-thumb[\s\S]*?background:transparent !important/);
  assert.match(nameStyleCss, /overflow-y:auto/);
  assert.match(nameStyleCss, /overscroll-behavior-y:contain/);
});

test("display-name colors remain a separate fixed-swatch palette", () => {
  assert.doesNotMatch(studio, /Fondo de la comunidad|Personalizar el ambiente|onOpenCommunityAppearance/);
  assert.match(studio, /aria-label="Paleta de colores de letra"/);
  assert.match(studio, /DISPLAY_NAME_COLORS\.filter\(\(item\) => !\["default", "custom-gradient"\]\.includes\(item\.id\)\)/);
  assert.match(studio, /draftDisplayNameColor === item\.id/);
});

test("community background picker is not mounted inside the profile editor", () => {
  assert.doesNotMatch(studio, /onOpenCommunityAppearance|communityAppearancePopover|Personalizar fondo de la comunidad/);
  assert.match(page, /renderCommunityAppearancePicker\(isMobileCommunityViewport \? "mobile" : "desktop"\)/);
  assert.doesNotMatch(studio, /onClick=\{\(\) => setColorPickerOpen\(false\)\}>Listo/);
});

test("profile preview solid text uses the selected color and member preview has no badge frame", () => {
  assert.ok(studio.includes('?? profileThemeInk'));
  assert.ok(nameStyleCss.includes(".ps-community-name-preview-members-view .ps-community-name-member-copy > .community-member-nameplate"));
  assert.ok(nameStyleCss.includes("-webkit-text-fill-color:var(--name-solid-color,var(--status-theme-text,#202126)) !important"));
  assert.ok(nameStyleCss.includes(".ps-community-name-style-profile-copy > strong.effect-plain"));
  assert.ok(nameStyleCss.includes(".ps-community-name-style-profile-copy > strong.effect-neon"));
});

test("founder-intro keeps profile colors separate from community background appearance", () => {
  assert.doesNotMatch(studio, /ps-community-editor-community-theme-entry|onOpenCommunityAppearance/);
  assert.match(studio, /"--editor-theme-gradient"/);
  assert.match(studio, /ps-community-editor-theme-stop-list/);
  assert.match(studio, /openThemeColorPicker\("top"\)/);
  assert.match(studio, /toggleThemeColorPicker\("bottom"\)/);
});

test("gray is the darkest neutral swatch and near-black options are not selectable", () => {
  assert.match(studio, /id: "gray", label: "Gris", value: "#94A3B8"/);
  assert.match(studio, /id: "brown", label: "Marrón", value: "#C58B50"/);
  assert.match(studio, /id: "black", label: "Negro", value: "#000000"/);
  assert.match(route, /"black"/);
});

test("name color presets are directly selectable and no freeform picker remains", () => {
  assert.match(studio, /ps-community-name-color-grid/);
  assert.match(studio, /role="group" aria-label="Paleta de colores de letra"/);
  assert.ok(studio.includes('DISPLAY_NAME_COLORS.filter((item) => !["default", "custom-gradient"].includes(item.id))'));
  assert.match(studio, /aria-pressed=\{draftDisplayNameColor === item\.id\}/);
  assert.match(studio, /setDraftDisplayNameColor\(item\.id\)/);
  assert.match(studio, /Paletas de letra/);
  assert.doesNotMatch(studio, /DisplayNameCustomColorPicker|Pipette|Elegir color personalizado|Color inicial|Color final/);
});

test("name atelier groups all 29 fonts into four curated families without removing any styles", () => {
  assert.ok(studio.includes('type DisplayNameFontCategory = "core" | "editorial" | "gaming" | "artistic"'));
  assert.ok(studio.includes('fonts: ["classic", "modern", "geometric", "rounded", "creator-sans", "discord-display", "stream-mono"]'));
  assert.ok(studio.includes("DISPLAY_NAME_STYLES.filter"));
  assert.ok(studio.includes("draftDisplayNameFontCategory"));
  assert.ok(studio.includes('label: "Archivo Display"'));
  const fontStart = studio.indexOf("const DISPLAY_NAME_STYLES");
  const fontEnd = studio.indexOf("\n];", fontStart);
  const catalogue = studio.slice(fontStart, fontEnd);
  const ids = [...catalogue.matchAll(/\{ id: "([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, 29);
  const groupStart = studio.indexOf("const DISPLAY_NAME_FONT_CATEGORIES");
  const groupEnd = studio.indexOf("\n];", groupStart);
  const groups = studio.slice(groupStart, groupEnd);
  const groupedIds = [...groups.matchAll(/fonts: \[([^\]]+)\]/g)]
    .flatMap((match) => [...match[1].matchAll(/"([a-z0-9-]+)"/g)].map((font) => font[1]));
  assert.equal(groupedIds.length, 29);
  assert.equal(new Set(groupedIds).size, 29);
  assert.deepEqual([...ids].sort(), [...groupedIds].sort());
});

test("Name Atelier keeps a unified live preview while founder-intro hides finish and animation selectors", () => {
  assert.doesNotMatch(studio, /Acabado del nombre|Animación de perfil|SOLO EN PERFIL/);
  assert.ok(studio.includes("ps-community-name-preview-profile-view"));
  assert.ok(studio.includes("MIEMBROS DE LA COMUNIDAD"));
  assert.ok(studio.includes("ps-community-name-preview-chat-view"));
  assert.ok(nameStyleCss.includes(".ps-community-name-preview-stage {"));
  assert.ok(nameStyleCss.includes(".ps-community-name-style-profile-preview"));
  assert.ok(nameStyleCss.includes("ps-community-name-preview-members-view"));
  assert.ok(nameStyleCss.includes("ps-community-name-preview-chat-view"));
  assert.ok(nameStyleCss.includes(".ps-community-name-static.effect-gradient,"));
  assert.ok(nameStyleCss.includes(".ps-community-name-static.effect-neon,"));
});

test("community-only profile and name-style stylesheets are loaded by the community route, not root layout", () => {
  assert.match(page, /import "\.\.\/community-name-style\.css"/);
  assert.match(studio, /import "@\/app\/community-profile-status-preview\.css"/);
  assert.doesNotMatch(layout, /community-name-style\.css/);
  assert.doesNotMatch(layout, /community-profile-status-preview\.css/);
  assert.match(globalsCss, /--font-name-stream-mono/);
  assert.match(globalsCss, /--font-name-epic-rpg/);
});


test("Name Atelier keeps synchronized profile/member/chat previews and font controls without entrance motion", () => {
  assert.match(studio, /ps-community-name-font-option/);
  assert.match(studio, /ps-community-name-preview-profile-view/);
  assert.match(studio, /ps-community-name-preview-members-view/);
  assert.match(studio, /ps-community-name-preview-chat-view/);
  assert.match(studio, /DISPLAY_NAME_EFFECT_COLOR_MODE/);
  assert.doesNotMatch(studio, /DISPLAY_NAME_ANIMATIONS\.map\(\(item\) =>/);
  assert.match(studio, /draftDisplayNameStyle/);
  assert.match(studio, /displayNameFuzzySettings/);
  assert.match(studio, /Color de letra/);
  assert.doesNotMatch(studio, /Animación de entrada/);
  assert.match(studio, /function DisplayNameMotionPreview/);
  const finalPreviewCss = nameStyleCss.slice(nameStyleCss.lastIndexOf("Name-style preview: the right column is an open"));
  assert.ok(finalPreviewCss.includes(".ps-community-name-preview-stage {"));
  assert.ok(finalPreviewCss.includes("border:0 !important;"));
  assert.ok(finalPreviewCss.includes("background:transparent !important;"));
  assert.ok(finalPreviewCss.includes(".ps-community-name-community-shell"));
  assert.ok(finalPreviewCss.includes(".ps-community-name-chat-message"));
});

test("name finish CSS remains compatible with animated glyph renderers without exposing finish controls", () => {
  assert.match(nameEffectsLoader, /import "[^"]*community-name-effects\.css"/);
  assert.match(nameEffectsCss, /effect-gradient \.ps-name-animation-char::after/);
  assert.match(nameEffectsCss, /effect-toon \.ps-domino-flow__glyph/);
  assert.match(nameEffectsCss, /effect-gummy \.ps-halo-signal__glyph::after/);
  assert.match(nameEffectsCss, /effect-prism \.ps-name-shuffle__track > span::after/);
  assert.match(nameEffectsCss, /effect-chromaflow \.ps-decrypted-cell\.is-revealed::after/);
  assert.match(nameEffectsCss, /\.ps-inkline-name \.ps-inkline-fill/);
  assert.doesNotMatch(studio, /Acabado del nombre|Animación de perfil/);
});


test("mobile profile settings no longer render a duplicate identity panel below the preview", () => {
  assert.doesNotMatch(studio, /ps-community-editor-mobile-identity|ps-community-editor-mobile-field|ps-community-editor-mobile-action/);
  assert.doesNotMatch(studio, /aria-label="Información del perfil"/);
  assert.doesNotMatch(studio, /<strong>Estado personalizado<\/strong>/);
  assert.match(studio, /id="ps-community-display-name-inline"/);
  assert.match(studio, /ps-community-editor-preview-pronouns/);
  assert.match(studio, /ps-community-editor-preview-about/);
  assert.match(studio, /ps-community-note-bubble/);
  assert.match(studio, /onClick=\{openStatusEditor\}/);
});

test("mobile profile settings keep the preview and controls inline without outer section cards", () => {
  const mobileLayout = studio.slice(studio.lastIndexOf("/* Mobile profile studio: one continuous"));
  assert.match(mobileLayout, /\.ps-community-editor-preview-column \{[\s\S]*?order: 1 !important/);
  assert.match(mobileLayout, /\.ps-community-editor-settings-sidebar \{[\s\S]*?order: 2 !important;[\s\S]*?max-height: none !important;[\s\S]*?overflow: visible !important/);
  assert.match(studio, /\.ps-community-editor-settings-sidebar > \.ps-community-editor-settings-section \{[\s\S]*?border: 0 !important;[\s\S]*?background: transparent !important/);
  assert.doesNotMatch(studio, /className="ps-community-editor-settings-section ps-community-editor-mobile-cosmetics"/);
});

test("mobile editor scrolls vertically from the full preview and settings surfaces", () => {
  assert.match(studio, /\.ps-community-editor-workspace-discord \{[\s\S]*?overflow-y: auto !important;[\s\S]*?touch-action: pan-y pinch-zoom !important/);
  assert.match(studio, /\.ps-community-editor-preview-card,[\s\S]*?touch-action: pan-y pinch-zoom !important/);
  assert.match(studio, /\.ps-community-editor-settings-sidebar,[\s\S]*?touch-action: pan-y pinch-zoom !important/);
});

test("mobile editor hides empty pronouns without an add-pronouns prompt and keeps the avatar tile framed", () => {
  assert.doesNotMatch(studio, /Añadir pronombres|pronounsEditing|ps-community-editor-preview-pronouns-add/);
  assert.match(studio, /Boolean\(pronouns\.trim\(\)\) && \([\s\S]*?ps-community-editor-preview-pronouns/);
  assert.match(studio, /\.ps-community-editor-avatar-tile \{[\s\S]*?border: 1px solid #393c45 !important;[\s\S]*?border-radius: 10px !important;[\s\S]*?background: #111216 !important/);
});


test("banner gallery exposes a thin black scrollbar on the real nested grid", () => {
  assert.match(studio, /className="ps-community-poster-collection-content"[\s\S]*?ps-community-poster-collection-grid/);
  assert.ok(studio.includes(".ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid"));
  assert.ok(studio.includes("scrollbar-width:thin!important"));
  assert.ok(studio.includes("scrollbar-color:#292e35 #080a0d!important"));
  assert.ok(studio.includes("::-webkit-scrollbar {\n  width:6px!important;\n  height:0!important;\n  background:#080a0d!important;"));
  assert.ok(studio.includes("background:#080a0d!important"));
  assert.ok(studio.includes("linear-gradient(180deg,#303741 0%,#252b33 50%,#1b2027 100%)"));
  assert.ok(studio.includes("overflow-y:auto!important"));
});

test("banner collection loading is capped and eager-decodes only its first row", () => {
  assert.match(studio, /setPosterCollectionItems\(posters\)[\s\S]*?setPosterCollectionLoaded\(true\)/);
  assert.match(studio, /finally \{[\s\S]*?setPosterCollectionLoading\(false\)/);
  assert.match(studio, /requestTimeout = window\.setTimeout\(\(\) => controller\.abort\(\), 2400\)/);
  assert.match(studio, /setPosterCollectionLoading\(true\)/);
  assert.match(studio, /eager=\{index < 4\}/);
  assert.match(studio, /root: scrollRoot, rootMargin: "180px 0px"/);
});

test("live display names stay in the entry CSS while picker previews load with the editor", () => {
  assert.match(nameStyleBaseCss, /\.ps-community-name-render/);
  assert.match(nameStyleEditorCss, /\.ps-community-picker-modal/);
  assert.match(nameStyleEditorCss, /\.ps-community-name-font-option/);
  assert.match(studio, /import ["']@\/app\/community-name-editor\.css["']/);
});



test("community background themes use a visible live preview and curated named swatches", () => {
  assert.match(page, /Fondo de la comunidad/);
  assert.match(page, /Vista previa en vivo/);
  assert.match(page, /Temas predeterminados/);
  assert.match(page, /label: "Ónix"/);
  assert.match(page, /label: "Bosque"/);
  assert.match(page, /label: "Cobre"/);
  assert.match(page, /label: "Granate"/);
  assert.doesNotMatch(page, /Diseña tu ambiente|Elegir tono exacto|Tono complementario/);
  assert.match(page, /setAppearanceSecondaryColor\(option\.accent\)/);
});

test("profile editor removes the community identity eyebrow, helper copy and new typography callout", () => {
  assert.match(studio, /<h1 id="ps-community-editor-title">Editar perfil<\/h1>/);
  assert.doesNotMatch(studio, /PEAKSCORE \/ COMMUNITY IDENTITY|Personaliza cómo te ve la comunidad\.|ps-community-editor-new-label|Tipografías seleccionadas y acabados visuales en tiempo real\./);
});

test("profile editor preview is centered in the available workspace", () => {
  const column = editorLiveCss.slice(editorLiveCss.indexOf(".ps-community-editor-preview-column {"));
  assert.match(column, /align-items: center;\s*justify-content: center;/);
  assert.match(editorLiveCss, /@media \(max-width: 700px\)[\s\S]*?\.ps-community-editor-preview-column \{/);
});

test("community profile loading uses the rotating astronaut inside a portrait profile card", async () => {
  const loader = await readFile(new URL("../components/community/CommunityProfileLoader.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  assert.doesNotMatch(loader, /if \(!isMeetingLoader\)|ps-community-profile-loading-mark|ps-community-profile-loading-track/);
  assert.match(loader, /ps-community-profile-loader-card/);
  assert.match(loader, /ps-community-astro-astronaut/);
  assert.match(loader, /psCommunityAstroAstronaut/);
  assert.match(loader, /width:min\(438px,calc\(100vw - 28px\)\)/);
  assert.match(loader, /height:min\(760px,88vh\)/);
  assert.match(page, /<CommunityProfileLoader label="Preparando perfil y banner"\/>/);
});


test("profile theme exposes two independent color swatches and one Discord-style picker below them", async () => {
  assert.doesNotMatch(studio, /PROFILE_THEME_PRESETS|ps-community-editor-theme-presets|ps-community-editor-theme-preset/);
  assert.match(studio, /ps-community-editor-theme-stop-list/);
  assert.match(studio, /openThemeColorPicker\("top"\)/);
  assert.match(studio, /toggleThemeColorPicker\("bottom"\)/);
  assert.match(studio, /backgroundColor: cardColor/);
  assert.match(studio, /backgroundColor: themeColorSecondary/);
  assert.match(studio, /ps-community-color-picker-plane/);
  assert.match(studio, /aria-label="Tono"/);
  assert.match(studio, /aria-label="Código hexadecimal"/);
  // El cuentagotas se retiró en 3d897e0c3.
  assert.doesNotMatch(studio, /sampleThemeColor|EyeDropper/);
  assert.match(studio, /"--editor-theme-gradient"/);
  assert.ok(studio.includes("themeColorSecondary: payload.profile.themeColorSecondary"));

  const editorCss = await readFile(new URL("../app/community-editor-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  assert.match(editorCss, /ps-community-editor-theme-stop-list/);
  assert.match(editorCss, /ps-community-editor-sidebar-color-picker/);
  assert.match(editorCss, /ps-community-color-picker-value-swatch/);
  assert.ok(editorCss.includes("linear-gradient(90deg,#ff0000 0%,#ffff00"));
});


test("profile color picker expands the left settings rail and pushes later sections down", async () => {
  assert.match(studio, /Tema del perfil/);
  assert.match(studio, /ps-community-editor-theme-stop-list/);
  assert.match(studio, /ps-community-editor-sidebar-color-picker/);
  assert.doesNotMatch(studio, /ps-community-color-picker-header|>Colores</);
  assert.match(studio, /Firma visual/);

  const editorCss = await readFile(new URL("../app/community-editor-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const themeStylesStart = editorCss.lastIndexOf("/* Two independent profile color stops with one Discord-style picker below them. */");
  const pickerStart = editorCss.indexOf(".ps-community-editor-sidebar-color-picker {", themeStylesStart);
  assert.ok(themeStylesStart >= 0 && pickerStart > themeStylesStart);
  const pickerRule = editorCss.slice(pickerStart, pickerStart + 900);
  assert.match(pickerRule, /position: static !important/);
  assert.match(pickerRule, /width: 100% !important/);
  assert.ok(pickerRule.includes("margin-top: 10px !important;"));
  assert.match(editorCss, /height: 210px/);
  assert.match(editorCss, /overflow-y: auto/);
  assert.match(pickerRule, /border: 0 !important/);
  assert.match(pickerRule, /padding: 0 !important/);
  assert.match(pickerRule, /background: transparent !important/);
  assert.match(editorCss, /min-height: 66px/);
  assert.match(editorCss, /width: 42px/);
});


test("profile theme updates only the selected stop and has no removed recent-colors setter", () => {
  assert.doesNotMatch(studio, /setRecentCardColors|recentCardColors/);
  assert.ok(studio.includes('if (activeThemeStop === "top")'));
  assert.ok(studio.includes("updateCardColor(normalized)"));
  assert.ok(studio.includes("setThemeColorSecondary(normalized)"));
  assert.ok(studio.includes('"--status-theme": cardColor'));
  assert.ok(studio.includes('"--status-theme-secondary": themeColorSecondary'));
});

test("profile editor rail is wider and signature name never wraps", async () => {
  assert.match(studio, /grid-template-columns:310px minmax\(0,1fr\)!important/);
  assert.match(studio, /grid-template-columns:280px minmax\(0,1fr\)!important/);

  const editorCss = await readFile(new URL("../app/community-editor-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  assert.ok(editorCss.includes("grid-template-columns: 310px minmax(0, 1fr) !important"));
  assert.ok(editorCss.includes(".ps-community-editor-nameplate-copy"));
  assert.ok(editorCss.includes("white-space: nowrap !important"));
  assert.ok(editorCss.includes("border-color: var(--editor-card"));
});

test("name appearance picker uses a black modal, top-right close button and separated bottom actions", () => {
  assert.ok(studio.includes('className={"ps-community-picker-footer" + (appearancePicker === "nameStyle"'));
  assert.ok(studio.includes("is-name-style-footer"));
  assert.ok(nameStyleEditorCss.includes(".ps-community-picker-modal.is-name-style-modal"));
  assert.ok(nameStyleEditorCss.includes("right: 20px !important"));
  assert.ok(nameStyleEditorCss.includes("top: 50% !important"));
  assert.ok(nameStyleEditorCss.includes("justify-content: space-between !important"));
  assert.ok(nameStyleEditorCss.includes("background: #050607 !important"));
  assert.ok(nameStyleEditorCss.includes("background: #070809 !important"));
  assert.ok(nameStyleEditorCss.includes("var(--status-theme, #08090b)"));
});


test("name typeface changes preserve the exact entered uppercase and lowercase characters", async () => {
  assert.ok(studio.includes('value={displayName || "Tu nombre"}'));
  assert.ok(nameStyleBaseCss.includes("text-transform: none !important"));
  assert.ok(nameStyleBaseCss.includes("font-variant-caps: normal !important"));
  const caseFixStart = nameStyleEditorCss.lastIndexOf("/* Display names keep the exact casing entered in the profile.");
  assert.ok(caseFixStart >= 0);
  const caseFix = nameStyleEditorCss.slice(caseFixStart);
  assert.ok(caseFix.includes("text-transform: none !important"));
  assert.ok(caseFix.includes("font-variant-caps: normal !important"));

  const profileThemeCss = await readFile(new URL("../app/comunidad/community-profile-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const gtaRule = profileThemeCss.match(/\.ps-community-editor-preview-name-static\.is-name-style-gta\s*\{([^}]*)\}/);
  assert.ok(gtaRule);
  assert.match(gtaRule[1], /text-transform:\s*none !important/);
  assert.doesNotMatch(gtaRule[1], /text-transform:\s*uppercase/);
});

test("name-style profile preview uses only the upper theme color and has no red top edge", () => {
  const themeFixStart = nameStyleEditorCss.lastIndexOf("/* The name preview uses only the upper profile-theme stop");
  assert.ok(themeFixStart >= 0);
  const themeFix = nameStyleEditorCss.slice(themeFixStart);
  assert.ok(themeFix.includes("var(--status-theme, #08090b) 44%"));
  assert.ok(themeFix.includes("var(--status-theme, #08090b) 100%"));
  assert.ok(!themeFix.includes("status-theme-secondary"));
  assert.ok(themeFix.includes("border-top: 0 !important"));
  assert.ok(themeFix.includes("::before"));
  assert.ok(themeFix.includes("::after"));
});


test("each typography applies one complete mixed-case font to the entire name", () => {
  const catalogStart = studio.indexOf("const DISPLAY_NAME_STYLES:");
  const catalogEnd = studio.indexOf(String.fromCharCode(10) + "];", catalogStart);
  assert.ok(catalogStart >= 0 && catalogEnd > catalogStart);
  const fontCatalog = studio.slice(catalogStart, catalogEnd);
  const samples = fontCatalog.split('sample: "').slice(1).map((entry) => entry.slice(0, entry.indexOf('"')));
  assert.equal(samples.length, 29);
  assert.ok(samples.every((sample) => sample === "Aa"));

  assert.ok(studio.includes('> {value}</Tag>') || studio.includes('>{value}</Tag>'));
  assert.doesNotMatch(studio, /DISPLAY_NAME_UNICASE_STYLES|ps-community-name-lowercase-glyph/);
  assert.ok(studio.includes('<span className="ps-community-name-font-specimen" aria-label="Aa">{item.sample}</span>'));

  const wholeNameFonts = nameStyleBaseCss.slice(nameStyleBaseCss.lastIndexOf("/* Mixed-case-capable display faces."));
  const specimenFonts = nameStyleEditorCss.slice(nameStyleEditorCss.lastIndexOf("/* Every specimen is a single Aa string"));
  for (const style of ["display", "retro", "street-block"]) {
    assert.ok(wholeNameFonts.includes(`.is-name-style-${style}`));
    assert.ok(specimenFonts.includes(`.is-name-style-${style}`));
  }
  assert.ok(wholeNameFonts.includes("var(--font-name-action-condensed)"));
  assert.ok(wholeNameFonts.includes("var(--font-name-rounded)"));
  assert.ok(wholeNameFonts.includes("var(--font-name-stencil)"));
  assert.ok(specimenFonts.includes("var(--font-name-action-condensed)"));
  assert.ok(specimenFonts.includes("var(--font-name-rounded)"));
  assert.ok(specimenFonts.includes("var(--font-name-stencil)"));
  assert.ok(specimenFonts.includes("font-family:"));
  assert.ok(wholeNameFonts.includes("text-transform: none !important"));
});

test("profile theme color picker has no screen eyedropper control", () => {
  assert.doesNotMatch(studio, /Pipette|sampleThemeColor|Tomar color de la pantalla/);
});

test("name in the profile preview is lowered by exactly eight pixels", () => {
  const namePositionFix = nameStyleEditorCss.slice(nameStyleEditorCss.lastIndexOf("/* Move the profile-name sample down exactly 8px"));
  assert.ok(namePositionFix.includes("top: 177px !important"));
  assert.ok(namePositionFix.includes("top: 192px !important"));
});


test("profile, member and chat names use one matching mixed-case family per selected style", async () => {
  const unified = nameStyleBaseCss.slice(nameStyleBaseCss.lastIndexOf("/* Final unified name-style mapping."));
  const modalFonts = nameStyleEditorCss.slice(nameStyleEditorCss.lastIndexOf("/* Typography tiles and the full name must share one font"));
  for (const style of ["display", "retro", "street-block"]) {
    assert.ok(unified.includes(`.ps-community-name-style-profile-copy > strong.is-name-style-${style}`));
    assert.ok(unified.includes(`.ps-community-name-member-copy > .community-member-nameplate.is-name-style-${style}`));
    assert.ok(unified.includes(`.ps-community-name-chat-meta > .community-chat-author.is-name-style-${style}`));
    assert.ok(modalFonts.includes(`.ps-community-name-font-option.is-name-style-${style}`));
  }
  assert.ok(unified.includes("var(--font-name-action-condensed)"));
  assert.ok(unified.includes("var(--font-name-rounded)"));
  assert.ok(unified.includes("var(--font-name-stencil)"));
  assert.ok(modalFonts.includes("var(--font-name-action-condensed)"));
  assert.ok(modalFonts.includes("var(--font-name-rounded)"));
  assert.ok(modalFonts.includes("var(--font-name-stencil)"));
});

test("selected typeface cannot change name size, line height or preview position", () => {
  const unified = nameStyleBaseCss.slice(nameStyleBaseCss.lastIndexOf("/* Final unified name-style mapping."));
  const profileRule = unified.slice(unified.indexOf(".ps-community-picker-modal.is-name-style-modal .ps-community-name-style-profile-copy > strong.ps-community-name-render"));
  assert.ok(profileRule.includes("font-size: 28px !important"));
  assert.ok(profileRule.includes("line-height: 1.2 !important"));
  assert.ok(profileRule.includes("letter-spacing: 0 !important"));

  const memberAndChatRule = unified.slice(unified.indexOf(".ps-community-picker-modal.is-name-style-modal .ps-community-name-member-copy > .community-member-nameplate,"));
  assert.ok(memberAndChatRule.includes("font-size: 15px !important"));
  assert.ok(memberAndChatRule.includes("line-height: 1.25 !important"));

  const editorFinal = nameStyleEditorCss.slice(nameStyleEditorCss.lastIndexOf("/* Typography tiles and the full name must share one font"));
  assert.ok(editorFinal.includes("font-size: 28px !important"));
  assert.ok(editorFinal.includes("top: 177px !important"));
  assert.ok(editorFinal.includes("top: 192px !important"));
  assert.ok(editorFinal.includes("font-size: 24px !important"));
});


test("tablet profile editor stacks the preview above settings without squeezing the card", () => {
  const tablet = studio.slice(studio.lastIndexOf("Tablet profile studio: use one centered column"));
  assert.match(tablet, /@media \(min-width: 761px\) and \(max-width: 1024px\)/);
  assert.match(tablet, /\.ps-community-editor-workspace-discord/);
  assert.match(tablet, /flex-direction: column !important/);
  assert.match(tablet, /max-width: 560px !important/);
  assert.match(tablet, /transform: none !important/);
});

test("mobile profile editor title receives a 7px offset without moving the close control", () => {
  const titleStart = studio.lastIndexOf("The mobile title shifts independently");
  assert.ok(titleStart >= 0);
  const mobileTitle = studio.slice(titleStart, studio.indexOf("/*", titleStart + 10));
  assert.match(mobileTitle, /@media \(max-width: 760px\)/);
  assert.match(mobileTitle, /\.ps-community-editor-header h1/);
  assert.match(mobileTitle, /translateX\(7px\)/);
  assert.doesNotMatch(mobileTitle, /\.ps-community-editor-close/);
});

test("landscape tablet profile editor keeps the settings rail aligned with the preview top", () => {
  const landscapeStart = studio.indexOf("@media (min-width: 921px) and (max-width: 1180px) and (orientation: landscape)");
  assert.ok(landscapeStart >= 0);
  const landscape = studio.slice(landscapeStart, landscapeStart + 2200);
  assert.ok(landscape.includes("grid-template-columns: minmax(290px, 0.86fr) minmax(0, 1.14fr) !important"));
  assert.ok(landscape.includes(".ps-community-editor-settings-sidebar"));
  assert.ok(landscape.includes("align-self: stretch !important"));
  assert.ok(landscape.includes("margin: 0 !important"));
});

test("landscape tablet preview expands to its full profile content", () => {
  const responsiveStart = studio.lastIndexOf("Landscape tablet: let the complete profile card determine its own height.");
  assert.ok(responsiveStart >= 0);
  const responsive = studio.slice(responsiveStart);
  assert.ok(responsive.includes("@media (min-width: 761px) and (max-width: 1180px) and (orientation: landscape)"));
  assert.match(responsive, /overflow-y: auto !important/);
  assert.match(responsive, /height: auto !important/);
  assert.match(responsive, /min-height: 0 !important/);
  assert.match(responsive, /overflow: visible !important/);
  assert.match(responsive, /transform: none !important/);
});
