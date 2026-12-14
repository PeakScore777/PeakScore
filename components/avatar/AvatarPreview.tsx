"use client";

import { useEffect, useState } from "react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import { sanitizeAvatarConfig, type AvatarConfig, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";

type AvatarPreviewProps = {
  /** Configuración guardada (sin validar). Si es null se muestra `fallback`. */
  config: unknown;
  scale?: number;
  label: string;
  className?: string;
  fallback?: React.ReactNode;
};

/** Avatar pixel-art de un estudiante fuera del editor (perfil público, PeakStyle). */
export default function AvatarPreview({ config, scale = 3, label, className, fallback = null }: AvatarPreviewProps) {
  const [catalog, setCatalog] = useState<LpcCatalog | null>(null);

  useEffect(() => {
    if (!config) return;
    let active = true;
    loadCatalog().then((loaded) => { if (active) setCatalog(loaded); }).catch(() => undefined);
    return () => { active = false; };
  }, [config]);

  if (!config) return <>{fallback}</>;
  if (!catalog) return <div className={className} style={{ width: 96 * scale, height: 96 * scale }} aria-busy="true" />;
  const clean: AvatarConfig | null = sanitizeAvatarConfig(catalog, config);
  if (!clean) return <>{fallback}</>;

  return (
    <AvatarCanvas
      catalog={catalog}
      config={clean}
      animation={clean.animation}
      direction={2}
      scale={scale}
      className={className}
      label={label}
    />
  );
}
