"use client";

import { useCallback, useState } from "react";

import { RachaStudio, type StreakPatch } from "@/components/racha/RachaStudio";
import type { StreakState } from "@/lib/streak/state";

/** Conecta la mascota con la racha, los cofres y el armario guardados en la cuenta. */
export function RachaClient({ initial }: { initial: StreakState }) {
  const [state, setState] = useState(initial);

  const send = useCallback(async (method: "POST" | "PUT" | "PATCH", payload?: unknown): Promise<string | null> => {
    try {
      const response = await fetch("/api/streak", {
        method, credentials: "same-origin",
        ...(payload !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
      });
      const body = (await response.json()) as { state?: StreakState; error?: string };
      if (!response.ok || !body.state) return body.error ?? "Algo falló. Inténtalo de nuevo.";
      setState(body.state);
      return null;
    } catch {
      return "Sin conexión. Revisa tu internet e inténtalo de nuevo.";
    }
  }, []);

  const ignite = useCallback(() => send("POST"), [send]);
  const save = useCallback((patch: StreakPatch) => send("PUT", patch), [send]);
  const openChest = useCallback((day: number) => send("PATCH", { open: day }), [send]);
  const celebrated = useCallback((tier: number) => send("PATCH", { tier }), [send]);

  return <RachaStudio state={state} onIgnite={ignite} onSave={save} onOpenChest={openChest} onCelebrated={celebrated} />;
}
