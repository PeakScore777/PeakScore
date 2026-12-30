import localFont from "next/font/local";

/** Press Start 2P servida desde el repositorio: el build no depende de Google Fonts. */
export const pixelFont = localFont({
  src: "../../app/fonts/press-start-2p-latin-400-normal.woff2",
  weight: "400",
  preload: false,
  display: "swap",
  fallback: ["Lucida Console", "Courier New", "monospace"],
});
