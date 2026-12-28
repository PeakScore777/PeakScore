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

/**
 * ILLUSTRATION palette: the organelles of a drawing need different colours
 * because they are different structures, but they share one identity (soft
 * pastel fills, a darker line of the same hue). It is deliberately separate
 * from the typographic palette above: writing stays dark ink.
 */
export const OMEGAX_ILLUSTRATION = {
  cytoplasm: { stroke: "#b08a6a", fill: "#fdf1e4" },
  nucleus: { stroke: "#6b8499", fill: "#dfe8f1" },
  nucleolus: { stroke: "#6b8499", fill: "#b9cde0" },
  neuron: { stroke: "#8f6aa8", fill: "#e9d9f3" },
  myelin: { stroke: "#b08d2c", fill: "#f7ecc4" },
  mitochondria: { stroke: "#c0674b", fill: "#f6c9b8" },
  er: { stroke: "#5f9a7e", fill: "#cfe3d8" },
  golgi: { stroke: "#b08d2c", fill: "#f3e2a9" },
  lysosome: { stroke: "#9a5c86", fill: "#e8cbe0" },
  vacuole: { stroke: "#2a8f8f", fill: "#d6efee" },
  chloroplast: { stroke: "#6a9a3a", fill: "#cfe6b8" },
  ribosome: "#8a6f5a",
  gloss: "#ffffff",
} as const;
