"use client";

// A number whose digits roll like an odometer. Adapted from Motion Primitives (motion-primitives.com).
import * as React from "react";
import { motion, useSpring, useTransform, type MotionValue } from "motion/react";

function Digit({ value, place }: { value: number; place: number }) {
  const turn = useSpring(0, { stiffness: 60, damping: 17 });
  React.useEffect(() => turn.set(Math.floor(value / place)), [turn, value, place]);
  return (
    <span className="relative inline-block h-[1em] w-[0.5em] overflow-hidden">
      {Array.from({ length: 10 }, (_, n) => <Face key={n} turn={turn} n={n} />)}
    </span>
  );
}

function Face({ turn, n }: { turn: MotionValue<number>; n: number }) {
  const y = useTransform(turn, (latest) => {
    const offset = (((n - latest) % 10) + 10) % 10;
    return `${offset > 5 ? offset - 10 : offset}em`;
  });
  return <motion.span style={{ y }} className="absolute inset-0 flex items-center justify-center leading-none">{n}</motion.span>;
}

export function SlidingNumber({ value, className = "" }: { value: number; className?: string }) {
  const digits = String(value).length;
  return (
    <span className={`flex leading-none ${className}`} role="img" aria-label={String(value)}>
      {Array.from({ length: digits }, (_, i) => <Digit key={digits - i} value={value} place={10 ** (digits - i - 1)} />)}
    </span>
  );
}
