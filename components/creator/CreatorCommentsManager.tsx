"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  Eye,
  EyeOff,
  LoaderCircle,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Reply,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import { KiwiWalkLoader } from "@/components/loading-ui/KiwiWalkLoader";

type Publication = { id: string; title: string };
type CommentRow = {
  id: string;
  content_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  is_hidden: boolean;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
};

type CommentReactionStats = {
  likes: number;
  dislikes: number;
  reaction: "like" | "dislike" | null;
};

type CommentReactionRpcRow = {
  comment_id?: string;
  like_count: number | string;
  dislike_count: number | string;
  viewer_reaction: "like" | "dislike" | null;
};

function normalizeReactionStats(row: CommentReactionRpcRow): CommentReactionStats {
  return {
    likes: Number(row.like_count ?? 0),
    dislikes: Number(row.dislike_count ?? 0),
    reaction: row.viewer_reaction ?? null,
  };
}
type ProfileRow = { id: string; full_name: string | null; avatar_url: string | null };
type CommunityProfileRow = {
  user_id: string;
  avatar_path: string | null;
};
type CommunityPublicProfileRow = {
  id: string;
  avatar_url: string | null;
};
type FilterMode = "all" | "unanswered" | "hidden";

type Props = { item: Publication; onClose: () => void };

function formatCommentDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function CreatorCommentsManager({ item, onClose }: Props) {
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [avatarUrls, setAvatarUrls] = useState<Map<string, string>>(new Map());
  const [currentUserId, setCurrentUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [newestFirst, setNewestFirst] = useState(true);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [expandedReplyIds, setExpandedReplyIds] = useState<Set<string>>(new Set());
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [busyCommentId, setBusyCommentId] = useState<string | null>(null);
  const [reactionStats, setReactionStats] = useState<Map<string, CommentReactionStats>>(new Map());
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [commentToDelete, setCommentToDelete] = useState<CommentRow | null>(null);
  const [deletingComment, setDeletingComment] = useState(false);

  const reactionStatsRef = useRef<Map<string, CommentReactionStats>>(new Map());
  const reactionQueuesRef = useRef<Map<string, Promise<void>>>(new Map());
  const reactionRevisionsRef = useRef<Map<string, number>>(new Map());
  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const loadComments = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      setLoadError("Tu sesión no está disponible. Inicia sesión nuevamente.");
      setLoading(false);
      return;
    }
    setCurrentUserId(userData.user.id);

    const { data, error } = await supabase
      .from("creator_content_comments")
      .select("id,content_id,user_id,parent_id,body,is_hidden,is_pinned,created_at,updated_at")
      .eq("content_id", item.id)
      .order("created_at", { ascending: false })
      .limit(300);

    if (error) {
      setLoadError("No se pudieron cargar los comentarios. Comprueba que la migración de comentarios esté aplicada.");
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as CommentRow[];
    setComments(rows);
    const userIds = Array.from(new Set(rows.map((row) => row.user_id)));
    if (userIds.length > 0) {
      const [profileResult, communityResult, publicProfileResult, reactionResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id,full_name,avatar_url")
          .in("id", userIds),
        supabase
          .from("community_member_profiles")
          .select("user_id,avatar_path")
          .in("user_id", userIds),
        supabase
          .from("community_public_profiles")
          .select("id,avatar_url")
          .in("id", userIds),
        rows.length
          ? supabase.rpc("get_creator_content_comment_reaction_stats", {
              p_comment_ids: rows.map((comment) => comment.id),
            })
          : Promise.resolve({ data: [] }),
      ]);

      const profiles = (profileResult.data ?? []) as ProfileRow[];
      const communityProfiles = (communityResult.data ?? []) as CommunityProfileRow[];
      const publicProfiles = (publicProfileResult.data ?? []) as CommunityPublicProfileRow[];

      const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
      const communityById = new Map(communityProfiles.map((profile) => [profile.user_id, profile]));
      const publicProfileById = new Map(publicProfiles.map((profile) => [profile.id, profile]));

      const avatarPaths = Array.from(new Set(
        communityProfiles
          .map((profile) => profile.avatar_path)
          .filter((avatarPath): avatarPath is string => Boolean(avatarPath)),
      ));
      const { data: signedAvatars } = avatarPaths.length
        ? await supabase.storage.from("community-profile-avatars").createSignedUrls(avatarPaths, 60 * 60)
        : { data: [] as Array<{ path?: string; signedUrl?: string | null }> };

      const signedAvatarByPath = new Map<string, string>();
      (signedAvatars ?? []).forEach((file, index) => {
        const avatarPath = file.path || avatarPaths[index];
        if (avatarPath && file.signedUrl) signedAvatarByPath.set(avatarPath, file.signedUrl);
      });

      const nextNames = new Map<string, string>();
      const nextAvatars = new Map<string, string>();
      userIds.forEach((userId) => {
        const profile = profileById.get(userId);
        const community = communityById.get(userId);
        const publicProfile = publicProfileById.get(userId);

        nextNames.set(userId, profile?.full_name?.trim() || "Usuario");
        nextAvatars.set(
          userId,
          (community?.avatar_path ? signedAvatarByPath.get(community.avatar_path) : null)
            || profile?.avatar_url?.trim()
            || publicProfile?.avatar_url?.trim()
            || "/avatars/default-user.png",
        );
      });

      setNames(nextNames);
      setAvatarUrls(nextAvatars);

      const nextStats = new Map<string, CommentReactionStats>();
      rows.forEach((comment) => {
        nextStats.set(comment.id, { likes: 0, dislikes: 0, reaction: null });
      });
      ((reactionResult.data ?? []) as CommentReactionRpcRow[]).forEach((row) => {
        if (row.comment_id) nextStats.set(row.comment_id, normalizeReactionStats(row));
      });
      reactionStatsRef.current = nextStats;
      setReactionStats(nextStats);
    } else {
      setNames(new Map());
      setAvatarUrls(new Map());
      reactionStatsRef.current = new Map();
      setReactionStats(new Map());
    }
    setLoading(false);
  }, [item.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load comment records and publish the async result to the dialog.
    void loadComments();
  }, [loadComments]);

  useEffect(() => {
    const textarea = replyTextareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = Math.max(textarea.scrollHeight, 32) + "px";
  }, [replyText, replyTo]);

  useEffect(() => {
    function closeMenuOnOutsidePointer(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Element && !target.closest("[data-creator-comment-menu]")) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener("pointerdown", closeMenuOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeMenuOnOutsidePointer);
  }, []);

  const childIds = useMemo(() => new Set(
    comments
      .filter((comment) => comment.parent_id && !comment.is_hidden)
      .map((comment) => comment.parent_id as string),
  ), [comments]);

  const topLevelCount = comments.filter((comment) => !comment.parent_id).length;
  const unansweredCount = comments.filter((comment) => !comment.parent_id && !childIds.has(comment.id) && !comment.is_hidden).length;
  const hiddenCount = comments.filter((comment) => !comment.parent_id && comment.is_hidden).length;

  const visibleComments = useMemo(() => {
    return comments
      .filter((comment) => {
        if (filter === "hidden") return comment.is_hidden;
        if (filter === "unanswered") return !comment.parent_id && !comment.is_hidden && !childIds.has(comment.id);
        return true;
      })
      .filter((comment) => !comment.parent_id)
      .sort((a, b) => {
        const pinnedFirst = Number(b.is_pinned) - Number(a.is_pinned);
        if (pinnedFirst) return pinnedFirst;
        const delta = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return newestFirst ? -delta : delta;
      });
  }, [comments, filter, childIds, newestFirst]);

  const childrenByParent = useMemo(() => {
    const map = new Map<string, CommentRow[]>();
    comments.filter((comment) => comment.parent_id).forEach((comment) => {
      const parent = comment.parent_id as string;
      map.set(parent, [...(map.get(parent) ?? []), comment]);
    });
    map.forEach((children) => children.sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    ));
    return map;
  }, [comments]);

  async function submitReply(parentId: string) {
    const body = replyText.trim();
    if (!body || sendingReply) return;
    setSendingReply(true);
    setLoadError("");
    try {
      const { data: userData, error: authError } = await supabase.auth.getUser();
      if (authError || !userData.user) throw new Error("Tu sesión no está disponible.");
      const { error } = await supabase.from("creator_content_comments").insert({
        content_id: item.id,
        user_id: userData.user.id,
        parent_id: parentId,
        body,
      });
      if (error) throw new Error(error.message || "No se pudo enviar la respuesta.");
      setReplyText("");
      setReplyTo(null);
      setExpandedReplyIds((current) => new Set(current).add(parentId));
      await loadComments();
    } catch (error) {
      const message = error && typeof error === "object" && "message" in error
        ? String(error.message || "")
        : "";
      setLoadError(
        error instanceof Error ? error.message : message || "No se pudo enviar la respuesta.",
      );
    } finally {
      setSendingReply(false);
    }
  }

  async function moderateComment(comment: CommentRow, patch: { is_hidden?: boolean }) {
    if (busyCommentId) return;
    setBusyCommentId(comment.id);
    setLoadError("");
    try {
      const { error } = await supabase
        .from("creator_content_comments")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", comment.id)
        .eq("content_id", item.id);
      if (error) throw error;
      setComments((current) => current.map((entry) => entry.id === comment.id ? { ...entry, ...patch } : entry));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo actualizar el comentario.");
    } finally {
      setBusyCommentId(null);
    }
  }

  function toggleCommentReaction(commentId: string, nextReaction: "like" | "dislike") {
    const current = reactionStatsRef.current.get(commentId) ?? { likes: 0, dislikes: 0, reaction: null };
    const target = current.reaction === nextReaction ? null : nextReaction;
    const nextStats = new Map(reactionStatsRef.current);
    nextStats.set(commentId, {
      likes: Math.max(0, current.likes + (target === "like" ? 1 : 0) - (current.reaction === "like" ? 1 : 0)),
      dislikes: Math.max(0, current.dislikes + (target === "dislike" ? 1 : 0) - (current.reaction === "dislike" ? 1 : 0)),
      reaction: target,
    });
    reactionStatsRef.current = nextStats;
    setReactionStats(nextStats);

    const revision = (reactionRevisionsRef.current.get(commentId) ?? 0) + 1;
    reactionRevisionsRef.current.set(commentId, revision);
    const previousQueue = reactionQueuesRef.current.get(commentId) ?? Promise.resolve();
    const nextQueue = previousQueue.catch(() => undefined).then(async () => {
      const { data, error } = await supabase.rpc("toggle_creator_content_comment_reaction", {
        p_comment_id: commentId,
        p_reaction: target,
      });
      if (error) throw error;
      if (reactionRevisionsRef.current.get(commentId) !== revision) return;
      const row = Array.isArray(data) ? data[0] : data;
      if (row) {
        const reconciled = new Map(reactionStatsRef.current);
        reconciled.set(commentId, normalizeReactionStats(row as CommentReactionRpcRow));
        reactionStatsRef.current = reconciled;
        setReactionStats(reconciled);
      }
    }).catch((error) => {
      if (reactionRevisionsRef.current.get(commentId) !== revision) return;
      setLoadError(error instanceof Error ? error.message : "No se pudo guardar la reacción.");
      void loadComments();
    });
    reactionQueuesRef.current.set(commentId, nextQueue);
  }

  async function editComment(comment: CommentRow) {
    const nextBody = editingBody.trim();
    if (!nextBody || savingEdit) return;
    setSavingEdit(true);
    setLoadError("");
    try {
      const { error } = await supabase.rpc("edit_creator_content_comment", {
        p_comment_id: comment.id,
        p_body: nextBody,
      });
      if (error) throw error;
      setEditingId(null);
      setEditingBody("");
      await loadComments();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo editar el comentario.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function pinComment(comment: CommentRow) {
    if (comment.parent_id || comment.is_hidden) return;
    const pinned = !comment.is_pinned;
    const { error } = await supabase.rpc("set_creator_content_comment_pinned", {
      p_comment_id: comment.id,
      p_pinned: pinned,
    });
    if (error) {
      setLoadError(error.message || "No se pudo fijar el comentario.");
      return;
    }
    setOpenMenuId(null);
    setComments((current) => current.map((entry) => ({
      ...entry,
      is_pinned: entry.id === comment.id ? pinned : pinned && entry.content_id === comment.content_id ? false : entry.is_pinned,
    })));
  }

  function deleteComment(comment: CommentRow) {
    setOpenMenuId(null);
    setCommentToDelete(comment);
  }

  async function confirmDeleteComment() {
    const comment = commentToDelete;
    if (!comment || deletingComment) return;

    setDeletingComment(true);
    setLoadError("");
    try {
      const { data, error } = await supabase
        .from("creator_content_comments")
        .delete()
        .eq("id", comment.id)
        .eq("content_id", item.id)
        .select("id");
      if (error || !data?.length) throw error ?? new Error("No se pudo eliminar el comentario.");

      setCommentToDelete(null);
      if (editingId === comment.id) {
        setEditingId(null);
        setEditingBody("");
      }
      await loadComments();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo eliminar el comentario.");
    } finally {
      setDeletingComment(false);
    }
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

  function toggleReplies(commentId: string) {
    setExpandedReplyIds((current) => {
      const next = new Set(current);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  }

  function renderComment(
    comment: CommentRow,
    depth = 0,
    compactPreview = false,
    forceExpanded = false,
  ): ReactNode {
    const author = names.get(comment.user_id) ?? (comment.user_id === currentUserId ? "Tú" : "Usuario");
    const isOwnComment = comment.user_id === currentUserId;
    const stats = reactionStats.get(comment.id) ?? { likes: 0, dislikes: 0, reaction: null };
    const children = childrenByParent.get(comment.id) ?? [];
    const descendants = compactPreview ? [] : collectDescendants(comment.id);
    const expanded = forceExpanded || expandedReplyIds.has(comment.id) || replyTo === comment.id;
    const bestReply = descendants.length > 0
      ? [...descendants].sort((a, b) => {
          const likesDifference = (reactionStats.get(b.id)?.likes ?? 0) - (reactionStats.get(a.id)?.likes ?? 0);
          return likesDifference || new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        })[0]
      : null;
    const hiddenReplyCount = Math.max(0, descendants.length - 1);
    const atMaxDepth = depth >= 3;

    return (
      <div key={comment.id} className={depth === 1 ? "ml-11 sm:ml-[52px]" : ""}>
        <article className="relative py-5">
          <div className="flex items-start gap-3">
            <img
              src={avatarUrls.get(comment.user_id) || "/avatars/default-user.png"}
              alt={"Foto de perfil de " + author}
              width={depth > 0 ? 36 : 40}
              height={depth > 0 ? 36 : 40}
              loading="lazy"
              decoding="async"
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = "/avatars/default-user.png";
              }}
              className={"shrink-0 rounded-full border border-[#484848] bg-[#1b1b1b] object-cover " + (depth > 0 ? "size-9" : "size-10")}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-sm font-bold text-[#f0f2f0]">{author}</span>
                <span className="text-[11px] text-[#929b94]">{formatCommentDate(comment.created_at)}</span>
                {comment.is_pinned && <span className="inline-flex items-center gap-1 rounded-full bg-[#242424] px-2 py-0.5 text-[10px] font-semibold text-[#d7ded8]"><Pin className="h-3 w-3" /> Fijado</span>}
                {comment.is_hidden && <span className="text-[10px] font-bold uppercase tracking-[.1em] text-white">Oculto</span>}
              </div>

              {editingId === comment.id ? (
                <div className="mt-2">
                  <textarea
                    value={editingBody}
                    onChange={(event) => setEditingBody(event.target.value.slice(0, 2000))}
                    maxLength={2000}
                    rows={3}
                    autoFocus
                    aria-label="Editar comentario"
                    className="w-full resize-y border-b border-[#484848] bg-transparent px-0 py-2 text-sm leading-7 text-white outline-none placeholder:text-[#888] focus:border-[#a0a0a0]"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" onClick={() => { setEditingId(null); setEditingBody(""); }} className="h-8 rounded-full px-3 text-[11px] font-semibold text-[#aab5ab] hover:bg-white/5">Cancelar</button>
                    <button type="button" onClick={() => void editComment(comment)} disabled={!editingBody.trim() || savingEdit} className="h-8 rounded-full bg-white px-4 text-[11px] font-bold text-[#151815] hover:bg-[#e8ece8] disabled:opacity-40">
                      {savingEdit ? <LoaderCircle className="inline h-3.5 w-3.5 animate-spin" /> : null} Guardar
                    </button>
                  </div>
                </div>
              ) : (
                <p className={"mt-2 whitespace-pre-wrap break-words text-sm leading-7 " + (comment.is_hidden ? "text-[#979797]" : "text-[#e0e4e0]")}>{comment.body}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => toggleCommentReaction(comment.id, "like")} aria-label="Me gusta este comentario" aria-pressed={stats.reaction === "like"} disabled={comment.is_hidden}
                  className={"inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 " + (stats.reaction === "like" ? "text-white" : "text-[#a6aaa7] hover:bg-white/5 hover:text-white")}>
                  <ThumbsUp className={"h-4 w-4 " + (stats.reaction === "like" ? "fill-current" : "")} />
                  <span className="tabular-nums">{stats.likes}</span>
                </button>
                <button type="button" onClick={() => toggleCommentReaction(comment.id, "dislike")} aria-label="No me gusta este comentario" aria-pressed={stats.reaction === "dislike"} disabled={comment.is_hidden}
                  className={"inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 " + (stats.reaction === "dislike" ? "text-white" : "text-[#a6aaa7] hover:bg-white/5 hover:text-white")}>
                  <ThumbsDown className={"h-4 w-4 " + (stats.reaction === "dislike" ? "fill-current" : "")} />
                  <span className="tabular-nums">{stats.dislikes}</span>
                </button>

                <div className="relative" data-creator-comment-menu>
                  <button type="button" aria-label="Más opciones del comentario" aria-expanded={openMenuId === comment.id}
                    onClick={() => setOpenMenuId((current) => current === comment.id ? null : comment.id)}
                    className="inline-flex size-8 items-center justify-center rounded-full text-[#a6aaa7] transition-colors hover:bg-white/10 hover:text-white">
                    <MoreVertical className="h-4 w-4" />
                  </button>
                  {openMenuId === comment.id && (
                    <div className="absolute left-0 top-full z-30 mt-2 min-w-[178px] overflow-hidden rounded-xl border border-[#393939] bg-[#111111] p-1 shadow-[0_12px_32px_rgba(0,0,0,.55)]">
                      {depth === 0 && !comment.is_hidden && (
                        <button type="button" onClick={() => void pinComment(comment)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#dedede] transition-colors hover:bg-white/10">
                          {comment.is_pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                          {comment.is_pinned ? "Quitar fijado" : "Fijar comentario"}
                        </button>
                      )}
                      {isOwnComment && !comment.is_hidden && (
                        <button type="button" onClick={() => { setEditingId(comment.id); setEditingBody(comment.body); setOpenMenuId(null); }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#dedede] transition-colors hover:bg-white/10">
                          <Pencil className="h-3.5 w-3.5" /> Editar comentario
                        </button>
                      )}
                      <button type="button" onClick={() => void deleteComment(comment)} disabled={busyCommentId === comment.id}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#ef8585] transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40">
                        <Trash2 className="h-3.5 w-3.5" /> Eliminar comentario
                      </button>
                    </div>
                  )}
                </div>

                {!atMaxDepth && (
                  <button type="button" onClick={() => {
                    setReplyTo((current) => current === comment.id ? null : comment.id);
                    setReplyText("");
                    setExpandedReplyIds((current) => new Set(current).add(comment.id));
                  }} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[11px] font-semibold text-[#d0d0d0] transition-colors hover:bg-white/5 hover:text-white">
                    <Reply className="h-4 w-4" /> Responder
                  </button>
                )}
                <button type="button" onClick={() => void moderateComment(comment, { is_hidden: !comment.is_hidden })} disabled={busyCommentId === comment.id} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[11px] font-semibold text-[#c3c3c3] transition-colors hover:bg-white/5 hover:text-white disabled:opacity-40">
                  {comment.is_hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  {comment.is_hidden ? "Mostrar" : "Ocultar"}
                </button>
              </div>

              {replyTo === comment.id && (
                <div className="mt-3">
                  <textarea ref={replyTextareaRef} id={"creator-comment-reply-" + comment.id} value={replyText} onChange={(event) => setReplyText(event.target.value.slice(0, 2000))} rows={1} placeholder="Escribe una respuesta clara y respetuosa..." className="mt-0.5 min-h-[36px] w-full resize-none overflow-hidden border-0 border-b border-[#424242] bg-transparent px-0 pt-0 pb-1 text-sm leading-7 text-white outline-none placeholder:text-[#888888] focus:border-[#a0a0a0]" />
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" onClick={() => setReplyTo(null)} className="h-8 rounded-full px-3 text-[11px] font-semibold text-[#aab5ab] hover:bg-white/5">Cancelar</button>
                    <button type="button" onClick={() => void submitReply(comment.id)} disabled={!replyText.trim() || sendingReply} className="inline-flex h-8 items-center rounded-full bg-white px-4 text-[11px] font-bold text-[#151815] hover:bg-[#e8ece8] disabled:opacity-40">
                      {sendingReply ? "Enviando..." : "Responder"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </article>

        {!compactPreview && descendants.length > 0 && (
          <div className="pb-1">
            {expanded
              ? children.map((child) => renderComment(child, depth + 1, false, true))
              : bestReply && renderComment(bestReply, depth + 1, true)}
            {hiddenReplyCount > 0 && !forceExpanded && (
              <button type="button" onClick={() => toggleReplies(comment.id)}
                className={"mt-1 inline-flex items-center gap-2 rounded-full py-1.5 pr-3 text-xs font-bold text-[#c6ccc7] transition-colors hover:bg-white/8 hover:text-white " + (depth === 0 ? "ml-11 sm:ml-[52px]" : "")}>
                {expanded ? "Ver menos" : "Ver más · " + hiddenReplyCount + (hiddenReplyCount === 1 ? " respuesta" : " respuestas")}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[10010] flex items-center justify-center bg-black/80 p-2 backdrop-blur-[3px] sm:p-5">
      <section role="dialog" aria-modal="true" aria-labelledby="creator-comments-title" className="flex h-[min(900px,calc(100dvh-16px))] w-[min(1380px,calc(100vw-16px))] flex-col overflow-hidden rounded-[20px] border border-[#3d3d3d] bg-[#080808] text-[#edf1ed] shadow-[0_32px_110px_rgba(0,0,0,.7)] sm:h-[min(900px,calc(100dvh-40px))]">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[#292929] px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <h1 id="creator-comments-title" className="mt-1 text-lg font-extrabold tracking-[-.025em]">Comentarios de los vídeos</h1>
            <p className="mt-1 truncate text-[11px] text-[#8a958c]">{item.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar comentarios" className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[#b3bdb5] transition-colors hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
        </header>

        <div className="flex flex-wrap items-center gap-2 border-b border-[#292929] px-5 py-3 sm:px-7">
          <div className="flex items-center gap-2 text-[10px] font-semibold text-[#bababa]">
            {topLevelCount} comentarios
          </div>
          <div className="mx-1 hidden h-5 w-px bg-[#303030] sm:block" />
          {([
            ["all", "Todos", topLevelCount],
            ["unanswered", "Sin respuesta", unansweredCount],
            ["hidden", "Ocultos", hiddenCount],
          ] as const).map(([id, label, count]) => (
            <button key={id} type="button" onClick={() => setFilter(id)} aria-pressed={filter === id} className={"inline-flex h-8 items-center gap-2 rounded-full px-3 text-[10px] font-semibold transition-colors " + (filter === id ? "bg-[#e8ece8] text-[#171b17]" : "text-[#c5c5c5] hover:bg-white/8 hover:text-white")}>
              {label}<span className={filter === id ? "text-[#5f6960]" : "text-[#858585]"}>{count}</span>
            </button>
          ))}
          <button type="button" onClick={() => setNewestFirst((value) => !value)} aria-label={newestFirst ? "Mostrar más antiguos primero" : "Mostrar más recientes primero"} className="ml-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2 text-[10px] font-semibold text-[#c7c7c7] transition-colors hover:bg-white/8 hover:text-white">
            {newestFirst ? <ArrowDownWideNarrow className="h-3.5 w-3.5" /> : <ArrowUpWideNarrow className="h-3.5 w-3.5" />}
            {newestFirst ? "Más recientes" : "Más antiguos"}
          </button>
        </div>

        <div className="creator-comments-scroll min-h-0 flex-1 overflow-y-auto px-5 sm:px-7">
          {loadError && <p role="alert" className="my-4 rounded-lg border border-[#70403c] bg-[#291b1a] px-4 py-3 text-xs text-[#efb7b0]">{loadError}</p>}
          {loading ? (
            <div className="flex min-h-[390px] items-center justify-center">
              <KiwiWalkLoader />
            </div>
          ) : visibleComments.length === 0 ? (
            <div className="relative top-20 flex min-h-[390px] flex-col items-center justify-center px-4 text-center">
              <img
                src="/images/creator/nova-no-comments.webp"
                alt="Nova esperando a que llegue el primer comentario"
                width={220}
                height={220}
                loading="lazy"
                decoding="async"
                className="mb-4 h-auto max-h-[210px] w-[min(220px,60vw)] object-contain"
              />
              <h2 className={"text-sm font-bold text-[#dedede] " + (filter === "unanswered" ? "relative -left-2" : "")}>{filter === "hidden" ? "No hay comentarios ocultos" : filter === "unanswered" ? "Todo está respondido" : "Todavía no hay comentarios"}</h2>
            </div>
          ) : (
            <div className="space-y-0">
              {visibleComments.map((comment) => renderComment(comment))}
            </div>
          )}
        </div>

      {commentToDelete && (
        <div
          className="fixed inset-0 z-[10030] flex items-center justify-center bg-black/80 px-4 py-6 backdrop-blur-[3px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingComment) setCommentToDelete(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="creator-delete-comment-title"
            aria-describedby="creator-delete-comment-description"
            className="relative w-full max-w-[560px] rounded-[24px] border border-[#363636] bg-[#0b0b0b] px-5 pb-6 pt-7 text-[#f1f1f1] shadow-[0_28px_90px_rgba(0,0,0,.78)] sm:px-8 sm:pb-7 sm:pt-8"
          >
            <button
              type="button"
              aria-label="Cerrar confirmación"
              disabled={deletingComment}
              onClick={() => setCommentToDelete(null)}
              className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-lg text-[#9a9a9a] transition-colors hover:bg-[#242424] hover:text-white disabled:opacity-40"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 id="creator-delete-comment-title" className="max-w-[470px] pr-8 text-[23px] font-extrabold leading-[1.2] tracking-[-.025em] sm:text-[27px]">
              ¿De verdad quieres eliminar este comentario?
            </h2>
            <p id="creator-delete-comment-description" className="mt-4 max-w-[480px] text-[14px] leading-6 text-[#a4a4a4] sm:text-[16px] sm:leading-7">
              Se eliminará el comentario y todas sus respuestas. No podrás recuperarlos después.
            </p>

            <div className="mt-6 flex flex-col items-stretch justify-end gap-2 sm:flex-row sm:items-center sm:gap-3">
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
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#3a3a3a] bg-[#171717] px-5 text-[13px] font-extrabold text-white transition hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-55 sm:min-w-[140px] sm:text-[14px]"
              >
                Cancelar
              </button>
            </div>
          </section>
        </div>
      )}


      <style jsx>{`
        .creator-comments-scroll {
          scrollbar-width: thin;
          scrollbar-color: #626262 transparent;
        }
        .creator-comments-scroll::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .creator-comments-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .creator-comments-scroll::-webkit-scrollbar-thumb {
          border-radius: 999px;
          background: #626262;
        }
        .creator-comments-scroll::-webkit-scrollbar-thumb:hover {
          background: #858585;
        }
      `}</style>

        <footer className="flex shrink-0 items-center justify-end border-t border-[#292929] bg-[#080808] px-5 py-3 sm:px-7">
          <button type="button" onClick={onClose} className="h-9 rounded-full bg-white px-5 text-xs font-bold text-[#151515] transition-colors hover:bg-[#e8e8e8]">Cerrar</button>
        </footer>
      </section>
    </div>
  );
}
