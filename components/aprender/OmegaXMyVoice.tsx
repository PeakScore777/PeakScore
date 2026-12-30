"use client";

import { useEffect, useRef, useState } from "react";
import { CONSENT_TEXT, MAX_SECONDS, MIN_SECONDS, SAMPLE_RATE, judgeSample, myVoiceSample, setMyVoice, toSample } from "@/lib/ai/omegax-my-voice";
import { OmegaXLiveVoice } from "@/components/aprender/omegax-live-voice";

const SCRIPT = "Hola. Hoy vamos a entender algo que parece difícil y no lo es. Piensa en una bicicleta que baja por una loma: ¿qué la hace ir cada vez más rápido? Espera, no me contestes todavía. Primero mírala, después haz tu apuesta, y al final la comprobamos juntos.";
/**
 * «Usar mi voz»: record, hear it, repeat, accept, try it, use it, erase it. The recording never leaves this tab while the function is
 * not available; when it is, it goes only with the request that opens the voice. Nothing says «ready» before it has been heard.
 */
export function MyVoice({ onChange }: { onChange: (on: boolean) => void }) {
  const [able, setAble] = useState<{ available: boolean; reason: string } | null>(null), [state, setState] = useState<"empty" | "recording" | "ready">("empty"), [time, setTime] = useState(0), [note, setNote] = useState(""), [problems, setProblems] = useState<string[]>([]), [accepted, setAccepted] = useState(false), [trial, setTrial] = useState<"none" | "working" | "heard" | "failed">("none"), [on, setOn] = useState(() => Boolean(myVoiceSample()));
  const pcm = useRef<Float32Array | null>(null), url = useRef(""), recorder = useRef<MediaRecorder | null>(null), audio = useRef<HTMLAudioElement | null>(null), clock = useRef(0), alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    void fetch("/api/orby/my-voice", { credentials: "same-origin" }).then((r) => r.json()).then((r: { available?: unknown; reason?: unknown }) => { if (alive.current) setAble({ available: r.available === true, reason: typeof r.reason === "string" ? r.reason : "Ahora no se puede comprobar si está disponible." }); }).catch(() => { if (alive.current) setAble({ available: false, reason: "Ahora no se puede comprobar si está disponible." }); });
    return () => { alive.current = false; window.clearInterval(clock.current); if (recorder.current?.state === "recording") recorder.current.stop(); audio.current?.pause(); if (url.current) URL.revokeObjectURL(url.current); };
  }, []);
  const erase = () => { audio.current?.pause(); if (url.current) URL.revokeObjectURL(url.current); url.current = ""; pcm.current = null; setMyVoice(null); setOn(false); onChange(false); setState("empty"); setProblems([]); setAccepted(false); setTrial("none"); setTime(0); };
  const record = async () => {
    erase(); setNote("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (!alive.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      const rec = new MediaRecorder(stream), parts: Blob[] = [], from = Date.now(); recorder.current = rec; rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); window.clearInterval(clock.current); if (!alive.current) return; void (async () => {
        const blob = new Blob(parts, { type: rec.mimeType }); try { const data = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(await blob.arrayBuffer()), mono = data.getChannelData(0); pcm.current = mono.slice(0, MAX_SECONDS * SAMPLE_RATE); url.current = URL.createObjectURL(blob); const j = judgeSample(pcm.current, SAMPLE_RATE); setTime(j.seconds); setProblems(j.problems); setState("ready"); } catch { setNote("No se pudo leer la grabación. Inténtalo de nuevo."); setState("empty"); } })(); };
      rec.start(); setState("recording"); clock.current = window.setInterval(() => { const s = (Date.now() - from) / 1000; setTime(s); if (s >= MAX_SECONDS && rec.state === "recording") rec.stop(); }, 100);
    } catch { setNote("El navegador no dio permiso para usar el micrófono."); setState("empty"); }
  };
  const hear = () => { audio.current?.pause(); const a = new Audio(url.current); audio.current = a; void a.play().catch(() => setNote("No se pudo reproducir.")); };
  /** One sentence with the replicated voice. Only after HEARING it can it be used. */
  const tryIt = async () => {
    if (!pcm.current) return; setTrial("working"); setMyVoice(toSample(pcm.current)); const { playPcmStream } = await import("@/components/aprender/omegax-pcm-player"), voice = await OmegaXLiveVoice.connect(), line = voice?.stream("Así va a sonar tu clase cuando la explique yo."), ok = line ? await line.firstChunk : false;
    if (!on) setMyVoice(null); if (!alive.current) { voice?.close(); return; } if (!line || !ok) { voice?.close(); setTrial("failed"); return; }
    playPcmStream(line, { estimateSeconds: 4, onStart: () => undefined, onProgress: () => undefined, onEnd: () => { voice?.close(); if (alive.current) setTrial("heard"); } });
  };
  const use = (next: boolean) => { setMyVoice(next && pcm.current ? toSample(pcm.current) : null); setOn(next); onChange(next); }, good = state === "ready" && !problems.length;
  return (
    <section className="omx-myvoice" aria-label="Usar mi voz">
      <p>Graba entre {MIN_SECONDS} y {MAX_SECONDS} segundos leyendo esto con tu tono normal, en un lugar silencioso:</p><blockquote>{SCRIPT}</blockquote>
      <div className="omx-picker-actions">
        {state === "recording" ? <button type="button" className="is-main" onClick={() => recorder.current?.stop()}>Terminar ({time.toFixed(0)} s)</button> : <button type="button" onClick={() => void record()}>{state === "ready" ? "Repetir" : "Grabar"}</button>}
        {state === "ready" ? <><button type="button" onClick={hear}>Escuchar mi grabación</button><button type="button" onClick={erase}>Borrar</button></> : null}
      </div>
      {note ? <p role="alert">{note}</p> : null}
      {state === "ready" ? <p>{good ? `Muestra de ${time.toFixed(0)} s, lista.` : problems.join(" ")}</p> : null}
      {good ? <label className="omx-myvoice-ok"><input type="checkbox" checked={accepted} onChange={(e) => { setAccepted(e.target.checked); if (!e.target.checked) { use(false); setTrial("none"); } }} />{CONSENT_TEXT}</label> : null}
      {able && !able.available ? <p className="omx-myvoice-no"><b>Todavía no se puede activar.</b> {able.reason} Puedes grabar y revisar tu muestra: se queda en esta pestaña y no se envía.</p> : null}
      {able?.available && good && accepted ? <div className="omx-picker-actions"><button type="button" onClick={() => void tryIt()} disabled={trial === "working"}>{trial === "working" ? "Probando…" : "Probar el resultado"}</button>{trial === "heard" ? <button type="button" className="is-main" onClick={() => use(!on)}>{on ? "Dejar de usar mi voz" : "Sí, soy yo: usarla"}</button> : null}</div> : null}
      {trial === "failed" ? <p role="alert">Gemini no devolvió audio con tu muestra. No se activó.</p> : null}{trial === "heard" && !on ? <p>¿Se parece a ti? Si suena a otra persona, tu cuenta no tiene la réplica: no la actives.</p> : null}
    </section>
  );
}
