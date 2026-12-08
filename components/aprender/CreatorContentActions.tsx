"use client";

import { useState } from "react";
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
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState<"like" | "dislike" | "follow" | null>(null);
  const [error, setError] = useState("");

  async function refreshEngagement() {
    const { data, error: readError } = await supabase.rpc("get_creator_content_engagement", {
      p_content_id: contentId,
    });
    if (readError) throw readError;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return;
    setLikes(Number(row.like_count ?? 0));
    setDislikes(Number(row.dislike_count ?? 0));
    setFollowers(Number(row.follower_count ?? 0));
    setReaction((row.viewer_reaction ?? null) as Reaction);
    setFollowing(Boolean(row.is_following));
  }

  async function toggleReaction(next: "like" | "dislike") {
    if (busy || isOwnContent) return;
    setBusy(next);
    setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Inicia sesión para reaccionar.");
      const query = supabase.from("creator_content_reactions");
      if (reaction === next) {
        const { error: deleteError } = await query.delete()
          .eq("content_id", contentId)
          .eq("user_id", auth.user.id);
        if (deleteError) throw deleteError;
      } else if (reaction) {
        const { error: updateError } = await query.update({
          reaction: next,
          updated_at: new Date().toISOString(),
        }).eq("content_id", contentId).eq("user_id", auth.user.id);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await query.insert({
          content_id: contentId,
          user_id: auth.user.id,
          reaction: next,
        });
        if (insertError) throw insertError;
      }
      await refreshEngagement();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No se pudo guardar tu reacción.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleFollow() {
    if (busy || isOwnContent) return;
    setBusy("follow");
    setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Inicia sesión para seguir a este profesor.");
      if (following) {
        const { error: deleteError } = await supabase.from("creator_creator_follows")
          .delete()
          .eq("creator_id", creatorId)
          .eq("follower_id", auth.user.id);
        if (deleteError) throw deleteError;
      } else {
        const { error: insertError } = await supabase.from("creator_creator_follows")
          .insert({ creator_id: creatorId, follower_id: auth.user.id });
        if (insertError) throw insertError;
      }
      await refreshEngagement();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No se pudo actualizar el seguimiento.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3">
      {!isOwnContent && (
        <button
          type="button"
          onClick={() => void toggleFollow()}
          disabled={busy !== null}
          aria-pressed={following}
          className={"ml-[25px] inline-flex h-10 items-center gap-2 rounded-full px-5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 " + (following ? "border border-[#d4d4d4] bg-white text-[#303030] hover:bg-[#f3f3f3]" : "bg-[#171717] text-white hover:bg-[#303030]")}
        >
          {busy === "follow" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : following ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
          {following ? "Siguiendo" : "Seguir"}
          <span className={following ? "text-[#777]" : "text-white/65"}>{followers.toLocaleString("es-CO")}</span>
        </button>
      )}

      <div className="ml-auto inline-flex h-10 items-center overflow-hidden rounded-full border border-[#dedede] bg-[#f2f2f2]">
        <button
          type="button"
          onClick={() => void toggleReaction("like")}
          disabled={busy !== null || isOwnContent}
          aria-label="Me gusta"
          aria-pressed={reaction === "like"}
          className={"inline-flex h-full min-w-[78px] items-center justify-center gap-2 px-4 text-xs font-bold transition-colors hover:bg-[#e7e7e7] disabled:cursor-not-allowed disabled:opacity-55 " + (reaction === "like" ? "text-[#111]" : "text-[#454545]")}
        >
          {busy === "like" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ThumbsUp className={"h-4 w-4 " + (reaction === "like" ? "fill-current" : "")} />}
          {likes.toLocaleString("es-CO")}
        </button>
        <span className="h-6 w-px bg-[#d4d4d4]" />
        <button
          type="button"
          onClick={() => void toggleReaction("dislike")}
          disabled={busy !== null || isOwnContent}
          aria-label="No me gusta"
          aria-pressed={reaction === "dislike"}
          className={"inline-flex h-full min-w-[58px] items-center justify-center px-4 text-xs transition-colors hover:bg-[#e7e7e7] disabled:cursor-not-allowed disabled:opacity-55 " + (reaction === "dislike" ? "text-[#111]" : "text-[#454545]")}
        >
          {busy === "dislike" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ThumbsDown className={"h-4 w-4 " + (reaction === "dislike" ? "fill-current" : "")} />}
          <span className="sr-only">{dislikes.toLocaleString("es-CO")}</span>
        </button>
      </div>
      {error && <p role="alert" className="basis-full text-right text-[10px] text-[#a23b3b]">{error}</p>}
    </div>
  );
}
