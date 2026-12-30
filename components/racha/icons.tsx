import type { SlotId } from "@/lib/streak/catalog";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const PATHS = {
  hat: "M4 17c0-6 3-10 8-10s8 4 8 10M2 17h20",
  face: "M3 10h18M7 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm10 0a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
  top: "M8 4l4 2.5L16 4l5 4-3 3.5-1.5-1V20h-9v-9.5l-1.5 1L3 8z",
  neck: "M5 4c0 7 3 9 7 9s7-2 7-9M12 13v3m0 0a2.4 2.4 0 1 0 0 5 2.4 2.4 0 0 0 0-5z",
  hands: "M7 21v-5l-3-4 2-1.5L8 13V5.5a1.5 1.5 0 0 1 3 0V11V4a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v9c0 3-1 4-2 6z",
  back: "M7 9a5 5 0 0 1 10 0v11H7zM9 13h6M9.5 6V4h5v2M4 13v5h3m13-5v5h-3",
  feet: "M4 5h6v7c4 .5 9 2 10 6v1H4zM4 15h6",
  color: "M12 3c4 5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2-6 6-11z",
  left: "M8 7L4 11l4 4M4 11h10a6 6 0 0 1 6 6v1",
  right: "M16 7l4 4-4 4m4-4H10a6 6 0 0 0-6 6v1",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  reset: "M4 9V4h5M20 15v5h-5M20 9V4h-5M4 15v5h5",
  sound: "M4 9.5v5h4l5 4v-13l-5 4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11",
  mute: "M4 9.5v5h4l5 4v-13l-5 4zM17 10l5 5m0-5l-5 5",
  flame: "M12.500 2c1 4 6 6 6 12a6.500 6.500 0 0 1-13 0c0-3 1.500-4.500 2.500-6 .3 1.600 1 2.500 2 3 .5-3.500.5-6 2.500-9z",
  wardrobe: "M12 7V5.5A1.5 1.5 0 1 0 10.500 4M12 7L3 14.500h18zM6 14.500V20h12v-5.500",
  outfits: "M4 6h7v12H4zM14 4h6v7h-6zM14 14h6v6h-6z",
  evolution: "M12 3c4 5 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2-6 6-11zM12 12c1.500 2 2 2.800 2 4a2 2 0 0 1-4 0c0-1.200.5-2 2-4z",
  forms: "M12 14C10 9 6 6 2.500 6c0 5 3 8.500 7 9M12 14c2-5 6-8 9.500-8 0 5-3 8.500-7 9M12 14v6",
  powers: "M13 3L5 13.500h6L10 21l8-10.500h-6z",
  studio: "M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 10.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  extra: "M9 3h6M10 3v6l-5 9.500A1.700 1.700 0 0 0 6.500 21h11a1.700 1.700 0 0 0 1.500-2.500L14 9V3M8 15h8",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  chest: "M4 11V9a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2zM4 11v8h16v-8M10.5 10h3v4h-3z",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName | SlotId }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} {...stroke} />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="4.5" y="10.5" width="15" height="10.5" rx="3" fill="currentColor" />
    </svg>
  );
}
