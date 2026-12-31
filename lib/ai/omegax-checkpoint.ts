/**
 * A class that can be left and picked up at the same sentence. The checkpoint holds what the student saw (board, places), what
 * the tutor knows (learning state, pedagogy, director) and the last sentence that was REALLY heard, taken from the player and
 * not from what the model had written. Kept in the browser per account and, when the table exists, in the student's account.
 *
 * Versioned: a checkpoint of another version or with a broken shape is ignored, never half-restored.
 */
import { isHistoryPlate } from "./omegax-modality";

export const CHECKPOINT_VERSION = 1;
export type Geometry = { zones: number; columnWidth: number; boardHeight: number };
export type LastHeard = { /** What sounded (or was shown, with the voice off). */ text: string; /** The whole sentence it belongs to. */ full: string; complete: boolean };
export type Checkpoint<E = Record<string, unknown>, S = Record<string, unknown>> = {
  v: typeof CHECKPOINT_VERSION; lesson: string; owner: string; savedAt: number;
  topic: string; title: string; subject: string;
  geometry: Geometry; elements: E[]; stacks: S[]; currentStack: string; belowDrawing: string;
  concept: string; taught: string[]; transcript: string; blockIndex: number;
  heard: LastHeard; /** Lines prepared and never said. */ unsaid: string[]; pendingQuestion: string;
  brain: Record<string, unknown>;
  chat: Array<{ who: "student" | "tutor"; text: string }>;
};

export const lessonBase = (lessonId: string) => lessonId.split("#")[0];
const PREFIX = "omegax:class:v1:";
const keyOf = (owner: string, lesson: string) => PREFIX + owner + ":" + lesson;
export const MAX_LOCAL = 6;
export const MAX_AGE_MS = 30 * 86_400_000;
/** The largest class the account store accepts (the route checks the same number). */
export const MAX_BYTES = 200_000;

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

const isObject = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);
/**
 * Classes saved before the board was one continuous surface: their pieces were on numbered pages of `zones` columns, and history was a
 * scene drawn in layers. The place becomes the column it already had in the row, and those scenes are left out.
 */
function modernize(c: Checkpoint): Checkpoint {
  const old = c.geometry as Geometry & { pageHeight?: number };
  const geometry: Geometry = { zones: old.zones, columnWidth: old.columnWidth, boardHeight: old.boardHeight ?? old.pageHeight ?? 0 };
  const stacks = (c.stacks as Array<{ page?: number; zone?: number }>).map(({ page, ...stack }) => (typeof page === "number" ? { ...stack, zone: page * old.zones + (stack.zone ?? 0) } : stack));
  const elements = c.elements.filter((e) => { const request = (e as { science?: { request?: { kind?: string; items?: string[] } } }).science?.request; return !request?.kind || !isHistoryPlate({ kind: request.kind, items: request.items }); });
  const { page, ...brain } = c.brain as { page?: unknown };
  return { ...c, geometry, stacks, elements, brain: typeof page === "number" ? { ...brain, column: page * old.zones } : brain };
}

export function readCheckpoint(raw: unknown, now: number): Checkpoint | null {
  let value = raw;
  if (typeof raw === "string") { try { value = JSON.parse(raw); } catch { return null; } }
  if (!isObject(value) || value.v !== CHECKPOINT_VERSION) return null;
  const c = value as unknown as Checkpoint;
  if (typeof c.lesson !== "string" || typeof c.owner !== "string" || !Number.isFinite(c.savedAt)) return null;
  if (now - c.savedAt > MAX_AGE_MS || c.savedAt > now + 86_400_000) return null;
  if (!Array.isArray(c.elements) || !Array.isArray(c.stacks) || !isObject(c.geometry) || !isObject(c.heard) || !isObject(c.brain) || !Array.isArray(c.unsaid) || !Array.isArray(c.chat) || !Array.isArray(c.taught)) return null;
  if (!Number.isFinite(c.geometry.zones) || typeof c.heard.text !== "string" || typeof c.concept !== "string" || typeof c.transcript !== "string") return null;
  const stacks = new Set(c.stacks.map((s) => (s as { id?: unknown }).id));
  const ids = c.elements.map((e) => (e as { id?: unknown }).id);
  // Every element must live in a stack that exists, once: otherwise the board would come back with holes.
  if (!c.elements.every((e) => typeof (e as { id?: unknown }).id === "string" && stacks.has((e as { stack?: unknown }).stack)) || new Set(ids).size !== ids.length) return null;
  return modernize(c);
}
/** Worth offering only when something was really taught. */
export const worthResuming = (c: Checkpoint) => c.elements.length > 1 && c.blockIndex > 0 && Boolean(c.heard.text || c.concept);

