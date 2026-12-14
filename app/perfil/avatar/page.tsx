import type { Metadata } from "next";
import AvatarStudio from "@/components/avatar/AvatarStudio";

export const metadata: Metadata = {
  title: "Avatar | PeakScore",
  description: "Crea tu personaje pixel-art pieza por pieza.",
};

export default function AvatarPage() {
  return <AvatarStudio />;
}
