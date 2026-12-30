import { CATALOGO } from "../../scripts/ilustraciones/catalogo.mjs";
import { SCENE_NAMES, isSceneName } from "./drawing/library";
import { isPicture } from "./drawing/painted";

/** The history scenes of the board that still have no curated picture: what the image model is asked for instead. Null: the board draws it. */
export function paintHistory(kind: string, items?: readonly string[]): { key: string; caption: string; scene: string } | null {
  const name = items?.[0], key = name === "corte" ? "trench-1916" : kind === "history" ? "bogota-1948" : kind === "trench" ? "trench-1916" : kind === "scene" && isSceneName(name) ? SCENE_NAMES[name] : "";
  if (!Object.hasOwn(CATALOGO, key) || isPicture(key)) return null;
  const entry = CATALOGO[key as keyof typeof CATALOGO]; return { key, caption: entry.titulo, scene: entry.escena };
}
