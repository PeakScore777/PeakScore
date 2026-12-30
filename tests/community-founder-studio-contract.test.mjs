import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [studio, roleApi, channelApi, founderHelper, migration, communityPage, communityThemeStyles, profileLoader, , profileUiStyles] = await Promise.all([
  readFile(new URL("../components/community/CommunityFounderStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/roles/catalog/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/channels/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/community/verify-founder.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261124230100_community_role_and_channel_control.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/peakscore-community-theme.module.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityProfileLoader.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

testCase("founder studio contains working member, role and channel sections", () => {
  assert.match(studio, /tabButton\("members"/);
  assert.match(studio, /tabButton\("roles"/);
  assert.match(studio, /tabButton\("channels"/);
  assert.match(studio, /changeMemberRole/);
  assert.match(studio, /saveRole/);
  assert.match(studio, /saveChannel/);
  assert.match(studio, /archiveChannel/);
});

testCase("role editor only exposes capabilities enforced by database policies", () => {
  for (const permission of ["view_channels","send_messages","attach_files","add_reactions"]) {
    assert.ok(studio.includes(permission), "Missing visible permission: " + permission);
    assert.ok(migration.includes(permission), "Missing database enforcement: " + permission);
  }
  assert.match(studio, /normalizePermissions/);
  assert.match(studio, /source\.view_channels === true/);
  assert.match(migration, /private\.has_community_permission/);
});

testCase("role catalogue mutations are founder-only RPC calls with validation", () => {
  assert.match(roleApi, /isSameOriginMutation/);
  assert.match(roleApi, /verifyCommunityFounder/);
  assert.match(roleApi, /manage_community_role_catalog/);
  assert.match(roleApi, /ALLOWED_PERMISSIONS/);
  assert.match(migration, /Only the founder can manage community roles/);
  assert.match(migration, /System role keys are protected/);
  assert.match(migration, /Remove this role from all members before deleting it/);
});

testCase("channel create, update and archive are server-validated and founder-only", () => {
  assert.match(channelApi, /isSameOriginMutation/);
  assert.match(channelApi, /verifyCommunityFounder/);
  assert.match(channelApi, /manage_community_channel/);
  assert.match(channelApi, /CATEGORIES/);
  assert.match(migration, /Only the founder can manage community channels/);
  assert.match(migration, /channel_archived/);
  assert.match(migration, /is_archived = true/);
  assert.doesNotMatch(migration, /delete from public\.community_messages/i);
});

testCase("public member badges respect configured hierarchy without exposing write access", () => {
  assert.match(migration, /create or replace view public\.community_public_role_badges[\s\S]*?role_catalog\.position/);
  assert.match(migration, /with \(security_invoker = true\)/);
  assert.match(migration, /revoke all on public\.community_public_role_badges from public, anon/);
  assert.match(communityPage, /position\?: number/);
  assert.match(communityPage, /a\.position \?\? COMMUNITY_ROLE_PRESENTATION\[a\.role_key\]\?\.position/);
});

testCase("founder verification is anchored to the unique platform admin, never client metadata", () => {
  assert.match(founderHelper, /\.eq\("role", "admin"\)/);
  assert.match(founderHelper, /platformAdmins\?\.length !== 1/);
  assert.match(founderHelper, /bootstrap_community_founder/);
  assert.doesNotMatch(founderHelper, /user_metadata|app_metadata|COMMUNITY_FOUNDER_USER_ID/);
});


const [moderationApi, moderationSnapshotMigration] = await Promise.all([
  readFile(new URL("../app/api/community/moderation/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261204110500_community_founder_settings_snapshot.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

testCase("founder settings use the Discord-style server, member and security navigation", () => {
  assert.match(studio, /Perfil del servidor/);
  assert.match(studio, />GENTE</);
  assert.match(studio, />MODERACIÓN</);
  assert.match(studio, /tabButton\("moderation", "Moderación y auditoría"/);
  assert.match(studio, /overflow-x-auto/);
  assert.match(communityPage, /founderStudioOpen && isFounder/);
});

testCase("the founder moderation center supports timeouts, kicks, permanent bans and restores", () => {
  assert.match(studio, /async function applyModeration/);
  assert.match(studio, /action: moderationAction/);
  assert.match(studio, /duration_minutes: moderationDuration/);
  assert.match(studio, /action: "restore"/);
  assert.match(studio, /async function restoreModeration/);
  assert.match(studio, /Moderación y auditoría/);
  assert.match(studio, /Baneo permanente/);
  assert.match(studio, /Motivo obligatorio/);
  assert.match(moderationApi, /action === "ban"/);
  assert.match(moderationApi, /restore_community_member/);
  assert.match(moderationApi, /verifyCommunityFounder\(user\.id\)/);
});

testCase("the moderation and audit snapshot is private, bounded and founder-only in PostgreSQL", () => {
  assert.match(moderationApi, /get_community_founder_moderation_snapshot/);
  assert.match(moderationSnapshotMigration, /private\.is_platform_admin\(\)/);
  assert.match(moderationSnapshotMigration, /greatest\(1, least\(coalesce\(p_limit, 80\), 200\)\)/);
  assert.match(moderationSnapshotMigration, /private\.community_member_restrictions/);
  assert.match(moderationSnapshotMigration, /private\.community_security_audit/);
  assert.match(moderationSnapshotMigration, /revoke all on function public\.get_community_founder_moderation_snapshot/);
  assert.match(moderationSnapshotMigration, /grant execute on function public\.get_community_founder_moderation_snapshot\(integer\)\s+to authenticated/);
  assert.doesNotMatch(moderationSnapshotMigration, /grant select on table private\.community_security_audit/);
});


testCase("moderation member search is server-side, founder-only, bounded and cancellation-friendly", () => {
  assert.match(moderationApi, /searchParams\.get\("search"\)/);
  assert.match(moderationApi, /verifyCommunityFounder\(user\.id\)/);
  assert.match(moderationApi, /\.limit\(20\)/);
  assert.match(moderationApi, /account_name/);
  assert.match(moderationApi, /member_number/);
  assert.match(studio, /AbortController/);
  assert.match(studio, /setTimeout\(\(\) => \{/);
  assert.match(studio, /community\/moderation\?search=/);
  assert.match(studio, /Escribe al menos 2 caracteres para buscar en toda la comunidad/);
});


testCase("Founder settings use the full-screen Discord settings shell, native left navigation and floating ESC close", () => {
  assert.match(studio, /className="ps-discord-settings-overlay"/);
  assert.match(studio, /className="ps-discord-settings-shell"/);
  assert.match(studio, /className="ps-discord-settings-nav"/);
  assert.match(studio, /className="ps-discord-settings-main"/);
  assert.match(studio, /className="ps-discord-settings-close"/);
  assert.match(studio, /<X size=\{22\}\/\><span>ESC<\/span>/);
  assert.doesNotMatch(studio, /Ajustes · Founder/);
  assert.doesNotMatch(studio, /PROTECCIÓN ACTIVA/);
  assert.match(communityThemeStyles, /ps-discord-settings-overlay[\s\S]*?width: 100vw !important/);
  assert.match(communityThemeStyles, /ps-discord-settings-shell[\s\S]*?height: 100dvh !important/);
  assert.match(communityThemeStyles, /ps-discord-settings-nav-item\.is-active[\s\S]*?background: #242529 !important/);
  assert.match(communityThemeStyles, /ps-discord-settings-tab-content input:not\(\[type="file"\]\):not\(\[type="color"\]\)/);
});

testCase("server profile follows Discord's name, icon, cover and right-side preview arrangement", () => {
  assert.match(studio, /ps-discord-server-form-grid/);
  assert.match(studio, /ps-discord-server-form-main/);
  assert.match(studio, /ps-discord-server-preview-card/);
  assert.match(studio, /ps-discord-server-preview-icon/);
  assert.match(studio, /ps-discord-server-preview-banner/);
  assert.match(studio, /ps-discord-server-asset-label">Icono<\/p>/);
  assert.match(studio, /ps-discord-server-asset-label">Portada del servidor<\/p>/);
  assert.match(studio, /Nombre visible/);
});


testCase("Founder settings close with Escape like Discord's settings window", () => {
  assert.match(studio, /const closeOnEscape = \(event: KeyboardEvent\) =>/);
  assert.match(studio, /event\.key !== "Escape"/);
  assert.match(studio, /window\.addEventListener\("keydown", closeOnEscape\)/);
  assert.match(studio, /onClose\(\)/);
});


testCase("full-screen founder settings close the main content, layout, dialog and overlay in order", () => {
  const closeMain = studio.lastIndexOf("</main>");
  const closeLayout = studio.indexOf("</div>", closeMain);
  const closeDialog = studio.indexOf("</section>", closeLayout);
  const closeOverlay = studio.indexOf("</div>", closeDialog);
  assert.ok(closeMain >= 0);
  assert.ok(closeLayout > closeMain);
  assert.ok(closeDialog > closeLayout);
  assert.ok(closeOverlay > closeDialog);
});


testCase("role order is automatic and no manual position or separate-list controls are exposed", () => {
  const roleAppearanceStart = studio.indexOf("Color de insignia");
  const rolePermissionsStart = studio.indexOf("Permisos de participación", roleAppearanceStart);
  assert.ok(roleAppearanceStart >= 0 && rolePermissionsStart > roleAppearanceStart);
  const roleAppearanceControls = studio.slice(roleAppearanceStart, rolePermissionsStart);
  assert.doesNotMatch(roleAppearanceControls, /Posición|Separar lista|roleForm\.position|roleForm\.hoist/);
  assert.match(studio, /const SYSTEM_ROLE_POSITIONS: Record<string, number>/);
  assert.match(studio, /fundador: 0[\s\S]*administrador: 10[\s\S]*moderador: 20[\s\S]*profesor: 30[\s\S]*docente: 40[\s\S]*colaborador_preicfes: 60[\s\S]*estudiante: 100/);
  assert.match(studio, /hoist: false/);
  assert.match(studio, /SYSTEM_ROLE_POSITIONS\[roleForm\.role_key\]/);
});

testCase("profile loading and connection failure use PeakScore black surfaces and blue retry controls", () => {
  assert.match(profileLoader, /ps-community-profile-loader-card/);
  assert.match(profileLoader, /ps-community-astro-loader-label/);
  assert.match(profileLoader, /variant === "meeting"/);
  assert.match(profileLoader, /ps-community-profile-loader-meeting/);
  assert.match(communityPage, /No se pudo preparar el perfil/);
  assert.match(communityPage, /role="alertdialog" aria-modal="true" aria-labelledby="ps-community-profile-load-error-title"/);
  assert.match(communityPage, /requestOpenCommunityProfile\(communityProfilePendingId\)[\s\S]{0,420}Reintentar/);
  assert.match(profileLoader, /background:#111419!important/);
  assert.match(profileUiStyles, /ps-community-profile-retry-button[\s\S]*?background: #4568e8 !important;[\s\S]*?color: #fff !important;/);
});

testCase("personal community ambience is opened from the own-profile dock and remembers per-user space settings", () => {
  assert.match(communityPage, /community-member-own-dock/);
  assert.match(communityPage, /community-appearance-toggle/);
  assert.match(communityPage, /createPortal\(\([\s\S]*?community-appearance-overlay[\s\S]*?document\.body\)/);
  assert.match(communityPage, /community-appearance-dialog/);
  assert.match(communityPage, /aria-modal="true"/);
  assert.match(communityPage, /community-appearance-sidebar/);
  assert.match(communityPage, /community-appearance-page-header/);
  assert.match(communityPage, /community-appearance-toggle-mobile/);
  assert.match(communityPage, /appearanceSurfaceMode/);
  assert.match(communityPage, /data-community-surface=\{appearanceSurfaceMode\}/);
  assert.match(communityPage, /secondaryColor: appearanceSecondaryColor/);
  assert.match(communityPage, /community-appearance-settings-section/);
  assert.match(communityPage, /Temas predeterminados/);
  assert.match(communityPage, /appearanceStorageKey/);
  assert.match(communityPage, /window\.localStorage\.setItem\(appearanceStorageKey/);
  assert.match(communityPage, /El cambio se aplica al instante en canales, mensajes y paneles/);
  assert.match(communityPage, /"--community-theme-canvas": visibleCanvasBackground/);
  assert.match(communityPage, /renderCommunityAppearancePicker\(isMobileCommunityViewport \? "mobile" : "desktop"\)/);
  assert.match(communityPage, /renderCommunityAppearancePicker\(isMobileCommunityViewport \? "mobile" : "desktop"\)/);
  assert.doesNotMatch(communityPage, /!communityProfileStudioOpen && renderCommunityAppearancePicker\("desktop"\)/);
  assert.doesNotMatch(communityPage, /!communityProfileStudioOpen && renderCommunityAppearancePicker\("mobile"\)/);
  for (const palette of ["onyx", "bosque", "ambar", "brasa", "aurora", "orquidea", "cobalto", "jade", "granate", "glaciar", "lumen", "coral", "safiro"]) {
    assert.ok(communityPage.includes('id: "' + palette + '"'), "Missing palette: " + palette);
  }
  assert.match(communityThemeStyles, /community-appearance-overlay[\s\S]*?z-index: 1000000 !important/);
  assert.match(communityThemeStyles, /community-appearance-dialog[\s\S]*?grid-template-columns: 248px minmax\(0, 1fr\)/);
  assert.match(communityThemeStyles, /@media \(max-width: 760px\)[\s\S]*?community-appearance-dialog[\s\S]*?width: 100vw !important/);
});
