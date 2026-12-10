"use client";

import { motion, useReducedMotion } from "framer-motion";

type TextAnimateProps = {
  children: string;
  animation?: "slideUp";
  by?: "word" | "character";
  className?: string;
  duration?: number;
  staggerDelay?: number;
};

export function TextAnimate({
  children,
  animation = "slideUp",
  by = "word",
  className = "",
  duration = 0.28,
  staggerDelay = 0.045,
}: TextAnimateProps) {
  const reduceMotion = useReducedMotion();
  const parts = by === "character"
    ? Array.from(children)
    : children.split(/(\s+)/);

  if (reduceMotion) {
    return <span className={className}>{children}</span>;
  }

  return (
    <motion.span
      aria-label={children}
      className={"inline-flex flex-wrap items-baseline " + className}
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: staggerDelay,
          },
        },
      }}
    >
      {parts.map((part, index) => {
        if (!part) return null;
        if (/^\s+$/.test(part)) {
          return <span key={"space-" + index} aria-hidden="true">{part}</span>;
        }
        return (
          <span key={"word-" + index} className="inline-block overflow-hidden align-bottom">
            <motion.span
              className="inline-block"
              variants={{
                hidden: animation === "slideUp"
                  ? { opacity: 0, y: "105%" }
                  : { opacity: 0 },
                visible: { opacity: 1, y: 0 },
              }}
              transition={{
                duration,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {part}
            </motion.span>
          </span>
        );
      })}
    </motion.span>
  );
}
