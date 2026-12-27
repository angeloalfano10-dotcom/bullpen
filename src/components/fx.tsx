"use client";

// The moving parts: backdrop lines, pointer light, counting numbers, progress ring, step moment.
import * as React from "react";
import { animate, motion } from "motion/react";

export const spring = { type: "spring", stiffness: 260, damping: 26 } as const;
/** Fade up on entry; pass the position in a list to stagger. */
export const enter = (i = 0) => ({ initial: { opacity: 0, y: 18, filter: "blur(6px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, transition: { ...spring, delay: i * 0.06 } });

/** Fine contour lines drifting very slowly behind everything. Also lights up cards. */
export function Backdrop() {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const light = (e: PointerEvent) => {
      const card = (e.target as Element).closest?.<HTMLElement>(".card");
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - box.left}px`);
      card.style.setProperty("--my", `${e.clientY - box.top}px`);
    };
    addEventListener("pointermove", light, { passive: true });

    const canvas = ref.current!;
    const g = canvas.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, frame = 0, px = 0.5, tx = 0.5;
    const size = () => {
      const dpr = Math.min(devicePixelRatio, 2);
      w = innerWidth;
      h = innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const follow = (e: PointerEvent) => (tx = e.clientX / w);
    const draw = (time: number) => {
      const t = time / 1000;
      px += (tx - px) * 0.03;
      g.clearRect(0, 0, w, h);
      for (let line = 0; line < 34; line++) {
        g.beginPath();
        for (let x = -20; x <= w + 20; x += 20) {
          const u = x / w;
          const y =
            h * 0.62 + line * 11 +
            Math.sin(u * 2.6 + t * 0.12 + line * 0.045) * h * 0.075 +
            Math.sin(u * 5.3 - t * 0.17 + line * 0.06) * h * 0.018 -
            Math.exp(-((u - px) ** 2) * 14) * 34;
          if (x === -20) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.strokeStyle = `rgba(247,245,242,${0.07 - Math.abs(line - 12) * 0.0022})`;
        g.stroke();
      }
      if (!still) frame = requestAnimationFrame(draw);
    };
    size();
    addEventListener("resize", size);
    addEventListener("pointermove", follow, { passive: true });
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", size);
      removeEventListener("pointermove", follow);
      removeEventListener("pointermove", light);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />;
}

export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = React.useState(value);
  const last = React.useRef(value);
  React.useEffect(() => {
    const controls = animate(last.current, value, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(Math.round(v)) });
    last.current = value;
    return () => controls.stop();
  }, [value]);
  return <>{shown}</>;
}

export function Ring({ fill, size = 56, children }: { fill: number; size?: number; children: React.ReactNode }) {
  const r = 46;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#2a2826" strokeWidth="2" />
        <motion.circle cx="50" cy="50" r={r} fill="none" stroke="#f7f5f2" strokeWidth="2.5"
          initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(0.01, fill) }} transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      {children}
    </span>
  );
}

/** A quiet, full-screen beat when you finish a step: a rule draws across and the words rise. */
export function Celebrate({ xp }: { xp: number }) {
  return (
    <motion.div role="status" className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-night/92 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}>
      <div className="w-full max-w-xl px-6 text-center">
        <div className="overflow-hidden pb-2">
          <motion.p className="font-display text-5xl md:text-7xl" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}>Step complete</motion.p>
        </div>
        <motion.div className="mt-5 h-px bg-ink" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1, delay: 0.25, ease: [0.65, 0, 0.35, 1] }} />
        <motion.p className="mt-5 text-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>{xp} points earned</motion.p>
      </div>
    </motion.div>
  );
}
