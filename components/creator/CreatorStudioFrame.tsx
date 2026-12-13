"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import CreatorCourseWizard from "./CreatorCourseWizard";
import { CreatorStudioContext, type CreatorContentKind } from "./CreatorStudioContext";

type Props = { children: ReactNode };

export default function CreatorStudioFrame({ children }: Props) {
  const [createType, setCreateType] = useState<CreatorContentKind | null>(null);
  const [mobileRestrictionOpen, setMobileRestrictionOpen] = useState(false);

  function openCreator(type: CreatorContentKind) {
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches) {
      setMobileRestrictionOpen(true);
      return;
    }
    setCreateType(type);
  }

  return (
    <CreatorStudioContext.Provider value={{ openCreator }}>
      <div className="creator-studio-frame min-h-[calc(100dvh-76px)] bg-[#080808] text-[#edf1ed]">
        {children}
      </div>
      {mobileRestrictionOpen && (
        <div className="fixed inset-0 z-[10120] grid place-items-center bg-black/75 px-5 py-6 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="creator-mobile-upload-title" className="w-full max-w-[390px] rounded-2xl border border-white/10 bg-[#111111] p-6 text-white shadow-2xl">
            <h2 id="creator-mobile-upload-title" className="text-lg font-extrabold">Cursos y materiales desde escritorio</h2>
            <p className="mt-3 text-sm leading-6 text-white/65">En móvil solo puedes publicar Shorts desde el botón + de la barra inferior. Para subir cursos o materiales, abre PeakScore desde un computador.</p>
            <button type="button" onClick={() => setMobileRestrictionOpen(false)} className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-white px-5 text-sm font-bold text-black">Entendido</button>
          </section>
        </div>
      )}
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
