import type { ReactNode } from "react";

type Props = { children: ReactNode };

export default function CreatorStudioFrame({ children }: Props) {
  return (
    <div className="creator-studio-frame min-h-[calc(100dvh-76px)] bg-[#0f1010] text-[#edf1ed]">
      {children}
    </div>
  );
}
