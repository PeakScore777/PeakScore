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

type CreatorStatsRow = {
  published_courses?: number | string | null;
  published_materials?: number | string | null;
  total_views?: number | string | null;
  followers?: number | string | null;
};

export default async function CreatorStudioPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [profileResult, statsResult, communityProfileResult, likesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name,email,avatar_url,profile_banner_url,profile_bio,created_at")
      .eq("id", user.id)
      .single(),
    supabase.rpc("get_my_creator_dashboard_stats"),
    supabase
      .from("community_member_profiles")
      .select("account_name")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("get_my_creator_likes_count"),
  ]);

  const initialProfile = profileResult.data
    ? {
        ...profileResult.data,
        account_name: communityProfileResult.data?.account_name ?? null,
      } as CreatorTeacherProfileData
    : null;

  const statsRow = Array.isArray(statsResult.data)
    ? statsResult.data[0] as CreatorStatsRow | undefined
    : undefined;
  const initialStats: CreatorTeacherStats = {
    published_courses: Number(statsRow?.published_courses ?? 0),
    published_materials: Number(statsRow?.published_materials ?? 0),
    total_views: Number(statsRow?.total_views ?? 0),
    followers: Number(statsRow?.followers ?? 0),
    likes: !likesResult.error ? Number(likesResult.data ?? 0) : 0,
  };

  const initialError = profileResult.error || !initialProfile
    ? "No se pudo cargar tu perfil de Creator."
    : undefined;

  return (
    <CreatorChannelPage
      initialProfile={initialProfile}
      initialStats={initialStats}
      initialError={initialError}
    />
  );
}
