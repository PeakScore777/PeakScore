import Image from "next/image";
import Link from "next/link";

const SPIRAL_DOTS = [
  { top: 2, left: 22, size: 4, opacity: 0.28 },
  { top: 6, left: 32, size: 5, opacity: 0.4 },
  { top: 15, left: 38, size: 6, opacity: 0.55 },
  { top: 27, left: 36, size: 7, opacity: 0.7 },
  { top: 36, left: 27, size: 9, opacity: 0.88 },
  { top: 37, left: 15, size: 10, opacity: 1 },
  { top: 28, left: 5, size: 8, opacity: 0.78 },
  { top: 16, left: 2, size: 6, opacity: 0.54 },
] as const;

function SpiralLoader({ label }: { label: string }) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center justify-center">
      <span aria-hidden="true" className="relative size-12 animate-spin" style={{ animationDuration: "900ms" }}>
        {SPIRAL_DOTS.map((dot, index) => (
          <span
            key={index}
            className="absolute rounded-full bg-white"
            style={{
              top: dot.top,
              left: dot.left,
              width: dot.size,
              height: dot.size,
              opacity: dot.opacity,
            }}
          />
        ))}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

function SkeletonBlock({
  className = "",
}: {
  className?: string;
}) {
  return <div aria-hidden="true" className={"ps-explorer-skeleton " + className} />;
}

function RecommendationSkeleton({ index }: { index: number }) {
  return (
    <div
      aria-hidden="true"
      className="flex min-w-0 gap-3 rounded-xl p-1.5"
      style={{ animationDelay: (index * 65) + "ms" }}
    >
      <div className="ps-explorer-skeleton relative aspect-video w-[142px] shrink-0 overflow-hidden rounded-[10px]">
        <div className="absolute bottom-2 right-2 h-4 w-10 rounded-sm bg-black/20" />
      </div>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5">
        <SkeletonBlock className="h-3.5 w-[96%]" />
        <SkeletonBlock className="h-3.5 w-[76%]" />
        <div className="space-y-1.5 pt-1">
          <SkeletonBlock className="h-2.5 w-[55%]" />
          <SkeletonBlock className="h-2.5 w-[42%]" />
        </div>
      </div>
    </div>
  );
}

function ChapterSkeleton({ index }: { index: number }) {
  return (
    <div aria-hidden="true" className="flex w-full items-center gap-3 rounded-xl p-2">
      <SkeletonBlock className="aspect-video w-[124px] shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 space-y-2">
        <SkeletonBlock className={index === 1 ? "h-3.5 w-[82%]" : "h-3.5 w-[94%]"} />
        <SkeletonBlock className="h-2.5 w-[42%]" />
      </div>
    </div>
  );
}

