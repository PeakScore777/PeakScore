/**
 * The image request as JSON, the way FLUX.2 asks for it (docs.bfl.ai/guides/usecases_t2i_json_prompting): scene, subjects with
 * position and action, style, colour palette in hex, lighting, camera. The class writes a small SPEC; this module checks it,
 * and compiles it into the prompt string the model receives. The class model writes every face itself; the character bible
 * (omegax-personajes.ts) only fills in when it wrote too little.
 *
 * What is known and what is not: Black Forest Labs documents JSON prompts for FLUX.2 and says the model also reads the same
 * content flattened into prose. Whether Klein (the Workers AI model) follows the JSON better than the prose has NOT been
 * tested here (the sandbox cannot reach Cloudflare), so both formats exist and one environment variable switches them.
 * FLUX.2 has no negative prompts: nothing here says "no X"; every wish is written as what the picture HAS.
 */
import { OMEGAX_HISTORY_SCENE_STYLE, OMEGAX_HISTORY_SUBJECT_STYLE, PERSONAJES, type Personaje } from "./omegax-personajes";
import { stripWritingProps } from "./orby-illustration";

export type SpecRole = "protagonist" | "secondary" | "crowd";
export type SpecSubject = {
  /** A name for a documented historical person; otherwise a role ("a market woman"). */
  who: string;
  role: SpecRole;
  /** Where in the frame: "right foreground", "left midground"… */
  position: string;
  age?: string;
  look?: string;
  clothing?: string;
  pose?: string;
  action?: string;
  expression?: string;
};
export type ImageSpec = {
  v: 1;
  /** "scene": wide shot with a hazy background; "subject": one figure on a plain white background. */
  framing: "scene" | "subject";
  /** The one moment the picture shows: the sentence the teacher just said. */
  moment: string;
  setting: { place: string; year?: string; time?: string; background?: string };
  subjects: SpecSubject[];
  props: string[];
  camera: { distance: string; angle: string; focus?: string };
  lighting: string;
  mood?: string;
  /** Colour names the class chose; compiled to hex. */
  palette: string[];
  accent?: string;
};

const HEX: Record<string, string> = {
  umber: "#8a5a3b", sepia: "#7a5a3a", brown: "#6b4a32", ochre: "#c8963e", yellow: "#d9b44a", cream: "#f3ead6", white: "#f6f1e6", ivory: "#efe6cf",
  "slate blue": "#5b6f8a", blue: "#4a6a9a", navy: "#2e3b57", teal: "#4f8a8b", olive: "#7a7a45", green: "#5f7d4e", "sage green": "#8a9a74",
  "dusty rose": "#c28b86", pink: "#d49a9a", "brick red": "#a3392b", red: "#b3261e", crimson: "#a31d2f", orange: "#d2782f", terracotta: "#b5603f",
  grey: "#8d8a84", gray: "#8d8a84", "warm grey": "#9a948a", charcoal: "#3a3835", black: "#1f1d1b", gold: "#c9a23a", purple: "#6b4f7a",
};
const HOUSE_PALETTE = ["#8a5a3b", "#5b6f8a", "#7a7a45", "#c28b86"];
const HOUSE_ACCENT = "#b3261e";

