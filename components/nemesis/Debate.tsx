"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ensureChallengeRecord, finishChallenge, isCampaignComplete, saveChallenge } from "@/lib/nemesis/campaign";
import { debateScene } from "@/lib/nemesis/debate-board";
import { getChallenge } from "@/lib/nemesis/challenges";
import { MAX_ANSWER_CHARS, advance, checkAnswer, isStudentTurn, issueVerdict, receiveAnswer, receiveCounter, receiveSecond } from "@/lib/nemesis/debate";
import { dictationAvailable, startDictation } from "@/lib/nemesis/dictation";
import { counterFor, evaluateLocally, extractThesis, verdictLine, weightedRatio } from "@/lib/nemesis/evaluation";
import type { FetchLike } from "@/lib/nemesis/persistence";
import type { SpeechEngine } from "@/lib/nemesis/speech";
import { FINAL_RECORD, closingLine } from "@/lib/nemesis/story";
import { type CampaignState, type GestureId, type ChallengeRecord, type NemesisEmotion, type RubricKey, type RubricScores } from "@/lib/nemesis/types";
import type { TaskStage } from "./three/RoomStage";
import { useNarrow } from "./useNarrow";
import styles from "./Task.module.css";

type Reply = { source: "model" | "local"; thesis?: string; counter?: string; evidenceRequest?: string; line?: string; scores: RubricScores; notes: Partial<Record<RubricKey, string>>; emotion: NemesisEmotion; evasive: boolean };

export type DebateProps = {
  campaign: CampaignState;
  /** The room she is in: the debate happens on its board. */
  stage: TaskStage;
  speech: SpeechEngine;
  fetchImpl: FetchLike;
  onChange: (next: CampaignState) => void;
  onExit: () => void;
};

