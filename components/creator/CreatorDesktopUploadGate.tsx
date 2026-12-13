"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CreatorCourseWizard from "./CreatorCourseWizard";

export default function CreatorDesktopUploadGate({ initialType = "course" }: { initialType?: "course" | "material" }) {
  const [desktopAvailable, setDesktopAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 761px)");
    const update = () => setDesktopAvailable(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  if (desktopAvailable === null) {
    return <main className="min-h-[calc(100dvh-76px)] bg-[#080808]" aria-busy="true" />;
  }

  if (!desktopAvailable) {
    return (
      <main className="grid min-h-[calc(100dvh-76px)] place-items-center bg-[#080808] px-6 py-12 text-white">
        <section className="w-full max-w-[420px] text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl border border-white/10 bg-white/[.04] text-2xl font-black">+</div>
          <h1 className="mt-6 text-xl font-extrabold tracking-tight">Publica Shorts desde tu móvil</h1>
          <p className="mt-3 text-sm leading-6 text-white/60">En móviles puedes crear Shorts y Chispas. La creación y subida de cursos o materiales está disponible desde un computador.</p>
          <Link href="/explorador" className="mt-7 inline-flex min-h-11 items-center justify-center rounded-full bg-white px-6 text-sm font-bold text-black">Volver a Videos</Link>
        </section>
      </main>
    );
  }

  return <CreatorCourseWizard initialType={initialType} />;
}
