"use client";

import CreatorTeacherProfile from "./CreatorTeacherProfile";
import CreatorChannelVideos from "./CreatorChannelVideos";
import CreatorDrive from "./CreatorDrive";

export default function CreatorChannelPage() {
  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#080808] px-4 py-5 text-[#f1f3f1] sm:px-7 lg:px-9 lg:py-7">
      <div className="mx-auto max-w-[1440px]">
        <CreatorTeacherProfile />
        <CreatorChannelVideos />
        <section className="mt-10 border-t border-[#292929] pt-8">
          <CreatorDrive />
        </section>
      </div>
    </main>
  );
}
