"use client";

// A flyer built from your page: drag anything to move it, then save it to print or as a moving post.
import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import type Konva from "konva";
import { ArrowRight, Download, RotateCcw } from "lucide-react";
import { TextReveal } from "@/components/affect/text-reveal";
import { useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { Loader } from "@/components/lottie";
import type { Page } from "@/lib/state";

const FORMATS = {
  post: { label: "Post 4:5", w: 1080, h: 1350, file: "post", aspect: "aspect-[4/5]" },
  x: { label: "X Card 16:9", w: 1200, h: 675, file: "x-card", aspect: "aspect-[16/9]" },
} as const;
type Format = keyof typeof FORMATS;

const THEMES = {
  paper: { bg: "#f7f5f2", ink: "#0f0e0d", soft: "#6b6761" },
  ink: { bg: "#0f0e0d", ink: "#f7f5f2", soft: "#a39e97" },
};
type Theme = keyof typeof THEMES;

export default function Flyer() {
  const { state, act } = useApp();
  const page = state.page;
  const box = React.useRef<HTMLDivElement>(null);
  const host = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<Konva.Stage | null>(null);
  const [theme, setTheme] = React.useState<Theme>("paper");
  const [format, setFormat] = React.useState<Format>("post");
  const [layout, setLayout] = React.useState(0);
  const [ready, setReady] = React.useState(false);
  const [making, setMaking] = React.useState(false);
  const dims = FORMATS[format];

  React.useEffect(() => {
    if (!page) return;
    let gone = false;
    setReady(false);
    const fit = () => {
      const s = stage.current;
      if (!s || !box.current) return;
      const scale = box.current.clientWidth / dims.w;
      s.size({ width: dims.w * scale, height: dims.h * scale });
      s.scale({ x: scale, y: scale });
    };
    void (async () => {
      const { default: K } = await import("konva");
      await document.fonts.ready;
      if (gone || !host.current || !box.current) return;
      stage.current?.destroy();
      const s = new K.Stage({ container: host.current, width: dims.w, height: dims.h });
      draw(K, s, page, THEMES[theme], format);
      stage.current = s;
      fit();
      setReady(true);
    })();
    addEventListener("resize", fit);
    return () => {
      gone = true;
      removeEventListener("resize", fit);
      stage.current?.destroy();
      stage.current = null;
    };
  }, [page, theme, format, layout, dims.w, dims.h]);

  if (!page) {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-3xl">No page drafted yet</h1>
        <p className="mt-2 text-muted">Finish your plan or draft a page first, and your share graphic will be built from it.</p>
        <Link className="btn btn-accent mt-5" href="/app/plan">Go to your plan <ArrowRight className="h-4 w-4" /></Link>
      </div>
    );
  }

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
    const s = stage.current;
    if (!s) return;
    save(s.toDataURL({ pixelRatio: dims.w / s.width() }), `${dims.file}.png`);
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
      const gifWidth = format === "x" ? 600 : 540;
      for (let f = 0; f <= FRAMES; f++) {
        nodes.forEach((node, i) => {
          const t = Math.min(1, Math.max(0, (f - i * 2.5) / 12));
          const eased = 1 - (1 - t) ** 3;
          node.opacity(eased);
          node.y(homes[i] + (1 - eased) * (format === "x" ? 32 : 50));
        });
        const canvas = s.toCanvas({ pixelRatio: gifWidth / s.width() });
        const { data, width, height } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
        const palette = quantize(data, 64);
        out.writeFrame(applyPalette(data, palette), width, height, { palette, delay: f === FRAMES ? 2400 : 60 });
        if (f % 4 === 0) await new Promise((r) => setTimeout(r));
      }
      out.finish();
      nodes.forEach((node, i) => (node.opacity(1), node.y(homes[i])));
      const url = URL.createObjectURL(new Blob([out.bytes() as BlobPart], { type: "image/gif" }));
      save(url, `${dims.file}.gif`);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setMaking(false);
    }
  };

  return (
    <>
      <h1 className="text-5xl"><TextReveal as="span" text="Picture to share" /></h1>
      <p className="mt-2 text-muted">Made from your page. Drag anything to move it.</p>
      <div className={`mt-8 grid gap-8 ${format === "x" ? "md:grid-cols-[minmax(0,34rem)_1fr]" : "md:grid-cols-[minmax(0,26rem)_1fr]"}`}>
        <motion.div {...enter()} ref={box} className={`relative overflow-hidden rounded-lg border border-line ${!ready ? dims.aspect : ""}`}>
          <div ref={host} />
          {!ready && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface" role="status">
              <Loader size={48} />
              <p className="text-sm text-muted">Drawing your graphic…</p>
            </div>
          )}
        </motion.div>
        <motion.div {...enter(2)} className="space-y-3 md:sticky md:top-8 md:self-start">
          <div className="flex gap-2" role="group" aria-label="Format">
            {(Object.keys(FORMATS) as Format[]).map((f) => (
              <button key={f} aria-pressed={format === f} className={`btn flex-1 ${format === f ? "" : "btn-quiet"}`} onClick={() => setFormat(f)}>
                {FORMATS[f].label}
              </button>
            ))}
          </div>
          <div className="flex gap-2" role="group" aria-label="Theme">
            {(["paper", "ink"] as const).map((t) => (
              <button key={t} aria-pressed={theme === t} className={`btn flex-1 ${theme === t ? "" : "btn-quiet"}`} onClick={() => setTheme(t)}>
                {t === "paper" ? "White" : "Black"}
              </button>
            ))}
          </div>
          <button className="btn w-full" disabled={!ready || making} onClick={png}><Download className="h-4 w-4" /> Save picture</button>
          <button className="btn btn-quiet w-full" disabled={!ready || making} onClick={gif}>{making ? <Loader size={20} /> : <Download className="h-4 w-4" />} Save moving post (GIF)</button>
          <button className="btn btn-quiet w-full" disabled={!ready || making} onClick={() => setLayout((n) => n + 1)}><RotateCcw className="h-4 w-4" /> Reset layout</button>
          {!page.published && <p className="text-sm text-muted">Publish your page first and its address will appear on the graphic.</p>}
        </motion.div>
      </div>
    </>
  );
}

