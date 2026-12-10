import type { Metadata } from "next";
import Pricing from "@/components/Pricing";

export const metadata: Metadata = {
  title: "Planes PeakScore | Premium",
  description: "Conoce los planes de PeakScore y el acceso Premium para preparar Saber 11.",
};

export default function PricingPage() {
  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#080808]">
      <Pricing />
    </main>
  );
}
