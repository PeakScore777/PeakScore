"use client";

import { useEffect, useState } from "react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import { sanitizeAvatarConfig, type AvatarConfig, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";

/**
 * El sabio del perfil: un mago anciano de barba blanca, túnica morada con capa,
 * sombrero de mago con hebilla dorada, amuleto de estrella y bastón nudoso.
 */
export const SAGE: unknown = {
  v: 1,
  bodyType: "female",
  skin: "body.ulpc.light",
  eyes: "eye.ulpc.blue",
  animation: "idle",
  pieces: {
    shadow: { id: "shadow" },
    body: { id: "body" },
    head: { id: "heads_human_male_elderly" },
    expression: { id: "face_neutral" },
    eyebrows: { id: "eyebrows_thick", colors: { color_1: "hair.ulpc.white" } },
    hair: { id: "hair_long", colors: { color_1: "hair.ulpc.white" } },
    beard: { id: "beards_winter", colors: { color_1: "hair.ulpc.white" } },
    cape: { id: "cape_solid", colors: { color_1: "cloth.ulpc.navy" } },
    clothes: { id: "torso_clothes_robe", variant: "purple" },
    belt: { id: "belt_robe", variant: "white" },
    shoes: { id: "feet_slippers", colors: { color_1: "cloth.ulpc.navy" } },
    neck: { id: "neck_amulet_star", variant: "brass_yellow" },
    hat: { id: "hat_magic_wizard", variant: "purple" },
    hat_buckle: { id: "hat_magic_wizard_buckle", variant: "gold" },
    weapon: { id: "weapon_magic_gnarled", variant: "gold" },
  },
};

export default function SageWizard({ scale = 3 }: { scale?: number }) {
  const [catalog, setCatalog] = useState<LpcCatalog | null>(null);
  const [config, setConfig] = useState<AvatarConfig | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadCatalog()
      .then((loaded) => {
        if (cancelled) return;
        setCatalog(loaded);
        setConfig(sanitizeAvatarConfig(loaded, SAGE));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  if (!catalog || !config) return <div style={{ width: 64 * scale, height: 64 * scale }} aria-hidden="true" />;
  return <AvatarCanvas catalog={catalog} config={config} animation="idle" direction={2} scale={scale} label="El Sabio de PeakScore" />;
}
