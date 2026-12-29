"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FileText, Maximize2, MoreVertical, Play, Volume2, X } from "lucide-react";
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

  const closePremiumInfo = useCallback(() => {
    if (contentType === "material") {
      router.back();
      return;
    }
    setPremiumInfoOpen(false);
  }, [contentType, router]);

  useEffect(() => {
    if (!premiumInfoOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear a stale notice when the Premium dialog closes.
      setPurchaseNotice(false);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePremiumInfo();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [premiumInfoOpen, closePremiumInfo]);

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
        .ps-premium-subject {
          font-family: var(--font-name-jellybean), system-ui, sans-serif;
          font-size: 1.2em;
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

        /* From Uiverse.io by seoulchik - https://uiverse.io/seoulchik/funny-seahorse-89
           MIT License, Copyright (c) seoulchik */
        .ps-premium-offer-card {
          --ps-offer-primary: #ff3e00;
          --ps-offer-primary-hover: #ff6d43;
          --ps-offer-secondary: #4d61ff;
          --ps-offer-secondary-hover: #5e70ff;
          --ps-offer-accent: #00e0b0;
          --ps-offer-text: #050505;
          --ps-offer-bg: #ffffff;
          --ps-offer-shadow: #000000;
          --ps-offer-pattern: #cfcfcf;
          position: relative;
          width: min(100%, 42em);
          max-width: 42em;
          background: var(--ps-offer-bg);
          border: .35em solid var(--ps-offer-text);
          border-radius: .6em;
          box-shadow: .7em .7em 0 var(--ps-offer-shadow), inset 0 0 0 .15em rgba(0, 0, 0, .05);
          transition: all .4s cubic-bezier(.23, 1, .32, 1);
          overflow: hidden;
          font-family: ui-sans-serif, system-ui, sans-serif;
          transform-origin: center;
          color: var(--ps-offer-text);
        }
        .ps-premium-offer-card:hover {
          transform: translate(-.4em, -.4em) scale(1.02);
          box-shadow: 1em 1em 0 var(--ps-offer-shadow);
        }
        .ps-premium-offer-card:hover .ps-premium-offer-card-pattern-grid,
        .ps-premium-offer-card:hover .ps-premium-offer-card-overlay-dots {
          opacity: 1;
        }
        .ps-premium-offer-card:active {
          transform: translate(.1em, .1em) scale(.98);
          box-shadow: .5em .5em 0 var(--ps-offer-shadow);
        }
        .ps-premium-offer-card::before {
          content: "";
          position: absolute;
          top: -1em;
          right: -1em;
          width: 4em;
          height: 4em;
          background: var(--ps-offer-accent);
          transform: rotate(45deg);
          z-index: 1;
        }
        .ps-premium-offer-card::after {
          content: "★";
          position: absolute;
          top: .4em;
          right: .4em;
          color: var(--ps-offer-text);
          font-size: 1.2em;
          font-weight: bold;
          z-index: 3;
          pointer-events: none;
        }
        .ps-premium-offer-card-pattern-grid {
          position: absolute;
          inset: 0;
          background-image: linear-gradient(to right, rgba(0, 0, 0, .05) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 0, 0, .05) 1px, transparent 1px);
          background-size: .5em .5em;
          pointer-events: none;
          opacity: .5;
          transition: opacity .4s ease;
          z-index: 1;
        }
        .ps-premium-offer-card-overlay-dots {
          position: absolute;
          inset: 0;
          background-image: radial-gradient(var(--ps-offer-pattern) 1px, transparent 1px);
          background-size: 1em 1em;
          background-position: -.5em -.5em;
          pointer-events: none;
          opacity: 0;
          transition: opacity .4s ease;
          z-index: 1;
        }
        .ps-premium-offer-card-bold-pattern {
          position: absolute;
          top: 0;
          right: 0;
          width: 6em;
          height: 6em;
          opacity: .15;
          pointer-events: none;
          z-index: 1;
        }
        .ps-premium-offer-card-title-area {
          position: relative;
          padding: 1.5em 2em;
          padding-right: 4.4em;
          background: var(--ps-offer-primary);
          color: var(--ps-offer-bg);
          font-weight: 800;
          font-size: 1.3em;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: .6em;
          border-bottom: .35em solid var(--ps-offer-text);
          text-transform: uppercase;
          letter-spacing: .05em;
          z-index: 2;
          overflow: hidden;
        }
        .ps-premium-offer-card-title-area::before {
          content: "";
          position: absolute;
          inset: 0;
          background: repeating-linear-gradient(45deg, rgba(0, 0, 0, .1), rgba(0, 0, 0, .1) .5em, transparent .5em, transparent 1em);
          pointer-events: none;
          opacity: .3;
        }
        .ps-premium-offer-card-title {
          position: relative;
          z-index: 1;
          min-width: 0;
          line-height: 1.2;
          font-size: clamp(1rem, 2.1vw, 1.4rem);
        }
        .ps-premium-offer-card-tag {
          position: relative;
          z-index: 1;
          flex: 0 0 auto;
          background: var(--ps-offer-bg);
          color: var(--ps-offer-text);
          font-size: .68em;
          font-weight: 800;
          padding: .4em .7em;
          border: .15em solid var(--ps-offer-text);
          border-radius: .3em;
          box-shadow: .2em .2em 0 var(--ps-offer-shadow);
          text-transform: uppercase;
          letter-spacing: .1em;
          transform: rotate(3deg);
          transition: all .3s ease;
        }
        .ps-premium-offer-card:hover .ps-premium-offer-card-tag {
          transform: rotate(-2deg) scale(1.08);
          box-shadow: .25em .25em 0 var(--ps-offer-shadow);
        }
        .ps-premium-offer-card-body {
          position: relative;
          padding: 1.9em 2em 2em;
          z-index: 2;
        }
        .ps-premium-offer-card-description {
          margin-bottom: 1.5em;
          color: var(--ps-offer-text);
          font-size: 1.12em;
          line-height: 1.5;
          font-weight: 500;
        }
        .ps-premium-offer-card-feature-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          column-gap: .9em;
          row-gap: 1.05em;
          margin-bottom: 1.2em;
        }
        .ps-premium-offer-card-feature-item {
          display: flex;
          min-width: 0;
          align-items: center;
          justify-content: flex-start;
          gap: .6em;
          transition: transform .2s ease;
        }
        .ps-premium-offer-card-feature-item:hover {
          transform: translateX(.2em);
        }
        .ps-premium-offer-card-feature-art {
          width: 3.8em;
          height: 3.8em;
          display: flex;
          flex: 0 0 3.8em;
          align-items: center;
          justify-content: center;
          overflow: visible;
        }
        .ps-premium-offer-card-feature-art img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: contain;
          filter: drop-shadow(0 2px 2px rgba(0, 0, 0, .18));
          transition: transform .2s ease;
        }
        .ps-premium-offer-card-feature-art--offset {
          transform: translateX(4px);
        }
        .ps-premium-offer-card-feature-art--video {
          transform: translateX(7px);
        }
        .ps-premium-offer-card-feature-art--books {
          transform: translateX(5px);
        }
        .ps-premium-offer-card-feature-art--material img {
          mix-blend-mode: screen;
        }
        .ps-premium-offer-card-feature-art--teacher img {
          width: 226.67%;
          height: 226.67%;
          max-width: none;
          object-fit: contain;
        }
        .ps-premium-offer-card-feature-art--books img {
          transform: scale(3);
        }
        .ps-premium-offer-card-feature-item:hover .ps-premium-offer-card-feature-art img {
          transform: translateY(-2px) scale(1.06);
        }
        .ps-premium-offer-card-feature-item:hover .ps-premium-offer-card-feature-art--books img {
          transform: translateY(-2px) scale(3.08);
        }
        .ps-premium-offer-card-feature-icon {
          width: 2.05em;
          height: 2.05em;
          display: flex;
          flex: 0 0 2.05em;
          align-items: center;
          justify-content: center;
          background: var(--ps-offer-secondary);
          border: .12em solid var(--ps-offer-text);
          border-radius: .3em;
          box-shadow: .2em .2em 0 rgba(0, 0, 0, .2);
          transition: all .2s ease;
        }
        .ps-premium-offer-card-feature-item:hover .ps-premium-offer-card-feature-icon {
          background: var(--ps-offer-secondary-hover);
          transform: rotate(-5deg);
        }
        .ps-premium-offer-card-feature-icon svg {
          width: 1.15em;
          height: 1.15em;
          color: var(--ps-offer-bg);
          stroke-width: 2.2;
        }
        .ps-premium-offer-card-feature-text {
          min-width: 0;
          overflow-wrap: normal;
          word-break: normal;
          font-size: 1em;
          font-weight: 650;
          color: var(--ps-offer-text);
          line-height: 1.35;
        }
        .ps-premium-offer-card-material-note {
          margin: -.25em 0 1.1em;
          color: #383838;
          font-size: .86em;
          line-height: 1.5;
        }
        .ps-premium-offer-card-actions {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: .8em;
          margin-top: 1.5em;
          padding-top: 1.2em;
          border-top: .15em dashed rgba(0, 0, 0, .15);
          position: relative;
        }
        .ps-premium-offer-card-actions::before {
          content: "✂";
          position: absolute;
          top: -.8em;
          left: 50%;
          transform: translateX(-50%) rotate(90deg);
          background: var(--ps-offer-bg);
          padding: 0 .5em;
          font-size: 1em;
          color: rgba(0, 0, 0, .4);
        }
        .ps-premium-offer-card-price {
          position: relative;
          min-width: 0;
          font-size: 2.25em;
          font-weight: 800;
          color: var(--ps-offer-text);
          background: var(--ps-offer-bg);
          line-height: 1.05;
          white-space: nowrap;
        }
        .ps-premium-offer-card-price::before {
          content: "";
          position: absolute;
          bottom: .05em;
          left: 0;
          width: 100%;
          height: .2em;
          background: var(--ps-offer-accent);
          z-index: -1;
          opacity: .5;
        }
        .ps-premium-offer-card-price-currency {
          font-size: .6em;
          font-weight: 700;
          vertical-align: top;
          margin-right: .1em;
        }
        .ps-premium-offer-card-price-period {
          display: block;
          margin-top: .25em;
          font-size: .4em;
          font-weight: 600;
          color: rgba(0, 0, 0, .6);
        }
        .ps-premium-offer-card-button {
          position: relative;
          flex: 0 0 auto;
          background: var(--ps-offer-secondary);
          color: var(--ps-offer-bg);
          font-size: 1em;
          font-weight: 800;
          padding: .85em 1.4em;
          border: .2em solid var(--ps-offer-text);
          border-radius: .4em;
          box-shadow: .3em .3em 0 var(--ps-offer-shadow);
          cursor: pointer;
          transition: all .2s ease;
          overflow: hidden;
          text-transform: uppercase;
          letter-spacing: .05em;
        }
        .ps-premium-offer-card-button::before {
          content: "";
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, .2) 50%, transparent 100%);
          transition: left .6s ease;
        }
        .ps-premium-offer-card-button:hover:not(:disabled) {
          background: var(--ps-offer-secondary-hover);
          transform: translate(-.1em, -.1em);
          box-shadow: .4em .4em 0 var(--ps-offer-shadow);
        }
        .ps-premium-offer-card-button:hover:not(:disabled)::before {
          left: 100%;
        }
        .ps-premium-offer-card-button:active:not(:disabled) {
          transform: translate(.1em, .1em);
          box-shadow: .15em .15em 0 var(--ps-offer-shadow);
        }
        .ps-premium-offer-card-button:disabled {
          cursor: not-allowed;
          opacity: .45;
        }
        .ps-premium-offer-card-dots {
          position: absolute;
          bottom: 2em;
          left: -2em;
          width: 8em;
          height: 4em;
          opacity: .3;
          transform: rotate(-10deg);
          pointer-events: none;
          z-index: 1;
        }
        .ps-premium-offer-card-accent-shape {
          position: absolute;
          width: 2.5em;
          height: 2.5em;
          background: var(--ps-offer-secondary);
          border: .15em solid var(--ps-offer-text);
          border-radius: .3em;
          transform: rotate(45deg);
          bottom: -1.2em;
          right: 2em;
          z-index: 0;
          transition: transform .3s ease;
        }
        .ps-premium-offer-card:hover .ps-premium-offer-card-accent-shape {
          transform: rotate(55deg) scale(1.1);
        }
        .ps-premium-offer-card-corner-slice {
          position: absolute;
          bottom: 0;
          left: 0;
          width: 1.5em;
          height: 1.5em;
          background: var(--ps-offer-bg);
          border-right: .25em solid var(--ps-offer-text);
          border-top: .25em solid var(--ps-offer-text);
          border-radius: 0 .5em 0 0;
          z-index: 1;
        }
        .ps-premium-offer-dialog-close {
          position: absolute;
          top: -.65rem;
          right: -.65rem;
          z-index: 30;
          display: inline-flex;
          width: 2.5rem;
          height: 2.5rem;
          align-items: center;
          justify-content: center;
          border: .2rem solid #050505;
          border-radius: .4rem;
          background: #ffffff;
          color: #050505;
          box-shadow: .25rem .25rem 0 #000000;
          transition: transform .2s ease, background .2s ease;
        }
        .ps-premium-offer-dialog-close:hover {
          transform: translate(-.1rem, -.1rem);
          background: #ffb144;
        }
        @media (max-width: 380px) {
          .ps-premium-offer-card-body { padding: 1.2em 1.35em 1.35em; }
          .ps-premium-offer-card-title-area { padding: 1.2em 1.35em; padding-right: 4em; }
          .ps-premium-offer-card-feature-grid { gap: .8em .55em; }
          .ps-premium-offer-card-feature-text { font-size: .72em; }
          .ps-premium-offer-card-button { padding: .68em .72em; font-size: .72em; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ps-premium-chroma,
          .ps-premium-gummy-chroma,
          :global(.ps-premium-wordmark-text),
          .ps-premium-gold-outline::after,
          .ps-premium-pill::after { animation: none !important; }
        }
      `}</style>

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

      {premiumInfoOpen && (
        <div
          className={contentType === "material" ? "fixed inset-0 z-[1200] flex items-center justify-center overflow-y-auto bg-[#050505] px-5 py-8" : "fixed inset-x-0 bottom-0 top-[76px] z-[1200] flex items-center justify-center overflow-y-auto bg-black/80 px-5 py-8 backdrop-blur-md sm:top-[96px] sm:px-7"}
          role="presentation"
          onClick={closePremiumInfo}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="creator-premium-offer-title"
            className="relative my-auto w-full max-w-[42em] overflow-visible"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={closePremiumInfo}
              aria-label="Cerrar información Premium"
              className="ps-premium-offer-dialog-close"
            >
              <X className="size-5" strokeWidth={2.5} />
            </button>

            {/* From Uiverse.io by seoulchik - https://uiverse.io/seoulchik/funny-seahorse-89
                MIT License, Copyright (c) seoulchik */}
            <div className="ps-premium-offer-card">
              <div className="ps-premium-offer-card-pattern-grid" aria-hidden="true" />
              <div className="ps-premium-offer-card-overlay-dots" aria-hidden="true" />

              <div className="ps-premium-offer-card-bold-pattern" aria-hidden="true">
                <svg viewBox="0 0 100 100" className="h-full w-full">
                  <path
                    strokeDasharray="15 10"
                    strokeWidth="10"
                    stroke="#000"
                    fill="none"
                    d="M0,0 L100,0 L100,100 L0,100 Z"
                  />
                </svg>
              </div>

              <div className="ps-premium-offer-card-title-area">
                <h2 id="creator-premium-offer-title" className="ps-premium-offer-card-title">
                  Contenido del canal
                </h2>
                <span className="ps-premium-offer-card-tag">Premium</span>
              </div>

              <div className="ps-premium-offer-card-body">
                <p className="ps-premium-offer-card-description">
                  Desbloquea las clases y recursos exclusivos publicados en este canal.
                </p>

                <div className="ps-premium-offer-card-feature-grid">
                  <div className="ps-premium-offer-card-feature-item">
                    <div className="ps-premium-offer-card-feature-art ps-premium-offer-card-feature-art--video">
                      <Image
                        src="/images/creator/video-icon.webp"
                        alt=""
                        width={48}
                        height={48}
                        unoptimized
                      />
                    </div>
                    <span className="ps-premium-offer-card-feature-text">
                      Videos y clases ({formatCount(currentPremiumVideoCount)})
                    </span>
                  </div>

                  <div className="ps-premium-offer-card-feature-item">
                    <div className="ps-premium-offer-card-feature-art ps-premium-offer-card-feature-art--offset ps-premium-offer-card-feature-art--material">
                      <Image
                        src="/images/creator/material-icon.webp"
                        alt=""
                        width={48}
                        height={48}
                        unoptimized
                      />
                    </div>
                    <span className="ps-premium-offer-card-feature-text">
                      Materiales ({formatCount(currentPremiumMaterialCount)})
                    </span>
                  </div>

                  <div className="ps-premium-offer-card-feature-item">
                    <div className="ps-premium-offer-card-feature-art ps-premium-offer-card-feature-art--books">
                      <Image
                        src="/images/illustrations/books-stack.webp"
                        alt=""
                        width={96}
                        height={96}
                        unoptimized
                      />
                    </div>
                    <span className="ps-premium-offer-card-feature-text" title={currentPremiumSubjects.length ? currentPremiumSubjects.join(", ") : subject}>
                      Materias: {currentPremiumSubjects.length ? currentPremiumSubjects.join(", ") : subject}
                    </span>
                  </div>

                  <div className="ps-premium-offer-card-feature-item">
                    <div className="ps-premium-offer-card-feature-art ps-premium-offer-card-feature-art--teacher">
                      <Image
                        src="/images/creator/premium-teacher-channel.webp"
                        alt=""
                        width={96}
                        height={96}
                        unoptimized
                      />
                    </div>
                    <span className="ps-premium-offer-card-feature-text" title={creatorName}>
                      Canal del profesor
                    </span>
                  </div>
                </div>

                {currentPremiumMaterialBreakdown.length > 0 && (
                  <p className="ps-premium-offer-card-material-note">
                    Incluye: {currentPremiumMaterialBreakdown.slice(0, 3).map((item) =>
                      premiumMaterialTypeLabel(item.type) + " (" + formatCount(Number(item.count) || 0) + ")",
                    ).join(" · ")}
                  </p>
                )}

                <div className="ps-premium-offer-card-actions">
                  <div className="ps-premium-offer-card-price">
                    {currentMonthlyPriceCop !== null ? (
                      <>
                        <span className="ps-premium-offer-card-price-currency">$</span>
                        {new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(currentMonthlyPriceCop)}
                        <span className="ps-premium-offer-card-price-period">al mes</span>
                      </>
                    ) : (
                      <>
                        <span className="block text-[.62em] leading-tight">Sin precio</span>
                        <span className="ps-premium-offer-card-price-period">por ahora</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={currentMonthlyPriceCop === null}
                    onClick={() => setPurchaseNotice(true)}
                    className="ps-premium-offer-card-button"
                  >
                    Obtener Premium
                  </button>
                </div>

                <p className="mt-3 text-center text-[.68em] font-semibold leading-relaxed text-[#555]" aria-live="polite">
                  {currentMonthlyPriceCop === null
                    ? "El profesor aún no configura el precio del canal."
                    : purchaseNotice
                      ? "La suscripción y el pago por canal aún no están habilitados en PeakScore."
                      : "El precio corresponde únicamente a este canal."}
                </p>
              </div>

              <div className="ps-premium-offer-card-dots" aria-hidden="true">
                <svg viewBox="0 0 80 40" className="h-full w-full">
                  <circle fill="#000" r="3" cy="10" cx="10" />
                  <circle fill="#000" r="3" cy="10" cx="30" />
                  <circle fill="#000" r="3" cy="10" cx="50" />
                  <circle fill="#000" r="3" cy="10" cx="70" />
                  <circle fill="#000" r="3" cy="20" cx="20" />
                  <circle fill="#000" r="3" cy="20" cx="40" />
                  <circle fill="#000" r="3" cy="20" cx="60" />
                  <circle fill="#000" r="3" cy="30" cx="10" />
                  <circle fill="#000" r="3" cy="30" cx="30" />
                  <circle fill="#000" r="3" cy="30" cx="50" />
                  <circle fill="#000" r="3" cy="30" cx="70" />
                </svg>
              </div>

              <div className="ps-premium-offer-card-accent-shape" aria-hidden="true" />
              <div className="ps-premium-offer-card-corner-slice" aria-hidden="true" />
            </div>
          </section>
        </div>
      )}

    </main>
  );
}
