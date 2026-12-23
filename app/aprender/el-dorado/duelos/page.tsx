import type { Metadata } from "next";
import DuelosApp from "@/components/game/duelos/DuelosApp";

export const metadata: Metadata = { title: "El Dorado · Arena de Duelos | PeakScore", description: "Plaza multijugador de El Dorado: camina, forma grupo y entra a duelos 1v1 a 5v5 de preguntas Saber 11." };

export default function Page() {
  return <DuelosApp />;
}
