/**
 * A table on the class board, written by the browser: truth tables, small
 * data tables, English conjugations, score distributions. Exact text — never
 * pixels from the image model, which cannot spell "Does she work today?" or
 * keep a V/F column straight. The rows of a truth table are computed in
 * lib/ai/omegax-stream-protocol.ts, so they cannot be wrong.
 */

"use client";

import { useEffect, useState } from "react";
import type { OmegaXAction } from "@/lib/ai/omegax-stream-protocol";

type TableAction = Extract<OmegaXAction, { a: "table" }>;

export default function OmegaXBoardTable({ table }: { table: TableAction }) {
  // Rows appear one after another, at the pace of a teacher filling them in.
  // Each table is a board element of its own, so this mounts fresh per table.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let row = 0;
    const timer = window.setInterval(() => {
      row += 1;
      setShown(row);
      if (row >= table.rows.length) window.clearInterval(timer);
    }, 260);
    return () => window.clearInterval(timer);
  }, [table.rows.length]);

  const truth = Boolean(table.kind);
  return (
    <figure className={"omx-table" + (truth ? " is-truth" : "")}>
      {table.title ? <figcaption className="omx-table-title">{table.title}</figcaption> : null}
      <table>
        <thead>
          <tr>{table.headers.map((header, index) => <th key={index} scope="col">{header}</th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={index} className={(index < shown ? "is-in" : "") + (table.highlight === index ? " is-marked" : "")}
              aria-hidden={index < shown ? undefined : true}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className={truth ? "is-value" + (cell === "V" ? " is-true" : cell === "F" ? " is-false" : "") : undefined}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
