import type { Metadata } from "next";
import ComparacionCasas from "@/components/game/ComparacionCasas";

export const metadata: Metadata = { title: "El Dorado · Comparar casas", robots: { index: false } };

/** Escena de comparación: el arte actual de las casas junto a los edificios de StarterVillage, a la misma escala del juego. */
export default function Page() {
  return <ComparacionCasas />;
}
