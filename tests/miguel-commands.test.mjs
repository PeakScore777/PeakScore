import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [page, route, packageJson] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/miguel/commands/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../package.json", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

test("The Founder shortcut starts the chat command console, not a security panel", () => {
  assert.doesNotMatch(page, /MiguelSecurityPanel/);
  assert.match(page, /setComposerDraftNow\("\/miguel help"\)/);
  assert.match(page, /MIGUEL · Comandos y estado de bots · Solo Founder/);
});

test("Miguel slash commands are dispatched through the chat and render as MIGUEL", () => {
  assert.match(page, /const botCommand = body\.match/);
  assert.match(page, /\/api\/community\/miguel\/commands/);
  assert.match(page, /getCommunityGuardianByKey\(payload\.message\.bot_key\)/);
});

test("The command endpoint requires a verified Founder and validates the channel and command", () => {
  assert.match(route, /is_current_platform_admin/);
  assert.match(route, /Los comandos de MIGUEL están reservados exclusivamente al Founder/);
  assert.match(route, /isSameOriginMutation\(request\)/);
  assert.match(route, /readBodyWithinLimit\(request, 4_096\)/);
  assert.match(route, /is_archived,is_read_only/);
  assert.match(route, /command\.length > 1_200/);
});

test("Help exposes the requested information commands", () => {
  for (const command of ["/miguel help", "/miguel estado", "/miguel incidentes", "/miguel acciones", "/miguel bots", "/miguel novedades"]) {
    assert.ok(route.includes(command), "Missing command in help: " + command);
  }
});

test("Unverifiable deployment state is reported as a warning, never as healthy", () => {
  assert.match(route, /get_miguel_security_status/);
  assert.match(route, /statusUnavailableMessage/);
  assert.match(route, /No voy a mostrar una señal verde/);
  assert.match(route, /MIGUEL nunca informa vigilancia normal cuando no puede comprobarla/);
});

test("Miguel commands are informational and do not call destructive moderation RPCs", () => {
  assert.doesNotMatch(route, /moderate_community_member|ban_community_member|kick_community_member|delete_community_message/);
  assert.match(route, /Consultas de solo lectura/);
});

test("The Miguel command regression suite is included in npm test", () => {
  const pkg = JSON.parse(packageJson);
  assert.match(pkg.scripts.test, /test:miguel-commands/);
  assert.equal(pkg.scripts["test:miguel-commands"], "node --test tests/miguel-commands.test.mjs");
});
