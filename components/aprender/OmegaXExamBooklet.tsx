/**
 * A Saber 11 practice booklet, open on a desk, built with real browser text.
 *
 * It is a document of several pages, not one enlarged question: interior
 * pages with their folio, question number, context, optional stimulus table,
 * stem and options A–D, and — as the LAST page — the answer sheet, with one
 * row per question number and its A–D bubbles. Pages are shown as open
 * spreads (left and right page, central fold, the edges of the sheets still
 * to come or already turned), in printed order. The text is exactly the one
 * the class prepared (validated in omegax-stream-protocol); nothing here is
 * drawn by an image model, and it is always labelled as practice material.
 */

"use client";

import type { OmegaXAction, OmegaXBookletPage } from "@/lib/ai/omegax-stream-protocol";

type BookletAction = Extract<OmegaXAction, { a: "booklet" }>;

const LETTERS = ["A", "B", "C", "D"];

function QuestionPage({ page, session, pointed }: { page: Extract<OmegaXBookletPage, { kind: "question" }>; session: string; pointed: boolean }) {
  return (
    <section className={"omx-booklet-page" + (pointed ? " is-pointed" : "")} data-omx-part={"p" + page.folio} aria-label={"Página " + page.folio + ", pregunta " + page.number}>
      <header className="omx-booklet-head">
        <span className="omx-booklet-session">{session}</span>
        <span className="omx-booklet-folio">{page.folio}</span>
      </header>
      {page.context ? (
        <>
          <p className="omx-booklet-instruction">RESPONDA LA PREGUNTA {page.number} DE ACUERDO CON LA SIGUIENTE INFORMACIÓN</p>
          <p className="omx-booklet-context">{page.context}</p>
        </>
      ) : null}
      {page.stimulus ? (
        <table className="omx-booklet-stimulus">
          {page.stimulus.title ? <caption>{page.stimulus.title}</caption> : null}
          <thead><tr>{page.stimulus.headers.map((header, index) => <th key={index} scope="col">{header}</th>)}</tr></thead>
          <tbody>{page.stimulus.rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody>
        </table>
      ) : null}
      <p className="omx-booklet-number">{page.number}.</p>
      <p className="omx-booklet-stem">{page.stem}</p>
      <ol className="omx-booklet-options">
        {page.options.map((option, index) => (
          <li key={index} className={page.marked === index ? "is-marked" : undefined}>
            <span className="omx-booklet-bubble" aria-hidden="true">{LETTERS[index] ?? ""}</span>
            <span className="omx-booklet-option">{option}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SheetPage({ page, session, pointed, last }: { page: Extract<OmegaXBookletPage, { kind: "sheet" }>; session: string; pointed: boolean; last: boolean }) {
  return (
    <section className={"omx-booklet-page is-sheet" + (pointed ? " is-pointed" : "")} data-omx-part={"p" + page.folio} aria-label={"Página " + page.folio + ": hoja de respuestas"}>
      <header className="omx-booklet-head">
        <span className="omx-booklet-session">{session}</span>
        <span className="omx-booklet-folio">{page.folio}</span>
      </header>
      <p className="omx-booklet-sheet-title">Hoja de respuestas</p>
      <p className="omx-booklet-sheet-note">Rellene completamente el óvalo de la opción elegida.</p>
      <ul className="omx-booklet-sheet-rows">
        {page.rows.map((row) => (
          <li key={row}>
            <span className="omx-booklet-sheet-row">{row}</span>
            {LETTERS.map((letter, index) => (
              <span key={letter} className={"omx-booklet-sheet-bubble" + (page.marked[row] === index ? " is-filled" : "")} aria-label={page.marked[row] === index ? "Pregunta " + row + ": marcada " + letter : undefined}>{letter}</span>
            ))}
          </li>
        ))}
      </ul>
      {last ? <p className="omx-booklet-last">Última página</p> : null}
    </section>
  );
}

export default function OmegaXExamBooklet({ booklet, pointed }: { booklet: BookletAction; pointed?: string }) {
  const pages = booklet.pages;
  const spreads: Array<[OmegaXBookletPage, OmegaXBookletPage | null]> = [];
  for (let index = 0; index < pages.length; index += 2) spreads.push([pages[index], pages[index + 1] ?? null]);
  const lastFolio = pages[pages.length - 1]?.folio;
  const render = (page: OmegaXBookletPage) => page.kind === "question"
    ? <QuestionPage key={page.folio} page={page} session={booklet.session} pointed={pointed === "p" + page.folio} />
    : <SheetPage key={page.folio} page={page} session={booklet.session} pointed={pointed === "p" + page.folio} last={page.folio === lastFolio} />;
  return (
    <figure className="omx-booklet" aria-label={"Cuadernillo de práctica de " + pages.length + " páginas"}>
      <div className="omx-booklet-desk" aria-hidden="true" />
      <p className="omx-booklet-mock">Material de práctica · no es un cuadernillo oficial</p>
      {spreads.map(([left, right], index) => {
        // Sheets already turned on the left, sheets still to come on the right.
        const before = Math.min(4, index * 2);
        const after = Math.min(4, pages.length - (index * 2 + 2));
        return (
          <div key={index} className="omx-booklet-spread" style={{ ["--edges-left" as string]: before, ["--edges-right" as string]: Math.max(0, after) }}>
            <div className="omx-booklet-edges is-left" aria-hidden="true">{Array.from({ length: before }, (_, edge) => <span key={edge} />)}</div>
            <div className="omx-booklet-leaf is-left">{render(left)}</div>
            <div className="omx-booklet-spine" aria-hidden="true" />
            <div className="omx-booklet-leaf is-right">{right ? render(right) : <section className="omx-booklet-page is-cover" aria-label="Contraportada" />}</div>
            <div className="omx-booklet-edges is-right" aria-hidden="true">{Array.from({ length: Math.max(0, after) }, (_, edge) => <span key={edge} />)}</div>
          </div>
        );
      })}
      <svg className="omx-booklet-pencil" viewBox="0 0 120 16" aria-hidden="true">
        <path d="M14 8 L104 3.5 L104 12.5 Z" fill="#e8b63f" stroke="#b98f22" strokeWidth=".8" />
        <path d="M104 3.5 L116 6.5 L116 9.5 L104 12.5 Z" fill="#f2ded0" stroke="#b98f22" strokeWidth=".8" />
        <path d="M14 8 L4 7.2 L4 8.8 Z" fill="#3f3b36" />
      </svg>
    </figure>
  );
}
