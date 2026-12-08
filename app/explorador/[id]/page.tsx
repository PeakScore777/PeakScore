import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PublishedCreatorContent from "@/components/aprender/PublishedCreatorContent";

export const metadata = {
  title: "Contenido educativo | PeakScore",
  description: "Clases y materiales gratuitos para preparar Saber 11.",
};

type AssetRow = {
  id: string;
  asset_type: string;
  object_path: string;
  original_filename: string;
};

type ChapterRow = {
  id: string;
  title: string;
  sort_order: number;
  asset_id: string;
};

export default async function ExplorerCreatorContentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: content, error: contentError } = await supabase
    .from("creator_contents")
    .select("id,owner_id,title,description,subject,content_type,creator_name,course_name,material_type,material_topic,publication_status,access_type,visibility,published_at")
    .eq("id", id)
    .maybeSingle();

  if (contentError || !content) notFound();

  const [{ data: communityProfile }, viewInsert] = await Promise.all([
    supabase
      .from("community_member_profiles")
      .select("avatar_path")
      .eq("user_id", content.owner_id)
      .maybeSingle(),
    user.id !== content.owner_id
      && content.publication_status === "published"
      && content.access_type === "free"
      && content.visibility !== "private"
      ? supabase.from("creator_content_views").upsert(
          { content_id: content.id, viewer_id: user.id },
          { onConflict: "content_id,viewer_id", ignoreDuplicates: true },
        )
      : Promise.resolve({ error: null }),
  ]);

  // View tracking is best-effort: the page remains available if the counter
  // table is temporarily unavailable.
  void viewInsert;
  const [{ data: engagementRows }, { data: recommendationRows }] = await Promise.all([
    supabase.rpc("get_creator_content_engagement", { p_content_id: content.id }),
    supabase
      .from("creator_contents")
      .select("id,owner_id,title,subject,creator_name,published_at")
      .eq("content_type", "course")
      .eq("publication_status", "published")
      .eq("access_type", "free")
      .eq("visibility", "public")
      .neq("id", content.id)
      .order("published_at", { ascending: false })
      .limit(6),
  ]);

  const engagement = Array.isArray(engagementRows) ? engagementRows[0] : engagementRows;
  const viewCount = Number(engagement?.view_count ?? 0);
  const creatorAvatarUrl = communityProfile?.avatar_path
    ? supabase.storage.from("community-profile-avatars").getPublicUrl(communityProfile.avatar_path).data.publicUrl
    : "/avatars/default-user.webp";

  const recommendationsRaw = recommendationRows ?? [];
  const recommendationIds = recommendationsRaw.map((item) => item.id);
  const { data: recommendationAssets } = recommendationIds.length
    ? await supabase
        .from("creator_content_assets")
        .select("content_id,object_path,created_at")
        .eq("asset_type", "thumbnail")
        .eq("upload_status", "uploaded")
        .in("content_id", recommendationIds)
        .order("created_at", { ascending: false })
    : { data: [] };

  const recommendationThumbnailById = new Map<string, string>();
  for (const asset of recommendationAssets ?? []) {
    if (recommendationThumbnailById.has(asset.content_id)) continue;
    const { data: signed } = await supabase.storage
      .from("creator-content")
      .createSignedUrl(asset.object_path, 60 * 60);
    if (signed?.signedUrl) recommendationThumbnailById.set(asset.content_id, signed.signedUrl);
  }

  const { data: recommendationChapters } = recommendationIds.length
    ? await supabase
        .from("creator_content_chapters")
        .select("content_id,asset_id,sort_order")
        .in("content_id", recommendationIds)
        .order("sort_order", { ascending: true })
    : { data: [] };

  const firstChapterAssetByContent = new Map<string, string>();
  for (const chapter of recommendationChapters ?? []) {
    if (!firstChapterAssetByContent.has(chapter.content_id)) {
      firstChapterAssetByContent.set(chapter.content_id, chapter.asset_id);
    }
  }

  const recommendationVideoAssetIds = Array.from(firstChapterAssetByContent.values());
  const { data: recommendationVideoAssets } = recommendationVideoAssetIds.length
    ? await supabase
        .from("creator_content_assets")
        .select("id,object_path")
        .eq("asset_type", "course_video")
        .eq("upload_status", "uploaded")
        .in("id", recommendationVideoAssetIds)
    : { data: [] };

  const recommendationVideoPathByContent = new Map<string, string>();
  const videoPathByAssetId = new Map((recommendationVideoAssets ?? []).map((asset) => [asset.id, asset.object_path]));
  for (const [contentId, assetId] of firstChapterAssetByContent) {
    const objectPath = videoPathByAssetId.get(assetId);
    if (objectPath) recommendationVideoPathByContent.set(contentId, objectPath);
  }

  const recommendations = await Promise.all(recommendationsRaw.map(async (item) => {
    const [{ data: engagementResult }, videoSigned] = await Promise.all([
      supabase.rpc("get_creator_content_engagement", { p_content_id: item.id }),
      recommendationVideoPathByContent.has(item.id)
        ? supabase.storage.from("creator-content").createSignedUrl(recommendationVideoPathByContent.get(item.id)!, 60 * 60)
        : Promise.resolve({ data: null, error: null }),
    ]);
    const stats = Array.isArray(engagementResult) ? engagementResult[0] : engagementResult;
    return {
      id: item.id,
      title: item.title,
      creatorName: item.creator_name || "Profesor PeakScore",
      viewCount: Number(stats?.view_count ?? 0),
      likeCount: Number(stats?.like_count ?? 0),
      thumbnailUrl: recommendationThumbnailById.get(item.id) ?? null,
      previewVideoUrl: videoSigned.data?.signedUrl ?? null,
    };
  }));

  const { data: assetRows, error: assetError } = await supabase
    .from("creator_content_assets")
    .select("id,asset_type,object_path,original_filename")
    .eq("content_id", content.id)
    .eq("upload_status", "uploaded");

  if (assetError) notFound();
  const assets = (assetRows ?? []) as AssetRow[];
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));

  const signPath = async (path: string) => {
    const { data, error } = await supabase.storage
      .from("creator-content")
      .createSignedUrl(path, 60 * 60);
    return error ? null : data.signedUrl;
  };

  let chapters: Array<{ id: string; title: string; sort_order: number; signedUrl: string | null }> = [];
  if (content.content_type === "course") {
    const { data: chapterRows, error: chapterError } = await supabase
      .from("creator_content_chapters")
      .select("id,title,sort_order,asset_id")
      .eq("content_id", content.id)
      .order("sort_order", { ascending: true });

    if (chapterError) notFound();
    const rows = (chapterRows ?? []) as ChapterRow[];
    chapters = await Promise.all(rows.map(async (chapter) => {
      const asset = assetById.get(chapter.asset_id);
      return {
        id: chapter.id,
        title: chapter.title,
        sort_order: chapter.sort_order,
        signedUrl: asset ? await signPath(asset.object_path) : null,
      };
    }));
  }

  const materialAsset = assets.find((asset) => asset.asset_type === "material_file");
  const thumbnail = assets.find((asset) => asset.asset_type === "thumbnail");
  const materialUrl = materialAsset ? await signPath(materialAsset.object_path) : null;
  const thumbnailUrl = thumbnail ? await signPath(thumbnail.object_path) : null;

  return (
    <PublishedCreatorContent
      content={{
        id: content.id,
        creatorId: content.owner_id,
        creatorAvatarUrl,
        viewCount: viewCount ?? 0,
        publishedAt: content.published_at,
        likeCount: Number(engagement?.like_count ?? 0),
        dislikeCount: Number(engagement?.dislike_count ?? 0),
        followerCount: Number(engagement?.follower_count ?? 0),
        viewerReaction: engagement?.viewer_reaction ?? null,
        isFollowing: Boolean(engagement?.is_following),
        isOwnContent: user.id === content.owner_id,

        title: content.title,
        description: content.description,
        subject: content.subject,
        content_type: content.content_type,
        creator_name: content.creator_name,
        course_name: content.course_name,
        material_type: content.material_type,
        material_topic: content.material_topic,
        access_type: content.access_type as "free" | "premium",
        visibility: content.visibility as "private" | "unlisted" | "public",
        publication_status: content.publication_status as "private" | "scheduled" | "published" | "pending_review",
      }}
      chapters={chapters}
      materialUrl={materialUrl}
      thumbnailUrl={thumbnailUrl}
      materialFilename={materialAsset?.original_filename ?? null}
      recommendations={recommendations}
    />
  );
}
