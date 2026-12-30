import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [phoneMigration, phoneFormatFix, rafaelMigration, messagesRoute, attachmentsRoute, keruvGemini, prepublicationMigration, explicitRequestMigration, visibleBlockMigration, multilingualMigration, normalizationMigration, privateContextMigration, widerWindowMigration, fragmentPatchMigration, nativeScriptMigration, precisionMigration, ambiguousContextCleanupMigration, allRoleLinkPhoneMigration, urlSchemePrecisionMigration, sharedBlockedAttemptsMigration, blockNoticeMetadataMigration, fullConductCategoriesMigration] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261202002033_keruv_phone_number_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202003202_keruv_phone_regex_literal_plus.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202002731_rafael_short_sexual_spam_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/community/keruv-gemini.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202132512_keruv_gemini_prepublication_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202133633_keruv_explicit_adult_request_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202133748_keruv_visible_adult_content_block.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202134911_keruv_multilingual_profanity_and_split_words.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202135018_keruv_multilingual_normalization_hardening.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202135415_keruv_private_blocked_fragment_context.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202135645_keruv_wider_recent_wordplay_window.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202135918_keruv_limited_split_fragment_retention_patch.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202140027_keruv_native_script_profanity.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202140546_keruv_split_word_precision.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202140606_keruv_clear_ambiguous_no_fragment_context.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202142348_keruv_all_role_links_and_global_phone_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202142735_keruv_url_scheme_precision.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202143055_keruv_rafael_shared_blocked_attempts.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202143139_keruv_block_notice_source_metadata.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202143858_keruv_full_conduct_categories_and_threat_review.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

const allRoleLinkMigrationLower = allRoleLinkPhoneMigration.toLowerCase();
const allRoleLinkGuardStart = allRoleLinkMigrationLower.indexOf("create or replace function private.keruv_guard_community_message()");
const allRoleLinkPhoneGuardStart = allRoleLinkMigrationLower.indexOf("create or replace function private.keruv_guard_phone_number()", allRoleLinkGuardStart);
const activeAllRoleLinkGuard = allRoleLinkGuardStart >= 0 && allRoleLinkPhoneGuardStart > allRoleLinkGuardStart
  ? allRoleLinkPhoneMigration.slice(allRoleLinkGuardStart, allRoleLinkPhoneGuardStart)
  : "";


test("KÉRUV blocks Colombian mobile and explicit international phone numbers in PostgreSQL", () => {
  assert.match(phoneMigration, /create or replace function private\.keruv_guard_phone_number/);
  assert.match(phoneMigration, /KERUV_PHONE_NUMBER/);
  assert.match(phoneFormatFix, /\(\[\+\]\|00\)/);
  assert.doesNotMatch(phoneFormatFix.replace(/^\s*--.*$/gm, ""), /\\\+/);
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
  assert.ok(messagesRoute.includes("KÉRUV bloqueó este número o dato de contacto privado."));
});

test("Image attachment API removes rejected uploads and explains phone-number blocking", () => {
  assert.match(attachmentsRoute, /KERUV_PHONE_NUMBER/);
  assert.match(attachmentsRoute, /protection_phone_number/);
  assert.ok(attachmentsRoute.includes("La publicación expone un número o dato de contacto privado."));
  assert.match(attachmentsRoute, /storage[\s\S]*?remove\(\[storagePath\]\)/);
});

test("Rafael's sexual-spam burst detector does not skip three-character messages such as ano", () => {
  assert.match(rafaelMigration, /v_recent_sexual_term_count >= 3/);
  assert.doesNotMatch(rafaelMigration, /char_length\(new\.body\) < 4/);
  assert.match(rafaelMigration, /from public\.community_messages candidate/);
  assert.match(rafaelMigration, /interval '2 minutes'/);
});


