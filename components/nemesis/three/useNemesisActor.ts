"use client";

import { useEffect, useState } from "react";
import { NemesisActor, loadNemesis } from "@/lib/nemesis/three/actor";

/** Loads the character once and creates an actor owned by the calling scene. */
export function useNemesisActor(): { actor: NemesisActor | null; failed: boolean } {
  const [actor, setActor] = useState<NemesisActor | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    let mine: NemesisActor | null = null;
    loadNemesis()
      .then((assets) => {
        if (!alive) return;
        mine = new NemesisActor(assets);
        setActor(mine);
      })
      .catch((error: unknown) => {
        console.error("[nemesis] no se pudo cargar el personaje", error);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
      mine?.dispose();
    };
  }, []);
  return { actor, failed };
}
