"use client";

import Image from "next/image";
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion, useDragControls, useReducedMotion } from "framer-motion";
import Link from "next/link";
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  Check,
  Link2,
  MessageCircle,
  Pause,
  Play,
  Send,
  X,
  UserPlus,
  UserRoundCheck,
} from "lucide-react";
import CreatorContentComments, { AnimatedNumber } from "./CreatorContentComments";
import { supabase } from "@/lib/supabase/browser";
import { formatSocialCount } from "@/lib/format-social-count";

type Reaction = "like" | "dislike" | null;
type ChispaShareDestination = "whatsapp" | "tiktok" | "instagram" | "copy" | "telegram" | "facebook" | "x";

export type ChispaFeedItem = {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  subject: string;
  creatorName: string;
  creatorHandle: string;
  avatarUrl: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  likes: number;
  dislikes: number;
  views: number;
  followers: number;
  reaction: Reaction;
  following: boolean;
  saved: boolean;
  commentCount: number;
  isOwnContent: boolean;
};

type ReactionState = { likes: number; reaction: Reaction };
type FeedProps = {
  items: ChispaFeedItem[];
  initialVideoId?: string;
  initialHasMore?: boolean;
  initialOffset?: number;
  returnTo?: string;
};

type ChispaPageRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  subject: string;
  creator_name: string | null;
};

type ChispaAssetRow = { content_id: string; asset_type: "course_video" | "thumbnail"; object_path: string };
type ChispaCreatorProfileRow = {
  id: string;
  full_name: string | null;
  display_name: string | null;
  account_name: string | null;
  avatar_url: string | null;
};
type ChispaStatsRow = {
  content_id: string;
  like_count: number | string;
  dislike_count: number | string;
  viewer_reaction: Reaction;
  follower_count: number | string;
  is_following: boolean;
  view_count: number | string;
  comment_count: number | string;
};

const CHISPAS_PAGE_SIZE = 12;

