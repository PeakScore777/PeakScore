import type { CSSProperties } from "react";

const SPIRAL_DOTS = [
  { top: 2, left: 22, size: 4, opacity: 0.28 },
  { top: 6, left: 32, size: 5, opacity: 0.4 },
  { top: 15, left: 38, size: 6, opacity: 0.55 },
  { top: 27, left: 36, size: 7, opacity: 0.7 },
  { top: 36, left: 27, size: 9, opacity: 0.88 },
  { top: 37, left: 15, size: 10, opacity: 1 },
  { top: 28, left: 5, size: 8, opacity: 0.78 },
  { top: 16, left: 2, size: 6, opacity: 0.54 },
] as const;

export function SpiralLoader({ label }: { label: string }) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center justify-center">
      <span aria-hidden="true" className="relative size-12 animate-spin" style={{ animationDuration: "900ms" }}>
        {SPIRAL_DOTS.map((dot, index) => (
          <span
            key={index}
            className="absolute rounded-full bg-white"
            style={{
              top: dot.top,
              left: dot.left,
              width: dot.size,
              height: dot.size,
              opacity: dot.opacity,
            }}
          />
        ))}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
