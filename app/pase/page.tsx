import type { Metadata } from "next";
import BattlePassPage from "@/components/battle-pass/BattlePassPage";

export const metadata: Metadata = {
  title: "Pase Estelar | PeakScore",
  description: "Gana estrellas estudiando y desbloquea recompensas gratis y premium para tu avatar.",
};

export default function PasePage() {
  return <BattlePassPage />;
}
