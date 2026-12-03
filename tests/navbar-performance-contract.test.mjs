import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [layout, navbar, globalStyles, communityPage, communityStyles] = await Promise.all([
  readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
  readFile(new URL("../components/layout/GlobalNavbar.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8"),
]);

test("root layout has no remote auth or profile lookup in the first-render path", () => {
  assert.doesNotMatch(layout, /createClient|auth\.getUser|auth\.getSession|from\(["']profiles["']\)/);
  assert.match(layout, /<GlobalNavbar\s*\/>/);
  assert.match(layout, /<GlobalOrbyClassroomLauncher\s*\/>/);
});

test("navbar defers the profile summary until after the first render", () => {
  assert.match(navbar, /supabase\.auth\.getSession\(\)/);
  assert.match(navbar, /\.from\(["']profiles["']\)/);
  assert.match(navbar, /\.select\(["']id,full_name,email,avatar_url,streak,coins,selected_character["']\)/);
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
  const launcher = await readFile(new URL("../components/layout/GlobalOrbyClassroomLauncher.tsx", import.meta.url), "utf8");
  assert.match(launcher, /dynamic\(\(\) => import\(["']@\/components\/aprender\/LessonAITutor["']\)/);
  assert.match(launcher, /ssr: false/);
  assert.match(launcher, /supabase\.auth\.getSession\(\)/);
  assert.match(launcher, /supabase\.auth\.onAuthStateChange/);
  assert.match(launcher, /if \(!isAuthenticated \|\| isExcludedPath\(pathname\)\) return null/);
  assert.doesNotMatch(layout, /GlobalOrbyClassroomLauncher[\s\S]*?isAuthenticated=/);
});


test("community-only styles are loaded by /comunidad instead of the global first-paint stylesheet", () => {
  assert.doesNotMatch(layout, /community-global\.css/);
  assert.doesNotMatch(globalStyles, /Community: Discord-style full-screen shell and independent social member profiles/);
  assert.match(communityPage, /import ["']\.\/community-global\.css["']/);
  assert.match(communityStyles, /body:has\(\.community-page\)/);
  assert.match(communityStyles, /\.ps-community-editor-v2/);
  assert.ok(communityStyles.length > 500_000, "the extracted community style bundle should retain the full visual system");
});
