"use client";
import { useSyncExternalStore } from "react";

const QUERY = "(max-aspect-ratio: 95/100)";
const subscribe = (f: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", f);
  return () => m.removeEventListener("change", f);
};
/** A tall screen: the board is laid out in half of the wall. Same limit as Task.module.css and the camera. */
export const useNarrow = (): boolean => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
