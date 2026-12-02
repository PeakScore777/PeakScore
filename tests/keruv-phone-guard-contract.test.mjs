import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [phoneMigration, phoneFormatFix, rafaelMigration, messagesRoute, attachmentsRoute] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261202002033_keruv_phone_number_guard.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202003202_keruv_phone_regex_literal_plus.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202002731_rafael_short_sexual_spam_guard.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8"),
]);

test("KÉRUV blocks Colombian mobile and explicit international phone numbers in PostgreSQL", () => {
  assert.match(phoneMigration, /create or replace function private\.keruv_guard_phone_number/);
  assert.match(phoneMigration, /KERUV_PHONE_NUMBER/);
  assert.match(phoneFormatFix, /\(\[\+\]\|00\)/);
  assert.doesNotMatch(phoneFormatFix, /\\\+/);
  assert.match(phoneFormatFix, /3\(\[\[:space:\]\.\(\)\/-\]\*\[0-9\]\)\{9\}/);
  assert.match(phoneFormatFix, /60\[1245678\]/);
  assert.match(phoneFormatFix, /\{8,13\}/);
  assert.match(phoneMigration, /０１２３４５６７８９/);
  assert.match(phoneMigration, /٠١٢٣٤٥٦٧٨٩/);
  assert.match(phoneFormatFix, /Ordinary years and academic numbers are not blocked/);
});

test("The phone guard applies on send and edit and also checks image alt text", () => {
  assert.match(phoneMigration, /before insert or update of body, attachment_alt/);
  assert.match(phoneMigration, /coalesce\(new\.body, ''\) \|\| ' ' \|\| coalesce\(new\.attachment_alt, ''\)/);
  assert.match(phoneMigration, /community_messages_keruv_phone_guard/);
});

test("KÉRUV exposes the active phone guard in Founder security status", () => {
  assert.match(phoneMigration, /'phone_number_guard_active'/);
  assert.match(phoneMigration, /trigger_row\.tgname = 'community_messages_keruv_phone_guard'/);
});

test("Text message API explains and publishes a KÉRUV phone-number notice", () => {
  assert.match(messagesRoute, /KERUV_PHONE_NUMBER/);
  assert.match(messagesRoute, /protection_phone_number/);
  assert.match(messagesRoute, /No compartas datos de contacto personales/);
});

test("Image attachment API removes rejected uploads and explains phone-number blocking", () => {
  assert.match(attachmentsRoute, /KERUV_PHONE_NUMBER/);
  assert.match(attachmentsRoute, /protection_phone_number/);
  assert.match(attachmentsRoute, /No compartas datos de contacto personales/);
  assert.match(attachmentsRoute, /storage[\s\S]*?remove\(\[storagePath\]\)/);
});

test("Rafael's sexual-spam burst detector does not skip three-character messages such as ano", () => {
  assert.match(rafaelMigration, /v_recent_sexual_term_count >= 3/);
  assert.doesNotMatch(rafaelMigration, /char_length\(new\.body\) < 4/);
  assert.match(rafaelMigration, /from public\.community_messages candidate/);
  assert.match(rafaelMigration, /interval '2 minutes'/);
});
