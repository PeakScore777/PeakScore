import { redirect } from "next/navigation";
import { withTimeout } from "@/lib/utils/with-timeout";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import CreatorChannelPage from "@/components/creator/CreatorChannelPage";
import type {
  CreatorTeacherProfileData,
  CreatorTeacherStats,
} from "@/components/creator/CreatorTeacherProfile";

export const metadata = {
  title: "Creator | PeakScore",
  description: "Tu canal de vídeos y materiales en PeakScore.",
};

const EMPTY_CREATOR_STATS: CreatorTeacherStats = {
  published_courses: 0,
  published_materials: 0,
  total_views: 0,
  followers: 0,
  likes: 0,
};

async function loadCreatorProfile(): Promise<{
  userId: string;
  profile: CreatorTeacherProfileData | null;
  accountName: string | null;
} | null> {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string" || !userId) return null;

  // Resolve the registered handle from the canonical Community identity row,
  // in parallel with the public profile data. Never derive it from email.
  const [profileResult, handleResult] = await Promise.allSettled([
    withTimeout(
      supabase
        .from("profiles")
        .select("full_name,email,avatar_url,profile_banner_url,creator_profile_bio,created_at,creator_premium_monthly_price_cop,creator_rating_avg,creator_rating_count,creator_rating_students_count,creator_rating_videos_count,creator_is_verified,creator_verified_at")
        .eq("id", userId)
        .maybeSingle(),
      1200,
      "La consulta del perfil tardó demasiado.",
    ),
    withTimeout(
      supabaseAdmin
        .from("community_member_profiles")
        .select("account_name")
        .eq("user_id", userId)
        .maybeSingle(),
      1200,
      "La consulta del usuario registrado tardó demasiado.",
    ),
  ]);

  if (profileResult.status === "rejected") {
    console.warn("[CreatorStudioPage] Profile query deferred to the client retry.", profileResult.reason);
  }
  if (handleResult.status === "rejected") {
    console.warn("[CreatorStudioPage] Canonical community handle could not be loaded.", handleResult.reason);
  }

  const profileRow = profileResult.status === "fulfilled" ? profileResult.value.data : null;
  const accountName = handleResult.status === "fulfilled"
    ? handleResult.value.data?.account_name?.trim() || null
    : null;
  const profile = profileRow
    ? { ...profileRow, profile_bio: profileRow.creator_profile_bio ?? "", account_name: accountName } as CreatorTeacherProfileData
    : null;

  return { userId, profile, accountName };
}

export default async function CreatorStudioPage() {
  const result = await loadCreatorProfile();
  if (!result) redirect("/login");

  return (
    <CreatorChannelPage
      initialProfile={result.profile}
      initialAccountName={result.accountName}
      initialStats={EMPTY_CREATOR_STATS}
    />
  );
}
