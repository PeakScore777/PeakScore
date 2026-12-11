"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  LoaderCircle,
  MoreVertical,
  Heart,
  Pencil,
  Pin,
  PinOff,
  Reply,
  Smile,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import { ModularCubeLoader } from "@/components/loading-ui/modular-cube-loader";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

type AnimatedNumberProps = {
  value: number;
  className?: string;
};

function AnimatedNumber({ value, className = "" }: AnimatedNumberProps) {
  const reducedMotion = useReducedMotion();
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  const formatted = safeValue.toLocaleString("es-CO");
  const [frame, setFrame] = useState({ previous: formatted, current: formatted, revision: 0 });

  useEffect(() => {
    setFrame((current) => current.current === formatted
      ? current
      : { previous: current.current, current: formatted, revision: current.revision + 1 });
  }, [formatted]);

  if (reducedMotion) {
    return (
      <span
        className={"tabular-nums " + className}
        style={{ position: "relative", top: "0.16em", fontVariantNumeric: "tabular-nums" }}
      >
        {frame.current}
      </span>
    );
  }

  const previousDigits = Array.from(frame.previous)
    .filter((character) => /\d/.test(character))
    .reverse()
    .map(Number);
  const characters = Array.from(frame.current);
  const previousByPosition = new Map<number, number>();
  let digitOrdinal = 0;

  for (let index = characters.length - 1; index >= 0; index -= 1) {
    if (!/\d/.test(characters[index])) continue;
    const nextDigit = Number(characters[index]);
    previousByPosition.set(index, previousDigits[digitOrdinal] ?? (nextDigit + 9) % 10);
    digitOrdinal += 1;
  }

  const previousTotal = Number(frame.previous.replace(/\D/g, "")) || 0;
  const direction: 1 | -1 = safeValue >= previousTotal ? 1 : -1;
  let currentDigitOrdinal = 0;

  return (
    <span
      className={"tabular-nums " + className}
      aria-label={frame.current}
      aria-live="polite"
      aria-atomic="true"
      style={{
        fontVariantNumeric: "tabular-nums",
        lineHeight: "inherit",
        position: "relative",
        top: "0.16em",
      }}
    >
      {characters.map((character, index) => {
        if (!/\d/.test(character)) {
          return <span aria-hidden="true" key={"separator-" + index}>{character}</span>;
        }

        const ordinal = currentDigitOrdinal++;
        const from = previousByPosition.get(index) ?? (Number(character) + 9) % 10;
        const to = Number(character);
        if (from === to) {
          return <span aria-hidden="true" key={"static-" + index}>{character}</span>;
        }

        const distance = direction === 1 ? (to - from + 10) % 10 : (from - to + 10) % 10;
        const steps = distance === 0 ? 0 : 10 + distance;
        const reel = Array.from(
          { length: steps + 1 },
          (_, step) => (from + step * direction + 20) % 10,
        );

        return (
          <span
            aria-hidden="true"
            key={"reel-" + frame.revision + "-" + index}
            className="relative inline-block align-baseline overflow-hidden"
            style={{
              width: "0.62em",
              height: "1em",
              lineHeight: "1em",
              verticalAlign: "baseline",
              fontSize: "1em",
            }}
          >
            <motion.span
              initial={{ y: 0 }}
              animate={{ y: direction === 1 ? "-" + steps + "em" : steps + "em" }}
              transition={{
                duration: 0.62 + Math.min(distance, 5) * 0.035,
                delay: Math.min(0.14, ordinal * 0.026),
                ease: [0.12, 0.82, 0.16, 1],
              }}
              className="absolute left-0 top-0 flex flex-col"
              style={{ willChange: "transform", lineHeight: "1em" }}
            >
              {reel.map((digit, reelIndex) => (
                <span
                  key={reelIndex}
                  className="block shrink-0 text-center"
                  style={{
                    width: "0.62em",
                    height: "1em",
                    lineHeight: "1em",
                    fontSize: "1em",
                  }}
                >
                  {digit}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

type CommentRow = {
  id: string;
  content_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  is_hidden: boolean;
  is_pinned: boolean;
  creator_hearted: boolean;
  created_at: string;
  updated_at: string;
};

type CommunityProfileRow = {
  user_id: string;
  display_name: string | null;
  account_name: string | null;
  avatar_path: string | null;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
};

type CommentReactionStats = {
  likes: number;
  dislikes: number;
  reaction: "like" | "dislike" | null;
};

type CommentReactionRpcRow = {
  like_count: number | string;
  dislike_count: number | string;
  viewer_reaction: "like" | "dislike" | null;
};

function relativeTime(value: string) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "hace " + seconds + (seconds === 1 ? " segundo" : " segundos");
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    return "hace " + minutes + (minutes === 1 ? " minuto" : " minutos");
  }
  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);
    return "hace " + hours + (hours === 1 ? " hora" : " horas");
  }
  const days = Math.floor(seconds / 86400);
  if (days < 30) return "hace " + days + (days === 1 ? " día" : " días");
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short" }).format(new Date(timestamp));
}

function normalizeReactionRow(row: CommentReactionRpcRow): CommentReactionStats {
  return {
    likes: Number(row.like_count ?? 0),
    dislikes: Number(row.dislike_count ?? 0),
    reaction: row.viewer_reaction ?? null,
  };
}

/* From Uiverse.io by 00Kubi - https://uiverse.io/00Kubi/red-crab-76
 * MIT License, Copyright (c) marcelodolza (Marcelo Dolza), 00Kubi (Kubi)
 */
/* From Uiverse.io by 00Kubi - https://uiverse.io/00Kubi/red-crab-76
 * MIT License, Copyright (c) marcelodolza (Marcelo Dolza), 00Kubi (Kubi)
 */
function ChispaSendCommentButton({
  disabled,
  sending,
  sent,
}: {
  disabled: boolean;
  sending: boolean;
  sent: boolean;
}) {
  const [showSentCheck, setShowSentCheck] = useState(false);

  useEffect(() => {
    if (!sent) {
      setShowSentCheck(false);
      return;
    }
    setShowSentCheck(false);
    const timer = window.setTimeout(() => setShowSentCheck(true), 640);
    return () => window.clearTimeout(timer);
  }, [sent]);

  return (
    <motion.button
      type="submit"
      disabled={disabled || sending || sent}
      aria-label={sent ? "Comentario enviado" : sending ? "Enviando comentario" : "Enviar comentario"}
      whileHover={!disabled && !sending && !sent ? { y: -1, scale: 1.025 } : undefined}
      whileTap={!disabled && !sending && !sent ? { scale: 0.97 } : undefined}
      style={{ color: "#111111", WebkitTextFillColor: "#111111" }}
      className="relative isolate inline-flex h-9 w-[84px] min-w-[84px] max-w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-[#d5d5d5] bg-gradient-to-b from-white to-[#ededed] px-2 text-[10px] font-bold leading-none text-[#111111] shadow-[0_3px_8px_rgba(0,0,0,0.25)] transition-shadow hover:shadow-[0_5px_12px_rgba(0,0,0,0.32)] disabled:cursor-not-allowed disabled:opacity-100"
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-[3px] rounded-[9px] bg-gradient-to-b from-white to-[#f7f7f7]" />
      <AnimatePresence mode="wait" initial={false}>
        {sent && !showSentCheck ? (
          <motion.span
            key="plane-flight"
            initial={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }}
            animate={{ opacity: 0, x: 58, y: -18, rotate: 36, scale: 0.35 }}
            transition={{ duration: 0.62, ease: "easeIn" }}
            className="relative z-10 inline-flex items-center justify-center"
            style={{ color: "#111111" }}
          >
            <svg viewBox="0 0 24 24" className="size-[16px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m21 3-7.2 18-3.9-7.9L2 9.2 21 3Z" />
              <path d="M21 3 9.9 13.1" />
            </svg>
          </motion.span>
        ) : sent && showSentCheck ? (
          <motion.span
            key="sent"
            initial={{ opacity: 0, y: 5, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 inline-flex items-center justify-center gap-1 whitespace-nowrap"
            style={{ color: "#111111", WebkitTextFillColor: "#111111" }}
          >
            <motion.svg
              initial={{ opacity: 0, scale: 0.35, rotate: -25 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ delay: 0.08, duration: 0.28, type: "spring", stiffness: 360, damping: 18 }}
              viewBox="0 0 24 24"
              className="size-[13px] shrink-0"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
              <path d="m7.5 12.3 3 3 6-6.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </motion.svg>
            <span style={{ color: "#111111", WebkitTextFillColor: "#111111" }}>¡Enviado!</span>
          </motion.span>
        ) : (
          <motion.span
            key="send"
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 4 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            style={{ color: "#111111", WebkitTextFillColor: "#111111" }}
          >
            <svg viewBox="0 0 24 24" className="size-[14px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m21 3-7.2 18-3.9-7.9L2 9.2 21 3Z" />
              <path d="M21 3 9.9 13.1" />
            </svg>
            <span style={{ color: "#111111", WebkitTextFillColor: "#111111" }}>{sending ? "Enviando" : "Enviar"}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export default function CreatorContentComments({
  contentId,
  creatorId,
  initialCount,
  theme = "light",
  onCountChange,
}: {
  contentId: string;
  creatorId: string;
  initialCount: number;
  theme?: "light" | "dark";
  onCountChange?: (count: number) => void;
}) {
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [commentCount, setCommentCount] = useState(initialCount);
  useEffect(() => {
    onCountChange?.(commentCount);
  }, [commentCount, onCountChange]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [handles, setHandles] = useState<Map<string, string>>(new Map());
  const [avatarUrls, setAvatarUrls] = useState<Map<string, string>>(new Map());
  const [userId, setUserId] = useState("");
  const [body, setBody] = useState("");
  const [composerActive, setComposerActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [expandedReplyIds, setExpandedReplyIds] = useState<Set<string>>(new Set());
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [replySending, setReplySending] = useState(false);
  const [replySentId, setReplySentId] = useState<string | null>(null);
  const [replyEmojiPickerOpen, setReplyEmojiPickerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editEmojiOpen, setEditEmojiOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [commentToDelete, setCommentToDelete] = useState<CommentRow | null>(null);
  const [deletingComment, setDeletingComment] = useState(false);
  const [reactionStats, setReactionStats] = useState<Map<string, CommentReactionStats>>(new Map());
  const [animatedReactions, setAnimatedReactions] = useState<Map<string, { like: number; dislike: number }>>(new Map());
  const prefersReducedMotion = useReducedMotion();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sentResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replySentResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const reactionStatsRef = useRef<Map<string, CommentReactionStats>>(new Map());
  const reactionQueuesRef = useRef<Map<string, Promise<void>>>(new Map());
  const reactionRevisionsRef = useRef<Map<string, number>>(new Map());
  const reactionRefreshRequestRef = useRef(0);
  const commentIdsRef = useRef<string[]>([]);
  const reactionAnimationTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const menuRef = useRef<HTMLDivElement>(null);

  const updateReactionStats = useCallback((
    commentId: string,
    update: (current: CommentReactionStats) => CommentReactionStats,
  ) => {
    const next = new Map(reactionStatsRef.current);
    const current = next.get(commentId) ?? { likes: 0, dislikes: 0, reaction: null };
    next.set(commentId, update(current));
    reactionStatsRef.current = next;
    setReactionStats(next);
  }, []);

  const loadComments = useCallback(async (showLoading = true) => {
    // A full comment reload supersedes any reaction-only refresh in flight.
    reactionRefreshRequestRef.current += 1;
    if (showLoading) setLoading(true);
    setError("");

    const [{ data: authData }, { data, error: queryError }, { count: nextCount, error: countError }] = await Promise.all([
      supabase.auth.getUser(),
      supabase
        .from("creator_content_comments")
        .select("id,content_id,user_id,parent_id,body,is_hidden,is_pinned,creator_hearted,created_at,updated_at")
        .eq("content_id", contentId)
        .eq("is_hidden", false)
        .order("created_at", { ascending: true })
        .limit(500),
      supabase
        .from("creator_content_comments")
        .select("id", { count: "exact", head: true })
        .eq("content_id", contentId)
        .eq("is_hidden", false),
    ]);

    const viewerId = authData.user?.id ?? "";
    setUserId(viewerId);

    if (queryError) {
      setError("No se pudieron cargar los comentarios. Inténtalo de nuevo.");
      if (showLoading) setLoading(false);
      return;
    }

    const rows = (data ?? []) as CommentRow[];
    commentIdsRef.current = rows.map((comment) => comment.id);
    setComments(rows);
    if (!countError && nextCount !== null) setCommentCount(nextCount);

    const ids = rows.map((comment) => comment.id);
    const accountIds = Array.from(new Set([...rows.map((comment) => comment.user_id), viewerId].filter(Boolean)));

    if (accountIds.length === 0) {
      commentIdsRef.current = [];
      setNames(new Map());
      setHandles(new Map());
      setAvatarUrls(new Map());
      setReactionStats(new Map());
      reactionStatsRef.current = new Map();
      if (showLoading) setLoading(false);
      return;
    }

    const [
      { data: communityProfiles },
      { data: profileRows },
      { data: reactionRows },
    ] = await Promise.all([
      supabase
        .from("community_member_profiles")
        .select("user_id,display_name,account_name,avatar_path")
        .in("user_id", accountIds),
      supabase
        .from("profiles")
        .select("id,full_name")
        .in("id", accountIds),
      ids.length
        ? supabase.rpc("get_creator_content_comment_reaction_stats", { p_comment_ids: ids })
        : Promise.resolve({ data: [] }),
    ]);

    const communityById = new Map(
      ((communityProfiles ?? []) as CommunityProfileRow[]).map((profile) => [profile.user_id, profile]),
    );
    const profileById = new Map(
      ((profileRows ?? []) as ProfileRow[]).map((profile) => [profile.id, profile]),
    );
    const avatarPaths = Array.from(new Set(
      Array.from(communityById.values())
        .map((profile) => profile.avatar_path)
        .filter((path): path is string => Boolean(path)),
    ));

    const { data: signedAvatars } = avatarPaths.length
      ? await supabase.storage.from("community-profile-avatars").createSignedUrls(avatarPaths, 60 * 60)
      : { data: [] as Array<{ path?: string; signedUrl?: string | null }> };

    const signedAvatarByPath = new Map<string, string>();
    (signedAvatars ?? []).forEach((file, index) => {
      const path = file.path || avatarPaths[index];
      if (path && file.signedUrl) signedAvatarByPath.set(path, file.signedUrl);
    });

    const nextNames = new Map<string, string>();
    const nextHandles = new Map<string, string>();
    const nextAvatars = new Map<string, string>();

    accountIds.forEach((id) => {
      const community = communityById.get(id);
      const profile = profileById.get(id);
      const displayName = community?.display_name?.trim()
        || profile?.full_name?.trim()
        || "Estudiante PeakScore";
      nextNames.set(id, displayName);

      const handle = community?.account_name?.trim().replace(/^@/, "");
      if (handle) nextHandles.set(id, handle);

      const avatar = (community?.avatar_path ? signedAvatarByPath.get(community.avatar_path) : null)
        || "/avatars/default-user.png";
      nextAvatars.set(id, avatar);
    });

    setNames(nextNames);
    setHandles(nextHandles);
    setAvatarUrls(nextAvatars);

    const nextReactionStats = new Map<string, CommentReactionStats>();
    ((reactionRows ?? []) as Array<CommentReactionRpcRow & { comment_id: string }>).forEach((row) => {
      nextReactionStats.set(row.comment_id, normalizeReactionRow(row));
    });
    ids.forEach((id) => {
      if (!nextReactionStats.has(id)) nextReactionStats.set(id, { likes: 0, dislikes: 0, reaction: null });
    });
    reactionStatsRef.current = nextReactionStats;
    setReactionStats(nextReactionStats);

    if (showLoading) setLoading(false);
  }, [contentId]);

  const refreshCommentReactionStats = useCallback(async () => {
    const ids = commentIdsRef.current;
    if (ids.length === 0) return;

    const requestId = ++reactionRefreshRequestRef.current;
    const revisionsAtStart = new Map<string, number>(
      ids.map((id) => [id, reactionRevisionsRef.current.get(id) ?? 0] as const),
    );
    const { data, error: refreshError } = await supabase.rpc(
      "get_creator_content_comment_reaction_stats",
      { p_comment_ids: ids },
    );

    if (refreshError) {
      console.warn("[CreatorContentComments] Could not refresh reaction counts.", refreshError);
      return;
    }
    if (requestId !== reactionRefreshRequestRef.current) return;

    // Only merge server counts for comments that were not tapped again while
    // this request was in flight. This keeps the UI responsive during rapid taps.
    const nextStats = new Map(reactionStatsRef.current);
    ((data ?? []) as Array<CommentReactionRpcRow & { comment_id: string }>).forEach((row) => {
      const revisionAtStart = revisionsAtStart.get(row.comment_id);
      const currentRevision = reactionRevisionsRef.current.get(row.comment_id) ?? 0;
      if (revisionAtStart === undefined || currentRevision !== revisionAtStart) return;
      nextStats.set(row.comment_id, normalizeReactionRow(row));
    });

    reactionStatsRef.current = nextStats;
    setReactionStats(nextStats);
  }, []);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  useEffect(() => {
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    void supabase.realtime.setAuth().then(() => {
      if (disposed) return;
      channel = supabase
        .channel("creator-content-comments:" + contentId, { config: { private: true } })
        .on("broadcast", { event: "comments_updated" }, () => {
          // Reaction broadcasts only need the compact stats RPC. Reloading
          // comments, profiles and signed avatars on every tap caused lag.
          void refreshCommentReactionStats();
        })
        .subscribe();
    }).catch((realtimeError) => {
      console.warn("[CreatorContentComments] Could not authorize realtime channel.", realtimeError);
    });

    return () => {
      disposed = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [contentId, refreshCommentReactionStats]);

  useEffect(() => () => {
    reactionAnimationTimersRef.current.forEach((timer) => clearTimeout(timer));
    reactionAnimationTimersRef.current.clear();
    if (sentResetTimerRef.current) clearTimeout(sentResetTimerRef.current);
    if (replySentResetTimerRef.current) clearTimeout(replySentResetTimerRef.current);
  }, []);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const minHeight = theme === "dark" ? 44 : 46;
    const maxHeight = theme === "dark" ? 144 : 240;
    textarea.style.height = Math.min(Math.max(textarea.scrollHeight, minHeight), maxHeight) + "px";
  }, [body, theme]);

  useEffect(() => {
    function handleOutsidePointer(event: PointerEvent) {
      const target = event.target as Node;
      if (emojiPickerOpen && !emojiPickerRef.current?.contains(target)) setEmojiPickerOpen(false);
      if (openMenuId && !menuRef.current?.contains(target)) setOpenMenuId(null);
    }
    document.addEventListener("pointerdown", handleOutsidePointer);
    return () => document.removeEventListener("pointerdown", handleOutsidePointer);
  }, [emojiPickerOpen, openMenuId]);

  const childrenByParent = useMemo(() => {
    const grouped = new Map<string, CommentRow[]>();
    comments.forEach((comment) => {
      if (!comment.parent_id) return;
      const children = grouped.get(comment.parent_id) ?? [];
      children.push(comment);
      grouped.set(comment.parent_id, children);
    });
    grouped.forEach((children) => children.sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    ));
    return grouped;
  }, [comments]);

  const rootComments = useMemo(() => comments
    .filter((comment) => !comment.parent_id)
    .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned)
      || new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
  [comments]);

  async function insertComment(parentId: string | null, text: string) {
    const message = text.trim();
    if (!message) return false;
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setError("Inicia sesión para comentar.");
      return false;
    }

    const { error: insertError } = await supabase.from("creator_content_comments").insert({
      content_id: contentId,
      user_id: authData.user.id,
      parent_id: parentId,
      body: message,
    });
    if (insertError) {
      console.error("[PeakScore Creator] No se pudo insertar comentario/respuesta:", insertError);
      setError(insertError.message || "No se pudo publicar el comentario.");
      return false;
    }

    setError("");
    setCommentCount((current) => current + 1);
    await loadComments(false);
    return true;
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !body.trim()) return;
    setSending(true);
    const success = await insertComment(null, body);
    if (success) {
      setBody("");
      setEmojiPickerOpen(false);
      setComposerActive(false);
      setSent(true);
      if (sentResetTimerRef.current) clearTimeout(sentResetTimerRef.current);
      sentResetTimerRef.current = setTimeout(() => setSent(false), 1900);
      textareaRef.current?.blur();
    }
    setSending(false);
  }

  async function submitReply(parentId: string) {
    if (!replyBody.trim() || replySending) return;
    setReplySending(true);
    const success = await insertComment(parentId, replyBody);
    if (success) {
      setReplyBody("");
      setReplyEmojiPickerOpen(false);
      setReplySentId(parentId);
      setReplyingTo(parentId);
      setExpandedReplyIds((current) => new Set(current).add(parentId));
      if (replySentResetTimerRef.current) clearTimeout(replySentResetTimerRef.current);
      replySentResetTimerRef.current = setTimeout(() => {
        setReplySentId(null);
        setReplyingTo((current) => current === parentId ? null : current);
      }, 1900);
    }
    setReplySending(false);
  }

  function insertEmoji(emoji: string) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? body.length;
    const end = textarea?.selectionEnd ?? body.length;
    const next = (body.slice(0, start) + emoji + body.slice(end)).slice(0, 2000);
    setBody(next);
    setEmojiPickerOpen(false);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      const cursor = Math.min(start + emoji.length, 2000);
      textareaRef.current?.setSelectionRange(cursor, cursor);
    });
  }

  function toggleReplies(commentId: string) {
    setExpandedReplyIds((current) => {
      const next = new Set(current);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  }

  function toggleCommentReaction(commentId: string, nextReaction: "like" | "dislike") {
    const previous = reactionStatsRef.current.get(commentId) ?? { likes: 0, dislikes: 0, reaction: null };
    const target = previous.reaction === nextReaction ? null : nextReaction;
    const oldTimer = reactionAnimationTimersRef.current.get(commentId);
    if (oldTimer) clearTimeout(oldTimer);
    // Match the video reaction pop exactly and increment a key so rapid repeat
    // clicks restart the motion instead of leaving an already-running CSS class.
    setAnimatedReactions((current) => {
      const next = new Map(current);
      const keys = { ...(next.get(commentId) ?? { like: 0, dislike: 0 }) };
      if (nextReaction === "like" || previous.reaction === "like") keys.like += 1;
      if (nextReaction === "dislike" || previous.reaction === "dislike") keys.dislike += 1;
      next.set(commentId, keys);
      return next;
    });
    reactionAnimationTimersRef.current.set(commentId, setTimeout(() => {
      setAnimatedReactions((current) => {
        const next = new Map(current);
        next.delete(commentId);
        return next;
      });
      reactionAnimationTimersRef.current.delete(commentId);
    }, 680));
    const revision = (reactionRevisionsRef.current.get(commentId) ?? 0) + 1;
    reactionRevisionsRef.current.set(commentId, revision);

    updateReactionStats(commentId, (current) => ({
      likes: Math.max(0, current.likes + (target === "like" ? 1 : 0) - (current.reaction === "like" ? 1 : 0)),
      dislikes: Math.max(0, current.dislikes + (target === "dislike" ? 1 : 0) - (current.reaction === "dislike" ? 1 : 0)),
      reaction: target,
    }));

    const previousQueue = reactionQueuesRef.current.get(commentId) ?? Promise.resolve();
    const nextQueue = previousQueue.catch(() => undefined).then(async () => {
      const { data, error: reactionError } = await supabase.rpc("toggle_creator_content_comment_reaction", {
        p_comment_id: commentId,
        p_reaction: target,
      });
      if (reactionError) throw reactionError;
      if (reactionRevisionsRef.current.get(commentId) !== revision) return;
      const row = Array.isArray(data) ? data[0] : data;
      if (row) {
        // A Realtime stats read may have started before this RPC committed.
        // Invalidate it before applying the authoritative row from this write.
        reactionRefreshRequestRef.current += 1;
        updateReactionStats(commentId, () => normalizeReactionRow(row as CommentReactionRpcRow));
      }
    }).catch((reactionError) => {
      if (reactionRevisionsRef.current.get(commentId) !== revision) return;
      console.error("[PeakScore Creator] Error guardando reacción de comentario:", reactionError);
      setError("No se pudo guardar la reacción. Inténtalo de nuevo.");
      void loadComments(false);
    });
    reactionQueuesRef.current.set(commentId, nextQueue);
  }

  function appendEditEmoji(emoji: string) {
    setEditingBody((current) => (current + emoji).slice(0, 2000));
    setEditEmojiOpen(false);
  }

  async function editComment(comment: CommentRow) {
    const nextBody = editingBody.trim();
    if (!nextBody || editSaving) return;
    setEditSaving(true);
    const { error: editError } = await supabase.rpc("edit_creator_content_comment", {
      p_comment_id: comment.id,
      p_body: nextBody,
    });
    if (editError) {
      setError(editError.message || "No se pudo editar el comentario.");
    } else {
      setEditingId(null);
      setEditingBody("");
      setEditEmojiOpen(false);
      setError("");
      await loadComments(false);
    }
    setEditSaving(false);
  }

  function deleteComment(comment: CommentRow) {
    setOpenMenuId(null);
    // Use the same in-app confirmation dialog for comments from students
    // and for comments deleted by the video owner. Never show browser confirm().
    setCommentToDelete(comment);
  }

  async function confirmDeleteComment() {
    const comment = commentToDelete;
    if (!comment || deletingComment) return;

    setDeletingComment(true);
    setError("");

    const deleteRequest = comment.user_id === userId
      ? await supabase
          .from("creator_content_comments")
          .delete()
          .eq("id", comment.id)
          .eq("user_id", userId)
          .select("id")
      : await supabase
          .from("creator_content_comments")
          .delete()
          .eq("id", comment.id)
          .select("id");

    if (deleteRequest.error || !deleteRequest.data?.length) {
      setError(
        deleteRequest.error?.message
          || (comment.user_id === userId
            ? "No se pudo eliminar tu comentario."
            : "No tienes permiso para eliminar este comentario."),
      );
      setDeletingComment(false);
      return;
    }

    setCommentToDelete(null);
    setDeletingComment(false);
    setError("");
    await loadComments(false);
  }

  async function pinComment(comment: CommentRow) {
    const pinned = !comment.is_pinned;
    const { error: pinError } = await supabase.rpc("set_creator_content_comment_pinned", {
      p_comment_id: comment.id,
      p_pinned: pinned,
    });
    if (pinError) {
      setError(pinError.message || "No se pudo fijar el comentario.");
      return;
    }
    setOpenMenuId(null);
    setComments((current) => current.map((item) => ({
      ...item,
      is_pinned: item.id === comment.id ? pinned : pinned ? false : item.is_pinned,
    })));
  }

  function avatarFor(id: string, name: string, size = "size-10") {
    const src = avatarUrls.get(id) || "/avatars/default-user.png";
    return (
      <img
        src={src}
        alt={"Foto de perfil de " + name}
        loading="lazy"
        decoding="async"
        className={size + " shrink-0 rounded-full border border-[#e4e4e4] bg-[#f2f2f2] object-cover"}
      />
    );
  }

  function collectDescendants(commentId: string, depth = 0, seen = new Set<string>()): CommentRow[] {
    if (depth >= 3) return [];
    const descendants: CommentRow[] = [];
    for (const child of childrenByParent.get(commentId) ?? []) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      descendants.push(child);
      descendants.push(...collectDescendants(child.id, depth + 1, seen));
    }
    return descendants;
  }

  function renderComment(comment: CommentRow, depth = 0, compactPreview = false, forceExpanded = false): ReactNode {
    const name = names.get(comment.user_id) ?? (comment.user_id === userId ? "Tú" : "Estudiante PeakScore");
    const handle = handles.get(comment.user_id);
    const label = handle ? "@" + handle : name;
    const canEdit = comment.user_id === userId;
    const canManage = userId === creatorId;
    const children = childrenByParent.get(comment.id) ?? [];
    const descendants = compactPreview ? [] : collectDescendants(comment.id);
    const expanded = forceExpanded || expandedReplyIds.has(comment.id) || replyingTo === comment.id;
    const bestReply = descendants.length > 0
      ? [...descendants].sort((a, b) => {
          const likesDifference = (reactionStats.get(b.id)?.likes ?? 0) - (reactionStats.get(a.id)?.likes ?? 0);
          return likesDifference || new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        })[0]
      : null;
    const hiddenReplyCount = Math.max(0, descendants.length - 1);
    const stats = reactionStats.get(comment.id) ?? { likes: 0, dislikes: 0, reaction: null };
    const animatedReaction = animatedReactions.get(comment.id) ?? { like: 0, dislike: 0 };
    const atMaxDepth = depth >= 3;
    const likeActive = stats.reaction === "like";
    const dislikeActive = stats.reaction === "dislike";

    return (
      <div key={comment.id} className={depth === 1 ? "ml-11 sm:ml-[52px]" : ""}>
        <article className={"relative py-4 " + (openMenuId === comment.id ? "z-50" : "z-0")}>
          <div className="flex items-start gap-3">
            {avatarFor(comment.user_id, name, depth > 0 ? "size-8" : "size-10")}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate text-xs font-bold text-[#222]">{label}</span>
                  {theme !== "dark" && <span className="text-[10px] text-[#858585]">{relativeTime(comment.created_at)}</span>}
                  {comment.is_pinned && <span className="inline-flex items-center gap-1 rounded-full bg-[#f0f0f0] px-2 py-0.5 text-[9px] font-semibold text-[#333]"><Pin className="h-3 w-3" /> Fijado</span>}
                  {theme !== "dark" && comment.updated_at !== comment.created_at && <span className="text-[9px] text-[#888]">editado</span>}
                </div>
                {(canEdit || canManage) && (
                  <div className="relative z-[60] shrink-0" ref={openMenuId === comment.id ? menuRef : undefined}>
                    <button type="button" aria-label="Más opciones del comentario"
                      aria-expanded={openMenuId === comment.id}
                      onClick={() => setOpenMenuId((current) => current === comment.id ? null : comment.id)}
                      className={"flex size-8 items-center justify-center rounded-full transition-colors " + (theme === "dark" ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-[#777] hover:bg-[#eeeeee] hover:text-[#111]")}>
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {openMenuId === comment.id && (
                      <div className={"creator-comment-options-menu absolute right-0 top-8 z-[100] min-w-[184px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border p-1 shadow-[0_12px_32px_rgba(0,0,0,.5)] " + (theme === "dark" ? "border-white/10 bg-[#202020]" : "border-[#dedede] bg-white")}>
                        {canEdit && (
                          <button type="button" onClick={() => { setEditingId(comment.id); setEditingBody(comment.body); setEditEmojiOpen(false); setOpenMenuId(null); }}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#333] hover:bg-[#f1f1f1]">
                            <Pencil className="h-3.5 w-3.5" /> Editar
                          </button>
                        )}
                        {canManage && !comment.parent_id && (
                          <button type="button" onClick={() => void pinComment(comment)}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-[#333] hover:bg-[#f1f1f1]">
                            {comment.is_pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                            {comment.is_pinned ? "Quitar fijado" : "Fijar comentario"}
                          </button>
                        )}
                        <button type="button" onClick={() => void deleteComment(comment)}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#a23d3d] hover:bg-[#fff1f1]">
                          <Trash2 className="h-3.5 w-3.5" /> {canEdit ? "Eliminar" : "Eliminar del vídeo"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {editingId === comment.id ? (
                <div className="mt-2">
                  <input
                    type="text"
                    value={editingBody}
                    onChange={(event) => setEditingBody(event.target.value.slice(0, 2000))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void editComment(comment);
                      }
                      if (event.key === "Escape") {
                        setEditingId(null);
                        setEditingBody("");
                        setEditEmojiOpen(false);
                      }
                    }}
                    maxLength={2000}
                    autoFocus
                    aria-label="Editar comentario"
                    className="block min-h-[42px] w-full border-0 border-b border-[#d4d4d4] bg-transparent px-0 py-2 text-sm leading-6 text-[#222] outline-none placeholder:text-[#999] focus:border-[#555]"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {theme !== "dark" && (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleCommentReaction(comment.id, "like")}
                            aria-label="Me gusta este comentario"
                            aria-pressed={likeActive}
                            className={"creator-comment-reaction-button inline-flex h-8 items-center gap-1 rounded-full px-2 text-[11px] font-semibold " + (likeActive ? "text-[#111] font-extrabold" : "text-[#666]")}
                          >
                            <motion.span
                              key={"edit-comment-like-" + comment.id + "-" + animatedReaction.like}
                              className="creator-comment-reaction-icon"
                              initial={animatedReaction.like > 0 && !prefersReducedMotion ? { scale: 0.9, opacity: 1 } : false}
                              animate={{ scale: animatedReaction.like > 0 && !prefersReducedMotion ? [1.08, 0.96, 1] : 1, opacity: 1 }}
                              transition={{ scale: { duration: 0.18, times: [0, 0.62, 1], ease: [0.2, 0.8, 0.25, 1] }, opacity: { duration: 0.16 } }}
                            >
                              <ThumbsUp className={"h-4 w-4 transition-[fill,stroke] duration-75 " + (likeActive ? "fill-[#111111] stroke-[#111111]" : "fill-transparent stroke-[#666666]")} strokeWidth={1.8} />
                            </motion.span>
                            <span key={"edit-comment-like-count-" + stats.likes} className="creator-count-arrive tabular-nums">{stats.likes}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCommentReaction(comment.id, "dislike")}
                            aria-label="No me gusta este comentario"
                            aria-pressed={dislikeActive}
                            className={"creator-comment-reaction-button inline-flex h-8 items-center gap-1 rounded-full px-2 text-[11px] font-semibold " + (dislikeActive ? "text-[#111] font-extrabold" : "text-[#666]")}
                          >
                            <motion.span
                              key={"edit-comment-dislike-" + comment.id + "-" + animatedReaction.dislike}
                              className="creator-comment-reaction-icon"
                              initial={animatedReaction.dislike > 0 && !prefersReducedMotion ? { scale: 0.9, opacity: 1 } : false}
                              animate={{ scale: animatedReaction.dislike > 0 && !prefersReducedMotion ? [1.08, 0.96, 1] : 1, opacity: 1 }}
                              transition={{ scale: { duration: 0.18, times: [0, 0.62, 1], ease: [0.2, 0.8, 0.25, 1] }, opacity: { duration: 0.16 } }}
                            >
                              <ThumbsDown className={"h-4 w-4 transition-[fill,stroke] duration-75 " + (dislikeActive ? "fill-[#111111] stroke-[#111111]" : "fill-transparent stroke-[#666666]")} strokeWidth={1.8} />
                            </motion.span>
                            <span key={"edit-comment-dislike-count-" + stats.dislikes} className="creator-count-arrive tabular-nums">{stats.dislikes}</span>
                          </button>
                        </>
                      )}
                    </div>
                    <div className="relative flex items-center gap-1.5">
                      {editEmojiOpen && (
                        <div className="absolute bottom-full right-0 z-30 mb-2 flex items-center gap-1 rounded-xl border border-[#dedede] bg-white p-2 shadow-[0_8px_28px_rgba(0,0,0,.13)]">
                          {["😀", "🙂", "😂", "🤔", "👏", "❤️", "👍", "🎉"].map((emoji) => (
                            <button key={emoji} type="button" onClick={() => appendEditEmoji(emoji)} aria-label={"Insertar " + emoji}
                              className="flex size-8 items-center justify-center rounded-lg text-lg transition-colors hover:bg-[#f0f0f0]">
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                      <button type="button" onClick={() => setEditEmojiOpen((open) => !open)} aria-label="Insertar emoji en el comentario"
                        aria-expanded={editEmojiOpen}
                        className={"flex size-8 items-center justify-center rounded-full transition-colors " + (editEmojiOpen ? "bg-[#ededed] text-[#222]" : "text-[#666] hover:bg-[#f0f0f0]")}>
                        <Smile className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => { setEditingId(null); setEditingBody(""); setEditEmojiOpen(false); }}
                        className="inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold text-[#666] transition-colors hover:bg-[#f1f1f1]">
                        Cancelar
                      </button>
                      <button type="button" disabled={!editingBody.trim() || editSaving} onClick={() => void editComment(comment)}
                        className="inline-flex h-8 items-center rounded-full bg-[#171717] px-4 text-xs font-bold text-white disabled:opacity-40">
                        {editSaving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : null}
                        Guardar
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className={theme === "dark" ? "relative -top-[5px] mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-white" : "mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#333]"}>{comment.body}</p>
              )}

              {editingId !== comment.id && (
                theme === "dark" ? (
                  <div className="relative -top-[3px] mt-1 flex w-full items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2 text-[10px] font-medium text-white/45">
                      <span>{relativeTime(comment.created_at)}</span>
                      {comment.updated_at !== comment.created_at && <span>· editado</span>}
                      {comment.is_pinned && <span className="text-[#e8c66a]">· Fijado</span>}
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-3">
                      {!atMaxDepth && (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingTo((current) => current === comment.id ? null : comment.id);
                            setReplyBody("");
                            setReplyEmojiPickerOpen(false);
                            setExpandedReplyIds((current) => new Set(current).add(comment.id));
                          }}
                          className="inline-flex h-7 items-center bg-transparent px-0 text-[11px] font-semibold text-white/60 transition-colors hover:text-white"
                        >
                          Responder
                        </button>
                      )}
                      <motion.button
                        type="button"
                        onClick={() => toggleCommentReaction(comment.id, "like")}
                        aria-label="Me gusta este comentario"
                        aria-pressed={likeActive}
                        whileTap={{ scale: 0.82 }}
                        className="relative -top-[3px] inline-flex h-7 items-center gap-1 bg-transparent px-0 text-[11px] text-white/65"
                      >
                        <motion.span
                          key={"comment-heart-" + comment.id + "-" + animatedReaction.like}
                          initial={animatedReaction.like > 0 && !prefersReducedMotion ? { scale: 0.6 } : false}
                          animate={{ scale: animatedReaction.like > 0 && !prefersReducedMotion ? [1.35, 0.92, 1] : 1 }}
                          transition={{ duration: 0.24, ease: [0.2, 0.8, 0.25, 1] }}
                          className="inline-flex"
                        >
                          <Heart className={"size-[17px] transition-colors " + (likeActive ? "fill-[#ff4f79] stroke-[#ff4f79]" : "fill-transparent stroke-white/65")} strokeWidth={1.8} />
                        </motion.span>
                        <span className="tabular-nums">{stats.likes}</span>
                      </motion.button>
                    </div>
                  </div>
                ) : (
                  
                                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                    <button type="button" onClick={() => toggleCommentReaction(comment.id, "like")}
                                      aria-label="Me gusta este comentario" aria-pressed={likeActive}
                                      className={"creator-comment-reaction-button inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold " + (likeActive ? "text-[#111] font-extrabold" : "text-[#666]")}>
                                      <motion.span
                                        key={"comment-like-" + comment.id + "-" + animatedReaction.like}
                                        className="creator-comment-reaction-icon"
                                        initial={animatedReaction.like > 0 && !prefersReducedMotion ? { scale: 0.9, opacity: 1 } : false}
                                        animate={{ scale: animatedReaction.like > 0 && !prefersReducedMotion ? [1.08, 0.96, 1] : 1, opacity: 1 }}
                                        transition={{ scale: { duration: 0.18, times: [0, 0.62, 1], ease: [0.2, 0.8, 0.25, 1] }, opacity: { duration: 0.16 } }}
                                      >
                                        <ThumbsUp
                                          className={"h-4 w-4 transition-[fill,stroke] duration-75 " +
                                            (likeActive ? "fill-[#111111] stroke-[#111111]" : "fill-transparent stroke-[#666666]")}
                                          strokeWidth={1.8}
                                        />
                                      </motion.span>
                                      <span key={"comment-like-count-" + stats.likes} className="creator-count-arrive tabular-nums">{stats.likes}</span>
                                    </button>
                                    <button type="button" onClick={() => toggleCommentReaction(comment.id, "dislike")}
                                      aria-label="No me gusta este comentario" aria-pressed={dislikeActive}
                                      className={"creator-comment-reaction-button inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold " + (dislikeActive ? "text-[#111] font-extrabold" : "text-[#666]")}>
                                      <motion.span
                                        key={"comment-dislike-" + comment.id + "-" + animatedReaction.dislike}
                                        className="creator-comment-reaction-icon"
                                        initial={animatedReaction.dislike > 0 && !prefersReducedMotion ? { scale: 0.9, opacity: 1 } : false}
                                        animate={{ scale: animatedReaction.dislike > 0 && !prefersReducedMotion ? [1.08, 0.96, 1] : 1, opacity: 1 }}
                                        transition={{ scale: { duration: 0.18, times: [0, 0.62, 1], ease: [0.2, 0.8, 0.25, 1] }, opacity: { duration: 0.16 } }}
                                      >
                                        <ThumbsDown
                                          className={"h-4 w-4 transition-[fill,stroke] duration-75 " +
                                            (dislikeActive ? "fill-[#111111] stroke-[#111111]" : "fill-transparent stroke-[#666666]")}
                                          strokeWidth={1.8}
                                        />
                                      </motion.span>
                                      <span key={"comment-dislike-count-" + stats.dislikes} className="creator-count-arrive tabular-nums">{stats.dislikes}</span>
                                    </button>
                                    {!atMaxDepth && (
                                      <button type="button" onClick={() => {
                                        setReplyingTo((current) => current === comment.id ? null : comment.id);
                                        setReplyBody("");
                                        setExpandedReplyIds((current) => new Set(current).add(comment.id));
                                      }}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-[#444] transition-colors hover:bg-[#eeeeee]">
                                        <Reply className="h-3.5 w-3.5" /> Contestar
                                      </button>
                                    )}
                                  </div>
                )
              )}

              {replyingTo === comment.id && (
                theme === "dark" ? (
                  <form
                    className="mt-2 flex items-center gap-2"
                    onSubmit={(event) => { event.preventDefault(); void submitReply(comment.id); }}
                  >
                    {avatarFor(userId, "Tu perfil", "size-7")}
                    <div className="ps-chispa-comment-input-shell relative flex min-w-0 flex-1 items-center">
                      {replyEmojiPickerOpen && (
                        <div className="ps-chispa-comment-emoji-popover absolute bottom-full right-0 z-[100] mb-2 flex items-center gap-1 rounded-2xl p-2 shadow-[0_10px_30px_rgba(0,0,0,.45)]">
                          {["😀", "🙂", "😂", "🤔", "👏", "❤️", "👍", "🎉"].map((emoji) => (
                            <button key={emoji} type="button" onClick={() => setReplyBody((current) => (current + emoji).slice(0, 2000))} aria-label={"Insertar " + emoji}
                              className="ps-chispa-comment-emoji-choice">{emoji}</button>
                          ))}
                        </div>
                      )}
                      <textarea
                        autoFocus
                        value={replyBody}
                        onChange={(event) => setReplyBody(event.target.value.slice(0, 2000))}
                        maxLength={2000}
                        rows={1}
                        placeholder="Añade una respuesta..."
                        aria-label="Añade una respuesta"
                        className="ps-chispa-comment-textarea"
                      />
                      <button
                        type="button"
                        onClick={() => setReplyEmojiPickerOpen((open) => !open)}
                        aria-expanded={replyEmojiPickerOpen}
                        aria-label="Insertar emoji en la respuesta"
                        className={"ps-chispa-comment-emoji-button " + (replyEmojiPickerOpen ? "is-open" : "")}
                      >
                        <Smile className="size-[17px]" />
                      </button>
                    </div>
                    <ChispaSendCommentButton
                      disabled={!replyBody.trim() || !userId}
                      sending={replySending}
                      sent={replySentId === comment.id}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingTo(null);
                        setReplyBody("");
                        setReplyEmojiPickerOpen(false);
                        setReplySentId(null);
                      }}
                      aria-label="Cancelar respuesta"
                      className="grid size-7 shrink-0 place-items-center rounded-full text-white/45 transition hover:bg-white/10 hover:text-white"
                    >
                      ×
                    </button>
                  </form>
                ) : (
                  <form className="mt-3 flex items-start gap-2" onSubmit={(event) => { event.preventDefault(); void submitReply(comment.id); }}>
                    {avatarFor(userId, "Tu perfil", "size-7")}
                    <div className="min-w-0 flex-1">
                      <textarea autoFocus value={replyBody} onChange={(event) => setReplyBody(event.target.value.slice(0, 2000))}
                        maxLength={2000} rows={1} placeholder="Escribe tu respuesta..."
                        className="min-h-9 w-full resize-none border-0 border-b border-[#d4d4d4] bg-transparent px-0 py-2 text-xs text-[#222] outline-none placeholder:text-[#999] focus:border-[#555]" />
                      <div className="mt-2 flex justify-end gap-2">
                        <button type="button" onClick={() => { setReplyingTo(null); setReplyBody(""); }}
                          className="rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#666] hover:bg-[#eee]">Cancelar</button>
                        <button type="submit" disabled={!replyBody.trim() || replySending}
                          className="creator-comment-submit-button rounded-full bg-[#171717] px-4 py-1.5 text-[11px] font-bold text-white disabled:cursor-not-allowed">
                          {replySending ? "Enviando..." : "Enviar respuesta"}
                        </button>
                      </div>
                    </div>
                  </form>
                )
              )}
          </div>
        </article>

        {!compactPreview && descendants.length > 0 && (
          <div className="pb-1">
            {expanded
              ? children.map((child) => renderComment(child, depth + 1, false, true))
              : bestReply && renderComment(bestReply, depth + 1, true)}
            {hiddenReplyCount > 0 && !forceExpanded && (
              <button type="button" onClick={() => toggleReplies(comment.id)}
                className={"mt-1 inline-flex items-center gap-2 rounded-full py-1.5 pr-3 text-[11px] font-bold transition-colors hover:bg-[#f0f0f0] " + (depth === 0 ? "ml-11 sm:ml-[52px]" : "")}>
                {expanded ? "Ver menos" : "Ver más · " + hiddenReplyCount + (hiddenReplyCount === 1 ? " respuesta" : " respuestas")}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
  function cancelDraft() {
    setBody("");
    setEmojiPickerOpen(false);
    setComposerActive(false);
    setError("");
    textareaRef.current?.blur();
  }

  return (
    <section
      data-theme={theme}
      className={"creator-comments-panel min-w-0 bg-transparent opacity-100 " + (theme === "dark" ? "creator-comments-panel-dark flex h-full min-h-0 flex-col text-white" : "mt-6 text-[#111111]")}
    >
      <div className="mb-2 flex justify-end">
        <span className="text-[11px] font-semibold tabular-nums text-[#777]">
          <AnimatedNumber value={commentCount} /> {commentCount === 1 ? "comentario" : "comentarios"}
        </span>
      </div>

      {theme === "dark" ? (
        <div className="ps-chispa-comment-composer flex items-center gap-2.5">
          {avatarFor(userId, "Tu perfil", "size-9")}
          <form onSubmit={submitComment} className="ps-chispa-comment-form flex min-w-0 flex-1 items-center gap-2">
            <div className="ps-chispa-comment-input-shell relative flex min-w-0 flex-1 items-center" ref={emojiPickerRef}>
              {emojiPickerOpen && (
                <div className="ps-chispa-comment-emoji-popover absolute bottom-full right-0 z-30 mb-2 flex items-center gap-1 rounded-2xl p-2 shadow-[0_10px_30px_rgba(0,0,0,.45)]">
                  {["😀", "🙂", "😂", "🤔", "👏", "❤️", "👍", "🎉"].map((emoji) => (
                    <button key={emoji} type="button" onClick={() => insertEmoji(emoji)} aria-label={"Insertar " + emoji}
                      className="ps-chispa-comment-emoji-choice">
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
              <textarea
                ref={textareaRef}
                id={"creator-content-comment-" + contentId}
                value={body}
                onChange={(event) => setBody(event.target.value.slice(0, 2000))}
                maxLength={2000}
                rows={1}
                placeholder="Añade un comentario..."
                aria-label="Añade un comentario"
                className="ps-chispa-comment-textarea"
              />
              <button
                type="button"
                onClick={() => setEmojiPickerOpen((open) => !open)}
                aria-expanded={emojiPickerOpen}
                aria-label="Insertar emoji"
                className={"ps-chispa-comment-emoji-button " + (emojiPickerOpen ? "is-open" : "")}
              >
                <Smile className="size-[18px]" />
              </button>
            </div>
            <ChispaSendCommentButton
              disabled={!body.trim() || !userId}
              sending={sending}
              sent={sent}
            />
          </form>
        </div>
      ) : (
      <div className="flex items-start gap-3">
        {avatarFor(userId, "Tu perfil", "size-9")}
        <form
          onSubmit={submitComment}
          onFocusCapture={() => setComposerActive(true)}
          onBlurCapture={(event) => {
            const nextTarget = event.relatedTarget as Node | null;
            if (!nextTarget || !event.currentTarget.contains(nextTarget)) {
              setComposerActive(false);
              setEmojiPickerOpen(false);
            }
          }}
          className="min-w-0 flex-1 border-b border-[#d4d4d4] pb-3"
        >
          <textarea ref={textareaRef} id={"creator-content-comment-" + contentId}
            value={body} onChange={(event) => setBody(event.target.value.slice(0, 2000))}
            maxLength={2000} rows={1} placeholder="Añade un comentario..." aria-label="Añade un comentario"
            className="block min-h-[46px] max-h-[240px] w-full resize-none overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-0 border-b border-transparent bg-transparent px-0 py-3 text-sm leading-6 text-[#222] outline-none placeholder:text-[#929292] transition-colors focus:border-[#777]" />

          {composerActive && (
          <div className="relative mt-2 flex min-h-9 items-center justify-end gap-2" ref={emojiPickerRef}>
            {emojiPickerOpen && (
              <div className="absolute bottom-full right-0 z-20 mb-2 flex items-center gap-1 rounded-xl border border-[#dedede] bg-white p-2 shadow-[0_8px_28px_rgba(0,0,0,.13)]">
                {["😀", "🙂", "😂", "🤔", "👏", "❤️", "👍", "🎉"].map((emoji) => (
                  <button key={emoji} type="button" onClick={() => insertEmoji(emoji)} aria-label={"Insertar " + emoji}
                    className="flex size-8 items-center justify-center rounded-lg text-lg transition-colors hover:bg-[#f0f0f0]">
                    {emoji}
                  </button>
                ))}
              </div>
            )}
            <button type="button" onClick={() => setEmojiPickerOpen((open) => !open)} aria-expanded={emojiPickerOpen}
              aria-label="Insertar emoji"
              className={"inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors " + (emojiPickerOpen ? "bg-[#ededed] text-[#222]" : "text-[#666] hover:bg-[#f0f0f0] hover:text-[#222]")}>
              <Smile className="h-4 w-4" />
            </button>
            <button type="button" onClick={cancelDraft} disabled={!body && !emojiPickerOpen}
              className="inline-flex h-9 items-center rounded-full px-4 text-xs font-semibold text-[#666] transition-colors hover:bg-[#f1f1f1] disabled:cursor-not-allowed disabled:opacity-35">
              Cancelar
            </button>
            <button type="submit" disabled={!body.trim() || sending || !userId}
              className="creator-comment-submit-button inline-flex h-9 min-w-[92px] items-center justify-center gap-2 rounded-full bg-[#171717] px-5 text-xs font-bold text-white transition-colors hover:bg-[#333] disabled:cursor-not-allowed">
              {sending && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
              Enviar
            </button>
          </div>
          )}
        </form>
      </div>
      )}

      {error && <p role="alert" className="mt-4 rounded-lg border border-[#e4cccc] bg-[#fff6f5] px-3 py-2 text-xs text-[#9b4d45]">{error}</p>}

      {commentToDelete && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 px-4 py-6 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingComment) setCommentToDelete(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-comment-title"
            aria-describedby="delete-comment-description"
            className="relative w-full max-w-[540px] rounded-[22px] bg-white px-4 pb-5 pt-6 text-[#202124] shadow-[0_24px_80px_rgba(0,0,0,.18)] sm:px-7 sm:pb-6 sm:pt-7"
          >
            <button
              type="button"
              aria-label="Cerrar confirmación"
              disabled={deletingComment}
              onClick={() => setCommentToDelete(null)}
              className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-full text-[#858585] transition-colors hover:bg-[#f1f1f1] hover:text-[#333] disabled:opacity-40 sm:right-4 sm:top-4"
            >
              <span aria-hidden="true" className="text-[27px] font-light leading-none">×</span>
            </button>

            <h2 id="delete-comment-title" className="max-w-[450px] pr-7 text-[21px] font-extrabold leading-[1.2] tracking-[-.025em] sm:text-[25px]">
              {commentToDelete.user_id === userId
                ? "¿De verdad quieres eliminar tu comentario?"
                : "¿Eliminar este comentario del vídeo?"}
            </h2>
            <p id="delete-comment-description" className="mt-3 max-w-[460px] text-[13px] leading-5 text-[#777b80] sm:text-[15px] sm:leading-6">
              Esto eliminará el comentario y sus respuestas. No podrás recuperarlo después.
            </p>

            <div className="mt-5 flex flex-col items-stretch justify-end gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-3">
              <button
                type="button"
                disabled={deletingComment}
                onClick={() => void confirmDeleteComment()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#ff5360] px-5 text-[13px] font-extrabold text-white shadow-[0_8px_18px_rgba(255,83,96,.18)] transition hover:bg-[#ef4653] disabled:cursor-not-allowed disabled:opacity-65 sm:min-w-[170px] sm:text-[14px]"
              >
                {deletingComment ? <LoaderCircle className="size-5 animate-spin" /> : null}
                {deletingComment ? "Eliminando..." : "Borrar comentario"}
              </button>
              <button
                type="button"
                disabled={deletingComment}
                onClick={() => setCommentToDelete(null)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#12aee0] px-5 text-[13px] font-extrabold text-white shadow-[0_8px_18px_rgba(18,174,224,.18)] transition hover:bg-[#079dcc] disabled:cursor-not-allowed disabled:opacity-55 sm:min-w-[140px] sm:text-[14px]"
              >
                Cancelar
              </button>
            </div>
          </section>
        </div>
      )}

      <style jsx>{`
        .creator-comments-panel,
        .creator-comments-panel :where(span, p, button, textarea, strong, div) {
          opacity: 1;
        }
        .creator-comments-panel :where(p) { color: #222222; }
        .creator-comments-panel :where(button) { color: inherit; }
        .creator-comments-panel .creator-comment-submit-button,
        .creator-comments-panel .creator-comment-submit-button:disabled {
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
          opacity: 1 !important;
          background: #171717 !important;
        }
        @keyframes creator-count-arrive {
          0% { transform: translateY(2px); opacity: 1; }
          100% { transform: translateY(0); opacity: 1; }
        }
        .creator-comment-reaction-icon { display:inline-flex; width:20px; height:20px; align-items:center; justify-content:center; flex:0 0 20px; }
        .creator-comment-reaction-button { background:transparent !important; border:0; outline-offset:3px; }
        .creator-comment-reaction-button:hover { background:transparent !important; }
        .creator-count-arrive { animation:creator-count-arrive 120ms ease-out both; }
        @media (prefers-reduced-motion: reduce) { .creator-count-arrive { animation:none !important; } }

        .creator-comments-panel-dark {
          color: #f4f4f4 !important;
          height: 100%;
          margin-top: 0 !important;
        }
        .creator-comments-panel-dark > .mb-2 {
          display: none;
        }
        .creator-comments-panel-dark > .ps-chispa-comment-composer {
          order: 3;
          flex: 0 0 auto;
          margin-top: auto;
          padding: 10px 0 2px;
          background: #101010;
          border-top: 0;
        }
        .creator-comments-panel-dark > .mt-2,
        .creator-comments-panel-dark > [role="status"] {
          order: 2;
          min-height: 0;
          flex: 1 1 auto;
          overflow-y: auto;
          overflow-x: hidden;
          scrollbar-width: none;
          overscroll-behavior: contain;
        }
        .creator-comments-panel-dark > .mt-2::-webkit-scrollbar,
        .creator-comments-panel-dark > [role="status"]::-webkit-scrollbar {
          display: none;
        }
        .creator-comments-panel-dark .divide-y > :not([hidden]) ~ :not([hidden]) {
          border-top-width: 0 !important;
        }
        .creator-comments-panel-dark .creator-comment-options-menu {
          position: absolute;
          right: 0;
          top: 2rem;
          z-index: 100;
          max-height: min(260px, 55dvh);
          overflow-y: auto;
          overflow-x: hidden;
          scrollbar-width: none;
          border: 1px solid rgba(255,255,255,.12);
          background: #202020;
          color: #fff;
        }
        .creator-comments-panel-dark .creator-comment-options-menu::-webkit-scrollbar {
          display: none;
        }
        .creator-comments-panel-dark .creator-comment-options-menu button {
          color: #f0f0f0 !important;
        }
        .creator-comments-panel-dark .creator-comment-options-menu button:hover {
          background: #303030 !important;
        }
        .creator-comments-panel-dark .creator-comment-options-menu button:last-child {
          color: #ff9a9a !important;
        }
        .creator-comments-panel-dark :global(p),
        .creator-comments-panel-dark :global(span),
        .creator-comments-panel-dark :global(button),
        .creator-comments-panel-dark :global(label),
        .creator-comments-panel-dark :global(strong),
        .creator-comments-panel-dark :global(div) {
          color: #e7e7e7;
        }
        .creator-comments-panel-dark :global([class*="text-[#222]"]),
        .creator-comments-panel-dark :global([class*="text-[#333]"]),
        .creator-comments-panel-dark :global([class*="text-[#444]"]),
        .creator-comments-panel-dark :global([class*="text-[#111]"]) {
          color: #f0f0f0 !important;
        }
        .creator-comments-panel-dark :global([class*="text-[#666]"]),
        .creator-comments-panel-dark :global([class*="text-[#777]"]),
        .creator-comments-panel-dark :global([class*="text-[#858585]"]),
        .creator-comments-panel-dark :global([class*="text-[#888]"]) {
          color: #a5a5a5 !important;
        }
        .creator-comments-panel-dark :global([class*="bg-white"]),
        .creator-comments-panel-dark :global([class*="bg-[#f0"]),
        .creator-comments-panel-dark :global([class*="bg-[#f1"]),
        .creator-comments-panel-dark :global([class*="bg-[#eee"]),
        .creator-comments-panel-dark :global([class*="bg-[#ededed"]) {
          background: #1d1d1d !important;
        }
        .creator-comments-panel-dark :global([class*="border-[#dedede"]),
        .creator-comments-panel-dark :global([class*="border-[#d4d4d4"]),
        .creator-comments-panel-dark :global([class*="border-[#e4e4e4"]) {
          border-color: #3b3b3b !important;
        }
        .creator-comments-panel-dark :global(input),
        .creator-comments-panel-dark :global(textarea) {
          color: #fff !important;
          border-color: #454545 !important;
          background: transparent !important;
        }
        .creator-comments-panel-dark :global(input::placeholder),
        .creator-comments-panel-dark :global(textarea::placeholder) {
          color: #858585 !important;
        }
        .creator-comments-panel-dark :global(.creator-comment-submit-button) {
          color: #fff !important;
          -webkit-text-fill-color: #fff !important;
          background: #292929 !important;
        }
        .creator-comments-panel-dark :global(.creator-comment-reaction-button:hover) {
          background: rgba(255,255,255,.07) !important;
        }
        .creator-comments-panel-dark :global([role="alert"]) {
          border-color: rgba(255,105,105,.25) !important;
          background: rgba(120,35,35,.2) !important;
          color: #ffb9b9 !important;
        }

        /* From Uiverse.io by 00Kubi - https://uiverse.io/00Kubi/red-crab-76
           MIT License, Copyright (c) marcelodolza (Marcelo Dolza), 00Kubi (Kubi) */
        .ps-chispa-comment-form {
          min-width: 0;
          border: 0 !important;
          padding: 0 !important;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .ps-chispa-comment-input-shell {
          min-width: 0;
          min-height: 44px;
          border: 1px solid #3a3a3a;
          border-radius: 999px;
          background: #222222;
          display: flex;
          align-items: center;
          transition: border-color .18s ease, background .18s ease;
        }
        .ps-chispa-comment-input-shell:focus-within {
          border-color: #656565;
          background: #272727;
        }
        .ps-chispa-comment-textarea {
          display: block;
          flex: 1 1 auto;
          min-width: 0;
          min-height: 42px;
          max-height: 144px;
          width: 100%;
          resize: none;
          overflow-y: auto;
          padding: 11px 44px 10px 15px;
          border: 0 !important;
          outline: 0 !important;
          box-shadow: none !important;
          border-radius: 999px;
          background: transparent !important;
          color: #f4f4f4 !important;
          font-size: 13px;
          line-height: 20px;
          scrollbar-width: none;
        }
        .ps-chispa-comment-textarea::-webkit-scrollbar {
          display: none;
        }
        .ps-chispa-comment-textarea::placeholder {
          color: #929292 !important;
        }
        .ps-chispa-comment-emoji-button {
          position: absolute;
          right: 6px;
          top: 50%;
          transform: translateY(-50%);
          display: flex;
          width: 32px;
          height: 32px;
          flex: 0 0 32px;
          align-items: center;
          justify-content: center;
          border: 0;
          border-radius: 50%;
          background: transparent;
          color: #b8b8b8 !important;
          transition: color .16s ease, background .16s ease, transform .16s ease;
        }
        .ps-chispa-comment-emoji-button:hover,
        .ps-chispa-comment-emoji-button.is-open {
          background: rgba(255,255,255,.09);
          color: #ffffff !important;
        }
        .ps-chispa-comment-emoji-button:active {
          transform: translateY(-50%) scale(.88);
        }
        .ps-chispa-comment-emoji-popover {
          border: 1px solid #404040;
          background: #202020;
        }
        .ps-chispa-comment-emoji-choice {
          display: flex;
          width: 32px;
          height: 32px;
          align-items: center;
          justify-content: center;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: #ffffff !important;
          font-size: 18px;
          transition: background .15s ease, transform .15s ease;
        }
        .ps-chispa-comment-emoji-choice:hover {
          background: #383838;
          transform: translateY(-2px);
        }

        .creator-comments-panel-dark > .ps-chispa-comment-composer {
          border-top: 0 !important;
          padding-top: 10px;
        }

        .creator-comments-panel-dark .creator-comment-options-menu {
          border-radius: 12px;
          box-shadow: 0 12px 32px rgba(0,0,0,.6);
        }
        .creator-comments-panel-dark .ps-chispa-comment-composer,
        .creator-comments-panel-dark .ps-chispa-comment-input-shell {
          flex-shrink: 0;
        }
        .creator-comments-panel-dark .ps-chispa-comment-input-shell textarea {
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
        }

        @media (prefers-reduced-motion: reduce) {
          .ps-chispa-send-button,
          .ps-chispa-send-button *,
          .ps-chispa-send-outline::before {
            animation: none !important;
            transition: none !important;
          }
        }

      `}</style>



      {loading ? (
        <div className="flex min-h-[230px] flex-col items-center justify-center gap-1 py-5" role="status" aria-live="polite">
          <ModularCubeLoader />
          <span className="text-xs font-medium text-[#666666]">Cargando comentarios</span>
        </div>
      ) : rootComments.length === 0 ? null : (
        <div className={theme === "dark" ? "mt-2 min-h-0 overflow-y-auto overflow-x-hidden divide-y-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "mt-2 divide-y divide-[#ededed]"}>
          {rootComments.map((comment) => renderComment(comment))}
        </div>
      )}
    </section>
  );
}
