import { findTemperament, type Trait } from "@/lib/creature/dna";
import { settle } from "@/lib/creature/equipment";
import { findForm, formOwned, type FormId } from "@/lib/creature/forms";
import { parseLineup, type Lineup } from "@/lib/creature/variants";
import { CHESTS, OUTFITS, SLOTS, allowedLook, findChest, sameLook, findItem, wearsAll, type Look, type Progress } from "./catalog";

export interface SavedSet {
  name: string;
  look: Look;
}

/** Lo que la página necesita saber de la racha de un estudiante. */
export interface StreakState extends Progress {
  /** Racha guardada en el perfil. */
  streak: number;
  /** Racha que tendrá (o ya tiene) al encender la llama hoy. */
  todayStreak: number;
  litToday: boolean;
  /** Mejor racha: decide qué cofres son suyos, aunque la llama se congele. */
  best: number;
  /** Cofres abiertos, identificados por su día. */
  opened: number[];
  /** Última evolución que ya se celebró: no se repite en cada visita. */
  celebratedTier: number;
  /** Conjuntos completos que ya se celebraron. */
  outfits: string[];
  look: Look;
  sets: SavedSet[];
  /** Forma elemental activa; `null` es la criatura base. */
  form: FormId | null;
  /** Semilla del linaje: sale de la cuenta en el servidor y no se guarda. */
  seed: number;
  /** Variante elegida de cada especie. */
  lineup: Lineup;
  /** Nombre y carácter que eligió el estudiante. */
  name: string;
  temperament: Trait | null;
  /** Fecha (AAAA-MM-DD) en que se celebró cada etapa, por posición. */
  dates: string[];
}

/** Parte que se guarda en la cuenta. */
export type StoredStreak = Pick<StreakState, "best" | "opened" | "celebratedTier" | "outfits" | "look" | "sets" | "form" | "lineup" | "name" | "temperament" | "dates">;

export const MAX_SETS = 6;
export const MAX_SET_NAME = 24;
export const MAX_TIER = 4;
export const MAX_NAME = 16;

export const wholeNumber = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0);

export function parseLook(value: unknown, progress: Progress): Look {
  if (typeof value !== "object" || value === null) return {};
  const raw = value as Record<string, unknown>;
  const look: Look = {};
  for (const { id } of SLOTS) {
    const entry = raw[id];
    if (typeof entry === "string" && findItem(id, entry)) look[id] = entry;
  }
  return settle(allowedLook(look, progress));
}

/** Solo letras, cifras, espacios y guiones: el nombre aparece en una tarjeta que se puede compartir. */
export const parseName = (value: unknown) =>
  typeof value === "string" ? value.normalize("NFC").replace(/[^\p{L}\p{N} '-]/gu, "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME) : "";
export const parseTemperament = (value: unknown): Trait | null => findTemperament(value)?.id ?? null;
/** El armario es de la llama: con una mascota mítica elegida se puede mirar, pero no equipar. */
export const CLOSET_LOCKED = "El armario pertenece a tu llama de racha. Vuelve a tu mascota original para personalizarla.";
export const closetLocked = (form: unknown): boolean => form !== null && form !== undefined;

/** ¿Este guardado cambiaría la ropa o los conjuntos con una mítica elegida? Cambiar de especie nunca los toca. */
export const closetViolation = (form: unknown, before: { look: Look; sets: unknown }, after: { look: Look; sets: unknown }): boolean =>
  closetLocked(form) && (!sameLook(after.look, before.look) || JSON.stringify(after.sets) !== JSON.stringify(before.sets));

/** Una forma que la mejor racha no alcanza nunca se guarda. */
export function parseForm(value: unknown, best: number): FormId | null {
  const form = findForm(value);
  return form && formOwned(form, best) ? form.id : null;
}
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const parseDates = (value: unknown): string[] =>
  typeof value === "string" ? value.split(".").slice(0, MAX_TIER + 1).map((entry) => (DATE.test(entry) ? entry : "")) : [];

export function parseSets(value: unknown, progress: Progress): SavedSet[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_SETS).flatMap((entry: unknown) => {
    if (typeof entry !== "object" || entry === null) return [];
    const { name, look } = entry as { name?: unknown; look?: unknown };
    const parsed = parseLook(look, progress);
    if (Object.keys(parsed).length === 0) return [];
    const label = typeof name === "string" ? name.trim().slice(0, MAX_SET_NAME) : "";
    return [{ name: label || "Conjunto", look: parsed }];
  });
}

/* ---------- formato compacto: `app_metadata` viaja dentro de la sesión ---------- */

/** Días abiertos en base 36 separados por puntos: "1.2.3.a.1c". */
const packDays = (days: readonly number[]) => days.map((day) => day.toString(36)).join(".");
const unpackDays = (value: unknown, best: number): number[] => {
  if (typeof value !== "string") return [];
  const days = new Set(value.split(".").map((part) => Number.parseInt(part, 36)));
  return CHESTS.filter(({ day }) => day <= best && days.has(day)).map(({ day }) => day);
};
/** Código estable de tres cifras por conjunto: no depende del orden del catálogo. */
export const outfitCode = (id: string) => {
  let hash = 7;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 131 + id.charCodeAt(i)) % 46_656;
  return hash.toString(36).padStart(3, "0");
};
/** Se leen los códigos y también los identificadores completos que guardaban las versiones anteriores. */
const outfitCodes = new Map(OUTFITS.flatMap((outfit) => [[outfit.id, outfit.id], [outfitCode(outfit.id), outfit.id]]));