function shuffleChispaFeedItems<T>(values: T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

const FOLLOW_PARTICLES = Array.from({ length: 20 }, (_, index) => {
  const angle = (index / 20) * Math.PI * 2;
  const distance = 38 + ((index * 13) % 30);
  return {
    id: index,
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    size: index % 3 === 0 ? 8 : 6,
    isStar: index % 2 === 0,
    color: ["#a78bfa", "#ec4899", "#f59e0b", "#f97316", "#ef4444", "#84cc16", "#facc15"][index % 7],
  };
});

function ChispaFollowAction({
  following,
  busy,
  burst,
  onClick,
}: {
  following: boolean;
  busy: boolean;
  burst: boolean;
  onClick: () => void;
}) {
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      className="relative inline-flex size-10 shrink-0 items-center justify-center"
      onHoverStart={() => setTooltipOpen(true)}
      onHoverEnd={() => setTooltipOpen(false)}
      onFocusCapture={() => setTooltipOpen(true)}
      onBlurCapture={() => setTooltipOpen(false)}
    >
      <AnimatePresence>
        {tooltipOpen && (
          <motion.span
            key={following ? "unfollow-tooltip" : "follow-tooltip"}
            initial={{ opacity: 0, y: -7, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute left-1/2 top-[calc(100%+10px)] z-40 inline-flex -translate-x-1/2 items-center whitespace-nowrap rounded-xl border border-[#a56be0]/35 bg-[#17121f]/95 px-3 py-2 text-[11px] font-bold text-white shadow-[0_10px_32px_rgba(0,0,0,.34),0_0_18px_rgba(146,59,208,.18)] backdrop-blur-xl"
          >
            {following ? "Dejar de seguir" : "Seguir profesor"}
          </motion.span>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {burst && !prefersReducedMotion && FOLLOW_PARTICLES.map((particle) => (
          <motion.span
            key={"follow-particle-" + particle.id}
            aria-hidden="true"
            className="pointer-events-none absolute z-20"
            initial={{ opacity: 0, scale: 0, x: "-50%", y: "-50%", left: "50%", top: "50%", rotate: 0 }}
            animate={{
              opacity: [0, 1, 0],
              scale: [0, 0.9 + (particle.id % 3) * 0.16, 0],
              x: ["-50%", `calc(${particle.x}px - 50%)`],
              y: ["-50%", `calc(${particle.y}px - 50%)`],
              rotate: [0, particle.isStar ? 160 : 90],
            }}
            exit={{ opacity: 0, scale: 0 }}
            transition={{ duration: 1.02, delay: (particle.id % 5) * 0.018, ease: "easeOut" }}
            style={{
              width: particle.size,
              height: particle.size,
              backgroundColor: particle.color,
              borderRadius: particle.isStar ? 1 : 999,
              clipPath: particle.isStar
                ? "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)"
                : undefined,
              boxShadow: "0 0 10px " + particle.color + "88",
            }}
          />
        ))}
      </AnimatePresence>
      <motion.button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-pressed={following}
        aria-label={following ? "Dejar de seguir al profesor" : "Seguir al profesor"}
        animate={{
          backgroundColor: following
            ? burst && !prefersReducedMotion
              ? ["#16a34a", "#84cc16", "#d7d936", "#facc15", "#f59e0b", "#f97316", "#ef4444", "#dc3038"]
              : "#dc3038"
            : "#171717",
          scale: burst && !prefersReducedMotion ? [1, 1.15, 0.96, 1] : 1,
        }}
        transition={{
          backgroundColor: { duration: 1.2, ease: "linear" },
          scale: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
        }}
        whileTap={{ scale: 0.92 }}
        className="relative z-10 inline-flex size-10 items-center justify-center overflow-visible rounded-full text-white shadow-[0_2px_9px_rgba(0,0,0,.18)] disabled:cursor-not-allowed disabled:opacity-100"
      >
        <AnimatePresence mode="wait" initial={false}>
          {following ? (
            <motion.span
              key="following-user-check"
              initial={{ opacity: 0, y: 10, scale: 0.58 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.72 }}
              transition={{ duration: 0.27, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center justify-center"
            >
              <motion.span
                animate={burst && !prefersReducedMotion ? { rotate: [0, -15, 15, -15, 15, 0] } : { rotate: 0 }}
                transition={{ duration: 0.72, delay: 0.18, ease: "easeInOut" }}
                className="inline-flex"
              >
                <UserRoundCheck className="h-[19px] w-[19px]" strokeWidth={2.2} />
              </motion.span>
            </motion.span>
          ) : (
            <motion.span
              key="not-following-user-plus"
              initial={{ opacity: 0, y: -7, scale: 0.76 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.65 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center justify-center"
            >
              <UserPlus className="h-[19px] w-[19px]" strokeWidth={2.2} />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </motion.div>
  );
}

/* From Uiverse.io by catraco - https://uiverse.io/catraco/plastic-moth-91
 * MIT License, Copyright (c) catraco (Catraco)
 */
function ChispaActionTooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <motion.div
      className="relative inline-flex flex-col items-center justify-center"
      onHoverStart={() => setOpen(true)}
      onHoverEnd={() => setOpen(false)}
      onFocusCapture={() => setOpen(true)}
      onBlurCapture={() => setOpen(false)}
    >
      <AnimatePresence>
        {open && (
          <motion.span
            initial={{ opacity: 0, x: -5, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -4, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="ps-chispa-action-tooltip"
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
      {children}
    </motion.div>
  );
}

/* From Uiverse.io by catraco - https://uiverse.io/catraco/plastic-moth-91
 * MIT License, Copyright (c) catraco (Catraco)
 */
const ChispaHeartLike = memo(function ChispaHeartLike({
  checked,
  count,
  onChange,
}: {
  checked: boolean;
  count: number;
  onChange: () => void;
}) {
  return (
    <ChispaActionTooltip label={checked ? "Te gusta" : "Me gusta"}>
      <div className="flex flex-col items-center gap-1 text-white">
      <div className="ps-chispa-heart">
        <input
          type="checkbox"
          className="ps-chispa-heart-checkbox"
          checked={checked}
          onChange={onChange}
          aria-label="Me gusta"
          aria-pressed={checked}
        />
        <div className="ps-chispa-heart-svg-container" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="ps-chispa-heart-outline" xmlns="http://www.w3.org/2000/svg">
            <path d="M17.5,1.917a6.4,6.4,0,0,0-5.5,3.3,6.4,6.4,0,0,0-5.5-3.3A6.8,6.8,0,0,0,0,8.967c0,4.547,4.786,9.513,8.8,12.88a4.974,4.974,0,0,0,6.4,0C19.214,18.48,24,13.514,24,8.967A6.8,6.8,0,0,0,17.5,1.917Zm-3.585,18.4a2.973,2.973,0,0,1-3.83,0C4.947,16.006,2,11.87,2,8.967a4.8,4.8,0,0,1,4.5-5.05A4.8,4.8,0,0,1,11,8.967a1,1,0,0,0,2,0,4.8,4.8,0,0,1,4.5-5.05A4.8,4.8,0,0,1,22,8.967C22,11.87,19.053,16.006,13.915,20.313Z" />
          </svg>
          <svg viewBox="0 0 24 24" className="ps-chispa-heart-filled" xmlns="http://www.w3.org/2000/svg">
            <path d="M17.5,1.917a6.4,6.4,0,0,0-5.5,3.3,6.4,6.4,0,0,0-5.5-3.3A6.8,6.8,0,0,0,0,8.967c0,4.547,4.786,9.513,8.8,12.88a4.974,4.974,0,0,0,6.4,0C19.214,18.48,24,13.514,24,8.967A6.8,6.8,0,0,0,17.5,1.917Z" />
          </svg>
          <svg className="ps-chispa-heart-celebrate" width="100" height="100" xmlns="http://www.w3.org/2000/svg">
            <polygon points="10,10 20,20" />
            <polygon points="10,50 20,50" />
            <polygon points="20,80 30,70" />
            <polygon points="90,10 80,20" />
            <polygon points="90,50 80,50" />
            <polygon points="80,80 70,70" />
          </svg>
        </div>
      </div>
      <span className="text-[10px] font-black tabular-nums" aria-live="polite">{formatSocialCount(count)}</span>
      </div>
    </ChispaActionTooltip>
  );
});

/* From Uiverse.io by Mohammad-Rahme-576 - https://uiverse.io/Mohammad-Rahme-576/hard-starfish-64; MIT License, Copyright (c) Mohammad-Rahme-576. */
/* From Uiverse.io by AngelSg444734 - https://uiverse.io/AngelSg444734/cold-elephant-62; MIT License, Copyright (c) Praashoo7 (Prashant), AngelSg444734 (The_Potatop). */
function ChispaShareWheel({
  open,
  copied,
  onToggle,
  onShare,
}: {
  open: boolean;
  copied: boolean;
  onToggle: () => void;
  onShare: (destination: ChispaShareDestination) => void;
}) {
  return (
    <div className={"ps-chispa-share-wrap " + (open ? "ps-chispa-share-open" : "")}>
      <ChispaActionTooltip label="Compartir">
        <motion.button
          type="button"
          onClick={onToggle}
          aria-label={open ? "Cerrar opciones para compartir" : "Abrir opciones para compartir"}
          aria-haspopup="menu"
          aria-expanded={open}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.88 }}
          className="grid size-11 place-items-center rounded-full bg-transparent text-white transition sm:bg-black/55 sm:backdrop-blur sm:hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <motion.span
            animate={{ rotate: open ? 45 : 0, scale: open ? 1.08 : 1 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex"
          >
            <Send className="size-6" />
          </motion.span>
        </motion.button>
      </ChispaActionTooltip>

      <AnimatePresence>
        {open && (
          <motion.div
            key="chispa-share-wheel"
            role="menu"
            aria-label="Opciones para compartir"
            initial={{ opacity: 0, scale: 0.72, x: 14, y: 8 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.78, x: 12, y: 6 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="ps-chispa-share-wheel-main-container"
          >
            <div className="ps-chispa-share-wheel-main">
              <div className="ps-chispa-share-wheel-up">
                <motion.button
                  type="button"
                  role="menuitem"
                  aria-label="Compartir por WhatsApp"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onShare("whatsapp")}
                  className="ps-chispa-share-card ps-chispa-share-card-whatsapp"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M20.52 3.48A11.86 11.86 0 0 0 1.83 17.7L.2 23.65l6.1-1.6a11.86 11.86 0 0 0 14.22-18.57ZM12 21.4a9.37 9.37 0 0 1-4.78-1.3l-.34-.2-3.62.95.97-3.53-.22-.36A9.4 9.4 0 1 1 12 21.4Zm5.16-7.04c-.28-.14-1.66-.82-1.92-.91-.26-.1-.45-.14-.64.14-.19.28-.73.91-.9 1.1-.16.19-.33.21-.61.07-.28-.14-1.18-.43-2.25-1.37-.83-.74-1.39-1.66-1.55-1.94-.16-.28-.02-.43.12-.57.13-.12.28-.33.42-.49.14-.16.18-.28.28-.47.09-.19.05-.35-.02-.49-.07-.14-.64-1.54-.88-2.1-.23-.55-.46-.48-.64-.49h-.55c-.19 0-.49.07-.75.35-.26.28-.98.96-.98 2.35s1 2.73 1.14 2.92c.14.19 1.97 3.01 4.77 4.22.67.29 1.2.47 1.61.6.68.22 1.3.19 1.79.11.55-.08 1.66-.68 1.89-1.34.24-.66.24-1.22.17-1.34-.07-.12-.26-.19-.54-.33Z"/>
                  </svg>
                </motion.button>
                <motion.button
                  type="button"
                  role="menuitem"
                  aria-label="Compartir en TikTok"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onShare("tiktok")}
                  className="ps-chispa-share-card ps-chispa-share-card-tiktok"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.56v13.67a2.9 2.9 0 1 1-2.9-2.9c.3 0 .59.05.86.13V9.27a6.5 6.5 0 1 0 5.6 6.4V8.72a8.35 8.35 0 0 0 4.88 1.57V6.75c-.38 0-.75-.02-1.11-.06Z"/>
                  </svg>
                </motion.button>
              </div>
              <div className="ps-chispa-share-wheel-down">
                <motion.button
                  type="button"
                  role="menuitem"
                  aria-label="Compartir en Instagram"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onShare("instagram")}
                  className="ps-chispa-share-card ps-chispa-share-card-instagram"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2"/>
                    <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2"/>
                    <circle cx="17.5" cy="6.5" r="1.2"/>
                  </svg>
                </motion.button>
                <motion.button
                  type="button"
                  role="menuitem"
                  aria-label={copied ? "Enlace copiado" : "Copiar enlace"}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onShare("copy")}
                  className="ps-chispa-share-card ps-chispa-share-card-copy"
                >
                  {copied ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H6a2 2 0 0 0-2 2v14h2V3h10V1zm3 4H10a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16h-9V7h9v14z"/></svg>
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ChispaMobileShareOption({
  label,
  background,
  onClick,
  children,
}: {
  label: string;
  background: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-0 flex-col items-center gap-2 rounded-xl px-1 py-1 text-center text-white transition active:scale-[.94]"
    >
      <span
        className="grid size-[54px] place-items-center rounded-full shadow-[0_3px_12px_rgba(0,0,0,.24)]"
        style={{ background }}
      >
        {children}
      </span>
      <span className="max-w-full text-[10px] font-semibold leading-4 text-white/85">
        {label}
      </span>
    </button>
  );
}

function ChispaMobileShareSheet({
  open,
  copied,
  onClose,
  onShare,
}: {
  open: boolean;
  copied: boolean;
  onClose: () => void;
  onShare: (destination: ChispaShareDestination) => void;
}) {
  const dragControls = useDragControls();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="chispa-mobile-share-backdrop"
          className="fixed inset-0 z-[13000] flex items-end justify-center bg-black/65 backdrop-blur-[2px] sm:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Compartir Chispa"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 560 }}
            dragElastic={{ top: 0, bottom: 0.14 }}
            dragMomentum={false}
            onDragEnd={(_, info) => {
              if (info.offset.y > 85 || info.velocity.y > 650) onClose();
            }}
            className="w-full max-h-[78dvh] overflow-y-auto rounded-t-[26px] border-t border-white/10 bg-[#202020] pb-[max(22px,env(safe-area-inset-bottom))] text-white shadow-[0_-18px_60px_rgba(0,0,0,.5)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="px-5 pt-3">
              <div
                role="button"
                tabIndex={0}
                aria-label="Mantén presionado y desliza hacia abajo para cerrar"
                onPointerDown={(event) => dragControls.start(event)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onClose();
                  }
                }}
                className="mx-auto mb-4 flex h-8 w-20 touch-none cursor-grab items-center justify-center rounded-full active:cursor-grabbing"
              >
                <span className="h-1 w-10 rounded-full bg-white/25" />
              </div>
              <div className="mt-4 flex items-center justify-between">
                <h2 className="text-[16px] font-bold tracking-tight">Compartir</h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar compartir"
                  className="grid size-9 place-items-center rounded-full bg-white/[.08] text-white/75 transition active:scale-90"
                >
                  <X className="size-[18px]" />
                </button>
              </div>
            </div>

            <div className="mt-2 pt-2">
              <div className="grid grid-cols-4 gap-x-2 gap-y-5 px-4">
                <ChispaMobileShareOption
                  label={copied ? "Enlace copiado" : "Copiar vínculo"}
                  background="#353535"
                  onClick={() => onShare("copy")}
                >
                  {copied ? <Check className="size-6" strokeWidth={2.4} /> : <Link2 className="size-6" strokeWidth={2} />}
                </ChispaMobileShareOption>

                <ChispaMobileShareOption label="WhatsApp" background="#25D366" onClick={() => onShare("whatsapp")}>
                  <svg viewBox="0 0 24 24" className="size-7 fill-white" aria-hidden="true">
                    <path d="M20.52 3.48A11.86 11.86 0 0 0 1.83 17.7L.2 23.65l6.1-1.6a11.86 11.86 0 0 0 14.22-18.57ZM12 21.4a9.37 9.37 0 0 1-4.78-1.3l-.34-.2-3.62.95.97-3.53-.22-.36A9.4 9.4 0 1 1 12 21.4Zm5.16-7.04c-.28-.14-1.66-.82-1.92-.91-.26-.1-.45-.14-.64.14-.19.28-.73.91-.9 1.1-.16.19-.33.21-.61.07-.28-.14-1.18-.43-2.25-1.37-.83-.74-1.39-1.66-1.55-1.94-.16-.28-.02-.43.12-.57.13-.12.28-.33.42-.49.14-.16.18-.28.28-.47.09-.19.05-.35-.02-.49-.07-.14-.64-1.54-.88-2.1-.23-.55-.46-.48-.64-.49h-.55c-.19 0-.49.07-.75.35-.26.28-.98.96-.98 2.35s1 2.73 1.14 2.92c.14.19 1.97 3.01 4.77 4.22.67.29 1.2.47 1.61.6.68.22 1.3.19 1.79.11.55-.08 1.66-.68 1.89-1.34.24-.66.24-1.22.17-1.34-.07-.12-.26-.19-.54-.33Z"/>
                  </svg>
                </ChispaMobileShareOption>

                <ChispaMobileShareOption label="Instagram" background="#171717" onClick={() => onShare("instagram")}>
                  <svg viewBox="0 0 24 24" className="size-7 fill-none stroke-white" strokeWidth="1.8" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="5"/>
                    <circle cx="12" cy="12" r="4"/>
                    <circle cx="17.5" cy="6.5" r="1" fill="white" stroke="none"/>
                  </svg>
                </ChispaMobileShareOption>

                <ChispaMobileShareOption label="TikTok" background="#090909" onClick={() => onShare("tiktok")}>
                  <svg viewBox="0 0 24 24" className="size-7 fill-white" aria-hidden="true">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.56v13.67a2.9 2.9 0 1 1-2.9-2.9c.3 0 .59.05.86.13V9.27a6.5 6.5 0 1 0 5.6 6.4V8.72a8.35 8.35 0 0 0 4.88 1.57V6.75c-.38 0-.75-.02-1.11-.06Z"/>
                  </svg>
                </ChispaMobileShareOption>

                <ChispaMobileShareOption label="Telegram" background="#229ED9" onClick={() => onShare("telegram")}>
                  <svg viewBox="0 0 24 24" className="size-7 fill-white" aria-hidden="true">
                    <path d="M21.7 4.3 18.4 20c-.25 1.12-.9 1.4-1.83.87l-5.05-3.72-2.44 2.35c-.27.27-.5.5-1.02.5l.36-5.14 9.35-8.45c.41-.36-.09-.56-.64-.2L5.58 13.55.6 12c-1.08-.34-1.1-1.08.23-1.6L20.3 2.85c.9-.33 1.69.22 1.4 1.45Z"/>
                  </svg>
                </ChispaMobileShareOption>

                <ChispaMobileShareOption label="Facebook" background="#1877F2" onClick={() => onShare("facebook")}>
                  <span className="pt-2 text-[34px] font-black leading-[42px] text-white">f</span>
                </ChispaMobileShareOption>

                <ChispaMobileShareOption label="X" background="#050505" onClick={() => onShare("x")}>
                  <span className="text-[24px] font-medium leading-none text-white">𝕏</span>
                </ChispaMobileShareOption>
              </div>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* From Uiverse.io by Omar-Molotov - https://uiverse.io/Omar-Molotov/thin-rat-38
 * MIT License, Copyright (c) catraco (Catraco), Omar-Molotov
 */
/* From Uiverse.io by vinodjangid07 - https://uiverse.io/vinodjangid07/average-jellyfish-29
 * MIT License, Copyright (c) vinodjangid07 (Vinod Jangid)
 */
function ChispaSoundSwitch({
  muted,
  onChange,
}: {
  muted: boolean;
  onChange: () => void;
}) {
  const inputId = useId();
  return (
    <div className="ps-chispa-sound-control">
      <input
        id={inputId}
        type="checkbox"
        className="ps-chispa-sound-input"
        checked={muted}
        onChange={onChange}
        aria-label={muted ? "Activar sonido" : "Silenciar"}
      />
      <label htmlFor={inputId} className="ps-chispa-sound-toggle" aria-hidden="true">
        <span className="ps-chispa-sound-speaker">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 75 75">
            <path d="M39.389,13.769 L22.235,28.606 L6,28.606 L6,47.699 L21.989,47.699 L39.389,62.75 L39.389,13.769z" fill="#fff" stroke="#fff" strokeWidth="5" strokeLinejoin="round"/>
            <path d="M48,27.6a19.5,19.5 0 0 1 0,21.4M55.1,20.5a30,30 0 0 1 0,35.6M61.6,14a38.8 38.8 0 0 1 0,48.6" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round"/>
          </svg>
        </span>
        <span className="ps-chispa-sound-muted">
          <svg viewBox="0 0 75 75" stroke="#fff" strokeWidth="5">
            <path d="m39,14-17,15H6V48H22l17,15z" fill="#fff" strokeLinejoin="round"/>
            <path d="m49,26 20,24m0-24-20,24" fill="#fff" strokeLinecap="round"/>
          </svg>
        </span>
      </label>
    </div>
  );
}

function ChispaBookmarkCheckbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  const [animating, setAnimating] = useState(false);

  const handleChange = () => {
    // The save animation is opt-in: never replay it when the component mounts
    // after a page refresh, even when the bookmark is already checked.
    setAnimating(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    onChange();
  };

  return (
    <label
      className={"ps-chispa-save-container" + (animating ? " ps-chispa-save-animating" : "")}
      aria-label={checked ? "Quitar video de guardados" : "Guardar video"}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={handleChange}
        aria-label={checked ? "Quitar video de guardados" : "Guardar video"}
      />
      <svg
        className="ps-chispa-save-regular"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 384 512"
        aria-hidden="true"
        onAnimationEnd={() => setAnimating(false)}
      >
        <path d="M0 48C0 21.5 21.5 0 48 0l0 48V441.4l130.1-92.9c8.3-6 19.6-6 27.9 0L336 441.4V48H48V0H336c26.5 0 48 21.5 48 48V488c0 9-5 17.2-13 21.3s-17.6 3.4-24.9-1.8L192 397.5 37.9 507.5c-7.3 5.2-16.9 5.9-24.9 1.8S0 497 0 488V48z" />
      </svg>
      <svg
        className="ps-chispa-save-solid"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 384 512"
        aria-hidden="true"
        onAnimationEnd={() => setAnimating(false)}
      >
        <path d="M0 48V487.7C0 501.1 10.9 512 24.3 512c5 0 9.9-1.5 14-4.4L192 400 345.7 507.6c4.1 2.9 9 4.4 14 4.4c13.4 0 24.3-10.9 24.3-24.3V48c0-26.5-21.5-48-48-48H48C21.5 0 0 21.5 0 48z" />
      </svg>
    </label>
  );
}

function formatCount(value: number) {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1).replace(".", ",") + " M";
  if (value >= 1_000) return (value / 1_000).toFixed(value >= 10_000 ? 0 : 1).replace(".", ",") + " mil";
  return String(Math.max(0, value));
}

export default function ChispasFeed({
  items,
  initialVideoId,
  initialHasMore = false,
  initialOffset = items.length,
  returnTo = "/explorador",
}: FeedProps) {
  const [feedItems, setFeedItems] = useState(items);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const nextOffsetRef = useRef(initialOffset);
  const loadingMoreRef = useRef(false);

  const orderedItems = useMemo(() => {
    if (!initialVideoId) return feedItems;
    const index = feedItems.findIndex((item) => item.id === initialVideoId);
    if (index <= 0) return feedItems;
    return [feedItems[index], ...feedItems.slice(0, index), ...feedItems.slice(index + 1)];
  }, [feedItems, initialVideoId]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [readyVideoIds, setReadyVideoIds] = useState<Set<string>>(() => new Set());
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [descriptionDetailsOpen, setDescriptionDetailsOpen] = useState(false);
  const [desktopCommentsLayout, setDesktopCommentsLayout] = useState(false);
  const [commentPanelCount, setCommentPanelCount] = useState(0);
  const [commentsExpanded, setCommentsExpanded] = useState(false);
  const commentsDragControls = useDragControls();
  const [shareCopied, setShareCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState("¡Enlace copiado!");
  const [mobileShareItemId, setMobileShareItemId] = useState<string | null>(null);
  const [manualCopyUrl, setManualCopyUrl] = useState<string | null>(null);
  const manualCopyInputRef = useRef<HTMLInputElement>(null);
  const [shareOpenId, setShareOpenId] = useState<string | null>(null);
  const [expandedDescriptionIds, setExpandedDescriptionIds] = useState<Set<string>>(() => new Set());
  const [commentAnimationKey, setCommentAnimationKey] = useState(0);
  const [followBusyId, setFollowBusyId] = useState<string | null>(null);
  const [followBurstId, setFollowBurstId] = useState<string | null>(null);
  const followBurstTimerRef = useRef<number | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [error, setError] = useState("");
  const [engagement, setEngagement] = useState<Map<string, ReactionState>>(
    () => new Map(orderedItems.map((item) => [item.id, { likes: item.likes, reaction: item.reaction }])),
  );
  const engagementRef = useRef(engagement);
  const persistedReactionRef = useRef<Map<string, Reaction>>(
    new Map(orderedItems.map((item) => [item.id, item.reaction])),
  );
  const reactionRevisionRef = useRef<Map<string, number>>(new Map());
  const [savedIds, setSavedIds] = useState<Set<string>>(
    () => new Set(orderedItems.filter((item) => item.saved).map((item) => item.id)),
  );
  const savedIdsRef = useRef<Set<string>>(
    new Set(orderedItems.filter((item) => item.saved).map((item) => item.id)),
  );
  const persistedSavedIdsRef = useRef<Set<string>>(
    new Set(orderedItems.filter((item) => item.saved).map((item) => item.id)),
  );
  const saveRevisionRef = useRef<Map<string, number>>(new Map());
  const saveQueueRef = useRef<Map<string, Promise<void>>>(new Map());
  const [followingIds, setFollowingIds] = useState<Set<string>>(
    () => new Set(orderedItems.filter((item) => item.following).map((item) => item.ownerId)),
  );
  const viewportRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const syncDesktopCommentsLayout = () => {
      const isDesktop = mediaQuery.matches;
      setDesktopCommentsLayout(isDesktop);
      if (!isDesktop) setDescriptionDetailsOpen(false);
    };
    syncDesktopCommentsLayout();
    mediaQuery.addEventListener("change", syncDesktopCommentsLayout);
    return () => mediaQuery.removeEventListener("change", syncDesktopCommentsLayout);
  }, []);

  useEffect(() => {
    if (!commentsOpen && !(descriptionDetailsOpen && desktopCommentsLayout)) return;

    const viewport = viewportRef.current;
    const previousViewportOverflowY = viewport?.style.overflowY ?? "";
    const previousBodyOverflow = document.body.style.overflow;
    const previousBodyOverscroll = document.body.style.overscrollBehavior;

    if (viewport) viewport.style.overflowY = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";

    return () => {
      if (viewport) viewport.style.overflowY = previousViewportOverflowY;
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.overscrollBehavior = previousBodyOverscroll;
    };
  }, [commentsOpen, descriptionDetailsOpen, desktopCommentsLayout]);
  const activeIndexRef = useRef(0);
  const actionQueueRef = useRef<Map<string, Promise<void>>>(new Map());
  const viewSessionByIdRef = useRef<Map<string, string>>(new Map());
  const viewSessionStartRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const viewSessionUnavailableRef = useRef<Set<string>>(new Set());
  const viewHeartbeatAtRef = useRef<Map<string, number>>(new Map());
  const lastMediaPositionByIdRef = useRef<Map<string, number>>(new Map());
  const accumulatedPlaybackSecondsByIdRef = useRef<Map<string, number>>(new Map());
  const [viewCounts, setViewCounts] = useState<Map<string, number>>(
    () => new Map(orderedItems.map((item) => [item.id, item.views])),
  );
  const progressBarRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const progressUpdateAtRef = useRef<Map<string, number>>(new Map());
  const getProgressBarRef = useCallback((id: string) => (
    (element: HTMLDivElement | null) => {
      if (element) progressBarRefs.current.set(id, element);
      else progressBarRefs.current.delete(id);
    }
  ), []);

  useEffect(() => () => {
    if (followBurstTimerRef.current) window.clearTimeout(followBurstTimerRef.current);
  }, []);

  useEffect(() => {
    if (!shareOpenId) return;
    const closeWhenOutside = (event: PointerEvent) => {
      const openWheel = document.querySelector(".ps-chispa-share-open");
      if (openWheel && event.target instanceof Node && !openWheel.contains(event.target)) {
        setShareOpenId(null);
      }
    };
    document.addEventListener("pointerdown", closeWhenOutside);
    return () => document.removeEventListener("pointerdown", closeWhenOutside);
  }, [shareOpenId]);

  const activeItem = orderedItems[activeIndex] ?? orderedItems[0];
  const desktopCommentsOpen = commentsOpen && desktopCommentsLayout;
  const desktopDescriptionDetailsOpen = descriptionDetailsOpen && desktopCommentsLayout;
  const desktopSidePanelOpen = desktopCommentsOpen || desktopDescriptionDetailsOpen;
  const activeContentId = activeItem?.id ?? null;

  useEffect(() => {
    if (!activeContentId) return;
    let disposed = false;
    let metricsChannel: ReturnType<typeof supabase.channel> | null = null;
    let commentsChannel: ReturnType<typeof supabase.channel> | null = null;
    let refreshInFlight: Promise<void> | null = null;
    let refreshAgain = false;

    const refreshMetrics = () => {
      if (refreshInFlight) {
        refreshAgain = true;
        return refreshInFlight;
      }
      const reactionRevisionAtRequest = reactionRevisionRef.current.get(activeContentId) ?? 0;
      const request = (async () => {
        const { data, error: statsError } = await supabase.rpc("get_creator_chispas_engagement", {
          p_content_ids: [activeContentId],
        });
        if (disposed || statsError) return;
        const row = Array.isArray(data) ? data[0] : data;
        if (!row || row.content_id !== activeContentId) return;

        const likes = Math.max(0, Number(row.like_count ?? 0));
        const dislikes = Math.max(0, Number(row.dislike_count ?? 0));
        const views = Math.max(0, Number(row.view_count ?? 0));
        const commentCount = Math.max(0, Number(row.comment_count ?? 0));
        const reaction = row.viewer_reaction === "like" || row.viewer_reaction === "dislike"
          ? row.viewer_reaction
          : null;

        if (
          (reactionRevisionRef.current.get(activeContentId) ?? 0) === reactionRevisionAtRequest
          && !actionQueueRef.current.has(activeContentId)
        ) {
          persistedReactionRef.current.set(activeContentId, reaction);
          const next = new Map(engagementRef.current);
          next.set(activeContentId, { likes, reaction });
          engagementRef.current = next;
          setEngagement(next);
        }
        setViewCounts((current) => {
          const next = new Map(current);
          next.set(activeContentId, views);
          return next;
        });
        setFeedItems((current) => current.map((item) => item.id === activeContentId
          ? { ...item, likes, dislikes, views, reaction, commentCount }
          : item));
        setCommentPanelCount(commentCount);
      })().catch((refreshError: unknown) => {
        console.warn("[Chispas] Could not refresh live metrics.", refreshError);
      });
      refreshInFlight = request;
      void request.finally(() => {
        if (refreshInFlight === request) refreshInFlight = null;
        if (refreshAgain && !disposed) {
          refreshAgain = false;
          void refreshMetrics();
        }
      });
      return request;
    };

    void supabase.realtime.setAuth().then(() => {
      if (disposed) return;
      metricsChannel = supabase
        .channel("creator-content:" + activeContentId, { config: { private: true } })
        .on("broadcast", { event: "engagement_updated" }, () => { void refreshMetrics(); })
        .on("broadcast", { event: "view_count_updated" }, () => { void refreshMetrics(); })
        .subscribe();
      void refreshMetrics();
      commentsChannel = supabase
        .channel("creator-content-comments:" + activeContentId, { config: { private: true } })
        .on("broadcast", { event: "comments_updated" }, () => { void refreshMetrics(); })
        .subscribe();
    }).catch((realtimeError) => {
      console.warn("[Chispas] Could not subscribe to live engagement.", realtimeError);
    });

    return () => {
      disposed = true;
      if (metricsChannel) void supabase.removeChannel(metricsChannel);
      if (commentsChannel) void supabase.removeChannel(commentsChannel);
    };
  }, [activeContentId]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const from = nextOffsetRef.current;
      const to = from + CHISPAS_PAGE_SIZE - 1;
      const { data, error: queryError } = await supabase
        .from("creator_contents")
        .select("id,owner_id,title,description,subject,creator_name")
        .eq("is_short", true)
        .eq("content_type", "course")
        .eq("publication_status", "published")
        .eq("access_type", "free")
        .eq("visibility", "public")
        .order("published_at", { ascending: false })
        .range(from, to);
      if (queryError) throw queryError;
      const rows = shuffleChispaFeedItems((data ?? []) as ChispaPageRow[]);
      nextOffsetRef.current = from + rows.length;
      if (rows.length < CHISPAS_PAGE_SIZE) setHasMore(false);
      if (!rows.length) return;

      const ids = rows.map((row) => row.id);
      const ownerIds = Array.from(new Set(rows.map((row) => row.owner_id)));
      const [
        { data: assets, error: assetsError },
        creatorProfiles,
        { data: savedRows },
        { data: statsRows, error: statsError },
      ] = await Promise.all([
        supabase
          .from("creator_content_assets")
          .select("content_id,asset_type,object_path")
          .in("content_id", ids)
          .in("asset_type", ["course_video", "thumbnail"])
          .eq("upload_status", "uploaded")
          .order("created_at", { ascending: false }),
        Promise.all(ownerIds.map(async (ownerId) => {
          const { data, error } = await supabase.rpc("get_public_creator_channel_profile", {
            p_creator_id: ownerId,
          });
          if (error) {
            console.warn("[Chispas] Could not load public Creator channel profile.", { ownerId, error });
            return null;
          }
          return data && typeof data === "object" ? data as ChispaCreatorProfileRow : null;
        })),
        supabase
          .from("creator_short_video_saves")
          .select("content_id")
          .in("content_id", ids),
        supabase.rpc("get_creator_chispas_engagement", { p_content_ids: ids }),
      ]);
      if (assetsError) throw assetsError;
      if (statsError) throw statsError;

      const pathById = new Map<string, { video?: string; thumbnail?: string }>();
      for (const asset of (assets ?? []) as ChispaAssetRow[]) {
        const paths = pathById.get(asset.content_id) ?? {};
        if (asset.asset_type === "course_video" && !paths.video) paths.video = asset.object_path;
        if (asset.asset_type === "thumbnail" && !paths.thumbnail) paths.thumbnail = asset.object_path;
        pathById.set(asset.content_id, paths);
      }
      const uniquePaths = Array.from(new Set(
        Array.from(pathById.values()).flatMap((paths) => [paths.video, paths.thumbnail])
          .filter((value): value is string => Boolean(value)),
      ));
      const { data: signedRows } = uniquePaths.length
        ? await supabase.storage.from("creator-content").createSignedUrls(uniquePaths, 60 * 60)
        : { data: [] };
      const signedUrlByPath = new Map<string, string>();
      (signedRows ?? []).forEach((entry, index) => {
        const objectPath = entry.path || uniquePaths[index];
        if (objectPath && entry.signedUrl) signedUrlByPath.set(objectPath, entry.signedUrl);
      });

      const profileById = new Map(
        creatorProfiles
          .filter((profile): profile is ChispaCreatorProfileRow => profile !== null)
          .map((profile) => [profile.id, profile]),
      );
      const statsById = new Map(
        ((statsRows ?? []) as ChispaStatsRow[]).map((row) => [row.content_id, row]),
      );
      const savedIdSet = new Set((savedRows ?? []).map((row) => row.content_id));
      const { data: session } = await supabase.auth.getSession();
      const userId = session.session?.user.id ?? "";

      const nextItems: ChispaFeedItem[] = rows.flatMap((row) => {
        const paths = pathById.get(row.id);
        const videoUrl = paths?.video ? signedUrlByPath.get(paths.video) : null;
        if (!videoUrl) return [];
        const profile = profileById.get(row.owner_id);
        const stats = statsById.get(row.id);
        const avatarUrl = profile?.avatar_url || "/avatars/default-user.webp";
        return [{
          id: row.id,
          ownerId: row.owner_id,
          title: row.title,
          description: row.description,
          subject: row.subject,
          creatorName: profile?.full_name?.trim() || profile?.display_name?.trim() || "Profesor PeakScore",
          creatorHandle: profile?.account_name?.trim().replace(/^@+/, "") || "",
          avatarUrl,
          videoUrl,
          thumbnailUrl: paths?.thumbnail ? signedUrlByPath.get(paths.thumbnail) ?? null : null,
          likes: Math.max(0, Number(stats?.like_count ?? 0)),
          dislikes: Math.max(0, Number(stats?.dislike_count ?? 0)),
          views: Math.max(0, Number(stats?.view_count ?? 0)),
          followers: Math.max(0, Number(stats?.follower_count ?? 0)),
          reaction: stats?.viewer_reaction ?? null,
          following: Boolean(stats?.is_following),
          saved: savedIdSet.has(row.id),
          commentCount: Math.max(0, Number(stats?.comment_count ?? 0)),
          isOwnContent: row.owner_id === userId,
        }];
      });

      const newIds = new Set<string>();
      setFeedItems((current) => {
        const existing = new Set(current.map((item) => item.id));
        const uniqueItems = nextItems.filter((item) => !existing.has(item.id) && !newIds.has(item.id));
        uniqueItems.forEach((item) => newIds.add(item.id));
        return [...current, ...uniqueItems];
      });
      const nextEngagement = new Map(engagementRef.current);
      nextItems.forEach((item) => {
        if (!nextEngagement.has(item.id)) {
          nextEngagement.set(item.id, { likes: item.likes, reaction: item.reaction });
          persistedReactionRef.current.set(item.id, item.reaction);
        }
      });
      engagementRef.current = nextEngagement;
      setEngagement(nextEngagement);
      setViewCounts((current) => {
        const next = new Map(current);
        nextItems.forEach((item) => next.set(item.id, item.views));
        return next;
      });
      const nextSavedIds = new Set(savedIdsRef.current);
      const nextPersistedSavedIds = new Set(persistedSavedIdsRef.current);
      nextItems.forEach((item) => {
        if (item.saved) {
          nextSavedIds.add(item.id);
          nextPersistedSavedIds.add(item.id);
        }
      });
      savedIdsRef.current = nextSavedIds;
      persistedSavedIdsRef.current = nextPersistedSavedIds;
      setSavedIds(nextSavedIds);
      setFollowingIds((current) => {
        const next = new Set(current);
        nextItems.forEach((item) => { if (item.following) next.add(item.ownerId); });
        return next;
      });
    } catch (loadError) {
      console.warn("[Chispas] Could not load the next feed page.", loadError);
      setError("No se pudieron cargar más Chispas. Sigue bajando para reintentar.");
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [hasMore]);


  const startViewSession = useCallback(async (item: ChispaFeedItem) => {
    if (viewSessionUnavailableRef.current.has(item.id)) return null;
    if (viewSessionByIdRef.current.has(item.id)) return viewSessionByIdRef.current.get(item.id) ?? null;
    const pending = viewSessionStartRef.current.get(item.id);
    if (pending) return pending;
    const request = (async () => {
      const { data, error: startError } = await supabase.rpc("start_creator_content_view_session", {
        p_content_id: item.id,
      });
      if (startError) return null;
      if (typeof data === "string" && data.length > 0) {
        viewSessionByIdRef.current.set(item.id, data);
        viewHeartbeatAtRef.current.set(item.id, Date.now());
        return data;
      }
      // A null response means this content is not eligible for a verified view session.
      viewSessionUnavailableRef.current.add(item.id);
      return null;
    })();
    viewSessionStartRef.current.set(item.id, request);
    try {
      return await request;
    } finally {
      viewSessionStartRef.current.delete(item.id);
    }
  }, []);

  const recordViewProgress = useCallback(async (item: ChispaFeedItem, positionSeconds: number) => {
    if (!Number.isFinite(positionSeconds) || viewSessionUnavailableRef.current.has(item.id)) return;
    const lastHeartbeat = viewHeartbeatAtRef.current.get(item.id) ?? 0;
    if (Date.now() - lastHeartbeat < 1000) return;
    const sessionId = viewSessionByIdRef.current.get(item.id) ?? await startViewSession(item);
    if (!sessionId) return;
    viewHeartbeatAtRef.current.set(item.id, Date.now());
    const { data, error: heartbeatError } = await supabase.rpc("heartbeat_creator_content_view_session", {
      p_session_id: sessionId,
      p_position_seconds: Math.max(0, Math.min(86400, positionSeconds)),
    });
    if (heartbeatError) return;
    const result = data && typeof data === "object" ? data as {
      view_count?: number;
      expired?: boolean;
      invalid_content?: boolean;
      counted_now?: boolean;
      already_counted?: boolean;
    } : {};
    if (
      result.expired
      || result.invalid_content
      || result.counted_now
      || result.already_counted
    ) {
      viewSessionByIdRef.current.delete(item.id);
      viewHeartbeatAtRef.current.delete(item.id);
      viewSessionUnavailableRef.current.add(item.id);
    }
    if (typeof result.view_count === "number" && Number.isFinite(result.view_count)) {
      setViewCounts((current) => {
        const next = new Map(current);
        next.set(item.id, result.view_count!);
        return next;
      });
      setFeedItems((current) => current.map((entry) => entry.id === item.id
        ? { ...entry, views: result.view_count! }
        : entry));
    }
  }, [startViewSession]);


  const completeViewSession = useCallback(async (
    item: ChispaFeedItem,
    durationSeconds: number,
    finalPositionSeconds: number,
  ) => {
    if (
      !Number.isFinite(durationSeconds)
      || !Number.isFinite(finalPositionSeconds)
      || durationSeconds <= 0
    ) return false;

    const sessionId = viewSessionByIdRef.current.get(item.id) ?? await startViewSession(item);
    if (!sessionId) return false;

    const { data, error: completionError } = await supabase.rpc("complete_creator_content_view_session", {
      p_session_id: sessionId,
      p_duration_seconds: Math.max(0, Math.min(600, durationSeconds)),
      p_position_seconds: Math.max(0, Math.min(600, finalPositionSeconds)),
    });

    if (completionError) {
      console.warn("[Chispas] Could not register completed playback.", completionError);
      return false;
    }

    const result = data && typeof data === "object" ? data as {
      view_count?: number;
      counted_now?: boolean;
      already_counted?: boolean;
      expired?: boolean;
      invalid_content?: boolean;
      video_not_finished?: boolean;
      video_not_fully_verified?: boolean;
      playback_not_verified?: boolean;
    } : {};

    if (typeof result.view_count === "number" && Number.isFinite(result.view_count)) {
      setViewCounts((current) => {
        const next = new Map(current);
        next.set(item.id, result.view_count!);
        return next;
      });
      setFeedItems((current) => current.map((entry) => entry.id === item.id
        ? { ...entry, views: result.view_count! }
        : entry));
    }

    return result.counted_now === true || result.already_counted === true;
  }, [startViewSession]);


  const handleVideoEnded = useCallback(async (
    item: ChispaFeedItem,
    index: number,
    video: HTMLVideoElement,
  ) => {
    if (activeIndexRef.current !== index || paused) return;

    try {
      await completeViewSession(item, video.duration, video.currentTime);
    } catch (completionError) {
      console.warn("[Chispas] Could not finalize the completed playback.", completionError);
    }

    // The completed clip gets one view. A new loop gets a new session.
    viewSessionByIdRef.current.delete(item.id);
    viewSessionUnavailableRef.current.delete(item.id);
    viewHeartbeatAtRef.current.delete(item.id);
    lastMediaPositionByIdRef.current.set(item.id, 0);
    accumulatedPlaybackSecondsByIdRef.current.set(item.id, 0);
    const progressBar = progressBarRefs.current.get(item.id);
    if (progressBar) progressBar.style.transform = "scaleX(0)";

    if (!video.isConnected || activeIndexRef.current !== index || paused) return;
    video.currentTime = 0;
    try {
      await video.play();
    } catch (playError) {
      console.warn("[Chispas] Could not restart the next playback cycle.", playError);
    }
  }, [completeViewSession, paused]);

  const handleVideoTimeUpdate = useCallback((
    item: ChispaFeedItem,
    index: number,
    video: HTMLVideoElement,
  ) => {
    if (
      activeIndexRef.current !== index
      || paused
      || !Number.isFinite(video.duration)
      || video.duration <= 0
    ) return;

    const percent = Math.max(0, Math.min(100, video.currentTime / video.duration * 100));
    const now = Date.now();
    if (now - (progressUpdateAtRef.current.get(item.id) ?? 0) >= 80) {
      progressUpdateAtRef.current.set(item.id, now);
      const progressBar = progressBarRefs.current.get(item.id);
      if (progressBar) progressBar.style.transform = "scaleX(" + percent / 100 + ")";
    }

    const previousMediaPosition = lastMediaPositionByIdRef.current.get(item.id);
    let accumulatedPlayback = accumulatedPlaybackSecondsByIdRef.current.get(item.id) ?? 0;
    if (previousMediaPosition === undefined) {
      accumulatedPlayback += Math.max(0, video.currentTime);
    } else {
      const playbackDelta = video.currentTime - previousMediaPosition;
      if (Number.isFinite(playbackDelta) && playbackDelta > 0) {
        accumulatedPlayback += playbackDelta;
      }
    }
    lastMediaPositionByIdRef.current.set(item.id, video.currentTime);
    accumulatedPlaybackSecondsByIdRef.current.set(item.id, accumulatedPlayback);
    void recordViewProgress(item, accumulatedPlayback);
  }, [paused, recordViewProgress]);

  const setVideoRef = useCallback((id: string, element: HTMLVideoElement | null) => {
    if (element) videoRefs.current.set(id, element);
    else videoRefs.current.delete(id);
  }, []);

  const goTo = useCallback((index: number) => {
    const safeIndex = Math.max(0, Math.min(orderedItems.length - 1, index));
    activeIndexRef.current = safeIndex;
    setActiveIndex(safeIndex);
    const target = viewportRef.current?.querySelector<HTMLElement>('[data-chispa-index="' + safeIndex + '"]');
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [orderedItems.length]);

  useEffect(() => {
    if (!hasMore || activeIndex < orderedItems.length - 3) return;
    // Start pagination after the current effect flush. loadMore updates React state.
    const frame = window.requestAnimationFrame(() => {
      void loadMore();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeIndex, hasMore, loadMore, orderedItems.length]);

  useEffect(() => {
    const root = viewportRef.current;
    if (!root) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>("[data-chispa-index]"));
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const index = Number((visible.target as HTMLElement).dataset.chispaIndex);
      if (Number.isInteger(index) && index !== activeIndexRef.current) {
        activeIndexRef.current = index;
        setActiveIndex(index);
        setPaused(false);
        setCommentsOpen(false);
        setDescriptionDetailsOpen(false);
        setShareOpenId(null);
        setMobileShareItemId(null);
        setError("");
      }
    }, { root, threshold: [0.45, 0.65, 0.82] });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [orderedItems.length]);

  useEffect(() => {
    orderedItems.forEach((item, index) => {
      const video = videoRefs.current.get(item.id);
      if (!video) return;
      const active = index === activeIndex;
      video.muted = muted;
      if (active && !paused) {
        void video.play().catch(() => {
          // Autoplay may be blocked until the first user gesture; the play control remains available.
          setPaused(true);
        });
      } else {
        video.pause();
      }
    });
  }, [activeIndex, muted, paused]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (descriptionDetailsOpen) {
        if (event.key === "Escape") setDescriptionDetailsOpen(false);
        return;
      }
      if (commentsOpen) {
        if (event.key === "Escape") setCommentsOpen(false);
        return;
      }
      if (mobileShareItemId) {
        if (event.key === "Escape") setMobileShareItemId(null);
        return;
      }
      if (event.key === "Escape" && shareOpenId) {
        setShareOpenId(null);
        return;
      }
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        goTo(activeIndexRef.current + 1);
      } else if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        goTo(activeIndexRef.current - 1);
      } else if (event.code === "Space" && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement)) {
        event.preventDefault();
        setPaused((value) => !value);
      } else if (event.key.toLowerCase() === "m") {
        setMuted((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commentsOpen, descriptionDetailsOpen, goTo, mobileShareItemId, shareOpenId]);

  const updateReaction = async (item: ChispaFeedItem) => {
    const previous = engagementRef.current.get(item.id) ?? { likes: item.likes, reaction: item.reaction };
    if (!persistedReactionRef.current.has(item.id)) {
      persistedReactionRef.current.set(item.id, previous.reaction);
    }

    const target: Reaction = previous.reaction === "like" ? null : "like";
    const nextLikes = Math.max(0, previous.likes + (target === "like" ? 1 : 0) - (previous.reaction === "like" ? 1 : 0));
    const optimistic = new Map(engagementRef.current);
    optimistic.set(item.id, { likes: nextLikes, reaction: target });
    engagementRef.current = optimistic;
    setEngagement(optimistic);
    setError("");

    reactionRevisionRef.current.set(item.id, (reactionRevisionRef.current.get(item.id) ?? 0) + 1);

    const runningQueue = actionQueueRef.current.get(item.id);
    if (runningQueue) {
      await runningQueue;
      return;
    }

    let lastAttemptRevision = reactionRevisionRef.current.get(item.id) ?? 0;
    const nextQueue = (async () => {
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      const userId = session.session?.user.id;
      if (sessionError || !userId) throw new Error("Inicia sesión para dar Me gusta.");

      while (true) {
        lastAttemptRevision = reactionRevisionRef.current.get(item.id) ?? 0;
        const desiredReaction = engagementRef.current.get(item.id)?.reaction ?? null;
        const persistedReaction = persistedReactionRef.current.get(item.id) ?? null;

        if (desiredReaction !== persistedReaction) {
          if (desiredReaction === null) {
            const { error: deleteError } = await supabase.from("creator_content_reactions")
              .delete().eq("content_id", item.id).eq("user_id", userId);
            if (deleteError) {
              if ((reactionRevisionRef.current.get(item.id) ?? 0) !== lastAttemptRevision) continue;
              throw deleteError;
            }
          } else {
            const { error: writeError } = await supabase.from("creator_content_reactions").upsert({
              content_id: item.id,
              user_id: userId,
              reaction: desiredReaction,
              updated_at: new Date().toISOString(),
            }, { onConflict: "content_id,user_id" });
            if (writeError) {
              if ((reactionRevisionRef.current.get(item.id) ?? 0) !== lastAttemptRevision) continue;
              throw writeError;
            }
          }
          persistedReactionRef.current.set(item.id, desiredReaction);
        }

        if ((reactionRevisionRef.current.get(item.id) ?? 0) === lastAttemptRevision) break;
      }
    })().catch((writeError) => {
      const stableReaction = persistedReactionRef.current.get(item.id) ?? null;
      const current = engagementRef.current.get(item.id) ?? previous;
      const restoredLikes = Math.max(
        0,
        current.likes + (stableReaction === "like" ? 1 : 0) - (current.reaction === "like" ? 1 : 0),
      );
      const restored = new Map(engagementRef.current);
      restored.set(item.id, { likes: restoredLikes, reaction: stableReaction });
      engagementRef.current = restored;
      setEngagement(restored);
      setError(writeError instanceof Error ? writeError.message : "No se pudo guardar el Me gusta.");
    }).finally(() => {
      if (actionQueueRef.current.get(item.id) === nextQueue) actionQueueRef.current.delete(item.id);
    });

    actionQueueRef.current.set(item.id, nextQueue);
    await nextQueue;
  };


  const toggleSave = async (item: ChispaFeedItem) => {
    const wasSaved = savedIdsRef.current.has(item.id);
    const nextSaved = new Set(savedIdsRef.current);
    if (wasSaved) nextSaved.delete(item.id);
    else nextSaved.add(item.id);
    savedIdsRef.current = nextSaved;
    setSavedIds(nextSaved);
    setError("");

    saveRevisionRef.current.set(item.id, (saveRevisionRef.current.get(item.id) ?? 0) + 1);

    const runningQueue = saveQueueRef.current.get(item.id);
    if (runningQueue) {
      await runningQueue;
      return;
    }

    let lastAttemptRevision = saveRevisionRef.current.get(item.id) ?? 0;
    const nextQueue = (async () => {
      const { data: session, error: authError } = await supabase.auth.getSession();
      const userId = session.session?.user.id;
      if (authError || !userId) throw new Error("Inicia sesión para guardar videos.");

      while (true) {
        lastAttemptRevision = saveRevisionRef.current.get(item.id) ?? 0;
        const shouldBeSaved = savedIdsRef.current.has(item.id);
        const isPersisted = persistedSavedIdsRef.current.has(item.id);

        if (shouldBeSaved !== isPersisted) {
          const result = shouldBeSaved
            ? await supabase.from("creator_short_video_saves").insert({ content_id: item.id, user_id: userId })
            : await supabase.from("creator_short_video_saves").delete().eq("content_id", item.id).eq("user_id", userId);

          if (result.error) {
            if ((saveRevisionRef.current.get(item.id) ?? 0) !== lastAttemptRevision) continue;
            throw result.error;
          }

          const nextPersisted = new Set(persistedSavedIdsRef.current);
          if (shouldBeSaved) nextPersisted.add(item.id);
          else nextPersisted.delete(item.id);
          persistedSavedIdsRef.current = nextPersisted;
        }

        if ((saveRevisionRef.current.get(item.id) ?? 0) === lastAttemptRevision) break;
      }
    })().catch((saveError) => {
      const restored = new Set(savedIdsRef.current);
      if (persistedSavedIdsRef.current.has(item.id)) restored.add(item.id);
      else restored.delete(item.id);
      savedIdsRef.current = restored;
      setSavedIds(restored);
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el video.");
    }).finally(() => {
      if (saveQueueRef.current.get(item.id) === nextQueue) saveQueueRef.current.delete(item.id);
    });

    saveQueueRef.current.set(item.id, nextQueue);
    await nextQueue;
  };

  const toggleFollow = async (item: ChispaFeedItem) => {
    if (item.isOwnContent || followBusyId) return;
    const wasFollowing = followingIds.has(item.ownerId);
    const nextFollowing = !wasFollowing;
    setFollowBusyId(item.ownerId);
    setFollowingIds((current) => {
      const next = new Set(current);
      if (nextFollowing) next.add(item.ownerId);
      else next.delete(item.ownerId);
      return next;
    });
    if (followBurstTimerRef.current) window.clearTimeout(followBurstTimerRef.current);
    if (nextFollowing) {
      setFollowBurstId(item.ownerId);
      followBurstTimerRef.current = window.setTimeout(() => {
        setFollowBurstId(null);
        followBurstTimerRef.current = null;
      }, 1200);
    } else {
      setFollowBurstId(null);
    }

    try {
      const { data: session, error: authError } = await supabase.auth.getSession();
      const userId = session.session?.user.id;
      if (authError || !userId) throw new Error("Inicia sesión para seguir al profesor.");
      const result = nextFollowing
        ? await supabase.from("creator_creator_follows").insert({ creator_id: item.ownerId, follower_id: userId })
        : await supabase.from("creator_creator_follows").delete().eq("creator_id", item.ownerId).eq("follower_id", userId);
      if (result.error) throw result.error;
    } catch (followError) {
      if (followBurstTimerRef.current) window.clearTimeout(followBurstTimerRef.current);
      followBurstTimerRef.current = null;
      setFollowBurstId(null);
      setFollowingIds((current) => {
        const next = new Set(current);
        if (wasFollowing) next.add(item.ownerId);
        else next.delete(item.ownerId);
        return next;
      });
      setError(followError instanceof Error ? followError.message : "No se pudo seguir al profesor.");
    } finally {
      setFollowBusyId(null);
    }
  };

  const copyShareLink = async (url: string) => {
    try {
      if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        textarea.style.pointerEvents = "none";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, textarea.value.length);
        const copied = document.execCommand("copy");
        textarea.remove();
        if (!copied) throw new Error("clipboard unavailable");
      }
      setManualCopyUrl(null);
      setShareFeedback("¡Enlace copiado!");
      setShareCopied(true);
      setError("");
      window.setTimeout(() => setShareCopied(false), 2200);
      return true;
    } catch {
      // Last-resort fallback for browser permission policies and non-secure origins.
      try {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        textarea.readOnly = true;
        textarea.style.position = "fixed";
        textarea.style.top = "0";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const copied = document.execCommand("copy");
        textarea.remove();
        if (!copied) throw new Error("copy command rejected");
        setManualCopyUrl(null);
        setShareFeedback("¡Enlace copiado!");
        setShareCopied(true);
        setError("");
        window.setTimeout(() => setShareCopied(false), 1800);
        return true;
      } catch {
        setError("");
        setShareCopied(false);
        setManualCopyUrl(url);
        return false;
      }
    }
  };

  const copyManualShareLink = async () => {
    const url = manualCopyUrl;
    if (!url) return;

    const copied = await copyShareLink(url);
    if (!copied) {
      const input = manualCopyInputRef.current;
      input?.focus();
      input?.select();
      setError("El navegador todavía bloquea la copia. El enlace quedó seleccionado.");
    }
  };

  const launchMobileApp = (
    iosUrl: string,
    androidIntentUrl: string,
    webFallbackUrl: string,
  ) => {
    if (/Android/i.test(navigator.userAgent)) {
      window.location.href = androidIntentUrl;
      return;
    }

    let fallbackTimer = 0;
    const clearFallback = () => {
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", clearFallback);
    };
    const onVisibilityChange = () => {
      if (document.hidden) clearFallback();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", clearFallback, { once: true });
    fallbackTimer = window.setTimeout(() => {
      clearFallback();
      if (!document.hidden && document.visibilityState === "visible") {
        window.location.assign(webFallbackUrl);
      }
    }, 1200);

    try {
      window.location.href = iosUrl;
    } catch {
      clearFallback();
      window.location.assign(webFallbackUrl);
    }
  };

  const shareItem = async (
    item: ChispaFeedItem,
    destination: ChispaShareDestination,
  ) => {
    const url = window.location.origin + "/chispas?video=" + encodeURIComponent(item.id) + "&returnTo=" + encodeURIComponent(returnTo);
    const shareText = item.title ? item.title + " — Mira esta Chispa en PeakScore." : "Mira esta Chispa en PeakScore.";
    const sharePayload = shareText + " " + url;
    const isMobileShare = mobileShareItemId === item.id
      || window.matchMedia("(max-width: 639px), (pointer: coarse) and (max-width: 820px)").matches;
    setShareCopied(false);
    setError("");

    if (isMobileShare) {
      setMobileShareItemId(null);
      setShareOpenId(null);

      if (destination === "copy") {
        await copyShareLink(url);
        return;
      }

      const encodedUrl = encodeURIComponent(url);
      const encodedText = encodeURIComponent(shareText);
      const encodedPayload = encodeURIComponent(sharePayload);

      if (destination === "whatsapp") {
        const webUrl = "https://wa.me/?text=" + encodedPayload;
        const androidIntent = "intent://send?text=" + encodedPayload
          + "#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url="
          + encodeURIComponent(webUrl) + ";end";
        launchMobileApp("whatsapp://send?text=" + encodedPayload, androidIntent, webUrl);
        return;
      }

      if (destination === "telegram") {
        const webUrl = "https://t.me/share/url?url=" + encodedUrl + "&text=" + encodedText;
        const androidIntent = "intent://msg_url?url=" + encodedUrl + "&text=" + encodedText
          + "#Intent;scheme=tg;package=org.telegram.messenger;S.browser_fallback_url="
          + encodeURIComponent(webUrl) + ";end";
        launchMobileApp("tg://msg_url?url=" + encodedUrl + "&text=" + encodedText, androidIntent, webUrl);
        return;
      }

      if (destination === "facebook") {
        const webUrl = "https://www.facebook.com/sharer/sharer.php?u=" + encodedUrl;
        const iosUrl = "fb://facewebmodal/f?href=" + encodeURIComponent(webUrl);
        const androidIntent = "intent://www.facebook.com/sharer/sharer.php?u=" + encodedUrl
          + "#Intent;scheme=https;package=com.facebook.katana;S.browser_fallback_url="
          + encodeURIComponent(webUrl) + ";end";
        launchMobileApp(iosUrl, androidIntent, webUrl);
        return;
      }

      if (destination === "x") {
        const webUrl = "https://twitter.com/intent/tweet?text=" + encodedText + "&url=" + encodedUrl;
        const androidIntent = "intent://twitter.com/intent/tweet?text=" + encodedText + "&url=" + encodedUrl
          + "#Intent;scheme=https;package=com.twitter.android;S.browser_fallback_url="
          + encodeURIComponent(webUrl) + ";end";
        launchMobileApp("twitter://post?message=" + encodedPayload, androidIntent, webUrl);
        return;
      }

      // Instagram and TikTok do not provide a supported public web API to
      // prefill a share composer with an arbitrary external URL. Copy first,
      // then open their installed app so the link can be pasted there.
      const copiedPromise = copyShareLink(url);
      if (destination === "instagram") {
        const webUrl = "https://www.instagram.com/";
        const androidIntent = "intent://instagram.com#Intent;scheme=https;package=com.instagram.android;S.browser_fallback_url="
          + encodeURIComponent(webUrl) + ";end";
        launchMobileApp("instagram://app", androidIntent, webUrl);
        void copiedPromise.then((copied) => {
          if (copied) setShareFeedback("Enlace copiado. Pégalo en Instagram.");
        });
        return;
      }

      const webUrl = "https://www.tiktok.com/";
      const androidIntent = "intent://www.tiktok.com#Intent;scheme=https;package=com.zhiliaoapp.musically;S.browser_fallback_url="
        + encodeURIComponent(webUrl) + ";end";
      launchMobileApp("tiktok://", androidIntent, webUrl);
      void copiedPromise.then((copied) => {
        if (copied) setShareFeedback("Enlace copiado. Pégalo en TikTok.");
      });
      return;
    }

    if (destination === "copy") {
      await copyShareLink(url);
      setShareOpenId(null);
      return;
    }

    if (destination === "whatsapp") {
      window.open("https://wa.me/?text=" + encodeURIComponent(sharePayload), "_blank", "noopener,noreferrer");
      setShareOpenId(null);
      return;
    }

    if (destination === "telegram") {
      const telegramUrl = "https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(shareText);
      window.open(telegramUrl, "_blank", "noopener,noreferrer");
      setShareOpenId(null);
      return;
    }

    if (destination === "facebook") {
      window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url), "_blank", "noopener,noreferrer");
      setShareOpenId(null);
      return;
    }

    if (destination === "x") {
      window.open("https://twitter.com/intent/tweet?text=" + encodeURIComponent(shareText) + "&url=" + encodeURIComponent(url), "_blank", "noopener,noreferrer");
      setShareOpenId(null);
      return;
    }

    const isInstagram = destination === "instagram";
    const platformName = isInstagram ? "Instagram" : "TikTok";
    const target = isInstagram ? "https://www.instagram.com/" : "https://www.tiktok.com/";
    window.open(target, "_blank", "noopener,noreferrer");

    const copied = await copyShareLink(url);
    if (copied) {
      setShareFeedback("Enlace copiado. Pégalo en " + platformName + ".");
      window.setTimeout(() => setShareCopied(false), 2600);
    }
    setShareOpenId(null);
  };

  if (!orderedItems.length) {
    return (
      <main className="grid min-h-[calc(100svh-76px)] place-items-center bg-[#080808] px-5 text-white">
        <div className="max-w-sm text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full border border-white/10 bg-white/[.04]"><Play className="size-6"/></span>
          <h1 className="mt-4 text-2xl font-black">Todavía no hay Chispas</h1>
          <p className="mt-2 text-sm text-white/55">Los videos verticales aparecerán aquí cuando un profesor los publique y sean aprobados.</p>
          <Link href="/profesor" className="mt-5 inline-flex rounded-full bg-white px-5 py-2.5 text-xs font-bold text-black">Ir a Creator</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-[calc(100svh-76px)] overflow-hidden bg-[#080808] text-white">
      
      

      <div ref={viewportRef} tabIndex={0} className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {orderedItems.map((item, index) => {
          const active = index === activeIndex;
          const stats = engagement.get(item.id) ?? { likes: item.likes, reaction: item.reaction };
          const likeCount = Math.max(0, Number.isFinite(Number(stats.likes)) ? Math.trunc(Number(stats.likes)) : 0);
          const commentCount = Math.max(0, Number.isFinite(Number(item.commentCount)) ? Math.trunc(Number(item.commentCount)) : 0);
          const saved = savedIds.has(item.id);
          const following = followingIds.has(item.ownerId);
          const descriptionExpanded = expandedDescriptionIds.has(item.id);
          const descriptionIsLong = item.description.trim().length > 100;
          return (
            <section key={item.id} data-chispa-index={index} className="relative flex h-[calc(100svh-76px)] min-h-[500px] snap-start snap-always items-center justify-center overflow-hidden px-0 py-0 sm:px-5 sm:py-3">
              <div
                className="relative mx-auto grid h-full w-full max-w-none grid-cols-1 items-center gap-0 sm:max-h-[880px] sm:max-w-[920px] sm:grid-cols-[minmax(0,1fr)_54px] sm:gap-2 lg:grid-cols-[minmax(0,250px)_minmax(0,495px)_64px] lg:gap-5"
                style={{
                  transform: desktopSidePanelOpen ? "translate3d(clamp(-420px, -24vw, -280px), 0, 0)" : "translate3d(0, 0, 0)",
                  transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
                  willChange: desktopSidePanelOpen ? "transform" : "auto",
                }}
              >
                <aside
                  className="hidden h-[70%] min-h-0 w-full min-w-0 max-w-[250px] flex-col justify-center gap-5 pr-2 lg:col-start-1 lg:flex lg:justify-self-end lg:translate-x-[70px] lg:translate-y-[220px]"
                  style={{
                    opacity: desktopSidePanelOpen ? 0 : 1,
                    pointerEvents: desktopSidePanelOpen ? "none" : undefined,
                    transition: "opacity 220ms ease",
                  }}
                >
                  <div className="w-full min-w-0 max-w-full space-y-3 pt-5">
                    <Link href={"/canal/" + encodeURIComponent(item.ownerId)} className="flex w-full min-w-0 max-w-full items-center gap-3 rounded-xl outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-white/50">
                      <Image src={item.avatarUrl} alt="" width={48} height={48} unoptimized className="size-12 shrink-0 rounded-full border border-white/15 object-cover"/>
                      <span className="min-w-0 flex-1 overflow-hidden">
                        <span className="block truncate text-sm font-black text-white">{item.creatorName}</span>
                        <span className="mt-1 block truncate text-xs text-white/55">{item.creatorHandle ? "@" + item.creatorHandle : "Profesor PeakScore"}</span>
                      </span>
                    </Link>
                    <h2 className="line-clamp-3 max-w-full break-words text-base font-black leading-6 text-white [overflow-wrap:anywhere]">{item.title}</h2>
                    {item.description.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setCommentsOpen(false);
                          setDescriptionDetailsOpen(true);
                        }}
                        aria-label="Ver descripción completa y detalles de la Chispa"
                        title="Ver descripción y detalles"
                        className="block w-full max-w-full truncate text-left text-xs leading-5 text-white/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                      >
                        {item.description}
                      </button>
                    )}
                  </div>
                </aside>
                <div className="absolute inset-0 z-0 col-start-1 row-start-1 h-full max-h-none w-full max-w-none aspect-auto justify-self-stretch overflow-hidden rounded-none border-0 bg-black shadow-none sm:relative sm:inset-auto sm:h-auto sm:max-h-[880px] sm:w-[min(100%,495px,calc((100svh-100px)*0.5625))] sm:max-w-full sm:aspect-[9/16] sm:justify-self-center sm:rounded-2xl sm:border sm:border-white/10 sm:bg-[#121212] sm:shadow-[0_20px_80px_rgba(0,0,0,.65)] lg:col-start-2">
                  <video
                    ref={(element) => setVideoRef(item.id, element)}
                    src={item.videoUrl}
                    poster={item.thumbnailUrl ?? undefined}
                    preload={active ? "auto" : index === activeIndex + 1 ? "metadata" : "none"}
                    autoPlay={active && !paused}
                    playsInline
                    muted={muted}
                    onClick={() => active && setPaused((value) => !value)}
                    onLoadedData={() => {
                      setReadyVideoIds((current) => {
                        if (current.has(item.id)) return current;
                        const next = new Set(current);
                        next.add(item.id);
                        return next;
                      });
                    }}
                    onCanPlay={() => {
                      setReadyVideoIds((current) => {
                        if (current.has(item.id)) return current;
                        const next = new Set(current);
                        next.add(item.id);
                        return next;
                      });
                    }}
                    onWaiting={() => {
                      setReadyVideoIds((current) => {
                        if (!current.has(item.id)) return current;
                        const next = new Set(current);
                        next.delete(item.id);
                        return next;
                      });
                    }}
                    onPlay={() => {
                      if (active) void startViewSession(item);
                    }}
                    onEnded={(event) => {
                      void handleVideoEnded(item, index, event.currentTarget);
                    }}
                    onTimeUpdate={(event) => {
                      handleVideoTimeUpdate(item, index, event.currentTarget);
                    }}
                    className="size-full cursor-pointer bg-black object-cover sm:object-contain"
                  />
                  {active && !readyVideoIds.has(item.id) && (
                    <div
                      className="pointer-events-none absolute inset-0 z-[5] flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_42%,#242424_0%,#111111_54%,#070707_100%)]"
                      role="status"
                      aria-live="polite"
                      aria-label="Cargando video de Chispas"
                    >
                      <span className="absolute inset-0 animate-pulse bg-[linear-gradient(110deg,transparent_20%,rgba(255,255,255,.035)_48%,transparent_76%)]" />
                      <span className="relative grid size-14 place-items-center rounded-full border border-white/10 bg-white/[.035]">
                        <span className="absolute inset-1 rounded-full border-2 border-white/15 border-t-white/85 animate-spin" />
                        <Play className="ml-0.5 size-5 fill-white/80 text-white/80" />
                      </span>
                      <span className="relative mt-4 text-[11px] font-semibold tracking-wide text-white/70">Cargando Chispa</span>
                      <span className="relative mt-3 flex items-center gap-1.5" aria-hidden="true">
                        <span className="h-1 w-8 animate-pulse rounded-full bg-white/35" />
                        <span className="h-1 w-5 animate-pulse rounded-full bg-white/20 [animation-delay:120ms]" />
                        <span className="h-1 w-3 animate-pulse rounded-full bg-white/15 [animation-delay:240ms]" />
                      </span>
                    </div>
                  )}
                  {active && paused && (
                    <button type="button" onClick={() => setPaused(false)} aria-label="Reproducir video" className="absolute inset-0 grid place-items-center bg-black/10">
                      <span className="flex size-16 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur"><Play className="ml-1 size-7 fill-white"/></span>
                    </button>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/35 to-transparent"/>
                  <div
                    className="absolute inset-x-4 z-10 lg:hidden"
                    style={{ bottom: "calc(66px + env(safe-area-inset-bottom, 0px))" }}
                  >
                    <div className="flex items-center gap-2">
                      <Link href={"/canal/" + encodeURIComponent(item.ownerId)} className="flex min-w-0 flex-1 items-center gap-2 outline-none">
                        <Image src={item.avatarUrl} alt="" width={36} height={36} unoptimized className="size-9 shrink-0 rounded-full border border-white/30 object-cover"/>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-black text-white">{item.creatorName}</span>
                          <span className="block truncate text-[10px] text-white/60">{item.creatorHandle ? "@" + item.creatorHandle : "Profesor PeakScore"}</span>
                        </span>
                      </Link>
                    </div>
                    <h2 className="mt-3 line-clamp-2 text-sm font-black leading-5 text-white sm:text-base">{item.title}</h2>
                    {item.description.trim() && (
                      <div className="mt-1 max-w-full pr-12 text-[13px] leading-[1.4] text-white/95">
                        {descriptionExpanded ? (
                          <div className="max-h-[56dvh] overflow-y-auto overscroll-contain whitespace-pre-wrap pr-1 [scrollbar-width:none]">
                            {item.description}
                            {descriptionIsLong && (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setExpandedDescriptionIds((current) => {
                                    const next = new Set(current);
                                    next.delete(item.id);
                                    return next;
                                  });
                                }}
                                className="ml-2 inline font-bold text-white"
                                aria-expanded="true"
                              >
                                menos
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="relative">
                            <p className="line-clamp-2 whitespace-pre-wrap pr-14 text-[13px] leading-[1.4] text-white/95">
                              {item.description}
                            </p>
                            {descriptionIsLong && (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setExpandedDescriptionIds((current) => {
                                    const next = new Set(current);
                                    next.add(item.id);
                                    return next;
                                  });
                                }}
                                className="absolute bottom-0 right-0 z-10 bg-gradient-to-l from-black/85 via-black/65 to-transparent pl-4 font-bold text-white"
                                aria-expanded="false"
                              >
                                Ver más
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 z-20 h-[2px] bg-white/20">
                    <div
                      ref={getProgressBarRef(item.id)}
                      className="h-full origin-left bg-white/90"
                      style={{ transform: "scaleX(0)" }}
                    />
                  </div>
                  <div className="absolute right-3 top-3 z-10">
                    <ChispaSoundSwitch muted={muted} onChange={() => setMuted((value) => !value)} />
                  </div>
                  <Link
                    href={returnTo}
                    aria-label="Salir de Chispas y volver"
                    title="Volver"
                    className="absolute left-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-black/55 text-white/90 shadow-lg backdrop-blur transition active:scale-90 sm:hidden"
                  >
                    <ArrowLeft className="size-[21px]" strokeWidth={2.4} />
                  </Link>
                  <button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Reproducir" : "Pausar"} className="absolute left-3 top-3 z-10 hidden size-9 items-center justify-center rounded-full bg-black/45 text-white/85 backdrop-blur hover:bg-black/70 sm:inline-flex">
                    {paused ? <Play className="size-4 fill-white"/> : <Pause className="size-4"/>}
                  </button>
                </div>

                <aside
                  className="absolute bottom-[17%] right-2 z-30 flex h-auto max-h-[68%] shrink-0 translate-y-[60px] translate-x-[9px] flex-col items-center justify-end gap-4 sm:relative sm:bottom-auto sm:right-auto sm:col-start-2 sm:row-start-1 sm:h-[70%] sm:max-h-[610px] sm:translate-y-[90px] sm:gap-5 lg:col-start-3"
                  style={desktopCommentsLayout ? { position: "relative", left: -90 } : undefined}
                >
                  {!item.isOwnContent && (
                    <ChispaFollowAction
                      following={following}
                      busy={followBusyId === item.ownerId}
                      burst={followBurstId === item.ownerId}
                      onClick={() => void toggleFollow(item)}
                    />
                  )}
                  <ChispaHeartLike
                    checked={stats.reaction === "like"}
                    count={likeCount}
                    onChange={() => { void updateReaction(item); }}
                  />
                  <ChispaActionTooltip label="Comentarios">
                    <motion.button type="button" onClick={() => { setDescriptionDetailsOpen(false); setCommentPanelCount(commentCount); setCommentsExpanded(false); setCommentAnimationKey((key) => key + 1); setCommentsOpen(true); }} aria-label="Abrir comentarios" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.88 }} className="flex flex-col items-center gap-1 text-white">
                      <motion.span key={"comment-" + commentAnimationKey} initial={false} animate={{ scale: [1, 1.16, 1], rotate: [0, -7, 0] }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="grid size-11 place-items-center rounded-full bg-transparent text-white transition sm:bg-black/55 sm:backdrop-blur sm:hover:bg-black/80"><MessageCircle className="size-6"/></motion.span>
                      <span className="text-[10px] font-black tabular-nums"><AnimatedNumber value={commentCount} stagger={false} /></span>
                    </motion.button>
                  </ChispaActionTooltip>
                  <ChispaActionTooltip label={saved ? "Quitar de guardados" : "Guardar video"}>
                    <div className="grid size-11 place-items-center text-white">
                      <ChispaBookmarkCheckbox
                        checked={saved}
                        onChange={() => void toggleSave(item)}
                      />
                    </div>
                  </ChispaActionTooltip>
                  <ChispaShareWheel
                    open={shareOpenId === item.id}
                    copied={shareCopied}
                    onToggle={() => {
                      const mobileShare = window.matchMedia("(max-width: 639px), (pointer: coarse) and (max-width: 820px)").matches;
                      if (mobileShare) {
                        setShareOpenId(null);
                        setShareCopied(false);
                        setMobileShareItemId((current) => current === item.id ? null : item.id);
                        return;
                      }
                      setShareOpenId((current) => current === item.id ? null : item.id);
                    }}
                    onShare={(destination) => void shareItem(item, destination)}
                  />
                </aside>
              </div>
            </section>
          );
        })}
        {loadingMore && (
          <div className="flex h-16 items-center justify-center gap-2 text-xs font-semibold text-white/55" aria-live="polite">
            <span className="size-4 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />
            Cargando más Chispas...
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 sm:flex">
        <button type="button" aria-label="Video anterior" onClick={() => goTo(activeIndex - 1)} disabled={activeIndex === 0} className="pointer-events-auto grid size-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/85 disabled:opacity-25"><ArrowUp className="size-5"/></button>
        <button type="button" aria-label="Siguiente video" onClick={() => goTo(activeIndex + 1)} disabled={activeIndex >= orderedItems.length - 1} className="pointer-events-auto grid size-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/85 disabled:opacity-25"><ArrowDown className="size-5"/></button>
      </div>

      {(() => {
        const sharedItem = mobileShareItemId ? orderedItems.find((item) => item.id === mobileShareItemId) : null;
        return (
          <ChispaMobileShareSheet
            open={Boolean(sharedItem)}
            copied={shareCopied}
            onClose={() => setMobileShareItemId(null)}
            onShare={(destination) => {
              if (sharedItem) void shareItem(sharedItem, destination);
            }}
          />
        );
      })()}

      {shareCopied && <div role="status" aria-live="polite" className="absolute bottom-3 left-1/2 z-40 -translate-x-1/2 rounded-full border border-white/15 bg-[#171717]/95 px-4 py-2 text-xs font-semibold text-white shadow-xl">{shareFeedback}</div>}
      {error && <div role="alert" className="absolute bottom-3 left-1/2 z-40 -translate-x-1/2 rounded-full border border-red-300/20 bg-black/85 px-4 py-2 text-xs text-red-100">{error}</div>}

      {manualCopyUrl && (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-black/65 px-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="chispa-manual-copy-title" className="w-full max-w-md rounded-2xl border border-white/10 bg-[#1b1b1b] p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h2 id="chispa-manual-copy-title" className="text-base font-bold">Copia el enlace de la Chispa</h2>
              <button type="button" onClick={() => setManualCopyUrl(null)} aria-label="Cerrar" className="grid size-8 shrink-0 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"><X className="size-4" /></button>
            </div>
            <p className="mt-2 text-sm text-white/65">No se pudo copiar automáticamente. Pulsa Copiar para volver a intentarlo.</p>
            <input
              ref={manualCopyInputRef}
              autoFocus
              readOnly
              value={manualCopyUrl}
              onFocus={(event) => event.currentTarget.select()}
              onClick={(event) => event.currentTarget.select()}
              aria-label="Enlace de la Chispa"
              className="mt-4 h-11 w-full select-all rounded-lg border border-white/15 bg-black/35 px-3 text-sm text-white outline-none focus:border-white/40"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => void copyManualShareLink()}
                className="inline-flex min-w-24 items-center justify-center rounded-lg bg-white px-5 py-2.5 text-xs font-bold text-black transition hover:bg-white/85 active:scale-[.97]"
              >
                Copiar
              </button>
            </div>
          </section>
        </div>
      )}

      <AnimatePresence>
        {descriptionDetailsOpen && desktopCommentsLayout && activeItem && (
          <motion.div
            key="chispa-description-details-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[11990] hidden items-center justify-end overflow-hidden overscroll-contain bg-transparent px-[clamp(24px,4vw,72px)] py-6 backdrop-blur-0 lg:flex"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setDescriptionDetailsOpen(false);
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-label="Detalles de la Chispa"
              initial={desktopCommentsLayout ? { x: "100%", opacity: 1 } : { y: "100%", opacity: 0.96 }}
              animate={desktopCommentsLayout ? { x: 0, opacity: 1 } : { y: 0, opacity: 1 }}
              exit={desktopCommentsLayout ? { x: "100%", opacity: 1 } : { y: "100%", opacity: 0.96 }}
              transition={desktopCommentsLayout
                ? { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
                : { type: "spring", stiffness: 330, damping: 34 }}
              className="flex h-[min(880px,calc(100svh-100px))] w-[min(495px,calc((100svh-100px)*0.5625))] max-w-[calc(100vw-48px)] aspect-[9/16] translate-y-[38px] flex-col overflow-hidden rounded-[22px] border border-white/10 bg-[#202020] text-white shadow-[0_20px_80px_rgba(0,0,0,.5)]"
              style={{ marginRight: 200 }}
            >
              <div className="flex shrink-0 items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <h2 className="text-[19px] font-black tracking-tight">Detalles de la Chispa</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDescriptionDetailsOpen(false)}
                  aria-label="Cerrar detalles"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="size-5" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 [scrollbar-width:thin] [scrollbar-color:#555_transparent]">
                <Link
                  href={"/canal/" + encodeURIComponent(activeItem.ownerId)}
                  className="flex min-w-0 items-center gap-3 rounded-xl outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-white/50"
                >
                  <Image src={activeItem.avatarUrl} alt="" width={48} height={48} unoptimized className="size-12 shrink-0 rounded-full border border-white/15 object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-white">{activeItem.creatorName}</span>
                    <span className="mt-1 block truncate text-xs text-white/55">{activeItem.creatorHandle ? "@" + activeItem.creatorHandle : "Profesor PeakScore"}</span>
                  </span>
                </Link>

                <div className="mt-6 grid grid-cols-3 gap-3 rounded-xl bg-black/20 px-3 py-4 text-center">
                  <div className="min-w-0">
                    <p className="truncate text-xl font-black tabular-nums">{formatSocialCount(activeItem.likes)}</p>
                    <p className="mt-1 text-[11px] font-medium text-white/55">Me gusta</p>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xl font-black tabular-nums">{formatSocialCount(activeItem.views)}</p>
                    <p className="mt-1 text-[11px] font-medium text-white/55">Vistas</p>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xl font-black tabular-nums">{formatSocialCount(activeItem.commentCount)}</p>
                    <p className="mt-1 text-[11px] font-medium text-white/55">Comentarios</p>
                  </div>
                </div>

                {activeItem.subject?.trim() && (
                  <div className="mt-5">
                    <span className="rounded-full border border-white/10 bg-white/[.06] px-3 py-1.5 text-[11px] font-semibold text-white/75">
                      {activeItem.subject}
                    </span>
                  </div>
                )}

                <div className="mt-6 border-t border-white/10 pt-5">
                  <h3 className="text-lg font-black leading-6 break-words [overflow-wrap:anywhere]">{activeItem.title}</h3>
                  <h4 className="mt-5 text-sm font-bold text-white">Descripción</h4>
                  {activeItem.description.trim() ? (
                    <p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-6 text-white/75 [overflow-wrap:anywhere]">
                      {activeItem.description}
                    </p>
                  ) : (
                    <p className="mt-2 text-[13px] text-white/45">Este video no tiene descripción.</p>
                  )}
                </div>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {commentsOpen && activeItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-[12000] flex items-end justify-center overflow-hidden overscroll-contain bg-black/55 backdrop-blur-[1px] sm:items-center sm:px-5 sm:py-6 lg:pointer-events-none lg:items-center lg:justify-end lg:bg-transparent lg:backdrop-blur-0 lg:pr-[clamp(32px,8vw,120px)] lg:py-0"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setCommentsOpen(false);
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-label="Comentarios de la Chispa"
              initial={desktopCommentsLayout ? { x: "100%", y: 0, opacity: 1 } : { y: "100%", opacity: 0.96 }}
              animate={desktopCommentsLayout ? { x: 0, y: 0, opacity: 1 } : { y: 0, opacity: 1 }}
              exit={desktopCommentsLayout ? { x: "100%", y: 0, opacity: 1 } : { y: "100%", opacity: 0.96 }}
              transition={desktopCommentsLayout
                ? { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
                : { type: "spring", stiffness: 330, damping: 34 }}
              style={desktopCommentsLayout ? { translate: "0 38px" } : undefined}
              drag={desktopCommentsLayout ? false : "y"}
              dragControls={commentsDragControls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 560 }}
              dragElastic={{ top: 0, bottom: 0.12 }}
              dragMomentum={false}
              onDragEnd={(_, info) => {
                const distance = info.offset.y;
                if (distance > 65) {
                  if (commentsExpanded && distance < 180) setCommentsExpanded(false);
                  else setCommentsOpen(false);
                }
              }}
              className={"flex w-full max-w-[760px] flex-col overflow-hidden rounded-t-[22px] border border-white/10 bg-[#101010] text-white shadow-[0_-12px_60px_rgba(0,0,0,.45)] transition-[height] duration-300 ease-out sm:rounded-[22px] lg:pointer-events-auto lg:h-[min(880px,calc(100svh-100px))] lg:max-h-[880px] lg:w-[min(40vw,600px)] lg:max-w-[600px] lg:rounded-[22px] lg:border lg:border-white/10 lg:shadow-[0_20px_80px_rgba(0,0,0,.5)] " + (commentsExpanded ? "h-[min(88dvh,1280px)]" : "h-[min(68dvh,840px)] sm:h-[min(84dvh,840px)]")}
            >
              <div className="flex shrink-0 flex-col border-b border-white/10 px-5 pb-3 lg:border-b-0">
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Mantén pulsado y desliza para mover los comentarios"
                  onPointerDown={(event) => commentsDragControls.start(event)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setCommentsExpanded((current) => !current);
                    }
                    if (event.key === "Escape") setCommentsOpen(false);
                  }}
                  className="mx-auto mt-1.5 flex h-7 w-20 shrink-0 touch-none cursor-grab items-center justify-center rounded-full active:cursor-grabbing sm:hidden"
                >
                  <span className="pointer-events-none h-1 w-12 rounded-full bg-white/25" />
                </div>
                <div className="flex h-[64px] items-center justify-between gap-3">
                  <div className="flex min-w-0 items-baseline gap-3">
                    <h2 className="text-[20px] font-bold tracking-tight">Comentarios</h2>
                    <span className="text-sm font-medium tabular-nums text-white/65">
                      {formatSocialCount(commentPanelCount)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCommentsOpen(false)}
                    aria-label="Cerrar comentarios"
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
                  >
                    <X className="size-6" />
                  </button>
                </div>
              </div>
              <div className="ps-chispa-comments-viewport min-h-0 flex-1 overflow-hidden px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-0 sm:px-5 sm:pt-3 lg:pt-0">
                <CreatorContentComments
                  contentId={activeItem.id}
                  creatorId={activeItem.ownerId}
                  initialCount={commentPanelCount}
                  theme="dark"
                  compactChispaMobileComposer
                  onCountChange={setCommentPanelCount}
                />
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
