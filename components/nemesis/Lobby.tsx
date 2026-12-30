"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { areaProgress, describeProgress, isCampaignComplete, lockedRecordCount, unlockedRecords } from "@/lib/nemesis/campaign";
import type { SaveStatus } from "@/lib/nemesis/persistence";
import type { QualityTier } from "@/lib/nemesis/quality";
import type { CampaignState, NemesisEmotion } from "@/lib/nemesis/types";
import type { NemesisAudio } from "@/lib/nemesis/audio";
import { PAPERS } from "@/lib/nemesis/archive";
import { CASE_AREA_LABEL } from "@/lib/nemesis/cases";
import { Wordmark } from "./Wordmark";
import styles from "./Lobby.module.css";

const LobbyStage = dynamic(() => import("./three/LobbyStage"), { ssr: false });

type View = "menu" | "confirm" | "archive";
type Item = { id: string; label: string; note: string; disabled?: boolean; run: () => void; mood?: NemesisEmotion };

const SAVE_TEXT: Record<SaveStatus, string> = {
  idle: "Sin datos guardados",
  saving: "Guardando…",
  saved: "Guardado en tu cuenta",
  "local-only": "Guardado en este dispositivo",
  offline: "Sin conexión · guardado en este dispositivo",
  error: "No se pudo guardar en este dispositivo",
};

const MOOD: Record<NemesisEmotion, string> = { neutral: "Estable", angry: "Alterada", sad: "Baja energía", remorse: "Retraída", vengeance: "Hostil" };

export type LobbyProps = {
  campaign: CampaignState | null;
  loading: boolean;
  saveStatus: SaveStatus;
  tier: QualityTier;
  /** The console of the room opens the lobby straight on the records. */
  openArchive?: boolean;
  audio: NemesisAudio | null;
  onContinue: () => void;
  onNew: () => void;
  onExit: () => void;
};