function draw(K: typeof Konva, stage: Konva.Stage, page: Page, color: (typeof THEMES)[Theme], format: Format) {
  const { w, h } = FORMATS[format];
  const wide = format === "x";
  const layer = new K.Layer();
  stage.add(layer);
  layer.add(new K.Rect({ width: w, height: h, fill: color.bg, listening: false }));
  const css = getComputedStyle(document.documentElement);
  const serif = css.getPropertyValue("--font-serif").trim() || "Georgia";
  const sans = css.getPropertyValue("--font-inter").trim() || "Arial";
  const padX = wide ? 100 : 90;
  const padTop = wide ? 56 : 110;
  let y = padTop;

  const text = (value: string, size: number, font: string, fill: string, gap: number) => {
    if (!value) return;
    const node = new K.Text({ x: padX, y, width: w - padX * 2, text: value, fontSize: size, fontFamily: font, fill, align: "center", lineHeight: 1.15, draggable: true });
    layer.add(node);
    y += node.height() + gap;
  };
  const rule = () => {
    const lineW = wide ? 320 : 400;
    const start = (w - lineW) / 2;
    layer.add(new K.Line({ points: [start, 0, start + lineW, 0], y, stroke: color.ink, strokeWidth: 2, draggable: true, hitStrokeWidth: 30 }));
    y += wide ? 32 : 60;
  };

  if (wide) {
    text(page.headline, page.headline.length > 34 ? 56 : 72, serif, color.ink, 18);
    text(page.subheadline, 28, sans, color.soft, 28);
    rule();
    page.points.filter(Boolean).slice(0, 3).forEach((point) => text(point, 26, sans, color.ink, 14));
    y += 14;
    text(page.price, 54, serif, color.ink, 24);
    rule();
    text(page.button, 24, sans, color.soft, 8);
    text(page.published ? `${location.host}/s/${page.slug}` : page.contact, 24, sans, color.ink, 0);
  } else {
    text(page.headline, page.headline.length > 28 ? 88 : 116, serif, color.ink, 36);
    text(page.subheadline, 40, sans, color.soft, 56);
    rule();
    page.points.filter(Boolean).slice(0, 4).forEach((point) => text(point, 42, sans, color.ink, 26));
    y += 30;
    text(page.price, 92, serif, color.ink, 50);
    rule();
    text(page.button, 36, sans, color.soft, 14);
    text(page.published ? `${location.host}/s/${page.slug}` : page.contact, 34, sans, color.ink, 0);
  }

  // Short pages sit in the middle; long ones shrink to fit rather than running off the bottom.
  const margin = wide ? 44 : 110;
  const edge = wide ? 36 : 60;
  if (y < h - margin) layer.getChildren().slice(1).forEach((n) => n.y(n.y() + (h - margin - y) / 2));
  else if (y > h - edge) {
    const fit = (h - edge * 2) / (y - edge);
    layer.getChildren().slice(1).forEach((n) => {
      n.y(edge + (n.y() - edge) * fit);
      n.scale({ x: fit, y: fit });
      n.x(n.x() + ((w - 2 * n.x()) * (1 - fit)) / 2);
    });
  }
}
