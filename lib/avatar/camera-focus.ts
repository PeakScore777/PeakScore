/**
 * Cámara del avatar al estilo Roblox: al elegir una categoría, la vista se
 * acerca a esa parte del cuerpo (cabeza para sombreros, piernas para
 * pantalones, pies para calzado…). y = punto vertical del cuadro LPC (0–100 %)
 * donde se centra el acercamiento; scale = cuánto se acerca.
 */
export type CameraFocus = { zone: "full" | "head" | "neck" | "torso" | "back" | "legs" | "feet" | "hands"; y: number; scale: number };

// Medido sobre el lienzo LPC: el personaje ocupa del 35 % (pelo) al 87 % (pies) del cuadro.
const ZONES: Record<CameraFocus["zone"], Omit<CameraFocus, "zone">> = {
  full: { y: 61, scale: 1 },
  head: { y: 45, scale: 2.2 },
  neck: { y: 52, scale: 1.9 },
  torso: { y: 62, scale: 1.7 },
  back: { y: 60, scale: 1.35 },
  hands: { y: 67, scale: 1.8 },
  legs: { y: 76, scale: 1.8 },
  feet: { y: 84, scale: 2.1 },
};

const BY_GROUP: Record<string, CameraFocus["zone"]> = {
  // Cuerpo
  piel: "full", cabezas: "head", expresion: "head", ojos: "head", nariz: "head", orejas: "head", cuernos: "head", colas: "legs", extras: "full",
  // Cabello
  corto: "head", largo: "head", recogido: "head", afro: "head", mechones: "head", vello: "head",
  // Ropa
  camisas: "torso", abrigos: "torso", vestidos: "torso", armaduras: "torso", pantalones: "legs", faldas: "legs", cintura: "torso", calzado: "feet", manos: "hands",
  // Accesorios
  alas: "back", capas: "back", espalda: "back", sombreros: "head", cascos: "head", tocados: "head", joyas: "neck", rostro: "head",
  // Equipo
  escudos: "full", espadas: "full", contundentes: "full", astas: "full", distancia: "full", magia: "full", herramientas: "full", blasones: "full",
};

const BY_CATEGORY: Record<string, CameraFocus["zone"]> = {
  cuerpo: "full", cabello: "head", ropa: "torso", accesorios: "head", equipo: "full",
};

export function cameraFocus(category: string | null | undefined, group?: string | null): CameraFocus {
  const zone = (group && BY_GROUP[group]) || (category && BY_CATEGORY[category]) || "full";
  return { zone, ...ZONES[zone] };
}
