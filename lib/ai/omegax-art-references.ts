/**
 * Reference images for FLUX.2 Klein (up to four, each smaller than 512×512,
 * sent as `input_image_0..3` in the multipart body). Documented by Cloudflare:
 * developers.cloudflare.com/changelog/post/2026-01-15-flux-2-klein-4b-workers-ai/
 *
 * A reference is never arbitrary: it has a PURPOSE, a licence the project
 * accepts and a documented source. The registry is EMPTY on purpose: no
 * licensed reference has been reviewed and added yet, and the sandbox cannot
 * download any. Whether references really keep scenery consistent between
 * generations has NOT been tested; nothing in the product claims it.
 */
import { pngSize } from "./omegax-art-direction";
import { ACCEPTED_LICENSES, type AssetLicense } from "./omegax-assets";

export type ReferencePurpose = "style" | "architecture" | "vehicle" | "composition" | "character";

export type ArtReference = {
  id: string;
  purpose: ReferencePurpose;
  /** Path of the file under public/omegax-art/refs/. */
  file: string;
  width: number;
  height: number;
  license: AssetLicense;
  source: string;
  author: string;
  /** Topics this reference serves (matched against the scene text). */
  topics: RegExp;
};

export const MAX_REFERENCES = 4;
export const MAX_REFERENCE_SIDE = 511;

export const ART_REFERENCES: ArtReference[] = [];

export function validateReferences(refs: readonly ArtReference[]): string[] {
  const problems: string[] = [];
  if (refs.length > MAX_REFERENCES) problems.push(`máximo ${MAX_REFERENCES} referencias, hay ${refs.length}`);
  const purposes = new Set<string>();
  for (const ref of refs) {
    if (!ref.purpose) problems.push(ref.id + ": sin propósito");
    if (purposes.has(ref.purpose)) problems.push(ref.id + ": propósito repetido (" + ref.purpose + ")");
    purposes.add(ref.purpose);
    if (ref.width > MAX_REFERENCE_SIDE || ref.height > MAX_REFERENCE_SIDE) problems.push(`${ref.id}: ${ref.width}×${ref.height} debe ser menor que 512×512`);
    if (!ACCEPTED_LICENSES.includes(ref.license)) problems.push(ref.id + ": licencia no aceptada");
    if (!ref.source.trim() || !ref.author.trim()) problems.push(ref.id + ": sin procedencia documentada");
  }
  return problems;
}

/** The references for a scene, in the order the model receives them (index = input_image_N). */
export function referencesFor(sceneText: string, registry: readonly ArtReference[] = ART_REFERENCES): ArtReference[] {
  const order: ReferencePurpose[] = ["style", "architecture", "vehicle", "composition", "character"];
  return registry
    .filter((ref) => ref.topics.test(sceneText))
    .sort((a, b) => order.indexOf(a.purpose) - order.indexOf(b.purpose))
    .slice(0, MAX_REFERENCES);
}

/** Checks the real bytes of a loaded reference against its declaration. */
export function referenceBytesOk(ref: ArtReference, bytes: Uint8Array): boolean {
  const size = pngSize(bytes);
  return !size || (size.width === ref.width && size.height === ref.height);
}
