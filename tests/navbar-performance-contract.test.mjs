import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [layout, navbar] = await Promise.all([
  readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
  readFile(new URL("../components/layout/GlobalNavbar.tsx", import.meta.url), "utf8"),
]);

test("root layout authenticates the session but does not wait for the navbar profile query", () => {
  assert.match(layout, /supabase\.auth\.getUser\(\)/);
  assert.doesNotMatch(layout, /\.from\(["']profiles["']\)/);
  assert.match(layout, /<GlobalNavbar initialProfile=\{null\} initiallyAuthenticated=\{Boolean\(user\)\} \/>/);
});

test("navbar defers the profile summary until after the first render", () => {
  assert.match(navbar, /initiallyAuthenticated\?: boolean/);
  assert.match(navbar, /supabase\.auth\.getSession\(\)/);
  assert.match(navbar, /\.from\(["']profiles["']\)/);
  assert.match(navbar, /\.select\(["']id,full_name,email,avatar_url,streak,coins,selected_character["']\)/);
  assert.match(navbar, /\.maybeSingle\(\)/);
  assert.match(navbar, /await Promise\.all\(\[/);
  assert.match(navbar, /aria-label="Preparando perfil"/);
  assert.match(navbar, /isAuthenticated=\{isAuthenticated\}/);
  assert.match(navbar, /event === "SIGNED_OUT"/);
  assert.match(navbar, /event === "SIGNED_IN" \|\| event === "USER_UPDATED"/);
  assert.doesNotMatch(navbar, /fetch\(["']\/api\/navbar-profile["']/);
  assert.doesNotMatch(navbar, /RootLayout already resolves the authenticated user and profile on the server/);
});

test("navbar profile endpoint is private, minimal and scoped to the authenticated user", () => {
  assert.match(summaryRoute, /supabase\.auth\.getUser\(\)/);
  assert.match(summaryRoute, /from\(["']profiles["']\)/);
  assert.match(summaryRoute, /\.eq\(["']id["'], user\.id\)/);
  assert.match(summaryRoute, /select\(["']id,full_name,email,avatar_url,streak,coins,selected_character["']\)/);
  assert.match(summaryRoute, /Cache-Control": "private, no-store, max-age=0"/);
  assert.match(summaryRoute, /X-Content-Type-Options/);
});