const clean = (value: unknown, max: number): string => (typeof value === "string" ? stripWritingProps(value.normalize("NFC").replace(/[\n\r]+/g, " ").replace(/["{}\[\]]/g, "").trim()).slice(0, max) : "");
const optional = (value: unknown, max: number): string | undefined => clean(value, max) || undefined;

export const hexOf = (name: string): string | null => {
  const key = name.toLowerCase().trim();
  if (/^#[0-9a-f]{6}$/.test(key)) return key;
  return HEX[key] ?? null;
};

/** Accepts what the class wrote only if it can be drawn: a moment, a place and at least one subject. Anything else becomes null. */
export function sanitizeImageSpec(raw: unknown): ImageSpec | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const setting = (r.setting && typeof r.setting === "object" ? r.setting : {}) as Record<string, unknown>;
  const camera = (r.camera && typeof r.camera === "object" ? r.camera : {}) as Record<string, unknown>;
  const moment = clean(r.moment, 280), place = clean(setting.place, 160);
  const subjects = (Array.isArray(r.subjects) ? r.subjects : []).slice(0, 5).flatMap((item): SpecSubject[] => {
    if (!item || typeof item !== "object") return [];
    const s = item as Record<string, unknown>;
    const who = clean(s.who, 90), position = clean(s.position, 60);
    if (who.length < 3 || !position) return [];
    const role: SpecRole = s.role === "protagonist" || s.role === "crowd" ? s.role : "secondary";
    return [{ who, role, position, age: optional(s.age, 30), look: optional(s.look, 420), clothing: optional(s.clothing, 240), pose: optional(s.pose, 120), action: optional(s.action, 140), expression: optional(s.expression, 70) }];
  });
  if (moment.length < 12 || place.length < 3 || !subjects.length) return null;
  // One protagonist: a scene with several competes with itself.
  let seen = false;
  const single = subjects.map((s) => (s.role !== "protagonist" ? s : seen ? { ...s, role: "secondary" as const } : ((seen = true), s)));
  const palette = (Array.isArray(r.palette) ? r.palette : []).slice(0, 6).map((c) => clean(c, 24)).filter((c) => hexOf(c));
  return {
    v: 1,
    framing: r.framing === "subject" ? "subject" : "scene",
    moment,
    setting: { place, year: optional(setting.year, 20), time: optional(setting.time, 60), background: optional(setting.background, 200) },
    subjects: single,
    props: (Array.isArray(r.props) ? r.props : []).slice(0, 6).map((p) => clean(p, 80)).filter(Boolean),
    camera: { distance: clean(camera.distance, 40) || "medium shot", angle: clean(camera.angle, 40) || "eye level", focus: optional(camera.focus, 90) },
    lighting: clean(r.lighting, 120) || "soft directional daylight",
    mood: optional(r.mood, 60),
    palette: palette.length >= 2 ? palette : [],
    accent: typeof r.accent === "string" && hexOf(clean(r.accent, 24)) ? clean(r.accent, 24) : undefined,
  };
}

/** The documented person a subject names, if any. At most two per picture: more and the model mixes their faces. */
export const personOf = (subject: SpecSubject): Personaje | undefined => PERSONAJES.find((q) => q.match.test(subject.who.normalize("NFC")));

/** The same spec as one English paragraph: what the board, the cache and the history detector read. */
export function specToScene(spec: ImageSpec): string {
  const who = spec.subjects.map((s) => (personOf(s)?.name ?? s.who) + " (" + s.position + (s.action ? ", " + s.action : "") + ")").join("; ");
  const where = spec.setting.place + (spec.setting.year ? ", " + spec.setting.year : "") + (spec.setting.time ? ", " + spec.setting.time : "");
  return `${spec.moment.replace(/[.\s]+$/, "")}. ${where}. ${who}.${spec.props.length ? " Objects: " + spec.props.join(", ") + "." : ""}`.slice(0, 950);
}

export type CompileOptions = {
  /** The picture's look. Without one, history uses the soft watercolor recipe for its framing. */
  style?: string;
  /** "json" (default) or "prose". OMEGAX_IMAGE_PROMPT_FORMAT overrides it. */
  format?: "json" | "prose";
  /** Subject index → number of the reference photo (1-based, the order the model receives them). */
  references?: Record<number, number>;
};

const WORDLESS = "all shopfronts, walls, banners and papers are plain painted surfaces in one flat colour, smooth and unmarked";
/** Klein fuses what overlaps. Each thing gets its own place in the frame, and hands do one simple thing. */
const ANATOMY = "clear readable silhouettes, every object stands apart from the bodies with visible background between them, each person has two natural arms and relaxed five-finger hands";
/** A microphone is where the arm used to go through: it gets a stand, a side and a distance. */
const MICROPHONE = "one small 1940s chrome microphone on its own thin straight floor stand, standing on the ground half a step to the side of the speaker, at chest height, clearly apart from his arms and hands";
const isMicrophone = (text: string) => /\bmicrophones?\b/i.test(text);
const MAX_JSON = 3_400;

function subjectDescription(subject: SpecSubject, reference?: number): string {
  const person = personOf(subject);
  const age = subject.age && (/^\d+$/.test(subject.age) ? `aged ${subject.age}` : subject.age);
  const own = [subject.clothing, age, subject.look].filter(Boolean).join(", ");
  // The class model knows who the person is and writes the face itself (the spec asks for it). The bible only fills in when
  // the class wrote too little, so the same name always gets a face and never a blank.
  const head = person ? `${person.name}, faithful to ${/woman/.test(person.looks) ? "her" : "his"} documented portraits` : subject.who;
  const body = person ? ((subject.look?.length ?? 0) >= 40 ? own : person.looks) : own;
  const photo = reference ? `the person in reference image ${reference} (keep the exact face, hairline and features), redrawn as a soft watercolor illustration; ` : "";
  return `${photo}${head}${body ? ": " + body : ""}`;
}

/** The prompt string for the model. */
export function compileSpec(spec: ImageSpec, options: CompileOptions = {}): string {
  const subjectShot = spec.framing === "subject";
  const style = (options.style ?? (subjectShot ? OMEGAX_HISTORY_SUBJECT_STYLE : OMEGAX_HISTORY_SCENE_STYLE)).replace(/[.\s]+$/, "");
  const format = options.format ?? (process.env.OMEGAX_IMAGE_PROMPT_FORMAT === "prose" ? "prose" : "json");
  const documented = new Set<number>();
  spec.subjects.forEach((s, i) => { if (personOf(s) && documented.size < 2) documented.add(i); });
  const subjects = spec.subjects.map((s, i) => {
    // A third documented person is drawn as an anonymous figure of the same period.
    const view: SpecSubject = personOf(s) && !documented.has(i) ? { ...s, who: "a man of the period" } : s;
    return {
      type: s.role === "crowd" ? "crowd" : s.role === "protagonist" ? "main subject" : "figure",
      description: subjectDescription(view, options.references?.[i]),
      position: s.position,
      action: [s.pose, s.action, s.expression && "expression: " + s.expression].filter(Boolean).join("; ").replace(/\s*\b(?:holding|gripping|grabbing|leaning on|speaking into|talking into|in front of|behind|at|into|with|near)\s+(?:a|an|the|his|her)?\s*(?:[\w-]+\s+){0,2}microphones?\b/gi, " to the crowd") || undefined,
    };
  });
  const speaks = [spec.moment, ...spec.props, ...spec.subjects.map((s) => `${s.action ?? ""} ${s.pose ?? ""}`)].some(isMicrophone);
  // Three objects at most: with more, the small model melts them together.
  const objects = [...(speaks ? [MICROPHONE] : []), ...spec.props.filter((p) => !isMicrophone(p))].slice(0, 3).map((p) => ({ type: "prop", description: p, position: "within the scene" }));
  const palette = (spec.palette.length ? spec.palette : []).map((c) => hexOf(c)).filter((c): c is string => !!c);
  const colors = [...(palette.length ? palette : HOUSE_PALETTE), ...(spec.accent && hexOf(spec.accent) ? [hexOf(spec.accent)!] : palette.length ? [] : [HOUSE_ACCENT])];
  const scene = `${spec.moment.replace(/[.\s]+$/, "")}. Setting: ${spec.setting.place}${spec.setting.year ? ", " + spec.setting.year : ""}${spec.setting.time ? ", " + spec.setting.time : ""}`;
  const others = subjects.filter((s) => s.type === "figure" || s.type === "crowd").length;
  const composition = subjectShot
    ? "one single figure, centered, seen whole from head to feet, with generous empty white space around"
    : `one clear main subject, ${others} other figures each with a different face, hat and clothing; three depth planes; the edges fade into the paper`;
  const body = {
    scene,
    subjects: [...subjects, ...objects],
    style: `${style}; ${ANATOMY}; ${WORDLESS}`,
    color_palette: colors,
    lighting: spec.lighting,
    ...(spec.mood ? { mood: spec.mood } : {}),
    background: subjectShot ? "plain white background" : spec.setting.background ?? "hazy nebulous background of distant buildings and hills",
    composition,
    camera: { angle: spec.camera.angle, distance: spec.camera.distance, ...(spec.camera.focus ? { focus: spec.camera.focus } : {}) },
  };
  if (format === "json") {
    const json = JSON.stringify(body);
    // Too long for a clean JSON string: the same content as prose, never a JSON cut in half.
    if (json.length <= MAX_JSON) return json;
  }
  const people = subjects.map((s) => `${s.description} (${s.position}${s.action ? "; " + s.action : ""})`).join(". ");
  const things = objects.length ? ` Objects: ${spec.props.join(", ")}.` : "";
  return `${people}. ${scene}.${things} Lighting: ${spec.lighting}. Camera: ${spec.camera.angle}, ${spec.camera.distance}. Palette ${colors.join(", ")}. ${composition}. ${style}; ${ANATOMY}; ${WORDLESS}.`.slice(0, MAX_JSON);
}

const CALMER: ReadonlyArray<[RegExp, string]> = [
  [/\b(?:burning|blazing|in flames|on fire|ablaze)\b/gi, "smoky"], [/\b(?:flames?|fires?|explosions?)\b/gi, "smoke"], [/\b(?:riots?|rioters?|mob|looters?|looting)\b/gi, "crowd"],
  [/\b(?:rifles?|guns?|pistols?|revolvers?|machetes?|knife|knives|bayonets?|weapons?)\b/gi, "flags"], [/\b(?:assassinat\w*|murder\w*|killing|killed)\b/gi, "historic moment"],
  [/\b(?:blood\w*|bleeding|corpses?|dead)\b/gi, "fallen hats"], [/\b(?:wounded|injured)\b/gi, "tired"], [/\b(?:attack\w*|fighting|violent|violence)\b/gi, "tense"],
];
/** The same picture without the words a content filter refuses. Only whole words change, so a JSON prompt stays valid. */
export const calmPrompt = (prompt: string): string => CALMER.reduce((text, [word, calm]) => text.replace(word, calm), prompt);

export type ImagePill = { id: string; text: string; /** Where in the picture (percent). */ x: number; /** Top of the head, when the finished picture was looked at; without it the name has no arrow. */ top?: number };

/**
 * The names of the documented people (at most two), written OUTSIDE the picture, above it, like a label of the board. The class
 * cannot see the picture: until it has been looked at (omegax-image-check.ts) the name only has a side, never an arrow.
 */
export function pillsFromSpec(spec: ImageSpec): ImagePill[] {
  const pills: ImagePill[] = [];
  spec.subjects.forEach((subject, index) => {
    const person = personOf(subject);
    if (!person || pills.length >= 2) return;
    const where = subject.position.toLowerCase();
    pills.push({ id: "p" + (index + 1), text: person.name, x: /left|izquierd/.test(where) ? 24 : /right|derech/.test(where) ? 76 : 50 });
  });
  return pills;
}
/** The same names with the place where each head really is. Whoever was not found stays without an arrow. */
export const locatePills = (pills: readonly ImagePill[], seen: ReadonlyArray<{ name: string; x: number; top: number }>): ImagePill[] =>
  pills.map((pill) => { const at = seen.find((p) => p.name === pill.text); return at ? { ...pill, x: at.x, top: at.top } : pill; });

/** Room above the picture for the names (same units as its width = 100). */
export const PILL_GUTTER = 11;
export type PlacedPill = { id: string; text: string; width: number; cx: number; cy: number; arrow: { x: number; y: number } | null };
/** Names side by side in the gutter, never over the picture and never over each other; the arrow stops just above the head. */
export function placePills(pills: readonly ImagePill[]): PlacedPill[] {
  const row = [...pills].sort((a, b) => a.x - b.x).map((pill) => { const width = Math.min(48, pill.text.length * 1.95 + 5); return { pill, width, cx: Math.max(width / 2, Math.min(100 - width / 2, pill.x)) }; });
  for (let i = 1; i < row.length; i += 1) row[i].cx = Math.max(row[i].cx, row[i - 1].cx + row[i - 1].width / 2 + 2 + row[i].width / 2);
  for (let i = row.length - 1, limit = 100; i >= 0; i -= 1) { row[i].cx = Math.min(row[i].cx, limit - row[i].width / 2); limit = row[i].cx - row[i].width / 2 - 2; }
  return row.map(({ pill, width, cx }) => ({ id: pill.id, text: pill.text, width, cx, cy: -PILL_GUTTER + 3.4, arrow: pill.top === undefined ? null : { x: pill.x, y: Math.max(1.5, pill.top * 0.75 - 1.2) } }));
}
