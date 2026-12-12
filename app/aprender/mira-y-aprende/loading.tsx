import { MoreHorizontal } from "lucide-react";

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

function ExplorerFeedCardSkeleton() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-[18px] bg-[#202020]">
      <div className="aspect-video animate-pulse bg-gradient-to-br from-[#303030] via-[#202020] to-[#303030]" />
      <div className="space-y-3 px-3.5 py-3.5">
        <div className="h-4 w-4/5 animate-pulse rounded bg-white/10" />
        <div className="flex items-center gap-2">
          <div className="size-10 shrink-0 animate-pulse rounded-full bg-white/10" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-2/5 animate-pulse rounded bg-white/10" />
            <div className="h-2.5 w-3/5 animate-pulse rounded bg-white/10" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ChispaCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="relative aspect-[9/16] overflow-hidden bg-[#151515]"
    >
      <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#303030] via-[#1a1a1a] to-[#303030]" />
      <div className="absolute inset-x-0 bottom-0 h-20 animate-pulse bg-gradient-to-t from-black/80 to-transparent" />
    </div>
  );
}

export default function MiraYAprendeLoading() {
  return (
    <main
      className="min-h-[calc(100dvh-72px)] overflow-x-clip bg-[#f7fbf5] text-[#263329] max-sm:bg-[#0f0f0f] max-sm:text-white"
      aria-label="Cargando el Explorador"
      aria-busy="true"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col px-4 pb-16 pt-4 max-sm:px-0 max-sm:pt-3 sm:px-7 sm:pt-5 lg:px-8">
        <section className="order-2 mt-1 sm:order-1 sm:mt-2">
          <div className="flex items-center gap-4 px-4 sm:px-0">
            <SkeletonBlock className="h-14 w-14 shrink-0 rounded-xl sm:h-16 sm:w-16" />
            <h2 className="text-[2rem] font-black leading-none tracking-[-0.04em] text-[#263329] max-sm:text-white sm:text-[2.25rem]">
              Explorador
            </h2>
          </div>

          <div className="mt-5 flex gap-2 overflow-hidden px-4 pb-2 sm:px-0" aria-hidden="true">
            {["w-20", "w-28", "w-32", "w-40", "w-48", "w-20"].map((widthClass, index) => (
              <SkeletonBlock
                key={"subject-loading-" + index}
                className={"h-10 " + widthClass + " shrink-0 rounded-full border border-[#d7dfd6] bg-[#e7ede5] max-sm:border-white/15 max-sm:bg-[#242424]"}
              />
            ))}
          </div>

          <div className="mt-4 space-y-4 px-3 sm:hidden">
            {Array.from({ length: 6 }, (_, index) => (
              <ExplorerFeedCardSkeleton key={"explorer-feed-loading-" + index} />
            ))}
          </div>
          <div className="mt-5 hidden grid gap-5 sm:grid sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <ExplorerCardSkeleton key={"explorer-loading-" + index} />
            ))}
          </div>
        </section>

        <section
          aria-label="Cargando Chispas"
          className="order-1 mb-0 overflow-hidden rounded-[18px] bg-[#202020] sm:order-2 sm:mb-0 sm:mt-8 sm:overflow-visible sm:rounded-none sm:bg-transparent"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-0 sm:py-0">
            <h2 className="text-[22px] font-extrabold text-white sm:text-base sm:text-[#263329]">Chispas</h2>
            <MoreHorizontal className="size-6 text-white/70 sm:hidden" aria-hidden="true"/>
          </div>
          <div className="grid grid-cols-2 gap-[3px] sm:hidden">
            {Array.from({ length: 4 }, (_, index) => (
              <ChispaCardSkeleton key={"chispa-grid-loading-" + index} />
            ))}
          </div>
          <div className="hidden gap-3 overflow-hidden pb-1 sm:flex">
            {Array.from({ length: 5 }, (_, index) => (
              <div
                key={"chispa-rail-loading-" + index}
                className="relative aspect-[9/16] w-[calc((100%_-_12px)_/_2)] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#151515] sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]"
              >
                <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#303030] via-[#1a1a1a] to-[#303030]" />
                <div className="absolute inset-x-0 bottom-0 h-16 animate-pulse bg-gradient-to-t from-black/80 to-transparent" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
