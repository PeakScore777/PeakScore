import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ChispasFeed, { type ChispaFeedItem } from "@/components/aprender/ChispasFeed";

export const dynamic = "force-dynamic";

function shuffleChispaRows<T>(values: T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

type ChispaRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  subject: string;
  creator_name: string | null;
  published_at: string | null;
};

type AssetRow = {
  content_id: string;
  asset_type: "course_video" | "thumbnail";
  object_path: string;
};

type EngagementRow = {
  content_id: string;
  like_count: number | string | null;
  dislike_count: number | string | null;
  viewer_reaction: "like" | "dislike" | null;
  follower_count: number | string | null;
  is_following: boolean | null;
  view_count: number | string | null;
  comment_count: number | string | null;
};

type CreatorProfileRow = {
  id: string;
  full_name: string | null;
  display_name: string | null;
  account_name: string | null;
  avatar_url: string | null;
};

export default async function ChispasPage({
  searchParams,
}: {
  searchParams: Promise<{ video?: string | string[]; returnTo?: string | string[] }>;
}) {
  const query = await searchParams;
  const requestedVideoId = typeof query.video === "string" ? query.video : null;
  const requestedReturnTo = typeof query.returnTo === "string" ? query.returnTo : "";
  const returnTo = requestedReturnTo.startsWith("/")
    && !requestedReturnTo.startsWith("//")
    && !requestedReturnTo.includes("\\")
    && (requestedReturnTo.startsWith("/canal/") || requestedReturnTo === "/explorador" || requestedReturnTo.startsWith("/explorador/") || requestedReturnTo === "/aprender/mira-y-aprende")
    ? requestedReturnTo
    : "/explorador";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const nextPath = requestedVideoId
      ? "/chispas?video=" + encodeURIComponent(requestedVideoId) + "&returnTo=" + encodeURIComponent(returnTo)
      : "/chispas?returnTo=" + encodeURIComponent(returnTo);
    redirect("/login?next=" + encodeURIComponent(nextPath));
  }

  const { data: latestRows, error: feedError } = await supabase
    .from("creator_contents")
    .select("id,owner_id,title,description,subject,creator_name,published_at")
    .eq("is_short", true)
    .eq("content_type", "course")
    .eq("publication_status", "published")
    .eq("access_type", "free")
    .eq("visibility", "public")
    .order("published_at", { ascending: false })
    .limit(24);

  if (feedError) {
    console.error("[Chispas] Could not load public feed.", feedError);
  }
  let rows = shuffleChispaRows((latestRows ?? []) as ChispaRow[]);

  if (requestedVideoId && !rows.some((item) => item.id === requestedVideoId)) {
    const { data: requestedRow } = await supabase
      .from("creator_contents")
      .select("id,owner_id,title,description,subject,creator_name,published_at")
      .eq("id", requestedVideoId)
      .eq("is_short", true)
      .eq("content_type", "course")
      .eq("publication_status", "published")
      .eq("access_type", "free")
      .eq("visibility", "public")
      .maybeSingle();
    if (requestedRow) rows = [requestedRow as ChispaRow, ...rows];
  } else if (requestedVideoId) {
    const selectedItem = rows.find((item) => item.id === requestedVideoId)!;
    rows = [
      selectedItem,
      ...shuffleChispaRows(rows.filter((item) => item.id !== requestedVideoId)),
    ];
  }

  if (!rows.length) return <ChispasFeed key={requestedVideoId ?? "latest"} items={[]} initialVideoId={requestedVideoId ?? undefined} initialHasMore={false} initialOffset={0} returnTo={returnTo}/>;

  const ids = rows.map((item) => item.id);
  const ownerIds = Array.from(new Set(rows.map((item) => item.owner_id)));
  const [
    { data: assets, error: assetsError },
    creatorProfiles,
    { data: savedRows },
    { data: engagementRows, error: engagementError },
  ] = await Promise.all([
    supabase
      .from("creator_content_assets")
      .select("content_id,asset_type,object_path")
      .in("content_id", ids)
      .in("asset_type", ["course_video", "thumbnail"])
      .eq("upload_status", "uploaded")
      .order("created_at", { ascending: false }),
    Promise.all(ownerIds.map(async (ownerId) => {
      const { data, error } = await supabase.rpc("get_public_creator_channel_profile", {
        p_creator_id: ownerId,
      });
      if (error) {
        console.warn("[Chispas] Could not load public Creator channel profile.", { ownerId, error });
        return null;
      }
      return data && typeof data === "object" ? data as CreatorProfileRow : null;
    })),
    supabase
      .from("creator_short_video_saves")
      .select("content_id")
      .eq("user_id", user.id)
      .in("content_id", ids),
    supabase.rpc("get_creator_chispas_engagement", { p_content_ids: ids }),
  ]);

  if (assetsError) console.warn("[Chispas] Could not load public short-video assets.", assetsError);
  if (engagementError) console.warn("[Chispas] Could not load aggregated engagement.", engagementError);

  const pathByContent = new Map<string, { video?: string; thumbnail?: string }>();
  for (const asset of (assets ?? []) as AssetRow[]) {
    const current = pathByContent.get(asset.content_id) ?? {};
    if (asset.asset_type === "course_video" && !current.video) current.video = asset.object_path;
    if (asset.asset_type === "thumbnail" && !current.thumbnail) current.thumbnail = asset.object_path;
    pathByContent.set(asset.content_id, current);
  }

  const allPaths = Array.from(new Set(
    Array.from(pathByContent.values()).flatMap((entry) => [entry.video, entry.thumbnail]).filter((value): value is string => Boolean(value)),
  ));
  const { data: signedRows } = allPaths.length
    ? await supabase.storage.from("creator-content").createSignedUrls(allPaths, 60 * 60)
    : { data: [] };
  const signedUrlByPath = new Map<string, string>();
  (signedRows ?? []).forEach((entry, index) => {
    const objectPath = entry.path || allPaths[index];
    if (objectPath && entry.signedUrl) signedUrlByPath.set(objectPath, entry.signedUrl);
  });

  const profileById = new Map(
    creatorProfiles
      .filter((profile): profile is CreatorProfileRow => profile !== null)
      .map((profile) => [profile.id, profile]),
  );
  const engagementById = new Map(
    ((engagementRows ?? []) as EngagementRow[]).map((row) => [row.content_id, row]),
  );
  const savedIds = new Set((savedRows ?? []).map((row) => row.content_id));

  const items: ChispaFeedItem[] = rows.flatMap((item) => {
    const assetPaths = pathByContent.get(item.id);
    const videoUrl = assetPaths?.video ? signedUrlByPath.get(assetPaths.video) : null;
    if (!videoUrl) return [];
    const profile = profileById.get(item.owner_id);
    const engagement = engagementById.get(item.id);
    const avatarUrl = profile?.avatar_url || "/avatars/default-user.webp";
    return [{
      id: item.id,
      ownerId: item.owner_id,
      title: item.title,
      description: item.description,
      subject: item.subject,
      creatorName: profile?.full_name?.trim() || profile?.display_name?.trim() || "Profesor PeakScore",
      creatorHandle: profile?.account_name?.trim().replace(/^@+/, "") || "",
      avatarUrl,
      videoUrl,
      thumbnailUrl: assetPaths?.thumbnail ? signedUrlByPath.get(assetPaths.thumbnail) ?? null : null,
      likes: Math.max(0, Number(engagement?.like_count ?? 0)),
      dislikes: Math.max(0, Number(engagement?.dislike_count ?? 0)),
      views: Math.max(0, Number(engagement?.view_count ?? 0)),
      followers: Math.max(0, Number(engagement?.follower_count ?? 0)),
      reaction: engagement?.viewer_reaction ?? null,
      following: Boolean(engagement?.is_following),
      saved: savedIds.has(item.id),
      commentCount: Math.max(0, Number(engagement?.comment_count ?? 0)),
      isOwnContent: item.owner_id === user.id,
    }];
  });

  return <ChispasFeed key={requestedVideoId ?? "latest"} items={items} initialVideoId={requestedVideoId ?? undefined} initialHasMore={(latestRows ?? []).length === 24} initialOffset={(latestRows ?? []).length} returnTo={returnTo}/>;
}
