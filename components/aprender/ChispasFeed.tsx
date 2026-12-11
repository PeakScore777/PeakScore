"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Bookmark,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Send,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import CreatorContentComments from "./CreatorContentComments";
import { supabase } from "@/lib/supabase/browser";

type Reaction = "like" | "dislike" | null;

export type ChispaFeedItem = {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  subject: string;
  creatorName: string;
  creatorHandle: string;
  avatarUrl: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  likes: number;
  dislikes: number;
  views: number;
  followers: number;
  reaction: Reaction;
  following: boolean;
  saved: boolean;
  commentCount: number;
  isOwnContent: boolean;
};

type ReactionState = { likes: number; reaction: Reaction };
type FeedProps = {
  items: ChispaFeedItem[];
  initialVideoId?: string;
  initialHasMore?: boolean;
  initialOffset?: number;
};

type ChispaPageRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  subject: string;
  creator_name: string | null;
};

type ChispaAssetRow = { content_id: string; asset_type: "course_video" | "thumbnail"; object_path: string };
type ChispaProfileRow = { user_id: string; display_name: string | null; account_name: string | null; avatar_path: string | null };
type ChispaStatsRow = {
  content_id: string;
  like_count: number | string;
  dislike_count: number | string;
  viewer_reaction: Reaction;
  follower_count: number | string;
  is_following: boolean;
  view_count: number | string;
  comment_count: number | string;
};

const CHISPAS_PAGE_SIZE = 12;

function formatCount(value: number) {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1).replace(".", ",") + " M";
  if (value >= 1_000) return (value / 1_000).toFixed(value >= 10_000 ? 0 : 1).replace(".", ",") + " mil";
  return String(Math.max(0, value));
}

