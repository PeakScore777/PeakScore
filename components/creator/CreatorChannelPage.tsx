"use client";

import { useCallback, useEffect, useState } from "react";
import CreatorTeacherProfile from "./CreatorTeacherProfile";
import CreatorChannelVideos from "./CreatorChannelVideos";
import CommunitySaturnLoader from "@/components/community/CommunitySaturnLoader";

export default function CreatorChannelPage() {
  const [profileReady, setProfileReady] = useState(false);
  const [minimumLoaderElapsed, setMinimumLoaderElapsed] = useState(false);

  const markProfileReady = useCallback(() => setProfileReady(true), []);

  useEffect(() => {
    const minimumTimer = window.setTimeout(() => setMinimumLoaderElapsed(true), 450);
    const maximumTimer = window.setTimeout(() => setProfileReady(true), 2500);
    return () => {
      window.clearTimeout(minimumTimer);
      window.clearTimeout(maximumTimer);
    };
  }, []);

  const showProfileLoader = !profileReady || !minimumLoaderElapsed;

  return (
    <main className="relative min-h-[calc(100dvh-76px)] bg-[#080808] px-4 py-5 text-[#f1f3f1] sm:px-7 lg:px-9 lg:py-7" aria-busy={showProfileLoader}>
      <div className="mx-auto max-w-[1440px]">
        <CreatorTeacherProfile onLoaded={markProfileReady} />
        <CreatorChannelVideos />
      </div>

      {showProfileLoader && (
        <div className="fixed inset-x-0 top-[76px] bottom-0 z-[20000] flex items-center justify-center overflow-hidden bg-[#070b13] p-4 text-white">
          <CommunitySaturnLoader label="Cargando perfil..." />
        </div>
      )}
    </main>
  );
}
