"use client";

import CreatorTeacherProfile, {
  type CreatorTeacherProfileData,
  type CreatorTeacherStats,
} from "./CreatorTeacherProfile";
import CreatorChannelVideos from "./CreatorChannelVideos";

export default function CreatorChannelPage({
  initialProfile,
  initialAccountName,
  initialStats,
}: {
  initialProfile: CreatorTeacherProfileData | null;
  initialAccountName: string | null;
  initialStats: CreatorTeacherStats;
}) {
  return (
    <main className="creator-channel-page relative min-h-[calc(100dvh-76px)] w-full min-w-0 max-w-full overflow-x-clip bg-[#080808] px-4 py-5 text-[#f1f3f1] sm:px-7 lg:px-9 lg:py-7">
      <div className="mx-auto w-full min-w-0 max-w-[1440px]">
        <CreatorTeacherProfile
          initialProfile={initialProfile}
          initialAccountName={initialAccountName}
          initialStats={initialStats}
        />
        <CreatorChannelVideos managementMode />
      </div>
    </main>
  );
}
