import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [keruvHardening, keruvMentionGuard, guardianHardening] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261201231000_guardian_moderation_hardening.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201232000_keruv_mass_mention_and_status.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201231000_guardian_moderation_hardening.sql", import.meta.url), "utf8"),
]);

testCase("KÉRUV normalizes common disguised URLs and blocks known redirectors and IP literals", () => {
  assert.match(keruvHardening, /h\[\[:space:\]\]\*x\[\[:space:\]\]\*x\[\[:space:\]\]\*p/);
  assert.match(keruvHardening, /https\|ftp/);
  assert.match(keruvHardening, /example/);
  assert.match(keruvHardening, /bit\\.ly/);
  assert.match(keruvHardening, /tinyurl\\.com/);
  assert.match(keruvHardening, /\[0-9\]\{1,3\}\\\./);
  assert.match(keruvHardening, /KERUV_SUSPICIOUS_LINK/);
});

testCase("KÉRUV protects public profile status and biography as well as chat messages", () => {
  assert.match(keruvHardening, /private\.keruv_guard_community_profile\(\)/);
  assert.match(keruvHardening, /community_member_profiles_keruv_guard/);
  assert.match(keruvHardening, /new\.status_text/);
  assert.match(keruvHardening, /new\.about/);
  assert.match(keruvHardening, /KERUV_EXTERNAL_PROFILE_LINK/);
});

testCase("KÉRUV compares normalized messages and repeated fragments, preserving the existing rate limit", () => {
  assert.match(keruvHardening, /private\.keruv_normalize_chat_content\(previous_message\.body\)/);
  assert.match(keruvHardening, /interval '12 seconds'/);
  assert.match(keruvHardening, /having count\(\) >= 3/);
  assert.match(keruvMentionGuard, /community_messages_rate_limit/);
});

testCase("KÉRUV limits distinct direct mentions in one message without counting duplicate pings", () => {
  assert.match(keruvMentionGuard, /count\(distinct mention\[1\]\)/);
  assert.match(keruvMentionGuard, /v_unique_mentions > 5/);
  assert.match(keruvMentionGuard, /KERUV_MASS_MENTION/);
  assert.match(keruvMentionGuard, /mass_mention_guard_active/);
});

testCase("Rafael classifies threats and doxxing for immediate human review, never automatic punishment", () => {
  assert.match(guardianHardening, /private\.rafael_classify_community_message\(p_text text\)/);
  assert.match(guardianHardening, /voy a publicar tus datos/);
  assert.match(guardianHardening, /se donde vives/);
  assert.match(guardianHardening, /te voy a asesinar/);
  assert.match(guardianHardening, /v_severity = 'high'/);
  assert.match(guardianHardening, /Amenaza remitida a revisión humana/);
  assert.match(guardianHardening, /No se aplicó un baneo automático/);
  assert.doesNotMatch(guardianHardening, /moderate_community_member\s*\(/i);
});

testCase("Rafael normalizes evasion and preserves explicit educational/reporting exclusions", () => {
  assert.match(guardianHardening, /translate\(v_body, 'аеорсхіјӏ', 'aeopcxijl'\)/);
  assert.match(guardianHardening, /'1', 'i'/);
  assert.match(guardianHardening, /'3', 'e'/);
  assert.match(guardianHardening, /la palabra/);
  assert.match(guardianHardening, /estoy reportando/);
  assert.match(guardianHardening, /me insulto/);
  assert.match(guardianHardening, /community_guardian_review_queue_warning_count_check/);
  assert.match(guardianHardening, /greatest\(v_warning_count, 1\)/);
});
