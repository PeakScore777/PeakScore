"use client";

import { createContext, memo, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import type { PetVariant } from "@/lib/creature/lineage";
import type { Look, Rarity, WardrobeItem } from "@/lib/streak/catalog";
import type { ThumbnailQueue } from "@/components/creature-engine/thumbs";
import styles from "./racha.module.css";

const Queue = createContext<ThumbnailQueue | null>(null);

/** Carga el dibujante de miniaturas después de la mascota: nunca compite con ella. */
export function ThumbnailProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [queue, setQueue] = useState<ThumbnailQueue | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active: ThumbnailQueue | null = null;
    let cancelled = false;
    void import("@/components/creature-engine/thumbs").then(({ ThumbnailQueue: Drawer }) => {
      if (cancelled) return;
      active = new Drawer();
      setQueue(active);
    }).catch((error: unknown) => console.error("[Racha] No se pudieron cargar las miniaturas", error));
    return () => {
      cancelled = true;
      active?.dispose();
      setQueue(null);
    };
  }, [enabled]);
  return <Queue value={queue}>{children}</Queue>;
}

export type Subject = { item: WardrobeItem } | { tier: number; look: Look } | { chest: Rarity } | { pet: PetVariant; tails: number };

/** Imagen del modelo 3D real. Solo se dibuja cuando entra en pantalla. */
export const Thumbnail = memo(function Thumbnail({ subject, size }: { subject: Subject; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const queue = useContext(Queue);
  // La clave evita redibujar cuando el objeto es nuevo pero describe lo mismo.
  const key = JSON.stringify("item" in subject ? [subject.item.slot, subject.item.id] : "pet" in subject ? [subject.pet.species, subject.pet.id, subject.tails] : subject);
  const latest = useRef(subject);
  useEffect(() => {
    latest.current = subject;
  });
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !queue) return;
    let cancel = () => {};
    const sight = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      sight.disconnect();
      const now = latest.current;
      cancel = "item" in now ? queue.item(canvas, now.item) : "pet" in now ? queue.pet(canvas, now.pet, now.tails) : "chest" in now ? queue.chest(canvas, now.chest) : queue.portrait(canvas, now.tier, now.look);
    }, { rootMargin: "120px" });
    sight.observe(canvas);
    return () => {
      sight.disconnect();
      cancel();
    };
  }, [queue, key]);
  return <canvas ref={ref} className={styles.thumb} width={2} height={2} style={{ width: size, height: size }} aria-hidden="true" />;
});
