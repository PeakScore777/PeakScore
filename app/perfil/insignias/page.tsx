"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import InsigniasSkeleton from "./InsigniasSkeleton";
import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

type BadgeItem = {
  id: string;
  name: string;
  image: string;
  description: string;
  requirement: string;
  target: number;
  progress: number;
  unlocked: boolean;
};

const ASSETS = {
  lock: "/images/ranks/ui/rank-lock.webp",
} as const;

const BOSS_INSIGNIAS = [
  { id: "minotauro", name: "MINOTAURO", difficulty: "DIFÍCIL", accent: "#ff4545", image: "/images/battle/bosses/minotauroinsignia.webp" },
  { id: "ciclope", name: "CÍCLOPE", difficulty: "DIFÍCIL", accent: "#ff4545", image: "/images/battle/bosses/ciclopeinsignia.webp" },
  { id: "necrofago", name: "NECRÓFAGO", difficulty: "DIFÍCIL", accent: "#ff4545", image: "/images/battle/bosses/necrofagoinsignia.webp" },
  { id: "licantro", name: "LICANTRO", difficulty: "DIFÍCIL", accent: "#ff4545", image: "/images/battle/bosses/licantroinsignia.webp" },
  { id: "dracula", name: "DRÁCULA", difficulty: "DIFÍCIL", accent: "#ff4545", image: "/images/battle/bosses/draculainsignia.webp" },
  { id: "terrakor", name: "TERRAKOR", difficulty: "DIFÍCIL", accent: "#ff4545", image: "/images/battle/bosses/terrakoninsignia.webp" },
  { id: "zeus", name: "ZEUS", difficulty: "EXPERTO", accent: "#398cff", image: "/images/battle/bosses/zeusinsignia.webp" },
  { id: "susanoo", name: "SUSANOO", difficulty: "EXPERTO", accent: "#398cff", image: "/images/battle/bosses/susanooinsignia.webp" },
  { id: "medusa", name: "MEDUSA", difficulty: "EXPERTO", accent: "#398cff", image: "/images/battle/bosses/medusainsignia.webp" },
  { id: "anubis", name: "ANUBIS", difficulty: "EXPERTO", accent: "#398cff", image: "/images/battle/bosses/anubisinsignia.webp" },
  { id: "leviatan", name: "LEVIATÁN", difficulty: "EXPERTO", accent: "#398cff", image: "/images/battle/bosses/leviataninsignia.webp" },
  { id: "atlas", name: "ATLAS", difficulty: "EXPERTO", accent: "#398cff", image: "/images/battle/bosses/atlasinsignia.webp" },
  { id: "xenarion", name: "XENARION", difficulty: "EXPERTO", accent: "#398cff", image: "/images/battle/bosses/xenarioninsignia.webp" },
] as const;

function getProgress(badge: BadgeItem) {
  if (badge.target <= 0) return 0;

  return Math.min(
    100,
    Math.max(0, (badge.progress / badge.target) * 100),
  );
}

