/**
 * Reference photographs of documented people, sent to FLUX.2 Klein as `input_image_N` so the model copies the real face instead
 * of guessing it from words. The files are NOT part of the repository (referencias-personajes/ is ignored by git): whoever runs
 * the app puts a photo there named after the character id (gaitan.jpg, bolivar.png…). That keeps the project from shipping
 * pictures whose licence nobody has reviewed. A missing file is skipped without any error: the spec then relies on the words.
 * Klein takes at most four references, each smaller than 512×512; every photo is reduced to fit.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { personOf, type ImageSpec } from "./omegax-image-spec";

export const REFERENCIAS_DIR = "referencias-personajes";
const EXTENSIONS = ["png", "jpg", "jpeg", "webp"];
export type LoadedReference = { purpose: string; data: Uint8Array; mime: string };

/**
 * `taken` is how many references the caller already holds (they come first). `indices` maps a subject index to the
 * 1-based number of its photo among all the references the model will receive.
 */
export async function loadCharacterReferences(spec: ImageSpec, taken = 0, dir = path.join(process.cwd(), REFERENCIAS_DIR)): Promise<{ refs: LoadedReference[]; indices: Record<number, number> }> {
  const refs: LoadedReference[] = [], indices: Record<number, number> = {}, used = new Set<string>();
  let make: typeof import("sharp").default | null = null;
  for (let i = 0; i < spec.subjects.length && taken + refs.length < 4 && refs.length < 2; i++) {
    const person = personOf(spec.subjects[i]);
    if (!person || used.has(person.id)) continue;
    used.add(person.id);
    for (const ext of EXTENSIONS) {
      try {
        const bytes = await readFile(path.join(dir, `${person.id}.${ext}`));
        make ??= (await import("sharp")).default;
        const resized = await make(bytes).rotate().resize(511, 511, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
        refs.push({ purpose: "character", data: new Uint8Array(resized), mime: "image/png" });
        indices[i] = taken + refs.length;
        break;
      } catch { /* no file with this extension: try the next, then give up quietly */ }
    }
  }
  return { refs, indices };
}
