import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [adapter, messagesRoute, attachmentsRoute, migration, envExample, deleteAndKeruvMigration, immediateGuardMigration, confidenceMigration, rafaelCategoriesMigration, rafaelNoticeMetadataMigration] = await Promise.all([
  readFile(new URL("../lib/community/rafael-gemini.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202001222_rafael_gemini_contextual_moderation.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../.env.example", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202024122_20261202033000_rafael_gemini_deletion_keruv_categories.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202035009_rafael_immediate_vulgarity_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202035017_rafael_gemini_confidence_alignment.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202144237_rafael_preserve_moderation_categories.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202144351_rafael_gemini_notice_source_metadata.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);

testCase("Rafael uses Gemini Flash-Lite as a classifier, never as a conversational bot", () => {
  assert.match(adapter, /gemini-3\.1-flash-lite/);
  assert.match(adapter, /No eres un chatbot/);
  assert.match(adapter, /Nunca respondas al mensaje/);
  assert.match(adapter, /Rafael dame la hora/);
  assert.match(adapter, /violation/);
  assert.doesNotMatch(adapter, /GoogleGenAI/);
  assert.doesNotMatch(adapter, /Nemotron|LLM7/i);
});

testCase("Gemini evaluates sexual harassment with context and protects educational vocabulary", () => {
  assert.match(adapter, /sexual_harassment/);
  assert.match(adapter, /secuencia reciente del mismo autor/i);
  assert.match(adapter, /clase de Biología/i);
  assert.match(adapter, /recent_messages_from_same_author_in_this_channel/);
  assert.match(adapter, /MAX_CONTEXT_MESSAGES = 6/);
  assert.match(adapter, /CONTEXT_WINDOW_MINUTES = 5/);
  assert.match(migration, /muestren sus tetas/);
  assert.match(migration, /me encanta reventar panochas/);
  assert.match(migration, /v_recent_sexual_term_count >= 3/);
  assert.match(migration, /'general', 'memes', 'noticias', 'logros', 'eventos', 'anuncios-de-clases'/);
  assert.doesNotMatch(migration, /v_channel_slug in \([^)]*ciencias-naturales/);
});

testCase("Gemini is gated by the verified Free Tier, privacy approval and hard request budgets", () => {
  assert.match(adapter, /PEAKSCORE_RAFAEL_GEMINI_ENABLED === "true"/);
  assert.match(adapter, /PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED === "true"/);
  assert.match(adapter, /PEAKSCORE_GEMINI_DATA_USE_APPROVED === "true"/);
  assert.match(adapter, /RAFAEL_GEMINI_MODEL/);
  assert.match(adapter, /AbortSignal\.timeout\(REQUEST_TIMEOUT_MS\)/);
  assert.match(adapter, /One direct request, no SDK retry loop/);
  assert.match(migration, /request_count < 10/);
  assert.match(migration, /request_count < 400/);
  assert.match(migration, /consume_rafael_gemini_budget/);
  assert.match(envExample, /PEAKSCORE_RAFAEL_GEMINI_ENABLED=false/);
  assert.match(envExample, /PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED=false/);
  assert.match(envExample, /PEAKSCORE_GEMINI_DATA_USE_APPROVED=false/);
  assert.match(envExample, /RAFAEL_GEMINI_MODEL=gemini-3.1-flash-lite/);
  assert.doesNotMatch(envExample, /PEAKSCORE_RAFAEL_NEMOTRON_ENABLED|LLM7_NEMOTRON_MODEL|LLM7_API_TOKEN/i);
});

testCase("Chat and image messages are sent before contextual Gemini classification starts", () => {
  assert.match(messagesRoute, /after\(\(\) => registerRafaelGeminiSignal\(/);
  assert.ok(messagesRoute.indexOf(".insert(insertPayload)") < messagesRoute.indexOf("after(() => registerRafaelGeminiSignal"));
  assert.match(attachmentsRoute, /after\(\(\) => registerRafaelGeminiSignal\(/);
  assert.ok(attachmentsRoute.indexOf('const { data: message, error: insertError }') < attachmentsRoute.indexOf("after(() => registerRafaelGeminiSignal"));
});

testCase("Gemini signals are private, short-lived, single-use and bound to the exact message", () => {
  assert.match(migration, /create table if not exists private\.community_guardian_gemini_signals/);
  assert.match(migration, /expires_at timestamptz not null default \(clock_timestamp\(\) \+ interval '3 minutes'\)/);
  assert.match(migration, /md5\(message\.body\) = new\.body_hash/);
  assert.match(migration, /message\.author_id = new\.user_id/);
  assert.match(migration, /message\.channel_id = new\.channel_id/);
  assert.match(migration, /register_rafael_gemini_signal/);
  assert.match(migration, /after insert on private\.community_guardian_gemini_signals/);
  assert.match(migration, /to service_role/);
  assert.match(migration, /confidence >= 0\.820/);
  assert.match(migration, /enable row level security/);
});

testCase("Rafael publishes ordinary warnings and keeps access sanctions under human control", () => {
  assert.match(migration, /insert into public\.community_bot_messages/);
  assert.match(migration, /'rafael'/);
  assert.match(migration, /'warning_' \|\| v_category/);
  assert.match(migration, /insert into private\.community_guardian_warning_events/);
  assert.match(migration, /insert into private\.community_guardian_review_queue/);
  assert.match(migration, /interval '30 days'/);
  assert.match(migration, /No se aplicó un baneo automático|RAFAEL no aplica baneos automáticamente/);
  assert.doesNotMatch(migration, /moderate_community_member\s*\(/i);
  assert.doesNotMatch(migration, /p_action\s*:=\s*['"](?:ban|kick|timeout)/i);
});

testCase("Gemini contextual warnings use the same KÉRUV three-strike escalation pipeline", async () => {
  const escalationMigration = await readFile(new URL("../supabase/migrations/20261202010133_rafael_keruv_escalation.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  assert.match(escalationMigration, /private\.keruv_apply_rafael_escalation/);
  assert.match(escalationMigration, /v_message\.author_id, v_message\.channel_id, v_message\.id, v_category/);
  assert.match(escalationMigration, /RAFAEL confirmó la reincidencia y entregó el caso a KÉRUV/);
});
  
testCase("Gemini receives novel insults through directed-language and short-message context, not only a closed word list", () => {
  assert.match(adapter, /hasDirectedAttackShape/);
  assert.match(adapter, /recentShortMessages >= 3/);
  assert.match(adapter, /regionalismos colombianos y latinoamericanos/);
  assert.match(adapter, /no dependas de una lista cerrada/);
  assert.match(adapter, /"culo"/);
});

testCase("Every Gemini request consumes the server-side free-tier budget before external inference", () => {
  const budgetCall = adapter.indexOf("if (!(await consumeGeminiBudget())) return;");
  const modelCall = adapter.indexOf("const classification = await requestClassification");
  assert.ok(budgetCall >= 0 && modelCall > budgetCall);
});
  
testCase("Every eligible message reaches Gemini without a closed-dictionary prefilter", () => {
  const start = adapter.indexOf("export async function registerRafaelGeminiSignal");
  const end = adapter.indexOf("\n}", start);
  const pipeline = adapter.slice(start, end);
  assert.match(pipeline, /consumeGeminiBudget\(\)/);
  assert.match(pipeline, /requestClassification\(input, recentMessages, candidateHint\)/);
  assert.doesNotMatch(pipeline, /if \(!hasModerationCandidate/);
  assert.ok(pipeline.indexOf("consumeGeminiBudget") < pipeline.indexOf("requestClassification"));
});

testCase("Gemini profanity and explicit sexual or illegal content use contextual categories", () => {
  assert.match(adapter, /grosería u obscenidad explícita aunque aparezca una sola vez/);
  assert.match(adapter, /Marca vulgarity cuando el mensaje actual use groserías/);
  assert.match(adapter, /Marca illegal_activity cuando el mensaje promueva/);
  assert.match(adapter, /0\.76/);
});

testCase("Gemini-confirmed violations are removed and KÉRUV accepts new moderation categories", () => {
  assert.match(deleteAndKeruvMigration, /delete from public\.community_messages where id = v_message\.id/);
  assert.match(deleteAndKeruvMigration, /p_category not in \([^)]*vulgarity[^)]*illegal_activity/);
  assert.match(deleteAndKeruvMigration, /when 'vulgarity' then 'lenguaje vulgar u obsceno'/);
  assert.match(deleteAndKeruvMigration, /when 'illegal_activity' then 'promoción de actividad ilícita'/);
});


testCase("Rafael catches explicit vulgarity and plurals before chat messages can remain public", () => {
  assert.match(immediateGuardMigration, /community_guardian_review_queue_category_check/);
  assert.match(immediateGuardMigration, /'culos','verga','vergas'/);
  assert.match(immediateGuardMigration, /'vagina','vaginas','vulva','vulvas'/);
  assert.match(immediateGuardMigration, /Expresión vulgar u obscena aislada/);
  assert.match(immediateGuardMigration, /delete from public\.community_messages where id = new\.id/);
});

testCase("Gemini candidate scanning handles short messages, word boundaries and Spanish plurals", () => {
  assert.ok(adapter.includes(String.raw`normalized.split(/\s+/)`));
  assert.ok(adapter.includes('variants.push(normalizedToken + "s")'));
  assert.ok(adapter.includes(String.raw`/\b(?:eres|sos|pareces`));
  assert.match(adapter, /CONFIDENCE_THRESHOLD = 0\.76/);
});

testCase("Gemini confidence acceptance matches the database's 0.76 threshold", () => {
  assert.match(confidenceMigration, /confidence >= 0\.760/);
  assert.match(confidenceMigration, /p_confidence < 0\.760/);
});


testCase("Rafael identifies double-meaning jokes, sexual innuendo and split-word evasion", () => {
  assert.match(adapter, /Detecta también albures, dobles sentidos/);
  assert.match(adapter, /Combina los últimos mensajes del mismo autor/);
  assert.match(adapter, /palabras partidas/);
  assert.match(adapter, /"vibra", "dores", "gieron"/);
  assert.match(adapter, /"albur", "doble sentido"/);
  assert.match(adapter, /No sanciones palabras neutrales aisladas como vato, loco o vibra/);
});


testCase("Rafael Gemini processor preserves harassment and hate-speech categories", () => {
  assert.match(rafaelCategoriesMigration, /new\.category = 'harassment' then 'harassment'/);
  assert.match(rafaelCategoriesMigration, /new\.category = 'hate_speech' then 'hate_speech'/);
  assert.match(rafaelCategoriesMigration, /when v_category = 'threat' then 'high'/);
});


testCase("Rafael Gemini warning carries the exact source message and member ids", () => {
  assert.match(rafaelNoticeMetadataMigration, /'source_message_id', v_message\.id::text/);
  assert.match(rafaelNoticeMetadataMigration, /'target_user_id', v_message\.author_id::text/);
  assert.match(rafaelNoticeMetadataMigration, /'category', v_category/);
});