function entries(store: Storage, owner: string): Array<{ key: string; savedAt: number }> {
  const found: Array<{ key: string; savedAt: number }> = [];
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i);
    if (!key?.startsWith(PREFIX + owner + ":")) continue;
    let savedAt = 0;
    try { savedAt = Number((JSON.parse(store.getItem(key) ?? "{}") as { savedAt?: unknown }).savedAt) || 0; } catch { /* broken: oldest */ }
    found.push({ key, savedAt });
  }
  return found.sort((a, b) => b.savedAt - a.savedAt);
}
/** Saves and keeps only the newest classes. With the storage full it drops the oldest of its own and tries once more. */
export function saveLocal(store: Storage, checkpoint: Checkpoint): boolean {
  const key = keyOf(checkpoint.owner, checkpoint.lesson), value = JSON.stringify(checkpoint);
  try {
    store.setItem(key, value);
  } catch {
    const others = entries(store, checkpoint.owner).filter((e) => e.key !== key);
    for (const e of others.slice(Math.floor(others.length / 2))) store.removeItem(e.key);
    try { store.setItem(key, value); } catch { return false; }
  }
  for (const e of entries(store, checkpoint.owner).slice(MAX_LOCAL)) store.removeItem(e.key);
  return true;
}
export function loadLocal(store: Storage, owner: string, lesson: string, now: number): Checkpoint | null {
  try {
    const c = readCheckpoint(store.getItem(keyOf(owner, lesson)), now);
    // The key AND the content must belong to this account and this lesson.
    return c && c.owner === owner && c.lesson === lesson ? c : null;
  } catch { return null; }
}
export function dropLocal(store: Storage, owner: string, lesson: string): void {
  try { store.removeItem(keyOf(owner, lesson)); } catch { /* nothing to drop */ }
}
export const newest = (a: Checkpoint | null, b: Checkpoint | null) => (!a ? b : !b ? a : b.savedAt > a.savedAt ? b : a);

/** An element as it is stored: a picture that lived in the memory of the tab cannot come back, so it is honest about it. */
export function storableElement<E extends { image?: { src?: string; status: string; error?: string; retryable?: boolean } }>(element: E): E {
  const image = element.image;
  if (!image || (image.status === "ready" && image.src && !/^(?:blob|data):/.test(image.src)) || image.status === "failed") return element;
  return { ...element, image: { ...image, src: undefined, status: "failed", error: "el dibujo no se guardó al cerrar la clase.", retryable: true } };
}
export const sameGeometry = (a: Geometry, b: Geometry) => a.zones === b.zones && Math.abs(a.columnWidth - b.columnWidth) < 2 && Math.abs(a.boardHeight - b.boardHeight) < 24;

/** What the memory can PROVE about the class: heard means two whole sentences sounded; proved means he answered right. */
export type Recap = { heard: string[]; proved: string[]; pending: string[]; mistake: string; zoom: string };
const texts = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length > 1) : []);
export const HEARD_ENOUGH = 2;
export function recapOf(c: Checkpoint): Recap {
  const brain = c.brain as { heardOf?: Record<string, number>; session?: { understood?: unknown; errors?: unknown }; teaching?: { route?: unknown; done?: unknown; current?: unknown } };
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const heard = Object.entries(brain.heardOf ?? {}).filter(([name, n]) => name && Number(n) >= HEARD_ENOUGH && !same(name, c.concept)).map(([name]) => name).slice(-3);
  const done = new Set(Array.isArray(brain.teaching?.done) ? brain.teaching.done as number[] : []), current = Number(brain.teaching?.current ?? -1);
  const pending = texts(brain.teaching?.route).filter((name, i) => i > current && !done.has(i) && !same(name, c.concept) && !heard.some((h) => same(h, name))).slice(0, 2);
  const looked = [...c.elements].reverse() as Array<{ archived?: boolean; pointedLabel?: string }>;
  return { heard, proved: texts(brain.session?.understood).slice(-3), pending, mistake: texts(brain.session?.errors).slice(-1)[0] ?? "", zoom: looked.find((e) => !e.archived && e.pointedLabel)?.pointedLabel ?? "" };
}
const inline = (name: string) => name.replace(/^(?:El|La|Los|Las|Un|Una) /, (a) => a.toLowerCase());
const list = (all: string[], names = all.map(inline)) => names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " y " + names[names.length - 1];

