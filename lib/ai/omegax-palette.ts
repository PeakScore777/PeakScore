/**
 * Semantic palette of the board. A colour is a FUNCTION, not decoration, and it
 * keeps that function through the whole class:
 *  - ink      text and outlines
 *  - concept  gold: titles and the main concept (DNA / chromosomes in biology)
 *  - explain  teal: explanations and connections (the mitotic spindle, links)
 *  - attention coral: errors, warnings and the structure being pointed at
 *  - neutral  warm greys: scientific structures that are not the focus
 * At most three emphasis colours (concept, explain, attention) are ever used
 * together; there are no gradients and no per-element colours.
 */
export const OMEGAX_PALETTE = {
  ink: "#2b2a33",
  concept: { stroke: "#b7791f", fill: "#fbe9b7" },
  explain: { stroke: "#2a8f8f", fill: "#d6efee" },
  attention: { stroke: "#d9534a", fill: "#fadbd6" },
  neutral: { stroke: "#7d786c", fill: "#f4f1ea", soft: "#faf8f3" },
} as const;

export type OmegaXEmphasis = "concept" | "explain" | "attention";
export const OMEGAX_EMPHASIS: readonly OmegaXEmphasis[] = ["concept", "explain", "attention"];
