"use client";

// A hand-written Lottie animation: three squares that turn one inside another.
import * as React from "react";

const still = (v: number | number[]) => ({ a: 0, k: v });
const ease = { i: { x: [0.3], y: [1] }, o: { x: [0.7], y: [0] } };

const square = (index: number, size: number, turn: number) => ({
  ty: 4, ind: index, ip: 0, op: 120, st: 0,
  ks: { o: still(100 - index * 22), p: still([50, 50, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]), r: { a: 1, k: [{ t: index * 8, s: [0], ...ease }, { t: 96 + index * 8, s: [turn] }] } },
  shapes: [{ ty: "gr", it: [
    { ty: "rc", p: still([0, 0]), s: still([size, size]), r: still(1) },
    { ty: "st", c: still([0.97, 0.96, 0.95, 1]), o: still(100), w: still(2), lc: 2, lj: 2 },
    { ty: "tr", p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) },
  ] }],
});

const DATA = { v: "5.7.0", fr: 60, ip: 0, op: 120, w: 100, h: 100, layers: [square(1, 70, 180), square(2, 48, -180), square(3, 26, 180)] };

export function Loader({ size = 56 }: { size?: number }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    let player: { destroy(): void } | undefined;
    let gone = false;
    void import("lottie-web/build/player/lottie_light").then(({ default: lottie }) => {
      if (!gone && ref.current) player = lottie.loadAnimation({ container: ref.current, renderer: "svg", loop: true, autoplay: true, animationData: structuredClone(DATA) });
    });
    return () => {
      gone = true;
      player?.destroy();
    };
  }, []);
  return <span ref={ref} aria-hidden className="inline-block shrink-0" style={{ width: size, height: size }} />;
}
