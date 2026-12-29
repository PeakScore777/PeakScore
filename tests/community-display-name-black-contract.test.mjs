import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [studio, colorResolver, profileRoute, migration] = await Promise.all([
  readFile(new URL("../components/community/CommunityProfileStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/display-name-color.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/profile/[userId]/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261129152820_community_display_name_black.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

test("black is selectable in the display-name color palette", () => {
  assert.match(studio, /"white" \| "black" \| "gray"/);
  assert.match(studio, /id: "black", label: "Negro", value: "#000000"/);
});

test("black resolves to pure #000000 for every shared name surface", () => {
  assert.match(colorResolver, /black: "#000000"/);
  assert.match(colorResolver, /return DISPLAY_NAME_SOLID_PALETTE\[color\] \?\? automaticColor/);
});

test("the profile API accepts and persists the black preset", () => {
  assert.match(profileRoute, /"white", "black", "gray"/);
  assert.match(profileRoute, /display_name_color: displayNameColor/);
});

test("the database constraint includes black without changing existing presets", () => {
  assert.match(migration, /drop constraint if exists community_member_profiles_display_name_color_check/);
  assert.match(migration, /'white',[\s\S]*'black',[\s\S]*'gray'/);
  assert.match(migration, /add constraint community_member_profiles_display_name_color_check/);
});

test("poster collection no longer renders or filters through a search field", () => {
  assert.doesNotMatch(studio, /posterSearch|Buscar en carteles|ps-community-poster-search/);
  assert.match(studio, /posterCollectionItems\.length > 0 && \(/);
  assert.match(studio, /posterCollectionItems\.map\(\(poster, index\) =>/);
  assert.doesNotMatch(studio, /posterCollectionItems\.filter\(\(poster\) => poster\.title/);
});
