import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [keruvHardening, keruvMentionGuard, keruvStatusMigration, queuePrivilegesMigration, guardianServiceRoleMigration, keruvInsultMigration, keruvContextFallbackMigration, keruvContextFallbackFix, keruvGemini, communityPage, communityGlobalCss] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261201231000_guardian_moderation_hardening.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261201232000_keruv_mass_mention_and_status.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261201233000_keruv_security_status_accuracy.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261201234000_rafael_review_queue_least_privilege.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261203000107_fix_guardian_service_role_claim_checks.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261205162204_keruv_common_spanish_personal_insults.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261205162302_keruv_contextual_insult_fallback.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261205162323_keruv_contextual_insult_fallback_fix.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/community/keruv-gemini.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/globals.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

testCase("KÉRUV normalizes common disguised URLs and blocks known redirectors and IP literals", () => {
  assert.match(keruvHardening, /h\[\[:space:\]\]\*x\[\[:space:\]\]\*x\[\[:space:\]\]\*p/);
  assert.match(keruvHardening, /https\?\|ftp/);
  assert.match(keruvHardening, /bit\\.ly/);
  assert.match(keruvHardening, /tinyurl\\.com/);
  assert.match(keruvHardening, /\[0-9\]\{1,3\}\\\./);
  assert.match(keruvHardening, /KERUV_SUSPICIOUS_LINK/);
});

testCase("KÉRUV protects profile biographies and statuses", () => {
  assert.match(keruvHardening, /private\.keruv_guard_community_profile\(\)/);
  assert.match(keruvHardening, /community_member_profiles_keruv_guard/);
  assert.match(keruvHardening, /new\.status_text/);
  assert.match(keruvHardening, /new\.about/);
  assert.match(keruvHardening, /KERUV_EXTERNAL_PROFILE_LINK/);
});

testCase("KÉRUV detects normalized duplicate messages and repeated fragments", () => {
  assert.match(keruvHardening, /private\.keruv_normalize_chat_content\(previous_message\.body\)/);
  assert.match(keruvHardening, /interval '12 seconds'/);
  assert.match(keruvHardening, /having count\(\*\) >= 3/);
  assert.match(keruvHardening, /community_messages_keruv_repeated_content/);
});

testCase("KÉRUV limits distinct direct mentions without double-counting repeated targets", () => {
  assert.match(keruvMentionGuard, /count\(distinct mention\[1\]\)/);
  assert.match(keruvMentionGuard, /v_unique_mentions > 5/);
  assert.match(keruvMentionGuard, /KERUV_MASS_MENTION/);
  assert.match(keruvMentionGuard, /mass_mention_guard_active/);
});

testCase("Rafael sends threats and doxxing to human review immediately, never auto-bans", () => {
  assert.match(keruvHardening, /private\.rafael_classify_community_message\(p_text text\)/);
  assert.match(keruvHardening, /voy a publicar tus datos/);
  assert.match(keruvHardening, /se donde vives/);
  assert.match(keruvHardening, /te voy a asesinar/);
  assert.match(keruvHardening, /if v_severity = 'high'/);
  assert.match(keruvHardening, /Amenaza remitida a revisión humana/);
  assert.match(keruvHardening, /No se aplicó un baneo automático/);
  assert.doesNotMatch(keruvHardening, /moderate_community_member\s*\(/i);
});

testCase("Rafael normalizes common evasions and excludes reporting/educational messages", () => {
  assert.match(keruvHardening, /translate\(v_body, 'аеорсхіјӏ', 'aeopcxijl'\)/);
  assert.match(keruvHardening, /'1', 'i'/);
  assert.match(keruvHardening, /'3', 'e'/);
  assert.match(keruvHardening, /la palabra/);
  assert.match(keruvHardening, /estoy reportando/);
  assert.match(keruvHardening, /me insulto/);
  assert.match(keruvHardening, /community_guardian_review_queue_warning_count_check/);
  assert.match(keruvHardening, /greatest\(v_warning_count, 1\)/);
});

testCase("KÉRUV status flags inspect active guard implementation instead of helper existence", () => {
  assert.match(keruvStatusMigration, /pg_get_functiondef\('private\.keruv_guard_community_message\(\)'::regprocedure\)/);
  assert.match(keruvStatusMigration, /position\('v_unique_mentions' in v_guard_definition\)/);
  assert.match(keruvStatusMigration, /position\('12 seconds' in v_guard_definition\)/);
});

testCase("Rafael warning and review tables have no direct grants to API roles", () => {
  assert.match(queuePrivilegesMigration, /revoke all on table private\.community_guardian_review_queue[\s\S]*?from public, anon, authenticated, service_role/);
  assert.match(queuePrivilegesMigration, /revoke all on table private\.community_guardian_warning_events[\s\S]*?from public, anon, authenticated, service_role/);
});


testCase("KÉRUV and RAFAEL server RPCs accept the signed service_role JWT claim", () => {
  for (const signature of [
    "public.consume_keruv_gemini_budget()",
    "public.consume_rafael_gemini_budget()",
    "public.moderate_community_meeting_message(uuid,uuid,uuid,text)",
    "public.record_community_meeting_moderation_attempt(uuid,uuid,uuid,text,text)",
    "public.register_keruv_blocked_attempt(uuid,uuid,uuid,text,text)",
    "public.register_rafael_gemini_signal(uuid,uuid,uuid,text,text,numeric)",
    "public.register_rafael_meeting_gemini_signal(uuid,uuid,uuid,uuid,text,text)",
  ]) {
    assert.ok(guardianServiceRoleMigration.includes(signature), "Missing service-role migration target: " + signature);
  }
  assert.match(guardianServiceRoleMigration, /auth\.jwt\(\) ->> ''role''/);
  assert.match(guardianServiceRoleMigration, /current_setting\(''request\.jwt\.claim\.role''/);
  assert.match(guardianServiceRoleMigration, /pg_get_functiondef\(v_function\)/);
  assert.match(guardianServiceRoleMigration, /strpos\(v_definition, v_old_guard\)/);
});


testCase("KÉRUV routes Spanish personal-insult candidates through Gemini and keeps a local fallback", () => {
  assert.match(keruvGemini, /idiot\[oa\]s\?/);
  assert.match(keruvGemini, /lidiot\[oa\]s\?/);
  assert.match(keruvGemini, /imb\[eé\]cil/);
  assert.match(keruvGemini, /insultos? como idiota, lidiota, imbécil, estúpido/i);
  assert.match(keruvInsultMigration, /l\?idiot\[ao\]s\?/);
  assert.match(keruvContextFallbackMigration, /Contextual\/quoted mentions are left to Gemini/);
  assert.match(keruvContextFallbackFix, /\(un \|una \)/);
  assert.match(keruvContextFallbackFix, /te comportas como\|te crees/);
});

testCase("Community chat omits the red Rafael warning pill and keeps @mentions readable in light mode", () => {
  assert.doesNotMatch(communityPage, /community-chat-rafael-warning-pill/);
  assert.doesNotMatch(communityPage, /aria-label="Alerta de convivencia"/);
  assert.match(communityGlobalCss, /data-community-surface="light"[\s\S]*?community-chat-mention/);
  assert.match(communityGlobalCss, /-webkit-text-fill-color: #56327f !important/);
  assert.match(communityGlobalCss, /community-chat-mention-self/);
});
