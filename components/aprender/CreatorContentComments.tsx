"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { LoaderCircle, Smile } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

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

function initials(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase("es")).join("") || "PS";
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function CreatorContentComments({ contentId, initialCount }: { contentId: string; initialCount: number }) {
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [commentCount, setCommentCount] = useState(initialCount);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [userId, setUserId] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);

  const loadComments = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data: userData } = await supabase.auth.getUser();
    setUserId(userData.user?.id ?? "");

    const [{ data, error: queryError }, { count: nextCount, error: countError }] = await Promise.all([
      supabase
        .from("creator_content_comments")
        .select("id,content_id,user_id,parent_id,body,is_hidden,creator_hearted,created_at")
        .eq("content_id", contentId)
        .is("parent_id", null)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("creator_content_comments")
        .select("id", { count: "exact", head: true })
        .eq("content_id", contentId)
        .eq("is_hidden", false),
    ]);
    if (!countError && nextCount !== null) setCommentCount(nextCount);

    if (queryError) {
      setError("Los comentarios no están disponibles por el momento.");
      setComments([]);
      setNames(new Map());
      setLoading(false);
      return;
    }

    const roots = (data ?? []) as CommentRow[];
    if (roots.length === 0) {
      setComments([]);
      setNames(new Map());
      setLoading(false);
      return;
    }

    const rootIds = roots.map((comment) => comment.id);
    const userIds = Array.from(new Set(roots.map((comment) => comment.user_id)));
    const [{ data: replies }, { data: profiles }] = await Promise.all([
      supabase.from("creator_content_comments")
        .select("id,content_id,user_id,parent_id,body,is_hidden,creator_hearted,created_at")
        .in("parent_id", rootIds)
        .order("created_at", { ascending: true }),
      supabase.from("profiles").select("id,full_name").in("id", userIds),
    ]);

    const replyRows = (replies ?? []) as CommentRow[];
    const allIds = Array.from(new Set([...userIds, ...replyRows.map((reply) => reply.user_id)]));
    let profileMap = new Map(((profiles ?? []) as ProfileRow[]).map((profile) => [
      profile.id,
      profile.full_name?.trim() || "Estudiante PeakScore",
    ]));
    const missingIds = allIds.filter((id) => !profileMap.has(id));
    if (missingIds.length > 0) {
      const { data: replyProfiles } = await supabase.from("profiles").select("id,full_name").in("id", missingIds);
      (replyProfiles ?? []).forEach((profile) => {
        profileMap.set(profile.id, profile.full_name?.trim() || "Estudiante PeakScore");
      });
    }
    setComments([...roots, ...replyRows]);
    setNames(profileMap);
    setLoading(false);
  }, [contentId]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = Math.min(Math.max(textarea.scrollHeight, 46), 240) + "px";
  }, [body]);

  useEffect(() => {
    function handleOutsidePointer(event: PointerEvent) {
      if (!emojiPickerRef.current?.contains(event.target as Node)) {
        setEmojiPickerOpen(false);
      }
    }
    document.addEventListener("pointerdown", handleOutsidePointer);
    return () => document.removeEventListener("pointerdown", handleOutsidePointer);
  }, []);

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    try {
      const { data: userData, error: authError } = await supabase.auth.getUser();
      if (authError || !userData.user) throw new Error("Inicia sesión para comentar.");
      const { error: insertError } = await supabase.from("creator_content_comments").insert({
        content_id: contentId,
        user_id: userData.user.id,
        body: text,
      });
      if (insertError) throw insertError;
      setBody("");
      setEmojiPickerOpen(false);
      await loadComments();
    } catch (submitError) {
      console.error("[PeakScore Creator] No se pudo insertar el comentario:", submitError);
      const details = submitError && typeof submitError === "object"
        ? submitError as { code?: string; message?: string }
        : null;
      const message = details?.code === "42P17"
        ? "El sistema de comentarios se está actualizando. Recarga la página e inténtalo de nuevo."
        : details?.code === "42501"
          ? "No tienes permiso para publicar un comentario en este contenido."
          : details?.code === "23514"
            ? "El comentario debe tener entre 1 y 2000 caracteres."
            : (typeof details?.message === "string" && details.message.trim())
              ? details.message
              : submitError instanceof Error
                ? submitError.message
                : "No se pudo publicar el comentario.";
      setError(message);
    } finally {
      setSending(false);
    }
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

  function cancelDraft() {
    setBody("");
    setEmojiPickerOpen(false);
    setError("");
  }

  const rootComments = comments.filter((comment) => !comment.parent_id);
  const replyGroups = new Map<string, CommentRow[]>();
  comments.filter((comment) => comment.parent_id).forEach((comment) => {
    const parent = comment.parent_id as string;
    replyGroups.set(parent, [...(replyGroups.get(parent) ?? []), comment]);
  });

  return (
    <section className="mt-6 min-w-0 bg-transparent">
      <div className="mb-2 flex justify-end">
        <span className="text-[11px] font-semibold tabular-nums text-[#777]">{commentCount.toLocaleString("es-CO")} {commentCount === 1 ? "comentario" : "comentarios"}</span>
      </div>
      <form onSubmit={submitComment} className="relative border-b border-[#d4ddd5] pb-3">
        <textarea
          ref={textareaRef}
          id={"creator-content-comment-" + contentId}
          value={body}
          onChange={(event) => setBody(event.target.value.slice(0, 2000))}
          maxLength={2000}
          rows={1}
          placeholder="Añade un comentario..."
          aria-label="Añade un comentario"
          className="block min-h-[46px] max-h-[240px] w-full resize-none overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-0 border-b border-transparent bg-transparent px-0 py-3 text-sm leading-6 text-[#253328] outline-none transition-colors placeholder:text-[#929d93] focus:border-[#6f8572]"
        />

        <div ref={emojiPickerRef} className="relative mt-2 flex min-h-9 items-center justify-end gap-2">
          {emojiPickerOpen && (
            <div className="absolute bottom-full right-0 z-20 mb-2 flex items-center gap-1 rounded-xl border border-[#dce4dc] bg-white p-2 shadow-[0_8px_28px_rgba(20,35,22,.13)]">
              {["😀", "🙂", "😂", "🤔", "👏", "❤️", "👍", "🎉"].map((emoji) => (
                <button key={emoji} type="button" onClick={() => insertEmoji(emoji)} aria-label={"Insertar " + emoji} className="flex size-8 items-center justify-center rounded-lg text-lg transition-colors hover:bg-[#eef3ee] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#879b89]">
                  {emoji}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => setEmojiPickerOpen((open) => !open)} aria-expanded={emojiPickerOpen} aria-label="Insertar emoji" className={"inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#879b89] " + (emojiPickerOpen ? "bg-[#edf2ed] text-[#27372b]" : "text-[#657468] hover:bg-[#f0f4f0] hover:text-[#27372b]")}>
            <Smile className="h-4 w-4" />
          </button>
          <button type="button" onClick={cancelDraft} disabled={!body && !emojiPickerOpen} className="inline-flex h-9 items-center rounded-full px-4 text-xs font-semibold text-[#6e796f] transition-colors hover:bg-[#f1f4f1] hover:text-[#263328] disabled:cursor-not-allowed disabled:opacity-35">
            Cancelar
          </button>
          <button type="submit" disabled={!body.trim() || sending || !userId} className="inline-flex h-9 min-w-[92px] items-center justify-center gap-2 rounded-full bg-[#202a22] px-5 text-xs font-bold text-white transition-colors hover:bg-[#354538] disabled:cursor-not-allowed disabled:opacity-40">
            {sending && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
            Enviar
          </button>
        </div>
      </form>

      {error && <p role="alert" className="mt-4 rounded-lg border border-[#ead0cd] bg-[#fff6f5] px-3 py-2 text-xs text-[#9b4d45]">{error}</p>}

      {loading ? (
        <div className="flex min-h-[150px] items-center justify-center gap-2 text-xs text-[#829084]"><LoaderCircle className="h-4 w-4 animate-spin" /> Cargando conversación</div>
      ) : rootComments.length === 0 ? null : (
        <div className="divide-y divide-[#edf1ed]">
          {rootComments.map((comment) => {
            const author = names.get(comment.user_id) ?? (comment.user_id === userId ? "Tú" : "Estudiante PeakScore");
            return (
              <article key={comment.id} className="py-5">
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#dbe5dc] bg-[#f0f5f0] text-[10px] font-extrabold text-[#536557]">{initials(author)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#344337]">{author}</span>
                      <span className="text-[10px] text-[#929d93]">{formatDate(comment.created_at)}</span>
                      {comment.creator_hearted && <span className="border-l border-[#dce5dc] pl-2 text-[9px] font-semibold text-[#677d69]">Marcado por el profesor</span>}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#5d6b60]">{comment.body}</p>
                    {(replyGroups.get(comment.id) ?? []).map((reply) => {
                      const replyAuthor = names.get(reply.user_id) ?? (reply.user_id === userId ? "Tú" : "Profesor PeakScore");
                      return (
                        <div key={reply.id} className="mt-4 ml-2 border-l-2 border-[#dfe8df] pl-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[#344337]">{replyAuthor}</span>
                            <span className="rounded-sm bg-[#eef4ee] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[.08em] text-[#637b66]">Respuesta</span>
                            <span className="text-[10px] text-[#929d93]">{formatDate(reply.created_at)}</span>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#5d6b60]">{reply.body}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
