/**
 * Estado de energía de cualquier criatura. Sale de los datos reales de la racha,
 * nunca de un interruptor de la interfaz, y no quita prendas ni mascotas.
 */
export type EnergyState = "ACTIVE" | "LOW_ENERGY" | "DORMANT" | "REIGNITING";

export interface EnergyInput {
  /** Hoy ya hizo su actividad. */
  litToday: boolean;
  /** Números que reporta el servidor: el de hoy tras encender y el vigente. */
  streak: number;
  nextStreak: number;
  /** La animación de encendido está en curso. */
  reigniting?: boolean;
}

export function energyFor({ litToday, streak, nextStreak, reigniting }: EnergyInput): EnergyState {
  if (reigniting) return "REIGNITING";
  if (litToday) return "ACTIVE";
  // Si al encender la cuenta sigue, la racha está viva y solo espera la actividad de hoy.
  return streak > 0 && nextStreak > streak ? "LOW_ENERGY" : "DORMANT";
}

/** Cuánta vida muestra el cuerpo: color, brillo y párpados. */
export const VITALITY: Record<EnergyState, number> = { ACTIVE: 1, LOW_ENERGY: 0.45, DORMANT: 0.12, REIGNITING: 1 };

export const ENERGY_LABEL: Record<EnergyState, { name: string; about: string }> = {
  ACTIVE: { name: "Encendida", about: "Tu racha de hoy ya cuenta." },
  LOW_ENERGY: { name: "Con poca energía", about: "Descansa mientras llega la actividad de hoy." },
  DORMANT: { name: "En reposo", about: "Conserva todo lo que ganaste y despierta con tu próxima actividad." },
  REIGNITING: { name: "Encendiéndose", about: "Recupera su energía." },
};
