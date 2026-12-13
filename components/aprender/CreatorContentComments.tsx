"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  CheckCircle2,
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
import { formatSocialCount } from "@/lib/format-social-count";
import { ModularCubeLoader } from "@/components/loading-ui/modular-cube-loader";
import { motion, useReducedMotion } from "framer-motion";

type AnimatedNumberProps = {
  value: number;
  className?: string;
  stagger?: boolean;
};

export function AnimatedNumber({ value, className = "", stagger = true }: AnimatedNumberProps) {
  const reducedMotion = useReducedMotion();
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  const formatted = formatSocialCount(safeValue);
  const [frame, setFrame] = useState({ previous: formatted, current: formatted, previousValue: safeValue, currentValue: safeValue, revision: 0 });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- This state transition drives the rolling digit animation when the incoming count changes.
    setFrame((current) => current.current === formatted
      ? current.currentValue === safeValue ? current : { ...current, currentValue: safeValue }
      : {
          previous: current.current,
          current: formatted,
          previousValue: current.currentValue,
          currentValue: safeValue,
          revision: current.revision + 1,
        });
  }, [formatted, safeValue]);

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

  const direction: 1 | -1 = safeValue >= frame.previousValue ? 1 : -1;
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
        // Roll only the distance to the real value. A full extra revolution
        // made counters briefly display unrelated digits (for example 1 → 7 → 1).
        const steps = distance;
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
              animate={{ y: "-" + steps + "em" }}
              transition={{
                duration: 0.2 + Math.min(distance, 5) * 0.045,
                delay: stagger ? Math.min(0.08, ordinal * 0.018) : 0,
                ease: [0.22, 1, 0.36, 1],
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
  edited_at: string | null;
};

type CommunityProfileRow = {
  user_id: string;
  display_name: string | null;
  account_name: string | null;
  avatar_path: string | null;
};

type CommunityPublicProfileRow = {
  id: string;
  avatar_url: string | null;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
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
function ChispaSendCommentButton({
  disabled,
  sending,
  sent,
}: {
  disabled: boolean;
  sending: boolean;
  sent: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={disabled || sending || sent}
      aria-label={sent ? "Comentario enviado" : sending ? "Enviando comentario" : "Enviar comentario"}
      className={"ps-chispa-send-button " + (sending ? "is-sending" : sent ? "is-sent" : "")}
    >
      <span className="ps-chispa-send-outline" aria-hidden="true" />
      <span className="ps-chispa-send-state ps-chispa-send-state--default" aria-hidden={sent}>
        <span className="ps-chispa-send-icon">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" height="1.2em" width="1.2em" aria-hidden="true">
            <path fill="currentColor" d="M14.2199 21.63C13.0399 21.63 11.3699 20.8 10.0499 16.83L9.32988 14.67L7.16988 13.95C3.20988 12.63 2.37988 10.96 2.37988 9.78001C2.37988 8.61001 3.20988 6.93001 7.16988 5.60001L15.6599 2.77001C17.7799 2.06001 19.5499 2.27001 20.6399 3.35001C21.7299 4.43001 21.9399 6.21001 21.2299 8.33001L18.3999 16.82C17.0699 20.8 15.3999 21.63 14.2199 21.63ZM7.63988 7.03001C4.85988 7.96001 3.86988 9.06001 3.86988 9.78001C3.86988 10.5 4.85988 11.6 7.63988 12.52L10.1599 13.36C10.3799 13.43 10.5599 13.61 10.6299 13.83L11.4699 16.35C12.3899 19.13 13.4999 20.12 14.2199 20.12C14.9399 20.12 16.0399 19.13 16.9699 16.35L19.7999 7.86001C20.3099 6.32001 20.2199 5.06001 19.5699 4.41001C18.9199 3.76001 17.6599 3.68001 16.1299 4.19001L7.63988 7.03001Z" />
            <path fill="currentColor" d="M10.11 14.4C9.92005 14.4 9.73005 14.33 9.58005 14.18C9.29005 13.89 9.29005 13.41 9.58005 13.12L13.16 9.53C13.45 9.24 13.93 9.24 14.22 9.53C14.51 9.82 14.51 10.3 14.22 10.59L10.64 14.18C10.5 14.33 10.3 14.4 10.11 14.4Z" />
          </svg>
        </span>
        <p aria-label={sending ? "Enviando" : "Enviar"}>
          <span>E</span><span>n</span><span>v</span><span>i</span><span>a</span><span>r</span>
        </p>
      </span>
      <span className="ps-chispa-send-state ps-chispa-send-state--sent" aria-hidden={!sent}>
        <span className="ps-chispa-send-icon">
          <svg stroke="black" strokeWidth="0.5px" width="1.2em" height="1.2em" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M12 22.75C6.07 22.75 1.25 17.93 1.25 12C1.25 6.07 6.07 1.25 12 1.25C17.93 1.25 22.75 6.07 22.75 12C22.75 17.93 17.93 22.75 12 22.75ZM12 2.75C6.9 2.75 2.75 6.9 2.75 12C2.75 17.1 6.9 21.25 12 21.25C17.1 21.25 21.25 17.1 21.25 12C21.25 6.9 17.1 2.75 12 2.75Z" fill="currentColor" />
            <path d="M10.5795 15.5801C10.3795 15.5801 10.1895 15.5001 10.0495 15.3601L7.21945 12.5301C6.92945 12.2401 6.92945 11.7601 7.21945 11.4701C7.50945 11.1801 7.98945 11.1801 8.27945 11.4701L10.5795 13.7701L15.7195 8.6301C16.0095 8.3401 16.4895 8.3401 16.7795 8.6301C17.0695 8.9201 17.0695 9.4001 16.7795 9.6901L11.1095 15.3601C10.9695 15.5001 10.7795 15.5801 10.5795 15.5801Z" fill="currentColor" />
          </svg>
        </span>
        <p aria-label="Enviado">
          <span>¡</span><span>E</span><span>n</span><span>v</span><span>i</span><span>a</span><span>d</span><span>o</span><span>!</span>
        </p>
      </span>
    </button>
  );
}


/* From Uiverse.io by Mayurwaghgpr - https://uiverse.io/Mayurwaghgpr/foolish-liger-76
 * MIT License, Copyright (c) Mayurwaghgpr (mayur wagh)
 */
const CHISPA_QUICK_REACTIONS = [
  { emoji: "😀", label: "Sonrisa" },
  { emoji: "🙂", label: "Alegría" },
  { emoji: "😂", label: "Risa" },
  { emoji: "🤔", label: "Pensando" },
  { emoji: "👏", label: "Aplausos" },
  { emoji: "❤️", label: "Corazón" },
  { emoji: "👍", label: "Me gusta" },
  { emoji: "🎉", label: "Celebración" },
] as const;

function QuickReactionButtons({ onSelect }: { onSelect: (emoji: string) => void }) {
  return (
    <>
      {CHISPA_QUICK_REACTIONS.map(({ emoji, label }) => (
        <button
          key={emoji}
          type="button"
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onSelect(emoji)}
          aria-label={"Insertar " + label}
          className="ps-chispa-comment-emoji-choice"
        >
          <span aria-hidden="true">{emoji}</span>
        </button>
      ))}
    </>
  );
}

export default function CreatorContentComments({
  contentId,
  creatorId,
  initialCount,
  theme = "light",
  showSorting = false,
  showDesktopSortControl = true,
  compactChispaMobileComposer = false,
  onCountChange,
}: {
  contentId: string;
  creatorId: string;
  initialCount: number;
  theme?: "light" | "dark";
  showSorting?: boolean;
  showDesktopSortControl?: boolean;
  compactChispaMobileComposer?: boolean;
  onCountChange?: (count: number) => void;
}) {
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [commentCount, setCommentCount] = useState(initialCount);
  const [sortMode, setSortMode] = useState<"featured" | "recent">("featured");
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
  const [replySuccessToast, setReplySuccessToast] = useState(false);
  const [replyEmojiPickerOpen, setReplyEmojiPickerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editEmojiOpen, setEditEmojiOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [commentToDelete, setCommentToDelete] = useState<CommentRow | null>(null);
  const [deletingComment, setDeletingComment] = useState(false);
  const [reactionStats, setReactionStats] = useState<Map<string, CommentReactionStats>>(new Map());

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const replyInputRef = useRef<HTMLTextAreaElement>(null);
  const sentResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replySentResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replyToastResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const replyEmojiPickerRef = useRef<HTMLDivElement>(null);
  const reactionStatsRef = useRef<Map<string, CommentReactionStats>>(new Map());
  const reactionQueuesRef = useRef<Map<string, Promise<void>>>(new Map());
  const reactionRevisionsRef = useRef<Map<string, number>>(new Map());
  const reactionRefreshRequestRef = useRef(0);
  const commentIdsRef = useRef<string[]>([]);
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
        .select("id,content_id,user_id,parent_id,body,is_hidden,is_pinned,creator_hearted,created_at,updated_at,edited_at")
        .eq("content_id", contentId)
        .eq("is_hidden", false)
        .order("is_pinned", { ascending: false })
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
      { data: publicProfileRows },
      { data: reactionRows },
    ] = await Promise.all([
      supabase
        .from("community_member_profiles")
        .select("user_id,display_name,account_name,avatar_path")
        .in("user_id", accountIds),
      supabase
        .from("profiles")
        .select("id,full_name,avatar_url")
        .in("id", accountIds),
      supabase
        .from("community_public_profiles")
        .select("id,avatar_url")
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
    const publicProfileById = new Map(
      ((publicProfileRows ?? []) as CommunityPublicProfileRow[]).map((profile) => [profile.id, profile]),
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

      const publicProfile = publicProfileById.get(id);
      const avatar = (community?.avatar_path ? signedAvatarByPath.get(community.avatar_path) : null)
        || profile?.avatar_url?.trim()
        || publicProfile?.avatar_url?.trim()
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
    const frame = window.requestAnimationFrame(() => {
      void loadComments();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadComments]);

  useEffect(() => {
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    void supabase.realtime.setAuth().then(() => {
      if (disposed) return;
      channel = supabase
        .channel("creator-content-comments:" + contentId, { config: { private: true } })
        .on("broadcast", { event: "comments_updated" }, () => {
          // Comment inserts, edits and deletes refresh the list and the count.
          void loadComments(false);
        })
        .on("broadcast", { event: "comment_reactions_updated" }, () => {
          // Reactions refresh only their compact aggregate, not avatars or comments.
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
  }, [contentId, loadComments, refreshCommentReactionStats]);

  useEffect(() => () => {
    if (sentResetTimerRef.current) clearTimeout(sentResetTimerRef.current);
    if (replySentResetTimerRef.current) clearTimeout(replySentResetTimerRef.current);
    if (replyToastResetTimerRef.current) clearTimeout(replyToastResetTimerRef.current);
  }, []);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const resizeTextarea = () => {
      textarea.style.height = "auto";
      const compactMobile = compactChispaMobileComposer && window.matchMedia("(max-width: 639px)").matches;
      const minHeight = compactMobile ? 38 : theme === "dark" ? 44 : 46;
      const maxHeight = theme === "dark" ? 144 : 240;
      textarea.style.height = Math.min(Math.max(textarea.scrollHeight, minHeight), maxHeight) + "px";
    };

    resizeTextarea();
    window.addEventListener("resize", resizeTextarea);
    return () => window.removeEventListener("resize", resizeTextarea);
  }, [body, theme, compactChispaMobileComposer]);

  useEffect(() => {
    const textarea = replyInputRef.current;
    if (!textarea) return;
    textarea.style.height = "40px";
    const maxHeight = 118;
    textarea.style.height = Math.min(Math.max(textarea.scrollHeight, 40), maxHeight) + "px";
  }, [replyBody, replyingTo, theme]);

  useEffect(() => {
    function handleOutsidePointer(event: PointerEvent) {
      const target = event.target as Node;
      if (emojiPickerOpen && !emojiPickerRef.current?.contains(target)) setEmojiPickerOpen(false);
      if (replyEmojiPickerOpen && !replyEmojiPickerRef.current?.contains(target)) setReplyEmojiPickerOpen(false);
      if (openMenuId && !menuRef.current?.contains(target)) setOpenMenuId(null);
    }
    document.addEventListener("pointerdown", handleOutsidePointer);
    return () => document.removeEventListener("pointerdown", handleOutsidePointer);
  }, [emojiPickerOpen, replyEmojiPickerOpen, openMenuId]);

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
    .sort((a, b) => {
      const byDate = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (!showSorting) {
        const pinDifference = Number(b.is_pinned) - Number(a.is_pinned);
        return pinDifference || byDate;
      }
      if (sortMode === "featured") {
        const pinDifference = Number(b.is_pinned) - Number(a.is_pinned);
        if (pinDifference !== 0) return pinDifference;
        const aLikes = reactionStats.get(a.id)?.likes ?? 0;
        const bLikes = reactionStats.get(b.id)?.likes ?? 0;
        if (bLikes !== aLikes) return bLikes - aLikes;
      }
      return byDate;
    }),
  [comments, reactionStats, sortMode, showSorting]);

  async function insertComment(parentId: string | null, text: string) {
    const message = text.trim().slice(0, 500);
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
    void loadComments(false);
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
      setReplySuccessToast(true);
      if (replyToastResetTimerRef.current) clearTimeout(replyToastResetTimerRef.current);
      replyToastResetTimerRef.current = setTimeout(() => setReplySuccessToast(false), 1800);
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
    const next = (body.slice(0, start) + emoji + body.slice(end)).slice(0, 500);
    setBody(next);
    setEmojiPickerOpen(false);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      const cursor = Math.min(start + emoji.length, 500);
      textareaRef.current?.setSelectionRange(cursor, cursor);
    });
  }

  function insertReplyEmoji(emoji: string) {
    const input = replyInputRef.current;
    const start = input?.selectionStart ?? replyBody.length;
    const end = input?.selectionEnd ?? replyBody.length;
    const next = (replyBody.slice(0, start) + emoji + replyBody.slice(end)).slice(0, 500);
    setReplyBody(next);
    setReplyEmojiPickerOpen(false);
    requestAnimationFrame(() => {
      const activeInput = replyInputRef.current;
      activeInput?.focus();
      const cursor = Math.min(start + emoji.length, 500);
      activeInput?.setSelectionRange(cursor, cursor);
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
    setEditingBody((current) => (current + emoji).slice(0, 500));
    setEditEmojiOpen(false);
  }

  async function editComment(comment: CommentRow) {
    const nextBody = editingBody.trim().slice(0, 500);
    const originalBody = comment.body.trim().slice(0, 500);
    if (!nextBody || editSaving) return;

    // Saving an unchanged comment is a no-op: do not call the RPC or set edited_at.
    if (nextBody === originalBody) {
      setEditingId(null);
      setEditingBody("");
      setEditEmojiOpen(false);
      setError("");
      return;
    }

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
    setComments((current) => current
      .map((item) => ({
        ...item,
        is_pinned: item.id === comment.id ? pinned : pinned ? false : item.is_pinned,
      }))
      .sort((left, right) =>
        Number(right.is_pinned) - Number(left.is_pinned)
        || new Date(left.created_at).getTime() - new Date(right.created_at).getTime(),
      ));
  }

  function avatarFor(id: string, name: string, size = "size-10") {
    const src = avatarUrls.get(id) || "/avatars/default-user.png";
    return (
      <img
        src={src}
        alt={"Foto de perfil de " + name}
        loading="lazy"
        decoding="async"
        onError={(event) => {
          event.currentTarget.onerror = null;
          event.currentTarget.src = "/avatars/default-user.png";
        }}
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

  function renderComment(comment: CommentRow, depth = 0, forceExpanded = false): ReactNode {
    const name = names.get(comment.user_id) ?? (comment.user_id === userId ? "Tú" : "Estudiante PeakScore");
    const handle = handles.get(comment.user_id);
    const label = handle ? "@" + handle : name;
    const canEdit = comment.user_id === userId;
    const canManage = userId === creatorId;
    const children = childrenByParent.get(comment.id) ?? [];
    const descendants = collectDescendants(comment.id);
    // "Responder" expands the thread when opened, but must not lock it open:
    // the explicit collapse control always wins over the reply composer state.
    const expanded = forceExpanded || expandedReplyIds.has(comment.id);
    const stats = reactionStats.get(comment.id) ?? { likes: 0, dislikes: 0, reaction: null };
    const atMaxDepth = depth >= 3;
    const likeActive = stats.reaction === "like";
    const dislikeActive = stats.reaction === "dislike";

    return (
      <div key={comment.id} className={depth === 1 ? "ml-11 sm:ml-[52px]" : ""}>
        <article className={"relative " + (theme === "dark" ? "py-[5px] " : "py-4 ") + (replyingTo === comment.id && replyEmojiPickerOpen ? "z-[70]" : openMenuId === comment.id ? "z-50" : "z-0")}>
          <div className="flex items-start gap-3">
            {avatarFor(comment.user_id, name, depth > 0 ? "size-8" : "size-10")}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-x-[5px] gap-y-1">
                  <span className="truncate text-xs font-bold text-[#222]">{label}</span>
                  {comment.edited_at && <span className="shrink-0 text-[10px] font-medium text-[#888]">(editado)</span>}
                  {comment.is_pinned && <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-[#d5b65d]"><Pin className="h-3 w-3 fill-black stroke-white" strokeWidth={1.8} />Fijado</span>}
                  {theme !== "dark" && <span className="ml-1 text-[10px] text-[#858585]">{relativeTime(comment.created_at)}</span>}
                </div>
                {(canEdit || canManage) && (
                  <div className="relative z-[60] shrink-0" ref={openMenuId === comment.id ? menuRef : undefined}>
                    <button type="button" aria-label="Más opciones del comentario"
                      aria-expanded={openMenuId === comment.id}
                      onClick={() => setOpenMenuId((current) => current === comment.id ? null : comment.id)}
                      className={"creator-comment-options-trigger flex size-8 items-center justify-center rounded-full transition-colors " + (theme === "dark" ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-[#777] hover:bg-[#eeeeee] hover:text-[#111]")}>
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {openMenuId === comment.id && (
                      <div className={"creator-comment-options-menu absolute right-0 top-8 z-[100] min-w-[184px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border p-1 shadow-[0_12px_32px_rgba(0,0,0,.5)] " + (theme === "dark" ? "border-white/10 bg-[#202020]" : "border-[#dedede] bg-white")}>
                        {canEdit && (
                          <button type="button" onClick={() => { setEditingId(comment.id); setEditingBody(comment.body); setEditEmojiOpen(false); setOpenMenuId(null); }}
                            className="creator-comment-menu-item flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#333] hover:bg-[#f1f1f1]">
                            <Pencil className="h-3.5 w-3.5" /> <span className="creator-comment-menu-label">Editar</span>
                          </button>
                        )}
                        {canManage && !comment.parent_id && (
                          <button type="button" onClick={() => void pinComment(comment)}
                            className="creator-comment-menu-item flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-[#333] hover:bg-[#f1f1f1]">
                            {comment.is_pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                            {<span className="creator-comment-menu-label">{comment.is_pinned ? "Quitar fijado" : "Fijar comentario"}</span>}
                          </button>
                        )}
                        <button type="button" onClick={() => void deleteComment(comment)}
                          className={"creator-comment-menu-item creator-comment-delete-option flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold " + (theme === "dark" ? "text-[#ff9aa2]" : "text-[#a23d3d] hover:bg-[#fff1f1]")}>
                          <Trash2 className="h-3.5 w-3.5" /> <span className="creator-comment-menu-label">{canEdit ? "Eliminar" : "Eliminar del vídeo"}</span>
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
                    onChange={(event) => setEditingBody(event.target.value.slice(0, 500))}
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
                    maxLength={500}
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
                            <span className="creator-comment-reaction-icon">
                              <ThumbsUp className={"h-4 w-4 transition-none " + (likeActive ? "fill-[#111111] stroke-[#111111]" : "fill-transparent stroke-[#666666]")} strokeWidth={1.8} />
                            </span>
                            <span key={"edit-comment-like-count-" + stats.likes} className="tabular-nums">{formatSocialCount(stats.likes)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCommentReaction(comment.id, "dislike")}
                            aria-label="No me gusta este comentario"
                            aria-pressed={dislikeActive}
                            className={"creator-comment-reaction-button inline-flex h-8 items-center gap-1 rounded-full px-2 text-[11px] font-semibold " + (dislikeActive ? "text-[#111] font-extrabold" : "text-[#666]")}
                          >
                            <span className="creator-comment-reaction-icon">
                              <ThumbsDown className={"h-4 w-4 transition-none " + (dislikeActive ? "fill-[#111111] stroke-[#111111]" : "fill-transparent stroke-[#666666]")} strokeWidth={1.8} />
                            </span>
                            <span key={"edit-comment-dislike-count-" + stats.dislikes} className="tabular-nums">{formatSocialCount(stats.dislikes)}</span>
                          </button>
                        </>
                      )}
                    </div>
                    <div className="relative flex items-center gap-1.5">
                      {editEmojiOpen && (
                        <div className="ps-chispa-comment-emoji-popover absolute bottom-full right-0 z-30 mb-0" data-theme={theme}>
                          {<QuickReactionButtons onSelect={appendEditEmoji} />}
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
                      <button type="button" disabled={!editingBody.trim() || editingBody.trim().slice(0, 500) === comment.body.trim().slice(0, 500) || editSaving} onClick={() => void editComment(comment)}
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
                    <div className="ps-chispa-comment-meta flex min-w-0 items-center gap-3 text-[10px] font-medium text-white/45">
                      <span>{relativeTime(comment.created_at)}</span>
                      {!atMaxDepth && (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingTo((current) => current === comment.id ? null : comment.id);
                            setReplyBody("");
                            setReplyEmojiPickerOpen(false);
                            setExpandedReplyIds((current) => new Set(current).add(comment.id));
                          }}
                          className="ps-chispa-comment-meta-reply inline-flex h-7 items-center bg-transparent px-0 text-[11px] font-semibold text-white/75 transition-colors hover:text-white"
                        >
                          Responder
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCommentReaction(comment.id, "like")}
                      aria-label="Me gusta este comentario"
                      aria-pressed={likeActive}
                      className="relative -top-[3px] inline-flex h-7 shrink-0 items-center gap-1 bg-transparent px-0 text-[11px] text-white/65"
                    >
                      <span className="inline-flex">
                        <Heart className={"size-[17px] " + (likeActive ? "fill-[#ff4f79] stroke-[#ff4f79]" : "fill-transparent stroke-white/65")} strokeWidth={1.8} />
                      </span>
                      <span className="tabular-nums">{formatSocialCount(stats.likes)}</span>
                    </button>
                  </div>
                ) : (
                  
                                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                    <button type="button" onClick={() => toggleCommentReaction(comment.id, "like")}
                                      aria-label="Me gusta este comentario" aria-pressed={likeActive}
                                      className={"creator-comment-reaction-button inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold " + (likeActive ? "text-[#111] font-extrabold" : "text-[#666]")}>
                                      <span className="creator-comment-reaction-icon">
                                        <ThumbsUp
                                          className={"h-4 w-4 transition-none " +
                                            (likeActive ? "fill-[#111111] stroke-[#111111]" : "fill-transparent stroke-[#666666]")}
                                          strokeWidth={1.8}
                                        />
                                      </span>
                                      <span key={"comment-like-count-" + stats.likes} className="tabular-nums">{formatSocialCount(stats.likes)}</span>
                                    </button>
                                    <button type="button" onClick={() => toggleCommentReaction(comment.id, "dislike")}
                                      aria-label="No me gusta este comentario" aria-pressed={dislikeActive}
                                      className={"creator-comment-reaction-button inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold " + (dislikeActive ? "text-[#111] font-extrabold" : "text-[#666]")}>
                                      <span className="creator-comment-reaction-icon">
                                        <ThumbsDown
                                          className={"h-4 w-4 transition-none " +
                                            (dislikeActive ? "fill-[#111111] stroke-[#111111]" : "fill-transparent stroke-[#666666]")}
                                          strokeWidth={1.8}
                                        />
                                      </span>
                                      <span key={"comment-dislike-count-" + stats.dislikes} className="tabular-nums">{formatSocialCount(stats.dislikes)}</span>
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
                    className="ps-chispa-reply-form mt-2 flex min-w-0 items-start gap-1.5"
                    onSubmit={(event) => { event.preventDefault(); void submitReply(comment.id); }}
                  >
                    {avatarFor(userId, "Tu perfil", "size-8")}
                    <div ref={replyEmojiPickerRef} className="ps-chispa-reply-input-shell relative flex h-11 min-w-0 flex-1 items-center">
                      {replyEmojiPickerOpen && (
                        <div className="ps-chispa-comment-emoji-popover absolute bottom-full right-0 z-[100] mb-0" data-theme="dark">
                          {<QuickReactionButtons onSelect={insertReplyEmoji} />}
                        </div>
                      )}
                      <textarea
                        ref={replyInputRef}
                        autoFocus
                        rows={1}
                        value={replyBody}
                        onChange={(event) => setReplyBody(event.target.value.slice(0, 500))}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" && !event.shiftKey) {
                            event.preventDefault();
                            void submitReply(comment.id);
                          }
                        }}
                        maxLength={500}
                        placeholder="Añade una respuesta..."
                        aria-label="Añade una respuesta"
                        className="ps-chispa-reply-text-input"
                      />
                      <button
                        type="button"
                        onPointerDown={(event) => event.preventDefault()}
                        onClick={() => setReplyEmojiPickerOpen((open) => !open)}
                        aria-expanded={replyEmojiPickerOpen}
                        aria-label="Insertar emoji en la respuesta"
                        className={"ps-chispa-comment-emoji-button " + (replyEmojiPickerOpen ? "is-open" : "")}
                        style={{ position: "absolute", right: "13px", bottom: "12px", top: "auto", transform: "none" }}
                      >
                        <Smile className="size-[17px]" />
                      </button>
                    </div>
                    <ChispaSendCommentButton
                      disabled={!replyBody.trim() || !userId}
                      sending={replySending}
                      sent={replySentId === comment.id}
                    />
                  </form>
                ) : (
                  <form className="mt-3 flex items-start gap-2" onSubmit={(event) => { event.preventDefault(); void submitReply(comment.id); }}>
                    {avatarFor(userId, "Tu perfil", "size-7")}
                    <div className="min-w-0 flex-1">
                      <textarea ref={replyInputRef} autoFocus value={replyBody} onChange={(event) => setReplyBody(event.target.value.slice(0, 500))}
                        maxLength={500} rows={1} placeholder="Escribe tu respuesta..."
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
          </div>
        </article>

        {descendants.length > 0 && (
          <div className="pb-1">
            {expanded
              ? children.map((child) => renderComment(child, depth + 1, true))
              : null}
            {!forceExpanded && (
              <button type="button" onClick={() => toggleReplies(comment.id)}
                aria-expanded={expanded}
                className={"mt-1 inline-flex items-center gap-2 rounded-full py-1.5 pr-3 text-[11px] font-bold text-white/65 transition-colors hover:bg-white/5 hover:text-white " + (depth === 0 ? "ml-11 sm:ml-[52px]" : "")}>
                {expanded
                  ? "Contraer respuestas"
                  : "Ver " + descendants.length + (descendants.length === 1 ? " respuesta" : " respuestas")}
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
      className={"creator-comments-panel min-w-0 bg-transparent opacity-100 " + (theme === "dark" ? "creator-comments-panel-dark flex h-full min-h-0 flex-col text-white " + (compactChispaMobileComposer ? "creator-comments-panel-dark-chispa-feed " : "") + (showSorting ? "creator-comments-panel-dark-sorting" : "") : "mt-6 text-[#111111]")}
    >
      <div className={(theme === "dark" ? "mb-2 " : "mb-4 ") + "flex items-center justify-between gap-3 " + (theme === "dark" ? showSorting ? "flex-wrap" : "hidden" : showSorting ? "w-full" : "justify-end")}>
        {showSorting && theme === "dark" && (
          <div className="flex items-center gap-2" role="tablist" aria-label="Ordenar comentarios">
            <button
              type="button"
              role="tab"
              aria-selected={sortMode === "featured"}
              onClick={() => setSortMode("featured")}
              className={"rounded-full px-3.5 py-2 text-[12px] font-bold transition-colors " + (sortMode === "featured" ? "bg-white text-[#111111]" : "bg-[#292929] text-white hover:bg-[#353535]")}
            >
              Destacados
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sortMode === "recent"}
              onClick={() => setSortMode("recent")}
              className={"rounded-full px-3.5 py-2 text-[12px] font-bold transition-colors " + (sortMode === "recent" ? "bg-white text-[#111111]" : "bg-[#292929] text-white hover:bg-[#353535]")}
            >
              Más recientes
            </button>
          </div>
        )}
        {showSorting && theme === "light" && (
          <>
            <h2 className="text-[20px] font-extrabold tracking-tight text-[#202020]">
              {formatSocialCount(commentCount)} {commentCount === 1 ? "comentario" : "comentarios"}
            </h2>
            {showDesktopSortControl && (
            <button
              type="button"
              onClick={() => setSortMode((current) => current === "featured" ? "recent" : "featured")}
              aria-label={"Ordenar comentarios. Orden actual: " + (sortMode === "featured" ? "Destacados" : "Más recientes")}
              className="inline-flex items-center gap-2 rounded-full px-2.5 py-2 text-[13px] font-semibold text-[#333] transition-colors hover:bg-[#f0f0f0]"
            >
              <span aria-hidden="true" className="inline-flex w-4 flex-col gap-[3px]">
                <span className="h-[2px] w-4 rounded-full bg-current" />
                <span className="h-[2px] w-3 rounded-full bg-current" />
                <span className="h-[2px] w-2 rounded-full bg-current" />
              </span>
              Ordenar por
            </button>
            )}
          </>
        )}
        {!(showSorting && theme === "light") && (
          <span className={"text-[11px] font-semibold tabular-nums " + (theme === "dark" ? "text-white/60" : "text-[#777]")}>
            {formatSocialCount(commentCount)} {commentCount === 1 ? "comentario" : "comentarios"}
          </span>
        )}
      </div>

      {theme === "dark" ? (
        <div className="ps-chispa-comment-composer flex items-center gap-2">
          {avatarFor(userId, "Tu perfil", "size-9")}
          <form onSubmit={submitComment} className="ps-chispa-comment-form flex min-w-0 flex-1 items-center gap-1.5">
            <div className="ps-chispa-comment-input-shell relative flex min-w-0 flex-1 items-center" ref={emojiPickerRef}>
              {emojiPickerOpen && (
                <div className="ps-chispa-comment-emoji-popover absolute bottom-full right-0 z-30 mb-0" data-theme="dark">
                  {<QuickReactionButtons onSelect={insertEmoji} />}
                </div>
              )}
              <textarea
                ref={textareaRef}
                id={"creator-content-comment-" + contentId}
                value={body}
                onChange={(event) => setBody(event.target.value.slice(0, 500))}
                maxLength={500}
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
            value={body} onChange={(event) => setBody(event.target.value.slice(0, 500))}
            maxLength={500} rows={1} placeholder="Añade un comentario..." aria-label="Añade un comentario"
            className="block min-h-[46px] max-h-[240px] w-full resize-none overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-0 border-b border-transparent bg-transparent px-0 py-3 text-sm leading-6 text-[#222] outline-none placeholder:text-[#929292] transition-colors focus:border-[#777]" />

          {composerActive && (
          <div className="relative mt-2 flex min-h-9 items-center justify-end gap-2" ref={emojiPickerRef}>
            {emojiPickerOpen && (
              <div className="ps-chispa-comment-emoji-popover absolute bottom-full right-0 z-30 mb-0" data-theme="light">
                {<QuickReactionButtons onSelect={insertEmoji} />}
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

      {replySuccessToast && (
        <div className="ps-chispa-reply-success-toast" role="status" aria-live="polite">
          <CheckCircle2 className="size-5 shrink-0" strokeWidth={2.2} />
          <span>Respuesta enviada</span>
        </div>
      )}

      {commentToDelete && (
        <div
          className={"fixed inset-0 z-[100] flex items-center justify-center px-4 py-6 backdrop-blur-[2px] " + (theme === "dark" ? "bg-black/75" : "bg-black/35")}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingComment) setCommentToDelete(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-comment-title"
            aria-describedby="delete-comment-description"
            className={"creator-comment-delete-dialog relative w-full max-w-[540px] rounded-[22px] border px-4 pb-5 pt-6 shadow-[0_24px_80px_rgba(0,0,0,.55)] sm:px-7 sm:pb-6 sm:pt-7 " + (theme === "dark" ? "border-white/10 bg-[#202020] text-white" : "border-transparent bg-white text-[#202124]")}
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

            <h2 id="delete-comment-title" className={"max-w-[450px] pr-7 text-[21px] font-extrabold leading-[1.2] tracking-[-.025em] sm:text-[25px] " + (theme === "dark" ? "text-white" : "text-[#202124]")}>
              {commentToDelete.user_id === userId
                ? "¿De verdad quieres eliminar tu comentario?"
                : "¿Eliminar este comentario del vídeo?"}
            </h2>
            <p id="delete-comment-description" className={"mt-3 max-w-[460px] text-[13px] leading-5 sm:text-[15px] sm:leading-6 " + (theme === "dark" ? "text-white/65" : "text-[#777b80]")}>
              Esto eliminará el comentario y sus respuestas. No podrás recuperarlo después.
            </p>

            <div className="mt-5 flex flex-col items-stretch justify-end gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-3">
              <button
                type="button"
                disabled={deletingComment}
                onClick={() => void confirmDeleteComment()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#ff5360] px-5 text-[13px] font-extrabold text-white shadow-[0_8px_18px_rgba(255,83,96,.18)] transition hover:bg-[#ef4653] disabled:cursor-not-allowed disabled:opacity-65 sm:min-w-[170px] sm:text-[14px]"
                style={{ color: "#ffffff", WebkitTextFillColor: "#ffffff" }}
              >
                {deletingComment ? <LoaderCircle className="size-5 animate-spin" /> : null}
                <span className="creator-comment-menu-label">{deletingComment ? "Eliminando..." : "Borrar comentario"}</span>
              </button>
              <button
                type="button"
                disabled={deletingComment}
                onClick={() => setCommentToDelete(null)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#12aee0] px-5 text-[13px] font-extrabold text-white shadow-[0_8px_18px_rgba(18,174,224,.18)] transition hover:bg-[#079dcc] disabled:cursor-not-allowed disabled:opacity-55 sm:min-w-[140px] sm:text-[14px]"
                style={{ color: "#ffffff", WebkitTextFillColor: "#ffffff" }}
              >
                <span className="creator-comment-menu-label">Cancelar</span>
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
        .creator-comments-panel-dark-sorting > .mb-2 {
          display: flex;
          flex: 0 0 auto;
        }
        .creator-comments-panel-dark > .ps-chispa-comment-composer {
          order: 3;
          flex: 0 0 auto;
          margin-top: auto;
          padding: 12px 0 4px;
          background: #101010;
          border: 0 !important;
          border-top: 0 !important;
          box-shadow: none !important;
        }
        .creator-comments-panel-dark > .mt-2,
        .creator-comments-panel-dark > [role="status"] {
          order: 2;
          min-height: 0;
          flex: 1 1 auto;
          overflow-y: auto;
          overflow-x: hidden;
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
          overscroll-behavior: contain;
          border: 0 !important;
          box-shadow: none !important;
        }
        .creator-comments-panel-dark > .mt-2::-webkit-scrollbar,
        .creator-comments-panel-dark > .mt-2::-webkit-scrollbar-track,
        .creator-comments-panel-dark > .mt-2::-webkit-scrollbar-thumb,
        .creator-comments-panel-dark > [role="status"]::-webkit-scrollbar {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
          background: transparent !important;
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
          background: transparent !important;
          transform: none !important;
          transition: background-color .18s ease, color .18s ease;
        }
        .creator-comments-panel-dark .creator-comment-options-menu .creator-comment-menu-item:hover,
        .creator-comments-panel-dark .creator-comment-options-menu .creator-comment-menu-item:focus-visible {
          background: #2b3034 !important;
          color: #ffffff !important;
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
        :global(.ps-chispa-send-button) {
          --primary: #4f46e5; --neutral-1: #ffffff; --neutral-2: #f3f4f6; --radius: 12px;
          width: 80px; min-width: 80px; max-width: 80px; height: 40px; min-height: 40px; max-height: 40px;
          padding: 0 7px; display: flex; flex: 0 0 80px; align-items: center; justify-content: center;
          position: relative; cursor: pointer; border: 0; border-radius: var(--radius);
          background: linear-gradient(var(--neutral-1),var(--neutral-2)); color: #111111 !important;
          -webkit-text-fill-color: #111111 !important; text-shadow: 0 1px 1px rgba(0,0,0,.2);
          box-shadow: 0 1px 1px rgba(255,255,255,.4), 0 7px 14px rgba(0,0,0,.15), 0 2px 5px rgba(0,0,0,.1);
          font-family: Inter,system-ui,sans-serif; font-size: 10px; font-style: normal; font-weight: 700;
          letter-spacing: -.2px; line-height: 1; transition: all .4s cubic-bezier(.175,.885,.32,1.275);
          opacity: 1 !important;
        }
        :global(.ps-chispa-send-button:hover:not(:disabled)) {
          transform: translateY(-1px) scale(1.02);
          box-shadow: 0 2px 2px rgba(255,255,255,.4), 0 10px 18px rgba(0,0,0,.18), 0 4px 7px rgba(0,0,0,.1);
        }
        :global(.ps-chispa-send-button:active:not(:disabled)) {
          transform: scale(1);
          box-shadow: 0 0 1px 2px rgba(255,255,255,.3), 0 5px 2px -3px rgba(0,0,0,.2);
        }
        :global(.ps-chispa-send-button:disabled) { cursor: not-allowed; opacity: 1 !important; }
        :global(.ps-chispa-send-button)::after {
          content: ""; position: absolute; inset: 0; border-radius: var(--radius); border: 2px solid transparent;
          background: linear-gradient(var(--neutral-1),var(--neutral-2)) padding-box, linear-gradient(to bottom,rgba(0,0,0,.1),rgba(0,0,0,.45)) border-box;
          z-index: 0; transition: all .4s ease; pointer-events: none;
        }
        :global(.ps-chispa-send-button:hover:not(:disabled))::after {
          transform: scale(1.05,1.1); box-shadow: inset 0 -1px 3px 0 #fff;
        }
        :global(.ps-chispa-send-button)::before {
          content: ""; inset: 4px; position: absolute; background: linear-gradient(to top,var(--neutral-1),var(--neutral-2));
          border-radius: 30px; filter: blur(.5px); z-index: 2; pointer-events: none;
        }
        :global(.ps-chispa-send-outline) {
          position: absolute; border-radius: inherit; overflow: hidden; z-index: 1; opacity: 0;
          transition: opacity .4s ease; inset: -2px -3.5px; pointer-events: none;
        }
        :global(.ps-chispa-send-outline)::before {
          content: ""; position: absolute; inset: -100%;
          background: conic-gradient(from 180deg,transparent 60%,var(--primary) 85%,transparent 100%);
          animation: ps-chispa-send-spin 2.5s linear infinite; animation-play-state: paused; opacity: .7;
        }
        @keyframes ps-chispa-send-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        :global(.ps-chispa-send-button:hover:not(:disabled) .ps-chispa-send-outline) { opacity: 1; }
        :global(.ps-chispa-send-button:hover:not(:disabled) .ps-chispa-send-outline::before) { animation-play-state: running; }
        :global(.ps-chispa-send-state) {
          padding-left: 21px; z-index: 3; display: flex; position: relative; align-items: center;
          white-space: nowrap; color: #111111 !important;
        }
        :global(.ps-chispa-send-state p) {
          display: flex; align-items: center; justify-content: center; margin: 0; padding: 0;
          color: #111111 !important; -webkit-text-fill-color: #111111 !important;
        }
        :global(.ps-chispa-send-state p span) {
          display: block; opacity: 0; color: #111111 !important; -webkit-text-fill-color: #111111 !important;
          animation: ps-chispa-send-slide-down .8s ease forwards calc(var(--i) * .03s);
        }
        :global(.ps-chispa-send-state--default p span:nth-child(1)) { --i: 0; }
        :global(.ps-chispa-send-state--default p span:nth-child(2)) { --i: 1; }
        :global(.ps-chispa-send-state--default p span:nth-child(3)) { --i: 2; }
        :global(.ps-chispa-send-state--default p span:nth-child(4)) { --i: 3; }
        :global(.ps-chispa-send-state--default p span:nth-child(5)) { --i: 4; }
        :global(.ps-chispa-send-state--default p span:nth-child(6)) { --i: 5; }
        :global(.ps-chispa-send-state--sent p span:nth-child(1)) { --i: 0; }
        :global(.ps-chispa-send-state--sent p span:nth-child(2)) { --i: 1; }
        :global(.ps-chispa-send-state--sent p span:nth-child(3)) { --i: 2; }
        :global(.ps-chispa-send-state--sent p span:nth-child(4)) { --i: 3; }
        :global(.ps-chispa-send-state--sent p span:nth-child(5)) { --i: 4; }
        :global(.ps-chispa-send-state--sent p span:nth-child(6)) { --i: 5; }
        :global(.ps-chispa-send-state--sent p span:nth-child(7)) { --i: 6; }
        :global(.ps-chispa-send-state--sent p span:nth-child(8)) { --i: 7; }
        :global(.ps-chispa-send-state--sent p span:nth-child(9)) { --i: 8; }
        :global(.ps-chispa-send-button:hover:not(:disabled) .ps-chispa-send-state--default p span) {
          opacity: 1; animation: ps-chispa-send-wave .5s ease forwards calc(var(--i) * .02s);
        }
        :global(.ps-chispa-send-button:focus-visible .ps-chispa-send-state--default p span),
        :global(.ps-chispa-send-button.is-sending .ps-chispa-send-state--default p span) {
          opacity: 1; animation: ps-chispa-send-disappear .6s ease forwards calc(var(--i) * .03s);
        }
        @keyframes ps-chispa-send-wave {
          30% { opacity: 1; transform: translateY(4px) rotate(0); }
          50% { opacity: 1; transform: translateY(-4px) rotate(0); color: var(--primary); -webkit-text-fill-color: var(--primary) !important; }
          100% { opacity: 1; transform: translateY(0) rotate(0); color: #111111; -webkit-text-fill-color: #111111 !important; }
        }
        @keyframes ps-chispa-send-slide-down {
          0% { opacity: 0; transform: translateY(-20px) translateX(5px) rotate(-90deg); color: var(--primary); -webkit-text-fill-color: var(--primary) !important; filter: blur(5px); }
          30% { opacity: 1; transform: translateY(4px) rotate(0); color: #111111; -webkit-text-fill-color: #111111 !important; filter: blur(0); }
          50% { opacity: 1; transform: translateY(-3px) rotate(0); }
          100% { opacity: 1; transform: translateY(0) rotate(0); }
        }
        @keyframes ps-chispa-send-disappear {
          from { opacity: 1; }
          to { opacity: 0; transform: translateX(5px) translateY(20px); color: var(--primary); filter: blur(5px); }
        }
        :global(.ps-chispa-send-icon) {
          position: absolute; left: 0; top: 0; bottom: 0; margin: auto; width: 15px; height: 15px;
          transform: scale(1.15); transition: all .3s ease; display: flex; align-items: center; justify-content: center;
          color: #111111 !important;
        }
        :global(.ps-chispa-send-icon svg) { width: 15px; height: 15px; overflow: visible; }
        :global(.ps-chispa-send-button:hover:not(:disabled) .ps-chispa-send-state--default .ps-chispa-send-icon) { transform: rotate(45deg) scale(1.15); }
        :global(.ps-chispa-send-state--default .ps-chispa-send-icon)::before {
          content: ""; position: absolute; top: 50%; height: 2px; width: 0; left: -5px;
          background: linear-gradient(to right,transparent,rgba(0,0,0,.5));
        }
        :global(.ps-chispa-send-button.is-sending .ps-chispa-send-state--default .ps-chispa-send-icon)::before,
        :global(.ps-chispa-send-button.is-sent .ps-chispa-send-state--default .ps-chispa-send-icon)::before { animation: ps-chispa-send-contrail .8s linear forwards; }
        @keyframes ps-chispa-send-contrail {
          0% { width: 0; opacity: 1; } 8% { width: 7px; } 60% { opacity: .7; width: 40px; } 100% { opacity: 0; width: 80px; }
        }
        :global(.ps-chispa-send-state--default .ps-chispa-send-icon svg) { animation: ps-chispa-send-land .6s ease forwards; }
        :global(.ps-chispa-send-button.is-sending .ps-chispa-send-state--default .ps-chispa-send-icon svg),
        :global(.ps-chispa-send-button.is-sent .ps-chispa-send-state--default .ps-chispa-send-icon svg) { animation: ps-chispa-send-take-off .8s linear forwards; }
        :global(.ps-chispa-send-button.is-sent .ps-chispa-send-state--default .ps-chispa-send-icon) { transform: rotate(0) scale(1.15); }
        @keyframes ps-chispa-send-take-off {
          0% { opacity: 1; } 60% { opacity: 1; transform: translateX(36px) rotate(45deg) scale(2.2); }
          100% { opacity: 0; transform: translateX(80px) rotate(45deg) scale(0); }
        }
        @keyframes ps-chispa-send-land {
          0% { transform: translateX(-60px) translateY(30px) rotate(-50deg) scale(2); opacity: 0; filter: blur(3px); }
          100% { transform: translateX(0) translateY(0) rotate(0) scale(1); opacity: 1; filter: blur(0); }
        }
        :global(.ps-chispa-send-state--sent) { display: none; }
        :global(.ps-chispa-send-button.is-sent .ps-chispa-send-state--default) { position: absolute; }
        :global(.ps-chispa-send-button.is-sent .ps-chispa-send-state--default p span) {
          opacity: 0 !important;
          animation: none !important;
        }
        :global(.ps-chispa-send-button.is-sent .ps-chispa-send-state--sent) { display: flex; }
        :global(.ps-chispa-send-button.is-sent .ps-chispa-send-state--sent p span) {
          opacity: 0; animation: ps-chispa-send-slide-down .8s ease forwards calc(var(--i) * .1s);
        }
        :global(.ps-chispa-send-state--sent .ps-chispa-send-icon svg) { transform: scale(1.25); margin-right: 5px; }
        :global(.ps-chispa-send-button.is-sent .ps-chispa-send-state--sent .ps-chispa-send-icon svg) {
          opacity: 0; animation: ps-chispa-send-appear 1.2s ease forwards .64s;
        }
        @keyframes ps-chispa-send-appear {
          0% { opacity: 0; transform: scale(4) rotate(-40deg); color: var(--primary); filter: blur(4px); }
          30% { opacity: 1; transform: scale(.6); filter: blur(1px); }
          50% { opacity: 1; transform: scale(1.2); filter: blur(0); }
          100% { opacity: 1; transform: scale(1); }
        }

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
          min-height: 56px;
          border: 1px solid #3a3a3a;
          border-radius: 22px;
          background: #222222;
          display: flex;
          align-items: stretch;
          position: relative;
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
          min-height: 54px;
          max-height: 144px;
          width: 100%;
          resize: none;
          overflow-y: auto;
          padding: 15px 50px 14px 15px;
          border: 0 !important;
          outline: 0 !important;
          box-shadow: none !important;
          border-radius: 20px;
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
          right: 8px;
          top: 50%;
          bottom: auto;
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
          transform: translateY(-50%) scale(.9);
        }
        :global(.ps-chispa-comment-emoji-popover) {
          position: absolute;
          display: flex !important;
          align-items: center;
          justify-content: flex-start;
          gap: 3px;
          left: 0;
          right: auto;
          width: min(350px, 100%);
          max-width: 100%;
          height: 54px !important;
          min-height: 54px !important;
          max-height: 54px !important;
          box-sizing: border-box;
          padding: 8px 7px !important;
          overflow: visible;
          isolation: isolate;
          border: 1px solid #414141 !important;
          border-radius: 22px;
          background: #202020 !important;
          box-shadow: 0 12px 32px rgba(0,0,0,.58);
          opacity: 1 !important;
          backdrop-filter: none !important;
          transform: scaleX(1);
          transform-origin: center;
          transition: transform .3s ease;
          will-change: transform;
        }
        :global(.ps-chispa-comment-emoji-popover:hover) {
          transform: scaleX(1.05);
        }
        :global(.ps-chispa-comment-emoji-popover[data-theme="light"]) {
          border-color: #d7d2cd !important;
          background: #e8e4df !important;
          box-shadow: 0 10px 28px rgba(0,0,0,.16);
        }
        :global(.ps-chispa-comment-emoji-choice) {
          position: relative;
          display: inline-flex;
          flex: 1 1 0;
          min-width: 0;
          width: auto;
          height: 40px !important;
          min-height: 40px !important;
          max-height: 40px !important;
          align-items: center;
          justify-content: center;
          padding: 0 !important;
          margin: 0 !important;
          line-height: 1 !important;
          border: 0;
          border-radius: 0;
          background: transparent !important;
          box-shadow: none !important;
          color: #ffffff !important;
          font-size: 20px;
          line-height: 1;
          cursor: pointer;
          transition: transform .3s ease;
        }
        :global(.ps-chispa-comment-emoji-popover[data-theme="light"] .ps-chispa-comment-emoji-choice) {
          background: transparent !important;
          box-shadow: none !important;
          color: #191818 !important;
        }
        /* Keep the button's hit area stationary. Only the emoji artwork lifts,
           so the cursor can move just below the artwork without losing hover. */
        :global(.ps-chispa-comment-emoji-choice) {
          transform: none !important;
          overflow: visible;
        }
        :global(.ps-chispa-comment-emoji-choice > span) {
          display: inline-block;
          transform: translateY(0) scale(1);
          transform-origin: center;
          transition: transform .3s ease;
          pointer-events: none;
          will-change: transform;
        }
        :global(.ps-chispa-comment-emoji-choice:hover),
        :global(.ps-chispa-comment-emoji-choice:focus-visible) {
          z-index: 4;
          background: transparent !important;
          box-shadow: none !important;
          transform: none !important;
        }
        :global(.ps-chispa-comment-emoji-choice:hover > span),
        :global(.ps-chispa-comment-emoji-choice:focus-visible > span) {
          transform: translateY(-20px) scale(1.25);
        }
        :global(.ps-chispa-comment-emoji-popover[data-theme="light"] .ps-chispa-comment-emoji-choice:hover),
        :global(.ps-chispa-comment-emoji-popover[data-theme="light"] .ps-chispa-comment-emoji-choice:focus-visible) {
          background: transparent !important;
          box-shadow: none !important;
        }
        @media (max-width: 420px) {
          :global(.ps-chispa-comment-emoji-popover) {
            gap: 3px;
            height: 54px !important;
            min-height: 54px !important;
            max-height: 54px !important;
            padding: 8px 7px !important;
          }
          :global(.ps-chispa-comment-emoji-choice) {
            flex-basis: 34px;
            width: 34px;
            height: 34px !important;
            min-height: 34px !important;
            max-height: 34px !important;
            font-size: 19px;
          }
        }
        .ps-chispa-reply-success-toast {
          position: fixed;
          left: 50%;
          top: 50%;
          z-index: 120;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          padding: 14px 20px;
          border: 1px solid rgba(255,255,255,.1);
          border-radius: 14px;
          background: #3b3b3b;
          color: #ffffff !important;
          box-shadow: 0 16px 48px rgba(0,0,0,.4);
          font-size: 14px;
          font-weight: 700;
          pointer-events: none;
          transform: translate(-50%, -50%);
          animation: ps-chispa-reply-toast 1.8s ease both;
        }
        @keyframes ps-chispa-reply-toast {
          0% { opacity: 0; transform: translate(-50%, calc(-50% + 8px)) scale(.97); }
          12%, 78% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
          100% { opacity: 0; transform: translate(-50%, calc(-50% - 4px)) scale(.99); }
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-chispa-reply-success-toast { animation: none; }
          :global(.ps-chispa-comment-emoji-choice),
          :global(.ps-chispa-comment-emoji-choice > span) {
            transition: none !important;
          }
          :global(.ps-chispa-comment-emoji-choice:hover),
          :global(.ps-chispa-comment-emoji-choice:focus-visible) {
            transform: none !important;
          }
          :global(.ps-chispa-comment-emoji-choice:hover > span),
          :global(.ps-chispa-comment-emoji-choice:focus-visible > span) {
            transform: none !important;
          }
        }

        .creator-comments-panel-dark > .ps-chispa-comment-composer {
          border-top: 0 !important;
          padding-top: 10px;
        }

        .creator-comments-panel-dark .creator-comment-options-menu {
          border-radius: 12px;
          box-shadow: 0 12px 32px rgba(0,0,0,.6);
        }

        .creator-comment-options-trigger {
          transition: background-color .18s ease, color .18s ease, transform .18s cubic-bezier(.2,.8,.2,1);
          transform-origin: center;
        }
        .creator-comment-options-trigger:hover { transform: rotate(5deg) scale(1.08); }
        .creator-comment-options-trigger:active { transform: scale(.92); }
        .creator-comment-menu-label {
          display: inline-block;
          transform: none;
          transition: color .18s ease, transform .18s ease;
        }
        .creator-comment-options-menu .creator-comment-menu-item {
          position: relative;
          transform: translateX(0);
          transition: background-color .18s ease, color .18s ease, transform .18s ease;
        }
        .creator-comment-options-menu .creator-comment-menu-item:hover,
        .creator-comment-options-menu .creator-comment-menu-item:focus-visible {
          transform: translateX(3px) !important;
        }
        .creator-comment-options-menu .creator-comment-menu-item:active {
          transform: translateX(1px) scale(.98) !important;
        }
        .creator-comment-options-menu .creator-comment-menu-item svg { transition: transform .18s ease; }
        .creator-comment-options-menu .creator-comment-menu-item:hover svg { transform: rotate(-5deg) scale(1.12); }
        .creator-comments-panel-dark .creator-comment-options-menu .creator-comment-menu-item:hover,
        .creator-comments-panel-dark .creator-comment-options-menu .creator-comment-menu-item:focus-visible {
          transform: translateX(3px) !important;
        }
        .creator-comments-panel-dark .creator-comment-options-menu .creator-comment-menu-item:active {
          transform: translateX(1px) scale(.98) !important;
        }
        .creator-comments-panel-dark .creator-comment-options-menu .creator-comment-menu-item svg {
          transition: transform .18s ease;
        }
        .creator-comments-panel-dark .creator-comment-options-menu .creator-comment-menu-item:hover svg {
          transform: rotate(-5deg) scale(1.12);
        }
        .creator-comments-panel-dark .creator-comment-options-menu .creator-comment-delete-option {
          color: #ff9aa2 !important;
          -webkit-text-fill-color: #ff9aa2 !important;
          background: transparent !important;
        }
        .creator-comments-panel-dark .creator-comment-options-menu .creator-comment-delete-option:hover {
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
          background: #2b3034 !important;
          transform: translateX(3px) !important;
        }


        :global(.ps-chispa-reply-form) {
          width: calc(100% + 36px) !important;
          min-width: 0;
          margin-left: -36px !important;
          border: 0 !important;
          padding: 0 !important;
          gap: 6px !important;
          align-items: flex-start !important;
        }
        :global(.creator-comments-panel-dark .ps-chispa-reply-form .ps-chispa-send-button) {
          width: 72px; min-width: 72px; max-width: 72px; flex: 0 0 72px;
        }
        :global(.ps-chispa-reply-input-shell) {
          height: auto !important; min-height: 42px !important; max-height: 122px !important;
          border: 1px solid #3a3a3a !important; border-radius: 20px !important;
          background: #222222 !important; overflow: visible !important; box-shadow: none !important;
          position: relative; z-index: 1; align-items: stretch !important;
        }
        :global(.ps-chispa-reply-input-shell .ps-chispa-comment-emoji-button) {
          right: 33px;
          bottom: 5px;
        }
        .creator-comments-panel-dark .ps-chispa-reply-form:focus-within {
          position: relative;
          z-index: 70;
        }
        .creator-comments-panel-dark .ps-chispa-comment-emoji-popover {
          z-index: 1000 !important;
          max-width: min(370px, calc(100vw - 32px));
          overflow: visible;
          background: #202020 !important;
          opacity: 1 !important;
        }
        :global(.ps-chispa-reply-text-input) {
          display: block; flex: 1 1 auto; width: 100%; min-width: 0; box-sizing: border-box;
          height: 40px; min-height: 40px; max-height: 118px;
          padding: 8px 64px 8px 9px !important; border: 0 !important; border-radius: 18px !important;
          outline: 0 !important; box-shadow: none !important; background: transparent !important;
          color: #f4f4f4 !important; -webkit-text-fill-color: #f4f4f4 !important;
          font: inherit; font-size: 13px; line-height: 20px; white-space: pre-wrap; overflow-wrap: anywhere;
          resize: none; overflow-x: hidden; overflow-y: auto; scrollbar-width: none !important;
        }
        :global(.ps-chispa-reply-text-input::-webkit-scrollbar) {
          display: none !important; width: 0 !important; height: 0 !important;
        }
        :global(.ps-chispa-reply-text-input::placeholder) {
          color: #929292 !important; -webkit-text-fill-color: #929292 !important;
        }
        .creator-comments-panel-dark > .ps-chispa-comment-composer,
        .creator-comments-panel-dark > .mt-2 {
          border: 0 !important; border-top: 0 !important; box-shadow: none !important;
        }
        .creator-comments-panel-dark > .mt-2 {
          flex: 1 1 auto;
          min-height: 0;
          max-height: 100%;
          overflow-y: auto;
          overflow-x: hidden;
          overscroll-behavior-y: contain;
          -webkit-overflow-scrolling: touch;
          touch-action: pan-y;
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
        .creator-comments-panel-dark > .mt-2::-webkit-scrollbar,
        .creator-comments-panel-dark > .mt-2::-webkit-scrollbar-track,
        .creator-comments-panel-dark > .mt-2::-webkit-scrollbar-thumb {
          display: none !important; width: 0 !important; height: 0 !important; background: transparent !important;
        }

        .creator-comments-panel-dark .ps-chispa-comment-composer,
        .creator-comments-panel-dark .ps-chispa-comment-input-shell {
          flex-shrink: 0;
        }
        .creator-comments-panel-dark .ps-chispa-comment-input-shell textarea {
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
        }

        :global(.creator-comments-panel-dark-chispa-feed .ps-chispa-comments-list) {
          display: block;
          min-height: 0;
          max-height: 100%;
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior-y: contain;
          -webkit-overflow-scrolling: touch;
          touch-action: pan-y;
          flex: 1 1 auto;
          scrollbar-width: none;
        }
        :global(.creator-comments-panel-dark-chispa-feed .ps-chispa-comments-list::-webkit-scrollbar) {
          display: none;
          width: 0;
          height: 0;
        }
        @media (min-width: 1024px) {
          :global(.creator-comments-panel-dark-chispa-feed .ps-chispa-comments-list) {
            margin-top: 0 !important;
          }
        }

        /* TikTok-like compact composer, enabled only in the Chispas mobile sheet. */
        @media (max-width: 639px) {
          .creator-comments-panel-dark-chispa-feed .ps-chispa-comments-list {
            margin-top: 0 !important;
          }
          .creator-comments-panel-dark-chispa-feed > .ps-chispa-comment-composer {
            gap: 8px;
            padding: 8px 0 4px;
          }
          .creator-comments-panel-dark-chispa-feed .ps-chispa-comment-form {
            box-sizing: border-box;
            min-height: 46px;
            gap: 4px;
            align-items: center;
            padding: 4px 5px !important;
            border: 1px solid #3a3a3a !important;
            border-radius: 22px;
            background: #222222;
          }
          .creator-comments-panel-dark-chispa-feed .ps-chispa-comment-form:focus-within {
            border-color: #656565 !important;
            background: #272727;
          }
          .creator-comments-panel-dark-chispa-feed .ps-chispa-comment-input-shell {
            min-height: 38px;
            flex: 1 1 0;
            align-items: center;
            border: 0 !important;
            border-radius: 0;
            background: transparent !important;
          }
          .creator-comments-panel-dark-chispa-feed .ps-chispa-comment-textarea {
            box-sizing: border-box;
            min-height: 38px !important;
            max-height: 112px;
            padding: 8px 36px 8px 9px;
            border-radius: 0;
            font-size: 13px;
            line-height: 20px;
          }
          .creator-comments-panel-dark-chispa-feed .ps-chispa-comment-emoji-button {
            right: 2px;
            width: 28px;
            height: 28px;
            flex: 0 0 28px;
          }
          :global(.creator-comments-panel-dark-chispa-feed .ps-chispa-send-button) {
            box-sizing: border-box;
            width: 66px !important;
            min-width: 66px !important;
            max-width: 66px !important;
            height: 34px !important;
            min-height: 34px !important;
            max-height: 34px !important;
            flex: 0 0 66px !important;
            padding: 0 4px;
            border-radius: 10px;
          }
          :global(.creator-comments-panel-dark-chispa-feed .ps-chispa-send-state) {
            padding-left: 18px;
          }
          :global(.creator-comments-panel-dark-chispa-feed .ps-chispa-send-icon),
          :global(.creator-comments-panel-dark-chispa-feed .ps-chispa-send-icon svg) {
            width: 14px;
            height: 14px;
          }
        }

        @media (max-width: 380px) {
          .creator-comments-panel-dark-chispa-feed .ps-chispa-comment-form {
            gap: 3px;
            padding-right: 4px !important;
            padding-left: 4px !important;
            border-radius: 20px;
          }
          .creator-comments-panel-dark-chispa-feed .ps-chispa-comment-emoji-button {
            width: 26px;
            height: 26px;
            flex-basis: 26px;
          }
          .creator-comments-panel-dark-chispa-feed .ps-chispa-comment-textarea {
            padding-right: 32px;
            padding-left: 7px;
          }
          :global(.creator-comments-panel-dark-chispa-feed .ps-chispa-send-button) {
            width: 62px !important;
            min-width: 62px !important;
            max-width: 62px !important;
            flex-basis: 62px !important;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          :global(.ps-chispa-send-button),
          :global(.ps-chispa-send-button *),
          :global(.ps-chispa-send-outline::before) {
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
        <div className={theme === "dark" ? "ps-chispa-comments-list mt-2 min-h-0 overflow-y-auto overflow-x-hidden divide-y-0" : "mt-2 divide-y divide-[#ededed]"}>
          {rootComments.map((comment) => renderComment(comment))}
        </div>
      )}
    </section>
  );
}
