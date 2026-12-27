"use client";

// Shared motion.

export const spring = { type: "spring", stiffness: 260, damping: 30 } as const;
/** Fade up on entry; pass the position in a list to stagger. */
export const enter = (i = 0) => ({ initial: { opacity: 0, y: 16, filter: "blur(6px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, transition: { ...spring, delay: i * 0.05 } });
