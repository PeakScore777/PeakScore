import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PremiumCreatorContentGate from "@/components/aprender/PremiumCreatorContentGate";

export const dynamic = "force-dynamic";

type DriveMaterialRow = {
  id: string;
  owner_id: string;
  original_filename: string;
  mime_type: string;
  created_at: string;
};

type PremiumSummaryRow = {
  premium_video_count: number | string | null;
  premium_material_count: number | string | null;
  premium_material_breakdown: Array<{ type: string; count: number }> | null;
  premium_subjects: string[] | null;
  monthly_price_cop: number | string | null;
};

export default async function PremiumCreatorDriveMaterialPage({
  params,
}: {
  params: Promise<{ fileId: string }>;
}) {
  const { fileId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fileId)) {
    notFound();
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    redirect("/login?next=" + encodeURIComponent("/explorador/material/" + fileId));
  }

  // This RPC returns only safe metadata for a channel Premium PDF. It never
  // returns object_path, a signed URL, or the private document bytes.
  const { data: materialRows, error: materialError } = await supabase.rpc(
    "get_creator_channel_drive_material",
    { p_file_id: fileId },
  );
  const material = (Array.isArray(materialRows) ? materialRows[0] : materialRows) as DriveMaterialRow | null;
  if (materialError || !material || material.mime_type !== "application/pdf") notFound();

  const [
    { data: publicProfile, error: profileError },
    { data: communityProfile },
    { data: premiumSummaryRows, error: premiumSummaryError },
  ] = await Promise.all([
    supabase.rpc("get_public_creator_channel_profile", { p_creator_id: material.owner_id }),
    supabase
      .from("community_member_profiles")
      .select("avatar_path")
      .eq("user_id", material.owner_id)
      .maybeSingle(),
    supabase.rpc("get_creator_channel_premium_summary", { p_creator_id: material.owner_id }),
  ]);

  if (profileError) {
    console.warn("[PremiumDriveMaterial] Could not load the public creator profile.", profileError);
  }
  if (premiumSummaryError) {
    console.warn("[PremiumDriveMaterial] Could not load the channel Premium summary.", premiumSummaryError);
  }

  const profile = publicProfile && typeof publicProfile === "object"
    ? publicProfile as Record<string, unknown>
    : {};
  const summary = (Array.isArray(premiumSummaryRows) ? premiumSummaryRows[0] : null) as PremiumSummaryRow | null;
  const creatorAvatarUrl = communityProfile?.avatar_path
    ? supabase.storage.from("community-profile-avatars").getPublicUrl(communityProfile.avatar_path).data.publicUrl
    : typeof profile.avatar_url === "string" && profile.avatar_url
      ? profile.avatar_url
      : "/avatars/default-user.webp";
  const creatorName = (
    typeof profile.display_name === "string" && profile.display_name
      ? profile.display_name
      : typeof profile.full_name === "string" && profile.full_name
        ? profile.full_name
        : "Profesor PeakScore"
  );

  return (
    <PremiumCreatorContentGate
      contentId={material.id}
      contentType="material"
      contentTitle={material.original_filename}
      creatorId={material.owner_id}
      creatorName={creatorName}
      creatorAvatarUrl={creatorAvatarUrl}
      subject="Material del canal"
      previewUrl={null}
      premiumVideoCount={Number(summary?.premium_video_count ?? 0)}
      premiumMaterialCount={Number(summary?.premium_material_count ?? 0)}
      premiumMaterialBreakdown={Array.isArray(summary?.premium_material_breakdown) ? summary.premium_material_breakdown : []}
      premiumSubjects={Array.isArray(summary?.premium_subjects) ? summary.premium_subjects : []}
      monthlyPriceCop={summary?.monthly_price_cop == null ? null : Number(summary.monthly_price_cop)}
      followerCount={0}
      isFollowing={false}
      isOwnContent={user.id === material.owner_id}
      canFollow={false}
      recommendations={[]}
    />
  );
}
