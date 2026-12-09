import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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
} | null> {
  const supabase = await createClient();

  // getClaims validates this project's ES256 session locally instead of waiting
  // for the Auth /user endpoint. /user was taking tens of seconds in production.
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string" || !userId) return null;

  try {
    const [profileResult, communityProfileResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name,email,avatar_url,profile_banner_url,profile_bio,created_at")
        .eq("id", userId)
        .maybeSingle()
        .abortSignal(AbortSignal.timeout(1200)),
      supabase
        .from("community_member_profiles")
        .select("account_name")
        .eq("user_id", userId)
        .maybeSingle()
        .abortSignal(AbortSignal.timeout(1200)),
    ]);

    const profile = profileResult.data
      ? {
          ...profileResult.data,
          account_name: communityProfileResult.data?.account_name ?? null,
        } as CreatorTeacherProfileData
      : null;

    return { userId, profile };
  } catch (profileLoadError) {
    console.warn("[CreatorStudioPage] Profile query deferred to the client retry.", profileLoadError);
    return { userId, profile: null };
  }
}

export default async function CreatorStudioPage() {
  const result = await loadCreatorProfile();
  if (!result) redirect("/login");

  return (
    <CreatorChannelPage
      initialProfile={result.profile}
      initialStats={EMPTY_CREATOR_STATS}
    />
  );
}