function BadgeDetails({
  badge,
  onClose,
}: {
  badge: BadgeItem;
  onClose: () => void;
}) {
  const progress = getProgress(badge);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };



  }, [onClose]);

  const badgeStyle: CSSProperties = {
    borderColor: "var(--insignias-panel-border)",
    boxShadow: "0 24px 90px rgba(0, 0, 0, 0.45)",
  };

  return createPortal(
    <div
      className="badge-modal-backdrop fixed inset-0 z-[1000] flex items-center justify-center overflow-x-hidden overflow-y-auto overscroll-y-contain bg-black/85 p-3 backdrop-blur-lg sm:p-6"
      style={{ WebkitOverflowScrolling: "touch" }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="badge-detail-title"
        className="badge-detail-panel relative my-auto w-full max-w-5xl overflow-hidden rounded-2xl border sm:rounded-3xl"
        style={badgeStyle}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalles"
          className="absolute right-3 top-3 z-40 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--insignias-panel-border)] bg-[var(--insignias-page-background)] text-2xl transition hover:rotate-90 hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-text-muted)]"
        >
          ×
        </button>

        <div className="relative z-10 grid items-stretch gap-0 md:grid-cols-[0.92fr_1.08fr]">
          <div className="badge-detail-art relative flex min-h-[315px] items-center justify-center overflow-hidden border-b p-5 sm:min-h-[420px] sm:p-8 md:min-h-[580px] md:border-b-0 md:border-r">
            <div className="relative z-10 flex w-full items-center justify-center">
              <Image
                src={badge.image}
                alt={`Insignia ${badge.name}`}
                width={320}
                height={320}
                sizes="(max-width: 767px) 74vw, 330px"
                className={`badge-detail-emblem h-[210px] w-[210px] object-contain sm:h-[265px] sm:w-[265px] ${
                  badge.unlocked ? "badge-image-earned" : "badge-image-locked"
                }`}
              />
            </div>

            {!badge.unlocked && (
              <Image
                src={ASSETS.lock}
                alt="Insignia bloqueada"
                width={58}
                height={58}
                className="absolute bottom-4 right-4 z-30 h-12 w-12 object-contain sm:bottom-6 sm:right-6 sm:h-14 sm:w-14"
              />
            )}

          </div>

          <div className="badge-detail-scroll max-h-[85vh] overflow-y-auto p-5 sm:p-8 lg:p-9">
            <h2
              id="badge-detail-title"
              className="mt-5 text-2xl font-black leading-tight sm:text-3xl lg:text-4xl"
            >
              {badge.name}
            </h2>

            <p className="mt-6 text-sm leading-7 text-slate-300 sm:text-base sm:leading-8">
              {badge.description}
            </p>

            <div className="mt-7">
              <p className="pixel-font text-[8px] uppercase tracking-[0.17em] text-[var(--insignias-muted)] sm:text-[9px]">
                TU OBJETIVO
              </p>
              <p className="mt-4 text-sm font-bold leading-6 text-[var(--insignias-text)] sm:text-base">
                {badge.requirement}
              </p>
            </div>

            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold text-slate-300">
                  Progreso del objetivo
                </p>

                <p
                  className="pixel-font text-[8px]"
                  style={{ color: "var(--insignias-progress-fill)" }}
                >
                  {badge.progress}/{badge.target}
                </p>
              </div>

              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[var(--insignias-progress-track)]">
                <div
                  className="badge-progress-fill h-full rounded-full transition-[width] duration-700"
                  style={{
                    width: `${progress}%`,
                    backgroundColor: "var(--insignias-progress-fill)",
                  }}
                />
              </div>

            </div>

            <div className="mt-6">
              <p className="pixel-font text-[8px] uppercase tracking-[0.13em] text-[var(--insignias-muted)] sm:text-[9px]">
                RECOMPENSA
              </p>
              <p className="mt-2 text-sm font-bold text-[var(--insignias-text)]">
                Insignia para tu colección
              </p>
              <p className="mt-1 text-xs leading-5 text-[var(--insignias-muted)]">
                Se incorporará a tu colección cuando el servidor confirme
                que cumples todos los requisitos.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full rounded-xl border border-[var(--insignias-panel-border)] bg-[var(--insignias-panel)] px-5 py-3.5 text-sm font-extrabold text-[var(--insignias-text)] transition hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-text-muted)]"
            >
              Volver a las insignias
            </button>
          </div>
        </div>

      </section>
    </div>,
    document.body,
  );
}

