"use client";

import Image from "next/image";
import InsigniasSkeleton from "./InsigniasSkeleton";
import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useState,
  type CSSProperties,
} from "react";

type BadgeItem = {
  id: string;
  name: string;
  image: string;
  activityImage: string;
  color: string;
  category: string;
  description: string;
  requirement: string;
  target: number;
  progress: number;
  unlocked: boolean;
};

const ASSETS = {
  lock: "/images/ranks/ui/rank-lock.webp",
  reward: "/dashboard/premio-pixel.webp",
  streak: "/dashboard/racha-pixel.webp",
  practice: "/peaky/homepage/practica.png",
  simulations: "/peaky/homepage/statslibro.png",
} as const;

/*
 * Diseño inicial. Los valores de progreso se conectarán a la API segura.
 * No se concede ninguna insignia desde el navegador.
 * Los requisitos acordados son:
 * - Aprendizaje I: 5 simulacros simples.
 * - Aprendizaje II: 15 simulacros simples.
 * - Aprendizaje III: 30 simulacros simples.
 * - Constante I: 3 simulacros completos.
 * - Racha I, II y III: 6, 20 y 50 días consecutivos.
 */
const BADGES: BadgeItem[] = [
  {
    id: "aprendizaje-1",
    name: "Aprendizaje I",
    image: "/badges/aprendizaje-1.png",
    activityImage: ASSETS.simulations,
    color: "#62D9FF",
    category: "COLECCIÓN ACADÉMICA",
    description:
      "Toda gran aventura comienza con una decisión. Esta insignia representa tus primeros pasos en PeakScore: enfrentarte a las preguntas, comprobar lo que sabes y convertir la práctica en el comienzo de algo más grande.",
    requirement: "Completa 5 simulacros simples.",
    target: 5,
    progress: 0,
    unlocked: false,
  },
  {
    id: "aprendizaje-2",
    name: "Aprendizaje II",
    image: "/badges/aprendizaje-2.png",
    activityImage: ASSETS.simulations,
    color: "#C09AFF",
    category: "COLECCIÓN ACADÉMICA",
    description:
      "El conocimiento se construye intento a intento. Cada simulacro te permite reconocer tus fortalezas, detectar qué debes mejorar y prepararte para desafíos académicos cada vez mayores.",
    requirement: "Completa 15 simulacros simples.",
    target: 15,
    progress: 0,
    unlocked: false,
  },
  {
    id: "aprendizaje-3",
    name: "Aprendizaje III",
    image: "/badges/aprendizaje-3.png",
    activityImage: ASSETS.simulations,
    color: "#70EDBE",
    category: "COLECCIÓN ACADÉMICA",
    description:
      "Has alcanzado una meta que exige perseverancia. Esta insignia reconoce el camino recorrido a través de la práctica y el compromiso con tu preparación.",
    requirement: "Completa 30 simulacros simples.",
    target: 30,
    progress: 0,
    unlocked: false,
  },
  {
    id: "constante-1",
    name: "Constante I",
    image: "/badges/constante-1.png",
    activityImage: ASSETS.simulations,
    color: "#FF9B51",
    category: "MAESTRÍA EN SIMULACROS",
    description:
      "Los simulacros completos ponen a prueba tu preparación de principio a fin. Esta insignia representa la disciplina de asumir un desafío completo y terminarlo correctamente.",
    requirement: "Completa 3 simulacros completos.",
    target: 3,
    progress: 0,
    unlocked: false,
  },
  {
    id: "racha-1",
    name: "Racha I",
    image: "/badges/racha-1.png",
    activityImage: ASSETS.streak,
    color: "#B3F36B",
    category: "DISCIPLINA Y CONSTANCIA",
    description:
      "La constancia comienza cuando vuelves a estudiar incluso después de un día difícil. Construye una rutina y demuestra que puedes mantener tu compromiso con el aprendizaje.",
    requirement: "Mantén una racha de 6 días consecutivos.",
    target: 6,
    progress: 0,
    unlocked: false,
  },
  {
    id: "racha-2",
    name: "Racha II",
    image: "/badges/racha-2.png",
    activityImage: ASSETS.streak,
    color: "#54CFFF",
    category: "DISCIPLINA Y CONSTANCIA",
    description:
      "Veinte días de constancia son veinte oportunidades de elegir tu crecimiento. Mantén tu hábito, continúa avanzando y convierte el estudio en una parte de tu progreso.",
    requirement: "Mantén una racha de 20 días consecutivos.",
    target: 20,
    progress: 0,
    unlocked: false,
  },
  {
    id: "racha-3",
    name: "Racha III",
    image: "/badges/racha-3.png",
    activityImage: ASSETS.streak,
    color: "#E3A0FF",
    category: "DISCIPLINA Y CONSTANCIA",
    description:
      "Cincuenta días representan un compromiso extraordinario. Esta insignia simboliza la paciencia, la continuidad y las decisiones diarias que te acercan a tus objetivos.",
    requirement: "Mantén una racha de 50 días consecutivos.",
    target: 50,
    progress: 0,
    unlocked: false,
  },
];

