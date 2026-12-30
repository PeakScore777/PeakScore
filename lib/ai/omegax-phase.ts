import { MITOSIS_STAGES, type MitosisStage } from "./omegax-science-diagrams";

/**
 * ONE authority for the phase of a dividing cell. The only thing that decides which phase the board is in is the moment the
 * drawing itself is at; the tab, the text, the labels and the subtitle read it from here. A change of phase is a transaction:
 * while the cell is changing nobody claims the new phase, and when it arrives everything takes it in the same render.
 */
export type PhaseState = {
  /** The phase everything on the board shows. */
  phase: MitosisStage;
  /** Where the cell is going, only while it is changing. */
  towards?: MitosisStage;
  /** The hand has finished this phase and its labels are out: only then may the cell leave it. */
  ready?: boolean;
};
const last = MITOSIS_STAGES.length - 1;
export const phaseAt = (moment: number): MitosisStage => MITOSIS_STAGES[Math.max(0, Math.min(last, Math.round(moment)))];

/** `moment`: where the drawing is (−1, not reported yet: it is being drawn for the first time at the phase asked for). */
export function readPhase(asked: MitosisStage | undefined, moment: number, changing: boolean): PhaseState {
  const goal = asked ?? "interfase"; if (moment < 0) return { phase: goal };
  const here = phaseAt(moment); return here !== goal ? { phase: here, towards: goal } : changing && Math.abs(moment - MITOSIS_STAGES.indexOf(goal)) > 0.001 ? { phase: here, towards: goal } : { phase: goal };
}

/** The journey from one moment to a phase, one phase at a time with a rest in each: a cell never jumps from prophase to anaphase. */
export function phaseSteps(from: number, to: number, msPerPhase: number, rest = 420): Array<{ from: number; to: number; total: number }> {
  const out: Array<{ from: number; to: number; total: number }> = [], dir = Math.sign(to - from); let at = from;
  while (dir && Math.abs(to - at) > 0.001) {
    const next = dir > 0 ? Math.min(to, Math.floor(at + 0.001) + 1) : Math.max(to, Math.ceil(at - 0.001) - 1);
    out.push({ from: at, to: next, total: Math.max(500, msPerPhase * Math.abs(next - at)) }); at = next;
    if (Math.abs(to - at) > 0.001 && rest) out.push({ from: at, to: at, total: rest });
  }
  return out;
}

const NAMES: Array<[MitosisStage, RegExp]> = [["prometafase", /\bprometafase\b/i], ["profase", /\bprofase\b/i], ["metafase", /\bmetafase\b/i], ["anafase", /\banafase\b/i], ["telofase", /\btelofase\b/i], ["citocinesis", /\bcitocinesis\b/i], ["interfase", /\binterfase\b/i]];
const LOOKING_BACK = /\b(recuerda|recordemos|antes de|antes del?|despu[eé]s de|anterior|a diferencia|compar\w+|igual que|como en|ven[ií]a|viene de|ya vimos|m[aá]s adelante|luego vendr[aá]|prep[aá]ra\w*|falta|todav[ií]a no|a[uú]n no)\b|\?/i;
/**
 * The phase a sentence is explaining, only when it is unmistakable: it opens with it and names no other. "Recuerda que en la
 * profase…" looks back and does not move the cell.
 */
export function phaseOfLine(text: string): MitosisStage | null {
  const named = NAMES.filter(([, test]) => test.test(text)); if (named.length !== 1) return null;
  const at = text.search(named[0][1]); return at > 48 || LOOKING_BACK.test(text.slice(0, at + 24)) ? null : named[0][0];
}
