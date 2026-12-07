"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";

const EnglishStudioPage = dynamic(() => import("@/components/aprender/EnglishStudioPage"), {
  ssr: false,
  loading: () => null,
});

const LessonAITutor = dynamic(() => import("@/components/aprender/LessonAITutor"), {
  ssr: false,
  loading: () => null,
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
        context="Aula visual de PeakScore para enseñar las cinco áreas de Saber 11. Imparte una clase guiada por etapas: explica el razonamiento con voz del dispositivo, construye y corrige la pizarra de forma acumulativa, pregunta al estudiante y espera su siguiente intervención por texto o micrófono. Mantén el lienzo como protagonista y adapta la explicación según las respuestas; no finjas sincronización fonética ni una conexión de voz dúplex."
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
