import type { FireColors } from "@/lib/streak/tiers";

/** Mascotas míticas: seis especies con cuerpo y esqueleto propios. */
export type SpeciesId = "dragon" | "fenix" | "kitsune" | "leon" | "lobo" | "salamandra";
export type FormId = SpeciesId;
export interface ElementalForm {
  id: FormId;
  name: string;
  /** Mejor racha con la que se desbloquea. */
  from: number;
  about: string;
  /** Qué hace cuando está contenta: se muestra en su ficha. */
  habit: string;
  /** Colores de su energía: partículas, luz del suelo y poderes. */
  colors: FireColors;
}

export const FORMS: readonly ElementalForm[] = [
  { id: "salamandra", name: "Salamandra de magma", from: 20, about: "Pequeña, de panza al suelo y cresta de fuego.", habit: "Enrosca la cola y se calienta sola.", colors: { core: "#ffc83c", mid: "#ff7a14", tip: "#b82a10", rim: "#ff5a12" } },
  { id: "kitsune", name: "Kitsune ígneo", from: 30, about: "Un zorro que gana colas con la constancia: empieza con una y llega a nueve.", habit: "Mueve cada cola por su cuenta.", colors: { core: "#fff1cf", mid: "#ff9a2a", tip: "#ff4a1a", rim: "#ff7a1e" } },
  { id: "fenix", name: "Fénix solar", from: 45, about: "Ave de plumas doradas que abre las alas, planea y renace.", habit: "Se acomoda las plumas y canta.", colors: { core: "#ffe04e", mid: "#ffac18", tip: "#ff5a1c", rim: "#ff8a14" } },
  { id: "lobo", name: "Lobo de brasas", from: 60, about: "Pelaje de carbón con brasas en la crin y la cola.", habit: "Corre, salta y aúlla.", colors: { core: "#ffd23a", mid: "#ff8a1e", tip: "#4a3038", rim: "#ff6a14" } },
  { id: "leon", name: "León solar", from: 80, about: "Melena peinada en capas que se enciende cuando ruge.", habit: "Sacude la melena y ruge al sol.", colors: { core: "#ffe58a", mid: "#ffae2a", tip: "#ee4a1c", rim: "#ff8a1e" } },
  { id: "dragon", name: "Dragón ancestral", from: 120, about: "Cuatro patas, alas de membrana y cuernos propios de cada linaje.", habit: "Vuela, ruge y lanza fuego.", colors: { core: "#ffc83c", mid: "#ff6a12", tip: "#a81808", rim: "#ff4a0a" } },
];

export const findForm = (id: unknown) => FORMS.find((form) => form.id === id);
export const formOwned = (form: ElementalForm, best: number) => best >= form.from;
