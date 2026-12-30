"use client";

import { useEffect, useRef, useState } from "react";
import { EMOTIONS, NEUTRAL, act, createActor, type Actor, type Emotion, type Gesture, type Mouth } from "@/lib/ai/omegax-face";
import { TUTORS, type TutorId } from "@/lib/ai/omegax-tutors";
import { openStage, shotRatio, type Shot, type Stage } from "@/components/aprender/omegax-tutor-stage";

/** One fixed state of a teacher, reached with the same steps as in class (nothing is posed by hand for the picture). */
function Still({ id, emotion, gesture, mouth, shot, look }: { id: TutorId; emotion: Emotion; gesture?: Gesture; mouth?: Mouth; shot: Shot; look?: { x: number; y: number } }) {
  const host = useRef<HTMLCanvasElement>(null);
  useEffect(() => { let stage: Stage | null = null, gone = false; void openStage(host.current!, id, shot).then((s) => { if (gone) return; stage = s; let a: Actor = createActor(4); for (let t = 0; t < 1_300; t += 40) { a = act(a, { now: t, dt: 40, tutor: TUTORS[id], feeling: { emotion, level: 1 }, mouth: mouth ?? null, look: look ?? null, speaking: Boolean(mouth) }); s.draw({ pose: a.pose, gesture: gesture ?? a.gesture, now: t + 1 }); } host.current?.setAttribute("data-ready", "true"); }); return () => { gone = true; stage?.dispose(); }; }, [id, emotion, gesture, mouth, shot, look]);
  return <figure style={{ margin: 0 }}><canvas ref={host} style={{ width: "100%", aspectRatio: String(shotRatio(shot)), background: "#f4efe4", borderRadius: 12 }} /><figcaption style={{ textAlign: "center", font: "600 14px system-ui" }}>{gesture ?? emotion}</figcaption></figure>;
}
const GESTURES: Gesture[] = ["rest", "open", "both", "point", "thumb", "chin", "chest", "wave", "fist", "draw"];
export function ArtWall() {
  const [q, setQ] = useState<URLSearchParams | null>(null); useEffect(() => { queueMicrotask(() => setQ(new URLSearchParams(window.location.search))); }, []); if (!q) return null;
  const id = (q.get("profe") ?? "simon") as TutorId, kind = q.get("ver") ?? "emociones", shot = (q.get("plano") ?? "bust") as Shot, col = Number(q.get("col") ?? 6); void NEUTRAL;
  return <main style={{ position: "fixed", inset: 0, zIndex: 9_999, alignContent: "start", color: "#222", display: "grid", gridTemplateColumns: `repeat(${col}, 1fr)`, gap: 10, padding: 10, background: "#fffdf7" }}>{kind === "gestos" ? ((q.get("solo")?.split(",") as Gesture[]) ?? GESTURES).map((g) => <Still key={g} id={id} emotion="neutral" gesture={g} shot={shot} />) : (q.get("solo")?.split(",") as Emotion[] ?? EMOTIONS).map((e) => <Still key={e} id={id} emotion={e} shot={shot} mouth={e === "hablando" ? { open: 0.55, wide: 0.1, hiss: 0, loud: 0.7 } : undefined} />)}</main>;
}
