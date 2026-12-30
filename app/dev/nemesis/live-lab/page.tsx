"use client";

/**
 * /dev/nemesis/live-lab — Gemini Live with Nemesis, her body and her board, in
 * the real room. Only `next dev`, only from this machine, only for an adult on
 * the list: the server decides (lib/nemesis/dev/live-gate.ts). It starts from
 * an empty invented campaign and never reads a saved one.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import NemesisExperience, { type LabPanel } from "@/components/nemesis/NemesisExperience";
import type { TaskStage } from "@/components/nemesis/three/RoomStage";
import type { NemesisAudio } from "@/lib/nemesis/audio";
import type { BoardAction } from "@/lib/nemesis/board-tools";
import { createCampaign, markIntroDone } from "@/lib/nemesis/campaign";
import { AUTHORED_CASES } from "@/lib/nemesis/cases";
import { GeminiLiveDevProvider } from "@/lib/nemesis/dev/gemini-live-dev-provider";
import { LAB_MODELS } from "@/lib/nemesis/dev/live-gate";
import type { FetchLike } from "@/lib/nemesis/persistence";
import { NEMESIS_EMOTIONS, type NemesisEmotion } from "@/lib/nemesis/types";
import type { VoiceProvider, VoiceState } from "@/lib/nemesis/voice-provider";
import styles from "./lab.module.css";

const offline: FetchLike = async () => ({ ok: false, status: 503, json: async () => ({ error: "NO_TABLE" }) });
const online: FetchLike = (url, init) => window.fetch(url, init);
const STATE: Record<VoiceState, string> = { closed: "Cerrada", connecting: "Conectando", listening: "Escucha", thinking: "Piensa", speaking: "Habla", reconnecting: "Reconectando" };

/** What a model would ask for, to try the board without calling Google. */
const DRILL: Array<[string, Record<string, unknown>]> = [
  ["set_title", { text: "Cobertura forestal y agua" }],
  ["show_image", { name: "región", image: "cuencas", caption: "Imagen simulada" }],
  ["show_chart", { name: "cobertura", title: "Cobertura forestal", type: "bar", unit: "%", labels: ["Zona A", "Zona B"], values: [88, 32] }],
  ["highlight", { target: "cobertura", part: 2 }],
  ["write_note", { name: "nota", text: "Hay algo que no estás considerando: [naranja:la lluvia] también enturbia el agua." }],
  ["show_image", { name: "falsa", image: "no-existe" }],
];

export default function LiveLab() {
  const seed = useMemo(() => markIntroDone(createCampaign()), []);
  const lab = useCallback<LabPanel>((stage, audio) => <Panel stage={stage} audio={audio} />, []);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 0);
    return () => window.clearTimeout(t);
  }, []);
  return ready ? <NemesisExperience userId="live-lab" start="room" seed={seed} fetchImpl={offline} lab={lab} /> : null;
}

