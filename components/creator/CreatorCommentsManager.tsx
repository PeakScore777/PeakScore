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
  Search,
  Send,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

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
  const [search, setSearch] = useState("");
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
    const query = search.trim().toLocaleLowerCase("es");
    return comments
      .filter((comment) => {
        if (filter === "hidden") return comment.is_hidden;
        if (filter === "unanswered") return !comment.parent_id && !comment.is_hidden && !childIds.has(comment.id);
        return true;
      })
      .filter((comment) => {
        if (!query) return true;
        const author = names.get(comment.user_id) ?? "";
        return (author + " " + comment.body).toLocaleLowerCase("es").includes(query);
      })
      .filter((comment) => !comment.parent_id)
      .sort((a, b) => {
        const delta = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return newestFirst ? -delta : delta;
      });
  }, [comments, filter, search, childIds, names, newestFirst]);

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
      <article key={comment.id} className={isReply ? "ml-10 border-l border-[#353d36] pl-4" : "border-b border-[#262d27] py-5"}>
        <div className="flex items-start gap-3">
          <div className={"flex size-9 shrink-0 items-center justify-center rounded-full border text-[10px] font-extrabold " + (isCreator ? "border-[#69776b] bg-[#222b24] text-white" : "border-[#49524a] bg-[#1b211c] text-[#d4ddd5]")}>
            {initials(author)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-xs font-bold text-[#edf1ed]">{author}</span>
              {isCreator && <span className="rounded-sm border border-[#4a584c] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[.1em] text-[#b8c6ba]">Profesor</span>}
              <span className="text-[10px] text-[#818c83]">{formatCommentDate(comment.created_at)}</span>
              {comment.is_hidden && <span className="rounded-sm border border-[#75534e] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[.1em] text-[#d7a79f]">Oculto</span>}
            </div>
            <p className={"mt-2 whitespace-pre-wrap text-xs leading-6 " + (comment.is_hidden ? "text-[#879087]" : "text-[#d3dbd4]")}>{comment.body}</p>
            {!isReply && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => { setReplyTo(replyTo === comment.id ? null : comment.id); setReplyText(""); }} className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#c5cec6] transition-colors hover:text-white">
                  <Reply className="h-3.5 w-3.5" /> Responder
                </button>
                <button type="button" onClick={() => void moderateComment(comment, { creator_hearted: !comment.creator_hearted })} disabled={busyCommentId === comment.id} aria-pressed={comment.creator_hearted} className={"inline-flex items-center gap-1.5 text-[10px] font-semibold transition-colors disabled:opacity-40 " + (comment.creator_hearted ? "text-[#f0d5a4]" : "text-[#aeb8af] hover:text-white")}>
                  <Heart className={"h-3.5 w-3.5 " + (comment.creator_hearted ? "fill-current" : "")} /> {comment.creator_hearted ? "Marcado por ti" : "Marcar"}
                </button>
                <button type="button" onClick={() => void moderateComment(comment, { is_hidden: !comment.is_hidden })} disabled={busyCommentId === comment.id} className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#aeb8af] transition-colors hover:text-white disabled:opacity-40">
                  {comment.is_hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {comment.is_hidden ? "Mostrar" : "Ocultar"}
                </button>
              </div>
            )}
            {!isReply && replyTo === comment.id && (
              <div className="mt-4 rounded-xl border border-[#3d473e] bg-[#111712] p-3">
                <label htmlFor={"creator-comment-reply-" + comment.id} className="mb-2 block text-[10px] font-semibold text-[#b7c2b8]">Responder como profesor</label>
                <textarea id={"creator-comment-reply-" + comment.id} value={replyText} onChange={(event) => setReplyText(event.target.value.slice(0, 2000))} rows={3} placeholder="Escribe una respuesta clara y respetuosa..." className="w-full resize-y rounded-lg border border-[#384239] bg-[#0c100d] px-3 py-2 text-xs leading-5 text-white outline-none placeholder:text-[#6d786f] focus:border-[#89988b]" />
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
      <section role="dialog" aria-modal="true" aria-labelledby="creator-comments-title" className="flex h-[min(900px,calc(100dvh-16px))] w-[min(1380px,calc(100vw-16px))] flex-col overflow-hidden rounded-[20px] border border-[#3b403c] bg-[#0b0d0b] text-[#edf1ed] shadow-[0_32px_110px_rgba(0,0,0,.7)] sm:h-[min(900px,calc(100dvh-40px))]">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[#292e2a] px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#8c988f]">PeakScore Creator · Comunidad</p>
            <h1 id="creator-comments-title" className="mt-1 text-lg font-extrabold tracking-[-.025em]">Comentarios de los vídeos</h1>
            <p className="mt-1 truncate text-[11px] text-[#8a958c]">{item.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar comentarios" className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[#b3bdb5] transition-colors hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
        </header>

        <div className="flex flex-wrap items-center gap-2 border-b border-[#292e2a] px-5 py-3 sm:px-7">
          <div className="flex items-center gap-2 text-[10px] font-semibold text-[#a8b2aa]">
            <MessageCircle className="h-4 w-4" /> {topLevelCount} comentarios
          </div>
          <div className="mx-1 hidden h-5 w-px bg-[#303731] sm:block" />
          {([
            ["all", "Todos", topLevelCount],
            ["unanswered", "Sin respuesta", unansweredCount],
            ["hidden", "Ocultos", hiddenCount],
          ] as const).map(([id, label, count]) => (
            <button key={id} type="button" onClick={() => setFilter(id)} aria-pressed={filter === id} className={"inline-flex h-8 items-center gap-2 rounded-full px-3 text-[10px] font-semibold transition-colors " + (filter === id ? "bg-[#e8ece8] text-[#171b17]" : "text-[#aab4ab] hover:bg-white/8 hover:text-white")}>
              {label}<span className={filter === id ? "text-[#5f6960]" : "text-[#748076]"}>{count}</span>
            </button>
          ))}
          <div className="ml-auto flex w-full items-center gap-2 sm:w-auto">
            <label className="relative min-w-0 flex-1 sm:w-[230px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78837a]" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar comentarios" aria-label="Buscar comentarios" className="h-8 w-full rounded-full border border-[#343c35] bg-[#111612] pl-8 pr-3 text-[10px] text-white outline-none placeholder:text-[#727d74] focus:border-[#859287]" />
            </label>
            <button type="button" onClick={() => setNewestFirst((value) => !value)} aria-label={newestFirst ? "Mostrar más antiguos primero" : "Mostrar más recientes primero"} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2 text-[10px] font-semibold text-[#b5beb6] hover:bg-white/8">
              {newestFirst ? <ArrowDownWideNarrow className="h-3.5 w-3.5" /> : <ArrowUpWideNarrow className="h-3.5 w-3.5" />}
              {newestFirst ? "Más recientes" : "Más antiguos"}
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 sm:px-7">
          {loadError && <p role="alert" className="my-4 rounded-lg border border-[#70403c] bg-[#291b1a] px-4 py-3 text-xs text-[#efb7b0]">{loadError}</p>}
          {loading ? (
            <div className="flex min-h-[300px] items-center justify-center gap-3 text-xs text-[#98a39a]"><LoaderCircle className="h-4 w-4 animate-spin" /> Cargando comentarios</div>
          ) : visibleComments.length === 0 ? (
            <div className="flex min-h-[390px] flex-col items-center justify-center text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl border border-[#333c34] bg-[#151b16] text-[#b4c0b5]"><MessageCircle className="h-6 w-6" strokeWidth={1.5} /></div>
              <h2 className="mt-4 text-sm font-bold text-[#e1e8e1]">{filter === "hidden" ? "No hay comentarios ocultos" : filter === "unanswered" ? "Todo está respondido" : "Todavía no hay comentarios"}</h2>
              <p className="mt-1 max-w-sm text-xs leading-5 text-[#849087]">{filter === "hidden" ? "Los comentarios que ocultes aparecerán aquí para que puedas revisarlos." : filter === "unanswered" ? "Las preguntas nuevas aparecerán aquí cuando un estudiante comente el vídeo." : "Cuando los estudiantes comenten este vídeo, podrás responder y moderar la conversación desde aquí."}</p>
            </div>
          ) : (
            <div className="divide-y divide-[#252c26]">
              {visibleComments.map((comment) => renderComment(comment))}
            </div>
          )}
        </div>
        <footer className="flex shrink-0 items-center justify-between border-t border-[#292e2a] bg-[#090b09] px-5 py-3 sm:px-7">
          <p className="text-[10px] text-[#7d897f]">Moderación de comentarios · Solo visible para el propietario</p>
          <button type="button" onClick={onClose} className="h-9 rounded-full bg-white px-5 text-xs font-bold text-[#151815] transition-colors hover:bg-[#e8ece8]">Cerrar</button>
        </footer>
      </section>
    </div>
  );
}
