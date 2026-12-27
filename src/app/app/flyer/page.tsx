"use client";

// A flyer built from your page: drag anything to move it, then save it to print or as a moving post.
import * as React from "react";
import { motion } from "motion/react";
import type Konva from "konva";
import { Download, RotateCcw } from "lucide-react";
import { TextReveal } from "@/components/affect/text-reveal";
import { useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { Loader } from "@/components/lottie";
import type { Page } from "@/lib/state";

const W = 1080;
const H = 1350;
const THEMES = { paper: { bg: "#f7f5f2", ink: "#0f0e0d", soft: "#6b6761" }, ink: { bg: "#0f0e0d", ink: "#f7f5f2", soft: "#a39e97" } };
type Theme = keyof typeof THEMES;

export default function Flyer() {
  const { state, act } = useApp();
  const page = state.page!;
  const box = React.useRef<HTMLDivElement>(null);
  const host = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<Konva.Stage | null>(null);
  const [theme, setTheme] = React.useState<Theme>("paper");
  const [layout, setLayout] = React.useState(0);
  const [making, setMaking] = React.useState(false);

  React.useEffect(() => {
    let gone = false;
    const fit = () => {
      const s = stage.current;
      if (!s || !box.current) return;
      const scale = box.current.clientWidth / W;
      s.size({ width: W * scale, height: H * scale });
      s.scale({ x: scale, y: scale });
    };
    void (async () => {
      const { default: K } = await import("konva");
      await document.fonts.ready;
      if (gone || !host.current || !box.current) return;
      stage.current?.destroy();
      const s = new K.Stage({ container: host.current, width: W, height: H });
      draw(K, s, page, THEMES[theme]);
      stage.current = s;
      fit();
    })();
    addEventListener("resize", fit);
    return () => {
      gone = true;
      removeEventListener("resize", fit);
    };
  }, [page, theme, layout]);

  const done = () => {
    const fix = state.fixes.find((f) => f.kind === "graphic");
    if (fix && !state.checked.includes(fix.id)) void act({ type: "tick", id: fix.id, on: true });
  };
  const save = (url: string, file: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = `${page.slug}-${file}`;
    link.click();
    done();
  };

  const png = () => {
    const s = stage.current!;
    save(s.toDataURL({ pixelRatio: W / s.width() }), "flyer.png");
  };

  // Each block rises into place in turn; gifenc packs the frames into a looping GIF.
  const gif = async () => {
    const s = stage.current;
    if (!s) return;
    setMaking(true);
    try {
      const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
      const nodes = s.getLayers()[0].getChildren().slice(1);
      const homes = nodes.map((n) => n.y());
      const out = GIFEncoder();
      const FRAMES = 30;
      for (let f = 0; f <= FRAMES; f++) {
        nodes.forEach((node, i) => {
          const t = Math.min(1, Math.max(0, (f - i * 2.5) / 12));
          const eased = 1 - (1 - t) ** 3;
          node.opacity(eased);
          node.y(homes[i] + (1 - eased) * 50);
        });
        const canvas = s.toCanvas({ pixelRatio: 540 / s.width() });
        const { data, width, height } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
        const palette = quantize(data, 64);
        out.writeFrame(applyPalette(data, palette), width, height, { palette, delay: f === FRAMES ? 2400 : 60 });
        if (f % 4 === 0) await new Promise((r) => setTimeout(r));
      }
      out.finish();
      nodes.forEach((node, i) => (node.opacity(1), node.y(homes[i])));
      const url = URL.createObjectURL(new Blob([out.bytes() as BlobPart], { type: "image/gif" }));
      save(url, "post.gif");
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setMaking(false);
    }
  };

  return (
    <>
      <h1 className="text-5xl"><TextReveal as="span" text="Picture to share" /></h1>
      <p className="mt-2 text-muted">Made from your page. Drag anything to move it.</p>
      <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,26rem)_1fr]">
        <motion.div {...enter()} ref={box} className="overflow-hidden rounded-lg border border-line">
          <div ref={host} />
        </motion.div>
        <motion.div {...enter(2)} className="space-y-3 md:sticky md:top-8 md:self-start">
          <div className="flex gap-2">
            {(["paper", "ink"] as const).map((t) => (
              <button key={t} aria-pressed={theme === t} className={`btn flex-1 ${theme === t ? "" : "btn-quiet"}`} onClick={() => setTheme(t)}>
                {t === "paper" ? "White" : "Black"}
              </button>
            ))}
          </div>
          <button className="btn w-full" onClick={png}><Download className="h-4 w-4" /> Save picture</button>
          <button className="btn btn-quiet w-full" disabled={making} onClick={gif}>{making ? <Loader size={20} /> : <Download className="h-4 w-4" />} Save moving post (GIF)</button>
          <button className="btn btn-quiet w-full" onClick={() => setLayout((n) => n + 1)}><RotateCcw className="h-4 w-4" /> Reset layout</button>
          {!page.published && <p className="text-sm text-muted">Publish your page first and its address will appear on the graphic.</p>}
        </motion.div>
      </div>
    </>
  );
}

function draw(K: typeof Konva, stage: Konva.Stage, page: Page, color: (typeof THEMES)[Theme]) {
  const layer = new K.Layer();
  stage.add(layer);
  layer.add(new K.Rect({ width: W, height: H, fill: color.bg, listening: false }));
  const css = getComputedStyle(document.documentElement);
  const serif = css.getPropertyValue("--font-serif").trim() || "Georgia";
  const sans = css.getPropertyValue("--font-inter").trim() || "Arial";
  let y = 110;
  const text = (value: string, size: number, font: string, fill: string, gap: number) => {
    if (!value) return;
    const node = new K.Text({ x: 90, y, width: W - 180, text: value, fontSize: size, fontFamily: font, fill, align: "center", lineHeight: 1.15, draggable: true });
    layer.add(node);
    y += node.height() + gap;
  };
  const rule = () => {
    layer.add(new K.Line({ points: [340, 0, 740, 0], y, stroke: color.ink, strokeWidth: 2, draggable: true, hitStrokeWidth: 30 }));
    y += 60;
  };
  text(page.headline, page.headline.length > 28 ? 88 : 116, serif, color.ink, 36);
  text(page.subheadline, 40, sans, color.soft, 56);
  rule();
  page.points.filter(Boolean).slice(0, 4).forEach((point) => text(point, 42, sans, color.ink, 26));
  y += 30;
  text(page.price, 92, serif, color.ink, 50);
  rule();
  text(page.button, 36, sans, color.soft, 14);
  text(page.published ? `${location.host}/s/${page.slug}` : page.contact, 34, sans, color.ink, 0);
  // Short pages sit in the middle; long ones shrink to fit rather than running off the bottom.
  if (y < H - 110) layer.getChildren().slice(1).forEach((n) => n.y(n.y() + (H - 110 - y) / 2));
  else if (y > H - 60) {
    const fit = (H - 120) / (y - 60);
    layer.getChildren().slice(1).forEach((n) => (n.y(60 + (n.y() - 60) * fit), n.scale({ x: fit, y: fit }), n.x(n.x() + ((W - 2 * n.x()) * (1 - fit)) / 2)));
  }
}
