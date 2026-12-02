import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [migration, messagesRoute, attachmentsRoute] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261202003500_keruv_phone_number_guard.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8"),
]);

test("KÉRUV blocks Colombian mobile and explicit international phone numbers in PostgreSQL", () => {
  assert.match(migration, /create or replace function private\.keruv_guard_phone_number/);
  assert.match(migration, /KERUV_PHONE_NUMBER/);
  assert.match(migration, /\+|00/);
  assert.match(migration, /3\(\[\[:space:\]\.\(\)\/-\]\*\[0-9\]\)\{9\}/);
  assert.match(migration, /60\[1245678\]/);
  assert.match(migration, /\{8,13\}/);
  assert.match(migration, /０１２３４５６７８９/);
  assert.match(migration, /٠١٢٣٤٥٦٧٨٩/);
});

test("The phone guard applies on send and edit and also checks image alt text", () => {
  assert.match(migration, /before insert or update of body, attachment_alt/);
  assert.match(migration, /coalesce\(new\.body, ''\) \|\| ' ' \|\| coalesce\(new\.attachment_alt, ''\)/);
  assert.match(migration, /community_messages_keruv_phone_guard/);
});

test("KÉRUV exposes the active phone guard in Founder security status", () => {
  assert.match(migration, /'phone_number_guard_active'/);
  assert.match(migration, /trigger_row\.tgname = 'community_messages_keruv_phone_guard'/);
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
