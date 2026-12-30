import { notFound } from "next/navigation";
import type { ReactNode } from "react";

/** Test bench of NEMESIS (no session needed). It does not exist in production. */
export default function NemesisDevLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
