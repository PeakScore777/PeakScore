import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PublishedCreatorContent from "@/components/aprender/PublishedCreatorContent";
import PremiumCreatorContentGate from "@/components/aprender/PremiumCreatorContentGate";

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

type RecommendationMetricRow = {
  content_id: string;
  view_count: number | string | null;
  like_count: number | string | null;
};

type CommentPreviewRow = {
  user_id: string;
  body: string;
};

function shuffleExplorerRecommendations<T>(values: T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export default async function ExplorerCreatorContentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ autoplay?: string | string[]; queue?: string | string[] }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const initialAutoPlay = query.autoplay !== "0";
  const autoplayQueue = initialAutoPlay && typeof query.queue === "string"
    ? query.queue.split(",").map((value) => value.trim()).filter(Boolean).slice(0, 6)
    : [];
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // First read only access metadata. Premium content branches to a safe
  // gate and never fetches source files, chapters, or playback URLs.
  const { data: contentAccess, error: contentAccessError } = await supabase
    .from("creator_contents")
    .select("id,owner_id,content_type,is_short,publication_status,access_type,visibility")
    .eq("id", id)
    .maybeSingle();

  if (contentAccessError || !contentAccess) notFound();

  if (contentAccess.is_short) redirect("/chispas?video=" + encodeURIComponent(id));

  const isContentOwner = user.id === contentAccess.owner_id;
  let isPlatformAdmin = false;
  if (contentAccess.access_type === "premium" && !isContentOwner) {
    const { data: platformAdmin, error: platformAdminError } = await supabase.rpc("is_current_platform_admin");
    isPlatformAdmin = !platformAdminError && platformAdmin === true;
  }
  const canPreviewPremium = isContentOwner || isPlatformAdmin;

  if (
    contentAccess.access_type === "premium"
    && (
      !["course", "material"].includes(contentAccess.content_type)
      || contentAccess.publication_status !== "published"
      || (contentAccess.visibility !== "public" && contentAccess.visibility !== "unlisted")
    )
  ) {
    notFound();
  }

  if (contentAccess.access_type === "premium" && !canPreviewPremium) {
    const { data: premiumDetails, error: premiumDetailsError } = await supabase
      .from("creator_contents")
      .select("id,owner_id,subject,content_type,material_type,creator_name,premium_preview_path")
      .eq("id", contentAccess.id)
      .maybeSingle();

    if (premiumDetailsError || !premiumDetails) notFound();

    // Only the Premium material gate needs a title for its document card.
    // Course titles remain unread in the student-facing Premium video route.
    let premiumMaterialTitle: string | null = null;
    if (premiumDetails.content_type === "material") {
      const { data: titleRow, error: titleError } = await supabase
        .from("creator_contents")
        .select("title")
        .eq("id", premiumDetails.id)
        .maybeSingle();
      if (titleError || !titleRow) notFound();
      premiumMaterialTitle = titleRow.title;
    }

    const [
      { data: communityProfile },
      { data: engagementRows },
      { data: recommendationRows },
      { data: premiumSummaryRows, error: premiumSummaryError },
    ] = await Promise.all([
      supabase
        .from("community_member_profiles")
        .select("avatar_path")
        .eq("user_id", premiumDetails.owner_id)
        .maybeSingle(),
      supabase.rpc("get_creator_content_engagement", { p_content_id: premiumDetails.id }),
      supabase
        .from("creator_contents")
        .select("id,title,subject")
        .eq("content_type", "course")
        .eq("is_short", false)
        .eq("publication_status", "published")
        .eq("access_type", "free")
        .eq("visibility", "public")
        .neq("id", premiumDetails.id)
        .order("published_at", { ascending: false })
        .limit(48),
      supabase.rpc("get_creator_channel_premium_summary", { p_creator_id: premiumDetails.owner_id }),
    ]);

    if (premiumSummaryError) {
      console.warn("[CreatorExplorer] Could not load the creator Premium offer.", premiumSummaryError);
    }
    const premiumSummary = Array.isArray(premiumSummaryRows) ? premiumSummaryRows[0] : null;

    const recommendationsRaw = shuffleExplorerRecommendations(recommendationRows ?? []).slice(0, 12);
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

    const recommendationThumbnailPathById = new Map<string, string>();
    for (const asset of recommendationAssets ?? []) {
      if (!recommendationThumbnailPathById.has(asset.content_id)) {
        recommendationThumbnailPathById.set(asset.content_id, asset.object_path);
      }
    }

    const recommendationPaths = Array.from(new Set(recommendationThumbnailPathById.values()));
    const { data: recommendationSignedFiles } = recommendationPaths.length
      ? await supabase.storage.from("creator-content").createSignedUrls(recommendationPaths, 60 * 60)
      : { data: [] };
    const recommendationSignedUrlByPath = new Map<string, string>();
    (recommendationSignedFiles ?? []).forEach((file, index) => {
      const objectPath = file.path || recommendationPaths[index];
      if (objectPath && file.signedUrl) recommendationSignedUrlByPath.set(objectPath, file.signedUrl);
    });

    const engagement = Array.isArray(engagementRows) ? engagementRows[0] : engagementRows;
  const creatorAvatarUrl = communityProfile?.avatar_path
      ? supabase.storage.from("community-profile-avatars").getPublicUrl(communityProfile.avatar_path).data.publicUrl
      : "/avatars/default-user.webp";
    const premiumPreviewUrl = premiumDetails.premium_preview_path
      ? supabase.storage.from("creator-public-thumbnails").getPublicUrl(premiumDetails.premium_preview_path).data.publicUrl
      : null;

    return (
      <PremiumCreatorContentGate
        contentId={premiumDetails.id}
        contentType={premiumDetails.content_type === "material" ? "material" : "course"}
        contentTitle={premiumMaterialTitle}
        creatorId={premiumDetails.owner_id}
        creatorName={premiumDetails.creator_name || "Profesor PeakScore"}
        creatorAvatarUrl={creatorAvatarUrl}
        subject={premiumDetails.subject || "Contenido"}
        previewUrl={premiumPreviewUrl}
        premiumVideoCount={Number(premiumSummary?.premium_video_count ?? 0)}
        premiumMaterialCount={Number(premiumSummary?.premium_material_count ?? 0)}
        premiumMaterialBreakdown={Array.isArray(premiumSummary?.premium_material_breakdown) ? premiumSummary.premium_material_breakdown as Array<{ type: string; count: number }> : []}
        premiumSubjects={Array.isArray(premiumSummary?.premium_subjects) ? premiumSummary.premium_subjects as string[] : []}
        monthlyPriceCop={premiumSummary?.monthly_price_cop == null ? null : Number(premiumSummary.monthly_price_cop)}
        followerCount={Number(engagement?.follower_count ?? 0)}
        isFollowing={Boolean(engagement?.is_following)}
        isOwnContent={user.id === premiumDetails.owner_id}
        recommendations={recommendationsRaw.map((item) => {
          const thumbnailPath = recommendationThumbnailPathById.get(item.id);
          return {
            id: item.id,
            title: item.title,
            subject: item.subject || "Contenido",
            creatorName: "PeakScore",
            thumbnailUrl: thumbnailPath
              ? recommendationSignedUrlByPath.get(thumbnailPath) ?? null
              : null,
          };
        })}
      />
    );
  }

  const { data: content, error: contentError } = await supabase
    .from("creator_contents")
    .select("id,owner_id,title,description,subject,content_type,creator_name,course_name,material_type,material_topic,publication_status,access_type,visibility,published_at")
    .eq("id", id)
    .maybeSingle();

  if (contentError || !content) notFound();

  // Count a material once per authenticated student. The (content_id, viewer_id)
  // primary key prevents refreshes from inflating the displayed number.
  if (
    content.content_type === "material"
    && content.publication_status === "published"
    && content.access_type === "free"
    && (content.visibility === "public" || content.visibility === "unlisted")
    && user.id !== content.owner_id
  ) {
    const { error: viewInsertError } = await supabase
      .from("creator_content_views")
      .upsert(
        { content_id: content.id, viewer_id: user.id },
        { onConflict: "content_id,viewer_id", ignoreDuplicates: true },
      );
    if (viewInsertError) {
      console.warn("[CreatorExplorer] Could not record material view.", viewInsertError);
    }
  }

  // Fetch the current video's main data concurrently instead of serial requests.
  const [
    { data: communityProfile },
    { data: engagementRows },
    { data: creatorRatingSummaryData },
    { data: recommendationRows },
    commentCount,
    { data: savedContent },
    { data: commentPreviewRow },
    { data: assetRows, error: assetError },
    { data: chapterRows, error: chapterError },
  ] = await Promise.all([
    supabase
      .from("community_member_profiles")
      .select("avatar_path,account_name")
      .eq("user_id", content.owner_id)
      .maybeSingle(),
    supabase.rpc("get_creator_content_engagement", { p_content_id: content.id }),
    supabase.rpc("get_creator_rating_summary", { p_creator_id: content.owner_id }),
    supabase
      .from("creator_contents")
      .select("id,owner_id,title,subject,creator_name,published_at")
      .eq("content_type", "course")
      .eq("is_short", false)
      .eq("publication_status", "published")
      .eq("access_type", "free")
      .eq("visibility", "public")
      .neq("id", content.id)
      .order("published_at", { ascending: false })
      .limit(48),
    // Public Explorer videos use the same SECURITY DEFINER interaction
    // RPC as the catalogue cards. A direct table count can be reduced by RLS
    // on a hard refresh, which made an existing thread appear to have 0 comments.
    (async () => {
      if (content.visibility === "public") {
        const { data, error } = await supabase.rpc("get_creator_explorer_card_interactions", {
          p_content_ids: [content.id],
        });
        if (!error && Array.isArray(data) && data.length > 0) {
          const count = Number(data[0].comment_count ?? 0);
          return Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0;
        }
        if (error) {
          console.warn("[CreatorExplorer] Could not load verified comment count.", error);
        }
      }

      // Unlisted content is intentionally outside the public Explorer RPC;
      // retain its existing authenticated count path.
      const { count, error } = await supabase
        .from("creator_content_comments")
        .select("id", { count: "exact", head: true })
        .eq("content_id", content.id)
        .eq("is_hidden", false);
      if (error) {
        console.warn("[CreatorExplorer] Could not load comment count fallback.", error);
      }
      return count ?? 0;
    })(),
    supabase
      .from("creator_content_saves")
      .select("content_id")
      .eq("content_id", content.id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("creator_content_comments")
      .select("user_id,body")
      .eq("content_id", content.id)
      .eq("is_hidden", false)
      .is("parent_id", null)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("creator_content_assets")
      .select("id,asset_type,object_path,original_filename")
      .eq("content_id", content.id)
      .eq("upload_status", "uploaded"),
    content.content_type === "course"
      ? supabase
          .from("creator_content_chapters")
          .select("id,title,sort_order,asset_id")
          .eq("content_id", content.id)
          .order("sort_order", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (assetError || chapterError) notFound();

  const commentPreviewRowTyped = commentPreviewRow as CommentPreviewRow | null;
  let commentPreview: { authorName: string; body: string; avatarUrl: string | null } | null = null;
  if (commentPreviewRowTyped) {
    const [
      { data: previewCommunityProfile },
      { data: previewProfile },
      { data: previewPublicProfile },
    ] = await Promise.all([
      supabase
        .from("community_member_profiles")
        .select("display_name,avatar_path")
        .eq("user_id", commentPreviewRowTyped.user_id)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("full_name,avatar_url")
        .eq("id", commentPreviewRowTyped.user_id)
        .maybeSingle(),
      supabase
        .from("community_public_profiles")
        .select("avatar_url")
        .eq("id", commentPreviewRowTyped.user_id)
        .maybeSingle(),
    ]);
    const previewAvatarPath = previewCommunityProfile?.avatar_path ?? null;
    const { data: previewAvatar } = previewAvatarPath
      ? await supabase.storage
          .from("community-profile-avatars")
          .createSignedUrl(previewAvatarPath, 60 * 60)
      : { data: null };
    commentPreview = {
      authorName: previewCommunityProfile?.display_name?.trim()
        || previewProfile?.full_name?.trim()
        || "Estudiante PeakScore",
      body: commentPreviewRowTyped.body,
      avatarUrl: previewAvatar?.signedUrl
        ?? previewProfile?.avatar_url
        ?? previewPublicProfile?.avatar_url
        ?? "/avatars/default-user.png",
    };
  }

  const engagement = Array.isArray(engagementRows) ? engagementRows[0] : engagementRows;
  const creatorRatingSummary = creatorRatingSummaryData && typeof creatorRatingSummaryData === "object"
    ? creatorRatingSummaryData as {
        rating_avg?: number | string | null;
        rating_count?: number | string | null;
        is_verified?: boolean | null;
      }
    : {};
  const assets = (assetRows ?? []) as AssetRow[];
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));
  const chaptersRaw = (chapterRows ?? []) as ChapterRow[];
  const recommendationsRaw = shuffleExplorerRecommendations(recommendationRows ?? []).slice(0, 6);
  const recommendationIds = recommendationsRaw.map((item) => item.id);

  // Fetch all recommendation thumbnail paths and first chapter references together.
  const [
    { data: recommendationAssets },
    { data: recommendationChapters },
  ] = await Promise.all([
    recommendationIds.length
      ? supabase
          .from("creator_content_assets")
          .select("content_id,object_path,created_at")
          .eq("asset_type", "thumbnail")
          .eq("upload_status", "uploaded")
          .in("content_id", recommendationIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    recommendationIds.length
      ? supabase
          .from("creator_content_chapters")
          .select("content_id,asset_id,sort_order")
          .in("content_id", recommendationIds)
          .order("sort_order", { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  const recommendationThumbnailPathById = new Map<string, string>();
  for (const asset of recommendationAssets ?? []) {
    if (!recommendationThumbnailPathById.has(asset.content_id)) {
      recommendationThumbnailPathById.set(asset.content_id, asset.object_path);
    }
  }

  const firstChapterAssetByContent = new Map<string, string>();
  for (const chapter of recommendationChapters ?? []) {
    if (!firstChapterAssetByContent.has(chapter.content_id)) {
      firstChapterAssetByContent.set(chapter.content_id, chapter.asset_id);
    }
  }

  const recommendationVideoAssetIds = Array.from(new Set(firstChapterAssetByContent.values()));
  const [
    { data: recommendationVideoAssets },
    { data: recommendationMetricRows },
  ] = await Promise.all([
    recommendationVideoAssetIds.length
      ? supabase
          .from("creator_content_assets")
          .select("id")
          .eq("asset_type", "course_video")
          .eq("upload_status", "uploaded")
          .in("id", recommendationVideoAssetIds)
      : Promise.resolve({ data: [] }),
    recommendationIds.length
      ? supabase.rpc("get_creator_content_public_metrics", { p_content_ids: recommendationIds })
      : Promise.resolve({ data: [] }),
  ]);

  const availableRecommendationVideoAssetIds = new Set(
    (recommendationVideoAssets ?? []).map((asset) => asset.id),
  );
  const recommendationContentWithVideo = new Set<string>();
  for (const [contentId, assetId] of firstChapterAssetByContent) {
    if (availableRecommendationVideoAssetIds.has(assetId)) {
      recommendationContentWithVideo.add(contentId);
    }
  }

  const materialAsset = assets.find((asset) => asset.asset_type === "material_file");
  const thumbnailAsset = assets.find((asset) => asset.asset_type === "thumbnail");

  // Sign current course assets and recommendation thumbnails only. Recommendation
  // cards do not fetch full video files just to display a poster.
  const allObjectPaths = Array.from(new Set([
    ...assets.map((asset) => asset.object_path),
    ...recommendationThumbnailPathById.values(),
  ]));
  const { data: signedFiles } = allObjectPaths.length
    ? await supabase.storage.from("creator-content").createSignedUrls(allObjectPaths, 60 * 60)
    : { data: [] };

  const signedUrlByPath = new Map<string, string>();
  (signedFiles ?? []).forEach((file, index) => {
    const objectPath = file.path || allObjectPaths[index];
    if (file.signedUrl && objectPath) signedUrlByPath.set(objectPath, file.signedUrl);
  });

  const chapters = chaptersRaw.map((chapter) => {
    const asset = assetById.get(chapter.asset_id);
    return {
      id: chapter.id,
      title: chapter.title,
      sort_order: chapter.sort_order,
      signedUrl: asset ? signedUrlByPath.get(asset.object_path) ?? null : null,
    };
  });

  const creatorAvatarUrl = communityProfile?.avatar_path
    ? supabase.storage.from("community-profile-avatars").getPublicUrl(communityProfile.avatar_path).data.publicUrl
    : "/avatars/default-user.webp";
  const creatorHandle = communityProfile?.account_name?.trim().replace(/^@+/, "") || "";

  const recommendationMetricsById = new Map<string, RecommendationMetricRow>(
    ((recommendationMetricRows ?? []) as RecommendationMetricRow[]).map(
      (row): [string, RecommendationMetricRow] => [row.content_id, row],
    ),
  );

  const recommendations = recommendationsRaw.map((item) => {
    const stats = recommendationMetricsById.get(item.id);
    const thumbnailPath = recommendationThumbnailPathById.get(item.id);
    return {
      id: item.id,
      title: item.title,
      creatorName: item.creator_name || "Profesor PeakScore",
      viewCount: Number(stats?.view_count ?? 0),
      likeCount: Number(stats?.like_count ?? 0),
      thumbnailUrl: thumbnailPath ? signedUrlByPath.get(thumbnailPath) ?? null : null,
      hasVideo: recommendationContentWithVideo.has(item.id),
    };
  });

  return (
    <PublishedCreatorContent
      key={content.id}
      initialAutoPlay={initialAutoPlay}
      autoplayQueue={autoplayQueue}
      content={{
        id: content.id,
        creatorId: content.owner_id,
        viewerId: user.id,
        commentCount,
        initialSaved: Boolean(savedContent),
        commentPreview,
        creatorAvatarUrl,
        creatorHandle,
        creatorRatingAvg: Number(creatorRatingSummary.rating_avg ?? 0),
        creatorRatingCount: Number(creatorRatingSummary.rating_count ?? 0),
        creatorIsVerified: Boolean(creatorRatingSummary.is_verified),
        viewCount: Number(engagement?.view_count ?? 0),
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
      materialUrl={materialAsset ? signedUrlByPath.get(materialAsset.object_path) ?? null : null}
      thumbnailUrl={thumbnailAsset ? signedUrlByPath.get(thumbnailAsset.object_path) ?? null : null}
      materialFilename={materialAsset?.original_filename ?? null}
      recommendations={recommendations}
    />
  );
}
