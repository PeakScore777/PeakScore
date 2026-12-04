/**
 * liquid-ripple — a zero-dependency WebGL water background.
 *
 * The React binding lives in a separate entry point (`liquid-ripple/react`)
 * so vanilla users never pull React into their bundle.
 */

export { createLiquidRipple, isSupported, DEFAULT_WAVE } from "./core";
export type {
  CoordinateSpace,
  LiquidRipple,
  LiquidRippleOptions,
  UnsupportedReason,
  WaveOptions,
} from "./core";

export { PALETTES, resolvePalette } from "./presets";
export type { Palette, PaletteName, ResolvedPalette } from "./presets";

export { toRgbFloat } from "./color";
export type { Color } from "./color";

// Exported for the curious and for anyone who wants to fork the look.
export { VERTEX_SHADER, fragmentShader } from "./shaders";
