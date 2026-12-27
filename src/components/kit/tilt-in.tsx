"use client";

// Lies back like a sheet on a desk, then stands up as you scroll to it.
// Adapted from Aceternity UI's container scroll (ui.aceternity.com).
import * as React from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

export function TiltIn({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.15"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [still ? 0 : 38, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [still ? 1 : 0.9, 1]);
  return (
    <div ref={ref} style={{ perspective: 1400 }}>
      <motion.div style={{ rotateX, scale, transformOrigin: "50% 0%" }}>{children}</motion.div>
    </div>
  );
}
