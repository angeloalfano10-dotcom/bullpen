"use client";

// Share Graphic Studio: synced with all 5 website themes, 3 layout templates, Versions 1-8 scannable QR code, promo overrides, PNG/GIF export, and Post on X.
import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import type Konva from "konva";
import { ArrowRight, Download, ExternalLink, RotateCcw } from "lucide-react";
import { TextReveal } from "@/components/affect/text-reveal";
import { useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { Loader } from "@/components/lottie";
import { PAGE_THEMES, type Page, type PageTheme } from "@/lib/state";

const FORMATS = {
  post: { label: "Post 4:5", w: 1080, h: 1350, file: "post", aspect: "aspect-[4/5]" },
  x: { label: "X Card 16:9", w: 1200, h: 675, file: "x-card", aspect: "aspect-[16/9]" },
} as const;
type Format = keyof typeof FORMATS;

const TEMPLATES = {
  poster: "Offer Poster",
  stats: "Proof Stats",
  package: "Package Spotlight",
} as const;
type Template = keyof typeof TEMPLATES;

const THEME_PALETTES: Record<PageTheme, { label: string; bg: string; ink: string; soft: string; accent: string; surface: string }> = {
  "editorial-dark": { label: "Editorial Dark", bg: "#0c0c0b", ink: "#f5f2eb", soft: "#a39e95", accent: "#93a7ff", surface: "#171614" },
  "editorial-light": { label: "Editorial Light", bg: "#faf8f4", ink: "#141311", soft: "#66625b", accent: "#2b41d8", surface: "#f0ece4" },
  "warm-studio": { label: "Warm Studio", bg: "#f6f1e9", ink: "#1f1914", soft: "#74685d", accent: "#c2592b", surface: "#ece3d6" },
  "crisp-minimal": { label: "Crisp Minimal", bg: "#ffffff", ink: "#0f172a", soft: "#64748b", accent: "#2563eb", surface: "#f1f5f9" },
  "bold-slate": { label: "Bold Slate", bg: "#0b1120", ink: "#f8fafc", soft: "#94a3b8", accent: "#10b981", surface: "#162033" },
};

// --- Minimal spec-compliant QR encoder (Byte mode, ECC Level L, Versions 1-8, up to 192 UTF-8 bytes, zero deps) ---
interface QrSpec {
  size: number;
  dataCw: number;
  blocks: number;
  ecCw: number;
  align: number[];
  verBits?: number;
}

const QR_VER: QrSpec[] = [
  { size: 21, dataCw: 19, blocks: 1, ecCw: 7, align: [] },
  { size: 25, dataCw: 34, blocks: 1, ecCw: 10, align: [6, 18] },
  { size: 29, dataCw: 55, blocks: 1, ecCw: 15, align: [6, 22] },
  { size: 33, dataCw: 80, blocks: 1, ecCw: 20, align: [6, 26] },
  { size: 37, dataCw: 108, blocks: 1, ecCw: 26, align: [6, 30] },
  { size: 41, dataCw: 136, blocks: 2, ecCw: 18, align: [6, 34] },
  { size: 45, dataCw: 156, blocks: 2, ecCw: 20, align: [6, 22, 38], verBits: 0x07c94 },
  { size: 49, dataCw: 194, blocks: 2, ecCw: 24, align: [6, 24, 42], verBits: 0x085bc },
];

function gfMul(a: number, b: number): number {
  let r = 0;
  let x = a;
  let y = b;
  while (y > 0) {
    if (y & 1) r ^= x;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
    y >>= 1;
  }
  return r;
}

function rsRemainder(data: number[], ecLen: number): number[] {
  let gen = [1];
  let factor = 1;
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], factor);
    }
    gen = next;
    factor = gfMul(factor, 2);
  }
  const rem = new Array(ecLen).fill(0);
  for (const byte of data) {
    const lead = byte ^ rem.shift()!;
    rem.push(0);
    if (lead !== 0) {
      for (let i = 0; i < ecLen; i++) rem[i] ^= gfMul(gen[i + 1], lead);
    }
  }
  return rem;
}