export default function ChispasFeed({
  items,
  initialVideoId,
  initialHasMore = false,
  initialOffset = items.length,
}: FeedProps) {
  const [feedItems, setFeedItems] = useState(items);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const nextOffsetRef = useRef(initialOffset);
  const loadingMoreRef = useRef(false);

  const orderedItems = useMemo(() => {
    if (!initialVideoId) return feedItems;
    const index = feedItems.findIndex((item) => item.id === initialVideoId);
    if (index <= 0) return feedItems;
    return [feedItems[index], ...feedItems.slice(0, index), ...feedItems.slice(index + 1)];
  }, [feedItems, initialVideoId]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [error, setError] = useState("");
  const [engagement, setEngagement] = useState<Map<string, ReactionState>>(
    () => new Map(orderedItems.map((item) => [item.id, { likes: item.likes, reaction: item.reaction }])),
  );
  const [savedIds, setSavedIds] = useState<Set<string>>(
    () => new Set(orderedItems.filter((item) => item.saved).map((item) => item.id)),
  );
  const [followingIds, setFollowingIds] = useState<Set<string>>(
    () => new Set(orderedItems.filter((item) => item.following).map((item) => item.ownerId)),
  );
  const viewportRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const activeIndexRef = useRef(0);
  const actionQueueRef = useRef<Map<string, Promise<void>>>(new Map());
  const viewSessionByIdRef = useRef<Map<string, string>>(new Map());
  const viewSessionStartRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const viewHeartbeatAtRef = useRef<Map<string, number>>(new Map());
  const [viewCounts, setViewCounts] = useState<Map<string, number>>(
    () => new Map(orderedItems.map((item) => [item.id, item.views])),
  );
  const [playbackProgress, setPlaybackProgress] = useState<Map<string, number>>(new Map());
  const progressUpdateAtRef = useRef<Map<string, number>>(new Map());

  const activeItem = orderedItems[activeIndex] ?? orderedItems[0];
  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const from = nextOffsetRef.current;
      const to = from + CHISPAS_PAGE_SIZE - 1;
      const { data, error: queryError } = await supabase
        .from("creator_contents")
        .select("id,owner_id,title,description,subject,creator_name")
        .eq("is_short", true)
        .eq("content_type", "course")
        .eq("publication_status", "published")
        .eq("access_type", "free")
        .eq("visibility", "public")
        .order("published_at", { ascending: false })
        .range(from, to);
      if (queryError) throw queryError;
      const rows = (data ?? []) as ChispaPageRow[];
      nextOffsetRef.current = from + rows.length;
      if (rows.length < CHISPAS_PAGE_SIZE) setHasMore(false);
      if (!rows.length) return;

      const ids = rows.map((row) => row.id);
      const ownerIds = Array.from(new Set(rows.map((row) => row.owner_id)));
      const [
        { data: assets, error: assetsError },
        { data: profiles },
        { data: savedRows },
        { data: statsRows, error: statsError },
      ] = await Promise.all([
        supabase
          .from("creator_content_assets")
          .select("content_id,asset_type,object_path")
          .in("content_id", ids)
          .in("asset_type", ["course_video", "thumbnail"])
          .eq("upload_status", "uploaded")
          .order("created_at", { ascending: false }),
        supabase
          .from("community_member_profiles")
          .select("user_id,display_name,account_name,avatar_path")
          .in("user_id", ownerIds),
        supabase
          .from("creator_short_video_saves")
          .select("content_id")
          .in("content_id", ids),
        supabase.rpc("get_creator_chispas_engagement", { p_content_ids: ids }),
      ]);
      if (assetsError) throw assetsError;
      if (statsError) throw statsError;

      const pathById = new Map<string, { video?: string; thumbnail?: string }>();
      for (const asset of (assets ?? []) as ChispaAssetRow[]) {
        const paths = pathById.get(asset.content_id) ?? {};
        if (asset.asset_type === "course_video" && !paths.video) paths.video = asset.object_path;
        if (asset.asset_type === "thumbnail" && !paths.thumbnail) paths.thumbnail = asset.object_path;
        pathById.set(asset.content_id, paths);
      }
      const uniquePaths = Array.from(new Set(
        Array.from(pathById.values()).flatMap((paths) => [paths.video, paths.thumbnail])
          .filter((value): value is string => Boolean(value)),
      ));
      const { data: signedRows } = uniquePaths.length
        ? await supabase.storage.from("creator-content").createSignedUrls(uniquePaths, 60 * 60)
        : { data: [] };
      const signedUrlByPath = new Map<string, string>();
      (signedRows ?? []).forEach((entry, index) => {
        const objectPath = entry.path || uniquePaths[index];
        if (objectPath && entry.signedUrl) signedUrlByPath.set(objectPath, entry.signedUrl);
      });

      const profileById = new Map(
        ((profiles ?? []) as ChispaProfileRow[]).map((profile) => [profile.user_id, profile]),
      );
      const statsById = new Map(
        ((statsRows ?? []) as ChispaStatsRow[]).map((row) => [row.content_id, row]),
      );
      const savedIdSet = new Set((savedRows ?? []).map((row) => row.content_id));
      const { data: session } = await supabase.auth.getSession();
      const userId = session.session?.user.id ?? "";

      const nextItems: ChispaFeedItem[] = rows.flatMap((row) => {
        const paths = pathById.get(row.id);
        const videoUrl = paths?.video ? signedUrlByPath.get(paths.video) : null;
        if (!videoUrl) return [];
        const profile = profileById.get(row.owner_id);
        const stats = statsById.get(row.id);
        const avatarUrl = profile?.avatar_path
          ? supabase.storage.from("community-profile-avatars").getPublicUrl(profile.avatar_path).data.publicUrl
          : "/avatars/default-user.webp";
        return [{
          id: row.id,
          ownerId: row.owner_id,
          title: row.title,
          description: row.description,
          subject: row.subject,
          creatorName: profile?.display_name?.trim() || row.creator_name || "Profesor PeakScore",
          creatorHandle: profile?.account_name?.trim().replace(/^@+/, "") || "",
          avatarUrl,
          videoUrl,
          thumbnailUrl: paths?.thumbnail ? signedUrlByPath.get(paths.thumbnail) ?? null : null,
          likes: Math.max(0, Number(stats?.like_count ?? 0)),
          dislikes: Math.max(0, Number(stats?.dislike_count ?? 0)),
          views: Math.max(0, Number(stats?.view_count ?? 0)),
          followers: Math.max(0, Number(stats?.follower_count ?? 0)),
          reaction: stats?.viewer_reaction ?? null,
          following: Boolean(stats?.is_following),
          saved: savedIdSet.has(row.id),
          commentCount: Math.max(0, Number(stats?.comment_count ?? 0)),
          isOwnContent: row.owner_id === userId,
        }];
      });

      const newIds = new Set<string>();
      setFeedItems((current) => {
        const existing = new Set(current.map((item) => item.id));
        const uniqueItems = nextItems.filter((item) => !existing.has(item.id) && !newIds.has(item.id));
        uniqueItems.forEach((item) => newIds.add(item.id));
        return [...current, ...uniqueItems];
      });
      setEngagement((current) => {
        const next = new Map(current);
        nextItems.forEach((item) => {
          if (!next.has(item.id)) next.set(item.id, { likes: item.likes, reaction: item.reaction });
        });
        return next;
      });
      setViewCounts((current) => {
        const next = new Map(current);
        nextItems.forEach((item) => next.set(item.id, item.views));
        return next;
      });
      setSavedIds((current) => {
        const next = new Set(current);
        nextItems.forEach((item) => { if (item.saved) next.add(item.id); });
        return next;
      });
      setFollowingIds((current) => {
        const next = new Set(current);
        nextItems.forEach((item) => { if (item.following) next.add(item.ownerId); });
        return next;
      });
    } catch (loadError) {
      console.warn("[Chispas] Could not load the next feed page.", loadError);
      setError("No se pudieron cargar más Chispas. Sigue bajando para reintentar.");
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [hasMore]);


  const startViewSession = useCallback(async (item: ChispaFeedItem) => {
    if (item.isOwnContent || viewSessionByIdRef.current.has(item.id)) return viewSessionByIdRef.current.get(item.id) ?? null;
    const pending = viewSessionStartRef.current.get(item.id);
    if (pending) return pending;
    const request = (async () => {
      const { data, error: startError } = await supabase.rpc("start_creator_content_view_session", {
        p_content_id: item.id,
      });
      if (startError) return null;
      if (typeof data === "string" && data.length > 0) {
        viewSessionByIdRef.current.set(item.id, data);
        viewHeartbeatAtRef.current.set(item.id, Date.now());
        return data;
      }
      return null;
    })();
    viewSessionStartRef.current.set(item.id, request);
    try {
      return await request;
    } finally {
      viewSessionStartRef.current.delete(item.id);
    }
  }, []);

  const recordViewProgress = useCallback(async (item: ChispaFeedItem, positionSeconds: number) => {
    if (item.isOwnContent || !Number.isFinite(positionSeconds)) return;
    const lastHeartbeat = viewHeartbeatAtRef.current.get(item.id) ?? 0;
    if (Date.now() - lastHeartbeat < 9000) return;
    const sessionId = viewSessionByIdRef.current.get(item.id) ?? await startViewSession(item);
    if (!sessionId) return;
    viewHeartbeatAtRef.current.set(item.id, Date.now());
    const { data, error: heartbeatError } = await supabase.rpc("heartbeat_creator_content_view_session", {
      p_session_id: sessionId,
      p_position_seconds: Math.max(0, Math.min(86400, positionSeconds)),
    });
    if (heartbeatError) return;
    const result = data && typeof data === "object" ? data as { view_count?: number; expired?: boolean } : {};
    if (result.expired) {
      viewSessionByIdRef.current.delete(item.id);
      viewHeartbeatAtRef.current.delete(item.id);
      return;
    }
    if (typeof result.view_count === "number" && Number.isFinite(result.view_count)) {
      setViewCounts((current) => {
        const next = new Map(current);
        next.set(item.id, result.view_count!);
        return next;
      });
    }
  }, [startViewSession]);


  const setVideoRef = useCallback((id: string, element: HTMLVideoElement | null) => {
    if (element) videoRefs.current.set(id, element);
    else videoRefs.current.delete(id);
  }, []);

  const goTo = useCallback((index: number) => {
    const safeIndex = Math.max(0, Math.min(orderedItems.length - 1, index));
    activeIndexRef.current = safeIndex;
    setActiveIndex(safeIndex);
    const target = viewportRef.current?.querySelector<HTMLElement>('[data-chispa-index="' + safeIndex + '"]');
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [orderedItems.length]);

  useEffect(() => {
    if (!hasMore || activeIndex < orderedItems.length - 3) return;
    // Start pagination after the current effect flush. loadMore updates React state.
    const frame = window.requestAnimationFrame(() => {
      void loadMore();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeIndex, hasMore, loadMore, orderedItems.length]);

  useEffect(() => {
    const root = viewportRef.current;
    if (!root) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>("[data-chispa-index]"));
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const index = Number((visible.target as HTMLElement).dataset.chispaIndex);
      if (Number.isInteger(index) && index !== activeIndexRef.current) {
        activeIndexRef.current = index;
        setActiveIndex(index);
        setPaused(false);
        setCommentsOpen(false);
        setError("");
      }
    }, { root, threshold: [0.45, 0.65, 0.82] });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [orderedItems.length]);

  useEffect(() => {
    orderedItems.forEach((item, index) => {
      const video = videoRefs.current.get(item.id);
      if (!video) return;
      const active = index === activeIndex;
      video.muted = muted;
      if (active && !paused) {
        void video.play().catch(() => {
          // Autoplay may be blocked until the first user gesture; the play control remains available.
          setPaused(true);
        });
      } else {
        video.pause();
      }
    });
  }, [activeIndex, muted, paused, orderedItems]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (commentsOpen) {
        if (event.key === "Escape") setCommentsOpen(false);
        return;
      }
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        goTo(activeIndexRef.current + 1);
      } else if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        goTo(activeIndexRef.current - 1);
      } else if (event.code === "Space" && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement)) {
        event.preventDefault();
        setPaused((value) => !value);
      } else if (event.key.toLowerCase() === "m") {
        setMuted((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commentsOpen, goTo]);

  const updateReaction = async (item: ChispaFeedItem) => {
    const previous = engagement.get(item.id) ?? { likes: item.likes, reaction: item.reaction };
    const target: Reaction = previous.reaction === "like" ? null : "like";
    const nextLikes = Math.max(0, previous.likes + (target === "like" ? 1 : 0) - (previous.reaction === "like" ? 1 : 0));
    const optimistic = new Map(engagement);
    optimistic.set(item.id, { likes: nextLikes, reaction: target });
    setEngagement(optimistic);
    setError("");

    const queue = actionQueueRef.current.get(item.id) ?? Promise.resolve();
    const nextQueue = queue.catch(() => undefined).then(async () => {
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      const userId = session.session?.user.id;
      if (sessionError || !userId) throw new Error("Inicia sesión para dar Me gusta.");
      if (target === null) {
        const { error: deleteError } = await supabase.from("creator_content_reactions")
          .delete().eq("content_id", item.id).eq("user_id", userId);
        if (deleteError) throw deleteError;
      } else {
        const { error: writeError } = await supabase.from("creator_content_reactions").upsert({
          content_id: item.id,
          user_id: userId,
          reaction: target,
          updated_at: new Date().toISOString(),
        }, { onConflict: "content_id,user_id" });
        if (writeError) throw writeError;
      }
    }).catch((writeError) => {
      setEngagement((current) => {
        const next = new Map(current);
        next.set(item.id, previous);
        return next;
      });
      setError(writeError instanceof Error ? writeError.message : "No se pudo guardar el Me gusta.");
    }).finally(() => {
      if (actionQueueRef.current.get(item.id) === nextQueue) actionQueueRef.current.delete(item.id);
    });
    actionQueueRef.current.set(item.id, nextQueue);
    await nextQueue;
  };

  const toggleSave = async (item: ChispaFeedItem) => {
    const hadSaved = savedIds.has(item.id);
    setSavedIds((current) => {
      const next = new Set(current);
      if (hadSaved) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
    setError("");
    try {
      const { data: session, error: authError } = await supabase.auth.getSession();
      const userId = session.session?.user.id;
      if (authError || !userId) throw new Error("Inicia sesión para guardar videos.");
      const result = hadSaved
        ? await supabase.from("creator_short_video_saves").delete().eq("content_id", item.id).eq("user_id", userId)
        : await supabase.from("creator_short_video_saves").insert({ content_id: item.id, user_id: userId });
      if (result.error) throw result.error;
    } catch (saveError) {
      setSavedIds((current) => {
        const next = new Set(current);
        if (hadSaved) next.add(item.id);
        else next.delete(item.id);
        return next;
      });
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el video.");
    }
  };

  const toggleFollow = async (item: ChispaFeedItem) => {
    if (item.isOwnContent) return;
    const wasFollowing = followingIds.has(item.ownerId);
    setFollowingIds((current) => {
      const next = new Set(current);
      if (wasFollowing) next.delete(item.ownerId);
      else next.add(item.ownerId);
      return next;
    });
    try {
      const { data: session, error: authError } = await supabase.auth.getSession();
      const userId = session.session?.user.id;
      if (authError || !userId) throw new Error("Inicia sesión para seguir al profesor.");
      const result = wasFollowing
        ? await supabase.from("creator_creator_follows").delete().eq("creator_id", item.ownerId).eq("follower_id", userId)
        : await supabase.from("creator_creator_follows").insert({ creator_id: item.ownerId, follower_id: userId });
      if (result.error) throw result.error;
    } catch (followError) {
      setFollowingIds((current) => {
        const next = new Set(current);
        if (wasFollowing) next.add(item.ownerId);
        else next.delete(item.ownerId);
        return next;
      });
      setError(followError instanceof Error ? followError.message : "No se pudo seguir al profesor.");
    }
  };

  const shareItem = async (item: ChispaFeedItem) => {
    const url = window.location.origin + "/chispas?video=" + encodeURIComponent(item.id);
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title, text: item.description, url });
      } else {
        await navigator.clipboard.writeText(url);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 1600);
      }
    } catch (shareError) {
      if (shareError instanceof Error && shareError.name !== "AbortError") {
        try {
          await navigator.clipboard.writeText(url);
          setShareCopied(true);
          window.setTimeout(() => setShareCopied(false), 1600);
        } catch {
          setError("No se pudo compartir el enlace.");
        }
      }
    }
  };

  if (!orderedItems.length) {
    return (
      <main className="grid min-h-[calc(100dvh-76px)] place-items-center bg-[#080808] px-5 text-white">
        <div className="max-w-sm text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full border border-white/10 bg-white/[.04]"><Play className="size-6"/></span>
          <h1 className="mt-4 text-2xl font-black">Todavía no hay Chispas</h1>
          <p className="mt-2 text-sm text-white/55">Los videos verticales aparecerán aquí cuando un profesor los publique y sean aprobados.</p>
          <Link href="/profesor" className="mt-5 inline-flex rounded-full bg-white px-5 py-2.5 text-xs font-bold text-black">Ir a Creator</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-[calc(100dvh-76px)] overflow-hidden bg-[#080808] text-white">
      <div className="pointer-events-none absolute left-4 top-4 z-30 flex items-center gap-2 text-xs font-black tracking-wide text-white">
        <span className="grid size-8 place-items-center rounded-full border border-white/20 bg-black/60"><Play className="ml-0.5 size-3.5 fill-white"/></span>
        CHISPAS
      </div>
      <Link href="/" aria-label="Volver al inicio" className="absolute right-4 top-4 z-30 inline-flex size-9 items-center justify-center rounded-full bg-black/55 text-white/80 backdrop-blur transition hover:bg-black/80 hover:text-white"><ArrowLeft className="size-4"/></Link>

      <div ref={viewportRef} tabIndex={0} className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {orderedItems.map((item, index) => {
          const active = index === activeIndex;
          const stats = engagement.get(item.id) ?? { likes: item.likes, reaction: item.reaction };
          const saved = savedIds.has(item.id);
          const following = followingIds.has(item.ownerId);
          return (
            <section key={item.id} data-chispa-index={index} className="relative flex h-[calc(100dvh-76px)] min-h-[500px] snap-start snap-always items-center justify-center px-3 py-3 sm:px-5">
              <div className="relative flex h-full max-h-[880px] min-w-0 items-center justify-center gap-4 sm:gap-6">
                <div className="relative h-full max-h-[880px] aspect-[9/16] max-w-[calc(100vw-92px)] overflow-hidden rounded-2xl border border-white/10 bg-[#121212] shadow-[0_20px_80px_rgba(0,0,0,.65)]">
                  <video
                    ref={(element) => setVideoRef(item.id, element)}
                    src={item.videoUrl}
                    poster={item.thumbnailUrl ?? undefined}
                    preload={active ? "auto" : index === activeIndex + 1 ? "metadata" : "none"}
                    autoPlay={active && !paused}
                    loop
                    playsInline
                    muted={muted}
                    onClick={() => active && setPaused((value) => !value)}
                    onPlay={() => {
                      if (active) void startViewSession(item);
                    }}
                    onTimeUpdate={(event) => {
                      const video = event.currentTarget;
                      if (!active || !Number.isFinite(video.duration) || video.duration <= 0) return;
                      const percent = Math.max(0, Math.min(100, video.currentTime / video.duration * 100));
                      const now = Date.now();
                      if (now - (progressUpdateAtRef.current.get(item.id) ?? 0) >= 250) {
                        progressUpdateAtRef.current.set(item.id, now);
                        setPlaybackProgress((current) => {
                          const next = new Map(current);
                          next.set(item.id, percent);
                          return next;
                        });
                      }
                      void recordViewProgress(item, video.currentTime);
                    }}
                    className="size-full cursor-pointer bg-black object-contain"
                  />
                  {active && paused && (
                    <button type="button" onClick={() => setPaused(false)} aria-label="Reproducir video" className="absolute inset-0 grid place-items-center bg-black/10">
                      <span className="flex size-16 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur"><Play className="ml-1 size-7 fill-white"/></span>
                    </button>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/35 to-transparent"/>
                  <div className="absolute inset-x-4 bottom-5 z-10">
                    <div className="flex items-center gap-2">
                      <Image src={item.avatarUrl} alt="" width={36} height={36} unoptimized className="size-9 rounded-full border border-white/30 object-cover"/>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-black text-white">{item.creatorName}</p>
                        <p className="truncate text-[10px] text-white/60">{item.creatorHandle ? "@" + item.creatorHandle : item.subject}</p>
                      </div>
                      {!item.isOwnContent && (
                        <button type="button" onClick={() => void toggleFollow(item)} className={"ml-1 h-8 shrink-0 rounded-full px-3 text-[10px] font-black transition " + (following ? "border border-white/55 bg-black/40 text-white" : "bg-[#ed315b] text-white hover:bg-[#ff456f]")}>
                          {following ? "Siguiendo" : "Seguir"}
                        </button>
                      )}
                    </div>
                    <h2 className="mt-3 line-clamp-2 text-sm font-black leading-5 text-white sm:text-base">{item.title}</h2>
                    <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-white/80">{item.description}</p>
                    <p className="mt-2 text-[10px] font-semibold text-white/65">{item.subject} · {formatCount(viewCounts.get(item.id) ?? item.views)} vistas</p>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 z-20 h-[2px] bg-white/20">
                    <div className="h-full bg-white/90 transition-[width] duration-150" key={item.id} style={{ width: (playbackProgress.get(item.id) ?? 0) + "%" }}/>
                  </div>
                  <button type="button" onClick={() => setMuted((value) => !value)} aria-label={muted ? "Activar sonido" : "Silenciar"} className="absolute right-3 top-3 z-10 inline-flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/75">
                    {muted ? <VolumeX className="size-4"/> : <Volume2 className="size-4"/>}
                  </button>
                  <button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Reproducir" : "Pausar"} className="absolute left-3 top-3 z-10 inline-flex size-9 items-center justify-center rounded-full bg-black/45 text-white/85 backdrop-blur hover:bg-black/70">
                    {paused ? <Play className="size-4 fill-white"/> : <Pause className="size-4"/>}
                  </button>
                </div>

                <aside className="flex h-[70%] max-h-[610px] shrink-0 flex-col items-center justify-end gap-5">
                  <button type="button" onClick={() => void updateReaction(item)} aria-pressed={stats.reaction === "like"} aria-label="Me gusta" className={"flex flex-col items-center gap-1 transition " + (stats.reaction === "like" ? "text-[#ff416b]" : "text-white")}>
                    <span className={"grid size-11 place-items-center rounded-full bg-black/55 backdrop-blur transition " + (stats.reaction === "like" ? "scale-110" : "hover:bg-black/80")}><Heart className={"size-6 " + (stats.reaction === "like" ? "fill-current" : "")}/></span>
                    <span className="text-[10px] font-black tabular-nums">{formatCount(stats.likes)}</span>
                  </button>
                  <button type="button" onClick={() => setCommentsOpen(true)} aria-label="Abrir comentarios" className="flex flex-col items-center gap-1 text-white">
                    <span className="grid size-11 place-items-center rounded-full bg-black/55 backdrop-blur transition hover:bg-black/80"><MessageCircle className="size-6"/></span>
                    <span className="text-[10px] font-black tabular-nums">{formatCount(item.commentCount)}</span>
                  </button>
                  <button type="button" onClick={() => void toggleSave(item)} aria-pressed={saved} aria-label={saved ? "Quitar de guardados" : "Guardar"} className={"flex flex-col items-center gap-1 " + (saved ? "text-[#f4cb64]" : "text-white")}>
                    <span className="grid size-11 place-items-center rounded-full bg-black/55 backdrop-blur transition hover:bg-black/80"><Bookmark className={"size-6 " + (saved ? "fill-current" : "")}/></span>
                    <span className="text-[10px] font-black">{saved ? "Guardado" : "Guardar"}</span>
                  </button>
                  <button type="button" onClick={() => void shareItem(item)} aria-label="Compartir" className="flex flex-col items-center gap-1 text-white">
                    <span className="grid size-11 place-items-center rounded-full bg-black/55 backdrop-blur transition hover:bg-black/80"><Send className="size-6"/></span>
                    <span className="text-[10px] font-black">{shareCopied ? "Copiado" : "Compartir"}</span>
                  </button>
                </aside>
              </div>
            </section>
          );
        })}
        {loadingMore && (
          <div className="flex h-16 items-center justify-center gap-2 text-xs font-semibold text-white/55" aria-live="polite">
            <span className="size-4 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />
            Cargando más Chispas...
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 sm:flex">
        <button type="button" aria-label="Video anterior" onClick={() => goTo(activeIndex - 1)} disabled={activeIndex === 0} className="pointer-events-auto grid size-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/85 disabled:opacity-25"><ArrowUp className="size-5"/></button>
        <button type="button" aria-label="Siguiente video" onClick={() => goTo(activeIndex + 1)} disabled={activeIndex >= orderedItems.length - 1} className="pointer-events-auto grid size-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/85 disabled:opacity-25"><ArrowDown className="size-5"/></button>
      </div>

      {error && <div role="alert" className="absolute bottom-3 left-1/2 z-40 -translate-x-1/2 rounded-full border border-red-300/20 bg-black/85 px-4 py-2 text-xs text-red-100">{error}</div>}

      {commentsOpen && activeItem && (
        <div className="fixed inset-0 z-[12000] flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommentsOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-label="Comentarios de la Chispa" className="relative max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 text-black shadow-2xl sm:p-6">
            <button type="button" onClick={() => setCommentsOpen(false)} aria-label="Cerrar comentarios" className="absolute right-3 top-3 z-10 grid size-9 place-items-center rounded-full bg-black/5 text-black/70 hover:bg-black/10"><X className="size-4"/></button>
            <CreatorContentComments contentId={activeItem.id} creatorId={activeItem.ownerId} initialCount={activeItem.commentCount}/>
          </section>
        </div>
      )}
    </main>
  );
}
