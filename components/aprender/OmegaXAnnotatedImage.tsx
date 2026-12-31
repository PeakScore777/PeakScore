"use client";

import { PILL_GUTTER, placePills, type ImagePill } from "@/lib/ai/omegax-image-spec";
import type { OmegaXImageLabel } from "@/lib/ai/omegax-stream-protocol";

/**
 * Hybrid engine (PNG + SVG): a painted illustration with its labels drawn by
 * the board as vectors. Image and annotations share ONE container and one
 * coordinate system, so the callouts move, scale and reflow with the image;
 * no word is ever painted into the pixels.
 *
 * Layout (percent of the container): label gutters left and right, the image
 * in the middle. Each label sits in the gutter on the side of its anchor and
 * a leader line runs to the exact point of the part (x, y of the image).
 * Labels on one side are spread vertically so they never overlap.
 */

/**
 * Container is 100 × 50 units. The image box is exactly 4:3 (the PNG is
 * generated at 1024×768), so there is no letterboxing and an anchor at
 * (x %, y %) of the image lands on that pixel. Gutters of about 19 units
 * hold the labels.
 */
export const ANNOTATED_VIEW = { width: 100, height: 50, imageX: 19.5, imageY: 2, imageW: 61, imageH: 45.75 } as const;

const REGION_POINTS: Record<string, [number, number]> = {
  "top-left": [25, 25], top: [50, 22], "top-right": [75, 25],
  left: [22, 50], center: [50, 50], right: [78, 50],
  "bottom-left": [25, 75], bottom: [50, 78], "bottom-right": [75, 75],
};

export type PlacedImageLabel = { id: string; text: string; side: "left" | "right"; anchorX: number; anchorY: number; labelX: number; labelY: number };

/** Where each label goes: its anchor on the image and its slot in a gutter (pure, tested). */
export function placeImageLabels(labels: Array<Pick<OmegaXImageLabel, "id" | "text" | "region" | "x" | "y">>): PlacedImageLabel[] {
  const { imageX, imageY, imageW, imageH, width, height } = ANNOTATED_VIEW;
  const anchored = labels.map((label) => {
    const [px, py] = label.x !== undefined && label.y !== undefined ? [label.x, label.y] : REGION_POINTS[label.region] ?? [50, 50];
    return {
      id: label.id,
      text: label.text,
      side: (px < 50 ? "left" : "right") as "left" | "right",
      anchorX: imageX + (px / 100) * imageW,
      anchorY: imageY + (py / 100) * imageH,
    };
  });
  const minGap = 4.6;
  const top = 4;
  const bottom = height - 3;
  const placed: PlacedImageLabel[] = [];
  for (const side of ["left", "right"] as const) {
    const group = anchored.filter((label) => label.side === side).sort((a, b) => a.anchorY - b.anchorY);
    // Start at the anchor's height, push down to keep the gap, then pull the
    // whole column up if it ran past the bottom edge.
    const ys: number[] = [];
    for (const label of group) ys.push(Math.max(top, ys.length ? Math.max(label.anchorY, ys[ys.length - 1] + minGap) : label.anchorY));
    const overflow = ys.length ? ys[ys.length - 1] - bottom : 0;
    if (overflow > 0) for (let index = 0; index < ys.length; index += 1) ys[index] = Math.max(top + index * minGap, ys[index] - overflow);
    group.forEach((label, index) => placed.push({ ...label, labelX: side === "left" ? imageX - 1.5 : imageX + imageW + 1.5, labelY: ys[index] }));
  }
  void width;
  return placed;
}

