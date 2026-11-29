"use client";

import type { CSSProperties } from "react";
import DecryptedDisplayName from "./DecryptedDisplayName";
import ShuffleDisplayName from "./ShuffleDisplayName";
import InklineDisplayName from "./InklineDisplayName";
import HaloSignalDisplayName from "./HaloSignalDisplayName";
import DominoFlowDisplayName from "./DominoFlowDisplayName";
import MistfallDisplayName from "./MistfallDisplayName";
import DepthLiftDisplayName from "./DepthLiftDisplayName";

export type CommunityDisplayNameAnimation =
  | "decrypt"
  | "shuffle-blur"
  | "shuffle-flip"
  | "shuffle"
  | "inkline"
  | "halo-signal"
  | "domino-flow"
  | "mistfall"
  | "depth-lift";

type Props = {
  text: string;
  animation: CommunityDisplayNameAnimation;
  className?: string;
  style?: CSSProperties;
  tag?: "strong" | "span" | "h2" | "h3";
  id?: string;
  previewMode?: boolean;
};

/**
 * Single renderer for the saved display-name animation.
 * All variants keep the caller's typography, color, gradient and identity classes.
 * Motion components observe visibility so off-screen names do not run animations.
 */
export default function AnimatedDisplayName({
  text,
  animation,
  className = "",
  style,
  tag = "strong",
  id,
  previewMode = false,
}: Props) {
  const safeText = String(text ?? "");
  const motionClassName = [className, previewMode ? "ps-community-name-preview-live" : ""]
    .filter(Boolean)
    .join(" ");

  switch (animation) {
    case "shuffle-blur":
      return (
        <ShuffleDisplayName
          key={animation + ":" + safeText}
          text={safeText}
          className={motionClassName}
          style={style}
          tag={tag}
          effect="blur"
          shuffleDirection="up"
          duration={0.72}
          shuffleTimes={3}
          stagger={0.035}
          respectReducedMotion
        />
      );
    case "shuffle-flip":
      return (
        <ShuffleDisplayName
          key={animation + ":" + safeText}
          text={safeText}
          className={motionClassName}
          style={style}
          tag={tag}
          effect="flip"
          shuffleDirection="down"
          duration={0.82}
          shuffleTimes={2}
          stagger={0.04}
          respectReducedMotion
        />
      );
    case "shuffle":
      return (
        <ShuffleDisplayName
          key={animation + ":" + safeText}
          text={safeText}
          className={motionClassName}
          style={style}
          tag={tag}
          effect="slide"
          shuffleDirection="right"
          duration={0.52}
          shuffleTimes={2}
          stagger={0.025}
          respectReducedMotion
        />
      );
    case "inkline":
      return (
        <InklineDisplayName
          key={animation + ":" + safeText}
          text={safeText}
          className={motionClassName}
          style={style}
          tag={tag}
          strokeColor="var(--name-solid-color, currentColor)"
          fillColor="currentColor"
        />
      );
    case "halo-signal":
      return (
        <HaloSignalDisplayName
          key={animation + ":" + safeText}
          text={safeText}
          className={motionClassName}
          style={style}
          tag={tag}
          previewMode={previewMode}
        />
      );
    case "domino-flow":
      return (
        <DominoFlowDisplayName
          key={animation + ":" + safeText}
          text={safeText}
          className={motionClassName}
          style={style}
          tag={tag}
          previewMode={previewMode}
        />
      );
    case "mistfall":
      return (
        <MistfallDisplayName
          key={animation + ":" + safeText}
          text={safeText}
          className={motionClassName}
          style={style}
          tag={tag}
          previewMode={previewMode}
        />
      );
    case "depth-lift":
      return (
        <DepthLiftDisplayName
          key={animation + ":" + safeText}
          text={safeText}
          className={motionClassName}
          style={style}
          tag={tag}
        />
      );
    case "decrypt":
    default:
      return (
        <DecryptedDisplayName
          key={animation + ":" + safeText}
          text={safeText}
          className={motionClassName}
          style={style}
          tag={tag}
          id={id}
          animateOn={previewMode ? "mount" : "view"}
          durationMs={2200}
          speed={40}
          loop={false}
          forceMotion={false}
        />
      );
  }
}
