/**
 * The two tutors a student can pick for OmegaX. Pure data and parsing, no React:
 * the picker, the class avatar and the tests all read the same list.
 *
 * Both are flat line drawings (public/omegax-tutors/*.svg): vector, so they stay
 * sharp at any size and weigh a few KB; no 3D, no model-generated faces, so they
 * can never come out deformed. The choice is a preference of the person, kept in
 * the browser; the class falls back to the first tutor when nothing was chosen.
 */

export type OmegaXTutorId = "tomas" | "valeria";

export type OmegaXTutor = {
  id: OmegaXTutorId;
  name: string;
  /** One short line under the name on the picker card. */
  tagline: string;
  /** What the tutor sounds like when it teaches (used by the picker and, later, the voice persona). */
  personality: string;
  /** Public path of the drawing. */
  image: string;
  /** Accent colour of the card ring and the avatar frame. */
  accent: string;
  /** Soft background behind the drawing. */
  tint: string;
};

export const OMEGAX_TUTORS: readonly OmegaXTutor[] = [
  {
    id: "tomas",
    name: "Tomás",
    tagline: "Enérgico y divertido",
    personality: "Explica con ritmo, ejemplos cotidianos y buen humor; celebra cada avance.",
    image: "/omegax-tutors/tomas.svg",
    accent: "#f08a4b",
    tint: "#fff1e6",
  },
  {
    id: "valeria",
    name: "Valeria",
    tagline: "Cálida y paciente",
    personality: "Explica con calma, paso a paso, y repite de otra forma hasta que se entienda.",
    image: "/omegax-tutors/valeria.svg",
    accent: "#4fb5a9",
    tint: "#e6f6f3",
  },
] as const;

export const DEFAULT_OMEGAX_TUTOR: OmegaXTutorId = "tomas";

/** Where the browser keeps the choice. */
export const OMEGAX_TUTOR_STORAGE_KEY = "omegax.tutor";

/** Any value (query string, storage, JSON) to a valid tutor id; anything else is the default. */
export function parseOmegaXTutorId(value: unknown): OmegaXTutorId {
  return OMEGAX_TUTORS.some((tutor) => tutor.id === value) ? (value as OmegaXTutorId) : DEFAULT_OMEGAX_TUTOR;
}

export function getOmegaXTutor(id: unknown): OmegaXTutor {
  const parsed = parseOmegaXTutorId(id);
  return OMEGAX_TUTORS.find((tutor) => tutor.id === parsed) ?? OMEGAX_TUTORS[0];
}

/** Reads the saved choice; storage can be blocked (private mode), so it never throws. */
export function readStoredOmegaXTutor(storage: Pick<Storage, "getItem"> | null | undefined): OmegaXTutorId {
  try {
    return parseOmegaXTutorId(storage?.getItem(OMEGAX_TUTOR_STORAGE_KEY));
  } catch {
    return DEFAULT_OMEGAX_TUTOR;
  }
}

export function storeOmegaXTutor(storage: Pick<Storage, "setItem"> | null | undefined, id: OmegaXTutorId): void {
  try {
    storage?.setItem(OMEGAX_TUTOR_STORAGE_KEY, id);
  } catch {
    /* a blocked storage only means the choice is not remembered */
  }
}
