"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DynamicResolution, QUALITY_PROFILES, type QualityTier } from "@/lib/nemesis/quality";

/** Device pixel ratio a scene opens with. */
export function openingDpr(tier: QualityTier): number {
  const [lo, hi] = QUALITY_PROFILES[tier].dpr;
  return Math.min(hi, Math.max(lo, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1));
}

/** Shared by the lobby, the room and the debates: keeps the frame time by changing only the size of the buffers. */
export function AdaptiveResolution({ tier, onDpr, economyRef }: { tier: QualityTier; onDpr: (dpr: number) => void; economyRef?: React.RefObject<boolean> }) {
  const engine = useRef<{ dr: DynamicResolution; base: number; age: number } | null>(null);
  useEffect(() => {
    const base = openingDpr(tier);
    engine.current = { dr: new DynamicResolution(QUALITY_PROFILES[tier].targetFrameMs), base, age: 0 };
    onDpr(base);
    if (process.env.NODE_ENV !== "production") Object.assign(window, { __resolution: engine });
  }, [tier, onDpr]);
  useFrame((_, dt) => {
    const e = engine.current;
    if (!e) return;
    // the first seconds (decoding, first uploads) say nothing about the device
    e.age += dt;
    if (e.age < 3) return;
    if (!e.dr.record(dt * 1000, performance.now())) return;
    onDpr(e.base * e.dr.scale);
    if (economyRef) economyRef.current = e.dr.economy;
  });
  return null;
}
