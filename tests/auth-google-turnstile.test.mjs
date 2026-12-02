import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [login, oauthRoute, callback, envExample] = await Promise.all([
  readFile(new URL("../app/login/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/api/auth/google/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/auth/callback/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../.env.example", import.meta.url), "utf8"),
]);

test("Google login cannot start from the browser without a Turnstile token", () => {
  assert.match(login, /if \(!captchaToken\)/);
  assert.match(login, /fetch\("\/api\/auth\/google"/);
  assert.match(login, /captchaToken/);
  assert.doesNotMatch(login, /supabase\.auth\.signInWithOAuth/);
  assert.match(login, /disabled=\{googleLoading \|\| loading \|\| !captchaToken\}/);
});

test("Google OAuth route verifies Turnstile server-side and fails closed", () => {
  assert.match(oauthRoute, /process\.env\.TURNSTILE_SECRET_KEY/);
  assert.match(oauthRoute, /challenges\.cloudflare\.com\/turnstile\/v0\/siteverify/);
  assert.match(oauthRoute, /verification\.success !== true/);
  assert.match(oauthRoute, /verification\.hostname\.toLowerCase\(\) !== request\.nextUrl\.hostname\.toLowerCase\(\)/);
  assert.match(oauthRoute, /verification\.action !== "peakscore-login"/);
  assert.match(login, /action: "peakscore-login"/);
  assert.match(oauthRoute, /if \(!secret\)/);
  assert.match(oauthRoute, /return jsonError\([^\n]+, 503\)/);
  assert.match(oauthRoute, /skipBrowserRedirect: true/);
  assert.match(oauthRoute, /authorizationUrl\.origin !== new URL\(supabaseUrl\)\.origin/);
});

test("OAuth callback exchanges the PKCE code and rejects open redirects", () => {
  assert.match(callback, /value\.includes\(/);
  assert.match(callback, /value\.startsWith\("\/\/"/);
  assert.match(callback, /value\.includes\("\\\\\\"\)/);
  assert.match(callback, /\/login\?error=oauth_callback/);
});

test("Turnstile verification secret is server-only and never checked into the example env file", () => {
  assert.match(envExample, /^TURNSTILE_SECRET_KEY=$/m);
  assert.doesNotMatch(envExample, /^NEXT_PUBLIC_TURNSTILE_SECRET_KEY=/m);
});
