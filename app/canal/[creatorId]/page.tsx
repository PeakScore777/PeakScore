import { notFound, redirect } from "next/navigation";
import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import CreatorChannelVideos from "@/components/creator/CreatorChannelVideos";
import PublicCreatorChannelStats from "@/components/creator/PublicCreatorChannelStats";

export const dynamic = "force-dynamic";

function formatCount(value: number) {
  return new Intl.NumberFormat("es-CO").format(Math.max(0, value));
}

function VerificationRosette() {
  return (
    <svg
      viewBox="0 0 32 32"
      role="img"
      aria-label="Profesor verificado"
      className="size-[25px] shrink-0 drop-shadow-[0_0_7px_rgba(169,91,235,.42)]"
    >
      <path
        d="M16 1.5c2.2 0 3.1 2.6 5.1 3.1 2 .5 4.1-.8 5.7.8 1.6 1.6.3 3.7.8 5.7.5 2 3.1 2.9 3.1 5.1s-2.6 3.1-3.1 5.1c-.5 2 .8 4.1-.8 5.7-1.6 1.6-3.7.3-5.7.8-2 .5-2.9 3.1-5.1 3.1s-3.1-2.6-5.1-3.1c-2-.5-4.1.8-5.7-.8-1.6-1.6-.3-3.7-.8-5.7C3.9 19.3 1.3 18.4 1.3 16.2s2.6-3.1 3.1-5.1c.5-2-.8-4.1.8-5.7 1.6-1.6 3.7-.3 5.7-.8 2-.5 2.9-3.1 5.1-3.1Z"
        fill="#923BD0"
        stroke="#C98AF5"
        strokeWidth="1.1"
      />
      <path
        d="m9.8 16.1 4.2 4.1 8.4-8.8"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default async function PublicCreatorChannelPage({
  params,
}: {
  params: Promise<{ creatorId: string }>;
}) {
  const { creatorId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [
    { data: publicProfileData, error: profileError },
    { data: publicStatsData },
    { data: isPlatformAdminData, error: isPlatformAdminError },
  ] = await Promise.all([
    supabase.rpc("get_public_creator_channel_profile", { p_creator_id: creatorId }),
    supabase.rpc("get_public_creator_channel_stats", { p_creator_id: creatorId }),
    supabase.rpc("is_current_platform_admin"),
  ]);
  const canManagePremiumPreview = user.id === creatorId
    || (!isPlatformAdminError && isPlatformAdminData === true);
  const profile = publicProfileData && typeof publicProfileData === "object"
    ? publicProfileData as {
        id: string;
        full_name: string | null;
        avatar_url: string | null;
        profile_banner_url: string | null;
        profile_bio: string | null;
        creator_rating_avg: number | string | null;
        creator_rating_count: number | string | null;
        creator_is_verified: boolean | null;
        account_name: string | null;
        display_name: string | null;
      }
    : null;

  if (profileError || !profile) notFound();

  const displayName = profile.full_name?.trim() || profile.display_name?.trim() || "Profesor PeakScore";
  const accountName = profile.account_name?.trim().replace(/^@+/, "");
  const ratingAverage = Number(profile.creator_rating_avg ?? 0);
  const ratingCount = Number(profile.creator_rating_count ?? 0);
  const isVerified = Boolean(profile.creator_is_verified);
  const bannerUrl = profile.profile_banner_url || null;
  const initialChannelStats = publicStatsData && typeof publicStatsData === "object"
    ? {
        followers: Math.max(0, Number((publicStatsData as Record<string, unknown>).followers ?? 0)),
        likes: Math.max(0, Number((publicStatsData as Record<string, unknown>).likes ?? 0)),
        videos: Math.max(0, Number((publicStatsData as Record<string, unknown>).videos ?? 0)),
        views: Math.max(0, Number((publicStatsData as Record<string, unknown>).views ?? 0)),
      }
    : { followers: 0, likes: 0, videos: 0, views: 0 };

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#080808] px-4 py-5 text-[#f1f3f1] sm:px-7 lg:px-9 lg:py-7">
      <div className="mx-auto max-w-[1440px]">
        <section className="overflow-hidden rounded-2xl">
          <div
            className="relative h-[150px] bg-[radial-gradient(ellipse_at_50%_0%,rgba(146,59,208,.32),transparent_65%),linear-gradient(135deg,#17121c,#080808)] sm:h-[190px]"
            style={bannerUrl ? { backgroundImage: "linear-gradient(180deg,rgba(8,8,8,.08),rgba(8,8,8,.72)),url(" + JSON.stringify(bannerUrl) + ")", backgroundSize: "cover", backgroundPosition: "center" } : undefined}
          />
          <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:gap-5 sm:px-7">
            <img
              src={profile.avatar_url || "/avatars/default-user.webp"}
              alt={"Foto de " + displayName}
              width={112}
              height={112}
              className="-mt-12 size-24 shrink-0 rounded-full border-4 border-[#080808] object-cover sm:-mt-14 sm:size-28"
            />
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="max-w-full truncate text-2xl font-black tracking-tight sm:text-3xl">{displayName}</h1>
                {isVerified && <VerificationRosette />}
              </div>
              {accountName && <p className="mt-1 text-xs font-semibold text-white/55">@{accountName}</p>}
              <PublicCreatorChannelStats creatorId={creatorId} initialStats={initialChannelStats} />
              <div className="relative -top-[10px] mt-2 flex flex-wrap items-center gap-2" aria-label={ratingCount > 0 ? "Valoración del profesor: " + ratingAverage.toFixed(2) + " de 5" : "Profesor sin valoraciones"}>
                <div className="flex items-center gap-[2px]" aria-hidden="true">
                  {Array.from({ length: 5 }, (_, index) => {
                    const fill = Math.max(0, Math.min(1, ratingAverage - index));
                    return (
                      <span key={index} className="relative inline-flex size-[18px] shrink-0">
                        <Star className="absolute inset-0 size-full fill-transparent text-[#e5b84b]" strokeWidth={2.1}/>
                        {fill > 0 && (
                          <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: (fill * 100) + "%" }}>
                            <Star className="size-[18px] fill-[#e5b84b] text-[#e5b84b]" strokeWidth={2.1}/>
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
                <span className="text-[11px] font-bold text-[#e5c46f]">
                  {ratingCount > 0 ? ratingAverage.toFixed(2) + "/5" : "Aún sin valoraciones"}
                </span>
                {ratingCount > 0 && (
                  <span className="text-[11px] text-white/50">
                    · {formatCount(ratingCount)} {ratingCount === 1 ? "valoración" : "valoraciones"}
                  </span>
                )}
              </div>
              {profile.profile_bio?.trim() && (
                <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-white/70">{profile.profile_bio}</p>
              )}
            </div>
          </div>
        </section>

        <section className="mt-6">
          <CreatorChannelVideos initialOwnerId={creatorId} managementMode={canManagePremiumPreview} />
        </section>
      </div>
    </main>
  );
}
