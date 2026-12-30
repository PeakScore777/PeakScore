/**
 * «Usar mi voz». The official way is voice replication: the provider imitates a sample of 10 to 20 s for one session. It is NOT a
 * filter over another voice, and it is not open to every account: the switch below stays off until the account has it.
 *
 * What is verified in the provider's documentation (28 Dec 2026):
 *  - Google Cloud Live API: replicated_voice_config per session, PCM s16le, 10–20 s; only for customers who were given access.
 *  - Gemini Developer API: replicated voices for Tier 3 (paid) projects, with a consent recording; gemini-3.8-live accepts the
 *    field with an API key and ignores it (reported in the provider's forum). That is why the result must be HEARD before using it.
 *
 * The sample lives in the memory of this tab and nowhere else: closing it, or «Borrar», ends it. The server uses it for the token of
 * one session and does not write it.
 */
export const SAMPLE_RATE = 24_000;
export const MIN_SECONDS = 10, MAX_SECONDS = 20;
/** 20 s of PCM in base64 and the rest of the request. */
export const REPLICATION_BODY_LIMIT = Math.ceil(MAX_SECONDS * SAMPLE_RATE * 2 * 4 / 3) + 4_096;
export const CONSENT_TEXT = "Esta es mi propia voz, soy mayor de edad y acepto que OmegaX la use para hablar en mis clases.";
export const CONSENT_VERSION = "2026-12-28";
export type VoiceSample = { mimeType: string; data: string; consent: { version: string; own: true; adult: true } };

/** Whether this installation can really do it (server side). Turned on by hand, after hearing that it works with that account. */
export function replicationStatus(): { available: boolean; reason: string } {
  return process.env.OMEGAX_VOICE_REPLICATION === "on"
    ? { available: true, reason: "" }
    : { available: false, reason: "Tu cuenta de Gemini no tiene activada la réplica de voz. Google la da a proyectos de pago de nivel 3 o a clientes de Google Cloud con acceso concedido." };
}
/** A sample that can be sent to the provider, or null. Without the two consents there is no sample. */
export function readVoiceSample(value: unknown): { mimeType: string; data: string } | null {
  if (!value || typeof value !== "object") return null;
  const s = value as Partial<VoiceSample>, c = s.consent;
  if (!c || c.own !== true || c.adult !== true || c.version !== CONSENT_VERSION) return null;
  if (s.mimeType !== `audio/pcm;rate=${SAMPLE_RATE}` || typeof s.data !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(s.data)) return null;
  const seconds = s.data.length * 3 / 4 / 2 / SAMPLE_RATE;
  return seconds >= MIN_SECONDS - 0.05 && seconds <= MAX_SECONDS + 0.05 ? { mimeType: s.mimeType, data: s.data } : null;
}
/** What a recording is worth as a sample: length, level, clipping and how much of it is silence. */
export function judgeSample(pcm: Float32Array, rate: number): { seconds: number; problems: string[] } {
  const seconds = pcm.length / rate, problems: string[] = []; let peak = 0, clipped = 0, sum = 0, quiet = 0, frames = 0; const step = Math.max(1, Math.round(rate * 0.03));
  for (let i = 0; i < pcm.length; i += step) { let e = 0; const end = Math.min(pcm.length, i + step); for (let j = i; j < end; j += 1) { const a = Math.abs(pcm[j]); if (a > peak) peak = a; if (a > 0.985) clipped += 1; e += a * a; } sum += e; frames += 1; if (Math.sqrt(e / (end - i)) < 0.012) quiet += 1; }
  const level = Math.sqrt(sum / Math.max(1, pcm.length));
  if (seconds < MIN_SECONDS) problems.push(`Dura ${seconds.toFixed(1)} s y hacen falta al menos ${MIN_SECONDS}.`);
  if (level < 0.015) problems.push("Se oye muy bajito: acércate al micrófono.");
  if (clipped > pcm.length * 0.0005) problems.push("Se satura: aléjate un poco o habla más suave.");
  if (frames && quiet / frames > 0.55) problems.push("Hay demasiado silencio.");
  return { seconds, problems };
}
export function toSample(pcm: Float32Array): VoiceSample {
  const cut = pcm.subarray(0, MAX_SECONDS * SAMPLE_RATE), bytes = new Uint8Array(cut.length * 2), view = new DataView(bytes.buffer); for (let i = 0; i < cut.length; i += 1) view.setInt16(i * 2, Math.max(-1, Math.min(1, cut[i])) * 32_767, true);
  let text = ""; for (let i = 0; i < bytes.length; i += 8_190) text += String.fromCharCode(...bytes.subarray(i, i + 8_190));
  return { mimeType: `audio/pcm;rate=${SAMPLE_RATE}`, data: btoa(text), consent: { version: CONSENT_VERSION, own: true, adult: true } };
}
let active: VoiceSample | null = null, changed = false;
export const myVoiceSample = () => active;
export function setMyVoice(sample: VoiceSample | null) { if (sample !== active) changed = true; active = sample; }
/** Whether it was turned on or off since the last time somebody asked. */
export function myVoiceChanged() { const was = changed; changed = false; return was; }
