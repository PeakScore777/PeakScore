"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BookOpen,
  ChevronDown,
  Clapperboard,
  FilePlus2,
  LayoutDashboard,
  Library,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  X,
} from "lucide-react";

type Props = { children: ReactNode };

export default function CreatorStudioFrame({ children }: Props) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const panelActive = pathname === "/profesor";
  const contentActive = pathname.startsWith("/profesor/contenido");
  const courseActive = pathname.startsWith("/profesor/crear");
  const materialActive = pathname.startsWith("/profesor/material");

  const navItem = (href: string, label: string, Icon: typeof LayoutDashboard, active: boolean) => (
    <Link
      href={href}
      title={collapsed ? label : undefined}
      onClick={() => setMobileOpen(false)}
      className={
        "group flex min-h-11 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-colors " +
        (active
          ? "bg-[#303431] text-white"
          : "text-[#b9c1bb] hover:bg-[#242925] hover:text-white") +
        (collapsed ? " justify-center px-0" : "")
      }
    >
      <Icon className={"h-[19px] w-[19px] shrink-0 " + (active ? "text-white" : "text-[#a6afa8] group-hover:text-white")} strokeWidth={1.8} />
      {!collapsed && <span>{label}</span>}
    </Link>
  );

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col bg-[#171a18] text-white">
      <div className={"flex h-[74px] shrink-0 items-center border-b border-[#2b302c] " + (collapsed ? "justify-center px-2" : "gap-3 px-5")}>
        <Image src="/peakscore/peakscore-community-mark.svg" alt="PeakScore" width={38} height={38} className="h-9 w-9 shrink-0 rounded-[10px] object-cover" priority />
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-[13px] font-extrabold tracking-[-.02em]">PeakScore</p>
            <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[.17em] text-[#858f88]">Creator Studio</p>
          </div>
        )}
      </div>

      <div className={"flex-1 overflow-y-auto py-4 " + (collapsed ? "px-2" : "px-3")}>
        {!collapsed && <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[.16em] text-[#78827b]">Studio</p>}
        <nav className="space-y-1" aria-label="Navegación de Creator Studio">
          {navItem("/profesor", "Panel", LayoutDashboard, panelActive)}
          {navItem("/profesor/contenido", "Contenido", Library, contentActive)}
        </nav>

        <div className="my-5 border-t border-[#2b302c]" />
        {!collapsed && <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[.16em] text-[#78827b]">Crear</p>}
        <nav className="space-y-1">
          {navItem("/profesor/crear", "Crear curso", Clapperboard, courseActive)}
          {navItem("/profesor/material", "Subir material", FilePlus2, materialActive)}
        </nav>

        {!collapsed && (
          <div className="mt-7 rounded-lg border border-[#2d342e] bg-[#1d231f] p-3">
            <p className="text-[11px] font-semibold text-[#e0e6e1]">Contenido para Saber 11</p>
            <p className="mt-1 text-[10px] leading-4 text-[#8d9890]">Prepara clases y recursos para tus estudiantes.</p>
          </div>
        )}
      </div>

      <div className={"shrink-0 border-t border-[#2b302c] py-3 " + (collapsed ? "px-2" : "px-3")}>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          title={collapsed ? "Expandir menú" : "Contraer menú"}
          className={"flex min-h-9 w-full items-center gap-3 rounded-lg px-3 text-[11px] font-semibold text-[#939e96] transition-colors hover:bg-[#242925] hover:text-white " + (collapsed ? "justify-center px-0" : "")}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" /> Contraer menú</>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="creator-studio-frame min-h-[calc(100dvh-76px)] bg-[#0f1010] text-[#edf1ed]">
      <header className="sticky top-0 z-40 flex h-[58px] items-center justify-between border-b border-[#2b302d] bg-[#111311] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menú"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#c8d0ca] transition-colors hover:bg-[#252a26] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expandir menú lateral" : "Contraer menú lateral"}
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-[#c8d0ca] transition-colors hover:bg-[#252a26] lg:inline-flex"
          >
            {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
          </button>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-extrabold tracking-[.01em] text-[#f0f3f0]">Creator Studio</p>
            <p className="hidden text-[9px] font-semibold uppercase tracking-[.13em] text-[#7d8880] sm:block">PeakScore · Centro de creación</p>
          </div>
        </div>

        <div className="relative flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setCreateOpen((value) => !value)}
            aria-expanded={createOpen}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-[#f0f2f0] px-4 text-[11px] font-bold text-[#202521] transition-colors hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            <span>Crear</span>
            <ChevronDown className="h-3 w-3" />
          </button>
          {createOpen && (
            <>
              <button type="button" aria-label="Cerrar menú" className="fixed inset-0 z-40 cursor-default" onClick={() => setCreateOpen(false)} />
              <div className="absolute right-0 top-11 z-50 w-52 overflow-hidden rounded-xl border border-[#3a403b] bg-[#202421] p-1.5 shadow-[0_16px_38px_rgba(0,0,0,.42)]">
                <Link href="/profesor/crear" onClick={() => setCreateOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold text-[#e9eee9] hover:bg-[#303631]">
                  <Clapperboard className="h-4 w-4 text-[#b8c2ba]" /> Crear curso
                </Link>
                <Link href="/profesor/material" onClick={() => setCreateOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold text-[#e9eee9] hover:bg-[#303631]">
                  <BookOpen className="h-4 w-4 text-[#b8c2ba]" /> Subir material ICFES
                </Link>
              </div>
            </>
          )}
        </div>
      </header>

      <div className="flex min-h-[calc(100dvh-134px)]">
        <aside className={"sticky top-[58px] hidden h-[calc(100dvh-134px)] shrink-0 lg:block " + (collapsed ? "w-[72px]" : "w-[232px]")}>
          {sidebar}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <button type="button" aria-label="Cerrar menú" onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-black/65" />
            <aside className="relative h-full w-[270px] max-w-[85vw] shadow-2xl">
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Cerrar" className="absolute right-3 top-5 z-10 flex h-8 w-8 items-center justify-center rounded-lg bg-[#292e2a] text-white">
                <X className="h-4 w-4" />
              </button>
              {sidebar}
            </aside>
          </div>
        )}

        <div className="min-w-0 flex-1 pb-16 lg:pb-0">{children}</div>
      </div>
    </div>
  );
}