function getProgress(badge: BadgeItem) {
  if (badge.target <= 0) return 0;

  return Math.min(
    100,
    Math.max(0, (badge.progress / badge.target) * 100),
  );
}

function BadgeCard({
  badge,
  index,
  onClick,
}: {
  badge: BadgeItem;
  index: number;
  onClick: () => void;
}) {
  const progress = getProgress(badge);

  const badgeStyle: CSSProperties = {
    animationDelay: `${Math.min(index * 55, 350)}ms`,
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Ver detalles de ${badge.name}`}
      className={`badge-card insignias-badge-card group relative flex min-w-0 flex-col items-center overflow-hidden rounded-xl border p-3 text-center transition duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-text-muted)] sm:p-4`}
      style={badgeStyle}
    >
      <span aria-hidden="true" className="badge-card-shine" />

      <div className="relative flex h-[145px] w-full items-center justify-center sm:h-[160px]">

        <Image
          src={badge.image}
          alt={`Insignia ${badge.name}`}
          width={180}
          height={180}
          sizes="(max-width: 639px) 125px, 150px"
          className={`badge-image relative z-10 h-[120px] w-[120px] object-contain transition duration-300 group-hover:scale-[1.045] sm:h-[145px] sm:w-[145px] ${
            badge.unlocked ? "badge-image-earned" : "badge-image-locked"
          }`}
        />

        {!badge.unlocked && (
          <span className="rank-lock-corner absolute bottom-0 right-0 z-20 flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080612]/95 shadow-xl sm:bottom-1 sm:right-1 sm:h-10 sm:w-10">
            <Image
              src={ASSETS.lock}
              alt="Insignia bloqueada"
              width={36}
              height={36}
              className="h-8 w-8 object-contain sm:h-9 sm:w-9"
            />
          </span>
        )}
      </div>

      <div className="relative z-10 mt-2 flex min-h-[40px] w-full flex-col items-center">
        <h3 className="text-sm font-extrabold leading-5 sm:text-base">
          {badge.name}
        </h3>
      </div>

      <div className="relative z-10 mt-3 w-full">
        <div className="h-2 overflow-hidden rounded-full bg-[var(--insignias-progress-track)]">
          <div
            className="badge-progress-fill h-full rounded-full transition-[width] duration-700"
            style={{
              width: `${progress}%`,
              backgroundColor: "var(--insignias-progress-fill)",
            }}
          />
        </div>

        <p
          className="pixel-font mt-3 text-[8px]"
          style={{ color: "var(--insignias-progress-fill)" }}
        >
          {badge.progress}/{badge.target}
        </p>
      </div>

      <span className="relative z-10 mt-4 inline-flex items-center gap-2 text-[10px] font-bold text-slate-400 transition group-hover:text-white">
        Ver detalles
        <span aria-hidden="true" className="badge-chevron">
          ›
        </span>
      </span>
    </button>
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
              <div className="rank-lock-corner absolute bottom-5 right-5 z-30 flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-black/75 shadow-xl sm:bottom-7 sm:right-7">
                <Image
                  src={ASSETS.lock}
                  alt="Insignia bloqueada"
                  width={42}
                  height={42}
                  className="h-10 w-10 object-contain"
                />
              </div>
            )}

          </div>

          <div className="max-h-[85vh] overflow-y-auto p-5 sm:p-8 lg:p-9">
            <h2
              id="badge-detail-title"
              className="mt-5 text-2xl font-black leading-tight sm:text-3xl lg:text-4xl"
            >
              {badge.name}
            </h2>

            <p className="mt-6 text-sm leading-7 text-slate-300 sm:text-base sm:leading-8">
              {badge.description}
            </p>

            <div
              className="badge-objective-panel relative mt-7 overflow-hidden rounded-xl border bg-[var(--insignias-panel)]"
            >
              <div className="p-4 sm:p-5">
                <p
                  className="pixel-font text-[8px] uppercase tracking-[0.17em] text-[var(--insignias-muted)] sm:text-[9px]"
                >
                  TU OBJETIVO
                </p>

                <div className="mt-4 flex items-center gap-4">
                  <Image
                    src={ASSETS.practice}
                    alt=""
                    aria-hidden="true"
                    width={66}
                    height={66}
                    className="h-14 w-14 shrink-0 object-contain sm:h-16 sm:w-16"
                  />

                  <p className="text-sm font-bold leading-6 text-white sm:text-base">
                    {badge.requirement}
                  </p>
                </div>
              </div>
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

            <div className="mt-4 flex items-center gap-4 rounded-xl border border-[var(--insignias-panel-border)] bg-[var(--insignias-panel)] p-4 sm:p-5">
              <Image
                src={ASSETS.reward}
                alt="Recompensa de PeakScore"
                width={62}
                height={62}
                className="h-14 w-14 shrink-0 object-contain"
              />

              <div>
                <p className="pixel-font text-[8px] uppercase tracking-[0.13em] text-[var(--insignias-muted)] sm:text-[9px]">
                  RECOMPENSA
                </p>

                <p className="mt-2 text-sm font-bold text-white">
                  Insignia para tu colección
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-400">
                  Se incorporará a tu colección cuando el servidor confirme
                  que cumples todos los requisitos.
                </p>
              </div>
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

  const unlockedBadges = BADGES.filter((badge) => badge.unlocked);
  const lockedBadges = BADGES.filter((badge) => !badge.unlocked);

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

        {/* OBTENIDAS */}
        <section className="insignias-panel rounded-xl border border-[var(--insignias-panel-border)] p-4 sm:p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2
              className="text-[9px] leading-6 text-[var(--insignias-muted)] sm:text-[10px]"
              style={{ fontFamily: "var(--font-press-start), monospace" }}
            >
              OBTENIDAS
            </h2>

            <span className="text-[10px] text-slate-400 sm:text-xs">
              {unlockedBadges.length} insignias
            </span>
          </div>

          {unlockedBadges.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
              {unlockedBadges.map((badge, index) => (
                <BadgeCard
                  key={badge.id}
                  badge={badge}
                  index={index}
                  onClick={() => setSelectedBadge(badge)}
                />
              ))}
            </div>
          ) : (
            <div className="flex min-h-40 flex-col items-center justify-center py-8 text-center">
              <Image
                src={ASSETS.reward}
                alt=""
                aria-hidden="true"
                width={62}
                height={62}
                className="h-14 w-14 object-contain opacity-80"
              />

              <p className="mt-4 text-sm font-extrabold text-slate-200">
                Tu primera insignia te espera
              </p>

            </div>
          )}
        </section>

        {/* POR CONSEGUIR */}
        <section className="space-y-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2
              className="text-[9px] leading-6 text-[var(--insignias-muted)] sm:text-[10px]"
              style={{ fontFamily: "var(--font-press-start), monospace" }}
            >
              POR CONSEGUIR
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {lockedBadges.map((badge, index) => (
              <BadgeCard
                key={badge.id}
                badge={badge}
                index={index}
                onClick={() => setSelectedBadge(badge)}
              />
            ))}
          </div>
        </section>

        <p className="px-2 pb-2 text-center text-[9px] leading-5 text-slate-500">
          Los logros se concederán después de verificar su cumplimiento.
        </p>
      </div>

      {selectedBadge && (
        <BadgeDetails
          key={selectedBadge.id}
          badge={selectedBadge}
          onClose={closeDetails}
        />
      )}

      <style jsx>{`
        .badge-header-overlay {
          position: absolute;
          inset: 0;
          z-index: 1;
          pointer-events: none;
          background: linear-gradient(
            90deg,
            rgba(3, 35, 82, 0.04) 0%,
            rgba(4, 43, 96, 0.12) 20%,
            rgba(3, 35, 82, 0.25) 39%,
            rgba(4, 43, 96, 0.14) 61%,
            rgba(3, 43, 82, 0.03) 81%
          );
        }

        .badge-header-focus {
          position: absolute;
          top: -15%;
          bottom: -15%;
          left: 17%;
          right: 29%;
          z-index: 1;
          pointer-events: none;
          background: radial-gradient(
            ellipse at center,
            rgba(5, 71, 143, 0.18) 0%,
            rgba(4, 55, 115, 0.10) 52%,
            transparent 78%
          );
          filter: blur(8px);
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

        @media (max-width: 639px) {
          .badge-header {
            min-height: 285px;
            align-items: flex-end;
          }

          .badge-header-image {
            object-position: center;
          }

          .badge-header-overlay {
            background: linear-gradient(
              180deg,
              rgba(3, 10, 22, 0.02) 0%,
              rgba(3, 10, 22, 0.04) 25%,
              rgba(3, 10, 22, 0.65) 64%,
              rgba(3, 10, 22, 0.88) 100%
            );
          }

          .badge-header-focus {
            inset: 35% 0 0;
            background: linear-gradient(
              180deg,
              transparent,
              rgba(3, 10, 22, 0.5)
            );
            filter: none;
          }

          .badge-header-copy {
            width: 100%;
            max-width: none;
            margin-left: 0;
            padding: 75px 16px 17px;
          }

          .badge-header-copy h1 {
            margin-top: 8px;
          }

          .badge-header-copy p {
            max-width: 430px;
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