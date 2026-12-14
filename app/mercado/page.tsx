import type { Metadata } from "next";
import MarketPage from "@/components/avatar/MarketPage";

export const metadata: Metadata = {
  title: "Mercado | PeakScore",
  description: "Miles de personajes, ropa, cabello, accesorios y equipo pixel-art para tu avatar.",
};

export default function MercadoPage() {
  return <MarketPage />;
}
