import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migration = await readFile(
  new URL("../supabase/migrations/20261202190000_community_content_delete_rls_hardening.sql", import.meta.url),
  "utf8",
);

test("content DELETE hardening preserves existing restrictive community and space guards", () => {
  for (const policy of [
    "community_founder_guard_messages",
    "community_space_guard_messages",
    "community_founder_guard_comments",
    "community_space_guard_comments",
    "community_founder_guard_reactions",
    "community_space_guard_reactions",
  ]) {
    assert.doesNotMatch(
      migration,
      new RegExp(`drop policy if exists ${policy}`, "i"),
      `${policy} is a restrictive gate and must remain in place`,
    );
  }
});

test("members can delete only their own content in channels they can currently view", () => {
  const policies = [
    ["community_messages_delete_own", "author_id = (select auth.uid())"],
    ["community_comments_delete_own", "author_id = (select auth.uid())"],
    ["community_reactions_delete_own", "user_id = (select auth.uid())"],
  ];

  for (const [name, ownerCheck] of policies) {
    const start = migration.indexOf(`create policy ${name}`);
    const end = migration.indexOf(");", start);
    assert.ok(start >= 0 && end > start, `missing ${name}`);
    const definition = migration.slice(start, end);
    assert.ok(definition.includes(ownerCheck), `${name} must enforce row ownership`);
    assert.match(definition, /private\.has_space_permission\(channel\.space_id, 'view_channels'\)/);
    assert.match(definition, /private\.can_view_private_community_channel\(channel\.space_id\)/);
    assert.match(definition, /not channel\.is_archived/);
  }
});

test("only the actual Founder gets explicit cross-member DELETE authority", () => {
  for (const [name, table] of [
    ["community_founder_delete_messages", "public.community_messages"],
    ["community_founder_delete_comments", "public.community_message_comments"],
    ["community_founder_delete_reactions", "public.community_reactions"],
  ]) {
    const start = migration.indexOf(`create policy ${name}`);
    const end = migration.indexOf(");", start);
    assert.ok(start >= 0 && end > start, `missing ${name}`);
    const definition = migration.slice(start, end);
    assert.ok(definition.includes(table));
    assert.match(definition, /private\.is_community_founder\(\)/);
    assert.match(definition, /private\.is_community_enabled\(\)/);
  }
});

test("DELETE policy migration remains atomic", () => {
  assert.match(migration, /^begin;/m);
  assert.equal((migration.match(/^commit;/gm) ?? []).length, 1);
});
