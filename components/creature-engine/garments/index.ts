import type { GarmentSlot } from "@/lib/streak/catalog";

import type { GarmentBuilder } from "../wear";
import { BACKS, FACES, FEET, HANDS, NECKS } from "./details";
import { HATS } from "./heads";
import { TOPS } from "./tops";
import { WORLD_HANDS, WORLD_HATS, WORLD_TOPS } from "./worlds";

/** Cada prenda del catálogo tiene aquí su constructor 3D, con el mismo identificador. */
export const GARMENTS: Record<GarmentSlot, Record<string, GarmentBuilder>> = {
  hat: { ...HATS, ...WORLD_HATS }, face: FACES, top: { ...TOPS, ...WORLD_TOPS }, neck: NECKS, hands: { ...HANDS, ...WORLD_HANDS }, back: BACKS, feet: FEET,
};
