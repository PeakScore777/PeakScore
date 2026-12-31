"use client";

import { useEffect, useRef, useState } from "react";
import { act, createActor, portraitOf, type Feeling } from "@/lib/ai/omegax-face";
import { openStage, shotRatio, stageAvailable, type Shot, type Stage } from "@/components/aprender/omegax-tutor-stage";
import { TUTORS, TUTOR_IDS, savedVoice, saveVoice, type TutorId } from "@/lib/ai/omegax-tutors";
import { myVoiceSample } from "@/lib/ai/omegax-my-voice";
import { MyVoice } from "@/components/aprender/OmegaXMyVoice";
import { readMouth, tapClip } from "@/components/aprender/omegax-voice-tap";

/**
 * A teacher on the screen: what he feels and does comes from lib/ai/omegax-face.ts; the three-dimensional model that shows it, from
 * omegax-tutor-stage.ts. One loop, about 30 times a second (fewer on a slow device), only while he can be seen.
 */
export function OmegaXTutor({ tutor, feeling, look, frozen, speaks = true, label, whole }: {
  tutor: TutorId; feeling: Feeling;
  /** Something of the board to look at, in screen coordinates; null: the student. */ look?: () => { x: number; y: number } | null;
  /** The student is talking or the class is paused: the lips stop and it waits, attentive. */ frozen?: boolean;
  /** Whether the voice that is sounding is this one's. */ speaks?: boolean; label?: string; /** From the waist up; without it, head, shoulders and hands. */ whole?: boolean;
}) {
  const host = useRef<HTMLCanvasElement>(null), live = useRef({ feeling, look, frozen, speaks }), shot: Shot = whole ? "waist" : "bust";
  /** Without WebGL (or if the model does not arrive) he is still there, as a portrait of the same model with the expression of the moment. */
  const [flat, setFlat] = useState(false), [ready, setReady] = useState(false);
  useEffect(() => { live.current = { feeling, look, frozen, speaks }; });
  useEffect(() => {
    const canvas = host.current; if (!canvas || flat) return; const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let actor = createActor(tutor === "simon" ? 3 : 8), raf = 0, last = 0, seen = true, gone = false, target: { x: number; y: number } | null = null, looked = 0, talked = -9_999, stage: Stage | null = null, cost = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame); const dt = now - last; if (!seen || document.hidden || !stage || dt < (cost > 18 ? 48 : 30)) return; last = now;
      const l = live.current, mouth = l.speaks && !l.frozen ? readMouth() : null; if (mouth && mouth.loud > 0) talked = now;
      if (now - looked > 220) { looked = now; const at = l.look?.() ?? null; if (at) { const b = canvas.getBoundingClientRect(), dx = at.x - (b.left + b.width / 2), dy = at.y - (b.top + b.height * 0.4), n = Math.max(1, Math.hypot(dx, dy)); target = { x: (dx / n) * Math.min(1, n / 260), y: (dy / n) * Math.min(1, n / 260) }; } else target = null; }
      actor = act(actor, { now, dt: Math.min(80, dt), tutor: TUTORS[tutor], feeling: l.feeling, mouth, look: target, speaking: now - talked < 260, still, frozen: false });
      const t0 = performance.now(); try { stage.draw({ pose: actor.pose, gesture: actor.gesture, now }); } catch { setFlat(true); return; } cost = cost * 0.9 + (performance.now() - t0) * 0.1;
      canvas.dataset.emotion = actor.feeling.emotion; canvas.dataset.mouth = actor.pose.open.toFixed(2); canvas.dataset.speaking = mouth ? "true" : "false"; canvas.dataset.gesture = actor.gesture;
    };
    if (!stageAvailable()) { queueMicrotask(() => { if (!gone) setFlat(true); }); return () => { gone = true; }; }
    openStage(canvas, tutor, shot).then((s) => { if (gone) { s.dispose(); return; } stage = s; setReady(true); }, () => { if (!gone) setFlat(true); });
    raf = requestAnimationFrame(frame); const eye = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); eye?.observe(canvas);
    return () => { gone = true; cancelAnimationFrame(raf); eye?.disconnect(); stage?.dispose(); };
  }, [tutor, shot, flat]);
  const name = label ?? TUTORS[tutor].name, style = { aspectRatio: String(shotRatio(shot)) };
  // eslint-disable-next-line @next/next/no-img-element -- a small local portrait, already at its size
  if (flat) return <img key={tutor} className="omx-tutor-art" style={style} src={`/omegax/profes/${tutor}-${portraitOf(feeling.emotion)}.webp`} alt={name} data-tutor={tutor} data-emotion={feeling.emotion} data-mouth="0.00" data-speaking="false" data-flat="true" />;
  return <canvas ref={host} key={tutor} className="omx-tutor-art" style={{ ...style, opacity: ready ? 1 : 0, transition: "opacity 260ms ease" }} role="img" aria-label={name} data-tutor={tutor} />;
}