export function OmegaXAnnotatedImage({ id, src, caption, labels, pointed, mode, credit, pills }: { id: string; src: string; caption: string; labels: OmegaXImageLabel[]; /** Names in coloured pills over a scene. */ pills?: ImagePill[]; pointed?: string; mode?: "scene" | "specimen"; /** Author, archive and licence of an archive photograph. */ credit?: string }) {
  // A scene with nothing to label is the protagonist: it fills the whole
  // two-column slot as a framed 4:3 picture, no label gutters.
  if (!labels.length) {
    return (
      <figure className={"omx-annotated is-full" + (mode === "scene" ? " is-scene" : "")} aria-label={caption}>
        <svg viewBox={pills?.length ? `0 ${-PILL_GUTTER} 100 ${75 + PILL_GUTTER}` : "0 0 100 75"} className="omx-annotated-svg" role="img" aria-label={caption}>
          <defs><clipPath id={"omx-frame-" + id}><rect x="0" y="0" width="100" height="75" rx="1.6" /></clipPath></defs>
          <image href={src} x="0" y="0" width="100" height="75" preserveAspectRatio="xMidYMid slice" clipPath={`url(#omx-frame-${id})`} className="omx-annotated-picture" />
          {/* The name is written on the board, above the picture; only the arrow enters it, and stops over the head. */}
          {placePills(pills ?? []).map((p, index) => (
            <g key={p.id} className="omx-annotated-label omx-pill" style={{ animationDelay: `${900 + index * 420}ms` }} data-omx-part={id + ":" + p.id}>
              <text x={p.cx} y={p.cy + 1.2} textAnchor="middle" fontSize={3.7} fill="#1f1d1b" className="omx-annotated-text">{p.text}</text>
              {p.arrow ? <>
                <path d={`M ${p.cx} ${p.cy + 2.6} Q ${p.cx} ${(p.cy + p.arrow.y) / 2 + 1} ${p.arrow.x} ${p.arrow.y}`} fill="none" stroke="#1f1d1b" strokeWidth={0.42} strokeLinecap="round" pathLength={1} />
                <path d={`M ${p.arrow.x - 1.1} ${p.arrow.y - 1.7} L ${p.arrow.x} ${p.arrow.y} L ${p.arrow.x + 1.1} ${p.arrow.y - 1.7}`} fill="none" stroke="#1f1d1b" strokeWidth={0.42} strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
              </> : null}
            </g>
          ))}
        </svg>
        {caption ? <figcaption className="omx-annotated-caption">{caption}{credit ? <small className="omx-annotated-credit">{credit}</small> : null}</figcaption> : null}
      </figure>
    );
  }
  const { width, height, imageX, imageY, imageW, imageH } = ANNOTATED_VIEW;
  const placed = placeImageLabels(labels);
  return (
    <figure className="omx-annotated" aria-label={caption}>
      <svg viewBox={`0 0 ${width} ${height}`} className="omx-annotated-svg" overflow="visible" role="img" aria-label={caption + (labels.length ? ": " + labels.map((label) => label.text).join(", ") : "")}>
        <defs><clipPath id={"omx-frame-" + id}><rect x={imageX} y={imageY} width={imageW} height={imageH} rx="1.2" /></clipPath></defs>
        <image href={src} x={imageX} y={imageY} width={imageW} height={imageH} preserveAspectRatio="xMidYMid meet" clipPath={mode === "scene" ? `url(#omx-frame-${id})` : undefined} className="omx-annotated-picture" />
        {placed.map((label, index) => {
          const isPointed = pointed === label.id;
          const elbowX = label.side === "left" ? label.labelX + 2 : label.labelX - 2;
          return (
            <g key={label.id} className={"omx-annotated-label" + (isPointed ? " is-pointed" : "")} style={{ animationDelay: `${900 + index * 420}ms` }} data-omx-part={id + ":" + label.id}>
              {credit ? <><path d={`M ${elbowX} ${label.labelY} L ${label.anchorX} ${label.anchorY}`} fill="none" stroke="#fffef8" strokeWidth={0.62} strokeLinecap="round" /><circle cx={label.anchorX} cy={label.anchorY} r={1.05} fill="#fffef8" /></> : null}
              <path d={`M ${label.labelX} ${label.labelY} L ${elbowX} ${label.labelY} L ${label.anchorX} ${label.anchorY}`} pathLength={1} fill="none" stroke={isPointed ? "#d4425a" : "#3a3a3a"} strokeWidth={isPointed ? 0.32 : 0.22} strokeLinecap="round" />
              <circle cx={label.anchorX} cy={label.anchorY} r={isPointed ? 0.9 : 0.6} fill={isPointed ? "#d4425a" : "#3a3a3a"} />
              {isPointed ? <circle cx={label.anchorX} cy={label.anchorY} r="2.6" fill="none" stroke="#d4425a" strokeWidth="0.3" className="omx-annotated-pulse" /> : null}
              <text x={label.labelX} y={label.labelY + 1} textAnchor={label.side === "left" ? "end" : "start"} fontSize={label.text.length > 16 ? 2.2 : label.text.length > 12 ? 2.5 : 2.9} fontWeight={isPointed ? 700 : 600} fill={isPointed ? "#d4425a" : "#2b2b2b"} className="omx-annotated-text">{label.text}</text>
            </g>
          );
        })}
      </svg>
      {caption ? <figcaption className="omx-annotated-caption">{caption}{credit ? <small className="omx-annotated-credit">{credit}</small> : null}</figcaption> : null}
    </figure>
  );
}
