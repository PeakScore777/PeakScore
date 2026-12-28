import type { ArtKey } from "@/lib/ai/omegax-art";
import type { RasterArt } from "@/lib/ai/omegax-assets";

/**
 * Curated painted pictures (PNG / WebP) that replace the vector markup of an art key. Empty until an illustrator's file
 * is added: put the source under assets-source/omegax-art/<id>/ and run `npm run art:raster`, which writes the variants
 * to public/omegax-art/<id>/ and regenerates the entries below (do not edit by hand).
 *
 * A raster takes over a key without changing anything else: the same part ids, the same labels and anchors, the same
 * layers (lib/ai/omegax-art.ts), so pointing, zooming and building keep working and the vector markup stays as fallback.
 */
// <generated>
export const RASTER_ART: Partial<Record<ArtKey, RasterArt>> = {};
// </generated>
