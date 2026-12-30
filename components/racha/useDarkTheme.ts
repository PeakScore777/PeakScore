"use client";

import { useSyncExternalStore } from "react";

/** Sigue el tema global de la aplicación (`:root[data-theme]`): la racha no guarda uno propio. */
const subscribe = (listener: () => void) => {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
};
export const useDarkTheme = () => useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === "dark", () => false);
