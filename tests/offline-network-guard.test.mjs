import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [supabaseBrowser, navbar, community, instrumentation] = await Promise.all([
  readFile(new URL("../lib/supabase/browser.ts", import.meta.url), "utf8"),
  readFile(new URL("../components/layout/GlobalNavbar.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../instrumentation-client.ts", import.meta.url), "utf8"),
]);

test("Supabase HTTP requests are rejected locally while the browser is offline", () => {
  assert.match(supabaseBrowser, /const offlineAwareFetch: typeof fetch/);
  assert.match(supabaseBrowser, /navigator\.onLine === false/);
  assert.match(supabaseBrowser, /global: \{ fetch: offlineAwareFetch \}/);
});

test("the global navbar skips remote profile reads until connectivity returns", () => {
  assert.match(navbar, /if \(!navigator\.onLine\)/);
  assert.match(navbar, /window\.addEventListener\("online", handleNetworkOnline\)/);
  assert.doesNotMatch(navbar, /console\.(warn|error)\(/);
  assert.match(navbar, /if \(mounted && navigator\.onLine\) router\.refresh\(\)/);
});

test("community bootstrap does not call Supabase or stay on its connecting loader offline", () => {
  assert.match(community, /if \(!isCommunityOnline \|\| !navigator\.onLine\)/);
  assert.match(community, /if \(!isCommunityOnline\)/);
  assert.match(community, /Sin conexión a internet/);
  assert.match(community, /setLoading\(false\)/);
  assert.match(community, /setLoading\(true\)/);
});

test("analytics does not initialize offline and pauses when connectivity is lost", () => {
  assert.match(instrumentation, /if \(initialized \|\| !navigator\.onLine\) return/);
  assert.match(instrumentation, /posthog\.disabled = true/);
  assert.match(instrumentation, /window\.addEventListener\("offline", handleOffline\)/);
  assert.match(instrumentation, /window\.addEventListener\("online", handleOnline\)/);
});
