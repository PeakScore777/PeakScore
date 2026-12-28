import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [
  layout,
  navbar,
  globalStyles,
  communityPage,
  communityStyles,
  communityChatStyles,
  communityNameStyles,
  communityEditorStyles,
  communityNameEditorStyles,
  communityStatusPreviewStyles,
  communityProfileStyles,
  profileUiStyles,
  profileStudio,
  profileUiComponent,
] = await Promise.all([
  readFile(new URL("../app/layout.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/layout/GlobalNavbar.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/globals.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-chat-live.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-name-style.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-editor-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-name-editor.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-profile-status-preview.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-profile-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityProfileStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityProfileUiStyles.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

test("root layout has no remote auth or profile lookup in the first-render path", () => {
  assert.doesNotMatch(layout, /createClient|auth\.getUser|auth\.getSession|from\(["']profiles["']\)/);
  assert.match(layout, /<GlobalNavbar\s*\/>/);
  // El lanzador flotante global de OmegaX se retiró del layout raíz (3a072feec).
  assert.doesNotMatch(layout, /<GlobalOrbyClassroomLauncher\s*\/>/);
});

test("navbar defers the profile summary until after the first render", () => {
  assert.match(navbar, /supabase\.auth\.getSession\(\)/);
  assert.match(navbar, /\.from\(["']profiles["']\)/);
  assert.match(navbar, /\.select\(["']id,full_name,email,avatar_url,streak,coins["']\)/);
  // Los compañeros (Nova, Nox, Zyra, Orby) se retiraron: el perfil ya no consulta selected_character.
  assert.doesNotMatch(navbar, /selected_character/);
  assert.match(navbar, /\.eq\(["']id["'], user\.id\)/);
  assert.match(navbar, /\.maybeSingle\(\)/);
  assert.doesNotMatch(navbar, /Promise\.all\(\[/);
  assert.match(navbar, /aria-label="Preparando perfil"/);
  assert.match(navbar, /isAuthenticated=\{isAuthenticated\}/);
  assert.match(navbar, /event === "SIGNED_OUT"/);
  assert.match(navbar, /event === "SIGNED_IN" \|\| event === "USER_UPDATED"/);
  assert.doesNotMatch(navbar, /fetch\(["']\/api\/navbar-profile["']/);
  assert.doesNotMatch(navbar, /RootLayout already resolves the authenticated user and profile on the server/);
});


test("OmegaX auth visibility is client-side and the heavy tutor loads only after opening", async () => {
  const launcher = await readFile(new URL("../components/layout/GlobalOrbyClassroomLauncher.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  assert.match(launcher, /dynamic\(\(\) => import\(["']@\/components\/aprender\/LessonAITutor["']\)/);
  assert.match(launcher, /ssr: false/);
  assert.match(launcher, /supabase\.auth\.getSession\(\)/);
  assert.match(launcher, /supabase\.auth\.onAuthStateChange/);
  assert.match(launcher, /if \(!isAuthenticated \|\| isExcludedPath\(pathname\)\) return null/);
  assert.doesNotMatch(layout, /GlobalOrbyClassroomLauncher[\s\S]*?isAuthenticated=/);
});


test("community styles are split into route-level and on-demand profile bundles", () => {
  assert.doesNotMatch(layout, /community-global\.css/);
  assert.doesNotMatch(globalStyles, /Community: Discord-style full-screen shell and independent social member profiles/);
  assert.match(communityPage, /import ["']\.\/community-global\.css["']/);
  assert.match(communityPage, /import ["']\.\/community-chat-live\.css["']/);
  assert.match(communityPage, /import ["']\.\.\/community-name-style\.css["']/);
  assert.match(communityPage, /const loadCommunityProfileStudio = \(\) => import\(["']@\/components\/community\/CommunityProfileStudio["']\)/);
  assert.match(communityPage, /const loadCommunityProfileUiStyles = \(\) => import\(["']@\/components\/community\/CommunityProfileUiStyles["']\)/);
  assert.match(communityStyles, /body:has\(\.community-page\)/);
  assert.match(communityEditorStyles, /\.ps-community-editor-v2/);
  assert.match(profileStudio, /import ["']@\/app\/community-editor-global\.css["']/);
  assert.match(profileStudio, /import ["']@\/app\/community-name-editor\.css["']/);
  assert.match(profileStudio, /import ["']@\/app\/community-profile-status-preview\.css["']/);
  assert.match(profileUiComponent, /import ["']@\/app\/comunidad\/community-profile-global\.css["']/);
  assert.match(profileUiComponent, /import ["']@\/app\/community-member-profile-ui\.css["']/);
  const communityStyleBundleSize = [
    communityStyles,
    communityChatStyles,
    communityNameStyles,
    communityEditorStyles,
    communityNameEditorStyles,
    communityStatusPreviewStyles,
    communityProfileStyles,
    profileUiStyles,
  ].reduce((total, stylesheet) => total + stylesheet.length, 0);
  assert.ok(communityStyleBundleSize > 500_000, "the split community style bundles should retain the full visual system");
});

test("desktop platform options share one row with the PeakScore brand and remain above community content", () => {
  const optionsStart = navbar.indexOf('aria-label="Opciones de la plataforma"');
  const primaryNavStart = navbar.indexOf('aria-label="Navegación principal"');
  const primaryNavEnd = navbar.indexOf("</nav>", primaryNavStart);
  assert.ok(optionsStart >= 0, "desktop options row must exist");
  assert.ok(primaryNavStart >= 0 && optionsStart > primaryNavStart && optionsStart < primaryNavEnd,
    "desktop options must be inside the primary one-row navbar");
  const optionsRow = navbar.slice(optionsStart, primaryNavEnd);

  for (const label of ["Aprende", "Progreso", "Retos", "Comunidad", "Precios", "Reportar un bug"]) {
    assert.ok(optionsRow.toLowerCase().includes(label.toLowerCase()), `Missing desktop option: ${label}`);
  }
  assert.ok(navbar.indexOf('aria-label="PeakScore, inicio"') < optionsStart, "PeakScore brand appears before desktop options");
  assert.ok(optionsRow.includes("DropdownPanel"));
  assert.ok(navbar.includes("min-h-[76px]"));
  assert.ok(profileUiStyles.includes("padding: 96px 24px 24px !important;"));
  assert.ok(profileUiStyles.includes("padding: 82px 10px 10px !important;"));
  assert.ok(navbar.includes("global-navbar-compact-menu-button"));
  assert.ok(navbar.includes("global-navbar-compact-menu-panel"));
  assert.ok(globalStyles.includes("@media (min-width: 1024px) and (hover: hover) and (pointer: fine)"));
  assert.ok(!globalStyles.includes('header[data-peakscore-global-navbar="true"]::before'), "the decorative top stripe is removed");
  assert.ok(globalStyles.includes(".global-navbar-desktop-options {\n    display: flex !important;"));
  assert.ok(globalStyles.includes(".global-navbar-compact-menu-button,\n  .global-navbar-compact-menu-panel {\n    display: none !important;"));
  assert.ok(!communityStyles.includes("body:has(.community-page) > header { display: none !important; }"),
    "community must not hide the global navbar");
  assert.ok(communityStyles.includes("top: 76px;"));
  assert.ok(communityStyles.includes("height: calc(100dvh - 76px);"));
});


test("mobile app navigation uses PeakScore routes and keeps mobile community space clear", async () => {
  const mobileStyles = await readFile(new URL("../app/mobile-navigation.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  assert.match(layout, /import ["']\.\/mobile-navigation\.css["']/);
  assert.doesNotMatch(navbar, /peakscore-mobile-bottom-nav/);
  for (const href of ["/aprender", "/aprender\/juegos", "/comunidad", "/perfil/rango", "/perfil/avatar", "/precios"]) {
    assert.ok(navbar.includes(`href="${href}"`), `Missing mobile drawer destination: ${href}`);
  }
  const drawerStart = navbar.indexOf("NAVEGACIÓN MÓVIL: panel lateral");
  const drawerEnd = navbar.indexOf("</aside>", drawerStart);
  const drawer = navbar.slice(drawerStart, drawerEnd);
  assert.ok(drawerStart >= 0 && drawerEnd > drawerStart, "Mobile drawer must be present");
  assert.doesNotMatch(drawer, /<(BookOpen|Trophy|ClipboardCheck|Users|UserRound|ShieldCheck)\b/);
  assert.match(drawer, /Bug size=\{18\}/, "Bug reporting keeps its only menu icon");
  assert.match(drawer, /Práctica/);
  assert.match(navbar, /global-navbar-mobile-drawer-layer/);
  assert.doesNotMatch(mobileStyles, /peakscore-mobile-bottom-nav/);
  assert.match(mobileStyles, /font-family: var\(--font-name-creator-sans\)/);
  assert.match(mobileStyles, /env\(safe-area-inset-bottom/);
});


test("community follows the global navbar theme without a second header theme toggle", () => {
  assert.match(navbar, /applyGlobalThemeImmediately\(nextTheme\)/);
  assert.match(navbar, /ps-theme-switching/);
  assert.match(globalStyles, /:root\.ps-theme-switching/);
  assert.match(communityPage, /peakscore-theme-change/);
  assert.match(communityPage, /startTransition\(\(\) => setAppearanceSurfaceMode\(mode\)\)/);
  assert.doesNotMatch(communityPage, /community-theme-toggle/);
  assert.doesNotMatch(communityPage, /saved\.surfaceMode/);
});


test("touch community overlays avoid compositor-heavy backdrop blur", () => {
  const touchOverlayPerformance = communityStyles.slice(communityStyles.lastIndexOf("Touch-device overlay performance"));
  assert.match(touchOverlayPerformance, /@media \(max-width:760px\) and \(hover:none\)/);
  for (const selector of [".community-live-detail-overlay", ".peakstyle-picker-overlay", ".ps-studio-overlay", ".ps-studio-picker-backdrop", ".ps-community-profile-overlay"]) {
    assert.ok(touchOverlayPerformance.includes(selector), `Missing touch performance rule for ${selector}`);
  }
  assert.match(touchOverlayPerformance, /backdrop-filter:none!important/);
});


test("mobile channel drawer starts at the community viewport origin without exposing the chat header", () => {
  const drawerRule = communityStyles.slice(communityStyles.lastIndexOf("The channel sheet starts below the global navbar"));
  const sidebarRule = drawerRule.slice(0, drawerRule.indexOf("  .community-page .community-layout.community-meeting-channel.community-mobile-channels-open::after"));
  assert.match(sidebarRule, /\.community-sidebar[\s\S]*?top:0!important[\s\S]*?height:100%!important[\s\S]*?max-height:100%!important/);
  assert.doesNotMatch(sidebarRule, /top:76px!important|100dvh - 76px/);
  assert.match(drawerRule, /community-mobile-channel-gesture::after[\s\S]*?top:76px!important/);
});

test("mobile VC header actions sit five pixels higher than their previous offset", () => {
  const actionsRule = communityStyles.slice(communityStyles.lastIndexOf("Keep voice header actions"));
  assert.match(actionsRule, /community-meeting-mobile-header-actions[\s\S]*?top:1px!important/);
});
