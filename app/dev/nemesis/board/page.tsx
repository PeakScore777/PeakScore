"use client";

/** /dev/nemesis/board?at=1 — every board scene, painted by the renderer the room uses. */
import { useEffect, useRef } from "react";
import { getScene, scenesBeforeBeat } from "@/lib/nemesis/board-script";
import { ALL_STORY_BEATS } from "@/lib/nemesis/story";
import { BoardRenderer } from "@/lib/nemesis/three/board-renderer";

export default function BoardBench() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const at = Number(new URLSearchParams(window.location.search).get("at") ?? 1);
    const list: BoardRenderer[] = [];
    void document.fonts.load("600 30px Nemesis").finally(() => {
      for (const beat of ALL_STORY_BEATS) {
        const scene = getScene(beat.board);
        if (!scene) continue;
        const b = new BoardRenderer(1600);
        b.setScene(scene, scene.clear !== false ? [] : scenesBeforeBeat(beat.id));
        list.push(b);
      }
      window.setTimeout(() => list.forEach((b) => {
        b.update(at, 0);
        const sheet = b.snapshot();
        sheet.style.cssText = "width:100%;display:block";
        el.appendChild(sheet);
      }), 2500);
    });
    return () => {
      list.forEach((b) => b.dispose());
      el.replaceChildren();
    };
  }, []);
  return <div ref={host} style={{ position: "absolute", inset: "0 0 auto 0", zIndex: 2147483000, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, background: "#234", fontFamily: "Nemesis" }}><style>{"@font-face{font-family:Nemesis;src:url(/nemesis/fonts/saira-600.woff2)}@font-face{font-family:NemesisMono;src:url(/nemesis/fonts/plexmono-400.woff2)}"}</style></div>;
}
