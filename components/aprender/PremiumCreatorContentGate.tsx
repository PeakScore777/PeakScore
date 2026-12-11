"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, FileText, Maximize2, MoreVertical, Play, Volume2, X } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type PremiumRecommendation = {
  id: string;
  title: string;
  subject: string;
  creatorName: string;
  thumbnailUrl: string | null;
};

type PremiumMaterialBreakdownItem = {
  type: string;
  count: number;
};

function PremiumGummyWordmark({ className }: { className: string }) {
  return (
    <div className={className} aria-label="PREMIUM">
      <span className="ps-premium-wordmark-text">PREMIUM</span>
    </div>
  );
}

function premiumMaterialTypeLabel(type: string) {
  switch (type) {
    case "Guía de estudio": return "Guías de estudio";
    case "Taller de ejercicios": return "Talleres y ejercicios";
    case "Simulacro ICFES": return "Simulacros ICFES";
    case "Resumen": return "Resúmenes";
    case "Banco de preguntas": return "Bancos de preguntas";
    case "Documentos de la biblioteca": return "Documentos de la biblioteca";
    default: return "Material de apoyo";
  }
}

function formatCopPrice(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

type Props = {
  contentId: string;
  contentType?: "course" | "material";
  contentTitle?: string | null;
  creatorId: string;
  creatorName: string;
  creatorAvatarUrl: string;
  subject: string;
  previewUrl: string | null;
  premiumVideoCount: number;
  premiumMaterialCount: number;
  premiumMaterialBreakdown: PremiumMaterialBreakdownItem[];
  premiumSubjects: string[];
  monthlyPriceCop: number | null;
  followerCount: number;
  isFollowing: boolean;
  isOwnContent: boolean;
  recommendations: PremiumRecommendation[];
  canFollow?: boolean;
};

function formatCount(value: number) {
  return Math.max(0, Math.floor(value)).toLocaleString("es-CO");
}

export default function PremiumCreatorContentGate({
  contentId,
  contentType = "course",
  contentTitle = null,
  creatorId,
  creatorName,
  creatorAvatarUrl,
  subject,
  previewUrl,
  premiumVideoCount,
  premiumMaterialCount,
  premiumMaterialBreakdown,
  premiumSubjects,
  monthlyPriceCop,
  followerCount: initialFollowerCount,
  isFollowing: initialFollowing,
  isOwnContent,
  recommendations,
  canFollow = true,
}: Props) {
  const router = useRouter();
  const [followers, setFollowers] = useState(initialFollowerCount);
  const [following, setFollowing] = useState(initialFollowing);
  const [followBusy, setFollowBusy] = useState(false);
  const [followError, setFollowError] = useState("");
  const [premiumInfoOpen, setPremiumInfoOpen] = useState(contentType === "material");
  const [purchaseNotice, setPurchaseNotice] = useState(false);
  const [currentPremiumVideoCount, setCurrentPremiumVideoCount] = useState(premiumVideoCount);
  const [currentPremiumMaterialCount, setCurrentPremiumMaterialCount] = useState(premiumMaterialCount);
  const [currentPremiumMaterialBreakdown, setCurrentPremiumMaterialBreakdown] = useState(premiumMaterialBreakdown);
  const [currentPremiumSubjects, setCurrentPremiumSubjects] = useState(premiumSubjects);
  const [currentMonthlyPriceCop, setCurrentMonthlyPriceCop] = useState(monthlyPriceCop);

  // The offer may stay open while the page is alive. Refresh counts on open so
  // newly published Premium materials are reflected instead of showing stale zeros.
  useEffect(() => {
    if (!premiumInfoOpen) return;
    let active = true;

    const refreshPremiumSummary = async () => {
      try {
        const { data, error } = await supabase.rpc(
          "get_creator_channel_premium_summary",
          { p_creator_id: creatorId },
        );
        if (!active) return;
        if (error) throw error;
        const row = Array.isArray(data) ? data[0] : data;
        if (!row) return;

        setCurrentPremiumVideoCount(Math.max(0, Number(row.premium_video_count ?? 0)));
        setCurrentPremiumMaterialCount(Math.max(0, Number(row.premium_material_count ?? 0)));
        setCurrentPremiumMaterialBreakdown(
          Array.isArray(row.premium_material_breakdown)
            ? row.premium_material_breakdown as PremiumMaterialBreakdownItem[]
            : [],
        );
        setCurrentPremiumSubjects(Array.isArray(row.premium_subjects) ? row.premium_subjects as string[] : []);
        setCurrentMonthlyPriceCop(row.monthly_price_cop == null ? null : Number(row.monthly_price_cop));
      } catch (error) {
        if (active) {
          console.warn("[PremiumCreatorContentGate] Could not refresh the channel Premium summary.", error);
        }
      }
    };

    void refreshPremiumSummary();
    return () => {
      active = false;
    };
  }, [premiumInfoOpen, creatorId]);

  useEffect(() => {
    if (!premiumInfoOpen) {
      setPurchaseNotice(false);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePremiumInfo();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [premiumInfoOpen, contentType, router]);

  function closePremiumInfo() {
    if (contentType === "material") {
      router.back();
      return;
    }
    setPremiumInfoOpen(false);
  }

  async function toggleFollow() {
    if (followBusy || isOwnContent) return;
    setFollowBusy(true);
    setFollowError("");

    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) {
        router.push("/login");
        return;
      }

      const nextFollowing = !following;
      setFollowing(nextFollowing);
      setFollowers((current) => Math.max(0, current + (nextFollowing ? 1 : -1)));

      const result = nextFollowing
        ? await supabase.from("creator_creator_follows").insert({
            creator_id: creatorId,
            follower_id: auth.user.id,
          })
        : await supabase.from("creator_creator_follows")
            .delete()
            .eq("creator_id", creatorId)
            .eq("follower_id", auth.user.id);

      if (result.error) throw result.error;

      const { data: engagement, error: engagementError } = await supabase.rpc(
        "get_creator_content_engagement",
        { p_content_id: contentId },
      );
      if (!engagementError) {
        const row = Array.isArray(engagement) ? engagement[0] : engagement;
        if (row) {
          setFollowers(Number(row.follower_count ?? 0));
          setFollowing(Boolean(row.is_following));
        }
      }
    } catch (error) {
      setFollowing(initialFollowing);
      setFollowers(initialFollowerCount);
      setFollowError(error instanceof Error ? error.message : "No se pudo actualizar el seguimiento.");
    } finally {
      setFollowBusy(false);
    }
  }

  return (
    <main className={contentType === "material" ? "ps-premium-gate min-h-dvh bg-[#050505] p-0 text-white" : "ps-premium-gate min-h-[calc(100dvh-76px)] bg-[#07070a] px-3 py-5 text-white sm:px-6 sm:py-7"}>
      <style jsx>{`
        @keyframes ps-premium-chroma {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        @keyframes ps-premium-gold-sheen {
          0% { background-position: 180% 50%; }
          100% { background-position: -80% 50%; }
        }
        .ps-premium-chroma {
          background-image: linear-gradient(100deg, #ff00c8 0%, #ff3b9f 12%, #a000ff 26%, #315bff 40%, #00d8ff 54%, #00f0ad 68%, #eaff00 81%, #ff8500 92%, #ff00c8 100%);
          background-size: 300% 100%;
          background-clip: text;
          -webkit-background-clip: text;
          color: transparent;
          -webkit-text-fill-color: transparent;
          filter: saturate(1.55) drop-shadow(0 0 8px rgba(196,38,255,.28));
          animation: ps-premium-chroma 5s linear infinite;
        }
        @keyframes ps-premium-chroma-flow {
          0% { background-position: 0 0, 0% 50%; }
          100% { background-position: 0 0, 100% 50%; }
        }
        @keyframes ps-premium-gummy-glow {
          0%, 100% {
            filter: saturate(1.55)
              drop-shadow(0 3px 0 rgba(92,20,82,.96))
              drop-shadow(0 7px 0 rgba(43,8,57,.98))
              drop-shadow(0 12px 14px rgba(0,0,0,.58))
              drop-shadow(0 0 12px rgba(255,20,205,.24));
          }
          50% {
            filter: saturate(1.9)
              drop-shadow(0 3px 0 rgba(92,20,82,.96))
              drop-shadow(0 7px 0 rgba(43,8,57,.98))
              drop-shadow(0 13px 17px rgba(0,0,0,.62))
              drop-shadow(0 0 22px rgba(0,226,255,.34));
          }
        }
        :global(.ps-premium-wordmark) {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: fit-content;
          max-width: 100%;
          overflow: visible;
          padding: .32em .3em .48em;
          font-family: var(--font-name-sakura), var(--font-name-jellybean), system-ui, sans-serif;
          font-size: clamp(48px, 8vw, 116px);
          font-weight: 400;
          font-style: normal;
          letter-spacing: .045em;
          line-height: 1.34;
          white-space: nowrap;
        }
        :global(.ps-premium-wordmark-text) {
          display: inline-block;
          max-width: 100%;
          overflow: visible;
          padding: .04em .12em .22em;
          color: transparent;
          background-image:
            linear-gradient(180deg,
              rgba(255,255,255,.98) 0%,
              rgba(255,255,255,.54) 7%,
              rgba(255,255,255,.13) 19%,
              rgba(255,255,255,0) 38%,
              rgba(255,255,255,0) 64%,
              rgba(30,0,40,.18) 82%,
              rgba(0,0,0,.42) 100%),
            linear-gradient(105deg,
              #ff00dc 0%,
              #ff3b9f 10%,
              #ff8a00 23%,
              #fff000 34%,
              #72ff00 45%,
              #00f0a8 56%,
              #00dfff 67%,
              #315bff 78%,
              #a000ff 90%,
              #ff00dc 100%);
          background-size: 100% 100%, 360% 100%;
          background-position: 0 0, 0% 50%;
          background-repeat: no-repeat;
          background-clip: text;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          -webkit-text-stroke: 1.25px rgba(255,255,255,.32);
          text-shadow: none;
          animation:
            ps-premium-chroma-flow 4.6s linear infinite,
            ps-premium-gummy-glow 3.6s ease-in-out infinite;
        }
        .ps-premium-gold-outline {
          position: relative;
          border: 2px solid #d9ae39;
          box-shadow: inset 0 0 0 1px rgba(255,241,175,.22), 0 0 10px rgba(232,184,56,.12);
        }
        .ps-premium-gold-outline::after {
          content: "";
          position: absolute;
          inset: -2px;
          padding: 2px;
          border-radius: inherit;
          pointer-events: none;
          background: linear-gradient(112deg, transparent 20%, rgba(255,255,255,.08) 34%, rgba(255,248,204,.98) 40%, rgba(255,255,255,.18) 46%, transparent 60%);
          background-size: 240% 100%;
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          mask-composite: exclude;
          animation: ps-premium-gold-sheen 3.4s linear infinite;
        }
        :global(.ps-premium-modal-wordmark) {
          font-size: clamp(36px, 6vw, 65px);
          line-height: 1.12;
          padding: .12em .12em .18em;
        }
        .ps-premium-subject {
          font-family: var(--font-name-jellybean), system-ui, sans-serif;
          font-size: 1.12em;
          font-weight: 400;
          color: #fff0fa;
          letter-spacing: .015em;
          -webkit-text-stroke: .55px #ed78bd;
          text-shadow: 1px 1px 0 #6b2a58, 2px 2px 0 rgba(0,0,0,.8);
        }
        .ps-premium-exclusive-message {
          font-family: var(--font-press-start), monospace;
          font-size: clamp(9px, 1.35vw, 17px);
          font-weight: 400;
          line-height: 1.9;
          letter-spacing: 0;
          text-wrap: balance;
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-premium-chroma,
          .ps-premium-gummy-chroma,
          :global(.ps-premium-wordmark-text),
          .ps-premium-gold-outline::after,
          .ps-premium-pill::after { animation: none !important; }
        }
      `}</style>

      {contentType !== "material" && (
      <div className="mx-auto grid max-w-[1600px] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_410px]">
        <section className="min-w-0">
          <div
            className={"relative " + (contentType === "material" ? "aspect-[4/3]" : "aspect-video") + " w-full overflow-hidden rounded-[22px] border border-[#45405b] bg-[#111116] shadow-[0_14px_44px_rgba(0,0,0,.35)]"}
            aria-label={contentType === "material" ? "Documento protegido por acceso Premium" : "Reproductor bloqueado para contenido Premium"}
          >
            {previewUrl ? (
              <Image
                src={previewUrl}
                alt=""
                fill
                priority
                unoptimized
                sizes="(min-width: 1280px) 70vw, 100vw"
                className="scale-[1.08] object-cover blur-[8px] brightness-[.42]"
              />
            ) : (
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#3a3744_0%,#17161d_58%,#0a0a0e_100%)] blur-sm" />
            )}
            <div aria-hidden="true" className="absolute inset-0 bg-black/25" />

            <div className="absolute inset-0 flex flex-col items-center justify-center px-5 pb-12 pt-5 text-center sm:px-10">
              <PremiumGummyWordmark className="ps-premium-wordmark translate-y-[35px]" />
              <p className="ps-premium-exclusive-message relative -translate-y-[35px] mt-4 max-w-[680px] text-white">
                {contentType === "material" ? "Este material es exclusivo para usuarios Premium" : "Este video es exclusivo para usuarios Premium"}
              </p>
              <div className="mt-7 flex w-full max-w-[610px] flex-col-reverse justify-center gap-3 sm:flex-row sm:gap-5">
                <button
                  type="button"
                  onClick={() => router.back()}
                  className="ps-premium-gold-outline min-h-[58px] rounded-[19px] bg-[#101014]/85 px-9 text-base font-extrabold text-white transition hover:bg-[#1c1a18] sm:min-w-[180px] sm:text-lg"
                >
                  Volver
                </button>
                <button
                  type="button"
                  onClick={() => setPremiumInfoOpen(true)}
                  className="ps-premium-gold-outline min-h-[58px] rounded-[19px] bg-white px-8 py-3 text-center text-base font-black transition hover:bg-[#fff9e7] sm:min-w-[300px] sm:text-lg"
                >
                  <span className="ps-premium-chroma">Obtener Premium</span>
                </button>
              </div>
            </div>

            {contentType === "material" ? (
              <div className="absolute inset-x-4 bottom-0 flex h-[58px] items-center justify-center gap-2 text-white/90">
                <FileText className="size-5" aria-hidden="true" />
                <span className="text-xs font-semibold">Documento protegido</span>
              </div>
            ) : (
              <div className="absolute inset-x-4 bottom-0 flex h-[50px] items-center gap-4 bg-transparent px-1 text-white sm:inset-x-5 sm:gap-6">
                <span className="inline-flex size-8 items-center justify-center text-white/90" aria-hidden="true"><Play className="size-5 fill-white" /></span>
                <span className="whitespace-nowrap text-xs font-semibold tabular-nums">0:00 / --:--</span>
                <div className="h-[3px] min-w-0 flex-1 rounded-full bg-white/35" />
                <Volume2 className="size-5 shrink-0" aria-hidden="true" />
                <span className="hidden text-xs font-bold sm:inline">1x</span>
                <Maximize2 className="size-5 shrink-0" aria-hidden="true" />
              </div>
            )}
          </div>
        </section>

        <aside className="min-w-0 space-y-5 xl:pt-2">
          <div>
            <h1 className="ps-premium-subject text-[clamp(18px,2vw,29px)] font-normal uppercase leading-tight">{contentType === "material" && contentTitle ? contentTitle : subject}</h1>
            <button
              type="button"
              onClick={() => setPremiumInfoOpen(true)}
              className="mt-3 inline-flex min-h-10 items-center rounded-full ps-premium-gold-outline bg-[#0d0c09] px-5 text-sm font-extrabold text-[#f4cc53] transition hover:bg-[#211a0d]"
            >
              Contenido Premium
            </button>
          </div>

          <section className="flex items-center gap-3">
            <Image
              src={creatorAvatarUrl}
              alt=""
              width={48}
              height={48}
              unoptimized
              className="size-12 shrink-0 rounded-full border border-[#4b4b4b] bg-[#171717] object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold text-white">{creatorName}</p>
              <p className="mt-1 text-xs text-[#a5a5aa]">{formatCount(followers)} suscriptores</p>
            </div>
            {!isOwnContent && canFollow && (
              <button
                type="button"
                onClick={() => void toggleFollow()}
                disabled={followBusy}
                aria-pressed={following}
                className={"min-h-11 shrink-0 rounded-full border px-5 text-sm font-bold transition disabled:opacity-60 " + (following ? "border-[#777] bg-white text-[#111] hover:bg-[#ededed]" : "border-[#777] bg-transparent text-white hover:bg-white/10")}
              >
                {followBusy ? "..." : following ? "Siguiendo" : "Seguir"}
              </button>
            )}
          </section>
          {followError && <p role="alert" className="text-xs text-[#f1a2a2]">{followError}</p>}

          <div className="rounded-[14px] bg-[#1b1b23] px-4 py-4 text-sm leading-[1.55] text-[#e0e0e5]">
            {contentType === "material" ? "Material exclusivo para usuarios Premium." : "Video exclusivo para usuarios Premium."} Desbloquea este y todo el contenido avanzado de {subject}.
          </div>

          <div className="border-t border-[#2c2c32] pt-5">
            <h2 className="mb-3 text-base font-black text-white">También te puede interesar</h2>
            {recommendations.length > 0 ? (
              <div className="space-y-3">
                {recommendations.map((item) => (
                  <div key={item.id} className="group flex min-w-0 items-center gap-3">
                    <Link
                      href={"/explorador/" + encodeURIComponent(item.id)}
                      className="relative block aspect-video w-[min(38%,156px)] shrink-0 overflow-hidden rounded-[11px] bg-[#17171d]"
                    >
                      {item.thumbnailUrl ? (
                        <Image src={item.thumbnailUrl} alt="" fill unoptimized sizes="156px" className="object-cover transition-transform duration-200 group-hover:scale-[1.03]" />
                      ) : (
                        <span className="absolute inset-0 bg-[linear-gradient(135deg,#2a2931,#101014)]" />
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={"/explorador/" + encodeURIComponent(item.id)} className="line-clamp-2 text-sm font-bold leading-[1.3] text-white hover:text-[#f3d77f]">
                        {item.title}
                      </Link>
                      <p className="mt-1 truncate text-xs text-[#a8a8af]">{item.subject || subject} · Gratuito</p>
                    </div>
                    <MoreVertical className="size-4 shrink-0 text-[#a8a8af]" aria-hidden="true" />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#94949a]">Todavía no hay otros videos gratuitos disponibles.</p>
            )}
          </div>
        </aside>
      </div>
      )}

      {premiumInfoOpen && (
        <div
          className={contentType === "material" ? "fixed inset-0 z-[1200] flex items-center justify-center overflow-y-auto bg-[#050505] px-3 py-4 sm:px-5" : "fixed inset-x-0 bottom-0 top-[76px] z-[1200] flex items-center justify-center overflow-y-auto bg-black/80 px-3 py-3 backdrop-blur-md sm:top-[96px] sm:px-5 sm:py-3"}
          role="presentation"
          onClick={closePremiumInfo}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="creator-premium-offer-title"
            className="relative my-auto max-h-full w-full max-w-[740px] overflow-y-auto rounded-[24px] border-2 border-[#e8b932] bg-[radial-gradient(ellipse_at_50%_0%,#211b0d_0%,#090909_43%,#050505_100%)] p-3.5 text-white shadow-[0_0_18px_rgba(255,193,30,.38),0_0_54px_rgba(255,174,0,.16)] sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pointer-events-none absolute inset-0 rounded-[22px] border border-[#fff1b0]/35" />
            <button
              type="button"
              onClick={closePremiumInfo}
              aria-label="Cerrar información Premium"
              className="absolute right-3 top-3 z-10 inline-flex size-9 items-center justify-center text-white transition hover:scale-110 hover:text-[#ffd84d]"
            >
              <X className="size-5" />
            </button>

            <div className="relative z-[1] text-center">
              <h2 id="creator-premium-offer-title" className="translate-y-[27px] font-black text-[clamp(19px,2.7vw,27px)] tracking-[.015em] text-white [font-family:var(--font-silkscreen),monospace]">
                Contenido
              </h2>
              <PremiumGummyWordmark className="ps-premium-wordmark ps-premium-modal-wordmark mx-auto" />
              <p className="-translate-y-[27px] text-base font-extrabold text-white sm:text-lg">de este canal</p>
              <p className="mx-auto -mt-1 max-w-[580px] text-xs leading-5 text-[#c8c8ce] sm:text-sm">
                Desbloquea el contenido exclusivo que {creatorName} ha publicado en este canal.
              </p>
            </div>

            <div className="relative z-[1] mt-4 grid gap-3 sm:grid-cols-2">
              <section className="rounded-[18px] border border-[#c43cff] bg-[linear-gradient(145deg,rgba(95,20,129,.28),rgba(26,12,42,.82))] p-3 shadow-[0_0_16px_rgba(177,48,255,.18)]">
                <div className="flex items-center gap-3">
                  <Image
                    src="/images/creator/video-icon.webp"
                    alt=""
                    width={48}
                    height={48}
                    unoptimized
                    className="size-12 shrink-0 object-contain"
                  />
                  <div>
                    <h3 className="text-base font-black text-white">Contenido</h3>
                    <p className="mt-0.5 text-xs font-semibold text-[#e8c8ff]">
                      Videos Premium ({formatCount(currentPremiumVideoCount)})
                    </p>
                  </div>
                </div>
                <ul className="mt-3 space-y-2 text-xs leading-[1.35rem] text-[#f1eafa]">
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#24e94e]" strokeWidth={3} />
                    <span>{formatCount(premiumVideoCount)} videos y clases exclusivas</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#24e94e]" strokeWidth={3} />
                    <span>Materias: {currentPremiumSubjects.length ? currentPremiumSubjects.join(", ") : subject}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#24e94e]" strokeWidth={3} />
                    <span>Clases publicadas por este profesor</span>
                  </li>
                </ul>
              </section>

              <section className="rounded-[18px] border border-[#397dff] bg-[linear-gradient(145deg,rgba(22,68,141,.3),rgba(9,23,48,.86))] p-3 shadow-[0_0_16px_rgba(47,114,255,.18)]">
                <div className="flex items-center gap-3">
                  <Image
                    src="/images/creator/material-icon.webp"
                    alt=""
                    width={48}
                    height={48}
                    unoptimized
                    className="size-12 shrink-0 object-contain"
                  />
                  <div>
                    <h3 className="text-base font-black text-white">Material</h3>
                    <p className="mt-0.5 text-xs font-semibold text-[#c8dcff]">
                      Material Premium ({formatCount(currentPremiumMaterialCount)})
                    </p>
                  </div>
                </div>
                {currentPremiumMaterialBreakdown.length > 0 ? (
                  <ul className="mt-3 space-y-2 text-xs leading-[1.35rem] text-[#edf4ff]">
                    {currentPremiumMaterialBreakdown.slice(0, 5).map((item) => (
                      <li key={item.type} className="flex items-start gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-[#24e94e]" strokeWidth={3} />
                        <span className="min-w-0 flex-1">{premiumMaterialTypeLabel(item.type)}</span>
                        <span className="shrink-0 font-extrabold text-[#ffe17a]">({formatCount(Number(item.count) || 0)})</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs leading-5 text-[#c5d6f1]">
                    El profesor todavía no ha publicado materiales Premium en este canal.
                  </p>
                )}
              </section>
            </div>

            <div className="relative z-[1] mt-4 flex flex-col items-center justify-between gap-2 rounded-[16px] border border-[#d9aa28] bg-[linear-gradient(110deg,rgba(79,54,8,.45),rgba(10,10,10,.88),rgba(79,54,8,.45))] px-3 py-3 sm:flex-row sm:px-5">
              <span className="text-sm font-bold text-[#f2e5c7]">Precio del canal</span>
              {currentMonthlyPriceCop !== null ? (
                <div className="text-center sm:text-right">
                  <strong className="text-[clamp(24px,4vw,34px)] font-black text-[#ffd84d] drop-shadow-[0_0_12px_rgba(255,191,0,.35)]">
                    {formatCopPrice(currentMonthlyPriceCop)}
                  </strong>
                  <span className="ml-2 text-sm font-semibold text-[#ddd]">/ mes</span>
                </div>
              ) : (
                <span className="text-sm font-semibold text-[#e9d7a8]">El profesor aún no configura el precio.</span>
              )}
            </div>

            <div className="relative z-[1] mt-4 flex flex-col items-center gap-1.5">
              <button
                type="button"
                disabled={monthlyPriceCop === null}
                onClick={() => setPurchaseNotice(true)}
                className="ps-premium-offer-cta w-full max-w-[380px] rounded-full border-2 border-[#e6b72d] bg-white px-5 py-3 text-center text-base font-black text-black shadow-[0_0_16px_rgba(255,198,36,.24)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="ps-premium-chroma">Obtener Premium</span>
              </button>
              {monthlyPriceCop === null ? (
                <p className="text-center text-xs text-[#b7ab8e]">El botón se habilitará cuando el profesor configure el precio.</p>
              ) : (
                <p className="text-center text-xs text-[#b7ab8e]">
                  {purchaseNotice
                    ? "La suscripción y el pago por canal aún no están habilitados en PeakScore."
                    : "El precio corresponde únicamente a este canal."}
                </p>
              )}
            </div>
          </section>
        </div>
      )}

    </main>
  );
}
