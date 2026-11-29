import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [page, styles, attachmentRoute, migration] = await Promise.all([
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/community-memes.css", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261129145747_community_meme_post_titles.sql", import.meta.url), "utf8"),
]);

testCase("#memes renders as a publication wall without changing other channel chats", () => {
  assert.match(page, /activeChannel\?\.slug === "memes"/);
  assert.match(page, /\{isMemeChannel \? \(/);
  assert.match(page, /!isMemeChannel && \(/);
  assert.match(page, /community-meme-post-card/);
  assert.match(page, /community-meme-create-prompt/);
  assert.match(page, /community-chat-composer/);
});

testCase("meme post bodies resolve internal mention tokens to display names or safe handles", () => {
  const rendererStart = page.indexOf("function renderMemeFormattedBody");
  const rendererEnd = page.indexOf("function communityThemeLuminance", rendererStart);
  assert.ok(rendererStart >= 0 && rendererEnd > rendererStart);
  const renderer = page.slice(rendererStart, rendererEnd);
  assert.match(renderer, /renderMessageBody\(part, viewerId, mentionNames\)/);
  assert.match(renderer, /renderMessageBody\(part\.slice\(2, -2\), viewerId, mentionNames\)/);
  assert.match(page, /parts\.push\("@\" \+ match\[2\]\)/);
  assert.doesNotMatch(renderer, /match\[1\].*return/);
});

testCase("meme channel opens at the top instead of inheriting chat auto-scroll", () => {
  assert.match(page, /shouldStickToBottomRef\.current = selected\.slug !== "memes"/);
  assert.match(page, /activeChannel\?\.slug === "memes" \|\| !shouldStickToBottomRef\.current/);
  assert.match(page, /if \(activeChannel\?\.slug !== "memes"\) return;[\s\S]{0,180}element\.scrollTop = 0/);
});

testCase("Gamecode-style feed offers recent/top sorting, grid/list layout and profile handles", () => {
  assert.match(page, /memeSort === "recent"/);
  assert.match(page, /memeSort === "top"/);
  assert.match(page, /memeLayout === "grid"/);
  assert.match(page, /memeLayout === "list"/);
  assert.match(page, /community-meme-author-handle/);
  assert.match(page, /account_name,member_number/);
});

testCase("meme titles persist through both text-only and image attachment flows", () => {
  assert.match(migration, /add column if not exists title text/i);
  assert.match(migration, /community_messages_title_length/);
  assert.match(page, /insertPayload\.title = submittedTitle/);
  assert.match(page, /form\.set\("title", submittedTitle\)/);
  assert.match(attachmentRoute, /const title = String\(form\.get\("title"\)/);
  assert.match(attachmentRoute, /title,/);
});


testCase("#memes uses the same live member rail as every other channel", () => {
  assert.match(page, /\{memberListOpen && \([\s\S]*?<aside className="community-member-sidebar"/);
  assert.match(page, /communityMemberGroups\.map\(\(group\) =>/);
  assert.doesNotMatch(page, /!isMemeChannel && memberListOpen/);
  assert.doesNotMatch(page, /community-meme-info-sidebar/);
});

testCase("the memes section begins at the top and uses pixel typography on a blue canvas", () => {
  assert.match(styles, /community-page:has\(\.community-meme-view\) \.community-chat-messages\s*\{[^}]*display:\s*block !important/);
  assert.match(styles, /\.community-meme-channel-heading h2,[\s\S]*?font-family: var\(--font-silkscreen\)/);
  assert.match(styles, /\.community-meme-create-input > span\s*\{[^}]*font-family: var\(--font-silkscreen\)/);
  assert.match(styles, /\.community-meme-feed-toolbar \.community-meme-sort-controls button\s*\{[^}]*font-family: var\(--font-silkscreen\)/);
});

testCase("Gamecode-inspired colors and controls are scoped to #memes", () => {
  assert.match(styles, /community-page:has\(\.community-meme-view\) \.community-chat-scroll/);
  assert.match(styles, /background: #0b1020/);
  assert.match(styles, /community-meme-layout-controls/);
  assert.match(styles, /community-meme-post-actions button/);
  assert.match(styles, /community-meme-channel-heading/);
  assert.match(styles, /@media \(max-width: 760px\)/);
});
