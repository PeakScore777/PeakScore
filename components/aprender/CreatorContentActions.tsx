"use client";

import { useRef, useState } from "react";
import { LoaderCircle, ThumbsDown, ThumbsUp, UserCheck, UserPlus } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type Reaction = "like" | "dislike" | null;

type Props = {
  contentId: string;
  creatorId: string;
  initialLikes: number;
  initialDislikes: number;
  initialFollowers: number;
  initialReaction: Reaction;
  initialFollowing: boolean;
  isOwnContent: boolean;
};

export default function CreatorContentActions({
  contentId,
  creatorId,
  initialLikes,
  initialDislikes,
  initialFollowers,
  initialReaction,
  initialFollowing,
  isOwnContent,
}: Props) {
  const [likes, setLikes] = useState(initialLikes);
  const [dislikes, setDislikes] = useState(initialDislikes);
  const [followers, setFollowers] = useState(initialFollowers);
  const [reaction, setReaction] = useState<Reaction>(initialReaction);
  const reactionRef = useRef<Reaction>(initialReaction);
  const reactionQueueRef = useRef<Promise<void>>(Promise.resolve());
  const reactionRevisionRef = useRef(0);
  const [reactionPending, setReactionPending] = useState(false);
  const [likeAnimationKey, setLikeAnimationKey] = useState(0);
  const [dislikeAnimationKey, setDislikeAnimationKey] = useState(0);
  const [following, setFollowing] = useState(initialFollowing);
  const [followBusy, setFollowBusy] = useState(false);
  const [error, setError] = useState("");

  async function refreshEngagement() {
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
    setFollowers(Number(row.follower_count ?? 0));
    setReaction(currentReaction);
    setFollowing(Boolean(row.is_following));
  }

  function toggleReaction(next: "like" | "dislike") {
    const previous = reactionRef.current;
    const target: Reaction = previous === next ? null : next;
    const revision = ++reactionRevisionRef.current;

    // Update the interface immediately. Saving to Supabase happens in the background.
    reactionRef.current = target;
    setReaction(target);
    setLikes((current) => Math.max(0, current + (target === "like" ? 1 : 0) - (previous === "like" ? 1 : 0)));
    setDislikes((current) => Math.max(0, current + (target === "dislike" ? 1 : 0) - (previous === "dislike" ? 1 : 0)));
    if (target === "like") setLikeAnimationKey((key) => key + 1);
    if (target === "dislike") setDislikeAnimationKey((key) => key + 1);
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
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Inicia sesión para seguir a este profesor.");
      const nextFollowing = !following;
      setFollowing(nextFollowing);
      setFollowers((current) => Math.max(0, current + (nextFollowing ? 1 : -1)));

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
          0% { transform: scale(.55) rotate(-16deg); }
          42% { transform: scale(1.32) rotate(9deg); }
          68% { transform: scale(.92) rotate(-2deg); }
          100% { transform: scale(1) rotate(0); }
        }
        @keyframes ps-creator-like-ripple {
          0% { transform: scale(.35); opacity: .72; }
          75% { opacity: .2; }
          100% { transform: scale(1.8); opacity: 0; }
        }
        @keyframes ps-creator-count-arrive {
          0% { transform: translateY(5px); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
        .creator-reaction-icon { position: relative; display: inline-flex; align-items: center; justify-content: center; }
        .creator-like-impact { animation: ps-creator-like-impact 390ms cubic-bezier(.18,.89,.32,1.35) both; }
        .creator-like-impact::after {
          content: ""; position: absolute; inset: -6px; border: 1.5px solid #70a987;
          border-radius: 999px; pointer-events: none; animation: ps-creator-like-ripple 430ms ease-out both;
        }
        .creator-dislike-impact { animation: ps-creator-like-impact 330ms cubic-bezier(.18,.89,.32,1.25) both; }
        .creator-count-arrive { animation: ps-creator-count-arrive 180ms ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .creator-like-impact, .creator-like-impact::after, .creator-dislike-impact, .creator-count-arrive { animation: none !important; }
        }
      `}</style>

      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {!isOwnContent && (
          <button
            type="button"
            onClick={() => void toggleFollow()}
            disabled={followBusy}
            aria-pressed={following}
            className={"ml-[25px] inline-flex h-10 items-center gap-2 rounded-full px-5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 " + (following ? "border border-[#d4d4d4] bg-white text-[#303030] hover:bg-[#f3f3f3]" : "bg-[#171717] text-white hover:bg-[#303030]")}
          >
            {followBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : following ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
            {following ? "Siguiendo" : "Seguir"}
            <span className={following ? "text-[#777]" : "text-white/65"}>{followers.toLocaleString("es-CO")}</span>
          </button>
        )}

        <div role="group" aria-label="Reacciones del vídeo" aria-busy={reactionPending} className="ml-auto inline-flex h-10 items-center overflow-hidden rounded-full border border-[#dedede] bg-[#f2f2f2]">
          <button
            type="button"
            onClick={() => toggleReaction("like")}
            aria-label="Me gusta"
            aria-pressed={reaction === "like"}
            title="Me gusta"
            className={"inline-flex h-full min-w-[78px] items-center justify-center gap-2 px-4 text-xs font-bold transition-[background-color,color] duration-150 hover:bg-[#e7e7e7] " + (reaction === "like" ? "bg-[#e7f2ea] text-[#176b43]" : "text-[#454545]")}
          >
            <span key={likeAnimationKey} className={"creator-reaction-icon " + (reaction === "like" && likeAnimationKey > 0 ? "creator-like-impact" : "")}>
              <ThumbsUp className={"h-[17px] w-[17px] transition-transform duration-150 " + (reaction === "like" ? "fill-current" : "")} strokeWidth={2.1} />
            </span>
            <span key={"like-count-" + likes} className="creator-count-arrive tabular-nums">{likes.toLocaleString("es-CO")}</span>
          </button>
          <span className="h-6 w-px bg-[#d4d4d4]" />
          <button
            type="button"
            onClick={() => toggleReaction("dislike")}
            aria-label="No me gusta"
            aria-pressed={reaction === "dislike"}
            title="No me gusta"
            className={"inline-flex h-full min-w-[58px] items-center justify-center gap-2 px-4 text-xs transition-[background-color,color] duration-150 hover:bg-[#e7e7e7] " + (reaction === "dislike" ? "bg-[#e9e9e9] text-[#222]" : "text-[#454545]")}
          >
            <span key={dislikeAnimationKey} className={"creator-reaction-icon " + (reaction === "dislike" && dislikeAnimationKey > 0 ? "creator-dislike-impact" : "")}>
              <ThumbsDown className={"h-[17px] w-[17px] transition-transform duration-150 " + (reaction === "dislike" ? "fill-current" : "")} strokeWidth={2.1} />
            </span>
            <span className="sr-only">{dislikes.toLocaleString("es-CO")}</span>
          </button>
        </div>
        {error && <p role="alert" className="basis-full text-right text-[10px] text-[#a23b3b]">{error}</p>}
      </div>
    </>
  );
}
