"use client";

export default function RachaError({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-[60vh] place-content-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-black">No pudimos cargar tu racha</h1>
      <p className="text-[var(--app-text-muted)]">Tus días y tu ropa siguen guardados.</p>
      <button type="button" onClick={reset} className="mx-auto min-h-11 rounded-xl bg-[#ff9200] px-6 font-black text-[#3a1d00]">
        Reintentar
      </button>
    </main>
  );
}
