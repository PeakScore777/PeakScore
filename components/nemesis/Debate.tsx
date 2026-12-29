"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ensureChallengeRecord, finishChallenge, isCampaignComplete, saveChallenge } from "@/lib/nemesis/campaign";
import { AREA_LABEL, getChallenge } from "@/lib/nemesis/challenges";
import { MAX_ANSWER_CHARS, STAGE_LABEL, advance, checkAnswer, isStudentTurn, issueVerdict, receiveAnswer, receiveCounter, receiveSecond } from "@/lib/nemesis/debate";
import type { NemesisAudio } from "@/lib/nemesis/audio";
import { dictationAvailable, startDictation } from "@/lib/nemesis/dictation";
import { EMOTION_PROFILES } from "@/lib/nemesis/emotion";
import { RUBRIC_LABEL, counterFor, evaluateLocally, extractThesis, verdictLine, weightedRatio } from "@/lib/nemesis/evaluation";
import { NemesisLive, liveAvailable, type LiveState } from "@/lib/nemesis/live";
import type { FetchLike } from "@/lib/nemesis/persistence";
import type { QualityTier } from "@/lib/nemesis/quality";
import type { SpeechEngine, VoiceSource } from "@/lib/nemesis/speech";
import { FINAL_RECORD, closingLine } from "@/lib/nemesis/story";
import { CHALLENGE_STAGES, RUBRIC_KEYS, type CampaignState, type Challenge, type GestureId, type ChallengeRecord, type NemesisEmotion, type RubricKey, type RubricScores } from "@/lib/nemesis/types";
import styles from "./Debate.module.css";

const InkPortrait = dynamic(() => import("./three/InkPortrait"), { ssr: false });

type Reply = { source: "model" | "local"; thesis?: string; counter?: string; evidenceRequest?: string; line?: string; scores: RubricScores; notes: Partial<Record<RubricKey, string>>; emotion: NemesisEmotion; evasive: boolean };

export type DebateProps = {
  campaign: CampaignState;
  tier: QualityTier;
  speech: SpeechEngine;
  audio: NemesisAudio;
  fetchImpl: FetchLike;
  onChange: (next: CampaignState) => void;
  onExit: () => void;
  saveText: string;
};

