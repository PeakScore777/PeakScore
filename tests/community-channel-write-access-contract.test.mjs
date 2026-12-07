import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [page, migration, styles] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261205004100_community_staff_channel_write_and_private_teacher_room.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

testCase("announcements, memes and events allow publishing only for Founder, Admin and Moderator", () => {
  const restrictedSlugs = page.match(/STAFF_WRITE_ONLY_COMMUNITY_CHANNEL_SLUGS\s*=\s*new Set\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
  for (const slug of ["anuncios", "announcements", "noticias", "anuncios-de-clases", "memes", "eventos"]) {
    assert.ok(restrictedSlugs.includes(`"${slug}"`), `UI is missing the restricted channel slug: ${slug}`);
    assert.ok(migration.includes(`'${slug}'`), `RLS is missing the restricted channel slug: ${slug}`);
  }

  assert.match(page, /const canWriteStaffOnlyChannels = isFounder \|\| Boolean\([\s\S]*?role\.role_key === "administrador"[\s\S]*?role\.role_key === "moderador"/);
  assert.match(page, /isStaffOnlyWriteChannel\s*\?\s*canWriteStaffOnlyChannels\s*:\s*!activeChannel\.is_read_only/);
  assert.match(page, /No tienes permiso para enviar mensajes en este canal\./);
  assert.match(page, /if \(!canWriteActiveChannel\)\s*\{/);
  assert.match(page, /disabled=\{!canWriteActiveChannel \|\| sending \|\| isCommunityInteractionBlocked\}/);
  assert.match(migration, /private\.can_write_community_channel\(channel_id\)/);
  assert.match(migration, /create policy community_messages_insert_as_self[\s\S]*?private\.can_write_community_channel\(channel_id\)/);
  assert.match(migration, /private\.can_write_community_channel\(message\.channel_id\)/);
  assert.match(migration, /private\.can_write_community_channel\(p_channel_id\)/);
});

testCase("the professor room is hidden from ordinary members through private-channel RLS", () => {
  assert.match(migration, /update public\.community_channels channel[\s\S]*?set is_private = true[\s\S]*?channel\.slug = 'sala-de-profesores'/);
  assert.match(migration, /private\.can_view_private_community_channel\(channel\.space_id\)/);
  assert.match(page, /channel\.is_private \? \([\s\S]*?community-private-channel-glyph/);
});

testCase("private channel navigation visibly renders a hash with a small corner lock", () => {
  assert.match(page, /community-private-channel-glyph[\\s\\S]*?community-private-channel-hash[^>]*>#[\\s\\S]*?community-private-channel-lock/);
  assert.match(styles, /\\.community-private-channel-hash[\\s\\S]*?visibility: visible/);
  assert.match(styles, /\\.community-private-channel-lock[\\s\\S]*?position: absolute[\\s\\S]*?right: -2px[\\s\\S]*?bottom: -1px/);
});;

testCase("members without channel write permission see only the notice, not composer controls", () => {
  assert.match(page, /\{canWriteActiveChannel \? \([\s\S]*?<form onSubmit=\{\(event\) => void sendMessage\(event\)\}/);
  assert.match(page, /community-chat-composer-unavailable[\s\S]*?No tienes permiso para enviar mensajes en este canal\./);
  const noticeStart = page.indexOf('className="community-chat-composer community-chat-composer-unavailable"');
  const noticeEnd = page.indexOf("</div>", noticeStart);
  assert.ok(noticeStart >= 0 && noticeEnd > noticeStart, "A static unavailable notice should replace the form.");
  const notice = page.slice(noticeStart, noticeEnd);
  assert.doesNotMatch(notice, /community-chat-add|community-chat-composer-emoji-trigger|community-chat-send|<form|<textarea/);
  assert.match(styles, /\.community-page \.community-chat-composer-unavailable[\s\S]*?display: flex[\s\S]*?cursor: not-allowed/);
});
