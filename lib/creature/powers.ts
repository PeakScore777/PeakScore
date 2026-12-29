import type { FormId } from "./forms";

export type PowerId =
  | "bola" | "escudo" | "velocidad" | "teletransporte" | "tornado" | "espada" | "duplicacion" | "explosion"
  | "burbujas" | "fuegos" | "vuelo" | "renacer" | "aullido" | "rugido" | "aliento";
export interface Power {
  id: PowerId;
  name: string;
  from: number;
  /** Duración del poder y espera antes de repetirlo, en segundos. */
  seconds: number;
  cooldown: number;
  /** Solo existe en esa forma: al usarlo, la criatura se transforma primero. */
  form?: FormId;
  about: string;
}

/** Son espectáculo: no dan puntos, no cambian la racha y no gastan nada. */
export const POWERS: readonly Power[] = [
  { id: "bola", name: "Bola de fuego", from: 3, seconds: 2.5, cooldown: 1.5, about: "La carga entre las manos y la lanza." },
  { id: "escudo", name: "Escudo ígneo", from: 10, seconds: 3.6, cooldown: 2, about: "Una esfera de brasas la rodea." },
  { id: "velocidad", name: "Supervelocidad", from: 18, seconds: 2.4, cooldown: 2, about: "Va y vuelve dejando una estela." },
  { id: "burbujas", name: "Burbujas de magma", from: 20, seconds: 3.2, cooldown: 2, form: "salamandra", about: "Hace subir burbujas de lava que revientan." },
  { id: "teletransporte", name: "Teletransporte de brasas", from: 25, seconds: 2.6, cooldown: 2, about: "Se deshace en brasas y aparece al otro lado." },
  { id: "fuegos", name: "Fuegos de zorro", from: 30, seconds: 4.2, cooldown: 2, form: "kitsune", about: "Nueve fuegos bailan a su alrededor." },
  { id: "tornado", name: "Tornado ígneo", from: 40, seconds: 3.4, cooldown: 3, about: "Gira hasta levantar un remolino." },
  { id: "vuelo", name: "Vuelo del Fénix", from: 45, seconds: 5.2, cooldown: 2, form: "fenix", about: "Abre las alas y planea en círculos." },
  { id: "espada", name: "Espada de fuego", from: 55, seconds: 3, cooldown: 2, about: "Forja una hoja de fuego y traza dos tajos." },
  { id: "aullido", name: "Aullido de brasas", from: 60, seconds: 3, cooldown: 2, form: "lobo", about: "Aúlla y las brasas responden en anillos." },
  { id: "duplicacion", name: "Pequeñas llamas", from: 70, seconds: 4.6, cooldown: 3, about: "Cuatro llamitas saltan con ella." },
  { id: "rugido", name: "Rugido solar", from: 80, seconds: 2.8, cooldown: 2.5, form: "leon", about: "La melena brilla y ruge un sol entero." },
  { id: "explosion", name: "Explosión solar", from: 100, seconds: 3, cooldown: 3, about: "Se encoge, junta toda su luz y la suelta." },
  { id: "aliento", name: "Aliento de dragón", from: 120, seconds: 2.9, cooldown: 2.5, form: "dragon", about: "Toma aire y suelta una llamarada." },
  { id: "renacer", name: "Renacimiento", from: 160, seconds: 5, cooldown: 4, form: "fenix", about: "Se pliega, se vuelve luz y renace con las alas abiertas." },
];
export const findPower = (id: unknown) => POWERS.find((power) => power.id === id);
export const powerOwned = (power: Power, best: number) => best >= power.from;
