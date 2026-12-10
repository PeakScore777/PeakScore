"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ThumbsDown, ThumbsUp, UserPlus, UserRoundCheck } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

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
  onViewCount?: (count: number) => void;
};

export default function CreatorContentActions({
  contentId,
  creatorId,
  initialLikes,
  initialDislikes,
  initialReaction,
  initialFollowing,
  isOwnContent,
  onViewCount,
}: Props) {
  const [likes, setLikes] = useState(initialLikes);
  const [dislikes, setDislikes] = useState(initialDislikes);
  const [reaction, setReaction] = useState<Reaction>(initialReaction);
  const reactionRef = useRef<Reaction>(initialReaction);
  const reactionQueueRef = useRef<Promise<void>>(Promise.resolve());
  const reactionRevisionRef = useRef(0);
  const [reactionPending, setReactionPending] = useState(false);
  const [likeAnimationKey, setLikeAnimationKey] = useState(0);
  const [dislikeAnimationKey, setDislikeAnimationKey] = useState(0);
  const [likeIconAnimation, setLikeIconAnimation] = useState<"on" | "off" | null>(null);
  const [dislikeIconAnimation, setDislikeIconAnimation] = useState<"on" | "off" | null>(null);
  const likeIconTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dislikeIconTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [following, setFollowing] = useState(initialFollowing);
  const [followBusy, setFollowBusy] = useState(false);
  const [followBurst, setFollowBurst] = useState(false);
  const [followTooltipOpen, setFollowTooltipOpen] = useState(false);
  const followBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (likeIconTimerRef.current) clearTimeout(likeIconTimerRef.current);
    if (dislikeIconTimerRef.current) clearTimeout(dislikeIconTimerRef.current);
    if (followBurstTimerRef.current) clearTimeout(followBurstTimerRef.current);
  }, []);



  const refreshEngagement = useCallback(async () => {
    const { data, error: readError } = await supabase.rpc("get_creator_content_engagement", {
      p_content_id: contentId,
    });
    if (readError) throw readError;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return;
    const currentReaction = (row.viewer_reaction ?? null) as Reaction;
    reactionRef.current = currentReaction;
    setLikes(Number(row.like_count ?? 0));
    setDislikes(Number(row.dislike_count ?? 0));
    setReaction(currentReaction);
    setFollowing(Boolean(row.is_following));
    const nextViewCount = Number(row.view_count ?? 0);
    if (Number.isFinite(nextViewCount)) onViewCount?.(nextViewCount);
  }, [contentId, onViewCount]);

  useEffect(() => {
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
  }, [contentId, creatorId, refreshEngagement]);

  function toggleReaction(next: "like" | "dislike") {
    const previous = reactionRef.current;
    const target: Reaction = previous === next ? null : next;
    const revision = ++reactionRevisionRef.current;

    // Update the interface immediately. Saving to Supabase happens in the background.
    reactionRef.current = target;
    setReaction(target);
    setLikes((current) => Math.max(0, current + (target === "like" ? 1 : 0) - (previous === "like" ? 1 : 0)));
    setDislikes((current) => Math.max(0, current + (target === "dislike" ? 1 : 0) - (previous === "dislike" ? 1 : 0)));
    if (likeIconTimerRef.current) clearTimeout(likeIconTimerRef.current);
    if (dislikeIconTimerRef.current) clearTimeout(dislikeIconTimerRef.current);

    // Selecting a reaction animates its PeakScore symbol; removing one animates
    // the thumb returning to its unselected (white-filled) state.
    const nextLikeAnimation = target === "like" ? "on" : previous === "like" ? "off" : null;
    const nextDislikeAnimation = target === "dislike" ? "on" : previous === "dislike" ? "off" : null;
    setLikeIconAnimation(nextLikeAnimation);
    setDislikeIconAnimation(nextDislikeAnimation);

    if (nextLikeAnimation) {
      setLikeAnimationKey((key) => key + 1);
      likeIconTimerRef.current = setTimeout(() => setLikeIconAnimation(null), 640);
    }
    if (nextDislikeAnimation) {
      setDislikeAnimationKey((key) => key + 1);
      dislikeIconTimerRef.current = setTimeout(() => setDislikeIconAnimation(null), 640);
    }
    setError("");
    setReactionPending(true);

    // Serialize rapid taps so the final database state always matches the latest UI state.
    reactionQueueRef.current = reactionQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError || !auth.user) throw new Error("Inicia sesión para reaccionar.");

        const query = supabase.from("creator_content_reactions");
        if (target === null) {
          const { error: deleteError } = await query.delete()
            .eq("content_id", contentId)
            .eq("user_id", auth.user.id);
          if (deleteError) throw deleteError;
        } else {
          const { error: upsertError } = await query.upsert({
            content_id: contentId,
            user_id: auth.user.id,
            reaction: target,
            updated_at: new Date().toISOString(),
          }, { onConflict: "content_id,user_id" });
          if (upsertError) throw upsertError;
        }

        if (revision === reactionRevisionRef.current) {
          // This refresh is intentionally after the instant visual response.
          await refreshEngagement();
          setReactionPending(false);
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

  async function toggleFollow() {
    if (followBusy || isOwnContent) return;
    setFollowBusy(true);
    setError("");
    const nextFollowing = !following;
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
        @keyframes ps-creator-like-impact {
          0% { transform: scale(.55,.55) rotate(-13deg); opacity: .45; }
          22% { transform: scale(1.32,.76) rotate(9deg); opacity: 1; }
          42% { transform: scale(.78,1.24) rotate(-7deg); }
          62% { transform: scale(1.16,.88) rotate(4deg); }
          80% { transform: scale(.95,1.06) rotate(-2deg); }
          100% { transform: scale(1,1) rotate(0); opacity: 1; }
        }
        @keyframes ps-creator-sad-impact {
          0% { transform: scale(.58,.58) rotate(12deg); opacity: .45; }
          24% { transform: scale(1.28,.8) rotate(-10deg); opacity: 1; }
          44% { transform: scale(.8,1.2) rotate(8deg); }
          66% { transform: scale(1.12,.9) rotate(-4deg); }
          82% { transform: scale(.96,1.05) rotate(2deg); }
          100% { transform: scale(1,1) rotate(0); opacity: 1; }
        }
        @keyframes ps-creator-count-arrive {
          0% { transform: translateY(5px); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
        .creator-reaction-icon { display: inline-flex; width: 20px; height: 20px; align-items: center; justify-content: center; flex: 0 0 20px; }
        .creator-like-impact { animation: ps-creator-like-impact 640ms cubic-bezier(.18,.89,.32,1.25) both; }
        .creator-sad-impact { animation: ps-creator-sad-impact 640ms cubic-bezier(.18,.89,.32,1.25) both; }
        .creator-count-arrive { animation: ps-creator-count-arrive 180ms ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .creator-like-impact, .creator-sad-impact, .creator-count-arrive, .creator-follow-plus-explode, .creator-follow-person-enter { animation: none !important; }
        }
      `}</style>

      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {!isOwnContent && (
          <motion.div
            className="relative ml-[25px] inline-flex size-10 items-center justify-center"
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
                  className="pointer-events-auto absolute left-1/2 top-[calc(100%+10px)] z-40 inline-flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-xl border border-[#a56be0]/35 bg-[#17121f]/95 px-3 py-2 text-[11px] font-bold text-white shadow-[0_10px_32px_rgba(0,0,0,.34),0_0_18px_rgba(146,59,208,.18)] backdrop-blur-xl"
                >
                  <span className="absolute left-1/2 top-[-4px] size-2 -translate-x-1/2 rotate-45 rounded-[2px] border-l border-t border-[#a56be0]/35 bg-[#17121f]" />
                  <span className="relative flex size-5 shrink-0 items-center justify-center rounded-md bg-[#923bd0]/25 text-[#d5adff]">
                    {following
                      ? <UserRoundCheck className="size-3.5" strokeWidth={2.2} />
                      : <UserPlus className="size-3.5" strokeWidth={2.2} />}
                  </span>
                  <TextAnimate key={following ? "unfollow-label" : "follow-label"} animation="slideUp" by="word" duration={0.24} staggerDelay={0.055}>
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

        <div role="group" aria-label="Reacciones del vídeo" aria-busy={reactionPending} className="ml-auto inline-flex h-10 items-center overflow-hidden rounded-full border border-[#171717] bg-white shadow-[0_1px_2px_rgba(0,0,0,.06)]">
          <button
            type="button"
            onClick={() => toggleReaction("like")}
            aria-label="Me gusta"
            aria-pressed={reaction === "like"}
            title="Me gusta"
            className={"inline-flex h-full min-w-[78px] items-center justify-center gap-2 rounded-l-full px-4 text-xs font-bold transition-[background-color,color] duration-150 hover:bg-[#f0f0f0] " + (reaction === "like" ? "bg-[#eeeeee] text-[#111111]" : "bg-white text-[#333333]")}
          >
            <span key={likeAnimationKey} className="creator-reaction-icon">
              {likeIconAnimation === "on" ? (
                <svg viewBox="0 0 24 24" aria-label="Sombrero de graduación" className="creator-like-impact h-5 w-5">
                  <path d="M2.2 8.2 12 3.5l9.8 4.7-9.8 4.9-9.8-4.9Z" fill="#111111" stroke="#111111" strokeWidth="1.7" strokeLinejoin="round" />
                  <path d="M5.6 10.2v5.1c3.7 2.7 7.1 2.7 12.8 0v-5.1" fill="#111111" stroke="#111111" strokeWidth="1.6" strokeLinejoin="round" />
                  <path d="M21.8 8.5v6.1" fill="none" stroke="#111111" strokeWidth="1.5" strokeLinecap="round" />
                  <circle cx="21.8" cy="16.4" r="1.1" fill="#111111" stroke="#111111" strokeWidth="1.2" />
                </svg>
              ) : (
                <ThumbsUp className={"h-[17px] w-[17px] stroke-[#111111] " + (reaction === "like" ? "fill-[#111111]" : "fill-white") + (likeIconAnimation === "off" ? " creator-like-impact" : "")} strokeWidth={2.1} />
              )}
            </span>
            <span key={"like-count-" + likes} className="creator-count-arrive tabular-nums">{likes.toLocaleString("es-CO")}</span>
          </button>
          <span className="h-6 w-px bg-[#171717]/20" />
          <button
            type="button"
            onClick={() => toggleReaction("dislike")}
            aria-label="No me gusta"
            aria-pressed={reaction === "dislike"}
            title="No me gusta"
            className={"inline-flex h-full min-w-[58px] items-center justify-center gap-2 rounded-r-full px-4 text-xs transition-[background-color,color] duration-150 hover:bg-[#f0f0f0] " + (reaction === "dislike" ? "bg-[#eeeeee] text-[#111111]" : "bg-white text-[#333333]")}
          >
            <span key={dislikeAnimationKey} className="creator-reaction-icon">
              {dislikeIconAnimation === "on" ? (
                <svg viewBox="0 0 24 24" aria-label="Cara triste" className="creator-sad-impact h-5 w-5">
                  <circle cx="12" cy="12" r="9.3" fill="#111111" stroke="#111111" strokeWidth="1.7" />
                  <circle cx="8.7" cy="9.5" r="1" fill="#FFFFFF" />
                  <circle cx="15.3" cy="9.5" r="1" fill="#FFFFFF" />
                  <path d="M7.8 17c1-2.6 2.5-3.8 4.2-3.8s3.2 1.2 4.2 3.8" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              ) : (
                <ThumbsDown className={"h-[17px] w-[17px] stroke-[#111111] " + (reaction === "dislike" ? "fill-[#111111]" : "fill-white") + (dislikeIconAnimation === "off" ? " creator-sad-impact" : "")} strokeWidth={2.1} />
              )}
            </span>
            <span key={"dislike-count-" + dislikes} className="creator-count-arrive tabular-nums text-[11px] font-semibold">{dislikes.toLocaleString("es-CO")}</span>
            <span className="sr-only">{dislikes.toLocaleString("es-CO")}</span>
          </button>
        </div>
        {error && <p role="alert" className="basis-full text-right text-[10px] text-[#a23b3b]">{error}</p>}
      </div>
    </>
  );
}
