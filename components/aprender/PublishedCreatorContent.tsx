"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabase/browser";
import CreatorContentComments from "@/components/aprender/CreatorContentComments";
import CreatorContentActions from "@/components/aprender/CreatorContentActions";
import {
  BookOpen,
  FileText,
  Video,
} from "lucide-react";

type Chapter = {
  id: string;
  title: string;
  sort_order: number;
  signedUrl: string | null;
};

type Recommendation = {
  id: string;
  title: string;
  creatorName: string;
  viewCount: number;
  likeCount: number;
  thumbnailUrl: string | null;
  previewVideoUrl: string | null;
};

function formatVideoDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  return hours > 0
    ? hours + ":" + String(minutes).padStart(2, "0") + ":" + String(remainder).padStart(2, "0")
    : minutes + ":" + String(remainder).padStart(2, "0");
}

function VideoDurationBadge({ src }: { src: string }) {
  const [duration, setDuration] = useState("");
  return (
    <>
      <video src={src} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true"
        onLoadedMetadata={(event) => setDuration(formatVideoDuration(event.currentTarget.duration))}
        className="pointer-events-none absolute h-px w-px opacity-0"
      />
      {duration && <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">{duration}</span>}
    </>
  );
}

function VideoFrameThumbnail({ src, alt, className = "", showDuration = true }: { src: string; alt: string; className?: string; showDuration?: boolean }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [duration, setDuration] = useState("");
  return (
    <span role="img" aria-label={alt} className={"relative block overflow-hidden bg-[#181818] " + className}>
      {!failed ? (
        <video src={src} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true"
          onLoadedMetadata={(event) => {
            const video = event.currentTarget;
            setDuration(formatVideoDuration(video.duration));
            if (Number.isFinite(video.duration) && video.duration > 0) {
              try { video.currentTime = Math.min(1, Math.max(0, video.duration - 0.1)); }
              catch { /* Seeking may wait for the first decoded frame. */ }
            }
          }}
          onLoadedData={() => setReady(true)}
          onError={() => setFailed(true)}
          className={"pointer-events-none absolute inset-0 h-full w-full object-cover " + (ready ? "opacity-100" : "opacity-0")}
        />
      ) : (
        <span className="absolute inset-0 bg-[linear-gradient(135deg,#252525,#111)]" />
      )}
      {!ready && !failed && <span className="absolute inset-0 animate-pulse bg-[linear-gradient(110deg,#171717_20%,#292929_38%,#171717_56%)] bg-[length:200%_100%]" /> }
      {showDuration && duration && <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">{duration}</span>}
    </span>
  );
}

type PublishedCreatorContentProps = {
  content: {
    id: string;
    creatorId: string;
    viewerId: string;
    commentCount: number;
    title: string;
    description: string;
    subject: string;
    content_type: "course" | "material";
    creator_name: string | null;
    creatorAvatarUrl: string;
    viewCount: number;
    publishedAt: string | null;
    likeCount: number;
    dislikeCount: number;
    followerCount: number;
    viewerReaction: "like" | "dislike" | null;
    isFollowing: boolean;
    isOwnContent: boolean;
    course_name: string | null;
    material_type: string | null;
    material_topic: string | null;
    access_type: "free" | "premium";
    visibility: "private" | "unlisted" | "public";
    publication_status: "private" | "scheduled" | "published" | "pending_review";
  };
  chapters: Chapter[];
  materialUrl: string | null;
  thumbnailUrl: string | null;
  materialFilename: string | null;
  recommendations: Recommendation[];
};

function relativePublicationDate(value: string | null) {
  if (!value) return "fecha no disponible";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "fecha no disponible";
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "hace unos segundos";
  if (seconds < 3600) return "hace " + Math.floor(seconds / 60) + " min";
  if (seconds < 86400) return "hace " + Math.floor(seconds / 3600) + " h";
  const days = Math.floor(seconds / 86400);
  if (days < 30) return "hace " + days + (days === 1 ? " día" : " días");
  const months = Math.floor(days / 30);
  if (months < 12) return "hace " + months + (months === 1 ? " mes" : " meses");
  const years = Math.floor(months / 12);
  return "hace " + years + (years === 1 ? " año" : " años");
}

export default function PublishedCreatorContent({
  content,
  chapters,
  materialUrl,
  thumbnailUrl,
  materialFilename,
  recommendations,
}: PublishedCreatorContentProps) {
  const playable = chapters.filter((chapter) => Boolean(chapter.signedUrl));
  const [activeChapterId, setActiveChapterId] = useState(playable[0]?.id ?? "");
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [viewCount, setViewCount] = useState(content.viewCount);
  const [shouldAutoplayChapter, setShouldAutoplayChapter] = useState(false);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const playerVideoRef = useRef<HTMLVideoElement>(null);
  const viewRecordedRef = useRef(false);
  const activeChapter = playable.find((chapter) => chapter.id === activeChapterId) ?? playable[0];

  async function recordPlaybackView() {
    if (!canInteract || viewRecordedRef.current) return;
    viewRecordedRef.current = true;
    const { error } = await supabase.from("creator_content_views").upsert(
      { content_id: content.id, viewer_id: content.viewerId },
      { onConflict: "content_id,viewer_id", ignoreDuplicates: true },
    );
    if (error) {
      viewRecordedRef.current = false;
      return;
    }
    const { data } = await supabase.rpc("get_creator_content_engagement", { p_content_id: content.id });
    const stats = Array.isArray(data) ? data[0] : data;
    if (stats?.view_count !== undefined) setViewCount(Number(stats.view_count));
  }
  const canInteract = content.publication_status === "published"
    && content.access_type === "free"
    && content.visibility !== "private";

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-white px-3 py-5 text-[#111111] sm:px-6 sm:py-7">
      <div className="mx-auto max-w-[1600px]">
        <Link href="/aprender#learning-explorer-title" prefetch className="mb-4 inline-flex items-center gap-5 text-[4.375rem] font-bold leading-none text-[#606060] transition-colors hover:text-black">
          <Image
            src="/images/illustrations/books-stack.webp"
            alt=""
            width={320}
            height={320}
            sizes="(min-width: 640px) 320px, 280px"
            className="h-[17.5rem] w-[17.5rem] shrink-0 object-contain sm:h-[20rem] sm:w-[20rem]"
          />
          <span>Explorador</span>
        </Link>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_430px]">
          <section className="min-w-0">
            {content.content_type === "course" ? (
              <div ref={playerContainerRef} className="overflow-hidden rounded-2xl bg-black shadow-sm scroll-mt-24">
                {activeChapter?.signedUrl ? (
                  <video
                    key={activeChapter.id}
                    ref={playerVideoRef}
                    src={activeChapter.signedUrl}
                    poster={thumbnailUrl ?? undefined}
                    controls
                    playsInline
                    preload="metadata"
                    autoPlay={shouldAutoplayChapter}
                    onPlay={() => {
                      setShouldAutoplayChapter(false);
                      void recordPlaybackView();
                    }}
                    className="aspect-video w-full bg-black"
                  />
                ) : (
                  <div className="flex aspect-video items-center justify-center px-5 text-center text-sm text-white/70">
                    El vídeo no está disponible en este momento.
                  </div>
                )}
              </div>
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-[#e5e5e5] bg-[#f7f7f7] p-6 text-center">
                <span className="flex size-16 items-center justify-center rounded-2xl bg-[#e9e9e9] text-[#333]">
                  <FileText className="h-8 w-8" />
                </span>
                <h2 className="mt-4 text-lg font-extrabold">Material disponible</h2>
                <p className="mt-1 max-w-md text-sm text-[#777]">{materialFilename ?? content.material_type ?? "Recurso ICFES"}</p>
                {materialUrl ? (
                  <a
                    href={materialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#171717] px-5 text-sm font-bold text-white transition hover:bg-[#333]"
                  >
                    Abrir material
                  </a>
                ) : (
                  <p className="mt-4 text-xs text-[#888]">El enlace temporal del archivo no está disponible.</p>
                )}
              </div>
            )}

            <h1 className="mt-5 text-2xl font-black tracking-tight sm:text-3xl">{content.title}</h1>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src={content.creatorAvatarUrl || "/avatars/default-user.webp"}
                  alt={"Foto de perfil de " + (content.creator_name || "Profesor PeakScore")}
                  width={44}
                  height={44}
                  loading="lazy"
                  decoding="async"
                  className="size-11 shrink-0 rounded-full border border-[#e4e4e4] bg-[#f2f2f2] object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-[#111]">{content.creator_name || "Profesor PeakScore"}</p>
                  <p className="mt-1 text-xs text-[#777]">{content.subject}</p>
                </div>
              </div>
              {canInteract ? (
                <CreatorContentActions
                  contentId={content.id}
                  creatorId={content.creatorId}
                  initialLikes={content.likeCount}
                  initialDislikes={content.dislikeCount}
                  initialFollowers={content.followerCount}
                  initialReaction={content.viewerReaction}
                  initialFollowing={content.isFollowing}
                  isOwnContent={content.isOwnContent}
                />
              ) : (
                <div className="text-xs text-[#777]">Interacciones no disponibles</div>
              )}
            </div>

            <section className="mt-5 rounded-xl bg-[#f1f1f1] px-4 py-3 text-sm text-[#202020]">
              <div className="mb-1 flex flex-wrap items-center gap-x-2 text-xs font-bold">
                <span>{viewCount.toLocaleString("es-CO")} vistas</span>
                <span>{relativePublicationDate(content.publishedAt)}</span>
              </div>
              {content.description.trim() && (
                <p className={"whitespace-pre-wrap text-sm leading-6 " + (descriptionExpanded ? "" : "line-clamp-2")}>
                  {content.description}
                </p>
              )}
              {content.description.trim().length > 150 && (
                <button
                  type="button"
                  onClick={() => setDescriptionExpanded((expanded) => !expanded)}
                  className="mt-1 text-xs font-extrabold text-[#252525] hover:underline"
                >
                  {descriptionExpanded ? "Mostrar menos" : "más"}
                </button>
              )}
              {content.material_topic && (
                <p className="mt-2 text-xs font-semibold text-[#555]">Tema ICFES: {content.material_topic}</p>
              )}
            </section>

            {content.content_type === "course" && canInteract && (
              <CreatorContentComments contentId={content.id} creatorId={content.creatorId} initialCount={content.commentCount} />
            )}
          </section>

          <aside className="min-w-0 space-y-6">
            {content.content_type === "course" ? (
              <section>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-base font-black">Contenido del curso</h2>
                  <span className="text-[10px] font-semibold text-[#777]">{playable.length} capítulos</span>
                </div>
                {playable.length > 0 ? (
                  <div className="space-y-2">
                    {playable.map((chapter, index) => (
                      <button
                        key={chapter.id}
                        type="button"
                        onClick={() => {
                          if (chapter.id === activeChapterId) {
                            void playerVideoRef.current?.play().catch(() => undefined);
                          } else {
                            setActiveChapterId(chapter.id);
                            setShouldAutoplayChapter(true);
                          }
                          requestAnimationFrame(() => {
                            playerContainerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                          });
                        }}
                        aria-pressed={activeChapterId === chapter.id}
                        className={"flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors " + (activeChapterId === chapter.id ? "bg-[#eeeeee]" : "hover:bg-[#f3f3f3]")}
                      >
                        <span className="relative block aspect-video w-[124px] shrink-0 overflow-hidden rounded-lg bg-[#171717]">
                          {thumbnailUrl ? (
                            <img src={thumbnailUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                          ) : chapter.signedUrl ? (
                            <VideoFrameThumbnail src={chapter.signedUrl} alt={"Vista previa de " + chapter.title} className="absolute inset-0 h-full w-full" showDuration={false} />
                          ) : (
                            <span className="absolute inset-0 flex items-center justify-center text-white/75"><Video className="h-5 w-5" /></span>
                          )}
                                                    <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-white">{String(index + 1).padStart(2, "0")}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block line-clamp-2 text-xs font-bold leading-5 text-[#202020]">{chapter.title}</span>
                          <span className="mt-1 block text-[10px] text-[#777]">Capítulo {index + 1}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl bg-[#f3f3f3] p-4 text-xs leading-5 text-[#777]">Todavía no hay capítulos disponibles.</p>
                )}
              </section>
            ) : (
              <section className="rounded-xl border border-[#e5e5e5] p-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-[#444]" />
                  <h2 className="text-base font-black">Ficha del material</h2>
                </div>
                <p className="mt-4 rounded-lg bg-[#f2f2f2] p-4 text-sm font-semibold text-[#333]">{content.material_type}</p>
                <p className="mt-3 text-xs leading-5 text-[#777]">{content.subject} · {content.material_topic}</p>
              </section>
            )}

            <section>
              <h2 className="mb-3 text-base font-black">Más vídeos del Explorador</h2>
              {recommendations.length > 0 ? (
                <div className="space-y-3">
                  {recommendations.map((item) => (
                    <Link key={item.id} href={"/explorador/" + item.id} prefetch className="group flex min-w-0 gap-3 rounded-xl p-1.5 transition-colors hover:bg-[#f3f3f3]">
                      <span className="relative block aspect-video w-[142px] shrink-0 overflow-hidden rounded-lg bg-[#171717]">
                        {item.thumbnailUrl ? (
                          <img src={item.thumbnailUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                        ) : item.previewVideoUrl ? (
                          <VideoFrameThumbnail src={item.previewVideoUrl} alt={"Vista previa de " + item.title} className="absolute inset-0 h-full w-full" />
                        ) : (
                          <span className="absolute inset-0 flex items-center justify-center text-white/70"><Video className="h-5 w-5" /></span>
                        )}
                        {item.thumbnailUrl && item.previewVideoUrl && <VideoDurationBadge src={item.previewVideoUrl} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block line-clamp-2 text-xs font-bold leading-5 text-[#202020] group-hover:text-black">{item.title}</span>
                        <span className="mt-1 block truncate text-[10px] text-[#777]">{item.creatorName}</span>
                        <span className="mt-1 block text-[10px] text-[#777]">
                          {item.viewCount.toLocaleString("es-CO")} vistas · {item.likeCount.toLocaleString("es-CO")} me gusta
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#888]">Todavía no hay más vídeos disponibles.</p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
