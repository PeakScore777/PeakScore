/** Las cinco evoluciones de la misma criatura. No depende de three.js: lo usa también la interfaz. */

export interface FireColors {
  core: string;
  mid: string;
  tip: string;
  rim: string;
}

export interface TierProfile {
  from: number;
  name: string;
  /** Identificador neutral del modelo: public/creatures/<asset>_v01.glb */
  asset: string;
  /** Tamaño en pantalla respecto a la etapa más grande. */
  scale: number;
  colors: FireColors;
  /** Velocidad de los gestos y brasas alrededor. */
  tempo: number;
  embers: number;
}

export const TIERS: readonly TierProfile[] = [
  { from: 0, name: "Chispa", asset: "fireling_spark", scale: 0.86, colors: { core: "#ffdc3c", mid: "#ff9d12", tip: "#ff5c0a", rim: "#ff7a0f" }, tempo: 1.25, embers: 2 },
  { from: 7, name: "Llama", asset: "fireling_flame", scale: 0.9, colors: { core: "#ffd433", mid: "#ff8c0e", tip: "#f94408", rim: "#ff6a0c" }, tempo: 1.1, embers: 4 },
  { from: 30, name: "Hoguera", asset: "fireling_bonfire", scale: 0.94, colors: { core: "#ffca2c", mid: "#ff790c", tip: "#ee2f08", rim: "#fb540a" }, tempo: 1, embers: 7 },
  { from: 100, name: "Volcán", asset: "fireling_volcano", scale: 0.98, colors: { core: "#ffb524", mid: "#f95a0a", tip: "#c81a08", rim: "#e03a08" }, tempo: 0.88, embers: 9 },
  { from: 365, name: "Leyenda", asset: "fireling_legend", scale: 1, colors: { core: "#ffe45a", mid: "#ffae17", tip: "#f55a08", rim: "#ff8f0e" }, tempo: 0.95, embers: 12 },
];

export const tierIndexFor = (streak: number) => TIERS.reduce((found, tier, index) => (streak >= tier.from ? index : found), 0);

/**
 * La evolución sale de la MEJOR racha y nunca retrocede; la racha de hoy solo decide la energía.
 * `pending` es la etapa recién alcanzada que falta celebrar: hasta entonces se ve la anterior.
 * Una etapa ganada en el pasado se ve siempre, aunque nunca se celebrara.
 */
export function evolutionOf({ best, todayStreak, celebratedTier }: { best: number; todayStreak: number; celebratedTier: number }) {
  const reached = tierIndexFor(Math.max(best, todayStreak)), fresh = tierIndexFor(todayStreak) === reached && reached > celebratedTier;
  return { reached, shown: fresh ? celebratedTier : reached, pending: fresh ? reached : null };
}

export type StreakPhase = "frozen" | "celebrating" | "active";
