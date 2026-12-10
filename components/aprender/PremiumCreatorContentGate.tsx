"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Maximize2, MoreVertical, Play, Volume2 } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type PremiumRecommendation = {
  id: string;
  title: string;
  subject: string;
  creatorName: string;
  thumbnailUrl: string | null;
};

type Props = {
  contentId: string;
  creatorId: string;
  creatorName: string;
  creatorAvatarUrl: string;
  subject: string;
  previewUrl: string | null;
  followerCount: number;
  isFollowing: boolean;
  isOwnContent: boolean;
  recommendations: PremiumRecommendation[];
};

function formatCount(value: number) {
  return Math.max(0, Math.floor(value)).toLocaleString("es-CO");
}

export default function PremiumCreatorContentGate({
  contentId,
  creatorId,
  creatorName,
  creatorAvatarUrl,
  subject,
  previewUrl,
  followerCount: initialFollowerCount,
  isFollowing: initialFollowing,
  isOwnContent,
  recommendations,
}: Props) {
  const router = useRouter();
  const [followers, setFollowers] = useState(initialFollowerCount);
  const [following, setFollowing] = useState(initialFollowing);
  const [followBusy, setFollowBusy] = useState(false);
  const [followError, setFollowError] = useState("");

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
    <main className="ps-premium-gate min-h-[calc(100dvh-76px)] bg-[#07070a] px-3 py-5 text-white sm:px-6 sm:py-7">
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
          background-image: linear-gradient(100deg, #e7c96f 0%, #f7f7f7 15%, #ed79ca 31%, #8d76ff 48%, #5bd9e2 65%, #b8e875 82%, #e7c96f 100%);
          background-size: 300% 100%;
          background-clip: text;
          -webkit-background-clip: text;
          color: transparent;
          -webkit-text-fill-color: transparent;
          animation: ps-premium-chroma 6s linear infinite;
        }
        .ps-premium-gold-outline {
          position: relative;
          isolation: isolate;
          border: 2px solid #d9ae39;
          box-shadow: inset 0 0 0 1px rgba(255,241,175,.22), 0 0 10px rgba(232,184,56,.12);
        }
        .ps-premium-gold-outline::after {
          content: "";
          position: absolute;
          inset: -2px;
          z-index: -1;
          border-radius: inherit;
          pointer-events: none;
          background: linear-gradient(112deg, transparent 20%, rgba(255,255,255,.08) 34%, rgba(255,248,204,.95) 40%, rgba(255,255,255,.18) 46%, transparent 60%);
          background-size: 240% 100%;
          animation: ps-premium-gold-sheen 3.4s linear infinite;
        }
        .ps-premium-pill {
          position: relative;
          isolation: isolate;
          overflow: hidden;
        }
        .ps-premium-pill::after {
          content: "";
          position: absolute;
          inset: -2px;
          z-index: -1;
          border-radius: inherit;
          pointer-events: none;
          background: linear-gradient(112deg, transparent 18%, rgba(255,255,255,.06) 31%, rgba(255,250,219,.98) 38%, rgba(255,255,255,.18) 44%, transparent 58%);
          background-size: 240% 100%;
          animation: ps-premium-gold-sheen 3.4s linear infinite;
        }
        .ps-premium-subject {
          font-family: var(--font-silkscreen), monospace;
          color: #fff0fa;
          letter-spacing: .015em;
          -webkit-text-stroke: .55px #ed78bd;
          text-shadow: 1px 1px 0 #6b2a58, 2px 2px 0 rgba(0,0,0,.8);
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-premium-chroma,
          .ps-premium-gold-outline::after,
          .ps-premium-pill::after { animation: none !important; }
        }
      `}</style>

      <div className="mx-auto grid max-w-[1600px] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_410px]">
        <section className="min-w-0">
          <div
            className="relative aspect-video w-full overflow-hidden rounded-[22px] border border-[#45405b] bg-[#111116] shadow-[0_14px_44px_rgba(0,0,0,.35)]"
            aria-label="Reproductor bloqueado para contenido Premium"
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
              <div className="ps-premium-chroma font-black italic uppercase leading-none tracking-[.035em] drop-shadow-[0_3px_18px_rgba(226,74,205,.32)] text-[clamp(38px,6vw,88px)]">
                PREMIUM
              </div>
              <p className="mt-4 max-w-[680px] font-bold leading-[1.25] text-white [font-family:var(--font-silkscreen),monospace] text-[clamp(13px,2vw,27px)]">
                Este video es exclusivo para usuarios Premium
              </p>
              <div className="mt-7 flex w-full max-w-[610px] flex-col-reverse justify-center gap-3 sm:flex-row sm:gap-5">
                <button
                  type="button"
                  onClick={() => router.back()}
                  className="ps-premium-gold-outline min-h-[58px] rounded-[19px] bg-[#101014]/85 px-9 text-base font-extrabold text-white transition hover:bg-[#1c1a18] sm:min-w-[180px] sm:text-lg"
                >
                  Volver
                </button>
                <Link
                  href="/precios"
                  className="ps-premium-gold-outline min-h-[58px] rounded-[19px] bg-white px-8 py-3 text-center text-base font-black transition hover:bg-[#fff9e7] sm:min-w-[300px] sm:text-lg"
                >
                  <span className="ps-premium-chroma">Obtener Premium</span>
                </Link>
              </div>
            </div>

            <div className="pointer-events-none absolute inset-x-4 bottom-[54px] h-[3px] rounded-full bg-white/40 sm:inset-x-5" />
            <div className="absolute inset-x-4 bottom-0 flex h-[50px] items-center gap-4 bg-gradient-to-t from-black/85 to-transparent px-1 text-white sm:inset-x-5 sm:gap-6">
              <span className="inline-flex size-8 items-center justify-center text-white/90" aria-hidden="true"><Play className="size-5 fill-white" /></span>
              <span className="whitespace-nowrap text-xs font-semibold tabular-nums">0:00 / --:--</span>
              <div className="h-[3px] min-w-0 flex-1 rounded-full bg-white/35" />
              <Volume2 className="size-5 shrink-0" aria-hidden="true" />
              <span className="hidden text-xs font-bold sm:inline">1x</span>
              <Maximize2 className="size-5 shrink-0" aria-hidden="true" />
            </div>
          </div>
        </section>

        <aside className="min-w-0 space-y-5 xl:pt-2">
          <div>
            <h1 className="ps-premium-subject text-[clamp(18px,2vw,29px)] font-black uppercase leading-tight">{subject}</h1>
            <div className="mt-3 inline-flex min-h-10 items-center rounded-full ps-premium-gold-outline ps-premium-pill bg-[#0d0c09] px-5 text-sm font-extrabold text-[#f4cc53]">
              Contenido Premium
            </div>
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
            {!isOwnContent && (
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
            Video exclusivo para usuarios Premium. Desbloquea este y todo el contenido avanzado de {subject}.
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
    </main>
  );
}
