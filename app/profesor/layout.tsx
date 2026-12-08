import type { ReactNode } from "react";
import CreatorStudioFrame from "@/components/creator/CreatorStudioFrame";

export default function CreatorStudioLayout({ children }: { children: ReactNode }) {
  return <CreatorStudioFrame>{children}</CreatorStudioFrame>;
}
