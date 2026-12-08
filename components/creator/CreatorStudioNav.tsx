"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Clapperboard, FilePlus2, LayoutDashboard, Library, Plus } from "lucide-react";

export default function CreatorStudioNav() {
  const pathname = usePathname();
  const contentActive = pathname.startsWith("/profesor/contenido");
  const panelActive = pathname === "/profesor";

  const linkClass = (active: boolean) =>
    "flex min-h-11 items-center gap-3 rounded-lg px-3 text-[13px] font-semibold transition-colors " +
    (active
      ? "bg-[#292b2a] text-white"
      : "text-[#b9bfba] hover:bg-[#222524] hover:text-white");

  return (
    <>
      <aside className="hidden w-[232px] shrink-0 border-r border-[#292d2b] bg-[#171918] px-3 py-5 text-white lg:flex lg:flex-col">
        <div className="mb-8 px-3">
          <p className="text-[9px] font-extrabold uppercase tracking-[.2em] text-[#8d9690]">PeakScore</p>
          <h1 className="mt-1 text-[20px] font-extrabold tracking-[-.04em]">Creator Studio</h1>
          <p className="mt-1 text-[11px] text-[#828b85]">Centro de contenido</p>
        </div>

        <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[.15em] text-[#737c76]">Workspace</p>
        <nav className="space-y-1" aria-label="Navegación de Creator Studio">
          <Link href="/profesor" className={linkClass(panelActive)}>
            <LayoutDashboard className="h-[18px] w-[18px]" strokeWidth={1.8} />
            Panel
          </Link>
          <Link href="/profesor/contenido" className={linkClass(contentActive)}>
            <Library className="h-[18px] w-[18px]" strokeWidth={1.8} />
            Contenido
          </Link>
        </nav>

        <div className="mt-8">
          <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[.15em] text-[#737c76]">Crear</p>
          <nav className="space-y-1">
            <Link href="/profesor/crear" className={linkClass(false)}>
              <Clapperboard className="h-[18px] w-[18px]" strokeWidth={1.8} />
              Crear curso
            </Link>
            <Link href="/profesor/material" className={linkClass(false)}>
              <FilePlus2 className="h-[18px] w-[18px]" strokeWidth={1.8} />
              Subir material
            </Link>
          </nav>
        </div>

        <div className="mt-auto border-t border-[#2a2e2b] pt-4">
          <div className="rounded-lg bg-[#202422] p-3">
            <p className="text-[11px] font-semibold text-[#d9dfda]">Contenido para Saber 11</p>
            <p className="mt-1 text-[10px] leading-4 text-[#87918a]">Organiza clases y recursos para tus estudiantes.</p>
          </div>
          <Link href="/profesor/crear" className="mt-3 flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#238447] px-3 text-xs font-bold text-white transition-colors hover:bg-[#1c713b]">
            <Plus className="h-4 w-4" />
            Crear contenido
          </Link>
        </div>
      </aside>

      <div className="flex gap-2 overflow-x-auto border-b border-[#292d2b] bg-[#171918] px-4 py-2 lg:hidden">
        <Link href="/profesor" className={"inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold " + (panelActive ? "bg-[#292b2a] text-white" : "text-[#b9bfba]")}>
          <LayoutDashboard className="h-4 w-4" /> Panel
        </Link>
        <Link href="/profesor/contenido" className={"inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold " + (contentActive ? "bg-[#292b2a] text-white" : "text-[#b9bfba]")}>
          <Library className="h-4 w-4" /> Contenido
        </Link>
        <Link href="/profesor/crear" className="inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#b9bfba]">
          <Clapperboard className="h-4 w-4" /> Curso
        </Link>
        <Link href="/profesor/material" className="inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#b9bfba]">
          <BookOpen className="h-4 w-4" /> Material
        </Link>
      </div>
    </>
  );
}
