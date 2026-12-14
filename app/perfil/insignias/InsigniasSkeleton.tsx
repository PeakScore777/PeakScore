function SkeletonLine({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-pulse rounded-md bg-slate-400/20 motion-reduce:animate-none ${className}`}
    />
  );
}

export default function InsigniasSkeleton() {
  return (
    <main
      className="insignias-page min-h-screen overflow-x-clip px-3 py-5 text-[var(--insignias-text)] sm:px-5 sm:py-6 lg:px-7 lg:py-8"
      aria-busy="true"
      aria-label="Cargando página de insignias"
    >
      <div className="mx-auto max-w-[1500px]">
        <header className="badge-header flex min-h-[170px] items-center rounded-2xl border border-[var(--insignias-panel-border)] bg-[var(--insignias-panel)] px-5 py-7 sm:min-h-[190px] sm:px-7">
          <div className="w-full max-w-[650px] space-y-4">
            <SkeletonLine className="h-7 w-3/5 bg-slate-400/20 sm:h-9" />
            <SkeletonLine className="h-3 w-full max-w-[430px]" />
            <SkeletonLine className="h-3 w-4/5 max-w-[360px]" />
          </div>
        </header>
      </div>
    </main>
  );
}
