import OmegaXWorkspaceSkeleton from "@/components/aprender/OmegaXWorkspaceSkeleton";

export default function Loading() {
  return (
    <div className="fixed inset-x-0 top-[72px] bottom-0 z-[80] flex h-[calc(100dvh-72px)] min-h-0 w-full overflow-hidden bg-white">
      <OmegaXWorkspaceSkeleton />
    </div>
  );
}
