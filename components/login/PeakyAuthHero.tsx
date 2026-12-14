"use client";
import Image from "next/image";
import { ChevronLeft } from "lucide-react";

type PeakyAuthHeroProps = {
  title: string;
  subtitle: string;
  progress?: number;
  onBack?: () => void;
  showMascot?: boolean;
  contentOffsetX?: number;
};

export default function PeakyAuthHero({
  title,
  subtitle,
  progress = 100,
  onBack,
  showMascot = true,
  contentOffsetX = 0,
}: PeakyAuthHeroProps) {
  const safeProgress = Math.max(0, Math.min(100, progress));

  return (
    <section className="relative isolate min-h-[224px] overflow-hidden rounded-[28px] bg-[#304ed5] px-6 pb-7 pt-5 text-white shadow-[0_18px_50px_rgba(23,53,180,.22)] sm:min-h-[248px] sm:rounded-[30px] sm:px-9 sm:pb-8 sm:pt-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[.23]" style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.62) 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
      <div className="relative z-20 flex items-center gap-3">
        <button type="button" onClick={onBack} disabled={!onBack} aria-label="Volver" className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-white transition hover:bg-white/10 disabled:pointer-events-none disabled:opacity-0">
          <ChevronLeft size={24} strokeWidth={2.2} />
        </button>
        <div role="progressbar" aria-label="Progreso" aria-valuemin={0} aria-valuemax={100} aria-valuenow={safeProgress} className="h-[9px] flex-1 overflow-hidden rounded-full bg-white/25">
          <div className="h-full rounded-full bg-white transition-[width] duration-300" style={{ width: safeProgress + "%" }} />
        </div>
        <span className="shrink-0 rounded-full bg-white/15 px-3 py-2 text-[11px] font-bold tracking-tight text-white">ES&nbsp; Español</span>
      </div>
      <div className={`relative z-10 mt-6 ${showMascot ? "max-w-[72%]" : "max-w-full"} sm:mt-7`} style={{ transform: `translateX(${contentOffsetX}px)` }}>
        <h1 className="text-[29px] font-extrabold leading-[1.08] tracking-[-.045em] sm:text-[35px]">{title}</h1>
        <p className="mt-3 max-w-[370px] text-[14px] leading-[1.5] text-white/90 sm:text-[16px]">{subtitle}</p>
      </div>
      {showMascot && (
      <div aria-hidden="true" className="pointer-events-none absolute bottom-4 right-3 z-10 grid h-[116px] w-[116px] place-items-center rounded-full bg-[#fff9ed] sm:bottom-5 sm:right-7 sm:h-[138px] sm:w-[138px]">
        <Image src="/peaky/login/pose1_reposo.png" alt="" width={260} height={260} priority className="h-[112%] w-[112%] object-contain" />
      </div>
      )}
    </section>
  );
}
