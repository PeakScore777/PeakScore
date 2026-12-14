"use client";

import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}

/**
 * Densidad de píxeles de la pantalla (1 en servidor). Con ella los sprites se
 * escalan a un número entero de píxeles reales y se ven nítidos, también con
 * escalas de Windows como 125 % o 150 % y en pantallas retina.
 */
export function useDevicePixelRatio() {
  return useSyncExternalStore(subscribe, () => window.devicePixelRatio || 1, () => 1);
}
