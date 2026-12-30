"use client";

/**
 * A case, face to face. The board carries the evidence, the question and the
 * options; this panel is only the hand of the student: go on, write, dictate.
 * The options can also be chosen with A, B, C, D, or read here on a tall screen.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { caseRecord, saveCase } from "@/lib/nemesis/campaign";
import { caseLine } from "@/lib/nemesis/case-lines";
import { OPTION_REGIONS, caseScene, type CaseView } from "@/lib/nemesis/case-board";
import { evaluateCase, type CaseScores } from "@/lib/nemesis/case-evaluation";
import { caseAsChallenge, getCase, type CaseFile, type Evidence } from "@/lib/nemesis/cases";
import { MAX_ANSWER_CHARS, checkAnswer } from "@/lib/nemesis/debate";
import { dictationAvailable, startDictation } from "@/lib/nemesis/dictation";
import { counterFor, extractThesis } from "@/lib/nemesis/evaluation";
import type { FetchLike } from "@/lib/nemesis/persistence";
import type { BoardHint } from "@/lib/nemesis/prompts";
import type { CampaignState, CaseRecord, CaseStage, NemesisEmotion } from "@/lib/nemesis/types";
import type { TaskStage } from "./three/RoomStage";
import { useNarrow } from "./useNarrow";
import styles from "./Task.module.css";

const VIEW: Record<CaseStage, CaseView> = { accusation: "accusation", evidence: "evidence", question: "question", defence: "defence", counter: "defence", deepen: "deepen", question2: "question2", resolution: "resolution" };
const pictures = (list: Evidence[]) => list.flatMap((e) => (e.k === "photo" ? [e.src] : e.k === "web" ? e.nodes.flatMap((n) => (n.src ? [n.src] : [])) : []));

export type CasePanelProps = {
  caseId: string;
  campaign: CampaignState;
  stage: TaskStage;
  paused: boolean;
  fetchImpl: FetchLike;
  change: (f: (c: CampaignState) => CampaignState) => void;
  onDone: () => void;
};

export default function CasePanel(props: CasePanelProps) {
  const file = getCase(props.caseId);
  const { onDone } = props;
  useEffect(() => {
    if (!file) onDone();
  }, [file, onDone]);
  return file ? <Panel {...props} file={file} /> : null;
}

function Panel({ file, campaign, stage, paused, fetchImpl, change, onDone }: CasePanelProps & { file: CaseFile }) {
  const saved = caseRecord(campaign, file.id);
  const [record, setRecord] = useState<CaseRecord>(saved);
  const [text, setText] = useState(saved.defence ?? "");
  const [partial, setPartial] = useState("");
  const [note, setNote] = useState<string | null>(null);
  /** Looking at the evidence again without leaving the question. */
  const [peek, setPeek] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [hint, setHint] = useState<BoardHint | null>(null);
  const [source, setSource] = useState<"model" | "local">("local");
  const mic = useRef<{ stop: () => void } | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const canDictate = useMemo(() => dictationAvailable(), []);
  const at = record.stage;
  const second = at === "question2";
  const narrow = useNarrow();
  const q = second ? file.deepen.question : file.question;
  const picks = record.picks[second ? 1 : 0];
  const solved = picks.includes(q.correct) || picks.length >= 2;
  const asking = at === "question" || second;
  const en = file.lang === "en";

  const save = useCallback(
    (r: CaseRecord) => {
      setRecord(r);
      change((c) => saveCase(c, r));
    },
    [change],
  );

  const pick = useCallback(
    (i: number) => {
      if (!asking || peek || solved || picks.includes(i) || paused) return;
      const after = [...picks, i];
      const all: CaseRecord["picks"] = second ? [record.picks[0], after] : [after, record.picks[1]];
      stage.mark(OPTION_REGIONS[i].id);
      const ok = i === q.correct;
      const line = caseLine(file, ok ? "right" : "wrong", after.length + (second ? 2 : 0));
      setNote(ok ? null : q.wrong[i]);
      stage.cue({ emotion: line.emotion, look: "player", gesture: ok ? "tilt" : "challenge", listening: false });
      stage.say(line.text, line.emotion);
      save({ ...record, picks: all });
    },
    [asking, peek, solved, picks, paused, second, record, stage, q, file, save],
  );
  const pickRef = useRef(pick);
  useEffect(() => {
    pickRef.current = pick;
  }, [pick]);

  // every stage puts its scene on the glass, her body in place, and says what it has to say
  const tried = asking ? picks.filter((i) => i !== q.correct).join() : "";
  const counter = record.counter;
  const thesis = record.thesis;
  const { scores, points } = record;
  const answers = record.picks;
  useEffect(() => {
    let alive = true;
    const last = (list: number[]) => (list.length ? list[list.length - 1] : null);
    const scene = caseScene(file, peek ? (second ? "deepen" : "evidence") : VIEW[at], { tried: tried ? tried.split(",").map(Number) : [], thesis: at === "counter" ? thesis : undefined, counter: at === "counter" ? counter : undefined, scores: scores as CaseScores | undefined, points, answers: [last(answers[0]), last(answers[1])] }, narrow);
    const put = (o?: Parameters<TaskStage["show"]>[1]) => alive && stage.show(scene, narrow && at !== "accusation" ? { ...o, frame: "half" } : o);
    const speak = (line: string, emotion: NemesisEmotion, c: Parameters<TaskStage["cue"]>[0]) => {
      if (!alive) return;
      stage.cue({ emotion, listening: false, ...c });
      stage.say(line, emotion);
    };
    const run = async () => {
      const ready = await stage.load(pictures(at === "deepen" || second ? file.deepen.evidence : file.evidence));
      if (!alive) return;
      if (!ready && (at === "accusation" || at === "deepen")) {
        const sorry = caseLine(file, "missing", 0);
        setNote("Una imagen no se pudo cargar. Los datos siguen completos.");
        put();
        return speak(sorry.text, sorry.emotion, { gesture: "relaxed", look: "player" });
      }
      switch (at) {
        case "accusation":
          put({ voice: true });
          return speak(file.accusation, "angry", { gesture: "point-board", look: "board" });
        case "evidence":
          stage.hush();
          stage.cue({ emotion: "neutral", gesture: "point-board", look: "board", listening: false });
          return put({ seconds: 3.2 });
        case "question":
        case "question2":
          if (peek) {
            stage.cue({ gesture: "point-board", look: "board", listening: false });
            return put({ seconds: 0.8 });
          }
          put({ seconds: tried ? 0.4 : 2.4, frame: "board" });
          stage.cue({ gesture: "hands-behind", look: "player", listening: !tried });
          if (!narrow) stage.regions(OPTION_REGIONS, (id) => pickRef.current("ABCD".indexOf(id)));
          return;
        case "defence":
          put({ voice: true });
          return speak(file.ask, "neutral", { gesture: "explain", look: "player" });
        case "counter":
          put({ voice: true });
          return speak(counter ?? file.hardest, "neutral", { gesture: "challenge", look: "player" });
        case "deepen":
          put({ seconds: 3 });
          return speak(file.deepen.line, "neutral", { gesture: "point-board", look: "board" });
        case "resolution": {
          put({ seconds: 3.4, frame: "board" });
          const end = caseLine(file, (points ?? 0) >= 75 ? "strong" : (points ?? 0) >= 45 ? "fair" : "weak", 0);
          return speak(end.text, end.emotion, { gesture: (points ?? 0) >= 75 ? "hand-on-chest" : "arms-crossed", look: "player" });
        }
      }
    };
    void run();
    const t = window.setTimeout(() => (at === "defence" ? box.current : next.current)?.focus({ preventScroll: true }), 400);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [file, stage, at, second, tried, counter, thesis, scores, points, answers, narrow, peek]);

  // the model may point at the evidence while it objects; the action is checked before it is drawn
  useEffect(() => {
    if (!hint || at !== "counter" || narrow) return; // half a wall does not show the evidence next to the objection
    const main = file.evidence.find((e) => e.k !== "photo");
    const count = main?.k === "table" ? main.rows.length : main?.k === "chart" ? main.values.length : 0;
    const t = window.setTimeout(() => {
      stage.conductor.adopt("evidencia", { x: 36, y: 66, w: 780, h: main?.k === "table" ? Math.min(530, 62 + (count + 1) * 84) : 530 }, main?.k === "chart" ? "show_chart" : "show_table", count);
      void stage.conductor.run(hint.type, hint.params);
    }, 900);
    return () => window.clearTimeout(t);
  }, [hint, at, file, stage, narrow]);

  useEffect(() => () => {
    mic.current?.stop();
    stage.hush();
  }, [stage]);

  useEffect(() => {
    if (!asking) return;
    const key = (e: KeyboardEvent) => {
      const i = ["KeyA", "KeyB", "KeyC", "KeyD"].indexOf(e.code);
      if (i >= 0 && !e.repeat && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        e.stopImmediatePropagation(); // here A and D are answers, not steps
        pickRef.current(i);
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [asking]);

  const go = (to: CaseStage) => {
    setNote(null);
    setPeek(false);
    save({ ...record, stage: to });
  };
  const send = async () => {
    const check = checkAnswer(text);
    if (!check.ok) {
      setNote(check.reason);
      box.current?.focus();
      return;
    }
    mic.current?.stop();
    setNote(null);
    setThinking(true);
    stage.hush();
    stage.cue({ gesture: "tilt", look: "player", listening: true });
    const challenge = caseAsChallenge(file);
    let reply: { counter?: string; board?: BoardHint[]; source?: string } = {};
    try {
      const res = await fetchImpl("/api/nemesis/debate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ challengeId: file.id, action: "counter", answer: check.text, grudges: campaign.grudges, memory: campaign.argumentMemory.slice(-4).map((m) => m.position) }) });
      if (res.ok) reply = (await res.json()) as typeof reply;
    } catch {
      // no network: she objects with what was prepared for this case
    }
    setSource(reply.source === "model" ? "model" : "local");
    setHint(reply.board?.[0] ?? null);
    setThinking(false);
    save({ ...record, stage: "counter", defence: check.text, thesis: extractThesis(check.text), counter: reply.counter ?? counterFor(check.text, challenge).counter });
  };
  const finish = () => {
    const r = evaluateCase(file, record.picks, record.defence ?? "");
    setNote(null);
    setPeek(false);
    save({ ...record, stage: "resolution", scores: r.scores, points: r.points, missed: r.missed });
  };
  const close = () => {
    stage.hush();
    change((c) => saveCase(c, { ...record, completedAt: Date.now() }));
    onDone();
  };
  const dictate = () => {
    if (listening) return mic.current?.stop();
    stage.hush();
    stage.cue({ listening: true, look: "player", gesture: "relaxed" });
    setNote(null);
    mic.current = startDictation({
      onText: (done, p) => {
        if (done) setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}${done.trim()}`.slice(0, MAX_ANSWER_CHARS));
        setPartial(p);
      },
      onEnd: (why) => {
        setListening(false);
        setPartial("");
        stage.cue({ listening: false });
        if (why) setNote(why);
      },
    });
    setListening(Boolean(mic.current));
  };

  const button = (label: string, onClick: () => void) => <button ref={next} type="button" className={styles.primary} onClick={onClick}>{label}</button>;
  return (
    <section className={styles.dock} data-stage={at} data-writing={at === "defence"} aria-label={`Caso: ${file.title}`}>
      <p className={styles.note} role="status">{thinking ? "Nemesis está leyendo tu respuesta…" : note ?? (asking && solved && !picks.includes(q.correct) ? `${en ? "The answer is" : "La respuesta es"} ${"ABCD"[q.correct]}. ${q.why}` : asking && !solved && !peek ? <span className={styles.wideOnly}>Toca una opción en la pizarra, o pulsa A, B, C o D</span> : "")}</p>
      {asking ? (
        <div className={styles.sheet}>
          <p>{q.prompt}</p>
          <ol>
            {q.options.map((o, i) => (
              <li key={o}>
                <button type="button" disabled={solved || picks.includes(i)} data-right={solved && i === q.correct} data-wrong={picks.includes(i) && i !== q.correct} onClick={() => pick(i)}><b>{"ABCD"[i]}</b>{o}</button>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      {at === "resolution" ? (
        <div className={styles.sheet}>
          {[file.question, file.deepen.question].map((x) => <p key={x.prompt}><b>{"ABCD"[x.correct]}. {x.options[x.correct]}</b> {x.why}</p>)}
        </div>
      ) : null}
      {at === "defence" ? (
        <div className={styles.answer}>
          <label htmlFor="case-answer">{en ? "Your defence, in English or Spanish" : "Tu defensa: qué sostienes y por qué"}</label>
          <textarea id="case-answer" ref={box} value={text} maxLength={MAX_ANSWER_CHARS} disabled={thinking} onChange={(e) => { setText(e.target.value); setNote(null); }} />
          {partial ? <p className={styles.partial}>{partial}</p> : null}
        </div>
      ) : null}
      <div className={styles.actions}>
        {at === "accusation" ? button("Ver la evidencia", () => go("evidence")) : null}
        {at === "evidence" ? button("Ver la pregunta", () => go("question")) : null}
        {asking && !narrow ? <button type="button" className={styles.secondary} onClick={() => { stage.hush(); setPeek(!peek); }}>{peek ? "Volver a la pregunta" : "Ver la evidencia"}</button> : null}
        {at === "question" ? (solved ? button("Defender mi respuesta", () => go("defence")) : null) : null}
        {at === "defence" ? (
          <>
            {canDictate ? <button type="button" className={styles.secondary} aria-pressed={listening} disabled={thinking} onClick={dictate}>{listening ? "Dejar de dictar" : "Responder hablando"}</button> : null}
            <button type="button" className={styles.primary} disabled={thinking} onClick={() => void send()}>Responder</button>
          </>
        ) : null}
        {at === "counter" ? (
          <>
            {source === "local" ? <span className={styles.honest}>Objeción preparada para este caso</span> : null}
            {button("Seguir", () => go("deepen"))}
          </>
        ) : null}
        {at === "deepen" ? button("Ver la segunda pregunta", () => go("question2")) : null}
        {second ? (solved ? button("Ver el resultado", finish) : null) : null}
        {at === "resolution" ? button("Continuar la historia", close) : null}
      </div>
    </section>
  );
}
