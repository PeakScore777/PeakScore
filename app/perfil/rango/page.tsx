
"use client";

import Image from "next/image";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  PEAKSCORE_RANKS,
  getNextRank,
  type RankId,
  type RankDefinition,
} from "@/lib/gamification/ranks";

/* -------------------------------------------------------------------------- */
/* TIPOS Y RECURSOS                                                           */
/* -------------------------------------------------------------------------- */

type ProfileResponse = {
  profile?: {
    seasonXp?: number;
  };
  season?: {
    name?: string;
    number?: number;
    endsAt?: string;
  };
  rank?: {
    id: string;
    name: string;
    minSeasonXp: number;
    maxSeasonXp: number | null;
    progress: number;
    xpToNextRank: number;
    isNewAccount: boolean;
  };
  error?: string;
};

const RANK_IMAGES: Record<RankId, string> = {
  renacer: "/images/ranks/renacer.webp",
  aprendiz: "/images/ranks/aprendiz.webp",
  explorador: "/images/ranks/explorador.webp",
  competidor: "/images/ranks/competidor.webp",
  avanzado: "/images/ranks/avanzado.webp",
  elite: "/images/ranks/elite.webp",
  maestro: "/images/ranks/maestro.webp",
  "gran-maestro": "/images/ranks/granmaestro.webp",
  leyenda: "/images/ranks/leyenda.webp",
  peak: "/images/ranks/peak.webp",
};

const LOCK_IMAGE = "/images/ranks/ui/rank-lock.webp";
const FOUNDER_GIF =
  "/images/profile/rank/founder/founder-throne-idle.gif";

/* -------------------------------------------------------------------------- */
/* HISTORIA DE CADA RANGO                                                     */
/* -------------------------------------------------------------------------- */

const RANK_DETAILS: Record<
  RankId,
  {
    subtitle: string;
    description: string;
    color: string;
  }
> = {
  renacer: {
    subtitle: "Un nuevo comienzo",
    description:
      "Una nueva temporada abre otra oportunidad para demostrar tu progreso. Renacer representa el regreso de quienes ya han recorrido PeakScore y están preparados para volver a competir. Tu EXP histórica permanece conservada, pero el ascenso competitivo vuelve a comenzar.",
    color: "violet",
  },
  aprendiz: {
    subtitle: "",
    description:
      "Aprendiz es el primer rango de las cuentas nuevas. Este es el comienzo de tu propia historia en PeakScore: un lugar para familiarizarte con los desafíos, desarrollar hábitos de estudio y descubrir hasta dónde puedes llegar. Cada actividad es una oportunidad para construir las bases de tu progreso.",
    color: "cyan",
  },
  explorador: {
    subtitle: "Descubre tu potencial",
    description:
      "Has comenzado a explorar tus capacidades. Explorador representa la curiosidad, la práctica y la voluntad de enfrentarte a nuevos desafíos. Cada actividad completada amplía tus habilidades y te permite descubrir nuevas formas de superar tus propios límites.",
    color: "emerald",
  },
  competidor: {
    subtitle: "Convierte el esfuerzo en resultados",
    description:
      "Competidor marca una nueva etapa de constancia. Ya conoces el camino y empiezas a poner a prueba tus conocimientos con objetivos más exigentes. La disciplina y el aprendizaje continuo se convierten en tus aliados para continuar escalando.",
    color: "blue",
  },
  avanzado: {
    subtitle: "Supera tu propio nivel",
    description:
      "Avanzado simboliza una evolución sostenida. Has construido una base que te permite afrontar retos más complejos, identificar oportunidades de mejora y transformar la práctica en resultados cada vez más sólidos.",
    color: "amber",
  },
  elite: {
    subtitle: "Destaca por tu constancia",
    description:
      "Élite representa un rendimiento destacado dentro de la temporada. La capacidad de aprender de cada resultado, mantener el compromiso y afrontar nuevos desafíos será fundamental para continuar tu camino hacia los rangos superiores.",
    color: "orange",
  },
  maestro: {
    subtitle: "El dominio se construye",
    description:
      "Maestro representa un progreso notable y un dominio cada vez mayor de tus conocimientos. Has avanzado más allá de las primeras etapas y ahora cada reto te permite perfeccionar tus habilidades y prepararte para exigencias superiores.",
    color: "purple",
  },
  "gran-maestro": {
    subtitle: "Entre los grandes",
    description:
      "Gran Maestro representa una trayectoria sobresaliente. Tu dedicación te ha llevado lejos y demuestra que puedes mantener el esfuerzo a lo largo de la temporada. Estás cerca de los rangos más prestigiosos de PeakScore: continúa avanzando y prepara tu siguiente gran salto.",
    color: "fuchsia",
  },
  leyenda: {
    subtitle: "Deja huella en la temporada",
    description:
      "Leyenda simboliza una trayectoria extraordinaria. Has recorrido casi toda la progresión competitiva y estás a un paso de la cima. Cada actividad, cada reto y cada mejora forman parte de la historia que has construido durante la temporada.",
    color: "orange",
  },
  peak: {
    subtitle: "La cima de PeakScore",
    description:
      "Peak es el máximo rango del sistema competitivo. Representa la culminación de tu ascenso durante la temporada: un símbolo de constancia, dedicación y superación personal. No se trata solamente de llegar a la cima, sino de reconocer todo lo que fuiste capaz de construir para alcanzarla. Tu historia no termina al llegar: la cima representa el camino que lograste recorrer.",
    color: "galaxy",
  },
};

