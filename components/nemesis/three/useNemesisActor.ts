"use client";

import { useEffect, useState } from "react";
import { NemesisActor, loadNemesis } from "@/lib/nemesis/three/actor";

/** Loads the character once and creates an actor owned by the calling scene. */
export function useNemesisActor(lite = false): { actor: NemesisActor | null; failed: boolean } {
  const [actor, setActor] = useState<NemesisActor | null>(null);
  const [failed, setFailed] = useState(false);
  // decided when the scene opens: a change of quality never loads her again
  const [keep] = useState({ lite });
  useEffect(() => {
    let alive = true;
    let mine: NemesisActor | null = null;
    loadNemesis(keep.lite)
      .then((assets) => {
        if (!alive) return;
        mine = new NemesisActor(assets, keep.lite);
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
  }, [keep]);
  return { actor, failed };
}
