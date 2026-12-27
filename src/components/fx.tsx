"use client";

// The moving parts: living backdrop, pointer light, counting numbers, progress ring, celebration.
import * as React from "react";
import { animate, motion, useReducedMotion } from "motion/react";

export const spring = { type: "spring", stiffness: 260, damping: 26 } as const;
/** Fade up on entry; pass the position in a list to stagger. */
export const enter = (i = 0) => ({ initial: { opacity: 0, y: 18, filter: "blur(8px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, transition: { ...spring, delay: i * 0.06 } });

/** Silk ribbons of gold light and drifting dust, leaning towards the pointer. Also lights up cards. */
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
    let w = 0, h = 0, frame = 0, px = 0.5, py = 0.5, tx = 0.5, ty = 0.5;
    const size = () => {
      const dpr = Math.min(devicePixelRatio, 2);
      w = innerWidth;
      h = innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const follow = (e: PointerEvent) => ((tx = e.clientX / w), (ty = e.clientY / h));
    const dust = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.4 + 0.3, s: Math.random() * 0.00025 + 0.00006, p: Math.random() * 7 }));
    const draw = (time: number) => {
      const t = time / 1000;
      px += (tx - px) * 0.04;
      py += (ty - py) * 0.04;
      g.clearRect(0, 0, w, h);
      g.globalCompositeOperation = "lighter";
      const glow = g.createRadialGradient(px * w, py * h, 0, px * w, py * h, Math.max(w, h) * 0.55);
      glow.addColorStop(0, "rgba(226,185,111,0.17)");
      glow.addColorStop(1, "rgba(226,185,111,0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h);
      for (let ribbon = 0; ribbon < 3; ribbon++) {
        for (let line = 0; line < 14; line++) {
          g.beginPath();
          for (let x = -20; x <= w + 20; x += 24) {
            const u = x / w;
            const y =
              h * (0.28 + ribbon * 0.27) +
              Math.sin(u * 3.1 + t * 0.22 + ribbon * 2 + line * 0.07) * h * 0.11 +
              Math.sin(u * 6.7 - t * 0.31 + line * 0.16) * h * 0.035 +
              line * 5 +
              Math.exp(-((u - px) ** 2) * 18) * (py - 0.5) * 90;
            if (x === -20) g.moveTo(x, y);
            else g.lineTo(x, y);
          }
          g.strokeStyle = ribbon === 1 ? `rgba(125,155,255,${0.085 - line * 0.005})` : `rgba(226,185,111,${0.16 - line * 0.01})`;
          g.stroke();
        }
      }
      for (const d of dust) {
        d.y = (d.y - d.s + 1) % 1;
        g.fillStyle = `rgba(255,232,190,${0.18 + Math.sin(t * 1.4 + d.p) * 0.14})`;
        g.beginPath();
        g.arc(d.x * w + Math.sin(t * 0.4 + d.p) * 12, d.y * h, d.r, 0, 7);
        g.fill();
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
  const r = 44;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
        <motion.circle cx="50" cy="50" r={r} fill="none" stroke="#e2b96f" strokeWidth="6" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(0.015, fill) }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          style={{ filter: "drop-shadow(0 0 6px rgba(226,185,111,0.8))" }} />
      </svg>
      {children}
    </span>
  );
}

/** A full-screen moment when you finish a step. */
export function Celebrate({ xp }: { xp: number }) {
  const still = useReducedMotion();
  const sparks = React.useMemo(
    () => Array.from({ length: 90 }, (_, i) => ({ angle: (i / 90) * Math.PI * 2 + Math.random(), far: 160 + Math.random() * 420, size: 3 + Math.random() * 6, color: ["#e2b96f", "#fff1d0", "#6fe0a8", "#c4924a"][i % 4] })),
    []
  );
  return (
    <motion.div role="status" className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(8,8,11,0.85),rgba(8,8,11,0.3)_60%,transparent)]" />
      {!still && sparks.map((s, i) => (
        <motion.span key={i} className="absolute rounded-full" style={{ width: s.size, height: s.size, background: s.color, boxShadow: `0 0 12px ${s.color}` }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }} animate={{ x: Math.cos(s.angle) * s.far, y: Math.sin(s.angle) * s.far + 90, opacity: 0, scale: 0.2 }}
          transition={{ duration: 1.7, ease: [0.12, 0.8, 0.3, 1] }} />
      ))}
      {!still && [0, 1].map((i) => (
        <motion.span key={`r${i}`} className="absolute h-40 w-40 rounded-full border border-gold" initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: 5, opacity: 0 }} transition={{ duration: 1.5, delay: i * 0.18, ease: "easeOut" }} />
      ))}
      <motion.div className="relative text-center" initial={{ scale: 0.5, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 240, damping: 14 }}>
        <p className="font-display title text-5xl md:text-7xl">Step complete</p>
        <p className="mt-3 text-2xl font-semibold text-gold">+{xp} XP</p>
      </motion.div>
    </motion.div>
  );
}
