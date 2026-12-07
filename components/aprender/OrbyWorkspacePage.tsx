"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import OmegaXWorkspaceSkeleton from "@/components/aprender/OmegaXWorkspaceSkeleton";

const EnglishStudioPage = dynamic(() => import("@/components/aprender/EnglishStudioPage"), {
  ssr: false,
  loading: () => <OmegaXWorkspaceSkeleton />,
});

const LessonAITutor = dynamic(() => import("@/components/aprender/LessonAITutor"), {
  ssr: false,
  loading: () => <OmegaXWorkspaceSkeleton />,
});

export default function OrbyWorkspacePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  if (searchParams.get("view") === "english") return <EnglishStudioPage />;

  return (
    <main className="fixed inset-x-0 top-[72px] bottom-0 z-[80] flex h-[calc(100dvh-72px)] min-h-0 w-full flex-col overflow-hidden bg-white">
      <LessonAITutor
        subject="Preparación Saber 11"
        topic="Clase en vivo"
        context="Aula visual de PeakScore para enseñar las cinco áreas de Saber 11. Imparte una clase conversada, explica el razonamiento, construye y corrige la pizarra en tiempo real, pregunta al estudiante y espera su intervención. Mantén la experiencia como una clase con Gemini Live, no como un chatbot. Usa exclusivamente el motor nativo Gemini Live y sus herramientas de pizarra."
        open
        onOpenChange={(nextOpen) => { if (!nextOpen) router.push("/dashboard"); }}
        accent="orby"
        workspace
        assistantName="OmegaX"
        initialView="chat"
        classLauncher
      />
    </main>
  );
}
