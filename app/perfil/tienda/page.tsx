import type { Metadata } from "next";
import AvatarShopPage from "@/components/avatar/AvatarShopPage";

export const metadata: Metadata = {
  title: "Tienda | PeakScore",
  description: "Personajes completos y piezas pixel-art para tu avatar.",
};

export default function TiendaPage() {
  return <AvatarShopPage />;
}
