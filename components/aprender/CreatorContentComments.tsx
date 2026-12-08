"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { LoaderCircle, MessageCircle, Send } from "lucide-react";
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

export default function CreatorContentComments({ contentId }: { contentId: string }) {
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [userId, setUserId] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const loadComments = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data: userData } = await supabase.auth.getUser();
    setUserId(userData.user?.id ?? "");

    const { data, error: queryError } = await supabase
      .from("creator_content_comments")
      .select("id,content_id,user_id,parent_id,body,is_hidden,creator_hearted,created_at")
      .eq("content_id", contentId)
      .is("parent_id", null)
      .order("created_at", { ascending: false })
      .limit(100);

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
      await loadComments();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "No se pudo publicar el comentario.");
    } finally {
      setSending(false);
    }
  }

  const rootComments = comments.filter((comment) => !comment.parent_id);
  const replyGroups = new Map<string, CommentRow[]>();
  comments.filter((comment) => comment.parent_id).forEach((comment) => {
    const parent = comment.parent_id as string;
    replyGroups.set(parent, [...(replyGroups.get(parent) ?? []), comment]);
  });

  return (
    <section className="mt-6 rounded-2xl border border-[#e1e8e1] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-[#566b5a]" strokeWidth={1.8} />
            <h2 className="text-lg font-black">Comentarios</h2>
          </div>
          <p className="mt-1 text-xs text-[#829084]">Preguntas y conversación sobre esta clase.</p>
        </div>
        <span className="text-[10px] font-semibold text-[#859186]">{rootComments.length} comentarios</span>
      </div>

      <form onSubmit={submitComment} className="mt-5 border-b border-[#e7ece7] pb-5">
        <label htmlFor={"creator-content-comment-" + contentId} className="mb-2 block text-xs font-bold text-[#425145]">Añadir un comentario</label>
        <textarea
          id={"creator-content-comment-" + contentId}
          value={body}
          onChange={(event) => setBody(event.target.value.slice(0, 2000))}
          maxLength={2000}
          rows={3}
          placeholder="Comparte una pregunta o idea sobre el contenido..."
          className="w-full resize-y rounded-xl border border-[#d9e2da] bg-[#fbfdfb] px-4 py-3 text-sm leading-6 text-[#253328] outline-none transition-colors placeholder:text-[#98a397] focus:border-[#78917c]"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-[10px] text-[#95a096]">{body.length}/2000</span>
          <button type="submit" disabled={!body.trim() || sending || !userId} className="inline-flex h-9 items-center gap-2 rounded-full bg-[#202a22] px-5 text-xs font-bold text-white transition-colors hover:bg-[#354538] disabled:cursor-not-allowed disabled:opacity-40">
            {sending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Comentar
          </button>
        </div>
      </form>

      {error && <p role="alert" className="mt-4 rounded-lg border border-[#ead0cd] bg-[#fff6f5] px-3 py-2 text-xs text-[#9b4d45]">{error}</p>}

      {loading ? (
        <div className="flex min-h-[150px] items-center justify-center gap-2 text-xs text-[#829084]"><LoaderCircle className="h-4 w-4 animate-spin" /> Cargando conversación</div>
      ) : rootComments.length === 0 ? (
        <div className="flex min-h-[150px] flex-col items-center justify-center text-center">
          <MessageCircle className="h-6 w-6 text-[#9ba89d]" strokeWidth={1.5} />
          <p className="mt-3 text-sm font-bold text-[#465548]">Sé el primero en comentar</p>
          <p className="mt-1 text-xs text-[#8b978d]">La conversación de esta publicación comienza aquí.</p>
        </div>
      ) : (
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
