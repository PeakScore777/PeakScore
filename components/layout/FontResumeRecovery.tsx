"use client";

import { useEffect } from "react";

const FONT_VARIABLES = [
  "--font-press-start",
  "--font-silkscreen",
  "--font-handwriting",
  "--font-name-classic",
  "--font-name-tempo",
  "--font-name-sakura",
  "--font-name-jellybean",
  "--font-name-modern",
  "--font-name-medieval",
  "--font-name-pixel",
  "--font-name-vampyre",
  "--font-name-monkey",
  "--font-name-mainframe",
  "--font-name-headbang",
  "--font-name-display",
  "--font-name-editorial",
  "--font-name-elegant",
  "--font-name-geometric",
  "--font-name-retro",
  "--font-name-handwritten",
  "--font-name-signature",
  "--font-name-techno",
  "--font-name-rounded",
  "--font-name-stencil",
  "--font-name-discord-display",
  "--font-name-creator-sans",
  "--font-name-stream-mono",
  "--font-name-street-block",
  "--font-name-action-condensed",
  "--font-name-cyber-racer",
  "--font-name-epic-rpg",
] as const;

/**
 * Browsers can release decoded web-font resources while a tab is frozen or
 * discarded. Next/font keeps the CSS font files local; asking FontFaceSet to load
 * them again on resume restores the selected typefaces without a page reload.
 */
export default function FontResumeRecovery() {
  useEffect(() => {
    let wasHidden = document.visibilityState === "hidden";
    let frameId = 0;

    const restoreFonts = () => {
      if (document.visibilityState === "hidden") {
        wasHidden = true;
        return;
      }
      if (!wasHidden) return;
      wasHidden = false;

      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        const styles = window.getComputedStyle(document.body);
        const families = FONT_VARIABLES
          .map((name) => styles.getPropertyValue(name).trim())
          .filter(Boolean);

        void Promise.allSettled(
          families.map((family) => document.fonts.load("400 16px " + family)),
        );
      });
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      const wasDiscarded = Boolean(
        (document as Document & { wasDiscarded?: boolean }).wasDiscarded,
      );
      if (event.persisted || wasDiscarded) wasHidden = true;
      restoreFonts();
    };

    document.addEventListener("visibilitychange", restoreFonts);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("focus", restoreFonts);

    return () => {
      document.removeEventListener("visibilitychange", restoreFonts);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("focus", restoreFonts);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, []);

  return null;
}
