"use client";

import { motion } from "framer-motion";

import styles from "./streak-lab.module.css";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Contador de tambor: cada dígito rueda hasta el valor recibido por props. */
export function RollingNumber({ value, reducedMotion }: { value: number; reducedMotion: boolean }) {
  const digits = String(value).split("").map(Number);
  return (
    <span className={styles.roller} role="img" aria-label={String(value)}>
      {digits.map((digit, index) => {
        // La clave cuenta desde las unidades: al pasar de 99 a 100 no se remonta todo.
        const place = digits.length - index;
        return (
          <span key={place} className={styles.rollerWindow} aria-hidden="true">
            <motion.span
              className={styles.rollerStrip}
              initial={reducedMotion ? false : { y: "0%" }}
              animate={{ y: `${-digit * 10}%` }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 120, damping: 15, delay: 0.12 + index * 0.09 }
              }
            >
              {DIGITS.map((n) => (
                <span key={n} className={styles.rollerDigit}>
                  {n}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}
