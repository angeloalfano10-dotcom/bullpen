"use client";

// One word in a sentence, swapped every so often. Adapted from Animate UI (animate-ui.com).
import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export function RotatingWord({ words, every = 2200 }: { words: string[]; every?: number }) {
  const [at, setAt] = React.useState(0);
  const still = useReducedMotion();
  React.useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setAt((n) => (n + 1) % words.length), every);
    return () => clearInterval(timer);
  }, [words.length, every, still]);
  return (
    <span className="relative inline-block">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={words[at]} className="inline-block" initial={{ y: "105%" }} animate={{ y: 0 }} exit={{ y: "-105%" }} transition={{ duration: 0.65, ease: [0.76, 0, 0.24, 1] }}>{words[at]}</motion.span>
      </AnimatePresence>
    </span>
  );
}
