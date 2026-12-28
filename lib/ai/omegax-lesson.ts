/**
 * Identity of one class. Every class owns its title, subject, board, questions,
 * history, pedagogical state and visual strategy; nothing is shared through a
 * module or a global. The id is stable for the same lesson (subject + topic +
 * title) and a per-open `nonce` tells two openings of the same lesson apart, so
 * the React key (and the board owner, and every tutor request) changes with it.
 */
export type LessonIdentity = { subject: string; topic: string; title: string; nonce?: string | number };

function slug(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "x";
}

export function lessonIdFor({ subject, topic, title, nonce }: LessonIdentity): string {
  return ["lesson", slug(subject), slug(topic), slug(title)].join(":") + (nonce === undefined ? "" : "#" + String(nonce));
}

/** True only when both ids come from the same lesson opening. */
export function sameLesson(a: string, b: string): boolean {
  return a === b;
}

/** A scripted harness lesson: what the dev board teaches for each scenario. */
export type LessonScenarioMeta = { subject: string; topic: string; title: string };
