"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useDragControls, useReducedMotion } from "framer-motion";
import { Bookmark, BookmarkCheck, MessageCircle, ThumbsDown, ThumbsUp, UserPlus, UserRoundCheck, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import CreatorContentComments from "./CreatorContentComments";
import { supabase } from "@/lib/supabase/browser";
import { formatSocialCount } from "@/lib/format-social-count";

type Reaction = "like" | "dislike" | null;

function TextAnimate({
  children,
  animation = "slideUp",
  by = "word",
}: {
  children: string;
  animation?: "slideUp";
  by?: "word" | "character";
}) {
  const reduceMotion = useReducedMotion();
  const parts = by === "character" ? Array.from(children) : children.trim().split(/\s+/);
  if (reduceMotion) return <span>{children}</span>;

  return (
    <motion.span
      aria-label={children}
      className="inline-flex items-baseline"
      initial="hidden"
      animate="visible"
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.055 } } }}
    >
      {parts.map((part, index) => (
        <span
          key={index}
          className="inline-block overflow-hidden align-bottom"
          style={{ marginRight: index === parts.length - 1 ? 0 : by === "word" ? "0.28em" : 0 }}
        >
          <motion.span
            className="inline-block"
            variants={{
              hidden: animation === "slideUp" ? { opacity: 0, y: "105%" } : { opacity: 0 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            {part}
          </motion.span>
        </span>
      ))}
    </motion.span>
  );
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

type Props = {
  contentId: string;
  creatorId: string;
  initialLikes: number;
  initialDislikes: number;
  initialReaction: Reaction;
  initialFollowing: boolean;
  isOwnContent: boolean;
  initialCommentCount?: number;
  initialSaved?: boolean;
  commentPreview?: { authorName: string; body: string; avatarUrl: string | null } | null;
  mobileIdentity?: { href: string; avatarUrl: string; alt: string };
  compact?: boolean;
  showComments?: boolean;
  showSave?: boolean;
  onViewCount?: (count: number) => void;
  onLikesCount?: (count: number) => void;
  onCommentCountChange?: (count: number) => void;
  mobileOnlyComments?: boolean;
};

export default function CreatorContentActions({
  contentId,
  creatorId,
  initialLikes,
  initialDislikes,
  initialReaction,
  initialFollowing,
  isOwnContent,
  initialCommentCount = 0,
  initialSaved = false,
  commentPreview = null,
  mobileIdentity,
  compact = false,
  showComments = true,
  showSave = true,
  onViewCount,
  onLikesCount,
  onCommentCountChange,
  mobileOnlyComments = false,
}: Props) {
  const [likes, setLikes] = useState(initialLikes);
  const [dislikes, setDislikes] = useState(initialDislikes);
  const [reaction, setReaction] = useState<Reaction>(initialReaction);
  const reactionRef = useRef<Reaction>(initialReaction);
  const reactionQueueRef = useRef<Promise<void>>(Promise.resolve());
  const reactionRevisionRef = useRef(0);
  const engagementRefreshRequestRef = useRef(0);
  const [reactionPending, setReactionPending] = useState(false);
  const [commentCount, setCommentCount] = useState(initialCommentCount);
  const [saved, setSaved] = useState(initialSaved);
  const [saveBusy, setSaveBusy] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsExpanded, setCommentsExpanded] = useState(false);
  const commentsDragControls = useDragControls();
  const [likeAnimationKey, setLikeAnimationKey] = useState(0);
  const [dislikeAnimationKey, setDislikeAnimationKey] = useState(0);
  const [following, setFollowing] = useState(initialFollowing);
  const [followBusy, setFollowBusy] = useState(false);
  const [followBurst, setFollowBurst] = useState(false);
  const [followTooltipOpen, setFollowTooltipOpen] = useState(false);
  const followBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!commentsOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Hide the fixed mobile social navigation while a normal-video comment sheet is open.
    // Chispas uses its own comments sheet and does not mount this component.
    document.body.classList.add("ps-mobile-bottom-nav-comments-open");
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCommentsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.classList.remove("ps-mobile-bottom-nav-comments-open");
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [commentsOpen]);

  useEffect(() => () => {
    if (followBurstTimerRef.current) clearTimeout(followBurstTimerRef.current);
  }, []);



  const refreshEngagement = useCallback(async () => {
    const requestId = ++engagementRefreshRequestRef.current;
    const { data, error: readError } = await supabase.rpc("get_creator_content_engagement", {
      p_content_id: contentId,
    });
    if (readError) throw readError;
    // Multiple broadcast events and local writes can overlap. Ignore older
    // reads so a stale response never rolls the visible reaction/count backward.
    if (requestId !== engagementRefreshRequestRef.current) return;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return;
    const currentReaction = (row.viewer_reaction ?? null) as Reaction;
    reactionRef.current = currentReaction;
    const nextLikes = Number(row.like_count ?? 0);
    setLikes(nextLikes);
    onLikesCount?.(nextLikes);
    setDislikes(Number(row.dislike_count ?? 0));
    setReaction(currentReaction);
    setFollowing(Boolean(row.is_following));
    const nextViewCount = Number(row.view_count ?? 0);
    if (Number.isFinite(nextViewCount)) onViewCount?.(nextViewCount);
  }, [contentId, onViewCount, onLikesCount]);

  useEffect(() => {
    if (compact) return;
    let disposed = false;
    let contentChannel: ReturnType<typeof supabase.channel> | null = null;
    let creatorChannel: ReturnType<typeof supabase.channel> | null = null;

    void supabase.realtime.setAuth().then(() => {
      if (disposed) return;

      contentChannel = supabase
        .channel("creator-content:" + contentId, { config: { private: true } })
        .on("broadcast", { event: "engagement_updated" }, () => {
          void refreshEngagement().catch(() => undefined);
        })
        .on("broadcast", { event: "view_count_updated" }, () => {
          void refreshEngagement().catch(() => undefined);
        })
        .subscribe();

      creatorChannel = supabase
        .channel("creator-channel:" + creatorId, { config: { private: true } })
        .on("broadcast", { event: "followers_updated" }, () => {
          void refreshEngagement().catch(() => undefined);
        })
        .subscribe();
    }).catch((realtimeError) => {
      console.warn("[CreatorContentActions] Could not authorize realtime channels.", realtimeError);
    });

    return () => {
      disposed = true;
      if (contentChannel) void supabase.removeChannel(contentChannel);
      if (creatorChannel) void supabase.removeChannel(creatorChannel);
    };
  }, [contentId, creatorId, refreshEngagement, compact]);

  async function toggleSave() {
    if (saveBusy) return;
    const nextSaved = !saved;
    setSaved(nextSaved);
    setSaveBusy(true);
    setError("");
    try {
      const { data: sessionData, error: authError } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (authError || !userId) throw new Error("Inicia sesión para guardar este vídeo.");
      if (nextSaved) {
        const { error: saveError } = await supabase.from("creator_content_saves").upsert(
          { content_id: contentId, user_id: userId },
          { onConflict: "content_id,user_id", ignoreDuplicates: true },
        );
        if (saveError) throw saveError;
      } else {
        const { error: deleteError } = await supabase.from("creator_content_saves")
          .delete()
          .eq("content_id", contentId)
          .eq("user_id", userId);
        if (deleteError) throw deleteError;
      }
    } catch (saveError) {
      setSaved(!nextSaved);
      setError(saveError instanceof Error ? saveError.message : "No se pudo actualizar Guardados.");
    } finally {
      setSaveBusy(false);
    }
  }

  function toggleReaction(next: "like" | "dislike") {
    const previous = reactionRef.current;
    const target: Reaction = previous === next ? null : next;
    const revision = ++reactionRevisionRef.current;
    // Invalidate any engagement fetch that began before this user's latest tap.
    engagementRefreshRequestRef.current += 1;

    // Update the interface immediately. Saving to Supabase happens in the background.
    reactionRef.current = target;
    setReaction(target);
    const optimisticLikes = Math.max(0, likes + (target === "like" ? 1 : 0) - (previous === "like" ? 1 : 0));
    setLikes(optimisticLikes);
    onLikesCount?.(optimisticLikes);
    setDislikes((current) => Math.max(0, current + (target === "dislike" ? 1 : 0) - (previous === "dislike" ? 1 : 0)));
    // Replay the reference click animation on the icon being selected or cleared.
    // If the student switches sides, animate both the new and previous reactions.
    if (next === "like" || previous === "like") {
      setLikeAnimationKey((key) => key + 1);
    }
    if (next === "dislike" || previous === "dislike") {
      setDislikeAnimationKey((key) => key + 1);
    }
    setError("");
    setReactionPending(true);

    // Serialize rapid taps so the final database state always matches the latest UI state.
    reactionQueueRef.current = reactionQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        // getSession reads the locally cached session. RLS remains the
        // authority for the write, so a separate Auth network round-trip is
        // unnecessary on every tap.
        const { data: sessionData, error: authError } = await supabase.auth.getSession();
        const userId = sessionData.session?.user.id;
        if (authError || !userId) throw new Error("Inicia sesión para reaccionar.");

        const query = supabase.from("creator_content_reactions");
        if (target === null) {
          const { error: deleteError } = await query.delete()
            .eq("content_id", contentId)
            .eq("user_id", userId);
          if (deleteError) throw deleteError;
        } else {
          const { error: upsertError } = await query.upsert({
            content_id: contentId,
            user_id: userId,
            reaction: target,
            updated_at: new Date().toISOString(),
          }, { onConflict: "content_id,user_id" });
          if (upsertError) throw upsertError;
        }

        if (revision === reactionRevisionRef.current) {
          // A Realtime read may have started while this write was in flight.
          // Invalidate it before refreshing from the committed database state.
          engagementRefreshRequestRef.current += 1;
          setReactionPending(false);
          void refreshEngagement().catch(() => undefined);
        }
      })
      .catch(async (actionError) => {
        if (revision !== reactionRevisionRef.current) return;
        try {
          // Reconcile with the database if the optimistic write failed.
          await refreshEngagement();
        } catch {
          reactionRef.current = previous;
          setReaction(previous);
          setLikes((current) => Math.max(0, current + (previous === "like" ? 1 : 0) - (target === "like" ? 1 : 0)));
          setDislikes((current) => Math.max(0, current + (previous === "dislike" ? 1 : 0) - (target === "dislike" ? 1 : 0)));
        }
        setReactionPending(false);
        setError(actionError instanceof Error ? actionError.message : "No se pudo guardar tu reacción.");
      });
  }

  function openComments() {
    setCommentsExpanded(false);
    setCommentsOpen(true);
  }

  async function toggleFollow() {
    if (followBusy || isOwnContent) return;
    setFollowBusy(true);
    setError("");
    const nextFollowing = !following;
    engagementRefreshRequestRef.current += 1;
    setFollowing(nextFollowing);
    if (followBurstTimerRef.current) clearTimeout(followBurstTimerRef.current);
    if (nextFollowing) {
      setFollowBurst(true);
      followBurstTimerRef.current = setTimeout(() => {
        setFollowBurst(false);
        followBurstTimerRef.current = null;
      }, 1200);
    } else {
      setFollowBurst(false);
    }

    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Inicia sesión para seguir a este profesor.");

      if (nextFollowing) {
        const { error: insertError } = await supabase.from("creator_creator_follows")
          .insert({ creator_id: creatorId, follower_id: auth.user.id });
        if (insertError) throw insertError;
      } else {
        const { error: deleteError } = await supabase.from("creator_creator_follows")
          .delete()
          .eq("creator_id", creatorId)
          .eq("follower_id", auth.user.id);
        if (deleteError) throw deleteError;
      }
      void refreshEngagement().catch(() => undefined);
    } catch (actionError) {
      setFollowBurst(false);
      if (followBurstTimerRef.current) clearTimeout(followBurstTimerRef.current);
      void refreshEngagement().catch(() => undefined);
      setError(actionError instanceof Error ? actionError.message : "No se pudo actualizar el seguimiento.");
    } finally {
      setFollowBusy(false);
    }
  }

  return (
    <>
      <style jsx>{`
        @keyframes ps-creator-count-arrive {
          0% { transform: translateY(2px); opacity: 1; }
          100% { transform: translateY(0); opacity: 1; }
        }
        .creator-count-arrive { animation: ps-creator-count-arrive 120ms ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .creator-count-arrive { animation: none !important; }
        }
      `}</style>

      <div className={mobileIdentity ? "flex w-full min-w-0 flex-nowrap items-center gap-1.5 sm:w-auto sm:flex-wrap sm:gap-3" : "flex min-w-0 flex-wrap items-center gap-3"}>
        {mobileIdentity && (
          <Link
            href={mobileIdentity.href}
            aria-label={"Ver perfil de " + mobileIdentity.alt}
            className="inline-flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full sm:hidden"
          >
            <Image
              src={mobileIdentity.avatarUrl}
              alt={"Foto de perfil de " + mobileIdentity.alt}
              width={44}
              height={44}
              unoptimized
              className="size-11 rounded-full border border-[#e4e4e4] bg-[#f2f2f2] object-cover"
            />
          </Link>
        )}

        {!compact && !isOwnContent && (
          <motion.div
            className={mobileIdentity
              ? "relative ml-[3px] inline-flex size-11 shrink-0 items-center justify-center sm:ml-[25px] sm:size-10"
              : "relative ml-[25px] inline-flex size-10 items-center justify-center"}
            onHoverStart={() => setFollowTooltipOpen(true)}
            onHoverEnd={() => setFollowTooltipOpen(false)}
            onFocusCapture={() => setFollowTooltipOpen(true)}
            onBlurCapture={() => setFollowTooltipOpen(false)}
          >
            <AnimatePresence>
              {followTooltipOpen && (
                <motion.span
                  key={following ? "unfollow-tooltip" : "follow-tooltip"}
                  initial={{ opacity: 0, y: -7, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.96 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-auto absolute left-1/2 top-[calc(100%+10px)] z-40 hidden -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-xl border border-[#a56be0]/35 bg-[#17121f]/95 px-3 py-2 text-[11px] font-bold text-white shadow-[0_10px_32px_rgba(0,0,0,.34),0_0_18px_rgba(146,59,208,.18)] backdrop-blur-xl sm:inline-flex"
                >
                  <span className="absolute left-1/2 top-[-4px] size-2 -translate-x-1/2 rotate-45 rounded-[2px] border-l border-t border-[#a56be0]/35 bg-[#17121f]" />
                  <TextAnimate key={following ? "unfollow-label" : "follow-label"} animation="slideUp" by="word">
                    {following ? "Dejar de seguir" : "Seguir profesor"}
                  </TextAnimate>
                </motion.span>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {followBurst && !prefersReducedMotion && FOLLOW_PARTICLES.map((particle) => (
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
              onClick={() => void toggleFollow()}
              disabled={followBusy}
              aria-pressed={following}
              aria-label={following ? "Dejar de seguir al profesor" : "Seguir al profesor"}
              animate={{
                backgroundColor: following
                  ? followBurst && !prefersReducedMotion
                    ? ["#16a34a", "#84cc16", "#d7d936", "#facc15", "#f59e0b", "#f97316", "#ef4444", "#dc3038"]
                    : "#dc3038"
                  : "#171717",
                scale: followBurst && !prefersReducedMotion ? [1, 1.15, 0.96, 1] : 1,
              }}
              transition={{
                backgroundColor: { duration: 1.2, ease: "linear" },
                scale: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
              }}
              className="relative z-10 inline-flex size-11 items-center justify-center overflow-visible rounded-full text-white shadow-[0_2px_9px_rgba(0,0,0,.18)] disabled:cursor-not-allowed disabled:opacity-100 sm:size-10"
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
                      animate={followBurst && !prefersReducedMotion ? { rotate: [0, -15, 15, -15, 15, 0] } : { rotate: 0 }}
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
        )}

        <div
          role="group"
          aria-label="Reacciones del vídeo"
          aria-busy={reactionPending}
          className={compact
            ? "ml-auto inline-flex h-9 items-center gap-3 text-white"
            : mobileIdentity
              ? "ml-auto inline-flex h-9 shrink-0 items-center overflow-hidden rounded-full border border-[#171717] bg-white shadow-[0_1px_2px_rgba(0,0,0,.06)] sm:h-10"
              : "ml-auto inline-flex h-10 items-center overflow-hidden rounded-full border border-[#171717] bg-white shadow-[0_1px_2px_rgba(0,0,0,.06)]"}
        >
          <button
            type="button"
            onClick={() => toggleReaction("like")}
            aria-label="Me gusta"
            aria-pressed={reaction === "like"}
            title="Me gusta"
            className={compact
              ? "inline-flex h-9 items-center gap-1.5 rounded-full text-[11px] font-semibold text-white/85 transition hover:text-white disabled:opacity-60"
              : "inline-flex h-full min-w-[78px] items-center justify-center gap-2 rounded-l-full px-4 text-xs font-bold transition-[background-color,color] duration-150 hover:bg-[#f0f0f0] " + (reaction === "like" ? "bg-[#eeeeee] text-[#111111]" : "bg-white text-[#333333]")}
          >
            <motion.span
              key={"like-icon-" + likeAnimationKey}
              className="creator-reaction-icon"
              initial={likeAnimationKey > 0 && !prefersReducedMotion ? { scale: 0.9, opacity: 1 } : false}
              animate={{
                scale: likeAnimationKey > 0 && !prefersReducedMotion ? [1.08, 0.96, 1] : 1,
                opacity: 1,
              }}
              transition={{
                scale: { duration: 0.18, times: [0, 0.62, 1], ease: [0.2, 0.8, 0.25, 1] },
                opacity: { duration: 0.16, ease: "easeOut" },
              }}
            >
              <ThumbsUp
                className={
                  "h-[18px] w-[18px] transition-[fill,stroke] duration-75 " +
                  (reaction === "like"
                    ? "fill-[#1877F2] stroke-[#1877F2]"
                    : compact ? "fill-none stroke-white" : "fill-white stroke-[#171717]")
                }
                strokeWidth={2.1}
              />
            </motion.span>
            <span key={"like-count-" + likes} className="creator-count-arrive tabular-nums">{formatSocialCount(likes)}</span>
          </button>
          {!compact && (
            <>
              <span className="h-6 w-px bg-[#171717]/20" />
              <button
                type="button"
                onClick={() => toggleReaction("dislike")}
                aria-label="No me gusta"
                aria-pressed={reaction === "dislike"}
                title="No me gusta"
                className={"inline-flex h-full min-w-[58px] items-center justify-center gap-2 rounded-r-full px-4 text-xs transition-[background-color,color] duration-150 hover:bg-[#f0f0f0] " + (reaction === "dislike" ? "bg-[#eeeeee] text-[#111111]" : "bg-white text-[#333333]")}
              >
                <motion.span
                  key={"dislike-icon-" + dislikeAnimationKey}
                  className="creator-reaction-icon"
                  initial={dislikeAnimationKey > 0 && !prefersReducedMotion ? { scale: 0.9, opacity: 1 } : false}
                  animate={{
                    scale: dislikeAnimationKey > 0 && !prefersReducedMotion ? [1.08, 0.96, 1] : 1,
                    opacity: 1,
                  }}
                  transition={{
                    scale: { duration: 0.18, times: [0, 0.62, 1], ease: [0.2, 0.8, 0.25, 1] },
                    opacity: { duration: 0.16, ease: "easeOut" },
                  }}
                >
                  <ThumbsDown
                    className={
                      "h-[18px] w-[18px] transition-[fill,stroke] duration-75 " +
                      (reaction === "dislike"
                        ? "fill-[#E53945] stroke-[#E53945]"
                        : "fill-white stroke-[#171717]")
                    }
                    strokeWidth={2.1}
                  />
                </motion.span>
                <span key={"dislike-count-" + dislikes} className="creator-count-arrive tabular-nums text-[11px] font-semibold">{formatSocialCount(dislikes)}</span>
                <span className="sr-only">{formatSocialCount(dislikes)}</span>
              </button>
            </>
          )}
        </div>

        <div className={compact
          ? "inline-flex items-center gap-3 text-white"
          : mobileIdentity
            ? "hidden items-center gap-2 sm:inline-flex"
            : "inline-flex items-center gap-2"}>
          {showComments && !mobileIdentity && (
            <button
              type="button"
              onClick={openComments}
              aria-label={"Abrir comentarios. " + commentCount + " comentarios"}
              aria-haspopup="dialog"
              className={compact
                ? "inline-flex h-9 items-center gap-1.5 rounded-full text-[11px] font-semibold text-white/85 transition hover:text-white"
                : "inline-flex h-10 items-center gap-2 rounded-full bg-[#f0f0f0] px-3 text-xs font-bold text-[#222] transition hover:bg-[#e6e6e6]"}
            >
              <MessageCircle className="size-[19px]" strokeWidth={2} />
              <span className="tabular-nums">{formatSocialCount(commentCount)}</span>
            </button>
          )}
          {showSave && (
            <button
              type="button"
              onClick={() => void toggleSave()}
              disabled={saveBusy}
              aria-label={saved ? "Quitar vídeo de Guardados" : "Guardar vídeo"}
              aria-pressed={saved}
              title={saved ? "Guardado" : "Guardar"}
              className={compact
                ? "inline-flex size-9 items-center justify-center rounded-full text-white/85 transition hover:text-white disabled:opacity-50"
                : "inline-flex h-10 items-center gap-2 rounded-full bg-[#f0f0f0] px-3 text-xs font-bold text-[#222] transition hover:bg-[#e6e6e6] disabled:opacity-50"}
            >
              {saved ? <BookmarkCheck className="size-[19px]" /> : <Bookmark className="size-[19px]" />}
              {!compact && <span>{saved ? "Guardado" : "Guardar"}</span>}
            </button>
          )}
        </div>

        {error && <p role="alert" className="basis-full text-right text-[10px] text-[#a23b3b]">{error}</p>}
      </div>

      {!compact && showComments && (
        <button
          type="button"
          onClick={openComments}
          className={"mt-4 flex w-full flex-col gap-3 rounded-[16px] bg-[#262626] px-4 py-3.5 text-left text-white transition-colors hover:bg-[#303030] " + (mobileOnlyComments ? "md:hidden" : "")}
          aria-label="Abrir comentarios del vídeo"
        >
          <span className="flex items-center gap-2 text-sm font-bold">
            Comentarios
            <span className="font-medium text-white/60">{formatSocialCount(commentCount)}</span>
          </span>
          {commentPreview ? (
            <span className="flex min-w-0 items-start gap-3">
              <img
                src={commentPreview.avatarUrl || "/avatars/default-user.png"}
                alt=""
                width={36}
                height={36}
                loading="lazy"
                decoding="async"
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = "/avatars/default-user.png";
                }}
                className="size-9 shrink-0 rounded-full bg-white/10 object-cover"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs text-white/65">{commentPreview.authorName}</span>
                <span className="mt-1 block line-clamp-2 text-sm leading-6 text-white">{commentPreview.body}</span>
              </span>
            </span>
          ) : (
            <span className="text-sm leading-6 text-white/70">Todavía no hay comentarios. Sé el primero en comentar.</span>
          )}
        </button>
      )}

      <AnimatePresence>
        {showComments && commentsOpen && (
          <motion.div
            className={"fixed inset-0 z-[12000] flex items-end justify-center bg-black/55 backdrop-blur-[1px] sm:items-center sm:px-5 sm:py-6 " + (mobileOnlyComments ? "md:hidden" : "")}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setCommentsOpen(false);
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-label="Comentarios del vídeo"
              initial={{ y: "100%", opacity: 0.96 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0.96 }}
              transition={{ type: "spring", stiffness: 330, damping: 34 }}
              drag="y"
              dragControls={commentsDragControls}
              dragListener={false}
              dragConstraints={{ top: -160, bottom: 760 }}
              dragElastic={0.08}
              dragMomentum={false}
              onDragEnd={(_, info) => {
                if (info.offset.y < -36) setCommentsExpanded(true);
                if (info.offset.y > 55) {
                  if (commentsExpanded) setCommentsExpanded(false);
                  else setCommentsOpen(false);
                }
              }}
              className={"flex w-full max-w-[760px] flex-col overflow-hidden rounded-t-[22px] border border-white/10 bg-[#101010] text-white shadow-[0_-12px_60px_rgba(0,0,0,.45)] transition-[height] duration-300 ease-out sm:rounded-[22px] " + (commentsExpanded ? "h-[min(88dvh,900px)] sm:h-[min(84dvh,780px)]" : "h-[min(72dvh,680px)] sm:h-[min(84dvh,780px)]")}
            >
              <div className="flex shrink-0 flex-col border-b border-white/10 px-5 pb-3">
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
                    <span className="text-sm font-medium tabular-nums text-white/65">{formatSocialCount(commentCount)}</span>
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
              <div className="min-h-0 flex-1 px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
                <CreatorContentComments
                  contentId={contentId}
                  creatorId={creatorId}
                  initialCount={commentCount}
                  theme="dark"
                  compactChispaMobileComposer
                  onCountChange={(count) => {
                    setCommentCount(count);
                    onCommentCountChange?.(count);
                  }}
                />
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
