import type { Metadata } from "next";
import RankingPage from "@/components/comunidad/ranking/RankingPage";

export const metadata: Metadata = {
  title: "Ranking · Comunidad PeakScore",
  description: "Los mejores aventureros de PeakScore ordenados por experiencia: semanal, mensual y general.",
};

export default function ComunidadRankingPage() {
  return <RankingPage />;
}
