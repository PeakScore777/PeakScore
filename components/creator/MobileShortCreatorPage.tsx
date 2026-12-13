"use client";

import { useRouter } from "next/navigation";
import CreatorChispasUploader from "./CreatorChispasUploader";

export default function MobileShortCreatorPage() {
  const router = useRouter();

  return (
    <main className="min-h-[100dvh] bg-[#080808] text-white">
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
