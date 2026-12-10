"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

type AnimatedNumberProps = {
  value: number;
  locale?: string;
  className?: string;
  digitClassName?: string;
  label?: string;
};

type NumberFrame = {
  previous: string;
  current: string;
  revision: number;
};

function RollingDigit({
  from,
  to,
  direction,
  delay,
  className,
}: {
  from: number;
  to: number;
  direction: 1 | -1;
  delay: number;
  className?: string;
}) {
  const distance = direction === 1
    ? (to - from + 10) % 10
    : (from - to + 10) % 10;
  // One complete reel rotation plus the movement needed to land on the new digit.
  const steps = distance === 0 ? 0 : 10 + distance;
  const reel = Array.from(
    { length: steps + 1 },
    (_, index) => (from + index * direction + 20) % 10,
  );

  return (
    <span
      aria-hidden="true"
      className={"relative inline-block shrink-0 overflow-hidden align-[-0.08em] " + (className || "")}
      style={{ width: "0.62em", height: "1em", lineHeight: "1em" }}
    >
      <motion.span
        initial={{ y: 0 }}
        animate={{ y: direction === 1 ? "-" + steps + "em" : steps + "em" }}
        transition={{
          duration: 0.58 + Math.min(distance, 5) * 0.035,
          delay,
          ease: [0.12, 0.82, 0.16, 1],
        }}
        className="absolute left-0 top-0 flex flex-col"
        style={{ willChange: "transform" }}
      >
        {reel.map((digit, index) => (
          <span
            key={index}
            className="flex shrink-0 items-center justify-center"
            style={{ width: "0.62em", height: "1em", lineHeight: "1em" }}
          >
            {digit}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

export function AnimatedNumber({
  value,
  locale = "es-CO",
  className = "",
  digitClassName = "",
  label,
}: AnimatedNumberProps) {
  const reducedMotion = useReducedMotion();
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  const formatted = safeValue.toLocaleString(locale);
  const [frame, setFrame] = useState<NumberFrame>({
    previous: formatted,
    current: formatted,
    revision: 0,
  });

  useEffect(() => {
    setFrame((current) => current.current === formatted
      ? current
      : {
          previous: current.current,
          current: formatted,
          revision: current.revision + 1,
        });
  }, [formatted]);

  if (reducedMotion) {
    return (
      <span className={"tabular-nums " + className} aria-label={label || frame.current}>
        {frame.current}
      </span>
    );
  }

  const previousDigits = Array.from(frame.previous)
    .filter((character) => /\d/.test(character))
    .reverse()
    .map(Number);
  const currentCharacters = Array.from(frame.current);
  const previousDigitByPosition = new Map<number, number>();
  let digitOrdinal = 0;

  for (let index = currentCharacters.length - 1; index >= 0; index -= 1) {
    if (!/\d/.test(currentCharacters[index])) continue;
    const nextDigit = Number(currentCharacters[index]);
    const oldDigit = previousDigits[digitOrdinal];
    previousDigitByPosition.set(
      index,
      oldDigit === undefined ? (nextDigit + 9) % 10 : oldDigit,
    );
    digitOrdinal += 1;
  }

  const previousNumeric = Number(frame.previous.replace(/\D/g, "")) || 0;
  const isIncreasing = safeValue >= previousNumeric;
  const direction: 1 | -1 = isIncreasing ? 1 : -1;
  let rollingDigitOrdinal = 0;

  return (
    <span
      className={"inline-flex items-baseline whitespace-nowrap tabular-nums " + className}
      aria-label={label || frame.current}
      aria-live="polite"
      aria-atomic="true"
    >
      {currentCharacters.map((character, index) => {
        if (!/\d/.test(character)) {
          return <span aria-hidden="true" key={"separator-" + index}>{character}</span>;
        }

        const ordinal = rollingDigitOrdinal;
        rollingDigitOrdinal += 1;
        const from = previousDigitByPosition.get(index) ?? (Number(character) + 9) % 10;
        const to = Number(character);

        if (from === to) {
          return <span aria-hidden="true" key={"static-" + index}>{character}</span>;
        }

        return (
          <RollingDigit
            key={"reel-" + frame.revision + "-" + index}
            from={from}
            to={to}
            direction={direction}
            delay={Math.min(0.14, ordinal * 0.026)}
            className={digitClassName}
          />
        );
      })}
    </span>
  );
}
