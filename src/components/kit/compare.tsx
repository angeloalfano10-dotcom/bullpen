"use client";

// Two versions of the same thing with a handle between them. Scrolling moves the handle until
// someone takes hold of it. Adapted from Aceternity UI's compare (ui.aceternity.com).
import * as React from "react";
import { ChevronsLeftRight } from "lucide-react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";

export function Compare({ before, after, className = "" }: { before: React.ReactNode; after: React.ReactNode; className?: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [at, setAt] = React.useState(88);
  const held = React.useRef(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.75", "end 0.8"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    if (!held.current) setAt(88 - p * 48);
  });
  const move = (e: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    setAt(Math.min(98, Math.max(2, ((e.clientX - box.left) / box.width) * 100)));
  };
  return (
    <div ref={ref} className={`relative touch-pan-y select-none overflow-hidden ${className}`}
      onPointerDown={(e) => { held.current = true; e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}>
      <div className="absolute inset-0 isolate" inert>{after}</div>
      <div className="absolute inset-0 isolate" inert style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}>{before}</div>
      <motion.button type="button" role="slider" aria-label="Compare before and after" aria-valuenow={Math.round(at)} aria-valuemin={0} aria-valuemax={100}
        className="absolute inset-y-0 w-px cursor-ew-resize bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.25)]" style={{ left: `${at}%` }}
        onKeyDown={(e) => {
          const step = e.key === "ArrowLeft" ? -5 : e.key === "ArrowRight" ? 5 : 0;
          if (step) ((held.current = true), setAt((n) => Math.min(98, Math.max(2, n + step))));
        }}>
        <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-xl"><ChevronsLeftRight className="h-5 w-5" /></span>
      </motion.button>
    </div>
  );
}
