import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [adapter, messagesRoute, attachmentsRoute, signalMigration, envExample] = await Promise.all([
  readFile(new URL("../lib/community/rafael-nemotron.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201232700_rafael_nemotron_contextual_signals.sql", import.meta.url), "utf8"),
  readFile(new URL("../.env.example", import.meta.url), "utf8"),
]);

testCase("Rafael uses Nemotron only as a classifier, never as a conversational bot", () => {
  assert.match(adapter, /Eres un clasificador de convivencia/);
  assert.match(adapter, /NO eres un chatbot/);
  assert.match(adapter, /Nunca respondas al mensaje/);
  assert.match(adapter, /Rafael dame la hora/);
  assert.match(adapter, /violation/);
  assert.doesNotMatch(adapter, /return\s+content\s*;/);
});

testCase("Nemotron is candidate-gated, confidence-gated, time-bounded and fail-open", () => {
  assert.match(adapter, /hasModerationCandidate\(body\)/);
  assert.match(adapter, /CONFIDENCE_THRESHOLD = 0\.92/);
  assert.match(adapter, /AbortSignal\.timeout\(REQUEST_TIMEOUT_MS\)/);
  assert.match(adapter, /VERIFIED_FREE_NEMOTRON_MODELS/);
  assert.match(adapter, /PEAKSCORE_LLM7_FREE_TIER_CONFIRMED === "true"/);
  assert.match(adapter, /PEAKSCORE_LLM7_DATA_USE_APPROVED === "true"/);
  assert.match(adapter, /PEAKSCORE_RAFAEL_NEMOTRON_ENABLED === "true"/);
  assert.match(adapter, /must never prevent a community message/);
  assert.match(adapter, /const VERIFIED_FREE_NEMOTRON_MODELS = new Set<string>\(\[\]\)/);
});

testCase("Chat and image-caption moderation runs after the HTTP response", () => {
  assert.match(messagesRoute, /after\(\(\) => registerRafaelNemotronSignal\(/);
  assert.ok(messagesRoute.indexOf(".insert(insertPayload)") < messagesRoute.indexOf("after(() => registerRafaelNemotronSignal"));
  assert.match(attachmentsRoute, /after\(\(\) => registerRafaelNemotronSignal\(/);
  assert.ok(attachmentsRoute.indexOf('const { data: message, error: insertError }') < attachmentsRoute.indexOf("after(() => registerRafaelNemotronSignal"));
});

testCase("AI signals are private, short-lived and cryptographically bound to the original message", () => {
  assert.match(signalMigration, /create table if not exists private\.community_guardian_ai_signals/);
  assert.match(signalMigration, /expires_at timestamptz not null default \(clock_timestamp\(\) \+ interval '3 minutes'\)/);
  assert.match(signalMigration, /md5\(message\.body\) = new\.body_hash/);
  assert.match(signalMigration, /message\.author_id = new\.user_id/);
  assert.match(signalMigration, /message\.channel_id = new\.channel_id/);
  assert.match(signalMigration, /delete from private\.community_guardian_ai_signals\s+where message_id = new\.message_id/);
  assert.match(signalMigration, /after insert on private\.community_guardian_ai_signals/);
  assert.match(signalMigration, /message\.id = new\.message_id/);
  assert.match(signalMigration, /request\.jwt\.claim\.role/);
  assert.match(signalMigration, /to service_role/);
  assert.match(signalMigration, /confidence >= 0\.920/);
});

testCase("Nemotron findings become ordinary Rafael chat warnings and reuse the existing human-review process", () => {
  assert.match(signalMigration, /insert into public\.community_bot_messages/);
  assert.match(signalMigration, /'rafael'/);
  assert.match(signalMigration, /'warning_' \|\| v_category/);
  assert.match(signalMigration, /insert into private\.community_guardian_warning_events/);
  assert.match(signalMigration, /insert into private\.community_guardian_review_queue/);
  assert.match(signalMigration, /interval '30 days'/);
  assert.match(signalMigration, /RAFAEL no aplica baneos automáticamente/);
  assert.doesNotMatch(signalMigration, /moderate_community_member\s*\(/i);
  assert.doesNotMatch(signalMigration, /p_action\s*:=\s*['"](?:ban|kick|timeout)/i);
});

testCase("The Nemotron integration stays disabled until a verified free offer and explicit privacy approval exist", () => {
  assert.match(envExample, /PEAKSCORE_RAFAEL_NEMOTRON_ENABLED=false/);
  assert.match(envExample, /PEAKSCORE_LLM7_FREE_TIER_CONFIRMED=false/);
  assert.match(envExample, /PEAKSCORE_LLM7_DATA_USE_APPROVED=false/);
  assert.match(envExample, /LLM7_API_TOKEN=/);
});