test("KÉRUV blocks known adult-content domains for every role, including Founder", () => {
  assert.ok(prepublicationMigration.includes("create or replace function private.keruv_text_has_adult_link(p_text text)"));
  assert.match(prepublicationMigration, /KERUV_ADULT_CONTENT/);
  assert.ok(prepublicationMigration.includes("if private.keruv_text_has_adult_link(new.body) then"));
  const prepublicationLower = prepublicationMigration.toLowerCase();
  const adultGuardStart = prepublicationLower.indexOf("create or replace function private.keruv_guard_community_message()");
  const adultCheckIndex = prepublicationLower.indexOf("if private.keruv_text_has_adult_link(new.body) then", adultGuardStart);
  const staffLookupIndex = prepublicationLower.indexOf("  select exists (", adultCheckIndex);
  assert.ok(adultGuardStart >= 0 && adultCheckIndex > adultGuardStart && staffLookupIndex > adultCheckIndex,
    "the adult-domain check must run before the staff-role exception");
  assert.match(prepublicationMigration, /porn[^\n]*hub/);
  assert.match(prepublicationMigration, /consume_keruv_gemini_budget/);
  assert.match(prepublicationMigration, /request_count < 3/);
  assert.match(prepublicationMigration, /request_count < 60/);
});

test("KÉRUV uses the approved Gemini Free Tier as a pre-publication AI layer", () => {
  assert.match(keruvGemini, /moderateKeruvMessageWithGemini/);
  assert.match(keruvGemini, /PEAKSCORE_GEMINI_DATA_USE_APPROVED === "true"/);
  assert.match(keruvGemini, /PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED === "true"/);
  assert.match(keruvGemini, /consume_keruv_gemini_budget/);
  assert.ok(keruvGemini.includes("AbortSignal.timeout(REQUEST_TIMEOUT_MS)"));
  assert.match(keruvGemini, /ADULT_DOMAIN_PATTERN/);
  assert.match(keruvGemini, /EXPLICIT_ADULT_REQUEST/);
  assert.match(keruvGemini, /normalizeKeruvScanText/);
  assert.match(keruvGemini, /NFKD/);
  assert.ok(keruvGemini.includes(String.raw`dot\s`));
  assert.match(keruvGemini, /envien/);
  assert.ok(keruvGemini.indexOf("deterministicBlock(body)") < keruvGemini.indexOf("if (!isEnabled())"));
  assert.doesNotMatch(keruvGemini, /PEAKSCORE_KERUV_GEMINI_ENABLED/);
  assert.doesNotMatch(keruvGemini, /from\s+["'](?:openai|groq|cloudflare-ai)["']/i);
});

test("text and image messages are checked by KÉRUV Gemini before database or storage publication", () => {
  const textReview = messagesRoute.indexOf("const keruvReview = await moderateKeruvMessageWithGemini");
  const textInsert = messagesRoute.indexOf(".insert(insertPayload)", textReview);
  assert.ok(textReview >= 0 && textReview < textInsert, "text review must run before message insert");

  const imageReview = attachmentsRoute.indexOf("const keruvReview = await moderateKeruvMessageWithGemini");
  const imageUpload = attachmentsRoute.indexOf(".upload(", imageReview);
  const imageInsert = attachmentsRoute.indexOf(".insert({", imageUpload);
  assert.ok(imageReview >= 0 && imageReview < imageUpload, "image caption review must run before storage upload");
  assert.ok(imageReview < imageInsert, "image review must run before message insert");

  assert.match(messagesRoute, /KERUV_AI_CONTENT/);
  assert.match(messagesRoute, /protection_ai_content/);
  assert.match(attachmentsRoute, /protection_ai_content/);
});

test("KÉRUV translates adult, suspicious-link and mass-mention SQL blocks into visible chat notices", () => {
  assert.match(messagesRoute, /KERUV_ADULT_CONTENT/);
  assert.match(messagesRoute, /KERUV_SUSPICIOUS_LINK/);
  assert.match(messagesRoute, /KERUV_MASS_MENTION/);
  assert.match(messagesRoute, /protection_adult_content/);
  assert.match(messagesRoute, /protection_suspicious_link/);
  assert.match(messagesRoute, /protection_mass_mention/);
  assert.match(attachmentsRoute, /KERUV_ADULT_CONTENT/);
  assert.match(attachmentsRoute, /KERUV_SUSPICIOUS_LINK/);
});


test("KÉRUV suppresses explicit porn requests in PostgreSQL and publishes a visible notice", () => {
  assert.match(explicitRequestMigration, /keruv_text_has_explicit_adult_request/);
  assert.match(explicitRequestMigration, /translate\(v_text, 'áéíóúüñ'/);
  assert.match(explicitRequestMigration, /envien\|manden\|pasen/);
  assert.match(explicitRequestMigration, /command_key, body/);
  assert.match(explicitRequestMigration, /protection_adult_content/);
  assert.match(explicitRequestMigration, /return null/);
  assert.match(explicitRequestMigration, /before the staff link exception/);
});

test("KÉRUV does not classify neutral anatomy vocabulary as an explicit porn request", () => {
  assert.doesNotMatch(explicitRequestMigration, /\\b(?:vagina|pene|anatomia|biologia)\\b/i);
  assert.match(explicitRequestMigration, /(?:envien|manden|pasen|compartan|suban)/);
  assert.match(explicitRequestMigration, /(?:porno|pornografia|nudes|packs|desnudos)/);
});


test("KÉRUV posts a visible chat notice while suppressing adult links and explicit porn requests in PostgreSQL", () => {
  assert.ok(visibleBlockMigration.includes("v_adult_link := private.keruv_text_has_adult_link(new.body);"));
  assert.ok(visibleBlockMigration.includes("v_explicit_adult_request := private.keruv_text_has_explicit_adult_request(new.body);"));
  assert.match(visibleBlockMigration, /if v_adult_link or v_explicit_adult_request then/);
  assert.ok(visibleBlockMigration.includes("insert into public.community_bot_messages"));
  assert.match(visibleBlockMigration, /protection_adult_content/);
  assert.match(visibleBlockMigration, /return null/);
  assert.ok(visibleBlockMigration.includes("notice.created_at > v_now - interval '15 seconds'"));
  assert.doesNotMatch(visibleBlockMigration, /raise exception[^;]*KERUV_ADULT_CONTENT/);
});


test("KÉRUV blocks common regional vulgarity and insults across multiple languages", () => {
  for (const term of [
    "pelotudo", "boludo", "chingo", "nepe", "nopor", "setzo", "chochas",
    "fuck", "putain", "scheisse", "cazzo", "caralho", "kurwa", "chutiya",
  ]) {
    assert.ok(multilingualMigration.includes(term), "missing multilingual term: " + term);
  }
  assert.match(multilingualMigration, /keruv_text_has_multilingual_vulgarity/);
  assert.match(multilingualMigration, /protection_vulgarity/);
  assert.match(multilingualMigration, /return null/);
});

test("KÉRUV joins same-author recent messages to detect split-word jokes without banning neutral words alone", () => {
  assert.match(multilingualMigration, /candidate\.author_id = p_author_id/);
  assert.match(multilingualMigration, /candidate\.channel_id = p_channel_id/);
  assert.match(multilingualMigration, /interval '35 seconds'/);
  assert.match(multilingualMigration, /limit 5/);
  assert.ok(multilingualMigration.includes("vibra[[:space:]]+dores"));
  assert.ok(multilingualMigration.includes("vato[[:space:]]+loco[[:space:]]+gieron"));
  assert.doesNotMatch(multilingualMigration, /\(\^\| \)vato\( \|\$\)/);
});

test("KÉRUV handles German sharp-s and keeps ñ distinct from ordinary geometry words", () => {
  assert.match(normalizationMigration, /replace\(v_text, 'ß', 'ss'\)/);
  assert.match(normalizationMigration, /translate\(v_text, 'áéíóúü', 'aeiouu'\)/);
  assert.match(normalizationMigration, /coño\|coños/);
  assert.doesNotMatch(normalizationMigration, /translate\(v_text, 'áéíóúüñ'/);
});

test("KÉRUV Gemini sees multilingual slang, split-word fragments and recent context before publication", () => {
  assert.match(keruvGemini, /pelotud/);
  assert.match(keruvGemini, /bolud/);
  assert.match(keruvGemini, /chingo/);
  assert.match(keruvGemini, /dores\\b/);
  assert.match(keruvGemini, /gieron\\b/);
  assert.ok(keruvGemini.includes("vato\\s+loco"), "Gemini risk terms must include the literal vato\\s+loco pattern");
  assert.match(keruvGemini, /portugués/);
  assert.match(keruvGemini, /separando sílabas entre mensajes/);
});

test("Text and image APIs explain a KÉRUV row suppressed by the PostgreSQL BEFORE INSERT trigger", () => {
  assert.match(messagesRoute, /suppressedByKeruv/);
  assert.match(messagesRoute, /error\?\.code === "PGRST116"/);
  assert.match(messagesRoute, /suppressedByKeruv \? "protection_ai_content"/);
  assert.match(messagesRoute, /protection_vulgarity/);
  assert.match(attachmentsRoute, /suppressedByKeruv/);
  assert.match(attachmentsRoute, /insertError\?\.code === "PGRST116"/);
  assert.match(attachmentsRoute, /suppressedByKeruv \? "protection_ai_content"/);
  assert.match(attachmentsRoute, /protection_vulgarity/);
  assert.match(attachmentsRoute, /storage[\s\S]*?remove\(\[storagePath\]\)/);
});


test("KÉRUV stores only private split-word prefixes from blocked messages and expires them quickly", () => {
  assert.match(privateContextMigration, /community_keruv_blocked_message_context/);
  assert.match(privateContextMigration, /enable row level security/);
  assert.ok(privateContextMigration.includes("revoke all on table private.community_keruv_blocked_message_context"));
  assert.match(fragmentPatchMigration, /keruv_extract_split_word_prefix/);
  assert.match(fragmentPatchMigration, /if v_split_fragment is not null then/);
  assert.match(fragmentPatchMigration, /v_split_fragment,/);
  assert.match(fragmentPatchMigration, /interval '2 minutes'/);
  assert.match(fragmentPatchMigration, /normalized_body/);
});

test("KÉRUV checks enough recent messages to detect a split joke across several posts", () => {
  assert.match(widerWindowMigration, /limit 10/);
  assert.match(privateContextMigration, /community_messages candidate/);
  assert.match(privateContextMigration, /community_keruv_blocked_message_context blocked/);
  assert.match(privateContextMigration, /interval '35 seconds'/);
});


test("KÉRUV deterministically recognizes common profanity written in non-Latin scripts", () => {
  for (const term of ["блядь", "شرموطة", "चूतिया", "くそ", "傻逼", "씨발", "μαλάκα"]) {
    assert.ok(nativeScriptMigration.includes(term), "missing native-script term: " + term);
  }
  assert.match(nativeScriptMigration, /v_raw text := lower/);
  assert.match(nativeScriptMigration, /keruv_text_has_multilingual_vulgarity/);
});

test("KÉRUV sends non-Latin scripts to Gemini's contextual moderation layer", () => {
  assert.match(keruvGemini, /NON_LATIN_SCRIPT_PATTERN/);
  assert.ok(keruvGemini.includes("RISK_TERMS.test(body) || NON_LATIN_SCRIPT_PATTERN.test(body)"));
});


test("KÉRUV avoids false positives on ordinary phrases containing no and por", () => {
  assert.doesNotMatch(precisionMigration, /no\[\[:space:\]\]\+por/);
  assert.doesNotMatch(precisionMigration, /v_text ~ '\(\^\| \)no\$'/);
  assert.match(ambiguousContextCleanupMigration, /delete from private\.community_keruv_blocked_message_context/);
  assert.match(ambiguousContextCleanupMigration, /normalized_body = 'no'/);
});


test("KÉRUV blocks external URLs for every role and checks image alt text", () => {
  assert.ok(activeAllRoleLinkGuard.length > 0, "the active community-message guard must be present");
  assert.match(activeAllRoleLinkGuard, /if private\.keruv_text_has_external_link\(coalesce\(new\.body, ''\) \|\| ' ' \|\| coalesce\(new\.attachment_alt, ''\)\) then/);
  assert.doesNotMatch(activeAllRoleLinkGuard, /if not v_is_staff and private\.keruv_text_has_external_link/);
  assert.match(urlSchemePrecisionMigration, /https\?\|ftp\|tg\|discord\|signal\|steam\|intent/);
  assert.match(urlSchemePrecisionMigration, /\[a-z\]\{2,63\}/);
  assert.match(urlSchemePrecisionMigration, /mailto\|tel/);
});

test("KÉRUV blocks unprefixed global phone numbers but preserves years and short math answers", () => {
  assert.match(allRoleLinkPhoneMigration, /\{9,14\}/);
  assert.match(allRoleLinkPhoneMigration, /whatsapp\|wa\\\.me\|wsp\|telefono/i);
  assert.match(allRoleLinkPhoneMigration, /KERUV_PHONE_NUMBER/);
  assert.match(allRoleLinkPhoneMigration, /Years and short numeric answers/);
});

test("KÉRUV sends ambiguous double-meaning candidates to Gemini and correctly detects Unicode scripts", () => {
  assert.match(keruvGemini, /NON_LATIN_SCRIPT_PATTERN/);
  assert.match(keruvGemini, /DOUBLE_MEANING_CANDIDATE_PATTERN/);
  assert.match(keruvGemini, /DOUBLE_MEANING_CANDIDATE_PATTERN\.test\(body\)/);
  assert.match(keruvGemini, /Detecta albures, chistes de doble sentido/);
  assert.match(keruvGemini, /No confundas por sí solos coloquialismos neutrales/);
});


test("KÉRUV blocked attempts create a shared Rafael warning and count toward the existing escalation", () => {
  assert.ok(sharedBlockedAttemptsMigration.includes("create or replace function private.keruv_record_blocked_attempt("));
  assert.match(sharedBlockedAttemptsMigration, /register_keruv_blocked_attempt/);
  assert.ok(sharedBlockedAttemptsMigration.includes("grant execute on function public.register_keruv_blocked_attempt(uuid,uuid,uuid,text,text)"));
  assert.ok(sharedBlockedAttemptsMigration.includes("to service_role;"));
  assert.match(sharedBlockedAttemptsMigration, /link_sharing/);
  assert.match(sharedBlockedAttemptsMigration, /private_information/);
  assert.match(sharedBlockedAttemptsMigration, /community_guardian_warning_events/);
  assert.match(sharedBlockedAttemptsMigration, /keruv_apply_rafael_escalation/);
  assert.ok(sharedBlockedAttemptsMigration.includes("insert into public.community_bot_messages"));
});

test("KÉRUV notices retain the exact blocked-attempt source id for the chat API", () => {
  assert.match(blockNoticeMetadataMigration, /source_message_id/);
  assert.match(blockNoticeMetadataMigration, /target_user_id/);
  assert.match(blockNoticeMetadataMigration, /protection_adult_content/);
  assert.match(blockNoticeMetadataMigration, /protection_vulgarity/);
});

test("Text API connects KÉRUV Gemini and database blocks to Rafael's shared warning ledger", () => {
  assert.match(messagesRoute, /randomUUID/);
  assert.match(messagesRoute, /register_keruv_blocked_attempt/);
  assert.ok(messagesRoute.includes("source_message_id: insertPayload.id"));
  assert.match(messagesRoute, /mapKeruvWarningCategory/);
});

test("Image API connects KÉRUV blocks to the shared ledger and deletes rejected uploads", () => {
  assert.match(attachmentsRoute, /randomUUID/);
  assert.match(attachmentsRoute, /register_keruv_blocked_attempt/);
  assert.match(attachmentsRoute, /source_message_id: attemptId/);
  assert.ok(attachmentsRoute.includes(".remove([storagePath])"));
  assert.match(attachmentsRoute, /mapKeruvWarningCategory/);
});


test("KÉRUV and Rafael preserve harassment and hate-speech categories in the shared warning ledger", () => {
  assert.match(fullConductCategoriesMigration, /'harassment','hate_speech'/);
  assert.match(fullConductCategoriesMigration, /community_guardian_warning_events_category_check/);
  assert.match(fullConductCategoriesMigration, /community_guardian_review_queue_category_check/);
  assert.match(fullConductCategoriesMigration, /p_category not in/);
});

test("Threats are marked high severity and sent to human review instead of automatic timeout", () => {
  assert.match(fullConductCategoriesMigration, /p_category = 'threat' then 'high'/);
  assert.match(fullConductCategoriesMigration, /RAFAEL · Amenaza remitida a revisión humana/);
  assert.match(fullConductCategoriesMigration, /review_queue/);
  assert.match(fullConductCategoriesMigration, /No se aplicó un silencio automático/);
  assert.ok(!fullConductCategoriesMigration.includes("v_severity = 'high' and v_warning_count >= 3"));
});

test("Rafael and KÉRUV retain threat, harassment and hate-speech classifications from Gemini", () => {
  assert.match(messagesRoute, /category === "threat"\) return "threat"/);
  assert.match(messagesRoute, /category === "harassment"\) return "harassment"/);
  assert.match(messagesRoute, /category === "hate_speech"\) return "hate_speech"/);
  assert.match(attachmentsRoute, /category === "threat"\) return "threat"/);
  assert.match(attachmentsRoute, /category === "harassment"\) return "harassment"/);
  assert.match(attachmentsRoute, /category === "hate_speech"\) return "hate_speech"/);
});