export default function Debate({ campaign, stage: room, speech, fetchImpl, onChange, onExit }: DebateProps) {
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
  const next = useRef<HTMLButtonElement>(null);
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
  const narrow = useNarrow();
  const spokenByHer = stage === "provocation" || stage === "counter" || stage === "evidence" || stage === "verdict";
  // what her body does at each moment of the debate
  const act: GestureId = stage === "provocation" ? "explain" : stage === "counter" ? "challenge" : stage === "evidence" ? "tilt" : stage === "answer" || stage === "second" ? "hands-behind" : stage === "verdict" ? (record?.verdict?.emotion === "angry" || record?.verdict?.emotion === "vengeance" ? "arms-crossed" : "relaxed") : "relaxed";
  const spoken = useMemo(() => {
    if (stage !== "verdict" || !record?.verdict) return says;
    return verdictLine(weightedRatio(record.verdict.scores), record.verdict.emotion, record.verdict.scores.thesis <= 1.5 && record.verdict.scores.criticalThinking <= 1.5);
  }, [stage, says, record]);

  const lineKey = `${id}:${stage}:${spoken}`;
  const drawn = useRef("");
  const said = useRef("");
  const number = challenge ? campaign.challengeOrder.indexOf(challenge.id) + 1 : 0;
  // the board shows the stage, she says it, and her body takes the pose of that moment
  const feeling = stage === "verdict" ? (record?.verdict?.emotion ?? mood) : mood;
  useEffect(() => {
    if (!challenge || !record || thinking) return;
    const fresh = said.current !== lineKey;
    if (fresh || drawn.current !== `${lineKey}${narrow}`) {
      drawn.current = `${lineKey}${narrow}`;
      room.show(debateScene(challenge, record, number, campaign.challengeOrder.length, narrow), { voice: fresh && spokenByHer && stage !== "verdict", seconds: 2.6, frame: narrow ? "half" : stage === "verdict" ? "board" : "both" });
    }
    if (!fresh) return;
    said.current = lineKey;
    room.cue({ emotion: feeling, gesture: act, look: stage === "context" ? "board" : "player", listening: isStudentTurn(stage) });
    if (spokenByHer && spoken) room.say(spoken, feeling);
    else room.hush();
  }, [challenge, record, thinking, lineKey, room, number, campaign.challengeOrder.length, spokenByHer, stage, feeling, act, spoken, narrow]);
  useEffect(() => () => {
    room.hush();
    mic.current?.stop();
  }, [room]);
  const finished = !challenge && isCampaignComplete(campaign);
  useEffect(() => {
    if (!finished) return;
    room.show({ id: "final", ops: [
      { t: "para", text: `${FINAL_RECORD.code}. ${FINAL_RECORD.title}`, x: 60, y: 40, w: narrow ? 700 : 1000, h: 44, at: 0, dur: 0.1, size: 32, weight: 600, color: "amber" },
      { t: "para", text: FINAL_RECORD.summary, x: 60, y: 110, w: narrow ? 700 : 1480, h: 400, at: 0.12, dur: 0.8, size: 38, color: "white" },
      { t: "label", text: `${campaign.score} de ${campaign.maxScore}`, x: narrow ? 760 : 1540, y: 590, at: 0.9, dur: 0.1, size: 40, anchor: "end", color: "amber" },
    ] }, { seconds: 9, ...(narrow ? { frame: "half" as const } : {}) });
    const t = window.setTimeout(() => {
      room.cue({ emotion: "remorse", gesture: "hand-on-chest", look: "player" });
      room.say(closingLine(campaign.score), "remorse");
    }, 900);
    return () => window.clearTimeout(t);
  }, [finished, campaign.score, campaign.maxScore, room, narrow]);
  useEffect(() => {
    if (stage === "provocation" || stage === "context") speech.prepare(challenge ? [challenge.provocation, challenge.fallbackEvidence] : []);
  }, [challenge, stage, speech]);
  useEffect(() => {
    (isStudentTurn(stage) ? box.current : next.current)?.focus({ preventScroll: true });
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

  if (!challenge || !record) return <section className={styles.dock}><div className={styles.actions}><button type="button" className={styles.primary} onClick={onExit}>Volver al menú</button></div></section>;

  const commit = (rec: ChallengeRecord) => onChange(saveChallenge(campaign, rec));
  const go = () => {
    room.hush();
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
    setMessage(null);
    setThinking(true);
    room.hush();
    room.cue({ gesture: "tilt", look: "player", listening: true });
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
    room.hush(); // she stops talking when you start
    room.cue({ listening: true, look: "player" });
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
  const following = campaign.challengeOrder.find((c) => c !== id && !campaign.challenges[c]?.completedAt) ?? null;
  const turn = isStudentTurn(stage);
  const status = thinking ? "Nemesis está pensando…" : partial || message || "";

  return (
    <section className={styles.dock} data-writing={turn} aria-label={`Debate: ${challenge.title}`}>
      <p className={styles.note} role="status">{status}</p>
      {stage === "verdict" && record.verdict ? <div className={styles.sheet}><p>{record.verdict.summary}</p></div> : null}
      {turn ? (
        <>
          {challenge.facts.length ? (
            <details className={styles.facts}>
              <summary>Datos que puedes usar</summary>
              <ul>{challenge.facts.map((f) => <li key={f.claim}>{f.claim} <cite>{f.source}</cite></li>)}</ul>
            </details>
          ) : null}
          <div className={styles.answer}>
            <label htmlFor="nemesis-answer">{stage === "second" ? "Tu segunda respuesta: corrige, refuerza o cambia de argumento" : "Tu respuesta: qué concluyes, por qué, y qué falla en lo que ella dijo"}</label>
            <textarea id="nemesis-answer" ref={box} value={text} maxLength={MAX_ANSWER_CHARS} disabled={thinking} onChange={(e) => { setText(e.target.value); setMessage(null); }} />
          </div>
        </>
      ) : null}
      <div className={styles.actions}>
        {turn ? (
          <>
            {canDictate ? <button type="button" className={styles.secondary} onClick={dictate} aria-pressed={listening} disabled={thinking}>{listening ? "Dejar de dictar" : "Responder hablando"}</button> : null}
            <button type="button" className={styles.primary} onClick={() => void send()} disabled={thinking}>Responder</button>
          </>
        ) : stage === "verdict" ? (
          <>
            {local ? <span className={styles.honest}>Evaluó el analizador local: mira qué trampas viste y cómo razonas. No comprueba si cada dato es cierto.</span> : null}
            <button type="button" className={styles.secondary} onClick={onExit}>Salir al menú</button>
            <button type="button" ref={next} className={styles.primary} onClick={() => { room.hush(); setText(""); setMood(campaign.emotion); setId(following); }}>{following ? "Siguiente debate" : "Ver el final"}</button>
          </>
        ) : (
          <>
            {stage === "counter" && local ? <span className={styles.honest}>Contraargumento preparado para este debate</span> : null}
            <button type="button" ref={next} className={styles.primary} onClick={go}>{stage === "position" ? "Preparar mi respuesta" : stage === "evidence" ? "Responder otra vez" : "Continuar"}</button>
          </>
        )}
      </div>
    </section>
  );
}
