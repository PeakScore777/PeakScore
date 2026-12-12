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
  return <div aria-hidden="true" className={"animate-pulse rounded-md bg-[#e8e8e8] " + className} />;
}

function RecommendationSkeleton({ index }: { index: number }) {
  return (
    <div
      aria-hidden="true"
      className="flex min-w-0 gap-3 rounded-xl p-1.5"
      style={{ animationDelay: (index * 65) + "ms" }}
    >
      <div className="relative aspect-video w-[142px] shrink-0 overflow-hidden rounded-[10px] bg-[#e7e7e7]">
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#ededed] via-[#dedede] to-[#f2f2f2]" />
        <div className="absolute bottom-2 right-2 h-4 w-10 animate-pulse rounded-sm bg-black/20" />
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

export default function ExplorerCreatorContentLoading() {
  return (
    <main
      className="min-h-[calc(100dvh-76px)] bg-white px-3 py-4 text-[#111] sm:px-6 sm:py-6"
      aria-label="Cargando vídeo y contenido relacionado"
      aria-busy="true"
    >
      <div className="mx-auto max-w-[1600px]">
        <div className="mb-4 flex items-center gap-2">
          <SkeletonBlock className="h-4 w-4 rounded-full" />
          <SkeletonBlock className="h-4 w-24" />
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_430px]">
          <section className="min-w-0" aria-label="Cargando reproductor e información">
            {/* YouTube keeps the player geometry stable while its poster and stream resolve. */}
            <div className="relative aspect-video w-full overflow-hidden rounded-[14px] bg-[#0b0b0b]">
              <div className="absolute inset-0 animate-pulse bg-[radial-gradient(ellipse_at_center,rgba(78,78,78,.26)_0%,rgba(30,30,30,.14)_46%,transparent_78%)]" />
              <div className="absolute inset-0 flex items-center justify-center">
                <SpiralLoader label="Cargando vídeo..." />
              </div>
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-9">
                <SkeletonBlock className="h-3 w-3 rounded-full bg-white/35" />
                <SkeletonBlock className="h-2 w-12 bg-white/25" />
                <SkeletonBlock className="h-1 flex-1 rounded-full bg-white/25" />
                <SkeletonBlock className="h-3 w-3 rounded-full bg-white/35" />
                <SkeletonBlock className="h-3 w-3 rounded-full bg-white/35" />
              </div>
            </div>

            {/* Title appears in the same place as soon as the page data arrives. */}
            <div className="mt-4 space-y-2">
              <SkeletonBlock className="h-6 w-[min(72%,620px)] rounded-md sm:h-7" />
              <SkeletonBlock className="h-4 w-[min(38%,320px)]" />
            </div>

            {/* Channel identity and video actions reserve their final row before hydration. */}
            <div className="mt-5 flex min-w-0 flex-wrap items-center gap-3">
              <SkeletonBlock className="size-10 shrink-0 rounded-full" />
              <div className="min-w-[112px] flex-1 space-y-2">
                <SkeletonBlock className="h-3.5 w-32 max-w-full" />
                <SkeletonBlock className="h-3 w-24 max-w-full" />
              </div>
              <SkeletonBlock className="h-9 w-28 rounded-full" />
              <div className="ml-auto flex items-center gap-2">
                {Array.from({ length: 5 }).map((_, index) => (
                  <SkeletonBlock key={index} className="size-9 rounded-full" />
                ))}
              </div>
            </div>

            {/* View count and description load underneath without moving the player. */}
            <div className="mt-5 rounded-xl bg-[#f2f2f2] p-4">
              <div className="mb-3 flex items-center gap-2">
                <SkeletonBlock className="h-3 w-20 bg-[#dedede]" />
                <SkeletonBlock className="h-3 w-24 bg-[#dedede]" />
              </div>
              <div className="space-y-2">
                <SkeletonBlock className="h-3 w-full bg-[#dedede]" />
                <SkeletonBlock className="h-3 w-[94%] bg-[#dedede]" />
                <SkeletonBlock className="h-3 w-[68%] bg-[#dedede]" />
              </div>
            </div>

            <div className="mt-7 space-y-4">
              <SkeletonBlock className="h-5 w-36" />
              <div className="flex items-start gap-3">
                <SkeletonBlock className="size-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <SkeletonBlock className="h-3.5 w-40" />
                  <SkeletonBlock className="h-12 w-full rounded-xl" />
                </div>
              </div>
            </div>
          </section>

          <aside className="min-w-0 space-y-5" aria-label="Cargando vídeos recomendados">
            <section aria-label="Cargando Chispas relacionadas" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <SkeletonBlock className="h-5 w-20" />
                <SkeletonBlock className="h-3 w-20" />
              </div>
              <div className="grid grid-cols-3 gap-2.5" aria-hidden="true">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={"chispa-skeleton-" + index} className="min-w-0 space-y-2">
                    <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-[#e7e7e7]">
                      <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#ededed] via-[#dedede] to-[#f2f2f2]" />
                    </div>
                    <SkeletonBlock className="h-3 w-[94%]" />
                    <SkeletonBlock className="h-2.5 w-[65%]" />
                  </div>
                ))}
              </div>
            </section>

            <section aria-label="Cargando más vídeos del Explorador">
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
