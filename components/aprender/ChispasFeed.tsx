"use client";

import Image from "next/image";
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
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

type Reaction = "like" | "dislike" | null;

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
      <span className="text-[10px] font-black tabular-nums" aria-live="polite">{Math.max(0, Number.isFinite(count) ? Math.trunc(count) : 0)}</span>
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
  onShare: (destination: "whatsapp" | "tiktok" | "instagram" | "copy") => void;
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
          className="grid size-11 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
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
  return (
    <label
      className="ps-chispa-save-container"
      aria-label={checked ? "Quitar video de guardados" : "Guardar video"}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-label={checked ? "Quitar video de guardados" : "Guardar video"}
      />
      <svg
        className="ps-chispa-save-regular"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 384 512"
        aria-hidden="true"
      >
        <path d="M0 48C0 21.5 21.5 0 48 0l0 48V441.4l130.1-92.9c8.3-6 19.6-6 27.9 0L336 441.4V48H48V0H336c26.5 0 48 21.5 48 48V488c0 9-5 17.2-13 21.3s-17.6 3.4-24.9-1.8L192 397.5 37.9 507.5c-7.3 5.2-16.9 5.9-24.9 1.8S0 497 0 488V48z" />
      </svg>
      <svg
        className="ps-chispa-save-solid"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 384 512"
        aria-hidden="true"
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
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentPanelCount, setCommentPanelCount] = useState(0);
  const [shareCopied, setShareCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState("¡Enlace copiado!");
  const [manualCopyUrl, setManualCopyUrl] = useState<string | null>(null);
  const manualCopyInputRef = useRef<HTMLInputElement>(null);
  const [shareOpenId, setShareOpenId] = useState<string | null>(null);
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
  const reactionRevisionRef = useRef<Map<string, number>>(new Map());
  const orderedItemsRef = useRef(orderedItems);
  useEffect(() => {
    orderedItemsRef.current = orderedItems;
  }, [orderedItems]);
  const updateReactionRef = useRef<(item: ChispaFeedItem) => void>(() => undefined);
  const reactionHandlersRef = useRef<Map<string, () => void>>(new Map());
  const [savedIds, setSavedIds] = useState<Set<string>>(
    () => new Set(orderedItems.filter((item) => item.saved).map((item) => item.id)),
  );
  const [followingIds, setFollowingIds] = useState<Set<string>>(
    () => new Set(orderedItems.filter((item) => item.following).map((item) => item.ownerId)),
  );
  const viewportRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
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
  const progressBarRefCallbacks = useRef<Map<string, (element: HTMLDivElement | null) => void>>(new Map());
  const progressUpdateAtRef = useRef<Map<string, number>>(new Map());
  const getProgressBarRef = useCallback((id: string) => {
    let callback = progressBarRefCallbacks.current.get(id);
    if (!callback) {
      callback = (element) => {
        if (element) progressBarRefs.current.set(id, element);
        else progressBarRefs.current.delete(id);
      };
      progressBarRefCallbacks.current.set(id, callback);
    }
    return callback;
  }, []);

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

        if ((reactionRevisionRef.current.get(activeContentId) ?? 0) === reactionRevisionAtRequest) {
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
        if (!nextEngagement.has(item.id)) nextEngagement.set(item.id, { likes: item.likes, reaction: item.reaction });
      });
      engagementRef.current = nextEngagement;
      setEngagement(nextEngagement);
      setViewCounts((current) => {
        const next = new Map(current);
        nextItems.forEach((item) => next.set(item.id, item.views));
        return next;
      });
      setSavedIds((current) => {
        const next = new Set(current);
        nextItems.forEach((item) => { if (item.saved) next.add(item.id); });
        return next;
      });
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
        setShareOpenId(null);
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
      if (commentsOpen) {
        if (event.key === "Escape") setCommentsOpen(false);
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
  }, [commentsOpen, goTo, shareOpenId]);

  const updateReaction = async (item: ChispaFeedItem) => {
    // Read and update a synchronous snapshot before React schedules its render.
    // This keeps rapid clicks deterministic even when several arrive in one frame.
    const previous = engagementRef.current.get(item.id) ?? { likes: item.likes, reaction: item.reaction };
    const target: Reaction = previous.reaction === "like" ? null : "like";
    const nextLikes = Math.max(0, previous.likes + (target === "like" ? 1 : 0) - (previous.reaction === "like" ? 1 : 0));
    const optimistic = new Map(engagementRef.current);
    optimistic.set(item.id, { likes: nextLikes, reaction: target });
    engagementRef.current = optimistic;
    setEngagement(optimistic);
    setError("");

    const revision = (reactionRevisionRef.current.get(item.id) ?? 0) + 1;
    reactionRevisionRef.current.set(item.id, revision);

    const queue = actionQueueRef.current.get(item.id) ?? Promise.resolve();
    const nextQueue = queue.catch(() => undefined).then(async () => {
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      const userId = session.session?.user.id;
      if (sessionError || !userId) throw new Error("Inicia sesión para dar Me gusta.");
      if (target === null) {
        const { error: deleteError } = await supabase.from("creator_content_reactions")
          .delete().eq("content_id", item.id).eq("user_id", userId);
        if (deleteError) throw deleteError;
      } else {
        const { error: writeError } = await supabase.from("creator_content_reactions").upsert({
          content_id: item.id,
          user_id: userId,
          reaction: target,
          updated_at: new Date().toISOString(),
        }, { onConflict: "content_id,user_id" });
        if (writeError) throw writeError;
      }
    }).catch((writeError) => {
      // Never let an older request roll back a newer click.
      if ((reactionRevisionRef.current.get(item.id) ?? 0) !== revision) return;
      const restored = new Map(engagementRef.current);
      restored.set(item.id, previous);
      engagementRef.current = restored;
      setEngagement(restored);
      setError(writeError instanceof Error ? writeError.message : "No se pudo guardar el Me gusta.");
    }).finally(() => {
      if (actionQueueRef.current.get(item.id) === nextQueue) actionQueueRef.current.delete(item.id);
    });
    actionQueueRef.current.set(item.id, nextQueue);
    await nextQueue;
  };

  updateReactionRef.current = (item) => { void updateReaction(item); };
  const getReactionHandler = useCallback((itemId: string) => {
    let handler = reactionHandlersRef.current.get(itemId);
    if (!handler) {
      handler = () => {
        const latestItem = orderedItemsRef.current.find((entry) => entry.id === itemId);
        if (latestItem) updateReactionRef.current(latestItem);
      };
      reactionHandlersRef.current.set(itemId, handler);
    }
    return handler;
  }, []);

  const toggleSave = async (item: ChispaFeedItem) => {
    const hadSaved = savedIds.has(item.id);
    setSavedIds((current) => {
      const next = new Set(current);
      if (hadSaved) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
    setError("");
    try {
      const { data: session, error: authError } = await supabase.auth.getSession();
      const userId = session.session?.user.id;
      if (authError || !userId) throw new Error("Inicia sesión para guardar videos.");
      const result = hadSaved
        ? await supabase.from("creator_short_video_saves").delete().eq("content_id", item.id).eq("user_id", userId)
        : await supabase.from("creator_short_video_saves").insert({ content_id: item.id, user_id: userId });
      if (result.error) throw result.error;
    } catch (saveError) {
      setSavedIds((current) => {
        const next = new Set(current);
        if (hadSaved) next.add(item.id);
        else next.delete(item.id);
        return next;
      });
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el video.");
    }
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

  const shareItem = async (
    item: ChispaFeedItem,
    destination: "whatsapp" | "tiktok" | "instagram" | "copy",
  ) => {
    const url = window.location.origin + "/chispas?video=" + encodeURIComponent(item.id) + "&returnTo=" + encodeURIComponent(returnTo);
    const shareText = item.title ? item.title + " — Mira esta Chispa en PeakScore." : "Mira esta Chispa en PeakScore.";
    const sharePayload = shareText + " " + url;
    setShareCopied(false);
    setError("");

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

    // Instagram and TikTok do not expose a supported web URL that accepts a
    // prefilled arbitrary Chispa link. Open the chosen service synchronously
    // from the click (before awaiting clipboard permission), then let the user
    // paste the copied link wherever that platform allows sharing.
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
      <main className="grid min-h-[calc(100dvh-76px)] place-items-center bg-[#080808] px-5 text-white">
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
    <main className="relative h-[calc(100dvh-76px)] overflow-hidden bg-[#080808] text-white">
      <style jsx global>{`
        /* From Uiverse.io by catraco - https://uiverse.io/catraco/plastic-moth-91
           MIT License, Copyright (c) catraco (Catraco) */
        .ps-chispa-heart {
          --ps-chispa-heart-color: rgb(255, 91, 137);
          position: relative;
          width: 50px;
          height: 50px;
          transition: .3s;
        }
        .ps-chispa-heart .ps-chispa-heart-checkbox {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          margin: 0;
          opacity: 0;
          z-index: 20;
          cursor: pointer;
        }
        .ps-chispa-heart .ps-chispa-heart-checkbox:focus-visible {
          outline: 2px solid white;
          outline-offset: 3px;
          border-radius: 50%;
        }
        .ps-chispa-heart-svg-container {
          width: 100%;
          height: 100%;
          display: flex;
          justify-content: center;
          align-items: center;
        }
        .ps-chispa-heart-outline,
        .ps-chispa-heart-filled {
          width: 24px;
          height: 24px;
          fill: var(--ps-chispa-heart-color);
          position: absolute;
          transition: none !important;
        }
        .ps-chispa-heart-filled {
          animation: ps-chispa-heart-filled 1s;
          display: none;
        }
        .ps-chispa-heart-celebrate {
          position: absolute;
          animation: ps-chispa-heart-celebrate .5s;
          animation-fill-mode: forwards;
          display: none;
          stroke: var(--ps-chispa-heart-color);
          fill: var(--ps-chispa-heart-color);
          stroke-width: 2px;
        }
        .ps-chispa-heart-checkbox:checked ~ .ps-chispa-heart-svg-container .ps-chispa-heart-filled,
        .ps-chispa-heart-checkbox:checked ~ .ps-chispa-heart-svg-container .ps-chispa-heart-celebrate {
          display: block;
        }
        @keyframes ps-chispa-heart-filled {
          0% { transform: scale(0); }
          25% { transform: scale(1.2); }
          50% { transform: scale(1); filter: brightness(1.5); }
        }
        @keyframes ps-chispa-heart-celebrate {
          0% { transform: scale(0); }
          50% { opacity: 1; filter: brightness(1.5); }
          100% { transform: scale(1.4); opacity: 0; display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-chispa-heart-filled,
          .ps-chispa-heart-celebrate { animation: none !important; }
        }
        /* From Uiverse.io by Mohammad-Rahme-576 - https://uiverse.io/Mohammad-Rahme-576/hard-starfish-64
           MIT License, Copyright (c) Mohammad-Rahme-576 */
        /* From Uiverse.io by AngelSg444734 - https://uiverse.io/AngelSg444734/cold-elephant-62
           MIT License, Copyright (c) Praashoo7 (Prashant), AngelSg444734 (The_Potatop) */
        .ps-chispa-share-wrap {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          overflow: visible;
        }
        .ps-chispa-share-wheel-main-container {
          position: absolute;
          z-index: 80;
          left: calc(100% + 14px);
          right: auto;
          bottom: -8px;
          padding: 6px;
          border-radius: 18px;
          background: rgba(10, 10, 10, .92);
          box-shadow: 0 16px 38px rgba(0, 0, 0, .48);
          backdrop-filter: blur(14px);
        }
        .ps-chispa-share-wheel-main {
          display: flex;
          flex-direction: column;
          gap: .55em;
        }
        .ps-chispa-share-wheel-up,
        .ps-chispa-share-wheel-down {
          display: flex;
          flex-direction: row;
          gap: .55em;
        }
        .ps-chispa-share-card {
          display: flex;
          width: 76px;
          height: 76px;
          flex: 0 0 76px;
          align-items: center;
          justify-content: center;
          border: 0;
          background: rgb(30, 30, 30);
          box-shadow: rgba(50, 50, 93, .25) 0 2px 5px -1px, rgba(0, 0, 0, .3) 0 1px 3px -1px;
          transition: background .2s ease, scale .2s ease, box-shadow .2s ease;
          cursor: pointer;
        }
        .ps-chispa-share-card svg {
          width: 34px;
          height: 34px;
          fill: azure;
          transition: transform .2s ease, fill .2s ease;
        }
        .ps-chispa-share-card-whatsapp {
          outline: 4px solid #25d366;
          border-radius: 76px 5px 5px 5px;
        }
        .ps-chispa-share-card-tiktok {
          outline: 4px solid #25f4ee;
          border-radius: 5px 76px 5px 5px;
        }
        .ps-chispa-share-card-instagram {
          outline: 4px solid #e1306c;
          border-radius: 5px 5px 5px 76px;
          color: #fff;
        }
        .ps-chispa-share-card-copy {
          outline: 4px solid rgb(217, 0, 255);
          border-radius: 5px 5px 76px 5px;
        }
        .ps-chispa-share-card-whatsapp:hover {
          background: #128c4a;
        }
        .ps-chispa-share-card-tiktok:hover {
          background: #111;
        }
        .ps-chispa-share-card-instagram:hover {
          background: linear-gradient(135deg, #833ab4, #fd1d1d, #fcb045);
        }
        .ps-chispa-share-card-copy:hover {
          background: rgb(169, 0, 199);
        }
        .ps-chispa-share-card:hover {
          box-shadow: 0 8px 18px rgba(0, 0, 0, .34);
        }
        .ps-chispa-share-card:hover svg {
          transform: scale(1.12);
          fill: #fff;
        }
        @media (max-width: 520px) {
          .ps-chispa-share-wheel-main-container {
            left: calc(100% + 8px);
            right: auto;
          }
          .ps-chispa-share-card {
            width: 64px;
            height: 64px;
            flex-basis: 64px;
          }
          .ps-chispa-share-card svg {
            width: 28px;
            height: 28px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-chispa-share-card,
          .ps-chispa-share-card svg {
            transition: none !important;
          }
        }
        /* From Uiverse.io by Omar-Molotov - https://uiverse.io/Omar-Molotov/thin-rat-38
           MIT License, Copyright (c) catraco (Catraco), Omar-Molotov */
        .ps-chispa-save-container {
          --ps-chispa-save-color: #ffff00;
          --ps-chispa-save-size: 26px;
          display: flex;
          width: 44px;
          height: 44px;
          justify-content: center;
          align-items: center;
          position: relative;
          cursor: pointer;
          font-size: var(--ps-chispa-save-size);
          user-select: none;
          fill: #ffffff;
          transition: transform .2s cubic-bezier(.22,1,.36,1);
        }
        .ps-chispa-save-container:hover {
          transform: scale(1.1);
        }
        .ps-chispa-save-container .ps-chispa-save-regular,
        .ps-chispa-save-container .ps-chispa-save-solid {
          position: absolute;
          width: 22px;
          height: 29px;
          animation: ps-chispa-save-fill .5s;
          transform-origin: top;
        }
        .ps-chispa-save-container .ps-chispa-save-solid {
          display: none;
          fill: #ffff00;
        }
        .ps-chispa-save-container input:checked ~ .ps-chispa-save-regular {
          display: none;
        }
        .ps-chispa-save-container input:checked ~ .ps-chispa-save-solid {
          display: block;
          animation: ps-chispa-save-fill .5s;
        }
        .ps-chispa-save-container input {
          position: absolute;
          inset: 0;
          opacity: 0;
          cursor: pointer;
          width: 100%;
          height: 100%;
          margin: 0;
          z-index: 2;
        }
        .ps-chispa-save-container input:focus-visible + .ps-chispa-save-regular {
          outline: 2px solid white;
          outline-offset: 5px;
          border-radius: 2px;
        }
        @keyframes ps-chispa-save-fill {
          0% {
            transform: scale(0);
            opacity: 0;
          }
          50% {
            transform: scaleY(1.2);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-chispa-save-container .ps-chispa-save-regular,
          .ps-chispa-save-container .ps-chispa-save-solid {
            animation: none !important;
          }
        }
        .ps-chispa-action-tooltip {
          position: absolute;
          left: calc(100% + 9px);
          top: 50%;
          z-index: 100;
          transform: translateY(-50%);
          pointer-events: none;
          display: inline-flex;
          align-items: center;
          white-space: nowrap;
          border: 1px solid rgba(255,255,255,.12);
          border-radius: 10px;
          background: rgba(20,20,20,.96);
          color: #fff;
          padding: 7px 11px;
          font-size: 11px;
          font-weight: 650;
          letter-spacing: .01em;
          box-shadow: 0 8px 24px rgba(0,0,0,.4);
          backdrop-filter: blur(12px);
        }
        .ps-chispa-action-tooltip::before {
          content: "";
          position: absolute;
          right: 100%;
          top: 50%;
          transform: translateY(-50%);
          border: 5px solid transparent;
          border-right-color: rgba(20,20,20,.96);
        }
        .ps-chispa-sound-control {
          width: 40px;
          height: 40px;
          position: relative;
        }
        .ps-chispa-sound-input {
          position: absolute;
          width: 1px;
          height: 1px;
          opacity: 0;
          pointer-events: none;
        }
        .ps-chispa-sound-toggle {
          width: 40px;
          height: 40px;
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: rgba(39,39,39,.78);
          border-radius: 50%;
          cursor: pointer;
          transition: background-color .3s ease, transform .2s ease;
          box-shadow: 2px 2px 10px rgba(0,0,0,.13);
          overflow: hidden;
          backdrop-filter: blur(8px);
        }
        .ps-chispa-sound-speaker,
        .ps-chispa-sound-muted {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 2;
          transition: opacity .3s ease, transform .3s ease;
        }
        .ps-chispa-sound-speaker svg,
        .ps-chispa-sound-muted svg {
          width: 20px;
          height: 20px;
        }
        .ps-chispa-sound-muted {
          position: absolute;
          opacity: 0;
          z-index: 3;
          transform: scale(.8) rotate(-12deg);
        }
        .ps-chispa-sound-input:checked + .ps-chispa-sound-toggle .ps-chispa-sound-speaker {
          opacity: 0;
          transform: scale(.8) rotate(12deg);
        }
        .ps-chispa-sound-input:checked + .ps-chispa-sound-toggle .ps-chispa-sound-muted {
          opacity: 1;
          transform: scale(1) rotate(0);
        }
        .ps-chispa-sound-toggle:hover {
          background-color: rgb(61,61,61);
        }
        .ps-chispa-sound-input:active + .ps-chispa-sound-toggle {
          transform: scale(.88);
        }
        .ps-chispa-sound-input:focus-visible + .ps-chispa-sound-toggle {
          outline: 2px solid white;
          outline-offset: 3px;
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-chispa-action-tooltip,
          .ps-chispa-sound-speaker,
          .ps-chispa-sound-muted,
          .ps-chispa-sound-toggle {
            transition: none !important;
          }
        }
      `}</style>
      <Link href={returnTo} aria-label="Volver" className="absolute right-4 top-4 z-30 inline-flex size-9 items-center justify-center rounded-full bg-black/55 text-white/80 backdrop-blur transition hover:bg-black/80 hover:text-white"><ArrowLeft className="size-4"/></Link>

      <div ref={viewportRef} tabIndex={0} className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {orderedItems.map((item, index) => {
          const active = index === activeIndex;
          const stats = engagement.get(item.id) ?? { likes: item.likes, reaction: item.reaction };
          const likeCount = Math.max(0, Number.isFinite(Number(stats.likes)) ? Math.trunc(Number(stats.likes)) : 0);
          const commentCount = Math.max(0, Number.isFinite(Number(item.commentCount)) ? Math.trunc(Number(item.commentCount)) : 0);
          const saved = savedIds.has(item.id);
          const following = followingIds.has(item.ownerId);
          return (
            <section key={item.id} data-chispa-index={index} className="relative flex h-[calc(100dvh-76px)] min-h-[500px] snap-start snap-always items-center justify-center px-3 py-3 sm:px-5">
              <div className="relative mx-auto grid h-full max-h-[880px] w-full max-w-[1360px] grid-cols-[minmax(0,1fr)_54px] items-center gap-2 lg:grid-cols-[minmax(190px,250px)_minmax(0,1fr)_84px] lg:gap-7">
                <aside className="hidden h-[70%] min-h-0 flex-col justify-center gap-5 pr-2 lg:col-start-1 lg:flex lg:translate-x-[279px] lg:translate-y-[232px]">
                  <div className="space-y-2 pt-5">
                    <Link href={"/canal/" + encodeURIComponent(item.ownerId)} className="flex min-w-0 items-center gap-3 rounded-xl outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-white/50">
                    <Image src={item.avatarUrl} alt="" width={48} height={48} unoptimized className="size-12 shrink-0 rounded-full border border-white/15 object-cover"/>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-black text-white">{item.creatorName}</span>
                      <span className="mt-1 block truncate text-xs text-white/55">{item.creatorHandle ? "@" + item.creatorHandle : "Profesor PeakScore"}</span>
                    </span>
                  </Link>
                    <h2 className="text-base font-black leading-6 text-white">{item.title}</h2>
                    {item.description.trim() && <p className="whitespace-pre-wrap text-xs leading-5 text-white/65">{item.description}</p>}
                    <p className="flex flex-wrap items-center gap-x-2 text-[10px] font-semibold text-white">
                      <span>{item.subject}</span>
                      <span className="inline-flex items-center gap-1.5 leading-none" title="Visualizaciones">
                        <span className="relative -top-[2px] inline-flex items-center">
                          <AnimatedNumber value={viewCounts.get(item.id) ?? item.views} stagger={false} />
                        </span>
                        <svg viewBox="0 0 24 24" className="relative -top-[1px] size-[13px] shrink-0" fill="none" aria-hidden="true">
                          <path d="M2.2 12s3.5-6.1 9.8-6.1 9.8 6.1 9.8 6.1-3.5 6.1-9.8 6.1S2.2 12 2.2 12Z" fill="#050505" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" />
                          <circle cx="12" cy="12" r="3.15" fill="#050505" stroke="#ffffff" strokeWidth="1.6" />
                        </svg>
                      </span>
                    </p>
                  </div>
                </aside>
                <div className="relative col-start-1 row-start-1 h-auto max-h-[880px] w-[min(100%,495px,calc((100dvh-100px)*0.5625))] max-w-full aspect-[9/16] justify-self-center overflow-hidden rounded-2xl border border-white/10 bg-[#121212] shadow-[0_20px_80px_rgba(0,0,0,.65)] lg:col-start-2 lg:-translate-x-10">
                  <video
                    ref={(element) => setVideoRef(item.id, element)}
                    src={item.videoUrl}
                    poster={item.thumbnailUrl ?? undefined}
                    preload={active ? "auto" : index === activeIndex + 1 ? "metadata" : "none"}
                    autoPlay={active && !paused}
                    playsInline
                    muted={muted}
                    onClick={() => active && setPaused((value) => !value)}
                    onPlay={() => {
                      if (active) void startViewSession(item);
                    }}
                    onEnded={(event) => {
                      const video = event.currentTarget;
                      if (!active) return;
                      const durationSeconds = video.duration;
                      const finalPositionSeconds = video.currentTime;

                      void (async () => {
                        try {
                          await completeViewSession(item, durationSeconds, finalPositionSeconds);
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

                        if (!video.isConnected || !active || paused || activeIndexRef.current !== index) return;
                        video.currentTime = 0;
                        try {
                          await video.play();
                        } catch (playError) {
                          console.warn("[Chispas] Could not restart the next playback cycle.", playError);
                        }
                      })();
                    }}
                    onTimeUpdate={(event) => {
                      const video = event.currentTarget;
                      if (!active || !Number.isFinite(video.duration) || video.duration <= 0) return;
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
                    }}
                    className="size-full cursor-pointer bg-black object-contain"
                  />
                  {active && paused && (
                    <button type="button" onClick={() => setPaused(false)} aria-label="Reproducir video" className="absolute inset-0 grid place-items-center bg-black/10">
                      <span className="flex size-16 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur"><Play className="ml-1 size-7 fill-white"/></span>
                    </button>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/35 to-transparent"/>
                  <div className="absolute inset-x-4 bottom-5 z-10 lg:hidden">
                    <div className="flex items-center gap-2">
                      <Link href={"/canal/" + encodeURIComponent(item.ownerId)} className="flex min-w-0 flex-1 items-center gap-2 outline-none">
                        <Image src={item.avatarUrl} alt="" width={36} height={36} unoptimized className="size-9 shrink-0 rounded-full border border-white/30 object-cover"/>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-black text-white">{item.creatorName}</span>
                          <span className="block truncate text-[10px] text-white/60">{item.creatorHandle ? "@" + item.creatorHandle : item.subject}</span>
                        </span>
                      </Link>
                      {!item.isOwnContent && (
                        <ChispaFollowAction
                          following={following}
                          busy={followBusyId === item.ownerId}
                          burst={followBurstId === item.ownerId}
                          onClick={() => void toggleFollow(item)}
                        />
                      )}
                    </div>
                    <h2 className="mt-3 line-clamp-2 text-sm font-black leading-5 text-white sm:text-base">{item.title}</h2>
                    <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-white/80">{item.description}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[10px] font-semibold text-white">
                      <span>{item.subject}</span>
                      <span className="inline-flex items-center gap-1.5 leading-none" title="Visualizaciones">
                        <span className="relative -top-[2px] inline-flex items-center">
                          <AnimatedNumber value={viewCounts.get(item.id) ?? item.views} stagger={false} />
                        </span>
                        <svg viewBox="0 0 24 24" className="relative -top-[1px] size-[13px] shrink-0" fill="none" aria-hidden="true">
                          <path d="M2.2 12s3.5-6.1 9.8-6.1 9.8 6.1 9.8 6.1-3.5 6.1-9.8 6.1S2.2 12 2.2 12Z" fill="#050505" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" />
                          <circle cx="12" cy="12" r="3.15" fill="#050505" stroke="#ffffff" strokeWidth="1.6" />
                        </svg>
                      </span>
                    </p>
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
                  <button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Reproducir" : "Pausar"} className="absolute left-3 top-3 z-10 inline-flex size-9 items-center justify-center rounded-full bg-black/45 text-white/85 backdrop-blur hover:bg-black/70">
                    {paused ? <Play className="size-4 fill-white"/> : <Pause className="size-4"/>}
                  </button>
                </div>

                <aside className="col-start-2 row-start-1 flex h-[70%] max-h-[610px] shrink-0 translate-y-[90px] flex-col items-center justify-end gap-5 lg:col-start-3 lg:-translate-x-[370px]">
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
                    onChange={getReactionHandler(item.id)}
                  />
                  <ChispaActionTooltip label="Comentarios">
                    <motion.button type="button" onClick={() => { setCommentPanelCount(commentCount); setCommentAnimationKey((key) => key + 1); setCommentsOpen(true); }} aria-label="Abrir comentarios" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.88 }} className="flex flex-col items-center gap-1 text-white">
                      <motion.span key={"comment-" + commentAnimationKey} initial={false} animate={{ scale: [1, 1.16, 1], rotate: [0, -7, 0] }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="grid size-11 place-items-center rounded-full bg-black/55 backdrop-blur transition hover:bg-black/80"><MessageCircle className="size-6"/></motion.span>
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
                    onToggle={() => setShareOpenId((current) => current === item.id ? null : item.id)}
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

      {shareCopied && <div role="status" aria-live="polite" className="absolute bottom-3 left-1/2 z-40 -translate-x-1/2 rounded-full border border-white/15 bg-[#171717]/95 px-4 py-2 text-xs font-semibold text-white shadow-xl">{shareFeedback}</div>}
      {error && <div role="alert" className="absolute bottom-3 left-1/2 z-40 -translate-x-1/2 rounded-full border border-red-300/20 bg-black/85 px-4 py-2 text-xs text-red-100">{error}</div>}

      {manualCopyUrl && (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-black/65 px-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="chispa-manual-copy-title" className="w-full max-w-md rounded-2xl border border-white/10 bg-[#1b1b1b] p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h2 id="chispa-manual-copy-title" className="text-base font-bold">Copia el enlace de la Chispa</h2>
              <button type="button" onClick={() => setManualCopyUrl(null)} aria-label="Cerrar" className="grid size-8 shrink-0 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"><X className="size-4" /></button>
            </div>
            <p className="mt-2 text-sm text-white/65">El navegador no permitió copiarlo automáticamente. Selecciona el enlace y cópialo manualmente.</p>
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
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-[11px] text-white/45">Ctrl+C o mantener pulsado para copiar</span>
              <button type="button" onClick={() => { manualCopyInputRef.current?.focus(); manualCopyInputRef.current?.select(); }} className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-black transition hover:bg-white/85">Seleccionar enlace</button>
            </div>
          </section>
        </div>
      )}

      {commentsOpen && activeItem && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[12000] bg-transparent"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCommentsOpen(false);
          }}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Comentarios de la Chispa"
            initial={{ opacity: 0, x: 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 36 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 bottom-0 flex max-h-[82dvh] min-h-[55dvh] flex-col overflow-hidden rounded-t-2xl border border-white/10 bg-[#101010] text-white shadow-2xl sm:inset-y-4 sm:left-auto sm:right-4 sm:w-[min(430px,calc(100vw-2rem))] sm:max-h-none sm:min-h-0 sm:rounded-2xl"
          >
            <header className="flex h-14 shrink-0 items-center justify-between border-0 px-4">
              <div className="flex min-w-0 items-center gap-2">
                <h2 className="text-sm font-extrabold text-white">Comentarios</h2>
                <span className="text-xs font-medium tabular-nums text-white/45"><AnimatedNumber value={Math.max(0, Number.isFinite(Number(commentPanelCount)) ? Math.trunc(Number(commentPanelCount)) : 0)} stagger={false} /></span>
              </div>
              <button type="button" onClick={() => setCommentsOpen(false)} aria-label="Cerrar comentarios" className="grid size-9 place-items-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"><X className="size-5"/></button>
            </header>
            <div className="ps-chispa-comments-viewport min-h-0 flex-1 overflow-hidden px-4 py-2 sm:px-5">
              <CreatorContentComments contentId={activeItem.id} creatorId={activeItem.ownerId} initialCount={activeItem.commentCount} theme="dark" onCountChange={setCommentPanelCount}/>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </main>
  );
}
