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

type CreatorLoadResult = {
  kind: "loaded";
  initialProfile: CreatorTeacherProfileData | null;
  initialStats: CreatorTeacherStats;
  initialError?: string;
} | {
  kind: "unauthenticated";
};

const EMPTY_CREATOR_STATS: CreatorTeacherStats = {
  published_courses: 0,
  published_materials: 0,
  total_views: 0,
  followers: 0,
  likes: 0,
};

async function loadCreatorProfile(): Promise<CreatorLoadResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { kind: "unauthenticated" };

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

  return {
    kind: "loaded",
    initialProfile,
    initialStats,
    initialError: profileResult.error || !initialProfile
      ? "No se pudo cargar tu perfil de Creator."
      : undefined,
  };
}

async function loadCreatorProfileWithLoaderGrace() {
  const startedAt = Date.now();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timeoutId = setTimeout(() => resolve(null), 2350);
  });

  let result: CreatorLoadResult | null;
  try {
    result = await Promise.race([loadCreatorProfile(), timeout]);
  } catch {
    result = {
      kind: "loaded",
      initialProfile: null,
      initialStats: EMPTY_CREATOR_STATS,
      initialError: "No se pudo cargar tu perfil de Creator. Inténtalo nuevamente.",
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }

  const elapsed = Date.now() - startedAt;
  const remainingMinimumLoaderMs = Math.max(0, 450 - elapsed);
  const remainingMaximumLoaderMs = Math.max(0, 2500 - elapsed);

  return { result, remainingMinimumLoaderMs, remainingMaximumLoaderMs };
}

export default async function CreatorStudioPage() {
  const { result, remainingMinimumLoaderMs, remainingMaximumLoaderMs } =
    await loadCreatorProfileWithLoaderGrace();

  if (!result) {
    return (
      <CreatorChannelPage
        initialProfile={null}
        initialStats={EMPTY_CREATOR_STATS}
        initialError="La carga del perfil tardó demasiado. Inténtalo nuevamente."
        minimumLoaderMs={remainingMinimumLoaderMs}
        maximumLoaderMs={remainingMaximumLoaderMs}
      />
    );
  }

  if (result.kind === "unauthenticated") redirect("/login");

  return (
    <CreatorChannelPage
      initialProfile={result.initialProfile}
      initialStats={result.initialStats}
      initialError={result.initialError}
      minimumLoaderMs={remainingMinimumLoaderMs}
      maximumLoaderMs={remainingMaximumLoaderMs}
    />
  );
}