export default function Debate({ campaign, tier, speech, audio, fetchImpl, onChange, onExit, saveText }: DebateProps) {
  // the debate on screen stays until its verdict has been read, even though the campaign already points at the next one
  const [id, setId] = useState<string | null>(campaign.currentChallenge ?? campaign.challengeOrder.find((c) => !campaign.challenges[c]?.completedAt) ?? null);
  const challenge = id ? getChallenge(id) : undefined;
  const record: ChallengeRecord | null = challenge ? ensureChallengeRecord(campaign, challenge.id) : null;
  const stage = record?.stage ?? "context";
  const [text, setText] = useState("");
  const [partial, setPartial] = useState("");
  const [thinking, setThinking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [mood, setMood] = useState<NemesisEmotion>(campaign.emotion);
  const [local, setLocal] = useState(false);
  const [listening, setListening] = useState(false);
  const mic = useRef<{ stop: () => void } | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLParagraphElement>(null);
  const canDictate = useMemo(() => dictationAvailable(), []);

  const says = useMemo((): string => {
    if (!challenge || !record) return "";
    switch (stage) {
      case "provocation": return challenge.provocation;
      case "position": return challenge.position;
      case "counter": return record.counter ?? "";
      case "evidence": return record.evidenceRequest ?? "";
      case "verdict": return record.verdict?.summary ?? "";
      default: return challenge.context;
    }
  }, [challenge, record, stage]);
  const spokenByHer = stage === "provocation" || stage === "counter" || stage === "evidence" || stage === "verdict";
  // what her body does at each moment of the debate
  const act: GestureId = stage === "provocation" ? "explain" : stage === "counter" ? "challenge" : stage === "evidence" ? "tilt" : stage === "answer" || stage === "second" ? "hands-behind" : stage === "verdict" ? (record?.verdict?.emotion === "angry" || record?.verdict?.emotion === "vengeance" ? "arms-crossed" : "relaxed") : "relaxed";
  const spoken = useMemo(() => {
    if (stage !== "verdict" || !record?.verdict) return says;
    return verdictLine(weightedRatio(record.verdict.scores), record.verdict.emotion, record.verdict.scores.thesis <= 1.5 && record.verdict.scores.criticalThinking <= 1.5);
  }, [stage, says, record]);

  const [shown, setShown] = useState(0);
  const [voicing, setVoicing] = useState("");
  const [source, setSource] = useState<VoiceSource>("recorded");
  // Gemini Live: only for the adult testers the server lets in
  const [canLive, setCanLive] = useState(false);
  const [liveState, setLiveState] = useState<LiveState>("closed");
  const [liveSays, setLiveSays] = useState("");
  const live = useRef<NemesisLive | null>(null);
  useEffect(() => {
    let alive = true;
    void liveAvailable(fetchImpl).then((ok) => alive && setCanLive(ok));
    return () => {
      alive = false;
      live.current?.close();
    };
  }, [fetchImpl]);
  const voice = useCallback(
    (line: string, emotion: NemesisEmotion, key: string) => {
      setVoicing(key);
      speech.speak(line, { ...EMOTION_PROFILES[emotion].voice, emotion, onProgress: (_p, c) => { setShown((was) => (Math.abs(c - was) > 5 ? c : was)); setSource(speech.source); }, onEnd: () => setVoicing("") });
    },
    [speech],
  );
  const lineKey = `${id}:${stage}:${spoken}`;
  const said = useRef("");
  useEffect(() => {
    if (!spokenByHer || !spoken || thinking || said.current === lineKey) return;
    const t = window.setTimeout(() => {
      said.current = lineKey;
      setShown(0);
      voice(spoken, stage === "verdict" ? (record?.verdict?.emotion ?? mood) : mood, lineKey);
    }, 350);
    return () => window.clearTimeout(t);
  }, [lineKey, spoken, spokenByHer, thinking, voice, stage, record, mood]);
  useEffect(() => () => {
    speech.cancel();
    mic.current?.stop();
  }, [speech]);
  const finished = !challenge && isCampaignComplete(campaign);
  useEffect(() => {
    if (!finished) return;
    const t = window.setTimeout(() => voice(closingLine(campaign.score), "remorse", "closing"), 900);
    return () => window.clearTimeout(t);
  }, [finished, campaign.score, voice]);
  useEffect(() => {
    if (stage === "provocation" || stage === "context") speech.prepare(challenge ? [challenge.provocation, challenge.fallbackEvidence] : []);
  }, [challenge, stage, speech]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [stage, id]);

  const ask = useCallback(
    async (action: "counter" | "verdict", answer: string, rec: ChallengeRecord): Promise<Reply> => {
      if (!challenge) throw new Error("sin desafío");
      try {
        const res = await fetchImpl("/api/nemesis/debate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            challengeId: challenge.id,
            action,
            answer,
            firstAnswer: rec.attempts[0]?.text,
            counter: rec.counter,
            evidenceRequest: rec.evidenceRequest,
            grudges: campaign.grudges,
            memory: campaign.argumentMemory.slice(-4).map((m) => m.position),
          }),
        });
        if (res.ok) return (await res.json()) as Reply;
      } catch {
        // no network: she still answers, with the prepared argument and the structural evaluation
      }
      const e = evaluateLocally(answer, challenge, { revised: action === "verdict" });
      return { source: "local", thesis: extractThesis(answer), counter: counterFor(answer, challenge).counter, evidenceRequest: challenge.fallbackEvidence, scores: e.scores, notes: e.notes, emotion: "neutral", evasive: e.evasive };
    },
    [challenge, fetchImpl, campaign.grudges, campaign.argumentMemory],
  );

  if (!challenge || !record) {
    const complete = isCampaignComplete(campaign);
    return (
      <main className={styles.screen}>
        <div className={styles.portrait} aria-hidden="true"><InkPortrait emotion="remorse" speech={speech} live={live} act={act} tier={tier} /></div>
        <section className={styles.panel}>
          <p className={styles.her}>{complete ? closingLine(campaign.score) : "No queda ningún debate pendiente."}</p>
          {complete ? <article className={styles.letter}><h2>{FINAL_RECORD.code} · {FINAL_RECORD.title}</h2><p>{FINAL_RECORD.summary}</p></article> : null}
          <p className={styles.total}>{campaign.score}<small> de {campaign.maxScore}</small></p>
          <div className={styles.actions}><button type="button" className={styles.primary} onClick={onExit}>Volver al menú</button></div>
        </section>
      </main>
    );
  }

  const commit = (rec: ChallengeRecord) => onChange(saveChallenge(campaign, rec));
  const go = () => {
    speech.cancel();
    setVoicing("");
    commit(advance(record));
  };
  const send = async () => {
    const check = checkAnswer(text);
    if (!check.ok) {
      setMessage(check.reason);
      box.current?.focus();
      return;
    }
    mic.current?.stop();
    live.current?.close();
    setMessage(null);
    setThinking(true);
    speech.cancel();
    const second = stage === "second";
    const reply = await ask(second ? "verdict" : "counter", check.text, record);
    setLocal(reply.source === "local");
    if (!second) {
      const next = receiveCounter({ ...receiveAnswer(record, check.text, reply.scores), thesis: reply.thesis }, reply.counter ?? challenge.fallbackCounter, reply.evidenceRequest ?? challenge.fallbackEvidence);
      const ratio = weightedRatio(reply.scores);
      setMood(reply.evasive || ratio < 0.35 ? "angry" : reply.source === "model" ? reply.emotion : ratio > 0.7 ? "neutral" : campaign.grudges > 2 ? "angry" : "neutral");
      commit(next);
    } else {
      const done = issueVerdict(receiveSecond(record, check.text, reply.scores), reply.notes, campaign.grudges, reply.evasive);
      if (done) {
        setMood(done.verdict.emotion);
        onChange(finishChallenge(campaign, done.record, check.text, done.verdict.grudgeDelta));
      }
    }
    setText("");
    setThinking(false);
  };
  const dictate = () => {
    if (listening) {
      mic.current?.stop();
      return;
    }
    speech.cancel(); // she stops talking when you start
    setMessage(null);
    mic.current = startDictation({
      onText: (done, p) => {
        if (done) setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}${done.trim()}`.slice(0, MAX_ANSWER_CHARS));
        setPartial(p);
      },
      onEnd: (why) => {
        setListening(false);
        setPartial("");
        if (why) setMessage(why);
      },
    });
    setListening(Boolean(mic.current));
  };
  /** She answers out loud, on the spot; what the student says also becomes their written answer, which is what is evaluated. */
  const talk = () => {
    if (live.current && liveState !== "closed") {
      live.current.close();
      return;
    }
    audio.unlock();
    speech.cancel();
    setMessage(null);
    setLiveSays("");
    const session = new NemesisLive(audio.voiceOutput, {
      onState: setLiveState,
      onHeard: (heard, done) => {
        setPartial(done ? "" : heard);
        if (done && heard) setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}${heard}`.slice(0, MAX_ANSWER_CHARS));
      },
      onSaid: setLiveSays,
      onEnd: (reason) => {
        live.current = null;
        setPartial("");
        if (reason) setMessage(reason);
      },
    });
    live.current = session;
    setLiveState("connecting");
    void session.open(fetchImpl, { mode: "adversarial", emotion: mood, challengeId: challenge.id, stage, answers: [...record.attempts.map((a) => a.text), text].filter(Boolean), counter: record.counter, memory: campaign.argumentMemory.slice(-4).map((m) => m.position), board: [] });
  };
  const following = campaign.challengeOrder.find((c) => c !== id && !campaign.challenges[c]?.completedAt) ?? null;
  const step = CHALLENGE_STAGES.indexOf(stage) + 1;
  const number = campaign.challengeOrder.indexOf(challenge.id) + 1;
  const turn = isStudentTurn(stage);
  const visible = spokenByHer && voicing === lineKey ? shown : spoken.length;

  return (
    <main className={styles.screen} data-mood={mood}>
      <div className={styles.slash} aria-hidden="true" />
      <div className={styles.portrait} aria-hidden="true"><InkPortrait emotion={stage === "verdict" ? (record.verdict?.emotion ?? mood) : mood} speech={speech} live={live} act={act} tier={tier} /></div>

      <header className={styles.head}>
        <button type="button" className={styles.exit} onClick={onExit}>Salir al menú</button>
        {voicing && source !== "recorded" ? <span>{source === "browser" ? "Voz del navegador" : "Sin audio: solo texto"}</span> : null}
        <span>{saveText}</span>
        <span className={styles.score}>{campaign.score} / {campaign.maxScore}</span>
      </header>

      <section className={styles.panel} data-stage={stage}>
        <p className={styles.meta}>Debate {number} de {campaign.challengeOrder.length} · {AREA_LABEL[challenge.area]}{challenge.simulation ? " · Simulación" : ""}</p>
        <h1 className={styles.title}>{challenge.title}</h1>
        <div className={styles.rail} role="img" aria-label={`Paso ${step} de ${CHALLENGE_STAGES.length}: ${STAGE_LABEL[stage].toLowerCase()}`}>
          {CHALLENGE_STAGES.map((s, i) => <i key={s} data-on={i < step} data-now={i === step - 1} />)}
          <span>{STAGE_LABEL[stage].toLowerCase()}</span>
        </div>

        {turn ? (
          <>
            <p ref={heading} tabIndex={-1} className={styles.reminder}>{stage === "second" ? record.evidenceRequest : challenge.position}</p>
            {challenge.data ? <Figures data={challenge.data} /> : null}
            {liveState !== "closed" ? <p className={styles.live} role="status"><b>Gemini Live</b> {liveState === "connecting" ? "Conectando…" : liveSays || "Te escucha. Puedes interrumpirla cuando quieras."}</p> : null}
            <div className={styles.answer}>
              <label htmlFor="nemesis-answer">{stage === "second" ? "Tu segunda respuesta. Corrige, refuerza o cambia de argumento." : "Tu respuesta. Qué concluyes, por qué, y qué falla en lo que ella dijo."}</label>
              <textarea id="nemesis-answer" ref={box} value={text} maxLength={MAX_ANSWER_CHARS} disabled={thinking} onChange={(e) => { setText(e.target.value); setMessage(null); }} placeholder="Escribe aquí tu argumento" aria-describedby="nemesis-answer-help" />
              <p id="nemesis-answer-help" className={styles.help}><span>{partial || message || ""}</span><span>{text.length} / {MAX_ANSWER_CHARS}</span></p>
            </div>
            {challenge.facts.length ? (
              <details className={styles.facts}>
                <summary>Datos que puedes usar</summary>
                <ul>{challenge.facts.map((f) => <li key={f.claim}>{f.claim} <cite>{f.source}</cite></li>)}</ul>
              </details>
            ) : null}
            <div className={styles.actions}>
              <button type="button" className={styles.primary} onClick={() => void send()} disabled={thinking}>{thinking ? "Nemesis está pensando…" : "Responder"}</button>
              {canDictate ? <button type="button" className={styles.secondary} onClick={dictate} aria-pressed={listening} disabled={thinking}>{listening ? "Dejar de dictar" : "Responder hablando"}</button> : null}
              {canLive ? <button type="button" className={styles.secondary} onClick={talk} aria-pressed={liveState !== "closed"} disabled={thinking}>{liveState === "closed" ? "Discutir en voz alta (Gemini Live)" : "Terminar la conversación"}</button> : null}
            </div>
          </>
        ) : stage === "verdict" && record.verdict ? (
          <>
            <p ref={heading} tabIndex={-1} className={styles.her}>{spoken.slice(0, visible)}</p>
            <div className={styles.result}>
              <p className={styles.points}>{record.points}<small> de {record.maxPoints}</small></p>
              <dl className={styles.rubric}>
                {RUBRIC_KEYS.map((k) => (
                  <div key={k} data-mark={k === record.verdict?.strongest ? "best" : k === record.verdict?.weakest ? "worst" : undefined}>
                    <dt>{RUBRIC_LABEL[k]}</dt>
                    <dd style={{ ["--v" as string]: (record.verdict?.scores[k] ?? 0) / 5 }}>{(record.verdict?.scores[k] ?? 0).toFixed(1)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <p className={styles.why}>{record.verdict.summary}</p>
            {local ? <p className={styles.honest}>Esta evaluación la hizo el analizador local: revisa qué trampas señalaste y cómo encadenas las razones. No comprueba si cada dato es cierto y puede equivocarse. No puntúa de qué lado estás.</p> : null}
            <div className={styles.actions}>
              <button type="button" className={styles.primary} onClick={() => { speech.cancel(); setText(""); setMood(campaign.emotion); setId(following); }}>{following ? "Siguiente debate" : "Ver resultado final"}</button>
              <button type="button" className={styles.secondary} onClick={onExit}>Salir al menú</button>
            </div>
          </>
        ) : (
          <>
            <p ref={heading} tabIndex={-1} className={spokenByHer ? styles.her : styles.context} aria-live="polite">
              {stage === "counter" && record.thesis ? <span className={styles.thesis}>Entendí que defiendes esto: «{record.thesis}»</span> : null}
              {spokenByHer ? <>{spoken.slice(0, visible)}<span className={styles.unsaid}>{spoken.slice(visible)}</span></> : says}
            </p>
            {stage === "context" && challenge.data ? <Figures data={challenge.data} /> : null}
            {stage === "counter" && local ? <p className={styles.honest}>Contraargumento preparado para este debate.</p> : null}
            <div className={styles.actions}><button type="button" className={styles.primary} onClick={go}>{stage === "position" ? "Preparar mi respuesta" : stage === "evidence" ? "Responder otra vez" : "Continuar"}</button></div>
          </>
        )}
      </section>
    </main>
  );
}

function Figures({ data }: { data: NonNullable<Challenge["data"]> }) {
  return (
    <table className={styles.figures}>
      <caption>{data.caption}</caption>
      <thead><tr>{data.headers.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{data.rows.map(([name, ...cells]) => <tr key={name}><th scope="row">{name}</th>{cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}
