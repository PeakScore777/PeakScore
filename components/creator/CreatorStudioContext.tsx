"use client";

import { createContext, useContext } from "react";

export type CreatorContentKind = "course" | "material" | "document";

type CreatorStudioContextValue = {
  openCreator: (type: CreatorContentKind) => void;
};

export const CreatorStudioContext = createContext<CreatorStudioContextValue | null>(null);

export function useCreatorStudio() {
  const context = useContext(CreatorStudioContext);
  if (!context) {
    throw new Error("useCreatorStudio debe usarse dentro de CreatorStudioFrame.");
  }
  return context;
}