function Panel({ stage, audio }: { stage: TaskStage; audio: NemesisAudio }) {
  const [tester, setTester] = useState("");
  const [adult, setAdult] = useState(false);
  const [model, setModel] = useState<string>(LAB_MODELS[0]);
  const [topic, setTopic] = useState(AUTHORED_CASES[2].id);
  const [emotion, setEmotion] = useState<NemesisEmotion>("neutral");
  const [state, setState] = useState<VoiceState>("closed");
  const [muted, setMuted] = useState(false);
  const [talk, setTalk] = useState<Array<{ who: "Tú" | "Nemesis"; text: string }>>([]);
  const [now, setNow] = useState({ heard: "", said: "" });
  const [latency, setLatency] = useState<number[]>([]);
  const [cuts, setCuts] = useState(0);
  const [message, setMessage] = useState("");
  const [typed, setTyped] = useState("");
  const [log, setLog] = useState<BoardAction[]>([]);
  const provider = useRef<VoiceProvider | null>(null);
  const on = state !== "closed";

  useEffect(() => {
    stage.show(null);
    stage.cue({ emotion: "neutral", gesture: "relaxed", look: "player" });
    const t = window.setInterval(() => setLog(stage.conductor.log.slice(-8).map((a) => ({ ...a }))), 400);
    return () => {
      window.clearInterval(t);
      provider.current?.stop();
      stage.voice(null);
    };
  }, [stage]);

  const open = async () => {
    audio.unlock();
    setMessage("");
    setTalk([]);
    setLatency([]);
    setCuts(0);
    const live: VoiceProvider = new GeminiLiveDevProvider(audio.voiceOutput, online, { model, tester }, {
      onState: (s) => {
        setState(s);
        stage.cue(s === "speaking" ? { gesture: "explain", listening: false } : s === "listening" ? { gesture: "relaxed", look: "player", listening: true } : { gesture: "tilt" });
      },
      onHeard: (text, done) => {
        setNow((n) => ({ ...n, heard: done ? "" : text }));
        if (done && text) setTalk((t) => [...t, { who: "Tú" as const, text }].slice(-30));
      },
      onSaid: (text, done) => {
        setNow((n) => ({ ...n, said: done ? "" : text }));
        if (done && text) setTalk((t) => [...t, { who: "Nemesis" as const, text }].slice(-30));
      },
      onInterrupted: () => {
        setCuts((n) => n + 1);
        stage.conductor.interrupt();
      },
      onTool: (call) => {
        stage.cue({ gesture: "point-board", look: "board" });
        return stage.conductor.run(call.name, call.args, call.id);
      },
      onLatency: (ms) => setLatency((l) => [...l, ms].slice(-20)),
      onEnd: (reason) => {
        provider.current = null;
        stage.voice(null);
        setMuted(false);
        if (reason) setMessage(reason);
      },
    });
    provider.current = live;
    stage.voice(live);
    stage.cue({ emotion });
    await live.start({ mode: "adversarial", emotion, challengeId: topic, stage: "provocation", board: stage.conductor.describe() });
  };
  const drill = async () => {
    for (const [type, params] of DRILL) await stage.conductor.run(type, params);
  };
  const mean = latency.length ? Math.round(latency.reduce((a, b) => a + b, 0) / latency.length) : null;

  return (
    <aside className={styles.panel}>
      <h1>Laboratorio de voz</h1>
      <p className={styles.state}><b data-on={on}>{STATE[state]}</b>{mean !== null ? <span>Respuesta: {mean} ms de media ({latency.length})</span> : null}{cuts ? <span>Interrupciones: {cuts}</span> : null}</p>
      {message ? <p className={styles.message} role="alert">{message}</p> : null}
      {on ? (
        <div className={styles.row}>
          <button type="button" onClick={() => provider.current?.stop()}>Cerrar sesión</button>
          <button type="button" aria-pressed={muted} onClick={() => { provider.current?.setMuted(!muted); setMuted(!muted); }}>{muted ? "Abrir micrófono" : "Silenciar micrófono"}</button>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void open(); }}>
          <label>Correo del adulto autorizado<input type="email" required value={tester} onChange={(e) => setTester(e.target.value)} autoComplete="off" /></label>
          <label>Modelo<select value={model} onChange={(e) => setModel(e.target.value)}>{LAB_MODELS.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label>Tema<select value={topic} onChange={(e) => setTopic(e.target.value)}>{AUTHORED_CASES.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
          <label>Ánimo<select value={emotion} onChange={(e) => setEmotion(e.target.value as NemesisEmotion)}>{NEMESIS_EMOTIONS.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label className={styles.check}><input type="checkbox" required checked={adult} onChange={(e) => setAdult(e.target.checked)} />Soy mayor de 18 y no diré datos personales ni de estudiantes. Google puede revisar lo que se diga con la cuota gratuita.</label>
          <button type="submit" className={styles.main}>Abrir micrófono y hablar</button>
        </form>
      )}
      <div className={styles.talk} aria-live="polite">
        {talk.map((t, i) => <p key={i}><b>{t.who}</b> {t.text}</p>)}
        {now.heard ? <p className={styles.now}><b>Tú</b> {now.heard}</p> : null}
        {now.said ? <p className={styles.now}><b>Nemesis</b> {now.said}</p> : null}
      </div>
      {on ? <form className={styles.row} onSubmit={(e) => { e.preventDefault(); provider.current?.sendText(typed); setTyped(""); }}><input aria-label="Escribirle" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Escríbele" /><button type="submit">Enviar</button></form> : null}
      <h2>Pizarra</h2>
      <ol className={styles.log}>{log.map((a) => <li key={`${a.order}`} data-status={a.status}>{a.order}. {a.type} <span>{a.status}{a.reason ? `: ${a.reason}` : ""}</span></li>)}</ol>
      <button type="button" onClick={() => void drill()}>Probar la pizarra sin Google</button>
    </aside>
  );
}
