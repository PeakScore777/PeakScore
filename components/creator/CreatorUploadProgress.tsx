"use client";

import Image from "next/image";

type Props = {
  progress: number;
  stage: string;
  fileName?: string | null;
  tone?: "green" | "violet";
};

export default function CreatorUploadProgress({
  progress,
  stage,
  fileName,
  tone = "green",
}: Props) {
  const percentage = Math.max(0, Math.min(100, Math.round(progress)));
  const circumference = 2 * Math.PI * 18;
  const offset = circumference - (percentage / 100) * circumference;
  const accent = tone === "violet" ? "#b18ae8" : "#75c884";

  return (
    <div className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-[#101010] px-4 py-3.5 text-white shadow-[0_12px_36px_rgba(0,0,0,.22)]">
      <style>{`
        @keyframes peakscore-upload-shimmer {
          from { transform: translateX(-140%); }
          to { transform: translateX(240%); }
        }
        @keyframes peakscore-upload-halo {
          0%, 100% { opacity: .18; transform: scale(.92); }
          50% { opacity: .44; transform: scale(1.08); }
        }
        .peakscore-upload-shimmer { animation: peakscore-upload-shimmer 1.8s ease-in-out infinite; }
        .peakscore-upload-halo { animation: peakscore-upload-halo 2.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .peakscore-upload-shimmer, .peakscore-upload-halo { animation: none !important; }
        }
      `}</style>
      <div className="pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full blur-3xl peakscore-upload-halo" style={{ backgroundColor: accent }} />
      <div className="relative flex items-center gap-3.5">
        <div className="relative grid size-[52px] shrink-0 place-items-center">
          <svg viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
            <circle cx="24" cy="24" r="18" fill="none" stroke="#383838" strokeWidth="3" />
            <circle
              cx="24"
              cy="24"
              r="18"
              fill="none"
              stroke={accent}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="transition-[stroke-dashoffset] duration-500 ease-out"
            />
          </svg>
          <Image src="/images/branding/peakscore-navbar-logo.png" alt="" width={25} height={25} unoptimized className="relative size-[25px] object-contain drop-shadow-[0_0_9px_rgba(255,255,255,.22)]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <span className="truncate text-xs font-bold text-white/90" aria-live="polite">{stage || "Preparando tu contenido"}</span>
            <span className="shrink-0 text-xs font-bold tabular-nums" style={{ color: accent }}>{percentage}%</span>
          </div>
          <div role="progressbar" aria-label="Progreso de subida" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage} className="relative mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="relative h-full overflow-hidden rounded-full transition-[width] duration-500 ease-out" style={{ width: percentage + "%", backgroundColor: accent }}>
              <span className="peakscore-upload-shimmer absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
            </div>
          </div>
          <div className="mt-1.5 flex min-w-0 items-center justify-between gap-3">
            <span className="min-w-0 truncate text-[10px] text-white/45">{fileName || "Procesando archivo de video"}</span>
            <span className="shrink-0 text-[9px] font-semibold uppercase tracking-[.12em] text-white/35">{percentage >= 100 ? "Completado" : "En curso"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
