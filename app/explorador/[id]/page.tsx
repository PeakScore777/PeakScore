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
  const { count: viewCount } = await supabase
    .from("creator_content_views")
    .select("content_id", { count: "exact", head: true })
    .eq("content_id", content.id);

  const creatorAvatarUrl = communityProfile?.avatar_path
    ? supabase.storage.from("community-profile-avatars").getPublicUrl(communityProfile.avatar_path).data.publicUrl
    : "/avatars/default-user.webp";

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
        creatorAvatarUrl,
        viewCount: viewCount ?? 0,
        publishedAt: content.published_at,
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
    />
  );
}
