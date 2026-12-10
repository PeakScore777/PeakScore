/**
 * A Saber 11 booklet open on a desk, built with real browser text.
 *
 * A booklet is printed material: its value is in reading the context, the
 * stem and the four options. Asking the image model for it produced warped
 * letters, and asking the sketch engine for it produced an ellipse, a
 * rectangle and four dots. So it is a component: two pages with margins and
 * page numbers, the exact text the class prepared, A–D bubbles, an optional
 * answer sheet and a pencil. Always labelled as a teaching mock-up, never as
 * an official ICFES page.
 */

"use client";

import type { OmegaXAction } from "@/lib/ai/omegax-stream-protocol";

type BookletAction = Extract<OmegaXAction, { a: "booklet" }>;

const LETTERS = ["A", "B", "C", "D"];

export default function OmegaXExamBooklet({ booklet }: { booklet: BookletAction }) {
  const leftPage = booklet.number * 2;
  return (
    <figure className="omx-booklet" aria-label={"Cuadernillo de simulacro, pregunta " + booklet.number}>
      <div className="omx-booklet-desk" aria-hidden="true" />
      <div className="omx-booklet-pages">
        <div className="omx-booklet-page is-left">
          <header className="omx-booklet-head">
            <span className="omx-booklet-session">{booklet.session}</span>
            <span className="omx-booklet-folio">{leftPage}</span>
          </header>
          {booklet.context ? (
            <>
              <p className="omx-booklet-instruction">RESPONDA LAS PREGUNTAS SEGÚN LA SIGUIENTE INFORMACIÓN</p>
              <p className="omx-booklet-context">{booklet.context}</p>
            </>
          ) : (
            <p className="omx-booklet-instruction">RESPONDA SELECCIONANDO UNA ÚNICA OPCIÓN</p>
          )}
          <p className="omx-booklet-mock">Material de práctica</p>
        </div>
        <div className="omx-booklet-spine" aria-hidden="true" />
        <div className="omx-booklet-page is-right">
          <header className="omx-booklet-head">
            <span className="omx-booklet-session">Cuadernillo de preguntas</span>
            <span className="omx-booklet-folio">{leftPage + 1}</span>
          </header>
          <p className="omx-booklet-number">{booklet.number}.</p>
          <p className="omx-booklet-stem">{booklet.stem}</p>
          <ol className="omx-booklet-options">
            {booklet.options.map((option, index) => (
              <li key={index} className={booklet.marked === index ? "is-marked" : undefined}>
                <span className="omx-booklet-bubble" aria-hidden="true">{LETTERS[index] ?? ""}</span>
                <span className="omx-booklet-option">{option}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      {booklet.answerSheet ? (
        <div className="omx-booklet-sheet">
          <p className="omx-booklet-sheet-title">Hoja de respuestas</p>
          <ul>
            {[booklet.number - 1, booklet.number, booklet.number + 1].filter((row) => row >= 1).map((row) => (
              <li key={row}>
                <span className="omx-booklet-sheet-row">{row}</span>
                {LETTERS.map((letter, index) => (
                  <span key={letter} className={"omx-booklet-sheet-bubble" + (row === booklet.number && booklet.marked === index ? " is-filled" : "")} aria-hidden="true">{letter}</span>
                ))}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <svg className="omx-booklet-pencil" viewBox="0 0 120 16" aria-hidden="true">
        <path d="M14 8 L104 3.5 L104 12.5 Z" fill="#e8b63f" stroke="#b98f22" strokeWidth=".8" />
        <path d="M104 3.5 L116 6.5 L116 9.5 L104 12.5 Z" fill="#f2ded0" stroke="#b98f22" strokeWidth=".8" />
        <path d="M14 8 L4 7.2 L4 8.8 Z" fill="#3f3b36" />
      </svg>
    </figure>
  );
}
