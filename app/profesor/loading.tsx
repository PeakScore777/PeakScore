export default function CreatorLoading() {
  return (
    <main
      className="min-h-[calc(100dvh-76px)] bg-[#080808] px-4 py-5 sm:px-7 lg:px-9 lg:py-7"
      role="status"
      aria-label="Cargando Creator"
    >
      <div className="mx-auto max-w-[1440px] animate-pulse">
        <div className="aspect-[5/1] min-h-[118px] max-h-[245px] rounded-[24px] border border-[#2d2d2d] bg-[#151515] sm:aspect-[6/1]" />
        <div className="flex items-start gap-6 px-2 py-6">
          <div className="size-[140px] shrink-0 rounded-full bg-[#1b1b1b] sm:size-[192px]" />
          <div className="min-w-0 flex-1 space-y-3 pt-2">
            <div className="h-9 w-64 max-w-full rounded bg-[#1b1b1b]" />
            <div className="h-3 w-28 rounded bg-[#1b1b1b]" />
            <div className="h-3 w-72 max-w-full rounded bg-[#1b1b1b]" />
          </div>
        </div>
        <div className="mt-4 flex gap-8 border-b border-[#303030] pb-4">
          <div className="h-5 w-20 rounded bg-[#1b1b1b]" />
          <div className="h-5 w-16 rounded bg-[#1b1b1b]" />
        </div>
      </div>
    </main>
  );
}