function formatXp(value: number) {
  return Math.max(0, value).toLocaleString("es-CO");
}

function getRequirement(rank: RankDefinition) {
  if (rank.id === "peak") {
    return `${formatXp(rank.minSeasonXp)}+ EXP`;
  }

  return `${formatXp(rank.minSeasonXp)}–${formatXp(
    rank.maxSeasonXp ?? rank.minSeasonXp,
  )} EXP`;
}

/* -------------------------------------------------------------------------- */
/* CARGA                                                                       */
/* -------------------------------------------------------------------------- */

function RankSkeleton({ theme }: { theme: "light" | "dark" }) {
  const dark = theme === "dark";
  return (
    <main className={`min-h-screen space-y-6 p-4 sm:p-6 lg:p-8 ${dark ? "bg-black" : "bg-white"}`}>
      <div className={`h-[650px] animate-pulse rounded-2xl sm:h-[510px] ${dark ? "bg-white/5" : "bg-black/5"}`} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {PEAKSCORE_RANKS.map((rank) => (
          <div
            key={rank.id}
            className={`h-44 animate-pulse rounded-xl border ${dark ? "border-white/10 bg-[#111]" : "border-black/10 bg-[#f5f5f5]"}`}
          />
        ))}
      </div>
    </main>
  );
}

/* -------------------------------------------------------------------------- */
/* DETALLES DE CADA RANGO                                                     */
/* -------------------------------------------------------------------------- */

type RankDetailsProps = {
  rank: RankDefinition;
  unlocked: boolean;
  onClose: () => void;
};