export interface PackedStreak {
  best: number;
  o: string;
  t: number;
  c: string;
  look: Look;
  sets: SavedSet[];
  f?: FormId;
  v?: Lineup;
  n?: string;
  m?: Trait;
  d?: string;
}
export const packStored = ({ best, opened, celebratedTier, outfits, look, sets, form, lineup, name, temperament, dates }: StoredStreak): PackedStreak => ({
  best, o: packDays(opened), t: celebratedTier, c: outfits.map(outfitCode).join("."), look, sets,
  ...(form && { f: form }), ...(Object.keys(lineup).length > 0 && { v: lineup }), ...(name && { n: name }), ...(temperament && { m: temperament }), ...(dates.length > 0 && { d: dates.join(".") }),
});
export function unpackStored(value: unknown, streak: number, seed = 0): StoredStreak {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Partial<Record<keyof PackedStreak, unknown>>;
  const best = Math.max(wholeNumber(raw.best), streak);
  const progress: Progress = { best, opened: unpackDays(raw.o, best) };
  return {
    best, opened: [...progress.opened],
    celebratedTier: Math.min(MAX_TIER, wholeNumber(raw.t)),
    outfits: typeof raw.c === "string" ? [...new Set(raw.c.split(".").flatMap((code) => outfitCodes.get(code) ?? []))] : [],
    look: parseLook(raw.look, progress), sets: parseSets(raw.sets, progress),
    form: parseForm(raw.f, best), lineup: parseLineup(raw.v, seed, best), name: parseName(raw.n), temperament: parseTemperament(raw.m), dates: parseDates(raw.d),
  };
}

/* ---------- operaciones: puras, repetibles y comprobadas en el servidor ---------- */

/** Abre un cofre. Repetirlo no cambia nada; un cofre que no alcanzó devuelve null. */
export function openChest<T extends StoredStreak>(state: T, day: unknown): T | null {
  if (typeof day !== "number" || !findChest(day) || day > state.best) return null;
  if (state.opened.includes(day)) return state;
  return { ...state, opened: [...state.opened, day].sort((a, b) => a - b) };
}

/** Cambia la ropa y anota los conjuntos que se completan por primera vez. */
export function wearLook<T extends StoredStreak>(state: T, value: unknown): T {
  const look = parseLook(value, state);
  const complete = OUTFITS.filter((outfit) => wearsAll(look, outfit.look) && !state.outfits.includes(outfit.id)).map((outfit) => outfit.id);
  return { ...state, look, outfits: complete.length > 0 ? [...state.outfits, ...complete] : state.outfits };
}

/** Anota las etapas celebradas y su fecha. La primera fecha de cada etapa no cambia. */
export function celebrateTier<T extends StoredStreak>(state: T, tier: number, today: string): T {
  if (tier <= state.celebratedTier) return state;
  const dates = Array.from({ length: tier + 1 }, (_, i) => state.dates[i] || (i > state.celebratedTier ? today : ""));
  return { ...state, celebratedTier: tier, dates };
}

const DAY = 86_400_000;
/** Fecha de Bogotá (UTC-5, sin horario de verano) en formato AAAA-MM-DD. */
export const bogotaDate = (now: number) => new Date(now - 5 * 3_600_000).toISOString().slice(0, 10);

/** Reproduce la regla de `update_user_streak` para anunciar el número antes de encender. */
export function projectStreak(streak: number, lastDate: string | null, now: number): { litToday: boolean; todayStreak: number } {
  if (lastDate === bogotaDate(now)) return { litToday: true, todayStreak: Math.max(1, streak) };
  return { litToday: false, todayStreak: lastDate === bogotaDate(now - DAY) ? streak + 1 : 1 };
}
