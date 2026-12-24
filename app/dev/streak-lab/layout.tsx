import type { Metadata } from "next";
import type { ReactNode } from "react";

// Laboratorio interno de animaciones de racha. No forma parte de la
// navegación pública de PeakScore: no se referencia desde ningún menú.
export const metadata: Metadata = {
  title: "Streak Lab — PeakScore",
  robots: { index: false, follow: false },
};

export default function StreakLabLayout({ children }: { children: ReactNode }) {
  return children;
}
