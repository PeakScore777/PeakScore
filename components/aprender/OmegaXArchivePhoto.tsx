"use client";

import { useEffect, useState } from "react";
import { OmegaXAnnotatedImage } from "@/components/aprender/OmegaXAnnotatedImage";
import type { OmegaXImageLabel } from "@/lib/ai/omegax-stream-protocol";

export function OmegaXArchivePhoto({ id, src, caption, credit, labels, pointed }: { id: string; src: string; caption: string; credit: string; labels: OmegaXImageLabel[]; pointed?: string }) {
  // Labels beside the picture need width: on a phone an archive photograph fills it and carries numbers, with their list below.
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 560));
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  if (!narrow) return <div ref={setNode}><OmegaXAnnotatedImage id={id} src={src} caption={caption} credit={credit} labels={labels} pointed={pointed} mode="scene" /></div>;
  return (
    <figure ref={setNode} className="omx-annotated" aria-label={caption}>
      <svg viewBox="0 0 100 75" className="omx-annotated-svg" role="img" aria-label={caption}>
        <image href={src} x="0" y="0" width="100" height="75" preserveAspectRatio="xMidYMid meet" />
        {labels.map((label, i) => { const x = Math.min(96, Math.max(4, label.x ?? 50)), y = Math.min(71, Math.max(4, ((label.y ?? 50) * 75) / 100)); const hot = pointed === label.id; return <g key={label.id} data-omx-part={id + ":" + label.id}><circle cx={x} cy={y} r={3.3} fill={hot ? "#d4425a" : "#2b2b2b"} stroke="#fffef8" strokeWidth={0.7} /><text x={x} y={y + 1.45} textAnchor="middle" fontSize={4.1} fontWeight={700} fill="#fff">{i + 1}</text></g>; })}
      </svg>
      <ol className="omx-annotated-key">{labels.map((label, i) => <li key={label.id} className={pointed === label.id ? "is-pointed" : undefined}><b>{i + 1}</b>{label.text}</li>)}</ol>
      <figcaption className="omx-annotated-caption">{caption}<small className="omx-annotated-credit">{credit}</small></figcaption>
    </figure>
  );
}