export default function Lobby({ campaign, loading, saveStatus, tier, openArchive = false, audio, onContinue, onNew, onExit }: LobbyProps) {
  const [view, setView] = useState<View>(openArchive ? "archive" : "menu");
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [record, setRecord] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const reduced = useMemo(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);

  const progress = describeProgress(campaign);
  const records = campaign ? unlockedRecords(campaign) : [];
  const open = records[record];
  const papers = open && open.code !== "REG-500" ? PAPERS[open.chapterId] : [];
  const locked = lockedRecordCount(campaign ?? { chaptersDone: [] });
  const areas = campaign ? areaProgress(campaign).filter((a) => a.done) : [];
  const complete = campaign ? isCampaignComplete(campaign) : false;

  const leave = useCallback(
    (then: () => void) => {
      audio?.confirm();
      setLeaving(true);
      window.setTimeout(then, reduced ? 0 : 720);
    },
    [audio, reduced],
  );

  const items: Item[] = useMemo(() => {
    if (view === "confirm")
      return [
        { id: "keep", label: "Conservar mi campaña", note: "Vuelves al menú. No cambia nada.", run: () => { setView("menu"); setIndex(0); }, mood: "neutral" },
        { id: "wipe", label: "Borrar y empezar de cero", note: "Se elimina tu progreso anterior. No se puede deshacer.", run: () => leave(onNew), mood: "vengeance" },
      ];
    const base: Item[] = [];
    if (campaign) base.push({ id: "continue", label: complete ? "Volver a la sala" : "Continuar campaña", note: `${progress.label} · ${progress.detail}`, run: () => leave(onContinue), mood: campaign.emotion });
    base.push({
      id: "new",
      label: "Nueva campaña",
      note: campaign ? "Reemplaza tu campaña actual. Te pediré confirmación." : "Diez capítulos, diez casos y diez debates. Empieza en la sala.",
      disabled: loading,
      run: () => {
        if (campaign) {
          setView("confirm");
          setIndex(0);
        } else leave(onNew);
      },
      mood: campaign ? "angry" : "neutral",
    });
    base.push({ id: "archive", label: "Archivos", note: records.length ? `${records.length} de ${records.length + locked} registros recuperados` : "Se desbloquean al escuchar cada capítulo", run: () => { setView("archive"); setRecord(0); }, mood: "remorse" });
    base.push({ id: "exit", label: "Regresar a PeakScore", note: "Tu progreso queda guardado.", run: () => leave(onExit), mood: "sad" });
    return base;
  }, [view, campaign, complete, progress.label, progress.detail, loading, records.length, locked, leave, onContinue, onNew, onExit]);

  // She reacts to what you are about to do: that is where her mood in the lobby comes from.
  const base: NemesisEmotion = campaign?.emotion ?? "neutral";
  const [mood, setMood] = useState<NemesisEmotion | null>(null);
  useEffect(() => {
    if (!mood) return;
    const t = window.setTimeout(() => setMood(null), 5200);
    return () => window.clearTimeout(t);
  }, [mood, index, view]);
  const emotion = view === "confirm" ? (mood ?? "angry") : (mood ?? base);

  const pick = useCallback(
    (i: number, sound = true) => {
      setIndex((prev) => {
        if (prev !== i && sound) audio?.tick();
        return i;
      });
      setMood(items[i]?.mood ?? null);
    },
    [items, audio],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (leaving) return;
      if (e.key === "Escape" && view !== "menu") {
        setView("menu");
        setIndex(0);
        return;
      }
      if (view === "archive") {
        if (e.key === "ArrowDown") setRecord((r) => Math.min(records.length - 1, r + 1));
        if (e.key === "ArrowUp") setRecord((r) => Math.max(0, r - 1));
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const next = (index + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
        pick(next);
        list.current?.querySelectorAll("button")[next]?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, index, view, leaving, pick, records.length]);

  const onReady = useCallback(() => setReady(true), []);
  const onFail = useCallback(() => setFailed(true), []);
  const current = items[Math.min(index, items.length - 1)];

  return (
    <main className={styles.screen} data-ready={ready || failed} data-leaving={leaving} data-hot={emotion === "angry" || emotion === "vengeance"}>
      <div className={styles.stage} aria-hidden="true">
        <LobbyStage emotion={emotion} tier={tier} onReady={onReady} onFail={onFail} still={reduced} />
      </div>
      <div className={styles.shade} aria-hidden="true" />

      <section className={styles.panel} data-view={view}>
        <h1 className={styles.title}>
          <Wordmark className={styles.wordmark} accentClass={styles.blade} />
        </h1>

        {view !== "archive" ? (
          <>
            {view === "confirm" ? <p className={styles.question}>¿Vas a borrarme otra vez?</p> : null}
            <nav className={styles.menu} aria-label={view === "confirm" ? "Confirmar nueva campaña" : "Menú de Nemesis"} ref={list} key={view}>
              {items.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.option}
                  data-active={i === index}
                  data-danger={item.id === "wipe"}
                  disabled={item.disabled}
                  aria-describedby="nemesis-note"
                  onPointerEnter={(e) => e.pointerType === "mouse" && pick(i)}
                  onFocus={() => pick(i, false)}
                  onClick={() => { audio?.unlock(); audio?.confirm(); item.run(); }}
                  autoFocus={i === 0 && view === "confirm"}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <p id="nemesis-note" className={styles.note} aria-live="polite">{loading ? "Buscando tu campaña…" : current?.note}</p>
          </>
        ) : (
          <div className={styles.archive}>
            <div className={styles.archiveHead}>
              <button type="button" className={styles.back} onClick={() => setView("menu")}>Volver</button>
              <span>{records.length} de {records.length + locked} registros</span>
            </div>
            {areas.length ? (
              <details className={styles.areas}>
                <summary>Cómo vas en las pruebas de Saber 11</summary>
                <ul>
                  {areas.map((a) => (
                    <li key={a.area}>
                      <b>{CASE_AREA_LABEL[a.area]}: {a.mean} de 100</b> en {a.done === 1 ? "un caso" : `${a.done} casos`}.{a.hard.length ? ` Te faltó ver: ${a.hard.join("; ").toLowerCase()}.` : ""}
                    </li>
                  ))}
                </ul>
                <p>Orienta lo que conviene practicar. No predice tu puntaje del examen.</p>
              </details>
            ) : null}
            {records.length === 0 ? (
              <p className={styles.empty}>Todavía no has recuperado ningún registro. Cada capítulo que escuches en la sala abre uno.</p>
            ) : (
              <div className={styles.archiveBody}>
                <ul className={styles.records}>
                  {records.map((r, i) => (
                    <li key={r.code}>
                      <button type="button" data-active={i === record} onClick={() => { audio?.tick(); setRecord(i); }}>
                        <b>{r.code}</b>
                        {r.title}
                      </button>
                    </li>
                  ))}
                  {locked > 0 ? <li className={styles.lockedRow}>{locked} {locked === 1 ? "registro bloqueado" : "registros bloqueados"}</li> : null}
                </ul>
                <article className={styles.recordText}>
                  <h2>{records[record]?.title}</h2>
                  <p>{records[record]?.summary}</p>
                  {papers.map((p) => (
                    <section key={p.date + p.from} className={styles.paper}>
                      <h3>{p.kind}<span>{p.date}</span></h3>
                      <p className={styles.from}>{p.from}</p>
                      <p className={styles.body}>{p.body}</p>
                    </section>
                  ))}
                </article>
              </div>
            )}
          </div>
        )}
      </section>

      {view === "menu" && campaign ? (
        <dl className={styles.status} aria-label="Estado de la campaña">
          {([
            ["Historia", campaign.chaptersDone.length, 10],
            ["Casos", Object.values(campaign.cases ?? {}).filter((c) => c.completedAt).length, campaign.casePlan?.length ?? 10],
            ["Debates", Object.values(campaign.challenges).filter((c) => c.completedAt).length, campaign.challengeOrder.length],
            ["Puntos", campaign.score, campaign.maxScore],
          ] as const).map(([name, value, of]) => (
            <div key={name} style={{ ["--v" as string]: of ? value / of : 0 }}>
              <dt>{name}</dt>
              <dd>{value}<small>/{of}</small></dd>
            </div>
          ))}
          <div data-plain="true"><dt>Estado de N-07</dt><dd>{MOOD[emotion]}</dd></div>
        </dl>
      ) : null}

      <footer className={styles.footer}>
        <span>{campaign ? SAVE_TEXT[saveStatus] : "Ficción interactiva"}</span>
        {campaign && campaign.score > 0 ? <span>{campaign.score} / {campaign.maxScore}</span> : null}
        {failed ? <span role="alert">No se pudo cargar el modelo 3D. El menú sigue funcionando.</span> : null}
      </footer>
      <div className={styles.curtain} aria-hidden="true" />
    </main>
  );
}
