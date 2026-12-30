"use client";

import { useEffect, useRef, useState } from "react";
import type { QualityTier } from "@/lib/nemesis/quality";
import type { InteractId, StageHud, StageInput } from "./three/RoomStage";
import styles from "./Room.module.css";

export type RoomSettings = { sensitivity: number; volume: number; voice: boolean; assist: boolean; subtitles: boolean; tier: QualityTier | "auto" };

const PROMPT: Record<InteractId, string> = { door: "Salir al menú", archive: "Abrir los archivos" };

export function RoomHud(props: {
  hud: StageHud;
  touch: boolean;
  started: boolean;
  paused: boolean;
  settings: RoomSettings;
  activeTier: QualityTier;
  voiceAvailable: boolean;
  saveText: string;
  input: React.RefObject<StageInput>;
  onSettings: (patch: Partial<RoomSettings>) => void;
  onPause: (on: boolean) => void;
  onSkip: () => void;
  onInteract: () => void;
  /** A short touch: it may be on the board. */
  onTap: (x: number, y: number) => void;
  onExit: () => void;
}) {
  const { hud, touch, started, paused, settings, input } = props;
  const [hint, setHint] = useState(true);
  useEffect(() => {
    if (!started) return;
    const t = window.setTimeout(() => setHint(false), 9000);
    return () => window.clearTimeout(t);
  }, [started]);
  const resume = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (paused) resume.current?.focus();
  }, [paused]);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const f = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  const canFull = typeof document !== "undefined" && document.fullscreenEnabled;

  return (
    <div className={styles.hud} data-cinema={hud.phase !== "story"}>
      {touch && started && !paused ? <TouchControls inputRef={input} onTap={props.onTap} /> : null}
      <div className={styles.top}>
        <button type="button" className={styles.pause} onClick={() => props.onPause(true)} aria-label="Pausa"><i /><i /></button>
        {hud.chapter ? <span className={styles.chapter}>{hud.chapter}</span> : null}
        {settings.voice && hud.voice !== "recorded" ? <span className={styles.save}>{hud.voice === "browser" ? "Voz del navegador" : "Sin audio: solo texto"}</span> : null}
        <span className={styles.save}>{props.saveText}</span>
      </div>
      {settings.subtitles && hud.line ? (
        <p className={styles.subtitle} aria-live="polite"><span>{hud.line}</span></p>
      ) : null}
      <div className={styles.bottom}>
        {hud.prompt ? (
          <button type="button" className={styles.prompt} onClick={props.onInteract}>{touch ? null : <kbd>E</kbd>}{PROMPT[hud.prompt]}</button>
        ) : hint && started ? (
          <p className={styles.hint}>{touch ? "Izquierda para caminar, derecha para mirar" : "WASD para caminar, clic para mirar con el ratón, Esc para pausar"}</p>
        ) : null}
        {hud.canSkip && !paused ? <button type="button" className={styles.skip} onClick={props.onSkip}>{touch ? null : <kbd>Enter</kbd>}Siguiente</button> : null}
      </div>

      {paused ? (
        <div className={styles.menu} role="dialog" aria-modal="true" aria-label="Pausa">
          <div className={styles.menuPanel}>
            <h2>Pausa</h2>
            <button type="button" ref={resume} className={styles.choice} onClick={() => props.onPause(false)}>Seguir</button>
            <button type="button" className={styles.choice} onClick={props.onExit}>Guardar y salir al menú</button>
            <div className={styles.settings}>
              <label>Sensibilidad de la cámara<input type="range" min={0.3} max={2.5} step={0.1} value={settings.sensitivity} onChange={(e) => props.onSettings({ sensitivity: Number(e.target.value) })} /></label>
              <label>Volumen del ambiente<input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => props.onSettings({ volume: Number(e.target.value) })} /></label>
              <label>Calidad<select value={settings.tier} onChange={(e) => props.onSettings({ tier: e.target.value as RoomSettings["tier"] })}>
                <option value="auto">Automática (ahora: {({ ultra: "ultra", high: "alta", medium: "media", low: "baja" } as const)[props.activeTier]})</option>
                <option value="ultra">Ultra</option><option value="high">Alta</option><option value="medium">Media</option><option value="low">Baja</option>
              </select></label>
              <label className={styles.check}><input type="checkbox" checked={settings.voice && props.voiceAvailable} disabled={!props.voiceAvailable} onChange={(e) => props.onSettings({ voice: e.target.checked })} />{props.voiceAvailable ? "Voz de Nemesis" : "Voz de Nemesis (no hay ninguna voz disponible)"}</label>
              <label className={styles.check}><input type="checkbox" checked={settings.subtitles} onChange={(e) => props.onSettings({ subtitles: e.target.checked })} />Subtítulos</label>
              <label className={styles.check}><input type="checkbox" checked={settings.assist} onChange={(e) => props.onSettings({ assist: e.target.checked })} />Cámara cinematográfica cuando no te mueves</label>
              {canFull ? <button type="button" className={styles.full} onClick={() => void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined)}>{full ? "Salir de pantalla completa" : "Pantalla completa"}</button> : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TouchControls({ inputRef, onTap }: { inputRef: React.RefObject<StageInput>; onTap: (x: number, y: number) => void }) {
  const tapRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const moveRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const lookRef = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    const i = inputRef.current;
    return () => {
      i.forward = i.strafe = 0;
    };
  }, [inputRef]);
  const R = 52;
  const end = (id: number) => {
    if (moveRef.current?.id === id) {
      moveRef.current = null;
      setKnob(null);
      inputRef.current.forward = inputRef.current.strafe = 0;
    }
    if (lookRef.current?.id === id) lookRef.current = null;
  };
  return (
    <div
      className={styles.touch}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        tapRef.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        if (e.clientX < window.innerWidth * 0.45) {
          if (moveRef.current) return;
          moveRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          setKnob({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
        } else lookRef.current ??= { id: e.pointerId, x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const m = moveRef.current;
        if (m?.id === e.pointerId) {
          let dx = e.clientX - m.x;
          let dy = e.clientY - m.y;
          const d = Math.hypot(dx, dy);
          if (d > R) {
            dx *= R / d;
            dy *= R / d;
          }
          const dead = d < 6 ? 0 : 1;
          inputRef.current.strafe = (dx / R) * dead;
          inputRef.current.forward = (-dy / R) * dead;
          setKnob({ x: m.x, y: m.y, dx, dy });
        }
        const l = lookRef.current;
        if (l?.id === e.pointerId) {
          inputRef.current.lookX += (e.clientX - l.x) * 2.1;
          inputRef.current.lookY += (e.clientY - l.y) * 2.1;
          l.x = e.clientX;
          l.y = e.clientY;
        }
      }}
      onPointerUp={(e) => {
        end(e.pointerId);
        const tap = tapRef.current;
        if (tap && e.timeStamp - tap.t < 350 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12) onTap(e.clientX, e.clientY);
      }}
      onPointerCancel={(e) => end(e.pointerId)}
    >
      <div className={styles.stick} data-live={Boolean(knob)} style={knob ? { left: knob.x, top: knob.y, bottom: "auto" } : undefined}><i style={knob ? { transform: `translate(${knob.dx}px, ${knob.dy}px)` } : undefined} /></div>
    </div>
  );
}
