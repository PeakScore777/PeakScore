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
  minimumLoaderMs = 450,
  maximumLoaderMs = 2500,
}: {
  initialProfile: CreatorTeacherProfileData | null;
  initialStats: CreatorTeacherStats;
  initialError?: string;
  minimumLoaderMs?: number;
  maximumLoaderMs?: number;
}) {
  const [minimumLoaderElapsed, setMinimumLoaderElapsed] = useState(minimumLoaderMs <= 0);

  useEffect(() => {
    if (minimumLoaderMs <= 0 && maximumLoaderMs <= 0) return;
    const minimumTimer = window.setTimeout(() => setMinimumLoaderElapsed(true), minimumLoaderMs);
    const maximumTimer = window.setTimeout(() => setMinimumLoaderElapsed(true), maximumLoaderMs);
    return () => {
      window.clearTimeout(minimumTimer);
      window.clearTimeout(maximumTimer);
    };
  }, [minimumLoaderMs, maximumLoaderMs]);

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
