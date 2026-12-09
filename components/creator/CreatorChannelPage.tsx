"use client";

import { useEffect, useState } from "react";
import CreatorTeacherProfile, {
  type CreatorTeacherProfileData,
  type CreatorTeacherStats,
} from "./CreatorTeacherProfile";
import CreatorChannelVideos from "./CreatorChannelVideos";
import CommunitySaturnLoader from "@/components/community/CommunitySaturnLoader";

export default function CreatorChannelPage({
  initialProfile,
  initialStats,
  initialError,
}: {
  initialProfile: CreatorTeacherProfileData | null;
  initialStats: CreatorTeacherStats;
  initialError?: string;
}) {
  const [minimumLoaderElapsed, setMinimumLoaderElapsed] = useState(false);

  useEffect(() => {
    const minimumTimer = window.setTimeout(() => setMinimumLoaderElapsed(true), 450);
    const maximumTimer = window.setTimeout(() => setMinimumLoaderElapsed(true), 2500);
    return () => {
      window.clearTimeout(minimumTimer);
      window.clearTimeout(maximumTimer);
    };
  }, []);

  return (
    <main className="relative min-h-[calc(100dvh-76px)] bg-[#080808] px-4 py-5 text-[#f1f3f1] sm:px-7 lg:px-9 lg:py-7" aria-busy={!minimumLoaderElapsed}>
      <div className="mx-auto max-w-[1440px]">
        <CreatorTeacherProfile
          initialProfile={initialProfile}
          initialStats={initialStats}
          initialError={initialError}
        />
        <CreatorChannelVideos />
      </div>

      {!minimumLoaderElapsed && (
        <div className="fixed inset-x-0 top-[76px] bottom-0 z-[20000] flex items-center justify-center overflow-hidden bg-[#070b13] p-4 text-white">
          <CommunitySaturnLoader label="Cargando perfil..." />
        </div>
      )}
    </main>
  );
}
