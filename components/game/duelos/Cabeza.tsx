"use client";

import { useEffect, useRef } from "react";
import type { ActorSprites } from "@/lib/game/sprites";
import { cabezaDe, CABEZA_TAM } from "@/lib/game/duelos/cabeza";
import styles from "./duelos.module.css";

/** Cabeza del avatar (con sus accesorios) o, mientras carga, la inicial del nombre. */
export default function Cabeza({ sprites, nombre, tam = 44 }: { sprites: ActorSprites | null; nombre: string; tam?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !sprites) return;
    const g = c.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, CABEZA_TAM, CABEZA_TAM);
    g.drawImage(cabezaDe(sprites), 0, 0);
  }, [sprites]);
  if (!sprites) return <span className={styles.letra} style={{ width: tam, height: tam }}>{nombre.slice(0, 1).toUpperCase()}</span>;
  return <canvas ref={ref} className={styles.cabeza32} width={CABEZA_TAM} height={CABEZA_TAM} style={{ width: tam, height: tam }} aria-hidden="true" />;
}