export default function InsigniasPage() {
  const bossInsigniasRef = useRef<HTMLDivElement | null>(null);
  const [hoveredBoss, setHoveredBoss] = useState<{
    boss: (typeof BOSS_INSIGNIAS)[number];
    x: number;
    y: number;
    placement: "top" | "bottom";
  } | null>(null);

  const showBossTooltip = (
    boss: (typeof BOSS_INSIGNIAS)[number],
    element: HTMLElement,
  ) => {
    const rect = element.getBoundingClientRect();
    const halfWidth = Math.min(132, window.innerWidth * 0.45);
    const x = Math.min(
      window.innerWidth - halfWidth - 8,
      Math.max(halfWidth + 8, rect.left + rect.width / 2),
    );
    const placement = rect.top < 105 ? "bottom" : "top";

    setHoveredBoss({
      boss,
      x,
      y: placement === "top" ? rect.top - 13 : rect.bottom + 13,
      placement,
    });
  };

  const scrollBossInsignias = (direction: -1 | 1) => {
    const rail = bossInsigniasRef.current;
    if (!rail) return;

    const maxScroll = rail.scrollWidth - rail.clientWidth;
    const currentScroll = rail.scrollLeft;
    const atStart = currentScroll <= 4;
    const atEnd = currentScroll >= maxScroll - 4;

    if (direction < 0 && atStart) {
      rail.scrollTo({ left: maxScroll, behavior: "smooth" });
      return;
    }

    if (direction > 0 && atEnd) {
      rail.scrollTo({ left: 0, behavior: "smooth" });
      return;
    }

    rail.scrollBy({
      left: direction * Math.max(260, rail.clientWidth * 0.78),
      behavior: "smooth",
    });
  };

  const [showDevSkeleton, setShowDevSkeleton] = useState(
    () => process.env.NODE_ENV === "development",
  );

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;

    const timerId = window.setTimeout(() => {
      setShowDevSkeleton(false);
    }, 1200);

    return () => window.clearTimeout(timerId);
  }, []);

  const [selectedBadge, setSelectedBadge] = useState<BadgeItem | null>(null);

  const closeDetails = useCallback(() => {
    setSelectedBadge(null);
  }, []);

  if (showDevSkeleton) {
    return <InsigniasSkeleton />;
  }

  return (
    <main className="insignias-page min-h-screen overflow-x-clip px-3 py-5 text-[var(--insignias-text)] transition-colors duration-300 sm:px-5 sm:py-6 lg:px-7 lg:py-8">
      <div className="mx-auto max-w-[1500px] space-y-6">
        {/* ENCABEZADO PROPIO DE INSIGNIAS */}
        <header
          className="badge-header relative isolate flex min-h-[170px] items-center overflow-hidden rounded-2xl border px-5 sm:min-h-[190px] sm:px-7 lg:min-h-[210px]"
          style={{
            backgroundColor: "var(--app-surface)",
            borderColor: "var(--app-border)",
            color: "var(--app-text)",
          }}
        >
          <div className="badge-header-copy relative z-10 ml-0 w-full max-w-[650px] py-7 sm:py-9 lg:py-10">
            <h1
              className="mt-4 text-xs leading-[1.9] text-[var(--app-text)] sm:text-lg sm:leading-[1.8] lg:text-2xl"
              style={{ fontFamily: "var(--font-press-start), monospace" }}
            >
              INSIGNIAS
            </h1>

            <p
              className="mt-4 max-w-[510px] text-[10px] font-semibold leading-5 text-[var(--app-text)] sm:text-xs sm:leading-6 lg:text-sm"
            >
              Cada desafío cuenta. Supera tus metas, demuestra lo que sabes
              y construye tu propia historia en PeakScore.
            </p>

          </div>
        </header>

        <section
          aria-labelledby="boss-insignias-title"
          className="boss-insignias-section !border-0 !bg-transparent !shadow-none overflow-hidden px-0 py-2 sm:px-1 sm:py-3"
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2
              id="boss-insignias-title"
              className="text-[11px] leading-relaxed text-[var(--app-text)] sm:text-sm"
              style={{ fontFamily: "var(--font-press-start), monospace" }}
            >
              BOSSES
            </h2>
          </div>

          <div className="relative flex min-w-0 items-center gap-1">
            <button
              type="button"
              aria-label="Insignias anteriores"
              title="Anterior"
              onClick={() => scrollBossInsignias(-1)}
              className="group z-10 flex h-16 w-7 shrink-0 items-center justify-center bg-transparent text-red-400 transition duration-200 hover:scale-110 hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 sm:h-20 sm:w-9"
            >
              <ChevronLeft size={30} strokeWidth={2.8} className="transition-transform group-hover:-translate-x-0.5" />
            </button>
            <div
              ref={bossInsigniasRef}
              className="boss-insignias-scroll !border-0 !bg-transparent !shadow-none flex min-w-0 flex-1 items-center gap-3 overflow-x-auto px-1 py-2 sm:gap-4"
              aria-label="Insignias de los bosses en el orden de Batalla de Práctica"
            >
            {BOSS_INSIGNIAS.map((boss) => (
              <div
                key={boss.id}
                className="boss-insignia-item flex w-[86px] shrink-0 items-center justify-center bg-transparent sm:w-[92px] lg:w-[88px]"
              >
                <div
                  className="boss-insignia-art relative flex h-[76px] w-[76px] items-center justify-center border-0 bg-transparent shadow-none outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400 sm:h-[84px] sm:w-[84px]"
                  tabIndex={0}
                  aria-label={`Insignia de ${boss.name}`}
                  onMouseEnter={(event) => showBossTooltip(boss, event.currentTarget)}
                  onMouseLeave={() => setHoveredBoss(null)}
                  onFocus={(event) => showBossTooltip(boss, event.currentTarget)}
                  onBlur={() => setHoveredBoss(null)}
                >
                  <Image
                    src={boss.image}
                    alt={`Insignia de ${boss.name}`}
                    width={120}
                    height={120}
                    sizes="(max-width: 639px) 76px, 84px"
                    className="h-full w-full object-contain"
                    loading="lazy"
                  />
                </div>
              </div>
            ))}
            </div>
            <button
              type="button"
              aria-label="Siguientes insignias"
              title="Siguiente"
              onClick={() => scrollBossInsignias(1)}
              className="group z-10 flex h-16 w-7 shrink-0 items-center justify-center bg-transparent text-red-400 transition duration-200 hover:scale-110 hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 sm:h-20 sm:w-9"
            >
              <ChevronRight size={30} strokeWidth={2.8} className="transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </section>
      </div>

      {hoveredBoss &&
        createPortal(
          <div
            role="tooltip"
            className={`boss-insignia-tooltip boss-insignia-tooltip-${hoveredBoss.placement}`}
            style={
              {
                left: hoveredBoss.x,
                top: hoveredBoss.y,
                color: hoveredBoss.boss.accent,
                borderColor: hoveredBoss.boss.accent === "#398cff" ? "rgba(57, 140, 255, 0.48)" : "rgba(255, 69, 69, 0.42)",
                boxShadow: "0 7px 18px rgba(0, 0, 0, 0.38)",
              } as CSSProperties
            }
          >
            <span className="block">
              Derrotaste a {hoveredBoss.boss.name.charAt(0) + hoveredBoss.boss.name.slice(1).toLowerCase()} ·
            </span>
            <span className="block">
              Dificultad: {hoveredBoss.boss.difficulty === "DIFÍCIL" ? "Difícil" : "Experto"}
            </span>
          </div>,
          document.body,
        )}

      {selectedBadge && (
        <BadgeDetails
          key={selectedBadge.id}
          badge={selectedBadge}
          onClose={closeDetails}
        />
      )}

      <style jsx>{`
        .boss-insignia-tooltip {
          position: fixed;
          z-index: 2000;
          width: max-content;
          max-width: min(270px, calc(100vw - 24px));
          padding: 6px 9px;
          border: 1px solid currentColor;
          border-radius: 6px;
          background: #101010;
          color: #ff4545;
          box-shadow: 0 7px 18px rgba(0, 0, 0, 0.38);
          font-family: var(--font-press-start), monospace;
          font-size: clamp(7px, 0.65vw, 9px);
          font-weight: 700;
          line-height: 1.5;
          letter-spacing: 0;
          text-align: center;
          pointer-events: none;
          animation: boss-tooltip-enter 150ms ease-out both;
        }

        .boss-insignia-tooltip-top {
          transform: translate(-50%, -100%);
        }

        .boss-insignia-tooltip-bottom {
          transform: translate(-50%, 0);
        }

        @keyframes boss-tooltip-enter {
          from {
            opacity: 0;
            translate: 0 5px;
          }
          to {
            opacity: 1;
            translate: 0 0;
          }
        }

        .boss-insignias-section,
        .boss-insignias-section > div,
        .boss-insignias-scroll,
        .boss-insignia-item {
          background: transparent !important;
          background-color: transparent !important;
          background-image: none !important;
          border: 0 !important;
          box-shadow: none !important;
          backdrop-filter: none !important;
        }

        .boss-insignias-section::before,
        .boss-insignias-section::after,
        .boss-insignias-scroll::before,
        .boss-insignias-scroll::after {
          content: none !important;
          display: none !important;
        }

        .boss-insignias-scroll {
          scrollbar-width: none;
          -ms-overflow-style: none;
          overscroll-behavior-x: contain;
          scroll-snap-type: x proximity;
          -webkit-overflow-scrolling: touch;
        }

        .boss-insignias-scroll::-webkit-scrollbar {
          display: none;
        }

        .boss-insignia-item {
          animation: badge-card-enter 420ms ease-out both;
        }

        .boss-insignia-art {
          background: transparent !important;
          border: 0 !important;
          box-shadow: none !important;
          border-radius: 0 !important;
          filter: none !important;
          transition: transform 220ms ease;
        }

        .boss-insignia-item:hover .boss-insignia-art {
          transform: translateY(-4px) scale(1.06);
          filter: none !important;
          box-shadow: none !important;
        }

        .boss-insignia-art img {
          filter: none !important;
          box-shadow: none !important;
        }

        @media (prefers-reduced-motion: reduce) {
          .boss-insignia-item,
          .boss-insignia-art {
            animation: none !important;
            transition: none !important;
          }
        }

        .badge-header-copy {
          text-wrap: pretty;
        }

        .badge-card {
          animation: badge-card-enter 380ms ease-out both;
        }

        .badge-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 14px 35px rgba(0, 0, 0, 0.18);
        }

        .badge-card-shine {
          position: absolute;
          inset: 0;
          pointer-events: none;
          opacity: 0;
          background: linear-gradient(
            115deg,
            transparent 25%,
            rgba(255, 255, 255, 0.07) 48%,
            transparent 68%
          );
          background-size: 230% 100%;
          transition: opacity 250ms ease;
        }

        .badge-image {
          filter: drop-shadow(0 9px 12px rgba(0, 0, 0, 0.32));
        }

        .badge-image-locked {
          filter: grayscale(1) brightness(0.53) contrast(0.94);
        }

        .badge-card:hover .badge-card-shine {
          opacity: 1;
          animation: badge-card-shimmer 900ms ease-out;
        }

        .badge-chevron {
          font-size: 22px;
          line-height: 10px;
          transition: transform 180ms ease;
        }

        .badge-card:hover .badge-chevron {
          transform: translateX(3px);
        }

        .rank-lock-corner {
          animation: rank-lock-settle 450ms ease-out both;
        }

        .badge-modal-backdrop {
          animation: badge-backdrop-enter 180ms ease-out both;
        }

        .badge-detail-panel {
          animation: badge-panel-enter 320ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
        }

        .badge-detail-art {
          isolation: isolate;
          background: var(--insignias-panel);
        }

        .badge-detail-emblem {
          filter: drop-shadow(0 16px 18px rgba(0, 0, 0, 0.4));
          animation: badge-emblem-enter 750ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
        }

        @keyframes badge-card-enter {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes badge-card-shimmer {
          from {
            background-position: 100% 0;
          }
          to {
            background-position: -130% 0;
          }
        }

        @keyframes rank-lock-settle {
          from {
            opacity: 0;
            transform: scale(0.75) rotate(-12deg);
          }
          to {
            opacity: 1;
            transform: scale(1) rotate(0);
          }
        }

        @keyframes badge-backdrop-enter {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes badge-panel-enter {
          from {
            opacity: 0;
            transform: translateY(16px) scale(0.975);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes badge-emblem-enter {
          0% {
            opacity: 0;
            transform: scale(0.82) translateY(7px);
          }
          70% {
            opacity: 1;
            transform: scale(1.045) translateY(0);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .badge-card,
          .badge-card-shine,
          .rank-lock-corner,
          .badge-modal-backdrop,
          .badge-detail-panel,
          .badge-detail-emblem {
            animation: none !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </main>
  );
}