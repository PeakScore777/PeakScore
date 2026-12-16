import type { Metadata } from "next";
import JuegoApp from "@/components/game/JuegoApp";

export const metadata: Metadata = {
  title: "El Dorado: Los Saberes Perdidos | PeakScore",
  description: "Un juego de pixel art para aprender biología del ICFES: vence a las criaturas del Olvido recordando conceptos.",
};

export default function ElDoradoPage() {
  return <JuegoApp />;
}
