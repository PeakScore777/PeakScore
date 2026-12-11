"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import CreatorCourseWizard from "./CreatorCourseWizard";
import { CreatorStudioContext, type CreatorContentKind } from "./CreatorStudioContext";

type Props = { children: ReactNode };

export default function CreatorStudioFrame({ children }: Props) {
  const [createType, setCreateType] = useState<CreatorContentKind | null>(null);

  return (
    <CreatorStudioContext.Provider value={{ openCreator: setCreateType }}>
      <div className="creator-studio-frame min-h-[calc(100dvh-76px)] bg-[#080808] text-[#edf1ed]">
        {children}
      </div>
      {createType && (
        <CreatorCourseWizard
          key={createType}
          initialType={createType === "document" ? "material" : createType}
          modalMode
          documentMode={createType === "document"}
          onClose={() => {
            setCreateType(null);
            window.dispatchEvent(new Event("peakscore:creator-materials-refresh"));
            window.dispatchEvent(new Event("peakscore:creator-content-refresh"));
          }}
        />
      )}
    </CreatorStudioContext.Provider>
  );
}
