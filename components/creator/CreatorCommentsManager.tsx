"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  Eye,
  EyeOff,
  Heart,
  LoaderCircle,
  MessageCircle,
  Reply,
  Send,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import { ModularCubeLoader } from "@/components/loading-ui/modular-cube-loader";

type Publication = { id: string; title: string };
type CommentRow = {
  id: string;
  content_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  is_hidden: boolean;
  creator_hearted: boolean;
  created_at: string;
};
type ProfileRow = { id: string; full_name: string | null };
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

function initials(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((part) => part.charAt(0).toLocaleUpperCase("es")).join("") || "PS";
}

export default function CreatorCommentsManager({ item, onClose }: Props) {
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [currentUserId, setCurrentUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [newestFirst, setNewestFirst] = useState(true);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [busyCommentId, setBusyCommentId] = useState<string | null>(null);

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
      .select("id,content_id,user_id,parent_id,body,is_hidden,creator_hearted,created_at")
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
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id,full_name")
        .in("id", userIds);
      setNames(new Map(((profiles ?? []) as ProfileRow[]).map((profile) => [
        profile.id,
        profile.full_name?.trim() || "Estudiante PeakScore",
      ])));
    } else {
      setNames(new Map());
    }
    setLoading(false);
  }, [item.id]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const childIds = useMemo(() => new Set(
    comments.filter((comment) => comment.parent_id).map((comment) => comment.parent_id as string),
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
      if (error) throw error;
      setReplyText("");
      setReplyTo(null);
      await loadComments();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo enviar la respuesta.");
    } finally {
      setSendingReply(false);
    }
  }

  async function moderateComment(comment: CommentRow, patch: { is_hidden?: boolean; creator_hearted?: boolean }) {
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

  function renderComment(comment: CommentRow, isReply = false): ReactNode {
    const author = names.get(comment.user_id) ?? (comment.user_id === currentUserId ? "Tú" : "Estudiante PeakScore");
    const isCreator = comment.user_id === currentUserId;
    return (
      <article key={comment.id} className={isReply ? "ml-10 border-l border-[#383838] pl-4" : "border-b border-[#262626] py-5"}>
        <div className="flex items-start gap-3">
          <div className={"flex size-9 shrink-0 items-center justify-center rounded-full border text-[10px] font-extrabold " + (isCreator ? "border-[#686868] bg-[#242424] text-white" : "border-[#484848] bg-[#1b1b1b] text-[#d4ddd5]")}>
            {initials(author)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-xs font-bold text-[#edf1ed]">{author}</span>
              {isCreator && <span className="rounded-sm border border-[#4a584c] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[.1em] text-[#b8c6ba]">Profesor</span>}
              <span className="text-[10px] text-[#818c83]">{formatCommentDate(comment.created_at)}</span>
              {comment.is_hidden && <span className="rounded-sm border border-[#75534e] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[.1em] text-[#d7a79f]">Oculto</span>}
            </div>
            <p className={"mt-2 whitespace-pre-wrap text-xs leading-6 " + (comment.is_hidden ? "text-[#979797]" : "text-[#d3dbd4]")}>{comment.body}</p>
            {!isReply && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => { setReplyTo(replyTo === comment.id ? null : comment.id); setReplyText(""); }} className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#d0d0d0] transition-colors hover:text-white">
                  <Reply className="h-3.5 w-3.5" /> Responder
                </button>
                <button type="button" onClick={() => void moderateComment(comment, { creator_hearted: !comment.creator_hearted })} disabled={busyCommentId === comment.id} aria-pressed={comment.creator_hearted} className={"inline-flex items-center gap-1.5 text-[10px] font-semibold transition-colors disabled:opacity-40 " + (comment.creator_hearted ? "text-[#f0d5a4]" : "text-[#c3c3c3] hover:text-white")}>
                  <Heart className={"h-3.5 w-3.5 " + (comment.creator_hearted ? "fill-current" : "")} /> {comment.creator_hearted ? "Marcado por ti" : "Marcar"}
                </button>
                <button type="button" onClick={() => void moderateComment(comment, { is_hidden: !comment.is_hidden })} disabled={busyCommentId === comment.id} className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#c3c3c3] transition-colors hover:text-white disabled:opacity-40">
                  {comment.is_hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {comment.is_hidden ? "Mostrar" : "Ocultar"}
                </button>
              </div>
            )}
            {!isReply && replyTo === comment.id && (
              <div className="mt-4 rounded-xl border border-[#424242] bg-[#111111] p-3">
                <label htmlFor={"creator-comment-reply-" + comment.id} className="mb-2 block text-[10px] font-semibold text-[#cdcdcd]">Responder como profesor</label>
                <textarea id={"creator-comment-reply-" + comment.id} value={replyText} onChange={(event) => setReplyText(event.target.value.slice(0, 2000))} rows={3} placeholder="Escribe una respuesta clara y respetuosa..." className="w-full resize-y rounded-lg border border-[#424242] bg-[#0c0c0c] px-3 py-2 text-xs leading-5 text-white outline-none placeholder:text-[#888888] focus:border-[#a0a0a0]" />
                <div className="mt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => setReplyTo(null)} className="h-8 rounded-full px-3 text-[10px] font-semibold text-[#aab5ab] hover:bg-white/5">Cancelar</button>
                  <button type="button" onClick={() => void submitReply(comment.id)} disabled={!replyText.trim() || sendingReply} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-4 text-[10px] font-bold text-[#151815] hover:bg-[#e8ece8] disabled:opacity-40">
                    {sendingReply ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Responder
                  </button>
                </div>
              </div>
            )}
            {!isReply && (childrenByParent.get(comment.id) ?? []).map((child) => (
              <div key={child.id} className="mt-4">
                {renderComment(child, true)}
              </div>
            ))}
          </div>
        </div>
      </article>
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
            <MessageCircle className="h-4 w-4" /> {topLevelCount} comentarios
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

        <div className="min-h-0 flex-1 overflow-y-auto px-5 sm:px-7">
          {loadError && <p role="alert" className="my-4 rounded-lg border border-[#70403c] bg-[#291b1a] px-4 py-3 text-xs text-[#efb7b0]">{loadError}</p>}
          {loading ? (
            <div className="flex min-h-[390px] flex-col items-center justify-center gap-1 text-center">
              <ModularCubeLoader />
              <p className="text-xs font-semibold text-[#a5a5a5]">Cargando comentarios</p>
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
            <div className="divide-y divide-[#252c26]">
              {visibleComments.map((comment) => renderComment(comment))}
            </div>
          )}
        </div>
        <footer className="flex shrink-0 items-center justify-end border-t border-[#292929] bg-[#080808] px-5 py-3 sm:px-7">
          <button type="button" onClick={onClose} className="h-9 rounded-full bg-white px-5 text-xs font-bold text-[#151515] transition-colors hover:bg-[#e8e8e8]">Cerrar</button>
        </footer>
      </section>
    </div>
  );
}
