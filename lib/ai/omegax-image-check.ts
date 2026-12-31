/**
 * Somebody looks at the picture before the student does. The image model paints blind: it scribbles letters on shop signs, glues a
 * microphone to an arm, and nobody knows where in the frame each person ended up. A vision model answers four short questions
 * about the finished picture; the name tag then points at a real head and a broken picture is painted once more.
 * Pure part (the question and how the answer is read); the call lives in the route. If it cannot answer, the picture is shown as it is.
 */
export type SeenPerson = { name: string; /** Head box, percent of the picture. */ x: number; top: number };
export type ImageCheck = { people: SeenPerson[]; /** Readable or fake letters painted somewhere. */ writing: boolean; /** An object fused with a body, a missing or doubled limb. */ broken: boolean; /** What is really seen, one Spanish sentence. */ seen: string };

export const imageCheckPrompt = (names: readonly string[]): string => [
  "Look at this illustration for a history class and answer ONLY with one JSON object.",
  names.length ? `"people": for each of these names, the box of the HEAD (hair to chin) of the figure that plays that person: ${names.map((n) => `"${n}"`).join(", ")}. The first is the main figure. Format [{"name":"…","box_2d":[ymin,xmin,ymax,xmax]}] with integers 0-1000. Leave out a name if no figure clearly plays it.` : '"people": [].',
  '"writing": true if there are letters, words, numbers or letter-like scribbles anywhere (shop signs, walls, banners, papers).',
  '"broken": true if an object is fused with a body, a hand or arm is deformed, or a limb is missing or repeated on a figure in the foreground.',
  '"seen": in Spanish, one sentence of at most 22 words saying who is there, what they do and where.',
].join("\n");

const percent = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1000 ? value / 10 : null);
export function readImageCheck(text: string, names: readonly string[]): ImageCheck | null {
  let raw: unknown;
  try { raw = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); } catch { return null; }
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const people = (Array.isArray(r.people) ? r.people : []).flatMap((item): SeenPerson[] => {
    const p = item as { name?: unknown; box_2d?: unknown } | null, name = names.find((n) => n === p?.name), box = Array.isArray(p?.box_2d) ? p.box_2d.map(percent) : [];
    if (!name || box.length !== 4 || box.some((v) => v === null)) return [];
    const [top, left, bottom, right] = box as number[];
    // A "head" as big as half the picture, or inside out, is not a head.
    return bottom > top && right > left && bottom - top < 60 && right - left < 60 ? [{ name, x: (left + right) / 2, top }] : [];
  });
  return { people: people.filter((p, i) => people.findIndex((q) => q.name === p.name) === i), writing: r.writing === true, broken: r.broken === true, seen: typeof r.seen === "string" ? r.seen.replace(/\s+/g, " ").trim().slice(0, 200) : "" };
}
/** Fewer defects wins; with a tie the first one stays (it is already paid and seen). */
export const betterPicture = (first: ImageCheck, second: ImageCheck | null): "first" | "second" => (second && Number(second.writing) + 2 * Number(second.broken) < Number(first.writing) + 2 * Number(first.broken) ? "second" : "first");