export default function ExplorerCreatorContentLoading() {
  return (
    <main
      className="min-h-[calc(100dvh-76px)] bg-white px-3 py-5 text-[#111111] sm:px-6 sm:py-7"
      aria-label="Cargando vídeo y contenido relacionado"
      aria-busy="true"
    >
      <style>{`
        @keyframes ps-explorer-skeleton-wave {
          0% { background-position: 110% 0; }
          100% { background-position: -110% 0; }
        }
        .ps-explorer-skeleton {
          background-color: #eeeeee;
          background-image: linear-gradient(90deg, #eeeeee 0%, #f7f7f7 45%, #eeeeee 90%);
          background-size: 220% 100%;
          animation: ps-explorer-skeleton-wave 1.35s ease-in-out infinite;
          border-radius: 7px;
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-explorer-skeleton { animation: none; }
        }
      `}</style>

      <div className="mx-auto max-w-[1600px]">
        <Link
          href="/aprender#learning-explorer-title"
          prefetch
          className="mb-3 inline-flex items-center gap-2 text-lg font-semibold leading-none text-[#606060]"
        >
          <Image
            src="/images/illustrations/books-stack.webp"
            alt=""
            width={40}
            height={40}
            sizes="40px"
            className="h-10 w-10 shrink-0 object-contain"
          />
          <span>Explorador</span>
        </Link>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_430px]">
          <section className="min-w-0" aria-label="Cargando reproductor e información">
            {/* Keep the exact same responsive geometry as CreatorVideoPlayer. */}
            <div className="-mx-3 overflow-hidden rounded-none bg-black shadow-sm scroll-mt-24 sm:mx-0 sm:rounded-2xl">
              <div className="group/player relative aspect-[4/3] w-full overflow-hidden bg-[#080808] sm:aspect-video">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(78,78,78,.25)_0%,rgba(30,30,30,.12)_48%,transparent_80%)]" />
              <div className="absolute inset-0 flex items-center justify-center">
                <SpiralLoader label="Cargando vídeo..." />
              </div>

              {/* Mobile/desktop controls reserve their real positions inside the player. */}
              <div className="absolute right-3 top-3 flex items-center gap-2 sm:hidden">
                <SkeletonBlock className="size-9 rounded-full bg-white/25" />
                <SkeletonBlock className="size-9 rounded-full bg-white/25" />
              </div>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-4 pb-3 pt-12">
                <div className="flex items-center gap-3">
                  <SkeletonBlock className="size-3 shrink-0 rounded-full bg-white/35" />
                  <SkeletonBlock className="h-2 w-12 shrink-0 rounded-sm bg-white/30" />
                  <SkeletonBlock className="h-1 min-w-0 flex-1 rounded-full bg-white/35" />
                  <SkeletonBlock className="size-3 shrink-0 rounded-full bg-white/35" />
                  <SkeletonBlock className="size-3 shrink-0 rounded-full bg-white/35" />
                </div>
                </div>
              </div>
            </div>

            {/* Mobile page order: title, handle/metrics, description, creator actions, comments. */}
            <div className="mt-5 space-y-2">
              <SkeletonBlock className="h-7 w-[min(72%,620px)] rounded-md" />
            </div>

            <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 sm:hidden">
              <SkeletonBlock className="h-3.5 w-24 rounded-sm" />
              <span aria-hidden="true" className="text-[#c7c7c7]">·</span>
              <SkeletonBlock className="h-3.5 w-16 rounded-sm" />
              <SkeletonBlock className="h-3.5 w-28 rounded-sm" />
              <SkeletonBlock className="hidden h-3.5 w-7 rounded-sm sm:block" />
            </div>

            <div className="mt-2 rounded-xl bg-[#f1f1f1] px-3.5 py-3 sm:hidden">
              <div className="space-y-2">
                <SkeletonBlock className="h-3 w-full bg-[#e4e4e4]" />
                <SkeletonBlock className="h-3 w-[94%] bg-[#e4e4e4]" />
                <SkeletonBlock className="h-3 w-[68%] bg-[#e4e4e4]" />
              </div>
            </div>

            {/* Match the actual 44px profile, follow button, and reaction controls row. */}
            <div className="mt-4 flex w-full min-w-0 flex-nowrap items-center justify-between gap-1.5 sm:hidden">
              <div className="flex shrink-0 items-center gap-1.5">
                <SkeletonBlock className="size-11 rounded-full" />
                <SkeletonBlock className="size-11 rounded-full" />
              </div>
              <div className="ml-auto flex min-w-0 items-center gap-2">
                <div className="flex h-10 w-[150px] shrink-0 items-center justify-around rounded-full border border-[#e3e3e3] px-2">
                  <SkeletonBlock className="size-5 rounded-sm" />
                  <SkeletonBlock className="h-4 w-4 rounded-sm" />
                  <span aria-hidden="true" className="h-6 w-px bg-[#e6e6e6]" />
                  <SkeletonBlock className="size-5 rounded-sm" />
                  <SkeletonBlock className="h-4 w-4 rounded-sm" />
                </div>
                <SkeletonBlock className="hidden size-9 rounded-full sm:block" />
              </div>
            </div>

            {/* Desktop channel identity/actions sit before comments, like the real page. */}
            <div className="mt-4 hidden min-w-0 items-center justify-between gap-4 sm:flex">
              <div className="flex min-w-0 items-center gap-3">
                <SkeletonBlock className="size-11 shrink-0 rounded-full" />
                <div className="min-w-0 space-y-2">
                  <SkeletonBlock className="h-3.5 w-32" />
                  <SkeletonBlock className="h-3 w-24" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <SkeletonBlock className="h-10 w-10 rounded-full" />
                <SkeletonBlock className="h-10 w-24 rounded-full" />
                <SkeletonBlock className="h-10 w-24 rounded-full" />
                <SkeletonBlock className="h-10 w-10 rounded-full" />
              </div>
            </div>

            {/* The real page renders this dark comments preview card on mobile. */}
            <div className="mt-5 flex min-h-[118px] w-full flex-col gap-3 rounded-[16px] bg-[#262626] px-4 py-3.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">Comentarios</span>
                <SkeletonBlock className="h-3 w-5 rounded-sm bg-white/20" />
              </div>
              <div className="flex min-w-0 items-start gap-3">
                <SkeletonBlock className="size-9 shrink-0 rounded-full bg-white/15" />
                <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                  <SkeletonBlock className="h-3 w-28 bg-white/15" />
                  <SkeletonBlock className="h-3.5 w-full bg-white/15" />
                  <SkeletonBlock className="h-3.5 w-[76%] bg-white/15" />
                </div>
              </div>
            </div>

            <div className="mt-5 hidden rounded-xl bg-[#f1f1f1] px-4 py-3 sm:block">
              <div className="mb-2 flex items-center gap-2">
                <SkeletonBlock className="h-3 w-16 bg-[#dedede]" />
                <SkeletonBlock className="h-3 w-20 bg-[#dedede]" />
              </div>
              <div className="space-y-2">
                <SkeletonBlock className="h-3 w-full bg-[#dedede]" />
                <SkeletonBlock className="h-3 w-[88%] bg-[#dedede]" />
              </div>
            </div>
          </section>

          {/* On mobile this follows the comments card, matching the real course aside order. */}
          <aside className="min-w-0 space-y-6" aria-label="Cargando contenido del curso y vídeos recomendados">
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-base font-black text-[#111]">Contenido del curso</span>
                <SkeletonBlock className="h-3 w-16" />
              </div>
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <ChapterSkeleton key={index} index={index} />
                ))}
              </div>
            </section>

            <section aria-label="Cargando vídeos recomendados">
              <SkeletonBlock className="mb-3 h-5 w-48" />
              <div className="space-y-3">
                {Array.from({ length: 7 }).map((_, index) => (
                  <RecommendationSkeleton key={index} index={index} />
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
