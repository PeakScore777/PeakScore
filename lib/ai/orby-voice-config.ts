import { TUTORS, tutorIdOf, voiceOf } from "./omegax-tutors";

/** Stable voice selected for PeakScore's educational assistants. */
const configuredVoice = process.env.ORBY_LIVE_VOICE_NAME?.trim();
const requestedVoice = configuredVoice && configuredVoice.toLowerCase() !== "sulafat"
  ? configuredVoice
  : "Despina";
export const ORBY_VOICE_NAME = requestedVoice;

/** Short delivery direction shared by every Live session. */
export const ORBY_VOICE_STYLE =
  "Eres un asistente docente de PeakScore, cercano, paciente y profesional. Usa una voz femenina suave, natural y clara, con acento de español latinoamericano y pronunciación colombiana ligera. Habla a ritmo conversacional medio, sin correr ni sonar como locutora, asistente telefónica o narración sintética. Enseña con calidez: destaca con suavidad las ideas clave, haz pausas breves entre pasos y baja ligeramente el ritmo al explicar fórmulas, cifras o razonamientos. Evita entonación exagerada, monotonía, frases demasiado largas y muletillas artificiales. Responde como una profesora joven que acompaña a un estudiante de Saber 11.";

/** Live class teacher: same modern female voice as Gemini Live (ORBY_LIVE_VOICE_NAME, default Despina), overridable. */
const CLASS_VOICES = ["Despina", "Aoede", "Leda", "Zephyr", "Kore", "Achird", "Sulafat", "Puck", "Fenrir"] as const;
const configuredClassVoice = process.env.OMEGAX_CLASS_VOICE?.trim() ?? "";
export const OMEGAX_CLASS_VOICE_NAME: string = (CLASS_VOICES as readonly string[]).includes(configuredClassVoice) ? configuredClassVoice : ORBY_VOICE_NAME;
export const OMEGAX_CLASS_VOICE_STYLE =
  "Eres una profe colombiana joven, carismática y muy divertida que da clases particulares. Habla con energía real, ritmo ágil y entonación expresiva y moderna: emoción genuina en lo sorprendente, pausas cortas antes de la idea clave, risa ligera cuando algo es gracioso y calidez cuando animas. Suena humana y cercana, como una amiga brillante explicando algo increíble; nada de voz plana, robótica ni de locutora.";

/** Voice of the teacher the student chose. Without a choice, the class voice of always; the one set in the environment is Abril's. */
export function classVoiceFor(tutor: unknown, wanted?: unknown): { name: string; style: string } {
  const id = tutorIdOf(tutor); if (!id) return { name: OMEGAX_CLASS_VOICE_NAME, style: OMEGAX_CLASS_VOICE_STYLE };
  return { name: typeof wanted === "string" && wanted ? voiceOf(id, wanted) : id === "abril" && configuredClassVoice ? OMEGAX_CLASS_VOICE_NAME : TUTORS[id].voice, style: TUTORS[id].voiceStyle };
}