function RankDetails({
  rank,
  unlocked,
  onClose,
}: RankDetailsProps) {
  const details = RANK_DETAILS[rank.id];
  const isPeak = rank.id === "peak";

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="rank-modal-backdrop fixed inset-0 z-[1000] flex flex-col items-center overflow-x-hidden overflow-y-auto overscroll-y-contain bg-black/85 p-3 backdrop-blur-lg touch-pan-y sm:p-6"
      style={{ WebkitOverflowScrolling: "touch" }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="rank-detail-title"
        className={`rank-detail-panel relative my-auto w-full max-w-5xl shrink-0 overflow-hidden rounded-2xl border text-white sm:rounded-3xl ${
          isPeak
            ? "rank-peak-panel border-fuchsia-300/50 bg-[#070416]"
            : `rank-detail-${rank.id} border-violet-300/25 bg-[#0b0819]`
        }`}
      >
        {isPeak && (
          <>
            <div aria-hidden="true" className="rank-galaxy" />
            <div aria-hidden="true" className="rank-stars" />
            <div aria-hidden="true" className="rank-nebula" />
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalles del rango"
          className="absolute right-3 top-3 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/60 text-xl text-white transition hover:rotate-90 hover:border-violet-300/50 hover:bg-violet-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
        >
          ×
        </button>

        <div className="relative z-10 grid items-center gap-2 p-4 sm:gap-7 sm:p-7 md:grid-cols-[1fr_1.08fr] md:p-9">
          {/* ILUSTRACIÓN GRANDE DEL RANGO */}
          <div
            className={`rank-detail-art relative flex min-h-[260px] items-center justify-center overflow-hidden sm:min-h-[370px] md:min-h-[440px] ${
              isPeak ? "rank-peak-art" : `rank-art-${rank.id}`
            }`}
          >
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500/15 blur-3xl sm:h-64 sm:w-64"
            />

            {isPeak && (
              <>
                <div
                  aria-hidden="true"
                  className="rank-peak-orbit absolute h-52 w-52 rounded-full border border-cyan-200/20 sm:h-72 sm:w-72"
                />
                <div
                  aria-hidden="true"
                  className="absolute h-40 w-40 rounded-full bg-fuchsia-500/20 blur-3xl sm:h-56 sm:w-56"
                />
              </>
            )}

            <Image
              src={RANK_IMAGES[rank.id]}
              alt={`Insignia de ${rank.name}`}
              width={440}
              height={440}
              priority
              sizes="(max-width: 639px) 75vw, (max-width: 1023px) 42vw, 440px"
              className={`rank-detail-emblem relative z-10 h-[230px] w-[230px] object-contain sm:h-[330px] sm:w-[330px] md:h-[390px] md:w-[390px] ${
                unlocked
                  ? `rank-emblem-${rank.id}`
                  : "grayscale brightness-[0.45]"
              }`}
            />

            {/* Candado en la esquina de la ilustración */}
            {!unlocked && (
              <div className="absolute bottom-5 right-5 z-30 flex h-12 w-12 items-center justify-center sm:bottom-8 sm:right-8 sm:h-14 sm:w-14">
                <Image
                  src={LOCK_IMAGE}
                  alt="Rango bloqueado"
                  width={54}
                  height={54}
                  className="h-10 w-10 object-contain sm:h-12 sm:w-12"
                />
              </div>
            )}

          </div>

          {/* INFORMACIÓN Y REQUISITOS */}
          <div className="relative z-10 py-4 sm:py-5">
            <h2
              id="rank-detail-title"
              className={`mt-4 text-3xl font-black sm:text-4xl md:text-5xl ${
                isPeak
                  ? "bg-gradient-to-r from-cyan-200 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent"
                  : "text-white"
              }`}
            >
              {rank.name}
            </h2>

            {details.subtitle && (
              <p className="mt-2 text-sm font-semibold text-violet-200 sm:text-base">
                {details.subtitle}
              </p>
            )}

            <p className="mt-5 text-sm leading-7 text-white/75 sm:text-base sm:leading-8">
              {details.description}
            </p>

            <div className="mt-6">
              <p className="text-xl font-black sm:text-2xl">
                {getRequirement(rank)}
              </p>

            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rank-details-button rounded-xl border border-violet-300/35 bg-violet-500/15 px-4 py-3 text-xs font-bold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
              >
                Volver a los rangos
              </button>
            </div>
          </div>
        </div>
      </section>

      <style jsx>{`
        .rank-modal-backdrop {
          animation: rank-backdrop-in 180ms ease-out both;
        }

        .rank-detail-panel {
          animation: rank-panel-in 320ms cubic-bezier(.2,.8,.2,1) both;
        }

        .rank-detail-emblem {
          animation: rank-emblem-in 750ms cubic-bezier(.2,.8,.2,1) both;
        }

        .rank-peak-panel {
          isolation: isolate;
        }

        .rank-galaxy {
          position: absolute;
          inset: -55%;
          z-index: -3;
          pointer-events: none;
          background: conic-gradient(
            from 0deg,
            transparent,
            rgba(34,211,238,.14),
            rgba(139,92,246,.34),
            transparent 35%,
            rgba(217,70,239,.2),
            transparent 70%
          );
          animation: rank-galaxy-spin 28s linear infinite;
        }

        .rank-nebula {
          position: absolute;
          inset: 0;
          z-index: -2;
          pointer-events: none;
          background:
            radial-gradient(ellipse at 20% 75%, rgba(124,58,237,.32), transparent 50%),
            radial-gradient(ellipse at 90% 15%, rgba(8,145,178,.2), transparent 42%);
        }

        .rank-stars {
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          background-image:
            radial-gradient(circle at 16% 23%, #c4b5fd 0 1px, transparent 2px),
            radial-gradient(circle at 72% 16%, #67e8f9 0 1px, transparent 2px),
            radial-gradient(circle at 84% 65%, #e9d5ff 0 1px, transparent 2px),
            radial-gradient(circle at 42% 81%, #c4b5fd 0 1px, transparent 2px),
            radial-gradient(circle at 91% 33%, #fff 0 1px, transparent 2px);
          animation: rank-star-pulse 3s ease-in-out infinite alternate;
        }

        .rank-peak-art {
          animation: rank-peak-float 4s ease-in-out infinite;
        }

        .rank-peak-orbit {
          animation: rank-orbit 18s linear infinite;
        }

        .rank-details-button:hover {
          border-color: rgba(196,181,253,.8);
          background: rgba(139,92,246,.3);
          box-shadow: 0 0 24px rgba(139,92,246,.2);
          transform: translateY(-2px);
        }

        @keyframes rank-backdrop-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes rank-panel-in {
          from { opacity: 0; transform: translateY(18px) scale(.975); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @keyframes rank-emblem-in {
          0% { opacity: 0; transform: scale(.72) rotate(-5deg); }
          65% { opacity: 1; transform: scale(1.06) rotate(1deg); }
          100% { opacity: 1; transform: scale(1) rotate(0); }
        }

        @keyframes rank-galaxy-spin {
          to { transform: rotate(360deg); }
        }

        @keyframes rank-star-pulse {
          from { opacity: .35; }
          to { opacity: .9; }
        }

        @keyframes rank-peak-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-12px); }
        }

        @keyframes rank-orbit {
          to { transform: rotate(360deg); }
        }

        @media (prefers-reduced-motion: reduce) {
          .rank-modal-backdrop,
          .rank-detail-panel,
          .rank-detail-emblem,
          .rank-galaxy,
          .rank-stars,
          .rank-peak-art,
          .rank-peak-orbit {
            animation: none !important;
          }
        }
      `}</style>
    </div>,
    document.body,
  );
}

function subscribeRankTheme(onChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === "peakscore-theme") onChange();
  };
  const handleThemeChange = (event: Event) => {
    const nextTheme = (event as CustomEvent<"light" | "dark">).detail;
    if (nextTheme !== "light" && nextTheme !== "dark") return;
    try {
      window.localStorage.setItem("peakscore-theme", nextTheme);
    } catch {
      // El tema sigue funcionando durante esta sesión.
    }
    onChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener("peakscore-theme-change", handleThemeChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener("peakscore-theme-change", handleThemeChange);
  };
}

function getRankThemeSnapshot(): "light" | "dark" {
  try {
    const savedTheme = window.localStorage.getItem("peakscore-theme");
    return savedTheme === "light" || savedTheme === "dark" ? savedTheme : "dark";
  } catch {
    return "dark";
  }
}

function getServerRankThemeSnapshot(): "light" | "dark" {
  return "dark";
}

/* -------------------------------------------------------------------------- */
/* PÁGINA PRINCIPAL                                                           */
/* -------------------------------------------------------------------------- */

export default function RangoPage() {
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRankId, setSelectedRankId] = useState<RankId | null>(null);

  const theme = useSyncExternalStore(
    subscribeRankTheme,
    getRankThemeSnapshot,
    getServerRankThemeSnapshot,
  );

  useEffect(() => {
    const controller = new AbortController();

    async function loadProfile() {
      try {
        const response = await fetch("/api/profile", {
          cache: "no-store",
          signal: controller.signal,
        });

        const result = (await response.json()) as ProfileResponse;

        if (!response.ok) {
          throw new Error(
            result.error || "No se pudo cargar tu rango.",
          );
        }

        setData(result);
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar tu rango.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => controller.abort();
  }, []);

  const closeDetails = useCallback(() => {
    setSelectedRankId(null);
  }, []);

  if (loading) return <RankSkeleton theme={theme} />;

  if (error || !data?.rank || !data.profile) {
    return (
      <main className={`min-h-[60vh] p-6 ${theme === "dark" ? "bg-black text-white" : "bg-white text-black"}`}>
        <h1 className="pixel-font text-xl">TU RANGO</h1>

        <p className="mt-4 text-sm text-white/60">
          {error || "No se pudo obtener la información del rango."}
        </p>

        <button
          onClick={() => window.location.reload()}
          className="mt-5 rounded-xl border border-white/15 px-4 py-3 text-sm transition hover:bg-white/5"
        >
          Intentar de nuevo
        </button>
      </main>
    );
  }

  const { rank, profile, season } = data;
  const seasonXp = Math.max(0, Number(profile.seasonXp ?? 0));
  const currentRankId = rank.id as RankId;

  const nextRank = getNextRank(currentRankId);
  const progress = Math.min(
    100,
    Math.max(0, Number(rank.progress) || 0),
  );
  /*
   * La clasificación inicial se mantiene durante la temporada:
   * cuenta nueva = Aprendiz → Peak;
   * usuario veterano = Renacer → Peak.
   */
  const visibleRanks = PEAKSCORE_RANKS.filter(
    (item) => !(rank.isNewAccount && item.id === "renacer"),
  );

  function isRankUnlocked(item: RankDefinition) {
    if (item.id === "aprendiz") {
      return rank.isNewAccount;
    }

    if (item.id === "renacer") {
      return !rank.isNewAccount;
    }

    return seasonXp >= item.minSeasonXp;
  }

  const selectedRank = selectedRankId
    ? PEAKSCORE_RANKS.find((item) => item.id === selectedRankId) ?? null
    : null;

  return (
    <main
      className={`rank-page relative isolate min-h-screen space-y-6 p-3 transition-colors duration-300 sm:space-y-7 sm:p-5 lg:space-y-8 lg:p-7 ${
        theme === "dark"
          ? "bg-black text-white"
          : "bg-white text-black"
      }`}
    >

      {/* ================================================================== */}
      {/* BIOMA SUPERIOR: EL FUNDADOR DEBE TOCAR EL SUELO DE LA PLATAFORMA    */}
      {/* ================================================================== */}

      <section className="rank-hero relative isolate min-h-[480px] overflow-hidden rounded-2xl bg-[#090719] shadow-[0_15px_55px_rgba(0,0,0,.3)] sm:min-h-[510px] sm:rounded-3xl lg:min-h-[500px]">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-b from-[#080719]/50 via-[#080719]/30 to-[#080719]/60 sm:bg-gradient-to-r sm:from-[#080719]/95 sm:via-[#080719]/80 sm:to-[#080719]/10"
        />

        {/* INFORMACIÓN DEL RANGO */}
        <div className="relative z-20 w-full max-w-[720px] translate-y-[100px] px-4 pb-6 pt-5 sm:px-7 sm:pb-8 sm:pt-8 lg:max-w-[62%] lg:px-9 lg:py-9">
          <div className="flex flex-col items-start gap-1">
            <h1
              className="rank-premium-metal max-w-xl text-4xl leading-none tracking-[0.015em] sm:text-5xl md:text-6xl"
            >
              {rank.name}
            </h1>
          </div>

          {/* EXP Y BARRA DE PROGRESO */}
          <div className="mt-5 max-w-[540px] p-0 sm:mt-6">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-wide text-white/75 sm:text-sm">
                EXP de temporada
              </span>

              <span className="text-sm font-bold tabular-nums sm:text-base">
                {formatXp(seasonXp)} EXP
              </span>
            </div>

            <div
              className="mt-4 h-4 overflow-hidden rounded-full border border-white/25 bg-black/55"
              role="progressbar"
              aria-label="Progreso hacia el siguiente rango"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-400 shadow-[0_0_16px_rgba(192,132,252,.65)] transition-[width] duration-700"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="mt-5 flex items-center gap-5 sm:mt-6 sm:gap-7" aria-label={`Progresión de rango: ${rank.name} hacia ${nextRank?.name ?? "rango máximo"}`}>
              <div className="flex h-[100px] w-[100px] shrink-0 items-center justify-center sm:h-[120px] sm:w-[120px]">
                <Image
                  src={RANK_IMAGES[currentRankId]}
                  alt={`Rango actual: ${rank.name}`}
                  width={128}
                  height={128}
                  className="h-full w-full object-contain"
                />
              </div>

              {nextRank ? (
                <>
                  <span
                    className="rank-premium-metal text-sm uppercase tracking-[0.12em] sm:text-base"
                  >
                    NEXT
                  </span>
                  <div className="flex h-[100px] w-[100px] shrink-0 items-center justify-center sm:h-[120px] sm:w-[120px]">
                    <Image
                      src={RANK_IMAGES[nextRank.id]}
                      alt={`Siguiente rango: ${nextRank.name}`}
                      width={128}
                      height={128}
                      className="h-full w-full object-contain"
                    />
                  </div>
                </>
              ) : (
                <span className="font-sans text-xs font-bold uppercase tracking-[0.16em] text-white/70">
                  Rango máximo
                </span>
              )}
            </div>
          </div>
        </div>

        {/* FUNDADOR: CENTRADO SOBRE LA PLATAFORMA EN ESCRITORIO */}
          <div className="rank-founder-desktop pointer-events-none absolute bottom-0 left-[27%] z-10 hidden h-full w-[58%] translate-x-[200px] items-end justify-center xl:flex">
            <Image
              src={FOUNDER_GIF}
              alt="Fundador de PeakScore sentado en su trono"
              width={600}
              height={700}
              unoptimized
              priority
              sizes="(min-width: 640px) 58vw"
              draggable={false}
              className="rank-founder-image relative bottom-[60px] h-[330px] w-auto max-w-full object-contain object-bottom lg:bottom-[68px] lg:h-[370px]"
            />
          </div>
      </section>

      {/* ================================================================== */}
      {/* CATÁLOGO SIN BIOMA                                                 */}
      {/* ================================================================== */}

      <section
        id="todos-los-rangos"
        className="relative z-10 px-0 pt-4 pb-6 sm:px-1 sm:pt-5 sm:pb-6 lg:px-1 lg:pt-6 lg:pb-7"
      >
        <div className="mb-5">
          <h2 className="pixel-font text-xs leading-7 sm:text-sm">
            TODOS LOS RANGOS
          </h2>

        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {visibleRanks.map((item) => {
            const isCurrent = item.id === currentRankId;
            const unlocked = isRankUnlocked(item);
            const isPeak = item.id === "peak";

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedRankId(item.id)}
                aria-label={`Ver detalles del rango ${item.name}${unlocked ? "" : ", bloqueado"}`}
                className={`rank-catalog-card rank-card-${item.id} group relative flex min-h-[190px] w-full flex-col items-center justify-center overflow-hidden rounded-xl border p-3 text-center transition duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-text-muted)] sm:min-h-[215px] sm:p-4 ${
                  isCurrent
                    ? `rank-card-current border-emerald-300/45 ${
                        theme === "dark"
                          ? "bg-emerald-400/[.07] text-white shadow-[0_0_18px_rgba(16,185,129,.10)]"
                          : "bg-emerald-50 text-neutral-900 shadow-[0_0_18px_rgba(16,185,129,.08)]"
                      }`
                    : isPeak
                      ? theme === "dark"
                        ? "rank-card-peak border-neutral-700 bg-[#0b0820] text-white hover:border-neutral-500 hover:bg-[#15121f]"
                        : "rank-card-peak border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400 hover:bg-neutral-100"
                      : theme === "dark"
                        ? "border-white/10 bg-[#0b0918] text-white hover:border-neutral-500 hover:bg-[#17151f]"
                        : "border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400 hover:bg-neutral-100"
                }`}
              >
                <span aria-hidden="true" className="rank-card-sheen" />

                {isCurrent && (
                  <span
                    className="rank-premium-metal absolute left-3 top-3 z-20 text-[10px] uppercase tracking-[0.08em]"
                  >
                    Actual
                  </span>
                )}

                {/* INSIGNIA */}
                <div className="rank-card-emblem relative mt-2 h-[88px] w-[88px] shrink-0 sm:mt-3 sm:h-[104px] sm:w-[104px]">
                  <Image
                    src={RANK_IMAGES[item.id]}
                    alt={`Insignia de ${item.name}`}
                    fill
                    sizes="(max-width: 639px) 88px, 104px"
                    className={`rank-card-image object-contain transition duration-500 ${
                      unlocked
                        ? "rank-unlocked-emblem"
                        : "opacity-35 grayscale brightness-75"
                    }`}
                  />

                  {/* CANDADO EN LA ESQUINA INFERIOR DERECHA */}
                  {!unlocked && (
                    <div className="rank-lock-corner absolute bottom-0 right-0 z-20 flex h-7 w-7 items-center justify-center sm:h-8 sm:w-8">
                      <Image
                        src={LOCK_IMAGE}
                        alt="Bloqueado"
                        width={32}
                        height={32}
                        className="h-6 w-6 object-contain sm:h-7 sm:w-7"
                      />
                    </div>
                  )}
                </div>

                {/* SOLO NOMBRE, SIN NÚMEROS ORDINALES */}
                <h3
                  className={`mt-3 text-xs font-bold sm:text-sm ${
                    isCurrent ? (theme === "dark" ? "text-emerald-100" : "text-emerald-900") : "text-inherit"
                  }`}
                >
                  {item.name}
                </h3>

                <p className={`mt-2 text-[10px] leading-4 sm:text-xs sm:leading-5 ${theme === "dark" ? "text-white/55" : "text-neutral-600"}`}>
                  {getRequirement(item)}
                </p>

                {isPeak && (
                  <span className={`mt-2 text-[9px] font-bold uppercase tracking-widest ${theme === "dark" ? "text-neutral-300" : "text-neutral-600"}`}>
                    {unlocked ? "Cima alcanzada" : "Próximamente"}
                  </span>
                )}

                <span className={`rank-details-cta mt-3 inline-flex text-[9px] font-bold sm:text-[10px] ${theme === "dark" ? "text-white/65" : "text-neutral-600"}`}>
                  Ver detalles
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* FICHA DEL RANGO SELECCIONADO */}
      {selectedRank && (
        <RankDetails
          key={selectedRank.id}
          rank={selectedRank}
          unlocked={isRankUnlocked(selectedRank)}
          onClose={closeDetails}
        />
      )}

      {/* ================================================================== */}
      {/* EFECTOS GAMING                                                     */}
      {/* ================================================================== */}

      <style jsx global>{`
        .rank-page {
          overflow-x: clip;
        }

        /* El catálogo no hereda el bioma de la tarjeta superior. */
        .rank-catalog-card {
          isolation: isolate;
          transform: translateZ(0);
        }

        .rank-card-sheen {
          position: absolute;
          inset: -100% -50%;
          z-index: -1;
          pointer-events: none;
          background: linear-gradient(
            115deg,
            transparent 38%,
            rgba(128, 128, 128, 0.08) 48%,
            rgba(255, 255, 255, 0.025) 52%,
            transparent 62%
          );
          transform: translateX(-70%) rotate(8deg);
          transition: transform 650ms ease;
        }

        .rank-catalog-card:hover .rank-card-sheen,
        .rank-catalog-card:focus-visible .rank-card-sheen {
          transform: translateX(70%) rotate(8deg);
        }

        .rank-catalog-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 28px rgba(0, 0, 0, 0.24);
        }

        .rank-card-emblem {
          transition: transform 300ms ease;
        }

        .rank-catalog-card:hover .rank-card-emblem {
          transform: translateY(-3px) scale(1.035);
        }

        .rank-unlocked-emblem {
          filter: drop-shadow(0 0 8px rgba(139, 92, 246, 0.14));
        }

        .rank-card-current {
          animation: current-rank-glow 3s ease-in-out infinite;
        }

        .rank-card-current::after {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          border-radius: inherit;
          background: linear-gradient(
            135deg,
            rgba(16, 185, 129, 0.07),
            transparent 52%,
            rgba(110, 231, 183, 0.055)
          );
        }

        .rank-lock-corner {
          animation: rank-lock-settle 450ms ease-out both;
        }

        .rank-details-cta {
          transition: color 180ms ease, transform 180ms ease;
        }

        .rank-catalog-card:hover .rank-details-cta {
          color: inherit;
          transform: translateX(2px);
        }

        /* Efectos individuales por rango */
        .rank-card-renacer:hover .rank-card-image {
          filter: drop-shadow(0 0 15px rgba(196, 181, 253, 0.55));
        }

        .rank-card-aprendiz:hover .rank-card-image {
          filter: drop-shadow(0 0 16px rgba(103, 232, 249, 0.5));
        }

        .rank-card-explorador:hover .rank-card-image {
          filter: drop-shadow(0 0 16px rgba(52, 211, 153, 0.5));
        }

        .rank-card-competidor:hover .rank-card-image {
          filter: drop-shadow(0 0 16px rgba(96, 165, 250, 0.55));
        }

        .rank-card-avanzado:hover .rank-card-image {
          filter: drop-shadow(0 0 16px rgba(251, 191, 36, 0.5));
        }

        .rank-card-elite:hover .rank-card-image {
          filter: drop-shadow(0 0 17px rgba(251, 146, 60, 0.55));
        }

        .rank-card-maestro:hover .rank-card-image {
          filter: drop-shadow(0 0 17px rgba(192, 132, 252, 0.6));
        }

        .rank-card-gran-maestro:hover .rank-card-image {
          filter: drop-shadow(0 0 18px rgba(232, 121, 249, 0.65));
        }

        .rank-card-leyenda:hover .rank-card-image {
          filter: drop-shadow(0 0 18px rgba(251, 191, 36, 0.65));
        }

        .rank-card-peak {
          isolation: isolate;
        }

        .rank-card-peak::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -2;
          pointer-events: none;
          background:
            radial-gradient(circle at 20% 25%, rgba(196, 181, 253, 0.18), transparent 36%),
            radial-gradient(circle at 85% 80%, rgba(34, 211, 238, 0.13), transparent 38%);
        }

        .rank-card-peak::after {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          border-radius: inherit;
          background: linear-gradient(
            115deg,
            transparent 25%,
            rgba(167, 139, 250, 0.09) 50%,
            transparent 75%
          );
          background-size: 250% 100%;
          animation: peak-card-shimmer 5s linear infinite;
        }

        .rank-card-peak:hover {
          border-color: currentColor;
          box-shadow: 0 12px 28px rgba(0, 0, 0, 0.16);
        }

        .rank-card-peak:hover .rank-card-image {
          filter: drop-shadow(0 0 20px rgba(103, 232, 249, 0.55));
        }

        /* Ventana de detalles */
        .rank-detail-art {
          isolation: isolate;
        }

        .rank-detail-renacer .rank-detail-art,
        .rank-art-renacer {
          background: radial-gradient(ellipse, rgba(167, 139, 250, 0.11), transparent 68%);
        }

        .rank-art-aprendiz {
          background: radial-gradient(ellipse, rgba(103, 232, 249, 0.1), transparent 68%);
        }

        .rank-art-explorador {
          background: radial-gradient(ellipse, rgba(52, 211, 153, 0.1), transparent 68%);
        }

        .rank-art-competidor {
          background: radial-gradient(ellipse, rgba(96, 165, 250, 0.11), transparent 68%);
        }

        .rank-art-avanzado {
          background: radial-gradient(ellipse, rgba(251, 191, 36, 0.1), transparent 68%);
        }

        .rank-art-elite,
        .rank-art-leyenda {
          background: radial-gradient(ellipse, rgba(251, 146, 60, 0.11), transparent 68%);
        }

        .rank-art-maestro,
        .rank-art-gran-maestro {
          background: radial-gradient(ellipse, rgba(192, 132, 252, 0.12), transparent 68%);
        }

        .rank-emblem-renacer {
          filter: drop-shadow(0 0 19px rgba(167, 139, 250, 0.35));
        }

        .rank-emblem-aprendiz {
          filter: drop-shadow(0 0 20px rgba(103, 232, 249, 0.32));
        }

        .rank-emblem-explorador {
          filter: drop-shadow(0 0 20px rgba(52, 211, 153, 0.3));
        }

        .rank-emblem-competidor {
          filter: drop-shadow(0 0 20px rgba(96, 165, 250, 0.35));
        }

        .rank-emblem-avanzado,
        .rank-emblem-leyenda {
          filter: drop-shadow(0 0 22px rgba(251, 191, 36, 0.35));
        }

        .rank-emblem-elite {
          filter: drop-shadow(0 0 22px rgba(251, 146, 60, 0.35));
        }

        .rank-emblem-maestro,
        .rank-emblem-gran-maestro {
          filter: drop-shadow(0 0 24px rgba(192, 132, 252, 0.4));
        }

        .rank-peak-art {
          animation: rank-peak-float 4s ease-in-out infinite;
        }

        .rank-peak-panel {
          isolation: isolate;
        }

        .rank-galaxy {
          position: absolute;
          inset: -55%;
          z-index: -3;
          pointer-events: none;
          background: conic-gradient(
            from 0deg,
            transparent,
            rgba(34, 211, 238, 0.14),
            rgba(139, 92, 246, 0.34),
            transparent 35%,
            rgba(217, 70, 239, 0.2),
            transparent 70%
          );
          animation: rank-galaxy-spin 28s linear infinite;
        }

        .rank-nebula {
          position: absolute;
          inset: 0;
          z-index: -2;
          pointer-events: none;
          background:
            radial-gradient(ellipse at 20% 75%, rgba(124, 58, 237, 0.32), transparent 50%),
            radial-gradient(ellipse at 90% 15%, rgba(8, 145, 178, 0.2), transparent 42%);
        }

        .rank-stars {
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          background-image:
            radial-gradient(circle at 16% 23%, #c4b5fd 0 1px, transparent 2px),
            radial-gradient(circle at 72% 16%, #67e8f9 0 1px, transparent 2px),
            radial-gradient(circle at 84% 65%, #e9d5ff 0 1px, transparent 2px),
            radial-gradient(circle at 42% 81%, #c4b5fd 0 1px, transparent 2px),
            radial-gradient(circle at 91% 33%, #fff 0 1px, transparent 2px);
          animation: rank-star-pulse 3s ease-in-out infinite alternate;
        }

        .rank-peak-orbit {
          animation: rank-orbit 18s linear infinite;
        }

        @keyframes current-rank-glow {
          0%, 100% {
            box-shadow: 0 0 10px rgba(16, 185, 129, 0.06);
          }
          50% {
            box-shadow: 0 0 19px rgba(16, 185, 129, 0.13);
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

        @keyframes peak-card-shimmer {
          from { background-position: 100% 0; }
          to { background-position: -150% 0; }
        }

        @keyframes rank-peak-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-12px); }
        }

        @keyframes rank-galaxy-spin {
          to { transform: rotate(360deg); }
        }

        @keyframes rank-star-pulse {
          from { opacity: 0.35; }
          to { opacity: 0.9; }
        }

        @keyframes rank-orbit {
          to { transform: rotate(360deg); }
        }

        @media (prefers-reduced-motion: reduce) {
          .rank-catalog-card,
          .rank-catalog-card *,
          .rank-reward-image,
          .rank-peak-art,
          .rank-galaxy,
          .rank-stars,
          .rank-peak-orbit,
          .rank-card-peak::after,
          .rank-card-current,
          .rank-lock-corner {
            animation: none !important;
            transition-duration: 0.01ms !important;
          }
        }

        /* Premium blackletter with a polished, colored mirror finish. */
        .rank-premium-metal {
          font-family: var(--font-name-premium), Georgia, serif;
          font-weight: 400;
          letter-spacing: .005em;
          color: #e23d51;
          background-image: linear-gradient(
            180deg,
            #fff1eb 0%,
            #ffc4c1 12%,
            #ed7980 25%,
            #c92e42 42%,
            #7f1027 54%,
            #b91e36 65%,
            #f58d91 78%,
            #ffded7 88%,
            #a71932 100%
          );
          background-size: 100% 220%;
          background-position: 50% 0%;
          background-clip: text;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          -webkit-text-stroke: 1px #4b0a18;
          paint-order: stroke fill;
          text-shadow:
            0 1px 0 rgba(255, 242, 232, .72),
            0 2px 0 rgba(119, 12, 32, .92),
            0 4px 2px rgba(0, 0, 0, .5);
          filter: drop-shadow(0 2px 1px rgba(0, 0, 0, .52));
          animation: rank-premium-mirror 5s ease-in-out infinite;
        }
        @keyframes rank-premium-mirror {
          0%, 100% { background-position: 50% 0%; }
          50% { background-position: 50% 100%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .rank-premium-metal { animation: none; }
        }
      `}</style>
    </main>
  );
}
