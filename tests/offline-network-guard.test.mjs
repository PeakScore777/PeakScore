import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [supabaseBrowser, navbar, community, instrumentation] = await Promise.all([
  readFile(new URL("../lib/supabase/browser.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/layout/GlobalNavbar.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../instrumentation-client.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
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
  // La pausa vive en memoria: opt_out_capturing persistiría y excluiría al usuario para siempre.
  assert.match(instrumentation, /before_send: \(event\) => \(captureAllowed \? event : null\)/);
  assert.doesNotMatch(instrumentation, /posthog\.opt_out_capturing/);
  assert.match(instrumentation, /window\.addEventListener\("offline", handleOffline\)/);
  assert.match(instrumentation, /window\.addEventListener\("online", handleOnline\)/);
});


test("offline screen reuses the VC water background and join-button design", async () => {
  const background = await readFile(new URL("../components/community/CommunityVoiceLiquidBackground.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const voiceCss = await readFile(new URL("../app/comunidad/community-chat-live.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const communityCss = await readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const offlineStart = community.indexOf('if (!isCommunityOnline)');
  const offlineEnd = community.indexOf('if (loading)', offlineStart);
  assert.ok(offlineStart >= 0 && offlineEnd > offlineStart, "offline screen branch exists");
  const offlineScreen = community.slice(offlineStart, offlineEnd);

  assert.doesNotMatch(offlineScreen, /PEAKSCORE COMMUNITY/);
  assert.match(offlineScreen, /community-voice-lobby community-offline-lobby/);
  assert.match(offlineScreen, /<CommunityVoiceLiquidBackground enableOnMobile \/>/);
  assert.match(offlineScreen, /className="community-voice-lobby-join"/);
  assert.match(offlineScreen, /Volver a entrar/);
  assert.match(background, /enableOnMobile\?: boolean/);
  assert.match(background, /desktopViewport\.matches \|\| enableOnMobile;/);
  assert.doesNotMatch(background, /enableOnMobileRef/);
  assert.match(background, /maxRipples: isMobileViewport \? 8 : 16/);
  assert.match(background, /dprCap: isMobileViewport \? 0\.65 : 1/);
  assert.match(background, /ambient: enableOnMobile && isMobileViewport \? 2400 : 0/);
  assert.match(background, /\}, \[enableOnMobile\]\);/);
  assert.match(background, /return \(\) => \{/);
  assert.match(communityCss, /community-page\[data-community-surface="light"\] \.community-voice-channel-participant-name/);
  assert.match(voiceCss, /community-page\.community-offline-page \.community-voice-lobby-liquid-canvas/);
});


test("community message controls use neutral/dark and white/light surfaces", async () => {
  const liveCss = await readFile(new URL("../app/comunidad/community-chat-live.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  assert.match(liveCss, /community-chat-action:hover,[\s\S]*?background:#252a31/);
  assert.match(liveCss, /community-chat-reply-reference \{\s*border-left:2px solid #f5f6f7/);
  assert.match(liveCss, /community-chat-composer-replying \{\s*border:1px solid #353b44/);
  assert.match(liveCss, /community-chat-file-pending \{/);
  assert.match(liveCss, /community-chat-composer-emoji-picker \{/);
  assert.match(liveCss, /community-chat-message-actions \.community-chat-action/);
  assert.match(liveCss, /community-chat-add-menu button:hover/);
  assert.match(liveCss, /community-chat-reaction-chip-active:hover \{\s*border-color:#818894!important/);
  assert.match(liveCss, /community-chat-reaction-chip-active:hover \{[\s\S]*?background:#252a31!important/);
  assert.match(liveCss, /community-page\.community-offline-page \.community-offline-center h2/);
  assert.match(liveCss, /font-family:var\(--font-geist-sans\),Inter/);
});


test("community backend and bot failures never print diagnostic payloads to the terminal", async () => {
  const serverPaths = [
    "../app/api/community/keruv/commands/route.ts",
    "../app/api/community/messages/route.ts",
    "../app/api/community/attachments/route.ts",
    "../app/api/community/polls/route.ts",
    "../app/api/community/profile/[userId]/route.ts",
    "../app/api/community/member-cosmetics/route.ts",
    "../app/api/community/nameplate-collection/route.ts",
    "../app/api/community/poster-collection/route.ts",
    "../app/api/community/poster-collection/apply/route.ts",
    "../app/api/community/poster-collection/thumbnail/route.ts",
    "../app/api/community/professor-application/route.ts",
    "../app/api/community/spaces/assets/route.ts",
    "../app/api/admin/community/professor-applications/route.ts",
    "../app/api/admin/community/professor-applications/[id]/review/route.ts",
    "../app/api/community/meetings/chat/route.ts",
    "../app/api/community/meetings/participant-media/route.ts",
    "../app/api/community/meetings/screen-share/route.ts",
    "../app/api/community/meetings/token/route.ts",
    "../lib/community/keruv-gemini.ts",
    "../lib/community/rafael-gemini.ts",
  ];
  const [sources, communityPage, meetingRoom] = await Promise.all([
    Promise.all(serverPaths.map((path) => readFile(new URL(path, import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")))),
    readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
    readFile(new URL("../components/community/CommunityMeetingRoom.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  ]);

  assert.doesNotMatch(communityPage, /console\.(?:error|warn|log|info|debug)\s*\(/);
  assert.match(meetingRoom, /setLogLevel\("silent"\)/);

  for (let index = 0; index < sources.length; index += 1) {
    assert.doesNotMatch(
      sources[index],
      /console\.(?:error|warn|log|info|debug)\s*\(/,
      serverPaths[index],
    );
    assert.match(sources[index], /discardCommunityBackendDiagnostic/);
  }
});