const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");
/** What the student reads when he comes back. Only facts of the checkpoint: no invented progress. */
export function resumeCard(c: Checkpoint, now: number): { when: string; studying: string; last: string; story: string[] } {
  const days = Math.floor(now / 86_400_000) - Math.floor(c.savedAt / 86_400_000), minutes = Math.round((now - c.savedAt) / 60_000);
  const when = days <= 0 ? (minutes < 60 ? "Hace un momento" : "Hoy, más temprano,") : days === 1 ? "Ayer" : `Hace ${days} días`;
  const r = recapOf(c);
  const story = [
    ...(r.heard.length ? [`Ya vimos ${list(r.heard)}.`] : []),
    ...(r.proved.length ? [`Me demostraste que manejas ${list(r.proved)}.`] : []),
    ...(r.zoom ? [`Teníamos señalado: ${r.zoom}.`] : []),
    ...(c.pendingQuestion ? ["Quedó una pregunta esperando tu respuesta."] : r.pending.length ? [`${r.pending.length > 1 ? "Nos faltan" : "Nos falta"} ${list(r.pending)}.`] : []),
  ];
  return { when, story, studying: cut(c.concept || c.title || c.topic, 90), last: cut(c.heard.complete ? c.heard.text : c.heard.full || c.heard.text, 170) };
}
/** What the tutor receives. The first thing he says must join the last sentence heard. */
export function resumeMessage(c: Checkpoint, now: number): string {
  const card = resumeCard(c, now), r = recapOf(c);
  return [
    `${card.when} se detuvo la clase mientras explicabas «${card.studying}».`,
    c.heard.complete ? `Lo último que ESCUCHÓ completo: «${cut(c.heard.text, 260)}».` : `La última frase quedó CORTADA. Alcanzó a escuchar: «${cut(c.heard.text, 200)}» de «${cut(c.heard.full, 260)}». Termina esa idea primero.`,
    ...(r.heard.length ? [`Escuchó completo: ${list(r.heard)}.`] : ["Todavía no hay ningún subtema escuchado completo: no digas que ya lo vieron."]),
    ...(r.proved.length ? [`Demostró con respuestas correctas: ${list(r.proved)}.`] : ["Aún no ha demostrado dominio de nada: no lo afirmes."]),
    ...(r.mistake ? [`Error por retomar: ${cut(r.mistake, 120)}.`] : []),
    ...(r.zoom ? [`En el dibujo quedó señalado: ${r.zoom}.`] : []),
    ...(r.pending.length ? [`Falta en la ruta: ${list(r.pending)}.`] : []),
    ...(c.unsaid.length ? [`Ibas a decir después (no lo escuchó): ${c.unsaid.slice(0, 4).map((l) => "«" + cut(l, 160) + "»").join(" ")}`] : []),
    ...(c.pendingQuestion ? [`Quedó SIN RESPONDER tu pregunta: «${cut(c.pendingQuestion, 220)}». Sigue escrita en la pizarra: no la repitas, no la cambies y no la resuelvas; retoma la idea en una frase y recuérdale que puede responderla.`] : []),
  ].join("\n");
}

/** Mastery of two devices: per concept, the one with more evidence wins; at equal evidence, the most recent. */
export function mergeMastery<R extends { right: number; wrong: number; seen: number }>(a: Record<string, R>, b: Record<string, R>): Record<string, R> {
  const out = { ...a };
  for (const [key, r] of Object.entries(b)) {
    const mine = out[key];
    const tries = (x: R) => x.right + x.wrong;
    if (!mine || tries(r) > tries(mine) || (tries(r) === tries(mine) && r.seen > mine.seen)) out[key] = r;
  }
  return out;
}

/**
 * A class of hours does not fit whole in the account. What is trimmed first is what costs least to lose: retired pieces, then
 * the oldest columns. What the tutor knows (brain, last sentence, pending question) is never cut.
 */
export function fitCheckpoint(c: Checkpoint, max = MAX_BYTES): Checkpoint | null {
  const size = (x: Checkpoint) => new TextEncoder().encode(JSON.stringify(x)).length;
  if (size(c) <= max) return c;
  type Piece = { id: string; stack: string; kind?: string; archived?: boolean }; type Place = { id: string; zone: number };
  let next: Checkpoint = { ...c, elements: (c.elements as Piece[]).filter((e) => !e.archived), chat: c.chat.slice(-20) };
  while (size(next) > max) {
    const places = next.stacks as Place[], pieces = next.elements as Piece[];
    const titled = pieces.find((e) => e.kind === "title")?.stack;
    const used = [...new Set(places.filter((s) => s.id !== titled).map((s) => s.zone))].sort((a, b) => a - b);
    if (used.length < 2) return null;
    const drop = new Set(places.filter((s) => s.id !== titled && s.zone === used[0]).map((s) => s.id));
    // The column that leaves takes its place with it, so the board has no blank stretch.
    const stacks = places.filter((s) => !drop.has(s.id)).map((s) => (s.id === titled ? s : { ...s, zone: s.zone - used[1] + Math.max(1, used[0]) }));
    next = { ...next, stacks, elements: pieces.filter((e) => !drop.has(e.stack)), belowDrawing: drop.has(next.belowDrawing) ? "" : next.belowDrawing };
  }
  return next;
}
