import CommunitySaturnLoader from "@/components/community/CommunitySaturnLoader";

export default function CreatorLoading() {
  return (
    <main className="flex min-h-[calc(100dvh-76px)] w-full items-center justify-center overflow-hidden bg-[#070b13] p-4 text-white">
      <CommunitySaturnLoader label="Cargando perfil..." />
    </main>
  );
}
