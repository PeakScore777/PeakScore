"use client";

/**
 * OMEGAX BOARD LAB — /dev/omegax-board
 * Runs the REAL class engine (OmegaXStuddyClass) against a SCRIPTED tutor: the
 * model's stream is replaced by fixed NDJSON blocks, so the board behaviour
 * (placement, pages, persistence, camera) can be checked in a browser without
 * Gemini. This is not a voice test. Development only; not linked anywhere.
 */
import { useState } from "react";
import OmegaXStuddyClass from "@/components/aprender/OmegaXStuddyClass";

const line = (value: object) => JSON.stringify(value) + "\n";
const SCRIPT: string[] = [
  [
    { a: "say", text: "Hoy vamos a ver la mitosis, paso a paso." },
    { a: "write", id: "t1", style: "heading", text: "Mitosis: el proceso de división celular" },
    { a: "write", id: "d1", style: "text", text: "Una célula madre reparte su ADN en dos núcleos idénticos." },
    { a: "science", id: "m1", kind: "mitosis", stage: "metafase", step: 6 },
    { a: "write", id: "n1", style: "key", text: "Cromátidas hermanas, unidas por el centrómero." },
    { a: "say", text: "Aquí los cromosomas se alinean en el ecuador de la célula." },
  ],
  [
    { a: "write", id: "t2", style: "heading", text: "El ciclo de la célula" },
    { a: "write", id: "d2", style: "text", text: "Interfase, mitosis y citocinesis forman un ciclo continuo." },
    { a: "science", id: "m2", kind: "mitosis-overview", step: 6 },
    { a: "say", text: "Este es el ciclo completo en tres grupos." },
  ],
  [
    { a: "write", id: "t3", style: "heading", text: "Célula animal y vegetal" },
    { a: "science", id: "c1", kind: "cell", variant: "animal", step: 6 },
    { a: "say", text: "Así es una célula animal por dentro." },
  ],
  [
    { a: "write", id: "t4", style: "heading", text: "Citocinesis" },
    { a: "write", id: "d4", style: "text", text: "El citoplasma se divide y quedan dos células hijas." },
    { a: "science", id: "m4", kind: "mitosis", stage: "citocinesis", step: 6 },
    { a: "say", text: "Y así termina la división." },
  ],
].map((block) => block.map(line).join(""));

function installScriptedTutor(): boolean {
  if (typeof window === "undefined" || process.env.NODE_ENV === "production") return false;
  const w = window as unknown as { __omxInstalled?: boolean; __omxCalls?: number };
  if (w.__omxInstalled) return true;
  w.__omxInstalled = true;
  const real = window.fetch.bind(window);
  let call = 0;
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("/api/orby/studdy-stream")) {
      if (String(init?.body ?? "").includes("answer-key")) return Promise.resolve(new Response("", { status: 500 }));
      const text = SCRIPT[Math.min(call, SCRIPT.length - 1)];
      call += 1;
      w.__omxCalls = call;
      return Promise.resolve(new Response(text, { status: 200, headers: { "Content-Type": "application/x-ndjson" } }));
    }
    if (url.includes("/api/orby/")) return Promise.resolve(new Response("{}", { status: 503 }));
    return real(input, init);
  };
  return true;
}

export default function OmegaXBoardLab() {
  const [ready] = useState(installScriptedTutor);
  if (process.env.NODE_ENV === "production" || !ready) return null;
  return <OmegaXStuddyClass topic="Mitosis" title="Mitosis" subject="Ciencias Naturales" onExit={() => undefined} />;
}