type Sample = "idle" | "loading" | "playing" | "missing";
/** Who do you want to learn with? Both are alive on the card, each voice can be heard before choosing it, and the choice stays. */
export function TutorPicker({ current, onPick, onClose }: { current?: TutorId | null; onPick: (id: TutorId) => void; onClose?: () => void }) {
  const [sample, setSample] = useState<{ id: TutorId; state: Sample } | null>(null), [over, setOver] = useState<TutorId | null>(null), [mine, setMine] = useState(false), [ownOn, setOwnOn] = useState(() => Boolean(myVoiceSample())), [turn, setTurn] = useState(0), stop = useRef<() => void>(() => undefined);
  const [voices, setVoices] = useState<Record<TutorId, string>>(() => ({ simon: savedVoice("simon"), abril: savedVoice("abril") }));
  useEffect(() => () => stop.current(), []);
  // They do not stand still while the student decides: one, and then the other, does something of his own.
  useEffect(() => { const t = window.setInterval(() => setTurn((n) => n + 1), 2_800); return () => window.clearInterval(t); }, []);
  const listen = async (id: TutorId, voice = voices[id]) => {
    stop.current(); let cancelled = false; stop.current = () => { cancelled = true; }; setSample({ id, state: "loading" });
    try {
      const response = await fetch("/api/orby/voice-speech", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: TUTORS[id].sample, persona: "omegax-class", tutor: id, voice }) });
      const blob = response.ok ? await response.blob() : null; if (cancelled) return; if (!blob || !blob.type.startsWith("audio")) throw new Error("no audio");
      const url = URL.createObjectURL(blob), player = new Audio(url), untap = tapClip(blob, player, TUTORS[id].sample), end = () => { player.pause(); untap(); URL.revokeObjectURL(url); };
      stop.current = () => { cancelled = true; end(); }; player.onended = () => { end(); setSample(null); }; await player.play(); setSample({ id, state: "playing" });
    } catch { if (!cancelled) setSample({ id, state: "missing" }); }
  };
  const idle = (id: TutorId): Feeling => (TUTOR_IDS[turn % 4 === 1 ? 0 : 1] === id && turn % 2 === 1 ? { emotion: turn % 8 < 4 ? "animando" : "curioso", level: 1 } : { emotion: "neutral", level: 1 });
  return (
    <div className="omx-picker" role="dialog" aria-modal="true" aria-labelledby="omx-picker-title">
      {onClose ? <button type="button" className="omx-picker-close" onClick={onClose} aria-label="Cerrar">×</button> : null}
      <h2 id="omx-picker-title"><span>¿Con quién quieres aprender?</span></h2>
      <div className="omx-picker-cards">
        {TUTOR_IDS.map((id) => { const t = TUTORS[id], s = sample?.id === id ? sample.state : "idle"; return (
          <article key={id} className={"omx-picker-card is-" + id + (current === id ? " is-current" : "")} onPointerEnter={() => setOver(id)} onPointerLeave={() => setOver(null)}>
            <div className="omx-picker-stage"><OmegaXTutor whole tutor={id} speaks={s === "playing"} feeling={s === "playing" ? { emotion: "hablando", level: 1 } : over === id ? { emotion: "saludando", level: 1 } : idle(id)} /></div>
            <h3>{t.name}</h3><p className="omx-picker-role">{t.role}</p>
            <p className="omx-picker-line">{s === "missing" ? "Ahora no hay voz disponible, pero esto es lo que te diría: «" + t.sample + "»" : "«" + t.line + "»"}</p>
            <fieldset className="omx-picker-voices"><legend>Su voz</legend>{t.voices.map((v) => <label key={v.name} className={voices[id] === v.name ? "is-on" : undefined}><input type="radio" name={"voz-" + id} value={v.name} checked={voices[id] === v.name} onChange={() => { setVoices((old) => ({ ...old, [id]: v.name })); saveVoice(id, v.name); void listen(id, v.name); }} />{v.label}</label>)}</fieldset>
            <div className="omx-picker-actions">
              <button type="button" onClick={() => void listen(id)} disabled={s === "loading"}>{s === "loading" ? "Un momento…" : s === "playing" ? "Escuchar de nuevo" : "Escuchar su voz"}</button>
              <button type="button" className="is-main" onClick={() => { stop.current(); onPick(id); }}>{current === id ? "Seguir con " + t.name : "Aprender con " + t.name}</button>
            </div>
          </article>); })}
      </div>
      <p className="omx-picker-foot">Puedes cambiar en cualquier momento: quien llegue sigue justo donde iban. <button type="button" className="omx-picker-mine" aria-expanded={mine} onClick={() => { stop.current(); setSample(null); setMine((v) => !v); }}>{ownOn ? "Usando mi voz" : "Usar mi voz"}</button></p>
      {mine ? <MyVoice onChange={setOwnOn} /> : null}
    </div>
  );
}
