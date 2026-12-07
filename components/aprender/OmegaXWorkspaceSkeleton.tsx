export default function OmegaXWorkspaceSkeleton() {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#fffdfa] text-[#242321]"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Preparando el espacio de estudio"
    >
      <header className="flex min-h-[68px] shrink-0 items-center justify-between border-b border-[#eee9e2] bg-white px-5 sm:px-8">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#a3a09a]">PeakScore · Espacio de estudio</p>
          <p className="mt-1 text-base font-semibold text-[#242321]">OmegaX</p>
        </div>
        <span className="rounded-full border border-[#eee9e2] px-3 py-1.5 text-[11px] text-[#77736c]">Tutor general</span>
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-5 py-8">
        <section className="w-full max-w-3xl text-center">
          <div className="mx-auto mb-5 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#f1e8df] bg-white shadow-sm">
            <span className="h-4 w-4 animate-pulse rounded-full bg-[#d65a27]" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#b0aaa1]">Aprende a tu ritmo</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-.045em] text-[#242321] sm:text-5xl">¿Qué quieres aprender?</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-[#77736c]">
            Tu espacio de estudio se está preparando.
          </p>
          <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-[#eae5de] bg-white p-4 text-left shadow-[0_12px_45px_rgba(44,35,24,0.045)]">
            <div className="h-3 w-32 animate-pulse rounded bg-[#f0ece6]" />
            <div className="mt-3 h-12 w-full animate-pulse rounded-xl bg-[#f7f4ef]" />
            <div className="mt-4 flex items-center justify-between">
              <div className="h-8 w-28 animate-pulse rounded-lg bg-[#f7f4ef]" />
              <div className="h-10 w-28 animate-pulse rounded-xl bg-[#f3ded3]" />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