function encodeQr(text: string): boolean[][] | null {
  const bytes = Array.from(new TextEncoder().encode(text));
  const spec = QR_VER.find((v) => bytes.length + 2 <= v.dataCw);
  if (!spec) return null;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, spec.dataCw * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    codewords.push(b);
  }
  for (let p = 0; codewords.length < spec.dataCw; p++) codewords.push(p % 2 === 0 ? 0xec : 0x11);

  const perBlock = spec.dataCw / spec.blocks;
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = codewords.slice(b * perBlock, (b + 1) * perBlock);
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, spec.ecCw));
  }
  const stream: number[] = [];
  for (let i = 0; i < perBlock; i++) for (let b = 0; b < spec.blocks; b++) stream.push(dataBlocks[b][i]);
  for (let i = 0; i < spec.ecCw; i++) for (let b = 0; b < spec.blocks; b++) stream.push(ecBlocks[b][i]);

  const n = spec.size;
  const grid: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  const used: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  const put = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      grid[r][c] = dark;
      used[r][c] = true;
    }
  };

  // Finder patterns + separators
  const finder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const d = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        put(r0 + dr, c0 + dc, dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (d === 0 || d === 1 || d === 3));
      }
    }
  };
  finder(0, 0);
  finder(0, n - 7);
  finder(n - 7, 0);

  // Alignment patterns (skip corners overlapping finders)
  for (const r of spec.align) {
    for (const c of spec.align) {
      if ((r < 9 && c < 9) || (r < 9 && c > n - 10) || (r > n - 10 && c < 9)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          put(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    put(6, i, i % 2 === 0);
    put(i, 6, i % 2 === 0);
  }
  put(n - 8, 8, true); // Dark module

  // Version info blocks for Versions 7 & 8
  if (spec.verBits !== undefined) {
    for (let i = 0; i < 18; i++) {
      const bit = Boolean((spec.verBits >> i) & 1);
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      put(a, b, bit);
      put(b, a, bit);
    }
  }

  // Format info cells (ECC L=01, Mask 0=000 -> format bits 0x77c4)
  const FMT = 0x77c4;
  for (let i = 0; i <= 5; i++) {
    const bit = Boolean((FMT >> (14 - i)) & 1);
    put(8, i, bit);
    put(n - 1 - i, 8, bit);
  }
  put(8, 7, Boolean((FMT >> 8) & 1));
  put(8, 8, Boolean((FMT >> 7) & 1));
  put(7, 8, Boolean((FMT >> 6) & 1));
  put(n - 7, 8, Boolean((FMT >> 8) & 1));
  put(8, n - 8, Boolean((FMT >> 7) & 1));
  put(8, n - 7, Boolean((FMT >> 6) & 1));
  for (let i = 0; i < 6; i++) {
    const bit = Boolean((FMT >> (5 - i)) & 1);
    put(5 - i, 8, bit);
    put(8, n - 6 + i, bit);
  }

  // Place data bits with mask 0 ((r + c) % 2 === 0)
  const bitStream: number[] = [];
  for (const byte of stream) for (let i = 7; i >= 0; i--) bitStream.push((byte >> i) & 1);
  let bi = 0;
  let up = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const r = up ? n - 1 - step : step;
      for (let k = 0; k < 2; k++) {
        const c = col - k;
        if (!used[r][c]) {
          const bit = bi < bitStream.length ? bitStream[bi++] : 0;
          grid[r][c] = Boolean(bit ^ ((r + c) % 2 === 0 ? 1 : 0));
        }
      }
    }
    up = !up;
  }
  return grid;
}

