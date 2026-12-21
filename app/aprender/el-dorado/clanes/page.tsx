import type { Metadata } from "next";
import ClanesApp from "@/components/game/clanes/ClanesApp";

export const metadata: Metadata = { title: "El Dorado · Clanes" };

export default function Page() {
  return <ClanesApp />;
}
