"use client";

import { useEffect, useRef } from "react";
import { DEFAULT_AVATAR, sanitizeAvatarConfig, type AvatarConfig, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";
import { ANIM, animLength, drawActor, prepareActor, type ActorSprites, type GameAnim } from "@/lib/game/sprites";

/**
 * Avatar pixel-art de un jugador del ranking. Los tres primeros celebran
 * (saltan mirando al frente, como el campeón del menú de El Dorado); el resto
 * está en reposo. Cambia en cuanto el jugador cambia su avatar (la página le
 * pasa la configuración nueva que llega por Realtime).
 */

// Un solo reloj para todos los avatares: menos temporizadores, mismo ritmo.
type Painter = () => void;
const painters = new Set<Painter>();
let clock = 0;
function subscribe(p: Painter) {
  painters.add(p);
  if (!clock) clock = window.setInterval(() => painters.forEach((fn) => fn()), 70);
  return () => {
    painters.delete(p);
    if (!painters.size && clock) {
      window.clearInterval(clock);
      clock = 0;
    }
  };
}

const actorCache = new Map<string, Promise<ActorSprites>>();
function actorFor(catalog: LpcCatalog, config: AvatarConfig, celebrate: boolean) {
  const key = `${celebrate ? "c" : "r"}:${JSON.stringify(config)}`;
  let p = actorCache.get(key);
  if (!p) {
    p = prepareActor(catalog, config, celebrate ? ["emote", "jump", "idle"] : ["idle"]);
    actorCache.set(key, p);
    if (actorCache.size > 400) actorCache.delete(actorCache.keys().next().value as string);
  }
  return p;
}

export default function RankAvatar({ config, celebrate, size = 84, label }: { config: unknown; celebrate: boolean; size?: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    let visible = true;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(canvas);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    loadCatalog().then(async (catalog) => {
      const cfg = sanitizeAvatarConfig(catalog, config) ?? DEFAULT_AVATAR;
      const sprites = await actorFor(catalog, cfg, celebrate);
      if (cancelled) return;
      // Celebración: el gesto (o salto) y una pausa; reposo: respiración lenta.
      const anim: GameAnim = celebrate ? (sprites.layers.emote?.length ? "emote" : "jump") : "idle";
      const start = performance.now();
      const draw = () => {
        if (!visible) return;
        const t = performance.now() - start;
        let step: number;
        let a: GameAnim = anim;
        if (celebrate) {
          const len = animLength(anim) * ANIM[anim].ms;
          const cycle = len + 900;
          const k = t % cycle;
          if (k < len) step = Math.floor(k / ANIM[anim].ms);
          else {
            a = "idle";
            step = 0;
          }
        } else {
          step = Math.floor(t / ANIM.idle.ms);
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Personaje a escala 2 (píxeles nítidos), centrado; las armas muy largas se recortan en el borde.
        drawActor(ctx, sprites, a, step, 2, 0, 4, 2);
      };
      draw();
      if (!reduce) unsubscribe = subscribe(draw);
    }).catch(() => {});

    return () => {
      cancelled = true;
      io.disconnect();
      unsubscribe?.();
    };
  }, [config, celebrate]);

  return (
    <canvas
      ref={ref}
      width={128}
      height={128}
      role="img"
      aria-label={label}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
    />
  );
}
