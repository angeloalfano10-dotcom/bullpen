"use client";

// The living background: folds of light like draped paper, drawn on the graphics card with vgpu.
// Ola smooths the pointer and the change between light and dark. Browsers without WebGPU keep
// the soft CSS wash in globals.css.
import * as React from "react";

const SHADER = `
struct Params { time: f32, aspect: f32, dark: f32, vivid: f32, pointer: vec2f }
@group(0) @binding(0) var<uniform> params: Params;

fn hash(p: vec2f) -> f32 {
  var q = fract(vec3f(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
fn noise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2f(1.0, 0.0)), u.x), mix(hash(i + vec2f(0.0, 1.0)), hash(i + vec2f(1.0, 1.0)), u.x), u.y);
}
// Broad folds: a few long waves bent by slow noise.
fn height(p: vec2f, t: f32) -> f32 {
  let bend = vec2f(noise(p * 0.9 + vec2f(t, 0.0)), noise(p * 0.9 + vec2f(4.7, -t)));
  let q = p + bend * 1.15;
  return sin(q.x * 2.1 + q.y * 3.3 + t * 2.0) * 0.55
       + sin(q.x * -1.4 + q.y * 2.0 - t * 1.3) * 0.3
       + noise(q * 2.2 - t) * 0.35;
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let t = params.time * 0.035;
  let p = vec2f(uv.x * params.aspect, uv.y) * 1.25;
  let e = 0.012;
  let h = height(p, t);
  let n = normalize(vec3f(h - height(p + vec2f(e, 0.0), t), h - height(p + vec2f(0.0, e), t), e * 2.2));

  // The light leans towards the pointer.
  let aim = (params.pointer - vec2f(0.5)) * 1.1;
  let l = normalize(vec3f(-0.55 + aim.x, -0.6 + aim.y, 0.62));
  let lit = clamp(dot(n, l), 0.0, 1.0);
  let sheen = pow(clamp(dot(n, normalize(l + vec3f(0.0, 0.0, 1.0))), 0.0, 1.0), 18.0);

  // Blue silk on the front page, quieter behind the working screens.
  let v = params.vivid;
  let night = vec3f(0.036, 0.037, 0.046) + mix(vec3f(0.120, 0.124, 0.150), vec3f(0.120, 0.165, 0.500), v) * pow(lit, 2.4) + mix(vec3f(0.070, 0.074, 0.100), vec3f(0.200, 0.235, 0.400), v) * sheen;
  let day = mix(vec3f(0.880, 0.876, 0.872), vec3f(0.700, 0.755, 0.965), v) + mix(vec3f(0.090, 0.092, 0.098), vec3f(0.255, 0.215, 0.030), v) * smoothstep(0.1, 0.95, lit) + vec3f(0.030) * sheen;
  var color = mix(day, night, params.dark);
  color += (hash(uv * 1931.7 + fract(params.time)) - 0.5) * 0.022;
  return vec4f(color, 1.0);
}
`;

export function Backdrop({ vivid = 0.45 }: { vivid?: number }) {
  const ref = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    let gone = false;
    let stop = () => {};

    const light = (e: PointerEvent) => {
      const card = (e.target as Element).closest?.<HTMLElement>(".card");
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - box.left}px`);
      card.style.setProperty("--my", `${e.clientY - box.top}px`);
    };
    addEventListener("pointermove", light, { passive: true });

    void (async () => {
      const canvas = ref.current;
      if (!canvas || !("gpu" in navigator)) return;
      try {
        const [vgpu, { prepareShader }, { default: Ola }] = await Promise.all([import("vgpu"), import("@vgpu/wgsl/prepare"), import("ola")]);
        const gpu = await vgpu.init();
        if (gone) return gpu.dispose();
        const screen = vgpu.surface(gpu, canvas, { dpr: [1, 1] });
        const isDark = () => (document.documentElement.dataset.theme === "light" ? 0 : 1);
        const eased = Ola({ x: 0.5, y: 0.4 }, 1200);
        const tone = Ola({ dark: isDark() }, 500);
        const values = () => ({ time: clock.time, aspect: canvas.clientWidth / canvas.clientHeight, dark: tone.dark, vivid, pointer: [eased.x, eased.y] });
        const clock = vgpu.clock(gpu);
        const folds = vgpu.effect(gpu, prepareShader(SHADER), { set: { params: values() } });
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

        const paint = () => {
          folds.set({ params: values() });
          vgpu.frame(gpu, (f) => f.pass(screen, folds));
        };
        let loop: ReturnType<typeof vgpu.frameLoop> | null = null;
        const startLoop = () => {
          if (still || loop || document.visibilityState !== "visible") return;
          loop = vgpu.frameLoop(gpu, (f) => {
            folds.set({ params: values() });
            f.pass(screen, folds);
          });
        };
        const stopLoop = () => {
          loop?.stop();
          loop = null;
        };
        const onVisibility = () => {
          if (document.visibilityState === "visible") startLoop();
          else stopLoop();
        };
        startLoop();
        paint();
        canvas.dataset.ready = "";

        const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => paint()) : null;
        ro?.observe(canvas);
        document.addEventListener("visibilitychange", onVisibility);

        const follow = (e: PointerEvent) => ((eased.x = e.clientX / innerWidth), (eased.y = e.clientY / innerHeight));
        addEventListener("pointermove", follow, { passive: true });
        const theme = new MutationObserver(() => {
          tone.dark = isDark();
          if (still) setTimeout(paint, 600);
        });
        theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });

        stop = () => {
          stopLoop();
          ro?.disconnect();
          document.removeEventListener("visibilitychange", onVisibility);
          theme.disconnect();
          removeEventListener("pointermove", follow);
          gpu.dispose();
        };
      } catch (err) {
        console.warn("Background shader unavailable:", err);
      }
    })();

    return () => {
      gone = true;
      removeEventListener("pointermove", light);
      stop();
    };
  }, [vivid]);

  return (
    <div aria-hidden className={`backdrop ${vivid === 1 ? "backdrop-vivid" : ""} pointer-events-none fixed inset-0 -z-10`}>
      <canvas ref={ref} className="h-full w-full opacity-0 transition-opacity duration-1000 data-[ready]:opacity-100" />
    </div>
  );
}
