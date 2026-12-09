#!/usr/bin/env node
/**
 * OmegaX local doctor: checks the keys in .env.local against the real
 * providers and tells you, in Spanish, exactly what to fix.
 *
 *   npm run doctor:omegax
 *
 * Read-only: it never prints secrets, never edits files and never calls a
 * paid endpoint. The only inference-budget touch is an optional 1-Neuron
 * reservation in your own Supabase table to confirm the migration exists.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
// Same precedence as `next dev`: later files win.
const files = [".env", ".env.development", ".env.local", ".env.development.local"];
const env = {};
const loaded = [];
for (const file of files) {
  const path = resolve(root, file);
  if (!existsSync(path)) continue;
  loaded.push(file);
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    env[match[1]] = value;
  }
}

let problems = 0;
const ok = (message) => console.log("  ✅ " + message);
const warn = (message) => console.log("  ⚠️  " + message);
const bad = (message, fix) => { problems += 1; console.log("  ❌ " + message + (fix ? "\n     → " + fix : "")); };
const mask = (value) => !value ? "(vacío)" : value.length <= 8 ? "••••" : value.slice(0, 4) + "…" + value.slice(-4) + ` (${value.length} caracteres)`;
const clean = (value) => (value ?? "").trim().replace(/^(?:authorization:\s*)?bearer\s+/i, "").trim();

async function getJson(url, init = {}) {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
    const body = await response.json().catch(() => null);
    return { status: response.status, body };
  } catch (error) {
    return { status: 0, body: null, error: error instanceof Error ? error.message : String(error) };
  }
}

console.log("\nOmegaX · diagnóstico local\n");
if (!loaded.length) {
  bad("No encontré .env.local en " + root, "Ejecuta este comando desde la carpeta del proyecto (donde está package.json) y crea .env.local copiando .env.example.");
  process.exit(1);
}
console.log("Archivos leídos: " + loaded.join(", ") + "\n");

// ── Cloudflare Workers AI ────────────────────────────────────────────────
console.log("Cloudflare Workers AI (tutor, transcripción e imágenes)");
const rawAccount = clean(env.CLOUDFLARE_ACCOUNT_ID);
const accountId = (rawAccount.match(/(?:^|[^a-f0-9])([a-f0-9]{32})(?:[^a-f0-9]|$)/i)?.[1] ?? rawAccount).toLowerCase();
const token = clean(env.CLOUDFLARE_API_TOKEN);
let cloudflareReady = false;

if (env.PEAKSCORE_CLOUDFLARE_FREE_TIER_CONFIRMED !== "true") {
  bad("PEAKSCORE_CLOUDFLARE_FREE_TIER_CONFIRMED no es true.", "Si tu cuenta está en Workers Free, pon PEAKSCORE_CLOUDFLARE_FREE_TIER_CONFIRMED=true en .env.local.");
} else ok("Confirmación de plan gratuito activada.");

if (!/^[a-f0-9]{32}$/.test(accountId)) {
  bad("CLOUDFLARE_ACCOUNT_ID no es un ID de cuenta válido (32 caracteres hex).", "Cópialo de dash.cloudflare.com → Workers AI → 'Use REST API', o de la URL del panel (dash.cloudflare.com/<ID>/...).");
} else ok("CLOUDFLARE_ACCOUNT_ID con formato correcto: " + accountId.slice(0, 6) + "…");

if (!token) {
  bad("CLOUDFLARE_API_TOKEN está vacío.");
} else if (/^[a-f0-9]{37}$/i.test(token)) {
  bad("CLOUDFLARE_API_TOKEN parece la 'Global API Key' (37 caracteres hex), no un API Token.", "Crea un API Token con la plantilla 'Workers AI' (dash.cloudflare.com → perfil → API Tokens → Create Token) y pégalo aquí.");
} else {
  ok("Token presente: " + mask(token));
  const headers = { Authorization: "Bearer " + token };
  // User-owned tokens verify here; account-owned tokens verify under the account.
  let verify = await getJson("https://api.cloudflare.com/client/v4/user/tokens/verify", { headers });
  let tokenKind = "de usuario";
  if (verify.body?.success !== true && /^[a-f0-9]{32}$/.test(accountId)) {
    const accountVerify = await getJson(`https://api.cloudflare.com/client/v4/accounts/${accountId}/tokens/verify`, { headers });
    if (accountVerify.body?.success === true) { verify = accountVerify; tokenKind = "de cuenta"; }
  }
  if (verify.status === 0) {
    bad("No pude conectar con api.cloudflare.com: " + verify.error, "Revisa tu internet, VPN o antivirus.");
  } else if (verify.body?.success !== true || verify.body?.result?.status !== "active") {
    const code = verify.body?.errors?.[0]?.code;
    bad(`Cloudflare no reconoce este token (código ${code ?? verify.status}).`, "El token está mal copiado, fue borrado o expiró. Crea uno nuevo con la plantilla 'Workers AI' y reemplázalo completo.");
  } else {
    ok(`Token activo (token ${tokenKind}).`);
    if (tokenKind === "de usuario") {
      const accounts = await getJson("https://api.cloudflare.com/client/v4/accounts?per_page=50", { headers });
      const ids = Array.isArray(accounts.body?.result) ? accounts.body.result.map((account) => String(account.id).toLowerCase()) : [];
      if (ids.length && /^[a-f0-9]{32}$/.test(accountId) && !ids.includes(accountId)) {
        bad("El token pertenece a otra cuenta: no puede ver la cuenta de CLOUDFLARE_ACCOUNT_ID. Esta es la causa típica del error 10000.",
          "Usa uno de estos IDs de cuenta a los que sí tiene acceso: " + accounts.body.result.map((account) => `${account.id} (${account.name})`).join(", "));
      }
    }
    if (/^[a-f0-9]{32}$/.test(accountId)) {
      // Listing models is free: it proves Workers AI permission without spending Neurons.
      const models = await getJson(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/models/search?per_page=1`, { headers });
      if (models.body?.success === true) {
        ok("El token tiene permiso de Workers AI en esa cuenta.");
        cloudflareReady = true;
        // The models this code calls must still be in the catalog (a retired
        // model answers 5028 at inference time). Searching is free: no Neurons.
        const required = [
          ["@cf/google/gemma-4-26b-a4b-it", "texto de la clase (Gemma 4)"],
          ["@cf/black-forest-labs/flux-2-klein-4b", "imágenes (FLUX.2 Klein 4B)"],
          ["@cf/openai/whisper-large-v3-turbo", "transcripción de voz"],
        ];
        for (const [model, purpose] of required) {
          const search = await getJson(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/models/search?search=${encodeURIComponent(model.split("/").pop())}&per_page=20`, { headers });
          const found = Array.isArray(search.body?.result) && search.body.result.some((item) => item?.name === model);
          if (found) ok(`Modelo disponible en el catálogo: ${model} (${purpose}).`);
          else bad(`No encontré ${model} en el catálogo de Workers AI (${purpose}; HTTP ${search.status}).`,
            "Puede estar retirado (error 5028) o no estar disponible para la cuenta. No lo cambies a ciegas: revisa developers.cloudflare.com/workers-ai/models y elige un modelo gratuito vigente.");
        }
      } else {
        const code = models.body?.errors?.[0]?.code;
        bad(`El token no tiene permiso de Workers AI en la cuenta ${accountId.slice(0, 6)}… (código ${code ?? models.status}).`,
          "Edita el token en Cloudflare y añade Account → Workers AI → Read y Edit para ESA cuenta (o créalo con la plantilla 'Workers AI'). Luego reinicia npm run dev.");
      }
    }
  }
}

// ── Supabase (budget guard) ──────────────────────────────────────────────
console.log("\nSupabase (control diario gratuito de Neurons)");
const supabaseUrl = (env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/$/, "");
const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SECRET_KEY ?? "").trim();
if (!supabaseUrl || !serviceKey) {
  bad("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.", "Sin ellas OmegaX no puede reservar presupuesto y se detiene antes de llamar a Cloudflare.");
} else if (cloudflareReady) {
  const rpc = await getJson(supabaseUrl + "/rest/v1/rpc/orby_reserve_cloudflare_neuron_budget", {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
    body: JSON.stringify({ p_neurons: 1, p_daily_limit: 8000 }),
  });
  if (rpc.status === 200 && rpc.body && typeof rpc.body === "object") {
    ok(rpc.body.allowed === true ? "Control de presupuesto listo (se reservó 1 Neuron de prueba)." : "Control de presupuesto listo, pero el cupo diario interno ya se agotó hoy.");
  } else {
    bad(`La función orby_reserve_cloudflare_neuron_budget no respondió (HTTP ${rpc.status}).`, "Aplica las migraciones de supabase/migrations a tu proyecto (supabase db push) o revisa la service role key.");
  }
} else {
  ok("Variables presentes (la prueba de la función se hace cuando Cloudflare esté bien).");
}

// ── Gemini Live ──────────────────────────────────────────────────────────
console.log("\nGemini Live (voz en tiempo real con pizarra)");
const geminiKey = (env.GEMINI_API_KEY ?? "").trim();
if (!geminiKey) {
  bad("GEMINI_API_KEY está vacío.", "Créala en aistudio.google.com → Get API key.");
} else {
  const models = await getJson("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": geminiKey } });
  if (models.status === 200 && Array.isArray(models.body?.models)) {
    ok("GEMINI_API_KEY válida.");
    const live = models.body.models.filter((model) => Array.isArray(model.supportedGenerationMethods) && model.supportedGenerationMethods.includes("bidiGenerateContent"));
    if (live.length) ok("Modelos Live disponibles: " + live.slice(0, 3).map((model) => model.name.replace("models/", "")).join(", "));
    else warn("La clave no lista modelos Live (bidiGenerateContent); la llamada podría fallar.");
    // The Studdy-style class streams text from these models (first available wins).
    const textModels = models.body.models.map((model) => String(model.name).replace("models/", ""));
    const classModel = [env.OMEGAX_CLASS_MODEL, "gemini-3.5-flash-lite", "gemini-3.5-flash"].find((name) => name && textModels.includes(name));
    const ttsModels = textModels.filter((name) => /tts/i.test(name));
    // Real voice probe: the class voice must generate audio, or the browser voice takes over.
    const ttsModel = env.OMEGAX_CLASS_TTS_MODEL || "gemini-3.8-flash-lite-tts";
    const voice = env.OMEGAX_CLASS_VOICE || env.ORBY_LIVE_VOICE_NAME || "Despina";
    const tts = await getJson(`https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": geminiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "Hola, vamos con todo." }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
      }),
    });
    const hasAudio = Boolean(tts.body?.candidates?.[0]?.content?.parts?.some((part) => part.inlineData?.data));
    if (tts.status === 200 && hasAudio) ok(`Voz de la clase lista: ${voice} con ${ttsModel}.`);
    else bad(`La voz ${voice} (${ttsModel}) no generó audio (HTTP ${tts.status}): ${tts.body?.error?.message ?? "sin audio"}`,
      tts.status === 429 ? "Se agotó la cuota gratuita de voz por hoy: la clase usará la voz del navegador hasta que se reinicie." : "Revisa OMEGAX_CLASS_TTS_MODEL u OMEGAX_CLASS_VOICE; mientras tanto la clase usa la voz del navegador.");
    if (ttsModels.length) ok("Voces Gemini (TTS) disponibles: " + ttsModels.slice(0, 4).join(", ") + (env.OMEGAX_CLASS_TTS_MODEL ? " · fijada: " + env.OMEGAX_CLASS_TTS_MODEL : " · la clase elige la mejor automáticamente"));
    else warn("Tu clave no lista modelos TTS; la clase usará la voz del navegador.");
    if (classModel) {
      // A real tiny generation: proves the key can actually produce text (quota, region, terms).
      const probe = await getJson(`https://generativelanguage.googleapis.com/v1beta/models/${classModel}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": geminiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Responde solo: hola" }] }], generationConfig: { maxOutputTokens: 64, thinkingConfig: { thinkingLevel: "MINIMAL" } } }),
      });
      if (probe.status === 200) ok("Modelo de texto para la clase: " + classModel + " (generó texto de prueba).");
      else bad(`${classModel} no pudo generar texto (HTTP ${probe.status}): ${probe.body?.error?.message ?? "sin detalle"}`,
        probe.status === 429 ? "Cuota gratuita agotada por ahora; la clase usará Cloudflare." : "La clase usará Cloudflare mientras tanto.");
    }
    else warn("Tu clave no lista gemini-3.5-flash-lite; la clase usará Cloudflare. Puedes fijar otro con OMEGAX_CLASS_MODEL.");
  } else {
    bad(`Google rechazó GEMINI_API_KEY (HTTP ${models.status}).`, models.body?.error?.message ?? "Revisa que la clave esté completa y activa.");
  }
}
if (env.PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED !== "true") {
  bad("PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED no es true.", "Ponlo en true solo si tu proyecto de Google AI Studio está en el nivel gratuito.");
} else ok("Confirmación de nivel gratuito de Gemini activada.");
const testers = (env.PEAKSCORE_GEMINI_LIVE_ADULT_TESTERS ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);
if (!testers.length) {
  bad("PEAKSCORE_GEMINI_LIVE_ADULT_TESTERS está vacío: Gemini Live sigue bloqueado para todas las cuentas.",
    "Añade los correos (mayores de 18) con los que inicias sesión, separados por comas.");
} else ok(`Testers adultos de Gemini Live: ${testers.length} correo(s).`);

console.log("\n" + (problems
  ? `Encontré ${problems} problema(s). Corrígelos en .env.local, guarda y reinicia npm run dev.`
  : "Todo listo. Ejecuta npm run dev, inicia sesión con un correo tester y abre OmegaX.") + "\n");
process.exit(problems ? 1 : 0);
