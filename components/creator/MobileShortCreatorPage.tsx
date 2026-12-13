"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import CreatorChispasUploader from "./CreatorChispasUploader";

export default function MobileShortCreatorPage() {
  const router = useRouter();

  useEffect(() => {
    document.body.classList.add("ps-mobile-short-creator-active");
    return () => document.body.classList.remove("ps-mobile-short-creator-active");
  }, []);

  return (
    <main className="ps-mobile-short-creator min-h-[100dvh] bg-[#080808] text-white">
      <CreatorChispasUploader
        variant="mobile"
        onClose={() => router.back()}
        onPublished={(contentId) => {
          router.replace("/chispas?video=" + encodeURIComponent(contentId));
        }}
      />
    </main>
  );
}
