"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import styles from "@/components/avatar/mobile-stage.module.css";
import type { AvatarAnimation, AvatarConfig, AvatarDirection, LpcCatalog } from "@/lib/avatar/lpc-catalog";
import type { CameraFocus } from "@/lib/avatar/camera-focus";
import { formatCoins } from "@/lib/avatar/avatar-shop";

/**
 * Escenario del avatar en el celular, como el de Roblox: pestañas Mercado /
 * Personalizar arriba, tu personaje grande sobre un fondo gris de bloques y
 * la cámara que se acerca a la parte del cuerpo de la categoría elegida.
 * Solo se ve en pantallas angostas (el escritorio conserva su diseño).
 */
export default function MobileAvatarStage({ catalog, config, focus, coins, mode, label, animation = "idle", children }: {
  catalog: LpcCatalog;
  config: AvatarConfig;
  focus: CameraFocus;
  coins: number | null;
  mode: "mercado" | "personalizar";
  label: string;
  animation?: AvatarAnimation;
  children?: ReactNode;
}) {
  const [direction, setDirection] = useState<AvatarDirection>(2);
  return (
    <section className={styles.stage} aria-label="Tu avatar">
      <nav className={styles.switch} aria-label="Mercado o personalizar">
        <Link href="/mercado" aria-current={mode === "mercado" ? "page" : undefined}>Mercado</Link>
        <Link href="/perfil/avatar" aria-current={mode === "personalizar" ? "page" : undefined}>Personalizar</Link>
      </nav>
      {coins !== null && (
        <span className={styles.coins} aria-label={`${formatCoins(coins)} PeakCoins`}>
          <Image src="/images/currency/peakcoin.webp" alt="" width={16} height={16} unoptimized style={{ imageRendering: "pixelated" }} />
          {formatCoins(coins)}
        </span>
      )}
      <div className={styles.tools}>
        <button type="button" aria-label="Girar a la izquierda" onClick={() => setDirection((d) => (((d + 1) % 4) as AvatarDirection))}><RotateCcw size={15} aria-hidden="true" /></button>
        <button type="button" aria-label="Girar a la derecha" onClick={() => setDirection((d) => (((d + 3) % 4) as AvatarDirection))}><RotateCw size={15} aria-hidden="true" /></button>
      </div>
      <div className={styles.camera} data-zone={focus.zone} style={{ "--cam-scale": focus.scale, "--cam-y": `${focus.y}%` } as React.CSSProperties}>
        <AvatarCanvas catalog={catalog} config={config} animation={animation} direction={direction} scale={4} label={label} />
      </div>
      {children && <div className={styles.extra}>{children}</div>}
    </section>
  );
}
