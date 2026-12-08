export default function ExplorerCreatorContentLoading() {
  return (
    <main className="min-h-[calc(100dvh-76px)] bg-white px-3 py-5 text-[#111] sm:px-6 sm:py-7" aria-label="Cargando vídeo">
      <div className="mx-auto max-w-[1600px]">
        <div className="mb-4 h-5 w-40 animate-pulse rounded bg-[#ededed]" />
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_430px]">
          <section className="min-w-0">
            <div className="aspect-video w-full animate-pulse rounded-2xl bg-[#171717]" />
            <div className="mt-5 h-8 w-3/5 animate-pulse rounded bg-[#ededed]" />
            <div className="mt-4 flex items-center gap-3">
              <div className="size-11 animate-pulse rounded-full bg-[#ededed]" />
              <div className="space-y-2">
                <div className="h-3.5 w-28 animate-pulse rounded bg-[#ededed]" />
                <div className="h-3 w-20 animate-pulse rounded bg-[#ededed]" />
              </div>
            </div>
            <div className="mt-5 space-y-2 rounded-xl bg-[#f1f1f1] p-4">
              <div className="h-3 w-36 animate-pulse rounded bg-[#e3e3e3]" />
              <div className="h-3 w-full animate-pulse rounded bg-[#e3e3e3]" />
              <div className="h-3 w-4/5 animate-pulse rounded bg-[#e3e3e3]" />
            </div>
          </section>
          <aside className="space-y-6">
            <div className="h-5 w-44 animate-pulse rounded bg-[#ededed]" />
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex gap-3">
                <div className="aspect-video w-[142px] shrink-0 animate-pulse rounded-lg bg-[#ededed]" />
                <div className="flex-1 space-y-2 pt-1">
                  <div className="h-3.5 w-full animate-pulse rounded bg-[#ededed]" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-[#ededed]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-[#ededed]" />
                </div>
              </div>
            ))}
          </aside>
        </div>
      </div>
    </main>
  );
}
