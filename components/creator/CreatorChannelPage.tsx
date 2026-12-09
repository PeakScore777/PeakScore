"use client";

import CreatorTeacherProfile from "./CreatorTeacherProfile";
import CreatorChannelVideos from "./CreatorChannelVideos";

export default function CreatorChannelPage() {
  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#080808] px-4 py-5 text-[#f1f3f1] sm:px-7 lg:px-9 lg:py-7">
      <div className="mx-auto max-w-[1440px]">
        <CreatorTeacherProfile />
        <CreatorChannelVideos />
      </div>
    </main>
  );
}