export default function Flyer() {
  const { state, act } = useApp();
  const page = state.page;
  const box = React.useRef<HTMLDivElement>(null);
  const host = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<Konva.Stage | null>(null);
  const [theme, setTheme] = React.useState<PageTheme>(() => page?.theme ?? "editorial-dark");
  const [format, setFormat] = React.useState<Format>("post");
  const [template, setTemplate] = React.useState<Template>("poster");
  const [headlineOverride, setHeadlineOverride] = React.useState("");
  const [priceOverride, setPriceOverride] = React.useState("");
  const [qrOverflow, setQrOverflow] = React.useState(false);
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
      const palette = {
        ...THEME_PALETTES[theme],
        ...(page.accent && /^#[0-9a-f]{6}$/i.test(page.accent) ? { accent: page.accent } : {}),
      };
      const mergedPage: Page = {
        ...page,
        headline: headlineOverride.trim() || page.headline,
        price: priceOverride.trim() || page.price,
      };
      const qrOk = draw(K, s, mergedPage, state.business?.name ?? "", palette, format, template);
      setQrOverflow(!qrOk);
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
  }, [page, state.business?.name, theme, format, template, headlineOverride, priceOverride, layout, dims.w, dims.h]);

  if (!page) {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-3xl">No page drafted yet</h1>
        <p className="mt-2 text-muted">Finish your plan or draft a page first, and your share graphic will be built from it.</p>
        <Link className="btn btn-accent mt-5" href="/app/plan">Go to your plan <ArrowRight className="h-4 w-4" /></Link>
      </div>
    );
  }

  const shownHeadline = headlineOverride.trim() || page.headline;
  const shownPrice = priceOverride.trim() || page.price;
  const liveUrl = typeof window !== "undefined" ? `${window.location.origin}/s/${page.slug}` : `/s/${page.slug}`;
  const xText = `${state.business?.name ? `${state.business.name} — ` : ""}${shownHeadline}${shownPrice ? ` (${shownPrice})` : ""}\n\n${liveUrl}`;
  const xIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(xText)}`;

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
    save(s.toDataURL({ pixelRatio: dims.w / s.width() }), `${dims.file}-${template}.png`);
  };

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
          const t = Math.min(1, Math.max(0, (f - i * 2) / 12));
          const eased = 1 - (1 - t) ** 3;
          node.opacity(eased);
          node.y(homes[i] + (1 - eased) * (format === "x" ? 26 : 42));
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
      save(url, `${dims.file}-${template}.gif`);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setMaking(false);
    }
  };

  return (
    <>
      <h1 className="text-5xl"><TextReveal as="span" text="Picture to share" /></h1>
      <p className="mt-2 text-muted">Synced with your website theme and QR code. Drag any block to adjust.</p>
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

        <motion.div {...enter(2)} className="space-y-4 md:sticky md:top-8 md:self-start">
          <div>
            <p className="mb-1.5 text-xs text-muted">Format</p>
            <div className="flex gap-2" role="group" aria-label="Format">
              {(Object.keys(FORMATS) as Format[]).map((f) => (
                <button key={f} aria-pressed={format === f} className={`btn flex-1 ${format === f ? "" : "btn-quiet"}`} onClick={() => setFormat(f)}>
                  {FORMATS[f].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs text-muted">Template</p>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Layout template">
              {(Object.keys(TEMPLATES) as Template[]).map((tpl) => (
                <button key={tpl} aria-pressed={template === tpl} className={`btn !px-2 !py-2 !text-xs ${template === tpl ? "" : "btn-quiet"}`} onClick={() => setTemplate(tpl)}>
                  {TEMPLATES[tpl]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs text-muted">Theme</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Theme">
              {PAGE_THEMES.map((t) => (
                <button key={t} aria-pressed={theme === t} className={`btn !px-3 !py-1.5 !text-xs ${theme === t ? "" : "btn-quiet"}`} onClick={() => setTheme(t)}>
                  {THEME_PALETTES[t].label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 border-t border-line pt-3">
            <label className="label">Promo headline override <span className="font-normal text-muted">(optional)</span>
              <input
                maxLength={120}
                className="field mt-1"
                placeholder={page.headline}
                value={headlineOverride}
                onChange={(e) => setHeadlineOverride(e.target.value)}
              />
            </label>
            <label className="label">Promo price override <span className="font-normal text-muted">(optional)</span>
              <input
                maxLength={60}
                className="field mt-1"
                placeholder={page.price || "e.g. Spring special $490"}
                value={priceOverride}
                onChange={(e) => setPriceOverride(e.target.value)}
              />
            </label>
          </div>

          {qrOverflow && (
            <p className="rounded border border-line bg-night/60 px-3 py-2 text-xs text-accent" role="status">
              Your page URL is too long for a scannable QR code — shorten your custom slug in Website → Contact &amp; Domain.
            </p>
          )}

          <div className="space-y-2 pt-2">
            <button className="btn w-full" disabled={!ready || making} onClick={png}><Download className="h-4 w-4" /> Save picture (PNG)</button>
            <button className="btn btn-quiet w-full" disabled={!ready || making} onClick={gif}>{making ? <Loader size={20} /> : <Download className="h-4 w-4" />} Save moving post (GIF)</button>
            <a className="btn btn-accent w-full" href={xIntentUrl} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /> Post on X</a>
            <button className="btn btn-quiet w-full" disabled={!ready || making} onClick={() => { setHeadlineOverride(""); setPriceOverride(""); setLayout((n) => n + 1); }}><RotateCcw className="h-4 w-4" /> Reset layout</button>
          </div>
          {!page.published && <p className="text-sm text-muted">Publish your website so anyone scanning the QR code lands on your live page.</p>}
        </motion.div>
      </div>
    </>
  );
}

function drawQrGroup(
  K: typeof Konva,
  url: string,
  x: number,
  y: number,
  size: number,
  fg: string,
  bg: string,
  captionColor: string,
  sansFont: string
): Konva.Group | null {
  const matrix = encodeQr(url);
  if (!matrix) return null;
  const group = new K.Group({ x, y, draggable: true });
  const quiet = 2;
  const cells = matrix.length + quiet * 2;
  const cell = size / cells;
  group.add(new K.Rect({ width: size, height: size, fill: bg, cornerRadius: 8 }));
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        group.add(new K.Rect({ x: (c + quiet) * cell, y: (r + quiet) * cell, width: Math.ceil(cell), height: Math.ceil(cell), fill: fg }));
      }
    }
  }
  group.add(
    new K.Text({
      x: 0,
      y: size + 8,
      width: size,
      text: "Scan to visit",
      fontSize: 16,
      fontFamily: sansFont,
      fill: captionColor,
      align: "center",
    })
  );
  return group;
}

function draw(
  K: typeof Konva,
  stage: Konva.Stage,
  page: Page,
  business: string,
  color: { bg: string; ink: string; soft: string; accent: string; surface: string },
  format: Format,
  template: Template
): boolean {
  const { w, h } = FORMATS[format];
  const wide = format === "x";
  const layer = new K.Layer();
  stage.add(layer);
  layer.add(new K.Rect({ width: w, height: h, fill: color.bg, listening: false }));

  const css = getComputedStyle(document.documentElement);
  const serif = css.getPropertyValue("--font-serif").trim() || "Georgia";
  const sans = css.getPropertyValue("--font-inter").trim() || "Arial";
  const qrSize = wide ? 132 : 172;
  const padX = wide ? 76 : 86;
  const contentW = wide ? w - padX * 2 - qrSize - 44 : w - padX * 2;
  let y = wide ? 56 : 92;

  const text = (value: string, size: number, font: string, fill: string, gap: number, align: "left" | "center" = wide ? "left" : "center") => {
    if (!value) return;
    const node = new K.Text({ x: padX, y, width: contentW, text: value, fontSize: size, fontFamily: font, fill, align, lineHeight: 1.15, draggable: true });
    layer.add(node);
    y += node.height() + gap;
  };

  const rule = () => {
    const lineW = wide ? 220 : 340;
    const start = wide ? padX : (w - lineW) / 2;
    layer.add(new K.Line({ points: [start, 0, start + lineW, 0], y, stroke: color.accent, strokeWidth: 3, draggable: true, hitStrokeWidth: 30 }));
    y += wide ? 28 : 44;
  };

  const badge = page.badge || business;
  if (badge) text(badge.toUpperCase(), wide ? 18 : 22, sans, color.accent, wide ? 16 : 24);

  if (template === "stats") {
    text(page.headline, wide ? 54 : 84, serif, color.ink, wide ? 20 : 32);
    rule();
    const stats = (page.proofStats?.length ? page.proofStats : page.points.slice(0, 3).map((p, i) => ({ value: `0${i + 1}`, label: p }))).slice(0, 3);
    stats.forEach((st) => {
      text(`${st.value}  —  ${st.label}`, wide ? 28 : 40, sans, color.ink, wide ? 18 : 28);
    });
    if (page.guarantee) text(page.guarantee, wide ? 22 : 30, sans, color.soft, wide ? 18 : 28);
  } else if (template === "package") {
    const pkg = page.packages?.find((p) => p.featured) ?? page.packages?.[0];
    if (pkg) {
      text(pkg.name, wide ? 56 : 86, serif, color.ink, wide ? 14 : 20);
      text(page.price || pkg.price, wide ? 44 : 68, serif, color.accent, wide ? 18 : 26);
      if (pkg.summary) text(pkg.summary, wide ? 24 : 34, sans, color.soft, wide ? 22 : 36);
      rule();
      pkg.deliverables.filter(Boolean).slice(0, 4).forEach((d) => text(`• ${d}`, wide ? 24 : 36, sans, color.ink, wide ? 14 : 22));
    } else {
      text(page.headline, wide ? 56 : 88, serif, color.ink, wide ? 18 : 30);
      text(page.price || page.button, wide ? 48 : 76, serif, color.accent, wide ? 22 : 36);
      rule();
      page.points.filter(Boolean).slice(0, 3).forEach((pt) => text(`• ${pt}`, wide ? 24 : 36, sans, color.ink, wide ? 14 : 22));
    }
  } else {
    text(page.headline, page.headline.length > 30 ? (wide ? 52 : 82) : wide ? 66 : 104, serif, color.ink, wide ? 16 : 30);
    text(page.subheadline, wide ? 25 : 36, sans, color.soft, wide ? 24 : 44);
    rule();
    page.points.filter(Boolean).slice(0, wide ? 3 : 4).forEach((point) => text(`• ${point}`, wide ? 24 : 38, sans, color.ink, wide ? 12 : 22));
    if (page.price) {
      y += wide ? 12 : 22;
      text(page.price, wide ? 48 : 82, serif, color.accent, wide ? 20 : 36);
    }
  }

  // Footer CTA + Scannable QR Code with "Scan to visit" caption
  const shareUrl = page.customDomain ? `https://${page.customDomain.replace(/^https?:\/\//i, "")}` : `${location.origin}/s/${page.slug}`;
  const displayUrl = page.customDomain || `${location.host}/s/${page.slug}`;
  const qrX = wide ? w - padX - qrSize : (w - qrSize) / 2;
  const qrY = wide ? h - 76 - qrSize : h - 150 - qrSize;
  const qr = drawQrGroup(K, shareUrl, qrX, qrY, qrSize, "#0f0e0d", "#ffffff", color.soft, sans);
  if (qr) layer.add(qr);

  const urlNode = new K.Text({
    x: padX,
    y: wide ? h - 82 : h - 94,
    width: wide ? contentW : w - padX * 2,
    text: `${page.button ? `${page.button} · ` : ""}${displayUrl}`,
    fontSize: wide ? 22 : 28,
    fontFamily: sans,
    fill: color.soft,
    align: wide ? "left" : "center",
    draggable: true,
  });
  layer.add(urlNode);
  return Boolean(qr);
}
