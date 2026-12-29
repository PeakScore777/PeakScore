import localFont from "next/font/local";

/** Nunito variable, servida desde el repositorio. */
export const nunito = localFont({
  src: "../../app/fonts/nunito-latin.woff2",
  weight: "200 1000",
  variable: "--font-streak",
  display: "swap",
});
