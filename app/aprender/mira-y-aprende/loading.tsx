function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={"animate-pulse rounded-md bg-[#e5ebe3] " + className}
    />
  );
}

function ExplorerCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="relative aspect-video overflow-hidden rounded-[24px] bg-[#e5ebe3]"
    >
      <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#eef2ec] via-[#dce5d9] to-[#eef2ec]" />
      <div className="absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-[#d7dfd3]/90 to-transparent p-4 pt-8">
        <SkeletonBlock className="h-2.5 w-1/3 bg-[#cbd6c8]" />
        <SkeletonBlock className="h-4 w-3/5 bg-[#cbd6c8]" />
      </div>
    </div>
  );
}

function ChispaCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="relative aspect-[9/16] w-[calc((100%_-_12px)_/_2)] shrink-0 overflow-hidden rounded-xl border border-[#dfe6df] bg-[#e5ebe3] sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]"
    >
      <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#eef2ec] via-[#dce5d9] to-[#eef2ec]" />
      <div className="absolute inset-x-0 bottom-0 h-16 animate-pulse bg-gradient-to-t from-[#cbd6c8]/80 to-transparent" />
    </div>
  );
}

export default function MiraYAprendeLoading() {
  return (
    <main
      className="min-h-[calc(100dvh-72px)] overflow-x-clip bg-[#f7fbf5] text-[#263329]"
      aria-label="Cargando el Explorador"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4 sm:px-7 sm:pt-5 lg:px-8">
        <section className="mt-1 sm:mt-2">
          <div className="flex items-center gap-4">
            <SkeletonBlock className="h-14 w-14 shrink-0 rounded-xl sm:h-16 sm:w-16" />
            <h2 className="text-[2rem] font-black leading-none tracking-[-0.04em] text-[#263329] sm:text-[2.25rem]">
              Explorador
            </h2>
          </div>

          <div className="mt-5 flex gap-2 overflow-hidden pb-2" aria-hidden="true">
            {[80, 112, 132, 166, 190, 82].map((width, index) => (
              <SkeletonBlock
                key={"subject-loading-" + index}
                className="h-10 shrink-0 rounded-full border border-[#d7dfd6] bg-[#e7ede5]"
                style={{ width: width + "px" }}
              />
            ))}
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <ExplorerCardSkeleton key={"explorer-loading-" + index} />
            ))}
          </div>
        </section>

        <section aria-label="Cargando Chispas" className="mt-8 space-y-3">
          <SkeletonBlock className="h-5 w-20" />
          <div className="flex gap-3 overflow-hidden pb-1">
            {Array.from({ length: 5 }, (_, index) => (
              <ChispaCardSkeleton key={"chispa-loading-" + index} />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
